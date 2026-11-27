import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { NextFunction, Request, Response, Router } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const router = Router();

// Sliding-window rate limiter per IP for API protection
const ipBuckets = new Map<string, { count: number; resetAt: number }>();

function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const bucket = ipBuckets.get(ip);
    if (!bucket || now > bucket.resetAt) {
      ipBuckets.set(ip, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment before retrying.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

router.use(rateLimit(60, 60_000));

function sanitizeText(input: unknown, maxLen: number): string {
  return String(input ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizePhone(raw: unknown): string {
  const cleaned = String(raw ?? '')
    .replace(/[^\d+\s-]/g, '')
    .trim()
    .slice(0, 24);
  return cleaned;
}

function isValidPhone(phone: string): boolean {
  const digitsOnly = phone.replace(/\D/g, '');
  return digitsOnly.length >= 10 && digitsOnly.length <= 15 && /^\+?[0-9\s-]{10,24}$/.test(phone);
}

function getFirebaseWebApiKey(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
      return parsed.apiKey || '';
    }
  } catch {
    // ignore
  }
  return '';
}

async function verifyFirebaseBearer(req: Request): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) return null;

  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) return null;
    return {
      uid: user.localId,
      email: user.email || '',
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

interface OtpChallenge {
  code: string;
  phone: string;
  expiresAt: number;
  attempts: number;
}

const otpChallenges = new Map<string, OtpChallenge>();

type SmsProviderId = 'zoho_voice' | 'ccai_platform' | 'twilio' | 'msg91' | 'fast2sms';
type CcaiSmsMode = 'sessionless' | 'outbound';

interface CarrierDispatchResult {
  status: 'dispatched' | 'carrier_error_fallback' | 'carrier_simulated';
  provider: SmsProviderId | 'preview_outbox';
  dispatchId: string;
  carrierError?: string;
  remoteStatus?: string;
  providerCode?: string;
}

interface CcaiPlatformConfig {
  subdomain: string;
  domain: string;
  outboundNumber: string;
  authHeader: string;
  defaultMode: CcaiSmsMode;
  agentEmail?: string;
  agentId?: number;
}

const SUBDOMAIN_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
const DOMAIN_RE = /^[a-z0-9](?:[a-z0-9.-]{0,120}[a-z0-9])$/i;

function getCcaiPlatformConfig(): CcaiPlatformConfig | null {
  const subdomain = (process.env.CCAI_SUBDOMAIN || '').trim();
  const domain = (process.env.CCAI_DOMAIN || '').trim();
  const outboundRaw = (process.env.CCAI_OUTBOUND_NUMBER || '').trim();
  const apiKey = (process.env.CCAI_API_KEY || '').trim();
  const apiUser = (process.env.CCAI_API_USERNAME || '').trim();
  const apiToken = (process.env.CCAI_API_TOKEN || '').trim();

  if (!subdomain || !domain || !outboundRaw) {
    return null;
  }
  if (!SUBDOMAIN_RE.test(subdomain) || !DOMAIN_RE.test(domain) || domain.includes('..')) {
    return null;
  }

  let authHeader = '';
  if (apiUser && apiToken) {
    authHeader = `Basic ${Buffer.from(`${apiUser}:${apiToken}`).toString('base64')}`;
  } else if (apiKey) {
    authHeader = apiKey.includes(':')
      ? `Basic ${Buffer.from(apiKey).toString('base64')}`
      : `Bearer ${apiKey}`;
  } else {
    return null;
  }

  const outboundNumber = toE164Phone(outboundRaw);
  const agentEmail = (process.env.CCAI_AGENT_EMAIL || '').trim() || undefined;
  const rawAgentId = (process.env.CCAI_AGENT_ID || '').trim();
  const parsedAgentId = rawAgentId && /^\d+$/.test(rawAgentId) ? Number(rawAgentId) : undefined;

  return {
    subdomain,
    domain,
    outboundNumber,
    authHeader,
    defaultMode: process.env.CCAI_SMS_MODE === 'outbound' ? 'outbound' : 'sessionless',
    agentEmail: parsedAgentId ? undefined : agentEmail,
    agentId: parsedAgentId,
  };
}

const ZOHO_VOICE_ALLOWED_DOMAINS = new Set([
  'voice.zoho.com',
  'voice.zoho.in',
  'voice.zoho.eu',
  'voice.zoho.com.au',
  'voice.zoho.jp',
  'voice.zoho.ca',
]);

const ZOHO_ACCOUNTS_ALLOWED_DOMAINS = new Set([
  'accounts.zoho.com',
  'accounts.zoho.in',
  'accounts.zoho.eu',
  'accounts.zoho.com.au',
  'accounts.zoho.jp',
  'accounts.zoho.ca',
]);

let cachedZohoToken: { token: string; expiresAt: number } | null = null;

function getZohoVoiceConfig(): {
  voiceDomain: string;
  accountsDomain: string;
  senderId: string;
  directAccessToken?: string;
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
} | null {
  const voiceDomain = (process.env.ZOHO_VOICE_DOMAIN || 'voice.zoho.com').trim().toLowerCase();
  const accountsDomain = (process.env.ZOHO_ACCOUNTS_DOMAIN || 'accounts.zoho.com').trim().toLowerCase();
  const senderId = (process.env.ZOHO_VOICE_SENDER_ID || '').trim();
  const directAccessToken = (process.env.ZOHO_VOICE_ACCESS_TOKEN || '').trim() || undefined;
  const clientId = (process.env.ZOHO_CLIENT_ID || '').trim() || undefined;
  const clientSecret = (process.env.ZOHO_CLIENT_SECRET || '').trim() || undefined;
  const refreshToken = (process.env.ZOHO_REFRESH_TOKEN || '').trim() || undefined;

  if (!ZOHO_VOICE_ALLOWED_DOMAINS.has(voiceDomain) || !ZOHO_ACCOUNTS_ALLOWED_DOMAINS.has(accountsDomain)) {
    return null;
  }
  if (!senderId) {
    return null;
  }
  if (!directAccessToken && !(clientId && clientSecret && refreshToken)) {
    return null;
  }
  return {
    voiceDomain,
    accountsDomain,
    senderId,
    directAccessToken,
    clientId,
    clientSecret,
    refreshToken,
  };
}

async function resolveZohoAccessToken(
  cfg: NonNullable<ReturnType<typeof getZohoVoiceConfig>>
): Promise<string> {
  if (cfg.directAccessToken) {
    return cfg.directAccessToken;
  }
  if (cachedZohoToken && Date.now() < cachedZohoToken.expiresAt - 60_000) {
    return cachedZohoToken.token;
  }
  const params = new URLSearchParams({
    refresh_token: cfg.refreshToken || '',
    client_id: cfg.clientId || '',
    client_secret: cfg.clientSecret || '',
    grant_type: 'refresh_token',
  });
  const resp = await fetch(`https://${cfg.accountsDomain}/oauth/v2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
  };
  if (!resp.ok || !data.access_token) {
    throw new Error(data.error || `Zoho OAuth token refresh failed (HTTP ${resp.status})`);
  }
  cachedZohoToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
  };
  return data.access_token;
}

async function dispatchZohoVoiceSms(
  cfg: NonNullable<ReturnType<typeof getZohoVoiceConfig>>,
  e164: string,
  bodyText: string
): Promise<CarrierDispatchResult> {
  try {
    const token = await resolveZohoAccessToken(cfg);
    const resp = await fetch(`https://${cfg.voiceDomain}/rest/json/v1/sms/send`, {
      method: 'POST',
      headers: {
        Authorization: `Zoho-oauthtoken ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        senderId: cfg.senderId,
        customerNumber: e164,
        message: bodyText,
      }),
    });

    const result = (await resp.json().catch(() => ({}))) as {
      code?: string;
      status?: string;
      message?: string;
      send?: {
        logid?: string;
        status?: string;
        country?: string;
        sentTime?: string;
      };
    };

    const isSuccess =
      resp.ok &&
      (result.code === 'ZVSMS-2000' || String(result.status || '').toUpperCase() === 'SUCCESS');

    if (isSuccess) {
      return {
        status: 'dispatched',
        provider: 'zoho_voice',
        dispatchId: result.send?.logid || `zv_${crypto.randomBytes(5).toString('hex')}`,
        remoteStatus: result.send?.status || 'IN_QUEUE',
        providerCode: result.code || 'ZVSMS-2000',
      };
    }

    const codePrefix = result.code ? `[${result.code}] ` : '';
    return {
      status: 'carrier_error_fallback',
      provider: 'zoho_voice',
      dispatchId: `zv_err_${crypto.randomBytes(4).toString('hex')}`,
      providerCode: result.code,
      remoteStatus: 'ERROR',
      carrierError: `${codePrefix}${result.message || `Zoho Voice returned HTTP ${resp.status}`}`,
    };
  } catch (err) {
    return {
      status: 'carrier_error_fallback',
      provider: 'zoho_voice',
      dispatchId: `zv_err_${crypto.randomBytes(4).toString('hex')}`,
      remoteStatus: 'ERROR',
      carrierError: err instanceof Error ? err.message : 'Zoho Voice network error',
    };
  }
}

function getConfiguredSmsProviders(): SmsProviderId[] {
  const providers: SmsProviderId[] = [];
  if (getZohoVoiceConfig()) {
    providers.push('zoho_voice');
  }
  if (getCcaiPlatformConfig()) {
    providers.push('ccai_platform');
  }
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_NUMBER
  ) {
    providers.push('twilio');
  }
  if (process.env.MSG91_AUTH_KEY && process.env.MSG91_FLOW_ID) {
    providers.push('msg91');
  }
  if (process.env.FAST2SMS_API_KEY) {
    providers.push('fast2sms');
  }
  return providers;
}

function toE164Phone(toPhone: string): string {
  const stripped = toPhone.replace(/[\s()-]/g, '');
  if (stripped.startsWith('+')) return stripped;
  const digits = stripped.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

async function dispatchCcaiPlatformSms(
  cfg: CcaiPlatformConfig,
  e164: string,
  bodyText: string,
  smsMode: CcaiSmsMode
): Promise<CarrierDispatchResult> {
  const endpointPath =
    smsMode === 'outbound' ? '/apps/api/v1/sms' : '/apps/api/v1/sessionless_sms';
  const url = `https://${cfg.subdomain}.${cfg.domain}${endpointPath}`;

  const payload =
    smsMode === 'outbound'
      ? {
          chat_type: 'SMS',
          chat_subtype: 'api_initiated',
          end_user_number: e164,
          outbound_number: cfg.outboundNumber,
          message: bodyText,
          ...(cfg.agentId
            ? { agent_id: cfg.agentId }
            : cfg.agentEmail
            ? { agent_email: cfg.agentEmail }
            : {}),
        }
      : {
          from_phone: cfg.outboundNumber,
          to_phones: [e164],
          messages: [bodyText.slice(0, 320)],
        };

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: cfg.authHeader,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const result = (await resp.json().catch(() => ({}))) as {
      request_id?: string;
      id?: string | number;
      chat_id?: string | number;
      message?: string;
      error?: string;
      detail?: string;
      data?: { id?: string | number; request_id?: string };
    };

    if (resp.ok) {
      const resolvedId =
        result.request_id ||
        result.data?.request_id ||
        result.id ||
        result.chat_id ||
        result.data?.id;
      return {
        status: 'dispatched',
        provider: 'ccai_platform',
        dispatchId: resolvedId
          ? String(resolvedId)
          : `ccai_${smsMode}_${crypto.randomBytes(4).toString('hex')}`,
      };
    }

    return {
      status: 'carrier_error_fallback',
      provider: 'ccai_platform',
      dispatchId: `ccai_err_${crypto.randomBytes(4).toString('hex')}`,
      carrierError:
        result.message ||
        result.error ||
        result.detail ||
        `CCAI Platform (${smsMode}) returned HTTP ${resp.status}`,
    };
  } catch (err) {
    return {
      status: 'carrier_error_fallback',
      provider: 'ccai_platform',
      dispatchId: `ccai_err_${crypto.randomBytes(4).toString('hex')}`,
      carrierError: err instanceof Error ? err.message : 'CCAI Platform network error',
    };
  }
}

async function dispatchCarrierSms(
  toPhone: string,
  bodyText: string,
  otpCode?: string,
  smsMode?: CcaiSmsMode
): Promise<CarrierDispatchResult> {
  const e164 = toE164Phone(toPhone);
  const digitsOnly = e164.replace(/\D/g, '');
  const indian10 = digitsOnly.slice(-10);
  let lastFailure: CarrierDispatchResult | null = null;

  // 0. Zoho Voice SMS REST API (ZVSMS-2000 / ZVSMS-4027 / ZVSMS-4038)
  const zohoCfg = getZohoVoiceConfig();
  if (zohoCfg) {
    const res = await dispatchZohoVoiceSms(zohoCfg, e164, bodyText);
    if (res.status === 'dispatched') return res;
    lastFailure = res;
  }

  // 1. Google Cloud CCAI Platform SMS API (Sessionless or Session-based Outbound)
  const ccaiCfg = getCcaiPlatformConfig();
  if (ccaiCfg) {
    const effectiveMode: CcaiSmsMode = otpCode
      ? 'sessionless'
      : smsMode || ccaiCfg.defaultMode;
    const res = await dispatchCcaiPlatformSms(ccaiCfg, e164, bodyText, effectiveMode);
    if (res.status === 'dispatched') return res;
    lastFailure = res;
  }

  // 2. Twilio Messages API
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (sid && token && from) {
    try {
      const params = new URLSearchParams({
        To: e164,
        From: from,
        Body: bodyText,
      });
      const authStr = Buffer.from(`${sid}:${token}`).toString('base64');
      const resp = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authStr}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
        }
      );
      const result = (await resp.json().catch(() => ({}))) as { sid?: string; message?: string };
      if (resp.ok && result.sid) {
        return {
          status: 'dispatched',
          provider: 'twilio',
          dispatchId: result.sid,
        };
      }
      lastFailure = {
        status: 'carrier_error_fallback',
        provider: 'twilio',
        dispatchId: `tw_err_${crypto.randomBytes(4).toString('hex')}`,
        carrierError: result.message || `Twilio returned HTTP ${resp.status}`,
      };
    } catch (err) {
      lastFailure = {
        status: 'carrier_error_fallback',
        provider: 'twilio',
        dispatchId: `tw_err_${crypto.randomBytes(4).toString('hex')}`,
        carrierError: err instanceof Error ? err.message : 'Twilio network error',
      };
    }
  }

  // 3. MSG91 Flow v5 API
  const msg91Key = process.env.MSG91_AUTH_KEY;
  const msg91Flow = process.env.MSG91_FLOW_ID;
  if (msg91Key && msg91Flow) {
    try {
      const mobiles = digitsOnly.length === 10 ? `91${digitsOnly}` : digitsOnly;
      const resp = await fetch('https://control.msg91.com/api/v5/flow/', {
        method: 'POST',
        headers: {
          authkey: msg91Key,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          template_id: msg91Flow,
          short_url: '0',
          recipients: [
            {
              mobiles,
              var1: otpCode || bodyText,
              message: bodyText,
            },
          ],
        }),
      });
      const result = (await resp.json().catch(() => ({}))) as {
        type?: string;
        message?: string;
        request_id?: string;
      };
      if (resp.ok && result.type !== 'error') {
        return {
          status: 'dispatched',
          provider: 'msg91',
          dispatchId: result.request_id || result.message || `msg91_${crypto.randomBytes(5).toString('hex')}`,
        };
      }
      lastFailure = {
        status: 'carrier_error_fallback',
        provider: 'msg91',
        dispatchId: `msg91_err_${crypto.randomBytes(4).toString('hex')}`,
        carrierError: result.message || `MSG91 returned HTTP ${resp.status}`,
      };
    } catch (err) {
      lastFailure = {
        status: 'carrier_error_fallback',
        provider: 'msg91',
        dispatchId: `msg91_err_${crypto.randomBytes(4).toString('hex')}`,
        carrierError: err instanceof Error ? err.message : 'MSG91 network error',
      };
    }
  }

  // 4. Fast2SMS Bulk v2 API (Quick SMS route works immediately for Indian 10-digit handsets)
  const fast2SmsKey = process.env.FAST2SMS_API_KEY;
  if (fast2SmsKey) {
    try {
      const resp = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: fast2SmsKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'q',
          sender_id: process.env.FAST2SMS_SENDER_ID || 'TXTIND',
          message: bodyText,
          language: 'english',
          flash: 0,
          numbers: indian10,
        }),
      });
      const result = (await resp.json().catch(() => ({}))) as {
        return?: boolean;
        request_id?: string;
        message?: string | string[];
      };
      if (resp.ok && result.return) {
        return {
          status: 'dispatched',
          provider: 'fast2sms',
          dispatchId: result.request_id || `f2s_${crypto.randomBytes(5).toString('hex')}`,
        };
      }
      const errMsg = Array.isArray(result.message) ? result.message.join(', ') : result.message;
      lastFailure = {
        status: 'carrier_error_fallback',
        provider: 'fast2sms',
        dispatchId: `f2s_err_${crypto.randomBytes(4).toString('hex')}`,
        carrierError: errMsg || `Fast2SMS returned HTTP ${resp.status}`,
      };
    } catch (err) {
      lastFailure = {
        status: 'carrier_error_fallback',
        provider: 'fast2sms',
        dispatchId: `f2s_err_${crypto.randomBytes(4).toString('hex')}`,
        carrierError: err instanceof Error ? err.message : 'Fast2SMS network error',
      };
    }
  }

  if (lastFailure) {
    return lastFailure;
  }

  return {
    status: 'carrier_simulated',
    provider: 'preview_outbox',
    dispatchId: `mg_sms_${crypto.randomBytes(6).toString('hex')}`,
  };
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractReadableErrorMessage(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } | string; message?: string };
    if (typeof parsed?.error === 'object' && parsed.error?.message) {
      return parsed.error.message;
    }
    if (typeof parsed?.error === 'string' && parsed.error) {
      return parsed.error;
    }
    if (typeof parsed?.message === 'string' && parsed.message) {
      return parsed.message;
    }
  } catch {
    // raw text is not JSON
  }
  return raw;
}

function isTransientAiError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  return (
    lower.includes('unavailable') ||
    lower.includes('"code":503') ||
    lower.includes(' 503') ||
    lower.includes('high demand') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('fetch failed')
  );
}

async function generateContentWithRetry(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['models']['generateContent']>[0],
  maxRetries = 2
) {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await ai.models.generateContent(params);
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries && isTransientAiError(err)) {
        await new Promise((resolve) => setTimeout(resolve, 600 * Math.pow(2, attempt)));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const readable = extractReadableErrorMessage(raw);
  const lower = `${raw} ${readable}`.toLowerCase();

  if (lower.includes('gemini_api_key is not configured')) {
    return {
      status: 503,
      message:
        'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI & Web Search.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'Gemini API quota reached (or Web Search grounding requires a billing-enabled GEMINI_API_KEY in Settings > Secrets).',
    };
  }
  if (lower.includes('permission_denied') || lower.includes('403') || lower.includes('api_key_invalid')) {
    return {
      status: 403,
      message:
        'API key permission denied or invalid. Check your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (lower.includes('unavailable') || lower.includes('"code":503') || lower.includes('high demand')) {
    return {
      status: 503,
      message: readable || 'Gemini service is temporarily busy. Please try again in a moment.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message: `Requested Gemini model was not found: ${readable}`,
    };
  }
  return { status: 500, message: readable || 'Unexpected AI service error.' };
}

router.get('/config/maps', (_req, res) => {
  const apiKey =
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    '';
  res.json({ apiKey });
});

router.post('/ai/chat', async (req, res) => {
  try {
    const {
      messages,
      mode = 'balanced',
      useSearchGrounding = true,
      beneficiaryContext = '',
    } = req.body as {
      messages: Array<{ role: 'user' | 'model'; text: string }>;
      mode?: 'fast' | 'balanced' | 'deep-carbon' | 'deep-standard';
      useSearchGrounding?: boolean;
      beneficiaryContext?: string;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'messages array is required.' });
      return;
    }

    const ai = getAiClient();
    const systemInstruction = [
      'You are MOTHERGUARD Care Assistant, a supportive maternal health, infant safety, nutrition, and Anganwadi care advisor.',
      'Give clear, practical, empathetic guidance structured with concise bullet points. Always advise consulting a qualified doctor or visiting the nearest maternity hospital immediately for red-flag symptoms (severe bleeding, seizures, high fever, reduced fetal movement, severe swelling, or difficulty breathing).',
      beneficiaryContext ? `Active Beneficiary Context:\n${beneficiaryContext}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const contents = messages.map((m) => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: [{ text: String(m.text ?? '') }],
    }));

    let model = 'gemini-4-hydrogen';
    const config: Record<string, unknown> = { systemInstruction };

    if (mode === 'fast') {
      model = 'gemini-3.1-flash-lite';
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.MINIMAL };
    } else if (mode === 'deep-carbon') {
      model = 'gemini-4-carbon';
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.HIGH };
    } else if (mode === 'deep-standard') {
      model = 'gemini-4-hydrogen';
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.HIGH };
    } else {
      model = 'gemini-4-hydrogen';
      if (useSearchGrounding) {
        config.tools = [{ googleSearch: {} }];
      }
    }

    const response = await generateContentWithRetry(ai, {
      model,
      contents,
      config,
    });

    const rawChunks =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const webSources = rawChunks
      .map((c) => c.web)
      .filter((w): w is { uri?: string; title?: string } => Boolean(w?.uri))
      .map((w) => ({
        uri: w.uri ?? '',
        title: w.title ?? w.uri ?? 'Source',
      }));

    res.json({
      text: response.text ?? '',
      modelUsed: model,
      webSources,
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.post('/ai/analyze-image', async (req, res) => {
  try {
    const {
      imageBase64,
      mimeType = 'image/jpeg',
      prompt = 'Analyze this maternal or infant medical report, prescription, immunization card, or nutrition meal photo.',
      useProModel = false,
    } = req.body as {
      imageBase64: string;
      mimeType?: string;
      prompt?: string;
      useProModel?: boolean;
    };

    if (!imageBase64) {
      res.status(400).json({ error: 'imageBase64 is required.' });
      return;
    }

    const ai = getAiClient();
    const model = useProModel ? 'gemini-4-neon' : 'gemini-4-hydrogen';

    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: imageBase64,
            },
          },
          {
            text: `${prompt}\nExtract clinical or nutritional details clearly for a mother and Anganwadi worker.`,
          },
        ],
      },
      config: {
        systemInstruction:
          'You are a maternal & infant care clinical document and nutrition image analyzer. Never fabricate values that are illegible; state clearly if something is unclear.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            documentType: {
              type: Type.STRING,
              description: 'Type of image (e.g., Lab Report, Prescription, Vaccination Card, Meal Plate).',
            },
            summary: {
              type: Type.STRING,
              description: 'Plain-language summary of what the image shows.',
            },
            keyFindings: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Extracted metrics, medicines, vaccine dates, or nutritional nutrients.',
            },
            riskFlags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Any warning signs, abnormal values, or missing items needing doctor/worker follow-up.',
            },
            recommendedActions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Practical next steps for the mother or Anganwadi worker.',
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json({ analysis: parsed, modelUsed: model });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.post('/ai/locator-grounding', async (req, res) => {
  try {
    const {
      query = 'Nearby maternity hospitals, Anganwadi centres, and child vaccination clinics',
      latitude,
      longitude,
    } = req.body as {
      query?: string;
      latitude: number;
      longitude: number;
    };

    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      res.status(400).json({ error: 'latitude and longitude numbers are required.' });
      return;
    }

    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `${query}. Provide verified facility names, services relevant to pregnant mothers and infants, and practical contact or access guidance near coordinates (${latitude.toFixed(5)}, ${longitude.toFixed(5)}).`,
      config: {
        tools: [{ googleMaps: {} }],
        toolConfig: {
          retrievalConfig: {
            latLng: {
              latitude,
              longitude,
            },
          },
        },
      },
    });

    const chunks =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const places = chunks
      .filter((c) => Boolean(c.maps))
      .map((c) => ({
        title: c.maps?.title ?? 'Verified Health Facility',
        uri: c.maps?.uri ?? '',
        placeId: c.maps?.placeId ?? '',
        snippets:
          c.maps?.placeAnswerSources?.reviewSnippets
            ?.map((r) => r.review ?? r.title ?? '')
            .filter(Boolean) ?? [],
      }));

    res.json({
      text: response.text ?? '',
      places,
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.post('/ai/generate-image', async (req, res) => {
  try {
    const {
      prompt,
      aspectRatio = '3:4',
      imageSize = '1K',
      qualityMode = 'pro',
    } = req.body as {
      prompt: string;
      aspectRatio?: string;
      imageSize?: '1K' | '2K' | '4K';
      qualityMode?: 'pro' | 'nano2';
    };

    if (!prompt?.trim()) {
      res.status(400).json({ error: 'prompt is required.' });
      return;
    }

    const ai = getAiClient();
    const model =
      qualityMode === 'nano2' ? 'gemini-nano-banana-2.1' : 'gemini-3-pro-image';

    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            text: `Create a warm, clear, community-friendly maternal and infant healthcare awareness visual for an Anganwadi centre: ${prompt}`,
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio,
          imageSize,
        },
      },
    });

    let imageUrl = '';
    let caption = '';

    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType ?? 'image/png';
        imageUrl = `data:${mime};base64,${part.inlineData.data}`;
      } else if (part.text) {
        caption += part.text;
      }
    }

    if (!imageUrl) {
      res.status(502).json({ error: 'No image data returned by Gemini.' });
      return;
    }

    res.json({ imageUrl, caption, modelUsed: model });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.post('/ai/generate-video', async (req, res) => {
  try {
    const { prompt, aspectRatio = '16:9' } = req.body as {
      prompt: string;
      aspectRatio?: '16:9' | '9:16';
    };

    if (!prompt?.trim()) {
      res.status(400).json({ error: 'prompt is required.' });
      return;
    }

    const ai = getAiClient();
    const interaction = await ai.interactions.create(
      {
        model: 'gemini-omni-1.2-flash',
        input: `Warm, respectful maternal and infant care educational awareness clip for community health workers and families: ${prompt}`,
        background: false,
        store: false,
        stream: false,
        response_format: {
          type: 'video',
          aspect_ratio: aspectRatio === '9:16' ? '9:16' : '16:9',
          duration: '6s',
          resolution: '720p',
        },
      },
      { timeout: 300000 }
    );

    const videoPart = interaction.output_video;
    if (!videoPart || (!videoPart.data && !videoPart.uri)) {
      res.status(502).json({ error: 'No video output returned by Gemini.' });
      return;
    }

    const mimeType = videoPart.mime_type || 'video/mp4';
    const videoUrl = videoPart.data
      ? `data:${mimeType};base64,${videoPart.data}`
      : videoPart.uri ?? '';

    res.json({ videoUrl, mimeType, modelUsed: 'gemini-omni-1.2-flash' });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.post('/ai/personalized-alerts', async (req, res) => {
  try {
    const { beneficiaryName, category, stageSummary, pendingVaccines, riskNotes } =
      req.body as {
        beneficiaryName: string;
        category: string;
        stageSummary: string;
        pendingVaccines: string[];
        riskNotes?: string;
      };

    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: `Write a concise, caring SMS & WhatsApp-friendly reminder (max 240 chars) for ${beneficiaryName} (${category}, ${stageSummary}). Pending vaccines/checkups: ${pendingVaccines.join(', ') || 'routine ANC check-up'}. ${riskNotes ? `Notes: ${riskNotes}` : ''}`,
      config: {
        systemInstruction:
          'You draft concise, warm, action-oriented Anganwadi health & vaccination SMS alerts. Output only the SMS text.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      },
    });

    res.json({ smsText: (response.text ?? '').trim() });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.post('/ai/milestone-tips', async (req, res) => {
  try {
    const {
      infantName,
      ageMonths,
      ageBracketLabel,
      achievedTitles = [],
      pendingTitles = [],
      latestGrowthSummary = '',
    } = req.body as {
      infantName: string;
      ageMonths: number;
      ageBracketLabel: string;
      achievedTitles?: string[];
      pendingTitles?: string[];
      latestGrowthSummary?: string;
    };

    if (!infantName?.trim()) {
      res.status(400).json({ error: 'infantName is required.' });
      return;
    }

    const ai = getAiClient();
    const prompt = [
      `Infant: ${infantName}, Age: ${ageMonths} months (${ageBracketLabel}).`,
      `Achieved milestones in this stage: ${achievedTitles.join('; ') || 'None checked yet'}.`,
      `Pending milestones in this stage: ${pendingTitles.join('; ') || 'All current stage milestones achieved'}.`,
      latestGrowthSummary ? `Latest growth/nutrition context: ${latestGrowthSummary}` : '',
      'Provide practical, culturally familiar home/Anganwadi stimulation activities, feeding/nutrition alignment, and clear pediatric check-up watch signs.',
    ]
      .filter(Boolean)
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a supportive maternal & infant pediatric development advisor for mothers and Anganwadi workers. Keep guidance warm, specific, realistic for everyday home routines, and free of alarmist jargon.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            encouragement: {
              type: Type.STRING,
              description: 'Short 1-2 sentence encouraging summary of the infant stage.',
            },
            playActivities: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 simple everyday play or bonding activities to support pending milestones.',
            },
            nutritionTip: {
              type: Type.STRING,
              description: '1 concise age-appropriate feeding or nutrition recommendation.',
            },
            checkupWatchSigns: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-3 practical signs to mention to an Anganwadi worker or pediatrician.',
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json({ tips: parsed, modelUsed: 'gemini-4-hydrogen' });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

router.get('/security/status', async (req, res) => {
  const verifiedUser = await verifyFirebaseBearer(req);
  const providers = getConfiguredSmsProviders();
  res.json({
    authenticated: Boolean(verifiedUser),
    emailVerified: Boolean(verifiedUser?.emailVerified),
    rateLimitActive: true,
    smsCarrierMode: providers.length > 0 ? `${providers[0]}_live` : 'verified_gateway_preview',
    configuredProviders: providers,
    headersHardened: true,
  });
});

router.get('/sms/status', (_req, res) => {
  const configuredProviders = getConfiguredSmsProviders();
  const ccaiCfg = getCcaiPlatformConfig();
  res.json({
    liveCarrierReady: configuredProviders.length > 0,
    activeProvider: configuredProviders[0] || null,
    configuredProviders,
    supportedProviders: ['zoho_voice', 'ccai_platform', 'twilio', 'msg91', 'fast2sms'],
    ccaiDefaultMode: ccaiCfg?.defaultMode || 'sessionless',
  });
});

router.get('/sms/zoho-logs', rateLimit(20, 60_000), async (req, res) => {
  const cfg = getZohoVoiceConfig();
  if (!cfg) {
    res.json({
      configured: false,
      logs: [],
      meta: { total: 0 },
      message:
        'Configure ZOHO_VOICE_SENDER_ID and Zoho Voice OAuth credentials in server .env to query live smsLogQuery delivery logs.',
    });
    return;
  }

  try {
    const token = await resolveZohoAccessToken(cfg);
    const qs = new URLSearchParams();
    const sizeParam = Number(req.query.size);
    qs.set('size', String(Number.isFinite(sizeParam) && sizeParam > 0 && sizeParam <= 100 ? sizeParam : 25));
    const customerNumber = sanitizeText(req.query.customerNumber, 24).replace(/\D/g, '');
    if (customerNumber.length >= 10) {
      qs.set('customerNumber', customerNumber);
    }
    const msgType = sanitizeText(req.query.messageType, 16);
    if (msgType === 'Incoming' || msgType === 'Outgoing' || msgType === 'All') {
      qs.set('messageType', msgType);
    }

    const resp = await fetch(`https://${cfg.voiceDomain}/rest/json/v1/sms/logs?${qs.toString()}`, {
      method: 'GET',
      headers: {
        Authorization: `Zoho-oauthtoken ${token}`,
        Accept: 'application/json',
      },
    });
    const data = (await resp.json().catch(() => ({}))) as {
      smsLogQuery?: Array<{
        logid?: string;
        country?: string;
        customerNumber?: string;
        senderId?: string;
        message?: string;
        messageType?: string;
        sentTime?: string;
        status?: string;
        isMMS?: boolean;
      }>;
      meta?: { total?: number };
      status?: string;
      code?: string;
      message?: string;
    };

    if (!resp.ok || String(data.status || '').toUpperCase() === 'ERROR') {
      res.status(resp.status >= 400 ? resp.status : 400).json({
        configured: true,
        logs: [],
        error: `${data.code ? `[${data.code}] ` : ''}${data.message || 'Zoho Voice log query failed.'}`,
      });
      return;
    }

    res.json({
      configured: true,
      logs: Array.isArray(data.smsLogQuery) ? data.smsLogQuery : [],
      meta: data.meta || { total: Array.isArray(data.smsLogQuery) ? data.smsLogQuery.length : 0 },
    });
  } catch (err) {
    res.status(502).json({
      configured: true,
      logs: [],
      error: err instanceof Error ? err.message : 'Unable to reach Zoho Voice logs endpoint.',
    });
  }
});

function getOtpScopeKey(req: Request, phoneDigits: string, bearerUid?: string): string {
  const scope = bearerUid || sanitizeText(req.ip || req.socket.remoteAddress || 'local', 64);
  return `${scope}:${phoneDigits}`;
}

router.post('/sms/send-otp', rateLimit(8, 60_000), async (req, res) => {
  const verifiedUser = await verifyFirebaseBearer(req);
  const phone = normalizePhone(req.body?.phone);
  if (!isValidPhone(phone)) {
    res.status(400).json({
      error: 'Enter a valid 10 to 15 digit mobile number (e.g., +91 98470 11234).',
    });
    return;
  }

  const code = String(crypto.randomInt(100000, 999999));
  const phoneDigits = phone.replace(/\D/g, '').slice(-10);
  const key = getOtpScopeKey(req, phoneDigits, verifiedUser?.uid);
  otpChallenges.set(key, {
    code,
    phone,
    expiresAt: Date.now() + 5 * 60_000,
    attempts: 0,
  });

  const smsBody = `MOTHERGUARD Security: Your 6-digit phone verification code is ${code}. Valid for 5 minutes.`;
  const delivery = await dispatchCarrierSms(phone, smsBody, code);

  res.json({
    sent: true,
    phone,
    provider: delivery.provider,
    deliveryStatus: delivery.status,
    dispatchId: delivery.dispatchId,
    carrierError: delivery.carrierError,
    previewCode: delivery.status !== 'dispatched' ? code : undefined,
    smsPreviewText: smsBody,
  });
});

router.post('/sms/verify-otp', rateLimit(12, 60_000), async (req, res) => {
  const verifiedUser = await verifyFirebaseBearer(req);
  const phone = normalizePhone(req.body?.phone);
  const code = sanitizeText(req.body?.code, 12);
  if (!isValidPhone(phone) || !/^\d{6}$/.test(code)) {
    res.status(400).json({ error: 'Valid phone number and 6-digit OTP code are required.' });
    return;
  }

  const phoneDigits = phone.replace(/\D/g, '').slice(-10);
  const key = getOtpScopeKey(req, phoneDigits, verifiedUser?.uid);
  const challenge = otpChallenges.get(key);
  if (!challenge) {
    res.status(400).json({ error: 'No active OTP challenge found. Request a new code.' });
    return;
  }
  if (Date.now() > challenge.expiresAt) {
    otpChallenges.delete(key);
    res.status(400).json({ error: 'OTP expired. Request a fresh verification code.' });
    return;
  }

  challenge.attempts += 1;
  if (challenge.attempts > 5) {
    otpChallenges.delete(key);
    res.status(429).json({ error: 'Too many invalid OTP attempts. Request a new code.' });
    return;
  }

  const a = Buffer.from(challenge.code, 'utf8');
  const b = Buffer.from(code, 'utf8');
  const matched = a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!matched) {
    res.status(400).json({ error: 'Incorrect OTP code. Please check and try again.' });
    return;
  }

  otpChallenges.delete(key);
  res.json({ verified: true, phone: challenge.phone });
});

router.post('/sms/send-alert', rateLimit(20, 60_000), async (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const beneficiaryName = sanitizeText(req.body?.beneficiaryName, 120) || 'MOTHERGUARD User';
  const vaccineName = sanitizeText(req.body?.vaccineName, 100);
  const dueDate = sanitizeText(req.body?.dueDate, 32);
  const centreName = sanitizeText(req.body?.centreName, 120) || 'Nearest Anganwadi Centre';
  const customMessage = sanitizeText(req.body?.customMessage, 400);
  const smsMode: CcaiSmsMode | undefined =
    req.body?.smsMode === 'outbound'
      ? 'outbound'
      : req.body?.smsMode === 'sessionless'
      ? 'sessionless'
      : undefined;

  if (!isValidPhone(phone)) {
    res.status(400).json({ error: 'Valid connected phone number is required.' });
    return;
  }

  const formattedSms = (
    customMessage ||
    `[MOTHERGUARD UIP Alert] ${beneficiaryName}: ${vaccineName || 'Immunization & check-up'} due ${dueDate || 'soon'}. Visit ${centreName} (Wed/Thu 9:30 AM) for free UIP dose.`
  ).slice(0, smsMode === 'sessionless' ? 320 : 420);

  const delivery = await dispatchCarrierSms(phone, formattedSms, undefined, smsMode);
  res.json({
    sent: true,
    phone,
    formattedSms,
    provider: delivery.provider,
    deliveryStatus: delivery.status,
    dispatchId: delivery.dispatchId,
    carrierError: delivery.carrierError,
    remoteStatus: delivery.remoteStatus,
    providerCode: delivery.providerCode,
    sentAtIso: new Date().toISOString(),
  });
});

function checkAppApiKey(req: Request, res: Response): boolean {
  const configuredKey = (process.env.APP_API_KEY || '').trim();
  if (!configuredKey) return true;
  const provided = String(req.headers['x-api-key'] || '').trim();
  const a = Buffer.from(configuredKey, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(401).json({ ok: false, valid: false, error: 'Unauthorized: invalid x-api-key.' });
    return false;
  }
  return true;
}

router.get('/health', (req, res) => {
  if (!checkAppApiKey(req, res)) return;
  const configuredProviders = getConfiguredSmsProviders();
  res.json({
    ok: true,
    status: 'ok',
    service: 'motherguard-backend',
    liveCarrierReady: configuredProviders.length > 0,
    activeProvider: configuredProviders[0] || null,
    timestamp: new Date().toISOString(),
  });
});

router.post('/sms/send', rateLimit(30, 60_000), async (req, res) => {
  if (!checkAppApiKey(req, res)) return;
  const rawTo = normalizePhone(req.body?.to);
  const message = sanitizeText(req.body?.message, 600);
  if (!isValidPhone(rawTo)) {
    res.status(400).json({ ok: false, error: 'Valid recipient phone number is required.' });
    return;
  }
  if (!message) {
    res.status(400).json({ ok: false, error: 'Message content is required.' });
    return;
  }

  const e164 = toE164Phone(rawTo);
  const delivery = await dispatchCarrierSms(e164, message);
  if (delivery.status === 'dispatched') {
    res.json({
      ok: true,
      sid: delivery.dispatchId,
      to: e164,
      provider: delivery.provider,
    });
    return;
  }

  const reason =
    delivery.carrierError ||
    'No live SMS carrier succeeded on the server (configure working Twilio/MSG91/Fast2SMS/Zoho/CCAI credentials in server .env).';
  res.status(502).json({
    ok: false,
    error: reason,
    provider: delivery.provider,
  });
});

router.post('/otp/send', rateLimit(8, 60_000), async (req, res) => {
  if (!checkAppApiKey(req, res)) return;
  const rawPhone = normalizePhone(req.body?.phone);
  const name = sanitizeText(req.body?.name, 80) || 'MOTHERGUARD User';
  if (!isValidPhone(rawPhone)) {
    res.status(400).json({
      ok: false,
      error: 'Enter a valid 10-digit Indian mobile number or E.164 phone number.',
    });
    return;
  }

  const e164 = toE164Phone(rawPhone);
  const code = String(crypto.randomInt(100000, 999999));
  const phoneDigits = e164.replace(/\D/g, '').slice(-10);
  const key = getOtpScopeKey(req, phoneDigits);
  otpChallenges.set(key, {
    code,
    phone: e164,
    expiresAt: Date.now() + 5 * 60_000,
    attempts: 0,
  });

  const smsBody = `MOTHERGUARD Login: Hi ${name}, your 6-digit verification code is ${code}. Valid for 5 minutes.`;
  const delivery = await dispatchCarrierSms(e164, smsBody, code);
  if (delivery.status === 'dispatched') {
    res.json({
      ok: true,
      phone: e164,
      sid: delivery.dispatchId,
      provider: delivery.provider,
    });
    return;
  }

  if (delivery.status === 'carrier_simulated') {
    otpChallenges.delete(key);
    res.status(503).json({
      ok: false,
      carrierConfigured: false,
      error:
        'No live SMS carrier API key is configured on the server yet. Add TWILIO_*, FAST2SMS_API_KEY, MSG91_*, or ZOHO_VOICE_* in Settings > Secrets, or switch to Demo mode (no SMS) to sign in immediately.',
    });
    return;
  }

  const reason =
    delivery.carrierError ||
    'SMS carrier failed to deliver the OTP code to your mobile number.';
  res.status(502).json({
    ok: false,
    carrierConfigured: true,
    provider: delivery.provider,
    error: reason,
  });
});

router.post('/otp/verify', rateLimit(12, 60_000), (req, res) => {
  if (!checkAppApiKey(req, res)) return;
  const rawPhone = normalizePhone(req.body?.phone);
  const code = sanitizeText(req.body?.code, 12);
  if (!isValidPhone(rawPhone) || !/^\d{6}$/.test(code)) {
    res.status(400).json({
      valid: false,
      error: 'Valid mobile number and 6-digit code are required.',
    });
    return;
  }

  const e164 = toE164Phone(rawPhone);
  const phoneDigits = e164.replace(/\D/g, '').slice(-10);
  const key = getOtpScopeKey(req, phoneDigits);
  const challenge = otpChallenges.get(key);
  if (!challenge) {
    res.status(400).json({
      valid: false,
      error: 'No active verification code found. Please tap "Send code" first.',
    });
    return;
  }
  if (Date.now() > challenge.expiresAt) {
    otpChallenges.delete(key);
    res.status(400).json({
      valid: false,
      expired: true,
      error: 'Your 6-digit code has expired. Tap "Resend code" to get a new one.',
    });
    return;
  }

  challenge.attempts += 1;
  if (challenge.attempts > 5) {
    otpChallenges.delete(key);
    res.status(429).json({
      valid: false,
      error: 'Too many wrong attempts. Request a fresh verification code.',
    });
    return;
  }

  const a = Buffer.from(challenge.code, 'utf8');
  const b = Buffer.from(code, 'utf8');
  const matched = a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!matched) {
    res.status(400).json({
      valid: false,
      error: 'Incorrect verification code. Please check the 6 digits and try again.',
    });
    return;
  }

  otpChallenges.delete(key);
  res.json({ valid: true, phone: challenge.phone });
});

router.post('/ai/motherguard-assist', rateLimit(40, 60_000), async (req, res) => {
  try {
    const {
      taskType = 'reminder',
      language = 'en',
      question = '',
      metrics = {},
    } = req.body as {
      taskType?:
        | 'reminder'
        | 'missed_followup'
        | 'growth_highlight'
        | 'ask'
        | 'wellness_weekly_summary'
        | 'wellness_meal_ideas';
      language?: 'en' | 'ml';
      question?: string;
      metrics?: {
        ageLabel?: string;
        category?: string;
        pregnancyWeek?: number;
        hemoglobin?: number;
        bpReading?: string;
        missedCheckupsCount?: number;
        missedVaccinesCount?: number;
        dueSoonVaccinesCount?: number;
        growthStatusNote?: string;
        weightTrendKg?: number | null;
        wellnessStage?: string;
        foodPreference?: string;
        allergyKeywords?: string[];
        adherencePct?: number;
        waterAvgGlasses?: number;
        exerciseSessionsCount?: number;
      };
    };

    const safeQuestion = sanitizeText(question, 300).replace(/\+?\d[\d\s-]{7,}/g, '[redacted]');
    const safeSummary = JSON.stringify({
      ageLabel: sanitizeText(metrics.ageLabel, 40),
      category: sanitizeText(metrics.category, 20),
      pregnancyWeek: typeof metrics.pregnancyWeek === 'number' ? metrics.pregnancyWeek : undefined,
      hemoglobin: typeof metrics.hemoglobin === 'number' ? metrics.hemoglobin : undefined,
      bpReading: sanitizeText(metrics.bpReading, 20),
      missedCheckupsCount: Number(metrics.missedCheckupsCount || 0),
      missedVaccinesCount: Number(metrics.missedVaccinesCount || 0),
      dueSoonVaccinesCount: Number(metrics.dueSoonVaccinesCount || 0),
      growthStatusNote: sanitizeText(metrics.growthStatusNote, 200),
      weightTrendKg: typeof metrics.weightTrendKg === 'number' ? metrics.weightTrendKg : null,
      wellnessStage: sanitizeText(metrics.wellnessStage, 30),
      foodPreference: sanitizeText(metrics.foodPreference, 24),
      allergyKeywords: Array.isArray(metrics.allergyKeywords)
        ? metrics.allergyKeywords.slice(0, 8).map((a) => sanitizeText(a, 24))
        : [],
      adherencePct: typeof metrics.adherencePct === 'number' ? metrics.adherencePct : undefined,
      waterAvgGlasses:
        typeof metrics.waterAvgGlasses === 'number' ? metrics.waterAvgGlasses : undefined,
      exerciseSessionsCount:
        typeof metrics.exerciseSessionsCount === 'number'
          ? metrics.exerciseSessionsCount
          : undefined,
    });

    const ai = getAiClient();
    const langInstruction =
      language === 'ml'
        ? 'Respond in simple, clear Malayalam suitable for mothers and Anganwadi workers.'
        : 'Respond in simple, warm, clear English suitable for mothers and Anganwadi workers.';

    let prompt = '';
    if (taskType === 'reminder') {
      prompt = `Generate a concise 2-3 sentence personalized care reminder from these anonymized care metrics: ${safeSummary}`;
    } else if (taskType === 'missed_followup') {
      prompt = `Draft a supportive 2-3 sentence Anganwadi worker follow-up plan for missed check-ups/vaccines from these anonymized metrics: ${safeSummary}`;
    } else if (taskType === 'growth_highlight') {
      prompt = `Highlight key child growth attention points in 2-3 simple sentences from these anonymized metrics: ${safeSummary}`;
    } else if (taskType === 'wellness_weekly_summary') {
      prompt = `Write a warm, encouraging 3-sentence weekly maternal wellness summary from these anonymized habits: ${safeSummary}. Do NOT give any calorie numbers, weight-loss advice, or medicine dosages.`;
    } else if (taskType === 'wellness_meal_ideas') {
      prompt = `Suggest 3 comforting, iron-and-calcium-friendly Kerala/Indian home meal ideas (bulleted) respecting these anonymized preferences & allergies: ${safeSummary}. Do NOT include calorie counts, crash-diet advice, or supplement dosages.`;
    } else {
      prompt = `Answer this care coordination question safely in 2-4 concise sentences using anonymized context ${safeSummary}. Question: ${safeQuestion}`;
    }

    const response = await generateContentWithRetry(ai, {
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: [
          'You are MOTHERGUARD Care Coordination Assistant.',
          'CRITICAL GUARDRAIL: Never diagnose, prescribe medication, give supplement dosages, give calorie targets, or suggest weight-loss goals. Only provide warm supportive reminders, gentle nutrition/movement encouragement, and attention prompts to share with doctors or Anganwadi workers.',
          langInstruction,
        ].join(' '),
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const text = (response.text ?? '').trim();
    if (!text) {
      res.status(502).json({ error: 'Empty response from Gemini.' });
      return;
    }

    res.json({ text, source: 'ai', modelUsed: 'gemini-4-hydrogen' });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message, source: 'fallback_needed' });
  }
});

// Ensure unknown /api/* requests always return JSON instead of falling through to SPA index.html
router.use((req, res) => {
  res.status(404).json({
    ok: false,
    valid: false,
    error: `Unknown API endpoint: ${req.method} ${req.originalUrl}`,
  });
});

export default router;

