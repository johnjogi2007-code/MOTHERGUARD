import { FoodPreference, Language } from '../types/motherguard';

export const AI_DISCLAIMER =
  'AI is a reminder and attention-support tool; healthcare decisions remain with qualified professionals.';

export interface AnonymizedCareMetrics {
  ageLabel: string;
  category: 'pregnant' | 'mother' | 'child';
  pregnancyWeek?: number;
  hemoglobin?: number;
  bpReading?: string;
  missedCheckupsCount: number;
  missedVaccinesCount: number;
  dueSoonVaccinesCount: number;
  growthStatusNote?: string;
  weightTrendKg?: number | null;
}

export interface AnonymizedWellnessMetrics {
  wellnessStage: string;
  pregnancyWeek?: number;
  foodPreference: FoodPreference;
  allergyKeywords: string[];
  adherencePct: number;
  waterAvgGlasses: number;
  exerciseSessionsCount: number;
}

export interface WebSource {
  uri: string;
  title: string;
}

export interface AiAssistResult {
  text: string;
  badge: 'AI' | 'Basic';
  disclaimer: string;
  webSources?: WebSource[];
  error?: string;
}

async function callServerAi(
  taskType:
    | 'reminder'
    | 'missed_followup'
    | 'growth_highlight'
    | 'ask'
    | 'wellness_weekly_summary'
    | 'wellness_meal_ideas',
  metrics: Record<string, unknown>,
  language: Language,
  fallbackText: string,
  question?: string
): Promise<AiAssistResult> {
  // Never transmit personal names or phone numbers to AI
  const sanitizedPayload = {
    taskType,
    language,
    question: question ? question.replace(/\+?\d[\d\s-]{7,}/g, '[redacted]').slice(0, 300) : undefined,
    metrics,
  };

  try {
    const resp = await fetch('/api/ai/motherguard-assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sanitizedPayload),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { text?: string; source?: string };
      if (data.text && data.text.trim().length > 0 && data.source === 'ai') {
        return {
          text: data.text.trim(),
          badge: 'AI',
          disclaimer: AI_DISCLAIMER,
        };
      }
    }
  } catch {
    // Fall back gracefully to rule-based guidance
  }

  return {
    text: fallbackText,
    badge: 'Basic',
    disclaimer: AI_DISCLAIMER,
  };
}

function buildRuleBasedFallback(
  taskType: 'reminder' | 'missed_followup' | 'growth_highlight' | 'ask',
  metrics: AnonymizedCareMetrics,
  language: Language,
  question?: string
): string {
  const isMl = language === 'ml';

  if (taskType === 'reminder') {
    if (metrics.category === 'pregnant') {
      const weekInfo = metrics.pregnancyWeek ? `Week ${metrics.pregnancyWeek}` : 'current stage';
      const hbNote =
        metrics.hemoglobin && metrics.hemoglobin < 11
          ? isMl
            ? ' ഹീമോഗ്ലോബിൻ അളവ് ശ്രദ്ധിക്കേണ്ടതിനാൽ അയൺ ഗുളികകളും ഇലക്കറികളും മുടക്കാതെ കഴിക്കുക.'
            : ' Recorded hemoglobin is slightly low — please prioritize daily IFA tablets (as prescribed by your doctor) and iron-rich meals.'
          : '';
      return isMl
        ? `ഓർമ്മപ്പെടുത്തൽ (${weekInfo}): നിങ്ങളുടെ അടുത്ത ANC പരിശോധനയ്ക്കായി അങ്കണവാടി അല്ലെങ്കിൽ ഹെൽത്ത് സെന്റർ സന്ദർശിക്കുക.${hbNote}`
        : `Care Reminder (${weekInfo}): Please attend your upcoming ANC check-up and carry your maternal health card.${hbNote}`;
    }
    if (metrics.missedVaccinesCount > 0 || metrics.dueSoonVaccinesCount > 0) {
      return isMl
        ? `വാക്സിനേഷൻ ഓർമ്മപ്പെടുത്തൽ: കുഞ്ഞിന്റെ ${metrics.missedVaccinesCount} മുടങ്ങിയതും ${metrics.dueSoonVaccinesCount} വരാനിരിക്കുന്നതുമായ വാക്സിനുകൾക്കായി അടുത്ത അങ്കണവാടി സന്ദർശിക്കുക.`
        : `Immunization Reminder: There ${metrics.missedVaccinesCount > 0 ? `is ${metrics.missedVaccinesCount} overdue` : `are ${metrics.dueSoonVaccinesCount} upcoming`} child vaccine schedule item(s). Please visit your Anganwadi or PHC immunization clinic on Wed/Thu morning.`;
    }
    return isMl
      ? 'പതിവ് പോഷകാഹാരവും കുഞ്ഞിന്റെ ഭാരം അളക്കലും ഈ മാസം അങ്കണവാടിയിൽ പൂർത്തിയാക്കുക.'
      : 'Routine Care Reminder: Keep up regular nutritious meals and monthly Anganwadi growth weighing.';
  }

  if (taskType === 'missed_followup') {
    const totalMissed = metrics.missedCheckupsCount + metrics.missedVaccinesCount;
    if (totalMissed === 0) {
      return isMl
        ? 'നിലവിൽ മുടങ്ങിയ പരിശോധനകളോ വാക്സിനുകളോ ഇല്ല. പതിവ് ഫോളോ-അപ്പ് തുടരുക.'
        : 'Follow-up Note: No overdue check-ups or missed vaccines are currently flagged for this profile. Continue routine monthly check-ins.';
    }
    return isMl
      ? `പ്രവർത്തക ഫോളോ-അപ്പ് കുറിപ്പ്: ${metrics.missedCheckupsCount} മുടങ്ങിയ ANC പരിശോധനയും ${metrics.missedVaccinesCount} മുടങ്ങിയ വാക്സിനും രേഖപ്പെടുത്തിയിട്ടുണ്ട്. കുടുംബവുമായി ഫോണിൽ ബന്ധപ്പെട്ട് പുതിയ തീയതി നിശ്ചയിക്കുക.`
      : `Worker Follow-up Draft: ${metrics.missedCheckupsCount} missed check-up(s) and ${metrics.missedVaccinesCount} overdue vaccine(s) detected (${metrics.ageLabel}). Suggested action: Send an SMS reminder today, confirm transport or home-visit support within 48 hours, and log attendance at the nearest Anganwadi centre.`;
  }

  if (taskType === 'growth_highlight') {
    const trendNote = metrics.growthStatusNote || 'Review monthly weight and height progression.';
    return isMl
      ? `വളർച്ചാ അവലോകനം (${metrics.ageLabel}): ${trendNote} പോഷകാഹാര രേഖകളും തുടർപരിശോധനയും അങ്കണവാടി വഴി ഉറപ്പാക്കുക.`
      : `Growth Attention Summary (${metrics.ageLabel}): ${trendNote} Review complementary feeding frequency, MUAC check, and follow-up weighing with the Anganwadi worker and pediatrician.`;
  }

  const q = (question || '').trim();
  return isMl
    ? `നിങ്ങളുടെ ചോദ്യം ("${q || 'പരിചരണ സഹായം'}") ശ്രദ്ധിച്ചു: അങ്കണവാടി പ്രവർത്തകയുമായി ബന്ധപ്പെട്ട് പരിശോധന തീയതികളും പോഷകാഹാര നിർദ്ദേശങ്ങളും ഉറപ്പുവരുത്തുക. അടിയന്തര ലക്ഷണങ്ങളുണ്ടെങ്കിൽ ഉടൻ ആശുപത്രിയിൽ എത്തുക.`
    : `Care Coordination Guidance: Based on recorded ${metrics.category} metrics (${metrics.ageLabel}), keep scheduled Anganwadi visits up to date, track daily nutrition logs, and use Nearby Centres or SOS immediately if any urgent warning signs appear.${q ? ` (Topic noted: "${q}")` : ''}`;
}

export function generatePersonalizedReminder(
  metrics: AnonymizedCareMetrics,
  language: Language
): Promise<AiAssistResult> {
  return callServerAi(
    'reminder',
    { ...metrics },
    language,
    buildRuleBasedFallback('reminder', metrics, language)
  );
}

export function generateMissedAppointmentFollowUp(
  metrics: AnonymizedCareMetrics,
  language: Language
): Promise<AiAssistResult> {
  return callServerAi(
    'missed_followup',
    { ...metrics },
    language,
    buildRuleBasedFallback('missed_followup', metrics, language)
  );
}

export function generateGrowthTrendHighlight(
  metrics: AnonymizedCareMetrics,
  language: Language
): Promise<AiAssistResult> {
  return callServerAi(
    'growth_highlight',
    { ...metrics },
    language,
    buildRuleBasedFallback('growth_highlight', metrics, language)
  );
}

export function askCareAssistant(
  question: string,
  metrics: AnonymizedCareMetrics,
  language: Language
): Promise<AiAssistResult> {
  return callServerAi(
    'ask',
    { ...metrics },
    language,
    buildRuleBasedFallback('ask', metrics, language, question),
    question
  );
}

export async function askCareWebSearch(
  question: string,
  metrics: AnonymizedCareMetrics,
  language: Language
): Promise<AiAssistResult> {
  const sanitizedQuestion = question
    .replace(/\+?\d[\d\s-]{7,}/g, '[redacted]')
    .trim()
    .slice(0, 300);

  const anonymizedSummary = [
    `Stage/Age: ${metrics.ageLabel}`,
    `Category: ${metrics.category}`,
    typeof metrics.pregnancyWeek === 'number' ? `Pregnancy week: ${metrics.pregnancyWeek}` : '',
    `Language preference: ${language === 'ml' ? 'Malayalam' : 'English'}`,
  ]
    .filter(Boolean)
    .join(', ');

  try {
    const resp = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [
          {
            role: 'user',
            text:
              language === 'ml'
                ? `${sanitizedQuestion} (Respond clearly in Malayalam with trusted public maternal/child health guidance.)`
                : sanitizedQuestion,
          },
        ],
        mode: 'balanced',
        useSearchGrounding: true,
        beneficiaryContext: anonymizedSummary,
      }),
    });

    const data = (await resp.json().catch(() => ({}))) as {
      text?: string;
      webSources?: WebSource[];
      error?: string;
    };

    if (!resp.ok || !data.text) {
      return {
        text: '',
        badge: 'AI',
        disclaimer: AI_DISCLAIMER,
        error:
          data.error ||
          `Web search request failed (HTTP ${resp.status}). Check GEMINI_API_KEY in Settings > Secrets.`,
      };
    }

    const safeSources = Array.isArray(data.webSources)
      ? data.webSources.filter(
          (src) => typeof src?.uri === 'string' && /^https?:\/\//i.test(src.uri)
        )
      : [];

    return {
      text: data.text.trim(),
      badge: 'AI',
      disclaimer: AI_DISCLAIMER,
      webSources: safeSources,
    };
  } catch (err) {
    return {
      text: '',
      badge: 'AI',
      disclaimer: AI_DISCLAIMER,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to reach Web Search grounding endpoint.',
    };
  }
}

export function generateWellnessWeeklySummary(
  metrics: AnonymizedWellnessMetrics,
  language: Language
): Promise<AiAssistResult> {
  const isMl = language === 'ml';
  const fallback = isMl
    ? `ആഴ്ചതോറുമുള്ള വെൽനെസ് സംഗ്രഹം (${metrics.wellnessStage}): കഴിഞ്ഞ 7 ദിവസത്തിൽ ശരാശരി ${metrics.adherencePct}% ശീലങ്ങളും ദിവസം ${metrics.waterAvgGlasses} ഗ്ലാസ് വെള്ളവും ${metrics.exerciseSessionsCount} ലഘു വ്യായാമ സെഷനുകളും പൂർത്തിയാക്കി. ചെറിയ തുടർച്ച തന്നെയാണ് ഏറ്റവും പ്രധാനം — ഡോക്ടറുടെയും അങ്കണവാടി പ്രവർത്തകയുടെയും ഉപദേശം തുടരുക.`
    : `Weekly Gentle Summary (${metrics.wellnessStage}): You averaged ${metrics.adherencePct}% daily care consistency, ~${metrics.waterAvgGlasses} glasses of water/day, and ${metrics.exerciseSessionsCount} gentle movement sessions this week. Every small nourishing step counts — please share any tiredness or questions at your next doctor or Anganwadi check-in.`;

  return callServerAi('wellness_weekly_summary', { ...metrics }, language, fallback);
}

export function generateWellnessMealIdeas(
  metrics: AnonymizedWellnessMetrics,
  language: Language
): Promise<AiAssistResult> {
  const allergyNote = metrics.allergyKeywords.filter(Boolean).join(', ');
  const avoidLower = allergyNote.toLowerCase();
  const hasDairyAllergy = avoidLower.includes('dairy') || avoidLower.includes('milk');
  const hasPeanutAllergy = avoidLower.includes('peanut') || avoidLower.includes('nut');

  const ideas: string[] = [];
  ideas.push(
    '1. Steamed Ragi Puttu with Green Gram (Cherupayar) Curry & ripe banana — comforting iron, calcium, and gentle fiber.'
  );
  if (metrics.foodPreference === 'non_vegetarian' && !avoidLower.includes('fish') && !avoidLower.includes('seafood')) {
    ideas.push(
      '2. Matta Rice with Drumstick Leaves (Muringayila) Thoran, Dal & well-cooked Sardine (Mathi) — folate, iron, and natural DHA.'
    );
  } else if (metrics.foodPreference === 'eggetarian' && !avoidLower.includes('egg')) {
    ideas.push(
      '2. Soft Appam with Vegetable Kurma & 1 well-cooked Boiled Egg — easy-to-digest protein and choline.'
    );
  } else {
    ideas.push(
      `2. Matta Rice with Spinach (Cheera) Thoran, Parippu Dal & ${hasDairyAllergy ? 'lemon rasam' : 'fresh curd'} — natural folate and plant protein.`
    );
  }
  ideas.push(
    `3. Amrutham Nutrimix warm porridge or Rice Kanji with ${hasPeanutAllergy ? 'roasted sesame seeds & dates' : 'soaked almonds & dates'} — warm, soothing nourishment (general guidance only).`
  );

  const fallback =
    language === 'ml'
      ? `നിങ്ങളുടെ ഭക്ഷണരീതിക്കനുസരിച്ച 3 ലളിതമായ കേരളീയ വിഭവങ്ങൾ (${metrics.foodPreference}):\n${ideas.join('\n')}`
      : `3 Gentle Kerala Meal Ideas (${metrics.foodPreference}${allergyNote ? `, avoiding: ${allergyNote}` : ''}):\n${ideas.join('\n')}`;

  return callServerAi('wellness_meal_ideas', { ...metrics }, language, fallback);
}
