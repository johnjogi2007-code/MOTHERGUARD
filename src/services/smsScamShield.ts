export interface RawSpamRecord {
  label: 'ham' | 'spam';
  message: string;
}

export interface SpamDatasetStats {
  total: number;
  hamCount: number;
  spamCount: number;
  sampleSpam: string[];
  sampleHam: string[];
}

export interface SmsShieldModel {
  stats: SpamDatasetStats;
  vocabSize: number;
  logPriorHam: number;
  logPriorSpam: number;
  hamCounts: Map<string, number>;
  spamCounts: Map<string, number>;
  totalHamTokens: number;
  totalSpamTokens: number;
}

export interface SmsScamVerdict {
  label: 'ham' | 'spam';
  riskLevel: 'Safe Official Alert' | 'Caution — Review Carefully' | 'High Risk SMS Scam';
  confidencePct: number;
  reasons: string[];
  guidance: string;
}

const DATASET_URL = '/assets/aistudio/spam_221ae9a2.json';

let cachedModelPromise: Promise<SmsShieldModel> | null = null;

function tokenize(text: string): string[] {
  const lower = text.toLowerCase();
  const words = lower.match(/[a-z0-9']{2,}/g) || [];
  const signals: string[] = [];
  if (/https?:\/\/|www\.|bit\.ly|tinyurl/i.test(text)) signals.push('__has_url__');
  if (/£|\$|₹|rs\.?\s*\d|inr\s*\d|\bprize\b|\bwin(ner|ning)?\b|\bcash\b|\bjackpot\b/i.test(text)) {
    signals.push('__money_or_prize__');
  }
  if (/\b(claim|urgent|free|congratulations|selected|expire|verify\s*kyc|pay\s*fee|processing\s*fee)\b/i.test(text)) {
    signals.push('__urgency_or_bait__');
  }
  if (/\b\d{5,6}\b/.test(text) && /\b(txt|text|reply|call|sms)\b/i.test(text)) {
    signals.push('__shortcode_call_to_action__');
  }
  return [...words, ...signals];
}

export async function loadSmsShieldModel(): Promise<SmsShieldModel> {
  if (cachedModelPromise) return cachedModelPromise;

  cachedModelPromise = (async () => {
    const resp = await fetch(DATASET_URL);
    if (!resp.ok) {
      throw new Error('Could not load SMS scam dataset.');
    }
    const rows = (await resp.json()) as RawSpamRecord[];

    const hamCounts = new Map<string, number>();
    const spamCounts = new Map<string, number>();
    const vocab = new Set<string>();
    let hamCount = 0;
    let spamCount = 0;
    let totalHamTokens = 0;
    let totalSpamTokens = 0;
    const sampleSpam: string[] = [];
    const sampleHam: string[] = [];

    for (const row of rows) {
      if (!row || !row.message || (row.label !== 'ham' && row.label !== 'spam')) continue;
      const tokens = tokenize(row.message);
      if (row.label === 'spam') {
        spamCount += 1;
        if (sampleSpam.length < 6) sampleSpam.push(row.message);
        for (const tok of tokens) {
          vocab.add(tok);
          spamCounts.set(tok, (spamCounts.get(tok) || 0) + 1);
          totalSpamTokens += 1;
        }
      } else {
        hamCount += 1;
        if (sampleHam.length < 6 && row.message.length > 25 && row.message.length < 180) {
          sampleHam.push(row.message);
        }
        for (const tok of tokens) {
          vocab.add(tok);
          hamCounts.set(tok, (hamCounts.get(tok) || 0) + 1);
          totalHamTokens += 1;
        }
      }
    }

    const total = Math.max(1, hamCount + spamCount);
    return {
      stats: {
        total: hamCount + spamCount,
        hamCount,
        spamCount,
        sampleSpam,
        sampleHam,
      },
      vocabSize: Math.max(1, vocab.size),
      logPriorHam: Math.log((hamCount + 1) / (total + 2)),
      logPriorSpam: Math.log((spamCount + 1) / (total + 2)),
      hamCounts,
      spamCounts,
      totalHamTokens,
      totalSpamTokens,
    };
  })().catch((err) => {
    cachedModelPromise = null;
    throw err;
  });

  return cachedModelPromise;
}

export function classifySmsMessage(
  rawText: string,
  model?: SmsShieldModel | null
): SmsScamVerdict {
  const text = rawText.trim();
  if (!text) {
    return {
      label: 'ham',
      riskLevel: 'Safe Official Alert',
      confidencePct: 50,
      reasons: ['Enter an SMS message to scan for phishing or scam indicators.'],
      guidance: 'MOTHERGUARD and ICDS Anganwadi centres never ask for fees or bank PINs.',
    };
  }

  const reasons: string[] = [];
  let domainSpamBoost = 0;
  let domainHamBoost = 0;

  // Maternal/Anganwadi safety heuristics
  const hasOfficialPrefix = /\[MOTHERGUARD|MOTHERGUARD Security|UIP Alert|Anganwadi|ICDS/i.test(text);
  const hasGoogleMapsSos = /EMERGENCY SOS/i.test(text) && /https:\/\/maps\.google\.com\/\?q=/i.test(text);

  if (hasOfficialPrefix || hasGoogleMapsSos) {
    domainHamBoost += 3.5;
    reasons.push('Matches verified MOTHERGUARD / ICDS Anganwadi alert structure');
  }

  if (/(http:\/\/|www\.|bit\.ly|tinyurl|claim|jackpot|won\b|winner|prize|lottery)/i.test(text) && !hasGoogleMapsSos) {
    domainSpamBoost += 3.2;
    reasons.push('Contains suspicious promotional link or prize-claim phrasing');
  }
  if (/(pay\s*(rs|₹|inr|fee)|processing\s*fee|registration\s*fee|upi\s*pin|share\s*otp|bank\s*kyc|sim\s*block)/i.test(text)) {
    domainSpamBoost += 4.0;
    reasons.push('Requests payment, KYC, or private OTP/PIN — major scam indicator');
  }
  if (/(free\s*entry|std\s*txt|t&c|apply\s*08\d{2}|call\s*090\d|txt\s*[a-z0-9]+\s*to\s*\d{4,6})/i.test(text)) {
    domainSpamBoost += 3.0;
    reasons.push('Matches premium-rate shortcode or bulk promotional spam pattern');
  }

  let spamProbability = 0.5;

  if (model) {
    const tokens = tokenize(text);
    let scoreHam = model.logPriorHam + domainHamBoost;
    let scoreSpam = model.logPriorSpam + domainSpamBoost;

    const hamDenom = model.totalHamTokens + model.vocabSize;
    const spamDenom = model.totalSpamTokens + model.vocabSize;

    for (const tok of tokens) {
      const hCount = (model.hamCounts.get(tok) || 0) + 1;
      const sCount = (model.spamCounts.get(tok) || 0) + 1;
      scoreHam += Math.log(hCount / hamDenom);
      scoreSpam += Math.log(sCount / spamDenom);
    }

    const maxScore = Math.max(scoreHam, scoreSpam);
    const expHam = Math.exp(scoreHam - maxScore);
    const expSpam = Math.exp(scoreSpam - maxScore);
    spamProbability = expSpam / (expHam + expSpam);
  } else {
    const diff = domainSpamBoost - domainHamBoost;
    spamProbability = 1 / (1 + Math.exp(-diff));
  }

  const isSpam = spamProbability >= 0.55;
  const confidencePct = Math.min(
    99,
    Math.max(55, Math.round((isSpam ? spamProbability : 1 - spamProbability) * 100))
  );

  if (isSpam) {
    if (reasons.length === 0) {
      reasons.push('Language closely matches spam/phishing messages in the trained SMS corpus');
    }
    return {
      label: 'spam',
      riskLevel: confidencePct >= 75 ? 'High Risk SMS Scam' : 'Caution — Review Carefully',
      confidencePct,
      reasons,
      guidance:
        'Do not click links, call unknown premium numbers, or pay fees. All UIP vaccines & Anganwadi maternal services are free.',
    };
  }

  if (reasons.length === 0) {
    reasons.push('Normal conversational or healthcare alert wording with no scam triggers');
  }

  return {
    label: 'ham',
    riskLevel: 'Safe Official Alert',
    confidencePct,
    reasons,
    guidance:
      'No scam patterns detected. Verify sender or visit your registered ICDS Anganwadi centre directly if unsure.',
  };
}
