import {
  Beneficiary,
  DailyWellnessLog,
  DayDietPlan,
  DietPlan,
  ExerciseItem,
  ExercisePlan,
  FoodPreference,
  MealOptionItem,
  MealSlotKey,
  WellnessBadge,
  WellnessProfile,
} from '../types/motherguard';

export const WELLNESS_SAFETY_BANNER =
  "General guidance only. Please follow your doctor's or Anganwadi worker's advice.";

export const WATER_TARGET_LABEL =
  'Gentle daily target: around 8–10 glasses unless your doctor advises otherwise';

export const SUPPLEMENT_REMINDER_LABEL =
  'Iron, folic acid & calcium reminders (as prescribed by your doctor)';

export const ALLERGY_CHIP_OPTIONS = [
  'Peanuts',
  'Dairy / Milk',
  'Eggs',
  'Seafood / Fish',
  'Gluten / Wheat',
  'Soy',
];

export const SYMPTOM_OPTIONS = [
  'Nausea',
  'Backache',
  'Mild swelling',
  'Heartburn',
  'Fatigue',
  'Leg cramps',
];

export const RISK_CONDITION_LABELS: Record<
  WellnessProfile['riskConditions'][number],
  string
> = {
  diabetes: 'Gestational / Pre-existing Diabetes',
  high_bp: 'High Blood Pressure',
  bleeding_history: 'Bleeding History',
  twin_pregnancy: 'Twin / Multiple Pregnancy',
  other: 'Other Doctor-Flagged Condition',
};

export const EXERCISE_RED_FLAGS: string[] = [
  'Dizziness or feeling faint',
  'Chest pain or tightness',
  'Vaginal bleeding or fluid leaking',
  'Severe headache or blurred vision',
  'Sudden swelling of face, hands, or feet',
  'Reduced baby movement',
  'Regular painful contractions',
  'Shortness of breath before starting',
];

export const FOODS_TO_LIMIT_OR_AVOID: Array<{ item: string; note: string }> = [
  {
    item: 'Raw or undercooked eggs, meat, poultry, or shellfish',
    note: 'Cook thoroughly until piping hot — ask your doctor if unsure.',
  },
  {
    item: 'Unpasteurized milk, soft unpasteurized cheeses, or unwashed salads/sprouts',
    note: 'Boil fresh milk well and wash fruits/vegetables thoroughly — ask your doctor if unsure.',
  },
  {
    item: 'High-mercury large sea fish (shark, king mackerel/neymeen in excess, swordfish)',
    note: 'Prefer small fresh fish like sardines (mathi) or anchovies if non-veg — ask your doctor if unsure.',
  },
  {
    item: 'Excess tea/coffee and sugary fizzy drinks',
    note: 'Keep caffeine minimal and away from iron-rich meals — ask your doctor if unsure.',
  },
  {
    item: 'Unripe papaya, alcohol, or unverified herbal powders',
    note: 'Avoid completely during pregnancy — ask your doctor if unsure.',
  },
];

export const MEAL_SLOT_META: Array<{ key: MealSlotKey; label: string; timeHint: string }> = [
  { key: 'early_morning', label: 'Early Morning', timeHint: '6:30 – 7:30 AM' },
  { key: 'breakfast', label: 'Breakfast', timeHint: '8:00 – 9:00 AM' },
  { key: 'mid_morning', label: 'Mid-Morning', timeHint: '10:30 – 11:30 AM' },
  { key: 'lunch', label: 'Lunch', timeHint: '1:00 – 2:00 PM' },
  { key: 'evening_snack', label: 'Evening Snack', timeHint: '4:30 – 5:30 PM' },
  { key: 'dinner', label: 'Dinner', timeHint: '7:30 – 8:30 PM' },
  { key: 'bedtime', label: 'Bedtime', timeHint: '9:30 PM' },
];

export function isoDateOffset(daysDelta: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + daysDelta);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface StageSummaryInfo {
  stageKey: 't1' | 't2' | 't3' | 'postpartum';
  stageTitle: string;
  trimesterNumber: 1 | 2 | 3 | null;
  countdownLabel: string;
  fruitLabel: string;
  fruitDetail: string;
}

const WEEKLY_FRUIT_GUIDE: Array<{ minWeek: number; maxWeek: number; fruit: string; detail: string }> = [
  { minWeek: 1, maxWeek: 8, fruit: 'Blueberry / Raspberry', detail: 'Tiny heart and early buds forming gently.' },
  { minWeek: 9, maxWeek: 13, fruit: 'Plum / Peach', detail: 'Baby starts small stretches as first trimester wraps up.' },
  { minWeek: 14, maxWeek: 17, fruit: 'Avocado', detail: 'Second trimester energy; bones and ears developing steadily.' },
  { minWeek: 18, maxWeek: 21, fruit: 'Sweet Mango / Banana', detail: 'First gentle flutters and active hearing.' },
  { minWeek: 22, maxWeek: 27, fruit: 'Papaya (Ripe) / Corn Cob', detail: 'Hands grip gently and regular sleep-wake cycles start.' },
  { minWeek: 28, maxWeek: 31, fruit: 'Brinjal (Eggplant) / Coconut', detail: 'Eyes blink, brain grows fast; third trimester care begins.' },
  { minWeek: 32, maxWeek: 35, fruit: 'Pineapple', detail: 'Baby gains protective warmth and practices breathing.' },
  { minWeek: 36, maxWeek: 42, fruit: 'Small Watermelon / Jackfruit Baby', detail: 'Full-term readiness; count kicks daily and pack hospital bag.' },
];

export function getStageSummary(profile: WellnessProfile): StageSummaryInfo {
  if (profile.stage === 'postpartum') {
    let weeksSinceBirth = 6;
    if (profile.deliveryDate) {
      const diffMs = Date.now() - new Date(profile.deliveryDate).getTime();
      weeksSinceBirth = Math.max(0, Math.floor(diffMs / (7 * 86400_000)));
    }
    return {
      stageKey: 'postpartum',
      stageTitle: 'Postpartum & Breastfeeding Care',
      trimesterNumber: null,
      countdownLabel: `${weeksSinceBirth} weeks since delivery · Gentle recovery window`,
      fruitLabel: 'Mother & Baby Bonding Stage',
      fruitDetail: 'Focus on warm nourishing meals, hydration, pelvic floor recovery, and rest.',
    };
  }

  const week = Math.max(1, Math.min(42, profile.pregnancyWeek || 20));
  const trimesterNumber: 1 | 2 | 3 = week <= 13 ? 1 : week <= 27 ? 2 : 3;
  const stageKey = trimesterNumber === 1 ? 't1' : trimesterNumber === 2 ? 't2' : 't3';

  let daysLeft = Math.max(0, (40 - week) * 7);
  if (profile.dueDate) {
    const msLeft = new Date(profile.dueDate).getTime() - Date.now();
    daysLeft = Math.max(0, Math.ceil(msLeft / 86400_000));
  }

  const fruitMatch =
    WEEKLY_FRUIT_GUIDE.find((f) => week >= f.minWeek && week <= f.maxWeek) ||
    WEEKLY_FRUIT_GUIDE[WEEKLY_FRUIT_GUIDE.length - 1];

  return {
    stageKey,
    stageTitle: `Pregnancy Week ${week} · Trimester ${trimesterNumber}`,
    trimesterNumber,
    countdownLabel: daysLeft > 0 ? `${daysLeft} days to go (approx.)` : 'Full-term window — stay close to care team',
    fruitLabel: `Baby size ~ ${fruitMatch.fruit}`,
    fruitDetail: fruitMatch.detail,
  };
}

// Curated Indian & Kerala-friendly meal catalog (no calorie targets or weight-loss wording)
const MEAL_CATALOG: MealOptionItem[] = [
  // EARLY MORNING
  {
    id: 'em-1',
    slot: 'early_morning',
    title: 'Warm water with 4 soaked almonds & 2 soaked black raisins',
    whyItHelps: 'Gentle iron and healthy fats to start the morning comfortably.',
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: ['nuts'],
  },
  {
    id: 'em-2',
    slot: 'early_morning',
    title: 'Warm jeera-infused water & 2 dates with toasted pumpkin seeds',
    whyItHelps: 'Aids digestion and gives natural iron without heaviness.',
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: [],
  },
  {
    id: 'em-3',
    slot: 'early_morning',
    title: 'Plain lukewarm milk or cardamom oats drink with dry figs (anjeer)',
    whyItHelps: 'Provides soothing calcium and fiber to ease morning nausea.',
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: ['dairy'],
  },

  // BREAKFAST
  {
    id: 'bf-1',
    slot: 'breakfast',
    title: 'Puttu & Kadala curry (black chickpeas) with half small ripe banana',
    whyItHelps: 'Plant protein, slow energy, and B-vitamins in a classic Kerala breakfast.',
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: [],
  },
  {
    id: 'bf-2',
    slot: 'breakfast',
    title: 'Idli (3) with sambar rich in drumstick & carrot + coconut chutney',
    whyItHelps: 'Fermented rice-lentil batter supports easy digestion and gut health.',
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: [],
  },
  {
    id: 'bf-3',
    slot: 'breakfast',
    title: 'Amrutham Nutrimix porridge cooked with jaggery & grated coconut',
    whyItHelps: 'Fortified Anganwadi nutrition mix supporting maternal strength.',
    isIcdsRation: true,
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: ['wheat'],
  },
  {
    id: 'bf-4',
    slot: 'breakfast',
    title: 'Appam with vegetable stew & 1 well-cooked boiled egg',
    whyItHelps: 'Choline and gentle protein from thoroughly cooked egg alongside light rice.',
    preferences: ['eggetarian', 'non_vegetarian'],
    allergens: ['eggs'],
  },
  {
    id: 'bf-5',
    slot: 'breakfast',
    title: 'Ragi dosa (2) with green gram (cherupayar) curry',
    whyItHelps: 'Finger millet boosts natural calcium and iron intake.',
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: [],
  },

  // MID-MORNING
  {
    id: 'mm-1',
    slot: 'mid_morning',
    title: 'Tender coconut water (karikku) & 1 fresh guava / orange',
    whyItHelps: 'Natural hydration plus Vitamin C to help absorb iron.',
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: [],
  },
  {
    id: 'mm-2',
    slot: 'mid_morning',
    title: 'Spiced buttermilk (sambharam) with steamed sweet potato slices',
    whyItHelps: 'Cooling probiotics and gentle complex carbohydrates.',
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: ['dairy'],
  },
  {
    id: 'mm-3',
    slot: 'mid_morning',
    title: 'Steamed nendran banana slices with sesame-jaggery balls (ellunda)',
    whyItHelps: 'Iron, potassium, and traditional Kerala maternal nourishment.',
    isIcdsRation: true,
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: [],
  },

  // LUNCH
  {
    id: 'ln-1',
    slot: 'lunch',
    title: 'Kerala matta rice, spinach (cheera) thoran, parippu dal curry & curd',
    whyItHelps: 'Folate-rich leafy greens, fiber, and dal protein in a balanced thali.',
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: ['dairy'],
  },
  {
    id: 'ln-2',
    slot: 'lunch',
    title: 'Matta rice, drumstick leaves (muringayila) thoran, avial & grilled sardine (mathi)',
    whyItHelps: 'Small fish provides gentle DHA omega-3 fats plus iron-rich greens.',
    preferences: ['non_vegetarian'],
    allergens: ['seafood'],
  },
  {
    id: 'ln-3',
    slot: 'lunch',
    title: 'Matta rice, beetroot thoran, rasam & boiled egg roast (well cooked)',
    whyItHelps: 'Egg protein paired with cooked vegetables supports steady baby growth.',
    preferences: ['eggetarian', 'non_vegetarian'],
    allergens: ['eggs'],
  },
  {
    id: 'ln-4',
    slot: 'lunch',
    title: 'Matta rice, ICDS fortified dal-sambar, cabbage-carrot thoran & pickle-free salad',
    whyItHelps: 'Wholesome daily iron, zinc, and vegetable micronutrients.',
    isIcdsRation: true,
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: [],
  },

  // EVENING SNACK
  {
    id: 'es-1',
    slot: 'evening_snack',
    title: 'Steamed green gram (cherupayar) with grated coconut & jaggery',
    whyItHelps: 'Classic high-protein, high-iron Anganwadi evening snack.',
    isIcdsRation: true,
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: [],
  },
  {
    id: 'es-2',
    slot: 'evening_snack',
    title: 'Vegetable poha (aval) with green peas & lemon squeeze',
    whyItHelps: 'Iron-rich flattened rice with lemon Vitamin C for better absorption.',
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: [],
  },
  {
    id: 'es-3',
    slot: 'evening_snack',
    title: 'Ragi ada steamed in banana leaf with coconut & cardamom',
    whyItHelps: 'Calcium and slow energy without processed sugar.',
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: [],
  },

  // DINNER
  {
    id: 'dn-1',
    slot: 'dinner',
    title: 'Soft chapati / phulka (2) with moong dal palak & steamed pumpkin',
    whyItHelps: 'Warm, light evening protein that minimizes night-time acidity.',
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: ['wheat'],
  },
  {
    id: 'dn-2',
    slot: 'dinner',
    title: 'Idiyappam with light coconut vegetable kurma & roasted chickpeas',
    whyItHelps: 'Gluten-free steamed rice noodles that digest smoothly before sleep.',
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: [],
  },
  {
    id: 'dn-3',
    slot: 'dinner',
    title: 'Kanji (rice gruel) with green gram thoran & home-style chicken clear stew',
    whyItHelps: 'Soothing warm broth and easy protein, ideal in late pregnancy & postpartum.',
    preferences: ['non_vegetarian'],
    allergens: [],
  },
  {
    id: 'dn-4',
    slot: 'dinner',
    title: 'Dosa (2) with vegetable sambar & well-cooked egg bhurji',
    whyItHelps: 'Satisfying balanced dinner with gentle spices.',
    preferences: ['eggetarian', 'non_vegetarian'],
    allergens: ['eggs'],
  },

  // BEDTIME
  {
    id: 'bt-1',
    slot: 'bedtime',
    title: 'Warm turmeric milk (haldi doodh) with 1 crushed cardamom pod',
    whyItHelps: 'Soothing bedtime calcium and calm sleep support.',
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: ['dairy'],
  },
  {
    id: 'bt-2',
    slot: 'bedtime',
    title: 'Warm soaked oats-almond milk or warm cumin water with 2 dates',
    whyItHelps: 'Dairy-free soothing bedtime drink that eases heartburn.',
    preferences: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    allergens: [],
  },
];

function buildAllergyTokens(profile: WellnessProfile): string[] {
  const tokens = [
    ...profile.allergyChips.map((c) => c.toLowerCase()),
    ...profile.allergiesText
      .toLowerCase()
      .split(/[,;/\n]+/)
      .map((s) => s.trim())
      .filter(Boolean),
  ];
  const expanded = new Set<string>();
  for (const t of tokens) {
    if (t.includes('peanut') || t.includes('nut')) expanded.add('nuts');
    if (t.includes('dairy') || t.includes('milk') || t.includes('curd')) expanded.add('dairy');
    if (t.includes('egg')) expanded.add('eggs');
    if (t.includes('fish') || t.includes('seafood') || t.includes('prawn')) expanded.add('seafood');
    if (t.includes('wheat') || t.includes('gluten')) expanded.add('wheat');
    if (t.includes('soy')) expanded.add('soy');
    expanded.add(t);
  }
  return Array.from(expanded);
}

function isMealCompatible(item: MealOptionItem, pref: FoodPreference, allergyTokens: string[]): boolean {
  if (!item.preferences.includes(pref)) return false;
  for (const a of item.allergens) {
    if (allergyTokens.includes(a)) return false;
  }
  const titleLower = item.title.toLowerCase();
  for (const tok of allergyTokens) {
    if (tok.length > 2 && tok !== 'none' && tok !== 'none reported' && titleLower.includes(tok)) {
      return false;
    }
  }
  return true;
}

export function getMealSwapOptions(
  slot: MealSlotKey,
  profile: WellnessProfile,
  excludeMealId?: string
): MealOptionItem[] {
  const allergyTokens = buildAllergyTokens(profile);
  const compatible = MEAL_CATALOG.filter(
    (m) => m.slot === slot && isMealCompatible(m, profile.foodPreference, allergyTokens)
  );
  const pool =
    compatible.length > 0
      ? compatible
      : MEAL_CATALOG.filter((m) => m.slot === slot && m.preferences.includes(profile.foodPreference));
  const filtered = pool.filter((m) => m.id !== excludeMealId);
  return filtered.length > 0 ? filtered : pool;
}

export function generateDietPlan(profile: WellnessProfile): DietPlan {
  const dayNames = ['Day 1 (Mon)', 'Day 2 (Tue)', 'Day 3 (Wed)', 'Day 4 (Thu)', 'Day 5 (Fri)', 'Day 6 (Sat)', 'Day 7 (Sun)'];
  const allergyTokens = buildAllergyTokens(profile);

  const days: DayDietPlan[] = dayNames.map((dayLabel, dayIndex) => {
    const meals = {} as Record<MealSlotKey, MealOptionItem>;
    for (const meta of MEAL_SLOT_META) {
      const compatible = MEAL_CATALOG.filter(
        (m) => m.slot === meta.key && isMealCompatible(m, profile.foodPreference, allergyTokens)
      );
      const fallback = MEAL_CATALOG.filter(
        (m) => m.slot === meta.key && m.preferences.includes(profile.foodPreference)
      );
      const list = compatible.length > 0 ? compatible : fallback;
      meals[meta.key] = list[dayIndex % list.length];
    }
    return { dayIndex, dayLabel, meals };
  });

  return {
    beneficiaryId: profile.beneficiaryId,
    generatedAt: new Date().toISOString(),
    days,
  };
}

// Gentle Exercise Library (Pregnancy & Postpartum)
const EXERCISE_LIBRARY: ExerciseItem[] = [
  {
    id: 'ex-walk',
    title: 'Gentle Courtyard / Park Walking',
    icon: 'activity',
    durationMin: 15,
    repsLabel: '10–20 mins steady pace',
    instructions: 'Walk on flat, well-lit ground in comfortable footwear. Keep shoulders relaxed and arms swinging naturally.',
    talkTestTip: 'Talk test: You should be able to hold a friendly conversation without gasping.',
    stages: ['t1', 't2', 't3', 'postpartum'],
  },
  {
    id: 'ex-breath',
    title: 'Deep Belly & Rib-Cage Breathing',
    icon: 'heart',
    durationMin: 5,
    repsLabel: '8 slow breaths',
    instructions: 'Sit tall with a cushion behind your back. Inhale slowly through the nose for 4 seconds, exhale smoothly for 6 seconds.',
    talkTestTip: 'Talk test: Should feel calming and never cause dizziness.',
    stages: ['t1', 't2', 't3', 'postpartum'],
  },
  {
    id: 'ex-kegel',
    title: 'Pelvic Floor (Kegel) Squeezes',
    icon: 'shield',
    durationMin: 5,
    repsLabel: '10 gentle lifts × 2 sets',
    instructions: 'Sit comfortably and gently lift the pelvic floor muscles as if pausing urine flow for 4 seconds, then relax fully for 6 seconds.',
    talkTestTip: 'Talk test: Breathe normally throughout — never hold your breath.',
    stages: ['t1', 't2', 't3', 'postpartum'],
  },
  {
    id: 'ex-catcow',
    title: 'Cat–Cow Back Ease',
    icon: 'trending-up',
    durationMin: 6,
    repsLabel: '6–8 slow rounds',
    instructions: 'On hands and knees over a padded mat (or standing with hands on a sturdy chair), gently arch and round the spine with your breath.',
    talkTestTip: 'Talk test: Move smoothly within a comfortable range.',
    stages: ['t1', 't2', 't3'],
  },
  {
    id: 'ex-butterfly',
    title: 'Supported Butterfly Stretch (Baddha Konasana)',
    icon: 'heart',
    durationMin: 5,
    repsLabel: 'Hold 30 sec × 3',
    instructions: 'Sit against a wall with soles of feet together and cushions under your knees. Keep back tall and relax hips.',
    talkTestTip: 'Talk test: Feel a mild hip opening, never sharp groin pull.',
    stages: ['t1', 't2', 't3'],
  },
  {
    id: 'ex-sidelying',
    title: 'Left Side-Lying Leg Lift & Ankle Circles',
    icon: 'activity',
    durationMin: 6,
    repsLabel: '8 slow lifts each side',
    instructions: 'Lie comfortably on your left side with a pillow under the belly and head. Gently lift the top leg a few inches, then circle ankles to ease swelling.',
    talkTestTip: 'Talk test: Avoid rolling onto your flat back in T2/T3.',
    stages: ['t2', 't3'],
  },
  {
    id: 'ex-postpartum-core',
    title: 'Postpartum Gentle Neck, Shoulder & Core Reconnection',
    icon: 'baby',
    durationMin: 8,
    repsLabel: '8 gentle breaths + rolls',
    instructions: 'After doctor clearance, roll shoulders gently to ease feeding stiffness and draw lower belly softly inward on exhale.',
    talkTestTip: 'Talk test: Start slow; stop if you feel downward pelvic heaviness.',
    stages: ['postpartum'],
  },
];

export function generateExercisePlan(profile: WellnessProfile): ExercisePlan {
  const stage = getStageSummary(profile).stageKey;
  const exercises = EXERCISE_LIBRARY.filter((ex) => ex.stages.includes(stage));
  const recommendedMinutes =
    profile.activityLevelBefore === 'low' ? 15 : profile.activityLevelBefore === 'medium' ? 20 : 25;

  const avoidList =
    stage === 'postpartum'
      ? [
          'Avoid heavy crunches, planks, or high-impact jumping until cleared by your doctor at your postnatal check-up.',
          'Avoid holding your breath while lifting baby or heavy household buckets.',
          'Avoid pushing through exhaustion or increased bleeding.',
        ]
      : [
          'Avoid lying flat on your back after Week 16 (prefer propped cushions or left side-lying).',
          'Avoid high-impact jumping, bouncing, deep belly twists, or hot/humid workouts.',
          'Avoid holding your breath (Valsalva) or stretching to the point of joint pain.',
        ];

  return {
    beneficiaryId: profile.beneficiaryId,
    recommendedMinutes,
    exercises,
    avoidList,
    updatedAt: new Date().toISOString(),
  };
}

export function requiresDoctorApproval(profile: WellnessProfile): boolean {
  return profile.riskConditions.length > 0 && !profile.doctorApprovedExercise;
}

export function computeDailyCompletionPct(log: DailyWellnessLog | undefined): number {
  if (!log) return 0;
  // 4 equal pillars (25% each): meals (4+ of 7 slots = full 25%), water (8+ glasses), exerciseDone, supplementsReminderDone
  const mealScore = Math.min(1, log.mealsCompletedSlots.length / 5) * 25;
  const waterScore = Math.min(1, log.waterGlasses / 8) * 25;
  const exScore = log.exerciseDone ? 25 : 0;
  const suppScore = log.supplementsReminderDone ? 25 : 0;
  return Math.round(mealScore + waterScore + exScore + suppScore);
}

export function computeStreakDays(logs: DailyWellnessLog[], beneficiaryId: string): number {
  const byDate = new Map<string, DailyWellnessLog>();
  for (const log of logs) {
    if (log.beneficiaryId === beneficiaryId) {
      byDate.set(log.date, log);
    }
  }
  let streak = 0;
  for (let i = 0; i < 60; i++) {
    const d = isoDateOffset(-i);
    const pct = computeDailyCompletionPct(byDate.get(d));
    if (pct >= 70) {
      streak += 1;
    } else if (i === 0 && pct > 0) {
      // Today still in progress doesn't break yesterday's streak
      continue;
    } else {
      break;
    }
  }
  return streak;
}

export function evaluateWellnessBadges(
  beneficiaryId: string,
  logs: DailyWellnessLog[]
): WellnessBadge[] {
  const benLogs = logs.filter((l) => l.beneficiaryId === beneficiaryId);
  const streak = computeStreakDays(benLogs, beneficiaryId);
  const activeDaysCount = benLogs.filter((l) => computeDailyCompletionPct(l) >= 50).length;
  const waterDaysCount = benLogs.filter((l) => l.waterGlasses >= 8).length;
  const exerciseSessionsCount = benLogs.filter((l) => l.exerciseDone).length;
  const today = isoDateOffset(0);

  return [
    {
      id: `bdg-${beneficiaryId}-streak7`,
      beneficiaryId,
      key: 'streak_7',
      title: '7-Day Gentle Streak',
      description: 'Reached 70%+ daily wellness habits for 7 consecutive days.',
      earned: streak >= 7,
      earnedDate: streak >= 7 ? today : undefined,
      progressLabel: `${Math.min(7, streak)} / 7 days`,
    },
    {
      id: `bdg-${beneficiaryId}-firstweek`,
      beneficiaryId,
      key: 'first_week',
      title: 'First Week Completed',
      description: 'Logged gentle meals, water, or movement across 5+ days.',
      earned: activeDaysCount >= 5,
      earnedDate: activeDaysCount >= 5 ? today : undefined,
      progressLabel: `${Math.min(5, activeDaysCount)} / 5 days`,
    },
    {
      id: `bdg-${beneficiaryId}-water30`,
      beneficiaryId,
      key: 'water_30',
      title: 'Hydration Hero (30 Days)',
      description: 'Met gentle daily water goal (8+ glasses) across 30 days.',
      earned: waterDaysCount >= 30,
      earnedDate: waterDaysCount >= 30 ? today : undefined,
      progressLabel: `${Math.min(30, waterDaysCount)} / 30 water-days`,
    },
    {
      id: `bdg-${beneficiaryId}-ex10`,
      beneficiaryId,
      key: 'exercise_10',
      title: '10 Gentle Movement Sessions',
      description: 'Completed 10 stage-safe movement or breathing sessions.',
      earned: exerciseSessionsCount >= 10,
      earnedDate: exerciseSessionsCount >= 10 ? today : undefined,
      progressLabel: `${Math.min(10, exerciseSessionsCount)} / 10 sessions`,
    },
  ];
}

export function detectUnusualWeightSwing(logs: DailyWellnessLog[]): {
  flagged: boolean;
  deltaKg: number;
  message: string | null;
} {
  const weighted = [...logs]
    .filter((l) => typeof l.weightKg === 'number' && (l.weightKg as number) > 25)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (weighted.length < 2) {
    return { flagged: false, deltaKg: 0, message: null };
  }
  const latest = weighted[weighted.length - 1];
  const weekAgoTarget = isoDateOffset(-7);
  const comparison =
    weighted.find((l) => l.date >= weekAgoTarget && l.date < latest.date) ||
    weighted[weighted.length - 2];

  const deltaKg = Number(((latest.weightKg as number) - (comparison.weightKg as number)).toFixed(1));
  if (Math.abs(deltaKg) >= 1.5) {
    return {
      flagged: true,
      deltaKg,
      message:
        `A noticeable week-to-week weight change (${deltaKg > 0 ? '+' : ''}${deltaKg} kg) was logged. Please share this with your doctor or Anganwadi worker at your next visit.`,
    };
  }
  return { flagged: false, deltaKg, message: null };
}

export interface WorkerAdherenceRow {
  beneficiary: Beneficiary;
  profile: WellnessProfile;
  stageLabel: string;
  sevenDayPct: number;
  lastActiveDate: string | null;
  inactiveDays: number;
  needsAttention: boolean;
  riskPendingApproval: boolean;
}

export function computeWorkerAdherenceRows(
  beneficiaries: Beneficiary[],
  profiles: WellnessProfile[],
  logs: DailyWellnessLog[]
): WorkerAdherenceRow[] {
  const today = isoDateOffset(0);
  const last7Dates = Array.from({ length: 7 }, (_, i) => isoDateOffset(-i));

  return beneficiaries.map((ben) => {
    const profile: WellnessProfile =
      profiles.find((p) => p.beneficiaryId === ben.id) || {
        beneficiaryId: ben.id,
        stage: ben.category === 'pregnant' ? 'pregnant' : 'postpartum',
        pregnancyWeek: ben.pregnancyWeek,
        dueDate: ben.dueDate,
        foodPreference: 'vegetarian',
        allergyChips: [],
        allergiesText: ben.allergies,
        activityLevelBefore: 'low',
        riskConditions: [],
        doctorApprovedExercise: true,
        doctorsAdvice: 'Routine balanced meals and gentle daily walk as comfortable.',
        updatedAt: today,
      };

    const benLogs = logs.filter((l) => l.beneficiaryId === ben.id);
    const byDate = new Map(benLogs.map((l) => [l.date, l]));
    const totalPct = last7Dates.reduce((sum, d) => sum + computeDailyCompletionPct(byDate.get(d)), 0);
    const sevenDayPct = Math.round(totalPct / 7);

    const activeDates = benLogs
      .filter((l) => computeDailyCompletionPct(l) > 0)
      .map((l) => l.date)
      .sort();
    const lastActiveDate = activeDates.length > 0 ? activeDates[activeDates.length - 1] : null;
    const inactiveDays = lastActiveDate
      ? Math.max(0, Math.floor((new Date(today).getTime() - new Date(lastActiveDate).getTime()) / 86400_000))
      : 7;

    const stageInfo = getStageSummary(profile);
    const needsAttention = sevenDayPct < 40 || inactiveDays >= 3;

    return {
      beneficiary: ben,
      profile,
      stageLabel: stageInfo.trimesterNumber
        ? `Trimester ${stageInfo.trimesterNumber} (Wk ${profile.pregnancyWeek || 20})`
        : 'Postpartum',
      sevenDayPct,
      lastActiveDate,
      inactiveDays,
      needsAttention,
      riskPendingApproval: requiresDoctorApproval(profile),
    };
  });
}
