import { GrowthRecord } from '../types/motherguard';

export const CARE_PICTURES = {
  maternal: {
    src: '/src/assets/images/mg_maternal_care_hero_1795767317400.jpg',
    alt: 'Anganwadi health worker recording prenatal care details with an expectant mother',
  },
  growth: {
    src: '/src/assets/images/mg_infant_growth_card_1795767318456.jpg',
    alt: 'Mother smiling with infant during growth measurement at a Model Anganwadi centre',
  },
  vaccine: {
    src: '/src/assets/images/mg_anganwadi_vaccine_card_1795767318963.jpg',
    alt: 'Health nurse reviewing child immunization record book next to cold-chain carrier',
  },
  safety: {
    src: '/src/assets/images/mg_safety_shield_card_1795767319697.jpg',
    alt: 'Woman holding smartphone with SOS safety shield connecting home and hospital',
  },
  pregnant: {
    src: '/src/assets/images/care_pregnant_mother_1795764064550.jpg',
    alt: 'Expectant mother resting comfortably during maternal wellness check-in',
  },
  nutrition: {
    src: '/src/assets/images/care_lactating_nutrition_1795764066247.jpg',
    alt: 'Wholesome Kerala maternal nutrition meal with greens, millets, and iron-rich foods',
  },
  checkup: {
    src: '/src/assets/images/care_infant_checkup_1795764065956.jpg',
    alt: 'Infant receiving gentle routine health checkup with mother nearby',
  },
  anganwadi: {
    src: '/src/assets/images/care_anganwadi_centre_1795764066395.jpg',
    alt: 'Community Anganwadi centre supporting families, mothers, and young children',
  },
  milestones: {
    src: '/src/assets/images/care_milestone_play_1795764896687.jpg',
    alt: 'Young child engaging in joyful developmental milestone play',
  },
  clinic: {
    src: '/src/assets/images/care_vaccination_clinic_1795764897260.jpg',
    alt: 'Public health vaccination clinic supporting safe maternal and infant care',
  },
} as const;

export interface WhoAgePercentileRow {
  ageMonths: number;
  boyWeightP3: number;
  boyWeightP50: number;
  boyWeightP97: number;
  girlWeightP3: number;
  girlWeightP50: number;
  girlWeightP97: number;
  boyHeightP3: number;
  boyHeightP50: number;
  boyHeightP97: number;
  girlHeightP3: number;
  girlHeightP50: number;
  girlHeightP97: number;
}

// Grounded WHO Child Growth Standards (0–24 months): 3rd, 50th (Median), and 97th Percentiles
export const WHO_GROWTH_STANDARDS: WhoAgePercentileRow[] = [
  {
    ageMonths: 0,
    boyWeightP3: 2.5,
    boyWeightP50: 3.3,
    boyWeightP97: 4.3,
    girlWeightP3: 2.4,
    girlWeightP50: 3.2,
    girlWeightP97: 4.2,
    boyHeightP3: 46.3,
    boyHeightP50: 49.9,
    boyHeightP97: 53.4,
    girlHeightP3: 45.6,
    girlHeightP50: 49.1,
    girlHeightP97: 52.7,
  },
  {
    ageMonths: 1,
    boyWeightP3: 3.4,
    boyWeightP50: 4.5,
    boyWeightP97: 5.7,
    girlWeightP3: 3.2,
    girlWeightP50: 4.2,
    girlWeightP97: 5.4,
    boyHeightP3: 51.1,
    boyHeightP50: 54.7,
    boyHeightP97: 58.4,
    girlHeightP3: 50.0,
    girlHeightP50: 53.7,
    girlHeightP97: 57.4,
  },
  {
    ageMonths: 2,
    boyWeightP3: 4.4,
    boyWeightP50: 5.6,
    boyWeightP97: 7.0,
    girlWeightP3: 4.0,
    girlWeightP50: 5.1,
    girlWeightP97: 6.5,
    boyHeightP3: 54.7,
    boyHeightP50: 58.4,
    boyHeightP97: 62.2,
    girlHeightP3: 53.2,
    girlHeightP50: 57.1,
    girlHeightP97: 60.9,
  },
  {
    ageMonths: 3,
    boyWeightP3: 5.1,
    boyWeightP50: 6.4,
    boyWeightP97: 7.9,
    girlWeightP3: 4.6,
    girlWeightP50: 5.8,
    girlWeightP97: 7.4,
    boyHeightP3: 57.6,
    boyHeightP50: 61.4,
    boyHeightP97: 65.3,
    girlHeightP3: 55.8,
    girlHeightP50: 59.8,
    girlHeightP97: 63.8,
  },
  {
    ageMonths: 6,
    boyWeightP3: 6.4,
    boyWeightP50: 7.9,
    boyWeightP97: 9.7,
    girlWeightP3: 5.7,
    girlWeightP50: 7.3,
    girlWeightP97: 9.3,
    boyHeightP3: 63.6,
    boyHeightP50: 67.6,
    boyHeightP97: 71.6,
    girlHeightP3: 61.5,
    girlHeightP50: 65.7,
    girlHeightP97: 70.0,
  },
  {
    ageMonths: 9,
    boyWeightP3: 7.2,
    boyWeightP50: 8.9,
    boyWeightP97: 10.9,
    girlWeightP3: 6.5,
    girlWeightP50: 8.2,
    girlWeightP97: 10.5,
    boyHeightP3: 67.7,
    boyHeightP50: 72.0,
    boyHeightP97: 76.2,
    girlHeightP3: 65.6,
    girlHeightP50: 70.1,
    girlHeightP97: 74.7,
  },
  {
    ageMonths: 12,
    boyWeightP3: 7.8,
    boyWeightP50: 9.6,
    boyWeightP97: 11.8,
    girlWeightP3: 7.0,
    girlWeightP50: 8.9,
    girlWeightP97: 11.3,
    boyHeightP3: 71.3,
    boyHeightP50: 75.7,
    boyHeightP97: 80.2,
    girlHeightP3: 69.2,
    girlHeightP50: 74.0,
    girlHeightP97: 78.9,
  },
  {
    ageMonths: 18,
    boyWeightP3: 8.9,
    boyWeightP50: 10.9,
    boyWeightP97: 13.5,
    girlWeightP3: 8.1,
    girlWeightP50: 10.2,
    girlWeightP97: 13.0,
    boyHeightP3: 77.2,
    boyHeightP50: 82.3,
    boyHeightP97: 87.3,
    girlHeightP3: 75.2,
    girlHeightP50: 80.7,
    girlHeightP97: 86.2,
  },
  {
    ageMonths: 24,
    boyWeightP3: 9.8,
    boyWeightP50: 12.2,
    boyWeightP97: 15.1,
    girlWeightP3: 9.0,
    girlWeightP50: 11.5,
    girlWeightP97: 14.8,
    boyHeightP3: 82.1,
    boyHeightP50: 87.8,
    boyHeightP97: 93.6,
    girlHeightP3: 80.3,
    girlHeightP50: 86.4,
    girlHeightP97: 92.5,
  },
];

export interface WhoInterpolatedBand {
  weightP3: number;
  weightP50: number;
  weightP97: number;
  heightP3: number;
  heightP50: number;
  heightP97: number;
  medianWeightKg: number;
  medianHeightCm: number;
}

export function interpolateWhoStandard(
  ageMonths: number,
  gender: 'boy' | 'girl'
): WhoInterpolatedBand {
  const clamped = Math.max(0, Math.min(24, ageMonths));
  const lerp = (vA: number, vB: number, t: number) => Number((vA + t * (vB - vA)).toFixed(1));

  for (let i = 0; i < WHO_GROWTH_STANDARDS.length - 1; i++) {
    const a = WHO_GROWTH_STANDARDS[i];
    const b = WHO_GROWTH_STANDARDS[i + 1];
    if (clamped >= a.ageMonths && clamped <= b.ageMonths) {
      const ratio = (clamped - a.ageMonths) / (b.ageMonths - a.ageMonths || 1);
      const wp3 = lerp(gender === 'boy' ? a.boyWeightP3 : a.girlWeightP3, gender === 'boy' ? b.boyWeightP3 : b.girlWeightP3, ratio);
      const wp50 = lerp(gender === 'boy' ? a.boyWeightP50 : a.girlWeightP50, gender === 'boy' ? b.boyWeightP50 : b.girlWeightP50, ratio);
      const wp97 = lerp(gender === 'boy' ? a.boyWeightP97 : a.girlWeightP97, gender === 'boy' ? b.boyWeightP97 : b.girlWeightP97, ratio);
      const hp3 = lerp(gender === 'boy' ? a.boyHeightP3 : a.girlHeightP3, gender === 'boy' ? b.boyHeightP3 : b.girlHeightP3, ratio);
      const hp50 = lerp(gender === 'boy' ? a.boyHeightP50 : a.girlHeightP50, gender === 'boy' ? b.boyHeightP50 : b.girlHeightP50, ratio);
      const hp97 = lerp(gender === 'boy' ? a.boyHeightP97 : a.girlHeightP97, gender === 'boy' ? b.boyHeightP97 : b.girlHeightP97, ratio);
      return {
        weightP3: wp3,
        weightP50: wp50,
        weightP97: wp97,
        heightP3: hp3,
        heightP50: hp50,
        heightP97: hp97,
        medianWeightKg: wp50,
        medianHeightCm: hp50,
      };
    }
  }

  const last = WHO_GROWTH_STANDARDS[WHO_GROWTH_STANDARDS.length - 1];
  const wp50 = gender === 'boy' ? last.boyWeightP50 : last.girlWeightP50;
  const hp50 = gender === 'boy' ? last.boyHeightP50 : last.girlHeightP50;
  return {
    weightP3: gender === 'boy' ? last.boyWeightP3 : last.girlWeightP3,
    weightP50: wp50,
    weightP97: gender === 'boy' ? last.boyWeightP97 : last.girlWeightP97,
    heightP3: gender === 'boy' ? last.boyHeightP3 : last.girlHeightP3,
    heightP50: hp50,
    heightP97: gender === 'boy' ? last.boyHeightP97 : last.girlHeightP97,
    medianWeightKg: wp50,
    medianHeightCm: hp50,
  };
}

export type WhoBandLabel =
  | 'Below 3rd Percentile'
  | '3rd–50th Percentile'
  | '50th–97th Percentile'
  | 'Above 97th Percentile'
  | 'No Data';

export function classifyWhoPercentileBand(
  value: number,
  p3: number,
  p50: number,
  p97: number
): WhoBandLabel {
  if (value < p3) return 'Below 3rd Percentile';
  if (value < p50) return '3rd–50th Percentile';
  if (value <= p97) return '50th–97th Percentile';
  return 'Above 97th Percentile';
}

export interface BabyGrowthAnalytics {
  latestWeightKg: number | null;
  latestHeightCm: number | null;
  whoMedianWeightKg: number | null;
  whoMedianHeightCm: number | null;
  whoWeightP3: number | null;
  whoWeightP97: number | null;
  whoHeightP3: number | null;
  whoHeightP97: number | null;
  weightBand: WhoBandLabel;
  heightBand: WhoBandLabel;
  weightVsMedianPct: number | null;
  weightVelocityKgPerMonth: number | null;
  heightVelocityCmPerMonth: number | null;
  statusLabel: 'On Track' | 'Watch Closely' | 'No Data';
  summaryText: string;
}

export function computeBabyGrowthAnalytics(
  records: GrowthRecord[],
  gender: 'boy' | 'girl'
): BabyGrowthAnalytics {
  const sorted = [...records].sort((a, b) => a.ageMonths - b.ageMonths);
  if (sorted.length === 0) {
    return {
      latestWeightKg: null,
      latestHeightCm: null,
      whoMedianWeightKg: null,
      whoMedianHeightCm: null,
      whoWeightP3: null,
      whoWeightP97: null,
      whoHeightP3: null,
      whoHeightP97: null,
      weightBand: 'No Data',
      heightBand: 'No Data',
      weightVsMedianPct: null,
      weightVelocityKgPerMonth: null,
      heightVelocityCmPerMonth: null,
      statusLabel: 'No Data',
      summaryText: 'Log the first growth measurement to calculate WHO growth analytics.',
    };
  }

  const latest = sorted[sorted.length - 1];
  const who = interpolateWhoStandard(latest.ageMonths, gender);
  const weightBand = classifyWhoPercentileBand(
    latest.weightKg,
    who.weightP3,
    who.weightP50,
    who.weightP97
  );
  const heightBand = classifyWhoPercentileBand(
    latest.heightCm,
    who.heightP3,
    who.heightP50,
    who.heightP97
  );
  const weightVsMedianPct = Number(
    (((latest.weightKg - who.medianWeightKg) / who.medianWeightKg) * 100).toFixed(1)
  );

  let weightVelocity: number | null = null;
  let heightVelocity: number | null = null;
  if (sorted.length >= 2) {
    const prev = sorted[sorted.length - 2];
    const dm = Math.max(1, latest.ageMonths - prev.ageMonths);
    weightVelocity = Number(((latest.weightKg - prev.weightKg) / dm).toFixed(2));
    heightVelocity = Number(((latest.heightCm - prev.heightCm) / dm).toFixed(2));
  }

  const watch =
    (weightVelocity !== null && weightVelocity <= 0) ||
    latest.weightKg < who.weightP3 ||
    latest.heightCm < who.heightP3 ||
    (typeof latest.muacCm === 'number' && latest.muacCm < 12.5);

  return {
    latestWeightKg: latest.weightKg,
    latestHeightCm: latest.heightCm,
    whoMedianWeightKg: who.medianWeightKg,
    whoMedianHeightCm: who.medianHeightCm,
    whoWeightP3: who.weightP3,
    whoWeightP97: who.weightP97,
    whoHeightP3: who.heightP3,
    whoHeightP97: who.heightP97,
    weightBand,
    heightBand,
    weightVsMedianPct,
    weightVelocityKgPerMonth: weightVelocity,
    heightVelocityCmPerMonth: heightVelocity,
    statusLabel: watch ? 'Watch Closely' : 'On Track',
    summaryText: watch
      ? `Latest weight (${latest.weightKg.toFixed(1)} kg, ${weightBand}) vs WHO 3rd–97th range (${who.weightP3}–${who.weightP97} kg). Nutrition follow-up advised.`
      : `Tracking within WHO normal band (${weightBand} · 3rd–97th range ${who.weightP3}–${who.weightP97} kg at ${latest.ageMonths}m).`,
  };
}

// Grounded CDC Developmental Milestones (2m – 24m)
export interface CatalogMilestoneTemplate {
  ageMonths: number;
  domain: 'physical' | 'language' | 'cognitive' | 'social';
  title: string;
  guidance: string;
}

export const CDC_MILESTONE_CATALOG: CatalogMilestoneTemplate[] = [
  {
    ageMonths: 2,
    domain: 'social',
    title: 'Smiles when talked or smiled to',
    guidance: 'Hold eye contact during feeding and respond warmly to coos.',
  },
  {
    ageMonths: 2,
    domain: 'physical',
    title: 'Holds head up during tummy time',
    guidance: 'Give 3–5 minutes of supervised tummy time on a clean mat.',
  },
  {
    ageMonths: 4,
    domain: 'language',
    title: 'Makes cooing sounds ("oooo", "aahh")',
    guidance: 'Repeat baby sounds back in gentle conversation turns.',
  },
  {
    ageMonths: 4,
    domain: 'physical',
    title: 'Holds head steady without support',
    guidance: 'Support upright sitting briefly while holding chest and waist.',
  },
  {
    ageMonths: 6,
    domain: 'social',
    title: 'Recognizes familiar faces & laughs',
    guidance: 'Play peek-a-boo and mirror games to build social bonding.',
  },
  {
    ageMonths: 6,
    domain: 'physical',
    title: 'Rolls from tummy to back & leans to sit',
    guidance: 'Place safe colorful toys just within reach during floor play.',
  },
  {
    ageMonths: 9,
    domain: 'language',
    title: 'Babbles "mamamama" / "babababa" & responds to name',
    guidance: 'Call baby by name before naming everyday foods and objects.',
  },
  {
    ageMonths: 9,
    domain: 'physical',
    title: 'Sits without support & pulls up to stand',
    guidance: 'Ensure safe floor cushioning around low furniture.',
  },
  {
    ageMonths: 9,
    domain: 'cognitive',
    title: 'Looks for dropped spoon or hidden toy',
    guidance: 'Hide a toy halfway under a cloth to practice object permanence.',
  },
  {
    ageMonths: 12,
    domain: 'language',
    title: 'Waves "bye-bye" and calls "mama" or "dada"',
    guidance: 'Wave and greet family members consistently every morning and evening.',
  },
  {
    ageMonths: 12,
    domain: 'physical',
    title: 'Cruises along furniture & uses pincer grasp',
    guidance: 'Offer soft mashed finger foods like steamed banana or idli pieces.',
  },
  {
    ageMonths: 18,
    domain: 'language',
    title: 'Says 3+ words & follows simple 1-step requests',
    guidance: 'Read picture books together and name familiar animals and fruits.',
  },
  {
    ageMonths: 18,
    domain: 'physical',
    title: 'Walks independently & drinks from an open cup',
    guidance: 'Practice small sips from a steel tumbler during meals.',
  },
  {
    ageMonths: 24,
    domain: 'language',
    title: 'Combines 2 words together (e.g., "more milk")',
    guidance: 'Expand your child’s single words into warm 2-word phrases.',
  },
  {
    ageMonths: 24,
    domain: 'physical',
    title: 'Runs, kicks a ball & eats with a spoon',
    guidance: 'Play ball rolling games outdoors at the Anganwadi courtyard.',
  },
];

// Grounded India Universal Immunization Programme (UIP) Schedule
export const INDIA_UIP_SCHEDULE: Array<{
  stage: string;
  vaccines: string;
  purpose: string;
}> = [
  {
    stage: 'At Birth',
    vaccines: 'BCG, OPV-0, Hepatitis B (Birth Dose)',
    purpose: 'Protection against TB, polio, and Hepatitis B within 24h–15 days',
  },
  {
    stage: '6 Weeks',
    vaccines: 'Pentavalent-1, bOPV-1, fIPV-1, RVV-1, PCV-1',
    purpose: 'Diphtheria, Pertussis, Tetanus, Hep-B, Hib, Polio, Rotavirus & Pneumonia',
  },
  {
    stage: '10 Weeks',
    vaccines: 'Pentavalent-2, bOPV-2, RVV-2',
    purpose: 'Second primary dose for core childhood bacterial & viral protection',
  },
  {
    stage: '14 Weeks',
    vaccines: 'Pentavalent-3, bOPV-3, fIPV-2, RVV-3, PCV-2',
    purpose: 'Completes infant primary immunization series',
  },
  {
    stage: '9–11 Months',
    vaccines: 'MR-1 (Measles-Rubella), fIPV-3, PCV-Booster, JE-1*, Vitamin A',
    purpose: 'Measles & Rubella immunity plus polio/pneumococcal booster',
  },
  {
    stage: '16–24 Months',
    vaccines: 'MR-2, DPT Booster-1, bOPV-Booster, JE-2*, Vitamin A (2nd Dose)',
    purpose: 'Long-term toddler booster protection before preschool entry',
  },
];
