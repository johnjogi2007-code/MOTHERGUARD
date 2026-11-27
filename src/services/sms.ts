import { SmsMessage } from '../types/motherguard';
import {
  addSmsMessage,
  formatLocalDateTime,
  syncZohoLogStatuses,
  updateSmsMessageById,
} from './db';
import { getBackendSettings, resolveBackendEndpoint } from './settings';

export interface SendSmsPayload {
  to: string;
  recipientName: string;
  message: string;
  category: SmsMessage['category'];
}

export interface SendSmsOptions {
  recipientName?: string;
  category?: SmsMessage['category'];
  existingOutboxId?: string;
  silentToast?: boolean;
}

export interface SendSmsResult {
  ok: boolean;
  to: string;
  status: 'Sent' | 'Failed';
  sid?: string;
  error?: string;
  smsMessage: SmsMessage;
}

export type CcaiSmsMode = 'sessionless' | 'outbound';

export interface SmsGatewayStatus {
  liveCarrierReady: boolean;
  activeProvider: string | null;
  configuredProviders: string[];
  supportedProviders: string[];
  ccaiDefaultMode?: CcaiSmsMode;
}

export interface ZohoLogEntry {
  logid?: string;
  country?: string;
  customerNumber?: string;
  senderId?: string;
  message?: string;
  messageType?: string;
  sentTime?: string;
  status?: string;
  isMMS?: boolean;
}

export interface SmsFailedEventDetail {
  outboxId: string;
  to: string;
  recipientName: string;
  message: string;
  category: SmsMessage['category'];
  error: string;
}

interface QueuedOfflineAlert {
  outboxId: string;
  payload: SendSmsPayload & {
    vaccineName?: string;
    dueDate?: string;
    centreName?: string;
    smsMode?: CcaiSmsMode;
  };
  queuedAtIso: string;
}

const OFFLINE_QUEUE_KEY = 'motherguard_offline_sms_queue_v1';

export function normalizeIndianPhone(rawPhone: string): string {
  const stripped = rawPhone.replace(/[\s()-]/g, '').trim();
  if (!stripped) return '';
  if (stripped.startsWith('+')) {
    const digits = stripped.replace(/\D/g, '');
    if (digits.length === 10) return `+91${digits}`;
    return `+${digits}`;
  }
  const digits = stripped.replace(/\D/g, '');
  if (/^\d{10}$/.test(digits)) {
    return `+91${digits}`;
  }
  if (/^0\d{10}$/.test(digits)) {
    return `+91${digits.slice(1)}`;
  }
  if (/^91\d{10}$/.test(digits)) {
    return `+${digits}`;
  }
  return digits ? `+${digits}` : stripped;
}

function readOfflineQueue(): QueuedOfflineAlert[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOfflineQueue(items: QueuedOfflineAlert[]): void {
  localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
}

export function getOfflineSmsQueueCount(): number {
  return readOfflineQueue().length;
}

function notifyOutboxChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('motherguard:sms-outbox-changed'));
  }
}

function notifySmsFailed(detail: SmsFailedEventDetail): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<SmsFailedEventDetail>('motherguard:sms-failed', { detail })
    );
  }
}

function logSmsAttempt(
  normalizedTo: string,
  cleanMessage: string,
  options: SendSmsOptions,
  patch: {
    status: 'Sent' | 'Failed';
    sid?: string;
    provider?: string;
    carrierNote?: string;
  }
): SmsMessage {
  const recipientName = options.recipientName?.trim() || 'Recipient';
  const category = options.category || 'general';
  const formattedTime = formatLocalDateTime(new Date());

  if (options.existingOutboxId) {
    const updatedList = updateSmsMessageById(options.existingOutboxId, {
      to: normalizedTo,
      message: cleanMessage,
      time: formattedTime,
      status: patch.status,
      sid: patch.sid,
      dispatchId: patch.sid,
      provider: patch.provider || 'backend_api',
      carrierNote: patch.carrierNote,
    });
    notifyOutboxChanged();
    const matched = updatedList.find((m) => m.id === options.existingOutboxId);
    if (matched) return matched;
  }

  const created = addSmsMessage({
    to: normalizedTo,
    recipientName,
    message: cleanMessage,
    category,
    status: patch.status,
    sid: patch.sid,
    dispatchId: patch.sid,
    provider: patch.provider || 'backend_api',
    carrierNote: patch.carrierNote,
  });
  notifyOutboxChanged();
  return created;
}

interface ParsedApiResponse<T> {
  isJson: boolean;
  isHtmlFallback: boolean;
  data: T;
}

async function parseJsonApiResponse<T extends Record<string, unknown>>(
  resp: Response
): Promise<ParsedApiResponse<T>> {
  const contentType = (resp.headers.get('content-type') || '').toLowerCase();
  const rawText = await resp.text().catch(() => '');
  const trimmed = rawText.trim();
  const looksLikeHtml =
    contentType.includes('text/html') ||
    trimmed.startsWith('<!DOCTYPE') ||
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<html');

  if (looksLikeHtml) {
    return {
      isJson: false,
      isHtmlFallback: true,
      data: {} as T,
    };
  }

  if (!trimmed) {
    return {
      isJson: false,
      isHtmlFallback: false,
      data: {} as T,
    };
  }

  try {
    const parsed = JSON.parse(trimmed) as T;
    return {
      isJson: true,
      isHtmlFallback: false,
      data: parsed,
    };
  } catch {
    return {
      isJson: false,
      isHtmlFallback: false,
      data: {} as T,
    };
  }
}

function htmlFallbackError(endpointUrl: string, status: number): string {
  return `Backend URL returned a web page (HTTP ${status} HTML) instead of the API at ${endpointUrl}. Open Backend Setup / Settings and click "Use App Server" or enter a valid backend URL.`;
}

export async function sendSms(
  to: string,
  message: string,
  options: SendSmsOptions = {}
): Promise<SendSmsResult> {
  const normalizedTo = normalizeIndianPhone(to);
  const cleanMessage = message.trim();
  const digitsCount = normalizedTo.replace(/\D/g, '').length;

  const failWith = (errorText: string): SendSmsResult => {
    const smsMessage = logSmsAttempt(normalizedTo || to.trim(), cleanMessage, options, {
      status: 'Failed',
      provider: 'backend_api',
      carrierNote: errorText,
    });
    if (!options.silentToast) {
      notifySmsFailed({
        outboxId: smsMessage.id,
        to: normalizedTo || to.trim(),
        recipientName: options.recipientName?.trim() || 'Recipient',
        message: cleanMessage,
        category: options.category || 'general',
        error: errorText,
      });
    }
    return {
      ok: false,
      to: normalizedTo || to.trim(),
      status: 'Failed',
      error: errorText,
      smsMessage,
    };
  };

  if (digitsCount < 10 || digitsCount > 15) {
    return failWith('Invalid phone number. Enter a 10-digit Indian mobile number or +E.164 format.');
  }
  if (!cleanMessage) {
    return failWith('Cannot send an empty SMS message.');
  }

  const { backendUrl, apiKey } = getBackendSettings();
  const resolved = resolveBackendEndpoint(backendUrl, '/api/sms/send');
  if (!resolved.ok) {
    return failWith(resolved.error);
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return failWith('Device is offline. Reconnect to send SMS through your backend API.');
  }

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (apiKey) {
      headers['x-api-key'] = apiKey;
    }

    const resp = await fetch(resolved.url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        to: normalizedTo,
        message: cleanMessage,
      }),
    });

    const parsed = await parseJsonApiResponse<{
      ok?: boolean;
      sid?: string;
      error?: string;
      message?: string;
      provider?: string;
    }>(resp);

    if (parsed.isHtmlFallback || !parsed.isJson) {
      return failWith(
        parsed.isHtmlFallback
          ? htmlFallbackError(resolved.url, resp.status)
          : `Backend returned a non-JSON response (HTTP ${resp.status}). Check Backend URL in Settings.`
      );
    }

    const data = parsed.data;
    if (!resp.ok || data.ok !== true) {
      const errMsg =
        data.error ||
        data.message ||
        `Backend returned HTTP ${resp.status} without ok: true.`;
      return failWith(errMsg);
    }

    const sid = data.sid || undefined;
    const smsMessage = logSmsAttempt(normalizedTo, cleanMessage, options, {
      status: 'Sent',
      sid,
      provider: data.provider || 'backend_api',
      carrierNote: undefined,
    });

    return {
      ok: true,
      to: normalizedTo,
      status: 'Sent',
      sid,
      smsMessage,
    };
  } catch (err) {
    const exactError =
      err instanceof Error
        ? err.message
        : 'Unable to reach backend SMS server.';
    return failWith(exactError);
  }
}

export async function retryFailedSms(msg: SmsMessage): Promise<SendSmsResult> {
  return sendSms(msg.to, msg.message, {
    recipientName: msg.recipientName,
    category: msg.category,
    existingOutboxId: msg.id,
  });
}

export async function testBackendConnection(
  backendUrl: string,
  apiKey: string
): Promise<{
  ok: boolean;
  message: string;
  details?: Record<string, unknown>;
}> {
  const resolved = resolveBackendEndpoint(backendUrl, '/api/health');
  if (!resolved.ok) {
    return { ok: false, message: resolved.error };
  }

  try {
    const headers: Record<string, string> = {};
    if (apiKey.trim()) {
      headers['x-api-key'] = apiKey.trim();
    }
    const resp = await fetch(resolved.url, {
      method: 'GET',
      headers,
    });
    const parsed = await parseJsonApiResponse<Record<string, unknown>>(resp);
    if (parsed.isHtmlFallback || !parsed.isJson) {
      return {
        ok: false,
        message: parsed.isHtmlFallback
          ? htmlFallbackError(resolved.url, resp.status)
          : `Health endpoint returned a non-JSON response (HTTP ${resp.status}).`,
      };
    }
    const data = parsed.data;
    if (!resp.ok || data.ok !== true) {
      return {
        ok: false,
        message: String(
          data.error || data.message || `Health check failed with HTTP ${resp.status}`
        ),
        details: data,
      };
    }
    return {
      ok: true,
      message: `Connected to ${resolved.url} (HTTP ${resp.status}).`,
      details: data,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? `Connection failed: ${err.message}`
          : 'Unable to reach backend /api/health endpoint.',
    };
  }
}

export async function sendOtpCode(
  phone: string,
  name: string
): Promise<{
  ok: boolean;
  phone: string;
  sid?: string;
  error?: string;
  carrierConfigured?: boolean;
  isHtmlFallback?: boolean;
}> {
  const normalizedPhone = normalizeIndianPhone(phone);
  const digits = normalizedPhone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) {
    return {
      ok: false,
      phone: normalizedPhone,
      error: 'Enter a valid 10-digit Indian mobile number (e.g. 9847021401).',
    };
  }
  if (!name.trim()) {
    return {
      ok: false,
      phone: normalizedPhone,
      error: 'Please enter your name before requesting a login code.',
    };
  }

  const { backendUrl, apiKey } = getBackendSettings();
  const resolved = resolveBackendEndpoint(backendUrl, '/api/otp/send');
  if (!resolved.ok) {
    return { ok: false, phone: normalizedPhone, error: resolved.error };
  }

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiKey) headers['x-api-key'] = apiKey;

    const resp = await fetch(resolved.url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ phone: normalizedPhone, name: name.trim() }),
    });
    const parsed = await parseJsonApiResponse<{
      ok?: boolean;
      sent?: boolean;
      phone?: string;
      sid?: string;
      error?: string;
      message?: string;
      carrierConfigured?: boolean;
    }>(resp);

    if (parsed.isHtmlFallback || !parsed.isJson) {
      return {
        ok: false,
        phone: normalizedPhone,
        isHtmlFallback: parsed.isHtmlFallback,
        error: parsed.isHtmlFallback
          ? htmlFallbackError(resolved.url, resp.status)
          : `OTP server returned a non-JSON response (HTTP ${resp.status}). Check Backend URL in Settings.`,
      };
    }

    const data = parsed.data;
    if (!resp.ok || data.ok !== true) {
      return {
        ok: false,
        phone: normalizedPhone,
        carrierConfigured: data.carrierConfigured,
        error:
          data.error ||
          data.message ||
          `Could not send verification code (HTTP ${resp.status}).`,
      };
    }

    return {
      ok: true,
      phone: data.phone || normalizedPhone,
      sid: data.sid,
      carrierConfigured: true,
    };
  } catch (err) {
    return {
      ok: false,
      phone: normalizedPhone,
      error: err instanceof Error ? err.message : 'Unable to reach OTP backend.',
    };
  }
}

export async function verifyOtpCode(
  phone: string,
  code: string
): Promise<{ valid: boolean; phone: string; expired?: boolean; error?: string }> {
  const normalizedPhone = normalizeIndianPhone(phone);
  const cleanCode = code.trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    return {
      valid: false,
      phone: normalizedPhone,
      error: 'Enter the full 6-digit numeric code.',
    };
  }

  const { backendUrl, apiKey } = getBackendSettings();
  const resolved = resolveBackendEndpoint(backendUrl, '/api/otp/verify');
  if (!resolved.ok) {
    return { valid: false, phone: normalizedPhone, error: resolved.error };
  }

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiKey) headers['x-api-key'] = apiKey;

    const resp = await fetch(resolved.url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ phone: normalizedPhone, code: cleanCode }),
    });
    const parsed = await parseJsonApiResponse<{
      valid?: boolean;
      phone?: string;
      expired?: boolean;
      error?: string;
      message?: string;
    }>(resp);

    if (parsed.isHtmlFallback || !parsed.isJson) {
      return {
        valid: false,
        phone: normalizedPhone,
        error: parsed.isHtmlFallback
          ? htmlFallbackError(resolved.url, resp.status)
          : `OTP verification endpoint returned a non-JSON response (HTTP ${resp.status}).`,
      };
    }

    const data = parsed.data;
    if (!resp.ok || data.valid !== true) {
      return {
        valid: false,
        phone: normalizedPhone,
        expired: Boolean(data.expired),
        error:
          data.error ||
          data.message ||
          (data.expired
            ? 'Code expired. Please request a new verification code.'
            : 'Invalid verification code. Please check and try again.'),
      };
    }

    return {
      valid: true,
      phone: data.phone || normalizedPhone,
    };
  } catch (err) {
    return {
      valid: false,
      phone: normalizedPhone,
      error: err instanceof Error ? err.message : 'Unable to verify OTP with backend.',
    };
  }
}

export async function fetchSmsGatewayStatus(): Promise<SmsGatewayStatus> {
  try {
    const { backendUrl, apiKey } = getBackendSettings();
    const healthEndpoint = resolveBackendEndpoint(backendUrl, '/api/health');
    if (healthEndpoint.ok) {
      const headers: Record<string, string> = {};
      if (apiKey) headers['x-api-key'] = apiKey;
      const resp = await fetch(healthEndpoint.url, { headers });
      if (resp.ok) {
        const parsed = await parseJsonApiResponse<{
          ok?: boolean;
          liveCarrierReady?: boolean;
          activeProvider?: string | null;
        }>(resp);
        if (parsed.isJson && parsed.data.ok === true) {
          return {
            liveCarrierReady: Boolean(parsed.data.liveCarrierReady),
            activeProvider: parsed.data.activeProvider || null,
            configuredProviders: parsed.data.activeProvider ? [parsed.data.activeProvider] : [],
            supportedProviders: ['zoho_voice', 'ccai_platform', 'twilio', 'msg91', 'fast2sms'],
          };
        }
      }
    }

    const resp = await fetch('/api/sms/status');
    if (!resp.ok) throw new Error('Status check failed');
    const parsed = await parseJsonApiResponse<SmsGatewayStatus & Record<string, unknown>>(resp);
    if (!parsed.isJson) throw new Error('Non-JSON status response');
    return parsed.data;
  } catch {
    return {
      liveCarrierReady: false,
      activeProvider: null,
      configuredProviders: [],
      supportedProviders: ['zoho_voice', 'ccai_platform', 'twilio', 'msg91', 'fast2sms'],
      ccaiDefaultMode: 'sessionless',
    };
  }
}

export async function dispatchAlertSms(
  payload: SendSmsPayload & {
    vaccineName?: string;
    dueDate?: string;
    centreName?: string;
    smsMode?: CcaiSmsMode;
  }
): Promise<SendSmsResult> {
  return sendSms(payload.to, payload.message, {
    recipientName: payload.recipientName,
    category: payload.category,
  });
}

export async function flushOfflineSmsQueue(): Promise<number> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
  const queue = readOfflineQueue();
  if (queue.length === 0) return 0;

  const remaining: QueuedOfflineAlert[] = [];
  let syncedCount = 0;

  for (const item of queue) {
    const res = await sendSms(item.payload.to, item.payload.message, {
      recipientName: item.payload.recipientName,
      category: item.payload.category,
      existingOutboxId: item.outboxId,
      silentToast: true,
    });
    if (res.ok) {
      syncedCount += 1;
    } else {
      remaining.push(item);
    }
  }

  writeOfflineQueue(remaining);
  window.dispatchEvent(new CustomEvent('motherguard:offline-queue-changed'));
  return syncedCount;
}

export async function fetchZohoVoiceLogs(customerNumber?: string): Promise<{
  configured: boolean;
  logs: ZohoLogEntry[];
  message?: string;
  error?: string;
}> {
  const qs = new URLSearchParams();
  if (customerNumber) qs.set('customerNumber', customerNumber);
  const resp = await fetch(`/api/sms/zoho-logs?${qs.toString()}`);
  const data = (await resp.json().catch(() => ({}))) as {
    configured?: boolean;
    logs?: ZohoLogEntry[];
    message?: string;
    error?: string;
  };
  const logs = Array.isArray(data.logs) ? data.logs : [];
  if (logs.length > 0) {
    syncZohoLogStatuses(logs);
  }
  return {
    configured: Boolean(data.configured),
    logs,
    message: data.message,
    error: data.error,
  };
}
