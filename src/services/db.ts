import {
  Beneficiary,
  CalendarNote,
  CheckupItem,
  ChildRecord,
  DailyWellnessLog,
  DietPlan,
  ExercisePlan,
  GrowthPhotoRecord,
  GrowthRecord,
  KickSession,
  MaternalHealthRecord,
  MealOptionItem,
  MealSlotKey,
  MilestoneItem,
  MotherguardDb,
  NearbyCentre,
  NutritionLog,
  SmsMessage,
  SosEvent,
  TrustedContact,
  VaccinationItem,
  VerifiedPhoneConfig,
  WellnessBadge,
  WellnessProfile,
} from '../types/motherguard';
import { CDC_MILESTONE_CATALOG } from '../lib/realWorldStandards';
import {
  evaluateWellnessBadges,
  generateDietPlan,
  generateExercisePlan,
  isoDateOffset,
} from './wellness';

const STORAGE_KEY = 'motherguard_prototype_db_v3';
const LEGACY_STORAGE_KEY = 'motherguard_prototype_db_v2';

export function formatLocalDate(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatLocalDateTime(d: Date = new Date()): string {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${formatLocalDate(d)} ${hh}:${mm}`;
}

function buildChildMilestones(childId: string, currentAgeMonths: number): MilestoneItem[] {
  return CDC_MILESTONE_CATALOG.map((tpl, idx) => {
    const isCompleted = tpl.ageMonths < currentAgeMonths;
    return {
      id: `ms-${childId}-${idx + 1}`,
      childId,
      ageMonths: tpl.ageMonths,
      domain: tpl.domain,
      title: tpl.title,
      guidance: tpl.guidance,
      completed: isCompleted,
      completedDate: isCompleted
        ? formatLocalDate(
            new Date(Date.now() - Math.max(1, currentAgeMonths - tpl.ageMonths) * 28 * 86400_000)
          )
        : undefined,
      notes: isCompleted ? 'Observed during Anganwadi & family check-in' : undefined,
    };
  });
}

function makeSeedData(): MotherguardDb {
  const seedChildren: ChildRecord[] = [
    {
      id: 'ch-1',
      beneficiaryId: 'ben-3',
      name: 'Aarav Krishnan',
      dob: '2025-06-15',
      ageMonths: 10,
      gender: 'boy',
      motherName: 'Meera Krishnan',
      motherPhone: '+91 94471 58209',
    },
    {
      id: 'ch-2',
      beneficiaryId: 'ben-4',
      name: 'Nila Thomas',
      dob: '2025-09-10',
      ageMonths: 7,
      gender: 'girl',
      motherName: 'Divya Thomas',
      motherPhone: '+91 97452 80114',
    },
    {
      id: 'ch-3',
      beneficiaryId: 'ben-6',
      name: 'Riyan Menon',
      dob: '2025-03-20',
      ageMonths: 13,
      gender: 'boy',
      motherName: 'Kavya Menon',
      motherPhone: '+91 94460 77293',
    },
    {
      id: 'ch-4',
      beneficiaryId: 'ben-4',
      name: 'Diya Thomas',
      dob: '2024-04-12',
      ageMonths: 24,
      gender: 'girl',
      motherName: 'Divya Thomas',
      motherPhone: '+91 97452 80114',
    },
  ];

  const milestones: MilestoneItem[] = seedChildren.flatMap((ch) =>
    buildChildMilestones(ch.id, ch.ageMonths)
  );

  return {
    beneficiaries: [
      {
        id: 'ben-1',
        name: 'Ananya Nair',
        phone: '+91 98470 21401',
        age: 26,
        bloodGroup: 'O+',
        category: 'pregnant',
        pregnancyWeek: 28,
        dueDate: '2026-07-18',
        allergies: 'Penicillin',
        anganwadiCentre: 'ICDS Kacheripady Model Anganwadi #14',
        ward: 'Ward 14 — Kacheripady',
        guardianName: 'Rajesh Nair (Spouse)',
        registeredAt: '2026-01-12',
      },
      {
        id: 'ben-2',
        name: 'Fathima Beevi',
        phone: '+91 98470 33812',
        age: 24,
        bloodGroup: 'A+',
        category: 'pregnant',
        pregnancyWeek: 34,
        dueDate: '2026-06-05',
        allergies: 'None reported',
        anganwadiCentre: 'ICDS Kaloor Urban Anganwadi #08',
        ward: 'Ward 08 — Kaloor',
        guardianName: 'Salim Muhammed (Spouse)',
        registeredAt: '2025-12-03',
      },
      {
        id: 'ben-3',
        name: 'Meera Krishnan',
        phone: '+91 94471 58209',
        age: 29,
        bloodGroup: 'B+',
        category: 'mother',
        allergies: 'Sulfa drugs',
        anganwadiCentre: 'ICDS Kacheripady Model Anganwadi #14',
        ward: 'Ward 14 — Kacheripady',
        guardianName: 'Praveen Krishnan (Spouse)',
        registeredAt: '2025-05-19',
      },
      {
        id: 'ben-4',
        name: 'Divya Thomas',
        phone: '+91 97452 80114',
        age: 27,
        bloodGroup: 'AB+',
        category: 'mother',
        allergies: 'None reported',
        anganwadiCentre: 'ICDS Palarivattom Anganwadi #21',
        ward: 'Ward 21 — Palarivattom',
        guardianName: 'Jose Thomas (Spouse)',
        registeredAt: '2025-07-08',
      },
      {
        id: 'ben-5',
        name: 'Sneha Varghese',
        phone: '+91 98950 44120',
        age: 23,
        bloodGroup: 'O-',
        category: 'pregnant',
        pregnancyWeek: 16,
        dueDate: '2026-10-12',
        allergies: 'Peanuts',
        anganwadiCentre: 'ICDS Edappally Anganwadi #03',
        ward: 'Ward 03 — Edappally',
        guardianName: 'Mathew Varghese (Spouse)',
        registeredAt: '2026-03-01',
      },
      {
        id: 'ben-6',
        name: 'Kavya Menon',
        phone: '+91 94460 77293',
        age: 30,
        bloodGroup: 'A-',
        category: 'mother',
        allergies: 'None reported',
        anganwadiCentre: 'ICDS Kacheripady Model Anganwadi #14',
        ward: 'Ward 14 — Kacheripady',
        guardianName: 'Lakshmi Menon (Mother)',
        registeredAt: '2025-03-25',
      },
    ],
    maternalRecords: [
      {
        id: 'mrec-1',
        beneficiaryId: 'ben-1',
        recordedDate: '2026-03-10',
        bpSystolic: 116,
        bpDiastolic: 74,
        weightKg: 60.2,
        hemoglobin: 11.4,
        notes: 'Fetal heart rate normal. Iron-folic tablets dispensed.',
      },
      {
        id: 'mrec-2',
        beneficiaryId: 'ben-1',
        recordedDate: '2026-04-12',
        bpSystolic: 118,
        bpDiastolic: 76,
        weightKg: 62.1,
        hemoglobin: 11.6,
        notes: 'Steady weight gain in 3rd trimester entry.',
      },
      {
        id: 'mrec-3',
        beneficiaryId: 'ben-2',
        recordedDate: '2026-04-08',
        bpSystolic: 132,
        bpDiastolic: 84,
        weightKg: 66.5,
        hemoglobin: 10.2,
        notes: 'Mild anemia noted; advised extra iron-rich greens and follow-up.',
      },
      {
        id: 'mrec-4',
        beneficiaryId: 'ben-5',
        recordedDate: '2026-04-14',
        bpSystolic: 112,
        bpDiastolic: 70,
        weightKg: 54.0,
        hemoglobin: 11.9,
        notes: '2nd trimester booking check completed.',
      },
    ],
    checkups: [
      {
        id: 'chk-1',
        beneficiaryId: 'ben-1',
        title: 'ANC Visit 2 — Blood & Hb Screening',
        dueDate: '2026-03-10',
        status: 'completed',
        notes: 'Completed at Kacheripady Model Anganwadi',
      },
      {
        id: 'chk-2',
        beneficiaryId: 'ben-1',
        title: 'ANC Visit 3 — Glucose & TT Booster',
        dueDate: '2026-04-28',
        status: 'upcoming',
        notes: 'Scheduled at General Hospital Ernakulam Maternity Wing',
      },
      {
        id: 'chk-3',
        beneficiaryId: 'ben-2',
        title: 'ANC Visit 4 — BP & Anemia Re-check',
        dueDate: '2026-04-19',
        status: 'missed',
        notes: 'Missed date — worker follow-up needed',
      },
      {
        id: 'chk-4',
        beneficiaryId: 'ben-5',
        title: 'ANC Anomaly Scan (Week 18–20)',
        dueDate: '2026-05-05',
        status: 'upcoming',
        notes: 'Hospital referral slip issued',
      },
      {
        id: 'chk-5',
        beneficiaryId: 'ben-3',
        title: 'Postnatal Nutrition & Infant Review',
        dueDate: '2026-04-15',
        status: 'missed',
        notes: 'Missed home visit follow-up',
      },
    ],
    nutritionLogs: [
      {
        id: 'nut-1',
        beneficiaryId: 'ben-1',
        date: '2026-04-20',
        mealType: 'Lunch & IFA',
        items: 'Red rice, spinach thoran, boiled egg, buttermilk, IFA tablet',
        ironFolicTaken: true,
        caloriesEstimate: 680,
        notes: 'Good appetite, adequate hydration',
      },
      {
        id: 'nut-2',
        beneficiaryId: 'ben-2',
        date: '2026-04-18',
        mealType: 'Anganwadi Take-Home Ration',
        items: 'Amrutham Nutrimix porridge, dates, jaggery',
        ironFolicTaken: false,
        caloriesEstimate: 510,
        notes: 'Needs reminder for daily iron tablet after lunch',
      },
      {
        id: 'nut-3',
        beneficiaryId: 'ben-3',
        date: '2026-04-19',
        mealType: 'Complementary Feeding',
        items: 'Ragi malt with mashed banana & dal khichdi',
        ironFolicTaken: true,
        caloriesEstimate: 440,
        notes: 'Infant feeding 3 small meals + breastmilk',
      },
    ],
    children: seedChildren,
    growthRecords: [
      // Aarav (boy) — points aligned with 2m, 4m, 6m, 9m, 10m (showing month 10 slight dip for trend alert)
      { id: 'gr-1', childId: 'ch-1', recordedDate: '2025-08-15', ageMonths: 2, weightKg: 5.4, heightCm: 57.8, muacCm: 12.6 },
      { id: 'gr-2', childId: 'ch-1', recordedDate: '2025-10-15', ageMonths: 4, weightKg: 6.7, heightCm: 63.2, muacCm: 13.1 },
      { id: 'gr-3', childId: 'ch-1', recordedDate: '2025-12-15', ageMonths: 6, weightKg: 7.7, heightCm: 66.8, muacCm: 13.5 },
      { id: 'gr-4', childId: 'ch-1', recordedDate: '2026-03-15', ageMonths: 9, weightKg: 8.5, heightCm: 71.0, muacCm: 13.6 },
      { id: 'gr-5', childId: 'ch-1', recordedDate: '2026-04-15', ageMonths: 10, weightKg: 8.1, heightCm: 71.6, muacCm: 12.7 },
      // Nila (girl)
      { id: 'gr-6', childId: 'ch-2', recordedDate: '2025-11-10', ageMonths: 2, weightKg: 5.0, heightCm: 56.8, muacCm: 12.4 },
      { id: 'gr-7', childId: 'ch-2', recordedDate: '2026-01-10', ageMonths: 4, weightKg: 6.2, heightCm: 61.9, muacCm: 13.1 },
      { id: 'gr-8', childId: 'ch-2', recordedDate: '2026-03-10', ageMonths: 6, weightKg: 7.2, heightCm: 65.4, muacCm: 13.6 },
      { id: 'gr-9', childId: 'ch-2', recordedDate: '2026-04-10', ageMonths: 7, weightKg: 7.6, heightCm: 67.1, muacCm: 13.8 },
      // Riyan (boy)
      { id: 'gr-10', childId: 'ch-3', recordedDate: '2025-07-20', ageMonths: 4, weightKg: 6.8, heightCm: 63.5, muacCm: 13.2 },
      { id: 'gr-11', childId: 'ch-3', recordedDate: '2025-09-20', ageMonths: 6, weightKg: 7.8, heightCm: 67.2, muacCm: 13.7 },
      { id: 'gr-12', childId: 'ch-3', recordedDate: '2025-12-20', ageMonths: 9, weightKg: 8.8, heightCm: 71.8, muacCm: 14.1 },
      { id: 'gr-13', childId: 'ch-3', recordedDate: '2026-03-20', ageMonths: 12, weightKg: 9.5, heightCm: 75.4, muacCm: 14.4 },
      { id: 'gr-14', childId: 'ch-3', recordedDate: '2026-04-20', ageMonths: 13, weightKg: 9.8, heightCm: 76.4, muacCm: 14.5 },
      // Diya (girl)
      { id: 'gr-15', childId: 'ch-4', recordedDate: '2024-10-12', ageMonths: 6, weightKg: 7.2, heightCm: 65.5, muacCm: 13.4 },
      { id: 'gr-16', childId: 'ch-4', recordedDate: '2025-04-12', ageMonths: 12, weightKg: 8.9, heightCm: 73.8, muacCm: 14.1 },
      { id: 'gr-17', childId: 'ch-4', recordedDate: '2025-10-12', ageMonths: 18, weightKg: 10.2, heightCm: 80.1, muacCm: 14.6 },
      { id: 'gr-18', childId: 'ch-4', recordedDate: '2026-04-12', ageMonths: 24, weightKg: 11.4, heightCm: 85.9, muacCm: 15.0 },
    ],
    growthPhotos: [],
    vaccinations: [
      {
        id: 'vac-1',
        childId: 'ch-1',
        vaccineName: 'Pentavalent-3 + bOPV-3 + fIPV-2',
        dueAgeLabel: '14 Weeks',
        dueDate: '2025-09-22',
        status: 'done',
        completedDate: '2025-09-24',
        centreName: 'ICDS Kacheripady Model Anganwadi #14',
      },
      {
        id: 'vac-2',
        childId: 'ch-1',
        vaccineName: 'MR-1 (Measles-Rubella) + fIPV-3 + Vitamin A',
        dueAgeLabel: '9–11 Months',
        dueDate: '2026-03-18',
        status: 'missed',
        centreName: 'ICDS Kacheripady Model Anganwadi #14',
      },
      {
        id: 'vac-3',
        childId: 'ch-2',
        vaccineName: 'Pentavalent-3 + RVV-3 + PCV-2',
        dueAgeLabel: '14 Weeks',
        dueDate: '2025-12-18',
        status: 'done',
        completedDate: '2025-12-19',
        centreName: 'ICDS Palarivattom Anganwadi #21',
      },
      {
        id: 'vac-4',
        childId: 'ch-2',
        vaccineName: 'MR-1 + fIPV-3 + PCV-Booster + Vitamin A',
        dueAgeLabel: '9–11 Months',
        dueDate: '2026-06-10',
        status: 'due_soon',
        centreName: 'Kaloor Urban Vaccination & PHC',
      },
      {
        id: 'vac-5',
        childId: 'ch-3',
        vaccineName: 'MR-1 + Vitamin A (1st Dose)',
        dueAgeLabel: '9–11 Months',
        dueDate: '2025-12-20',
        status: 'done',
        completedDate: '2025-12-22',
        centreName: 'ICDS Kacheripady Model Anganwadi #14',
      },
      {
        id: 'vac-6',
        childId: 'ch-3',
        vaccineName: 'DPT Booster-1 + MR-2 + bOPV-Booster',
        dueAgeLabel: '16–24 Months',
        dueDate: '2026-07-20',
        status: 'due_soon',
        centreName: 'General Hospital Ernakulam',
      },
      {
        id: 'vac-7',
        childId: 'ch-4',
        vaccineName: 'DPT Booster-1 + MR-2 + Vitamin A (2nd Dose)',
        dueAgeLabel: '16–24 Months',
        dueDate: '2026-04-12',
        status: 'due_soon',
        centreName: 'ICDS Palarivattom Anganwadi #21',
      },
    ],
    trustedContacts: [
      {
        id: 'tc-1',
        name: 'Rajesh Nair',
        relation: 'Spouse',
        phone: '+91 98470 21499',
        priority: 'primary',
      },
      {
        id: 'tc-2',
        name: 'Lakshmi Menon',
        relation: 'Mother / Family Caregiver',
        phone: '+91 94460 77293',
        priority: 'secondary',
      },
    ],
    sosEvents: [],
    smsOutbox: [
      {
        id: 'sms-seed-1',
        to: '+91 94471 58209',
        recipientName: 'Meera Krishnan',
        message: 'MOTHERGUARD UIP Alert: Aarav Krishnan (10m) has an overdue MR-1 + Vitamin A dose at ICDS Kacheripady Model Anganwadi #14 (Wed/Thu 9:30 AM).',
        category: 'vaccination',
        time: '2026-04-20 09:15',
        status: 'Sent',
        sid: 'seed_uip_demo_01',
        provider: 'preview_outbox',
      },
    ],
    centres: [
      {
        id: 'ctr-1',
        name: 'General Hospital Ernakulam (GH Ernakulam)',
        type: 'hospital',
        address: 'Hospital Road, Marine Drive, Ernakulam, Kochi 682011',
        phone: '+91 484 236 1251',
        timings: '24×7 Emergency, Labour Room & Sick Newborn Care',
        latitude: 9.9746,
        longitude: 76.2784,
        services: ['24x7 Obstetric Emergency', 'NABH Accredited', 'Human Milk Bank', 'Free ANC USG'],
      },
      {
        id: 'ctr-2',
        name: 'ICDS Kochi Urban I — Kacheripady Model Anganwadi #14',
        type: 'anganwadi',
        address: 'Chittoor Road, Kacheripady, Kochi 682018',
        phone: '+91 484 239 4410',
        timings: 'Mon–Sat · 9:00 AM – 3:30 PM (UIP Immunization Wed)',
        latitude: 9.9854,
        longitude: 76.2836,
        services: ['Growth Weighing', 'Supplementary Nutrition', 'Free UIP Vaccines', 'Developmental Screening'],
      },
      {
        id: 'ctr-3',
        name: 'Kaloor Urban Vaccination & PHC (ICDS Urban II)',
        type: 'vaccination',
        address: 'Desabhimani Junction, Kaloor, Kochi 682017',
        phone: '+91 484 253 8820',
        timings: 'Mon–Sat · 8:30 AM – 2:00 PM',
        latitude: 9.9946,
        longitude: 76.2921,
        services: ['Cold-Chain UIP Vaccines', 'ANC Clinic', 'Hemoglobin Screening'],
      },
      {
        id: 'ctr-4',
        name: 'ICDS Palarivattom Anganwadi & MCH Subcentre #21',
        type: 'anganwadi',
        address: 'Pipeline Road, Palarivattom, Kochi 682025',
        phone: '+91 484 234 7122',
        timings: 'Mon–Sat · 9:00 AM – 3:00 PM',
        latitude: 10.0012,
        longitude: 76.3065,
        services: ['Child Growth Monitoring', 'Take-Home Ration', 'UIP Outreach'],
      },
      {
        id: 'ctr-5',
        name: 'Government Women & Children Hospital, Mattancherry',
        type: 'hospital',
        address: 'Mattancherry Bazar Road, Kochi 682002',
        phone: '+91 484 222 4590',
        timings: '24×7 Specialized Gynecology, Maternity & Pediatrics',
        latitude: 9.9565,
        longitude: 76.2591,
        services: ['Dedicated Maternity Care', 'Pediatric Wing', 'UIP Immunization'],
      },
    ],
    milestones,
    phoneSecurity: {
      phone: '+91 98470 21401',
      ownerName: 'Ananya Nair',
      verified: false,
      preferredCentreId: 'ctr-2',
      smsAlertsEnabled: true,
    },
    ...buildWellnessSeed(),
  };
}

function build14DaySeries(
  beneficiaryId: string,
  stage: 't2' | 't3' | 'postpartum',
  baseWeightKg: number
): DailyWellnessLog[] {
  const logs: DailyWellnessLog[] = [];
  const slotsPool: MealSlotKey[] = [
    'early_morning',
    'breakfast',
    'mid_morning',
    'lunch',
    'evening_snack',
    'dinner',
    'bedtime',
  ];
  for (let offset = -13; offset <= 0; offset++) {
    const date = isoDateOffset(offset);
    const idx = offset + 13;
    const isLightDay = idx % 5 === 2;
    const mealsCount = offset === 0 ? 3 : isLightDay ? 5 : 6;
    const waterGlasses = offset === 0 ? 5 : isLightDay ? 7 : 9;
    const exerciseDone = offset === 0 ? false : idx % 3 !== 1;
    const mood: DailyWellnessLog['mood'] =
      idx % 6 === 4 ? 'tired' : idx % 9 === 7 ? 'stressed' : idx % 5 === 1 ? 'happy' : 'calm';
    const physicalHealth: DailyWellnessLog['physicalHealth'] =
      offset === 0 ? undefined : idx % 6 === 4 ? 'discomfort' : idx % 5 === 1 ? 'energized' : 'okay';

    logs.push({
      id: `wlog-${beneficiaryId}-${idx}`,
      beneficiaryId,
      date,
      mealsCompletedSlots: slotsPool.slice(0, mealsCount),
      waterGlasses,
      exerciseDone,
      exerciseMinutes: exerciseDone ? (stage === 'postpartum' ? 15 : 20) : 0,
      supplementsReminderDone: offset !== 0 || stage !== 'postpartum',
      weightKg: Number((baseWeightKg + idx * (stage === 'postpartum' ? -0.04 : 0.08)).toFixed(1)),
      stepsCount: exerciseDone ? 4600 + idx * 140 : 2400 + idx * 60,
      sleepHours: isLightDay ? 6.5 : 7.8,
      mood,
      physicalHealth,
      symptoms: idx % 4 === 0 ? ['Fatigue'] : idx % 7 === 3 ? ['Backache'] : [],
      postpartumFeedings: stage === 'postpartum' ? 7 + (idx % 2) : undefined,
      postpartumRecoveryNote:
        stage === 'postpartum'
          ? 'Resting well between feeds; gentle pelvic floor breathing comfortable.'
          : undefined,
      notes: 'Seeded daily wellness check-in',
      updatedAt: `${date}T09:00:00.000Z`,
    });
  }
  return logs;
}

function buildWellnessSeed(): Pick<
  MotherguardDb,
  | 'wellnessProfiles'
  | 'dietPlans'
  | 'exercisePlans'
  | 'dailyLogs'
  | 'kickSessions'
  | 'badges'
  | 'calendarNotes'
> {
  const today = isoDateOffset(0);
  const dueInSoonHour = new Date(Date.now() + 35 * 60_000).toTimeString().slice(0, 5);

  const wellnessProfiles: WellnessProfile[] = [
    {
      beneficiaryId: 'ben-1',
      stage: 'pregnant',
      pregnancyWeek: 28,
      dueDate: isoDateOffset(84),
      foodPreference: 'vegetarian',
      allergyChips: [],
      allergiesText: 'Penicillin (medicine)',
      activityLevelBefore: 'medium',
      riskConditions: [],
      doctorApprovedExercise: true,
      doctorsAdvice:
        'Continue iron & calcium as prescribed by your doctor, 20-min evening walk, and daily Trimester 3 kick counts.',
      updatedAt: today,
    },
    {
      beneficiaryId: 'ben-2',
      stage: 'pregnant',
      pregnancyWeek: 34,
      dueDate: isoDateOffset(42),
      foodPreference: 'non_vegetarian',
      allergyChips: [],
      allergiesText: 'None',
      activityLevelBefore: 'low',
      riskConditions: ['high_bp'],
      doctorApprovedExercise: false,
      doctorsAdvice:
        'Monitor blood pressure closely, rest on left side, and await doctor exercise approval before any routine.',
      updatedAt: isoDateOffset(-5),
    },
    {
      beneficiaryId: 'ben-3',
      stage: 'postpartum',
      deliveryDate: isoDateOffset(-42),
      foodPreference: 'non_vegetarian',
      allergyChips: [],
      allergiesText: 'Sulfa drugs',
      activityLevelBefore: 'medium',
      riskConditions: [],
      doctorApprovedExercise: true,
      doctorsAdvice:
        'Prioritize warm iron-rich soups, hydration for breastfeeding, and gentle postnatal walks.',
      updatedAt: today,
    },
    {
      beneficiaryId: 'ben-4',
      stage: 'postpartum',
      deliveryDate: isoDateOffset(-95),
      foodPreference: 'eggetarian',
      allergyChips: [],
      allergiesText: 'None',
      activityLevelBefore: 'medium',
      riskConditions: [],
      doctorApprovedExercise: true,
      doctorsAdvice: 'Balanced protein meals with eggs, pulses, and gentle stretching.',
      updatedAt: isoDateOffset(-1),
    },
    {
      beneficiaryId: 'ben-5',
      stage: 'pregnant',
      pregnancyWeek: 16,
      dueDate: isoDateOffset(168),
      foodPreference: 'eggetarian',
      allergyChips: ['Peanuts'],
      allergiesText: 'Peanuts',
      activityLevelBefore: 'high',
      riskConditions: [],
      doctorApprovedExercise: true,
      doctorsAdvice:
        'Trimester 2 steady nourishment; avoid peanuts completely and enjoy 20-min courtyard walks.',
      updatedAt: today,
    },
    {
      beneficiaryId: 'ben-6',
      stage: 'postpartum',
      deliveryDate: isoDateOffset(-140),
      foodPreference: 'vegetarian',
      allergyChips: [],
      allergiesText: 'None',
      activityLevelBefore: 'low',
      riskConditions: [],
      doctorApprovedExercise: true,
      doctorsAdvice: 'Keep hydration steady and track toddler nutrition alongside maternal meals.',
      updatedAt: isoDateOffset(-2),
    },
  ];

  const dietPlans: DietPlan[] = wellnessProfiles.map((p) => generateDietPlan(p));
  const exercisePlans: ExercisePlan[] = wellnessProfiles.map((p) => generateExercisePlan(p));

  const dailyLogs: DailyWellnessLog[] = [
    // 14-day logs for 3 mothers: Trimester 3 (ben-1), Trimester 2 (ben-5), Postpartum (ben-3)
    ...build14DaySeries('ben-1', 't3', 61.4),
    ...build14DaySeries('ben-5', 't2', 53.6),
    ...build14DaySeries('ben-3', 'postpartum', 58.9),
    // Sparse inactive logs for ben-2 so worker view highlights <40% & 3+ inactive days in coral
    {
      id: 'wlog-ben-2-old1',
      beneficiaryId: 'ben-2',
      date: isoDateOffset(-6),
      mealsCompletedSlots: ['breakfast', 'lunch'],
      waterGlasses: 4,
      exerciseDone: false,
      exerciseMinutes: 0,
      supplementsReminderDone: true,
      weightKg: 66.5,
      stepsCount: 1500,
      sleepHours: 6.0,
      mood: 'tired',
      symptoms: ['Mild swelling', 'Fatigue'],
      updatedAt: `${isoDateOffset(-6)}T10:00:00.000Z`,
    },
  ];

  const kickSessions: KickSession[] = [
    {
      id: 'kick-1',
      beneficiaryId: 'ben-1',
      date: isoDateOffset(-2),
      startTime: '20:15',
      durationMin: 18,
      kickCount: 11,
    },
    {
      id: 'kick-2',
      beneficiaryId: 'ben-1',
      date: isoDateOffset(-1),
      startTime: '20:30',
      durationMin: 14,
      kickCount: 10,
    },
    {
      id: 'kick-3',
      beneficiaryId: 'ben-2',
      date: isoDateOffset(-4),
      startTime: '19:45',
      durationMin: 22,
      kickCount: 10,
    },
  ];

  const badges: WellnessBadge[] = wellnessProfiles.flatMap((p) =>
    evaluateWellnessBadges(p.beneficiaryId, dailyLogs)
  );

  const calendarNotes: CalendarNote[] = [
    {
      id: 'cnote-1',
      beneficiaryId: 'ben-1',
      date: today,
      time: dueInSoonHour,
      category: 'supplement',
      title: 'Iron & Calcium reminder (as prescribed by your doctor) + warm buttermilk',
      done: false,
    },
    {
      id: 'cnote-2',
      beneficiaryId: 'ben-1',
      date: isoDateOffset(2),
      time: '10:00',
      category: 'doctor',
      title: 'Carry maternal card to ICDS Kacheripady Anganwadi #14 check-in',
      done: false,
    },
    {
      id: 'cnote-3',
      beneficiaryId: 'ben-5',
      date: today,
      time: '17:30',
      category: 'exercise',
      title: 'Gentle 20-minute courtyard walk with spouse',
      done: false,
    },
  ];

  return {
    wellnessProfiles,
    dietPlans,
    exercisePlans,
    dailyLogs,
    kickSessions,
    badges,
    calendarNotes,
  };
}

function readDb(): MotherguardDb {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = makeSeedData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<MotherguardDb>;
    const seed = makeSeedData();
    return {
      beneficiaries: Array.isArray(parsed.beneficiaries) ? parsed.beneficiaries : seed.beneficiaries,
      maternalRecords: Array.isArray(parsed.maternalRecords) ? parsed.maternalRecords : seed.maternalRecords,
      checkups: Array.isArray(parsed.checkups) ? parsed.checkups : seed.checkups,
      nutritionLogs: Array.isArray(parsed.nutritionLogs) ? parsed.nutritionLogs : seed.nutritionLogs,
      children: Array.isArray(parsed.children) ? parsed.children : seed.children,
      growthRecords: Array.isArray(parsed.growthRecords) ? parsed.growthRecords : seed.growthRecords,
      growthPhotos: Array.isArray(parsed.growthPhotos) ? parsed.growthPhotos : seed.growthPhotos,
      vaccinations: Array.isArray(parsed.vaccinations) ? parsed.vaccinations : seed.vaccinations,
      trustedContacts: Array.isArray(parsed.trustedContacts)
        ? parsed.trustedContacts
        : seed.trustedContacts,
      sosEvents: Array.isArray(parsed.sosEvents) ? parsed.sosEvents : seed.sosEvents,
      smsOutbox: Array.isArray(parsed.smsOutbox) ? parsed.smsOutbox : seed.smsOutbox,
      centres: Array.isArray(parsed.centres) && parsed.centres.length > 0 ? parsed.centres : seed.centres,
      milestones:
        Array.isArray(parsed.milestones) && parsed.milestones.length > 0
          ? parsed.milestones
          : seed.milestones,
      phoneSecurity: parsed.phoneSecurity || seed.phoneSecurity,
      wellnessProfiles:
        Array.isArray(parsed.wellnessProfiles) && parsed.wellnessProfiles.length > 0
          ? parsed.wellnessProfiles
          : seed.wellnessProfiles,
      dietPlans:
        Array.isArray(parsed.dietPlans) && parsed.dietPlans.length > 0
          ? parsed.dietPlans
          : seed.dietPlans,
      exercisePlans:
        Array.isArray(parsed.exercisePlans) && parsed.exercisePlans.length > 0
          ? parsed.exercisePlans
          : seed.exercisePlans,
      dailyLogs:
        Array.isArray(parsed.dailyLogs) && parsed.dailyLogs.length > 0
          ? parsed.dailyLogs
          : seed.dailyLogs,
      kickSessions:
        Array.isArray(parsed.kickSessions) ? parsed.kickSessions : seed.kickSessions,
      badges:
        Array.isArray(parsed.badges) && parsed.badges.length > 0
          ? parsed.badges
          : seed.badges,
      calendarNotes:
        Array.isArray(parsed.calendarNotes) ? parsed.calendarNotes : seed.calendarNotes,
    };
  } catch {
    const seed = makeSeedData();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }
}

function writeDb(db: MotherguardDb): MotherguardDb {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  return db;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getBeneficiaries(): Beneficiary[] {
  return readDb().beneficiaries;
}

export function addBeneficiary(input: Omit<Beneficiary, 'id' | 'registeredAt'>): Beneficiary {
  const db = readDb();
  const created: Beneficiary = {
    ...input,
    id: uid('ben'),
    registeredAt: formatLocalDate(),
  };
  db.beneficiaries.unshift(created);
  if (created.category === 'pregnant') {
    db.checkups.unshift({
      id: uid('chk'),
      beneficiaryId: created.id,
      title: 'ANC Initial Registration & Hb Check',
      dueDate: formatLocalDate(new Date(Date.now() + 7 * 86400_000)),
      status: 'upcoming',
      notes: `Scheduled at ${created.anganwadiCentre}`,
    });
  }

  const defaultProfile: WellnessProfile = {
    beneficiaryId: created.id,
    stage: created.category === 'pregnant' ? 'pregnant' : 'postpartum',
    pregnancyWeek: created.pregnancyWeek,
    dueDate: created.dueDate,
    deliveryDate: created.category === 'pregnant' ? undefined : isoDateOffset(-30),
    foodPreference: 'vegetarian',
    allergyChips: [],
    allergiesText: created.allergies || 'None',
    activityLevelBefore: 'low',
    riskConditions: [],
    doctorApprovedExercise: true,
    doctorsAdvice: 'Follow your doctor and Anganwadi worker for personal nutrition and movement guidance.',
    updatedAt: isoDateOffset(0),
  };
  db.wellnessProfiles.unshift(defaultProfile);
  db.dietPlans.unshift(generateDietPlan(defaultProfile));
  db.exercisePlans.unshift(generateExercisePlan(defaultProfile));
  db.badges.push(...evaluateWellnessBadges(created.id, db.dailyLogs));

  writeDb(db);
  return created;
}

export function updateBeneficiary(id: string, patch: Partial<Beneficiary>): Beneficiary[] {
  const db = readDb();
  db.beneficiaries = db.beneficiaries.map((b) => (b.id === id ? { ...b, ...patch } : b));
  return writeDb(db).beneficiaries;
}

export function getMaternalRecords(beneficiaryId?: string): MaternalHealthRecord[] {
  const list = readDb().maternalRecords;
  return beneficiaryId ? list.filter((r) => r.beneficiaryId === beneficiaryId) : list;
}

export function addMaternalRecord(input: Omit<MaternalHealthRecord, 'id'>): MaternalHealthRecord {
  const db = readDb();
  const created: MaternalHealthRecord = { ...input, id: uid('mrec') };
  db.maternalRecords.unshift(created);
  writeDb(db);
  return created;
}

export function getCheckups(beneficiaryId?: string): CheckupItem[] {
  const list = readDb().checkups;
  return beneficiaryId ? list.filter((c) => c.beneficiaryId === beneficiaryId) : list;
}

export function addCheckup(input: Omit<CheckupItem, 'id'>): CheckupItem {
  const db = readDb();
  const created: CheckupItem = { ...input, id: uid('chk') };
  db.checkups.unshift(created);
  writeDb(db);
  return created;
}

export function markCheckupCompleted(id: string): CheckupItem[] {
  const db = readDb();
  db.checkups = db.checkups.map((c) =>
    c.id === id ? { ...c, status: 'completed', notes: `${c.notes} · Completed` } : c
  );
  return writeDb(db).checkups;
}

export function getNutritionLogs(beneficiaryId?: string): NutritionLog[] {
  const list = readDb().nutritionLogs;
  return beneficiaryId ? list.filter((n) => n.beneficiaryId === beneficiaryId) : list;
}

export function addNutritionLog(input: Omit<NutritionLog, 'id'>): NutritionLog {
  const db = readDb();
  const created: NutritionLog = { ...input, id: uid('nut') };
  db.nutritionLogs.unshift(created);
  writeDb(db);
  return created;
}

export function getChildren(): ChildRecord[] {
  return readDb().children;
}

export function addChild(input: Omit<ChildRecord, 'id'>): ChildRecord {
  const db = readDb();
  const created: ChildRecord = { ...input, id: uid('ch') };
  db.children.unshift(created);
  db.milestones.push(...buildChildMilestones(created.id, created.ageMonths));
  writeDb(db);
  return created;
}

export function getGrowthRecords(childId?: string): GrowthRecord[] {
  const list = readDb().growthRecords;
  const filtered = childId ? list.filter((g) => g.childId === childId) : list;
  return [...filtered].sort((a, b) => a.ageMonths - b.ageMonths);
}

export function addGrowthRecord(input: Omit<GrowthRecord, 'id'>): GrowthRecord {
  const db = readDb();
  const created: GrowthRecord = { ...input, id: uid('gr') };
  db.growthRecords.push(created);
  db.children = db.children.map((ch) =>
    ch.id === input.childId && input.ageMonths > ch.ageMonths
      ? { ...ch, ageMonths: input.ageMonths }
      : ch
  );
  writeDb(db);
  return created;
}

export function getGrowthPhotos(childId?: string): GrowthPhotoRecord[] {
  const list = readDb().growthPhotos;
  const filtered = childId ? list.filter((p) => p.childId === childId) : list;
  return [...filtered].sort((a, b) => {
    if (a.ageMonths !== b.ageMonths) return a.ageMonths - b.ageMonths;
    return a.capturedDate.localeCompare(b.capturedDate);
  });
}

export function addGrowthPhoto(input: Omit<GrowthPhotoRecord, 'id'>): GrowthPhotoRecord {
  const db = readDb();
  const created: GrowthPhotoRecord = { ...input, id: uid('gph') };
  db.growthPhotos.push(created);
  try {
    writeDb(db);
  } catch {
    throw new Error(
      'Browser storage is full. Delete an older photo thumbnail before saving a new measurement photo.'
    );
  }
  return created;
}

export function deleteGrowthPhoto(id: string): GrowthPhotoRecord[] {
  const db = readDb();
  db.growthPhotos = db.growthPhotos.filter((p) => p.id !== id);
  return writeDb(db).growthPhotos;
}

export interface GrowthTrendAssessment {
  flagged: boolean;
  reason: string;
  latestWeightKg: number | null;
  weightDeltaKg: number | null;
}

export function assessGrowthTrend(records: GrowthRecord[]): GrowthTrendAssessment {
  const sorted = [...records].sort((a, b) => a.ageMonths - b.ageMonths);
  if (sorted.length === 0) {
    return {
      flagged: false,
      reason: 'No growth measurements recorded yet.',
      latestWeightKg: null,
      weightDeltaKg: null,
    };
  }
  const latest = sorted[sorted.length - 1];
  if (sorted.length === 1) {
    return {
      flagged: false,
      reason: 'Baseline measurement recorded. Add a follow-up reading next month.',
      latestWeightKg: latest.weightKg,
      weightDeltaKg: null,
    };
  }
  const prev = sorted[sorted.length - 2];
  const weightDelta = Number((latest.weightKg - prev.weightKg).toFixed(2));
  const monthsDiff = Math.max(1, latest.ageMonths - prev.ageMonths);

  if (weightDelta < 0) {
    return {
      flagged: true,
      reason: `Weight dropped by ${Math.abs(weightDelta).toFixed(1)} kg since month ${prev.ageMonths}. Schedule Anganwadi nutrition & pediatric follow-up.`,
      latestWeightKg: latest.weightKg,
      weightDeltaKg: weightDelta,
    };
  }
  if (weightDelta === 0 && monthsDiff >= 1) {
    return {
      flagged: true,
      reason: `Flat weight gain (0.0 kg change over ${monthsDiff} month${monthsDiff > 1 ? 's' : ''}). Care team attention advised.`,
      latestWeightKg: latest.weightKg,
      weightDeltaKg: weightDelta,
    };
  }
  if (typeof latest.muacCm === 'number' && latest.muacCm < 12.5) {
    return {
      flagged: true,
      reason: `MUAC reading (${latest.muacCm} cm) is below 12.5 cm threshold. Nutrition follow-up advised.`,
      latestWeightKg: latest.weightKg,
      weightDeltaKg: weightDelta,
    };
  }
  return {
    flagged: false,
    reason: `Healthy upward gain (+${weightDelta.toFixed(1)} kg since month ${prev.ageMonths}).`,
    latestWeightKg: latest.weightKg,
    weightDeltaKg: weightDelta,
  };
}

export function getVaccinations(childId?: string): VaccinationItem[] {
  const list = readDb().vaccinations;
  return childId ? list.filter((v) => v.childId === childId) : list;
}

export function markVaccinationDone(id: string): VaccinationItem[] {
  const db = readDb();
  const today = formatLocalDate();
  db.vaccinations = db.vaccinations.map((v) =>
    v.id === id ? { ...v, status: 'done', completedDate: today } : v
  );
  return writeDb(db).vaccinations;
}

export function addVaccination(input: Omit<VaccinationItem, 'id'>): VaccinationItem {
  const db = readDb();
  const created: VaccinationItem = { ...input, id: uid('vac') };
  db.vaccinations.unshift(created);
  writeDb(db);
  return created;
}

export function getMilestones(childId?: string): MilestoneItem[] {
  const list = readDb().milestones;
  const filtered = childId ? list.filter((m) => m.childId === childId) : list;
  return [...filtered].sort((a, b) => a.ageMonths - b.ageMonths);
}

export function toggleMilestone(id: string): MilestoneItem[] {
  const db = readDb();
  const today = formatLocalDate();
  db.milestones = db.milestones.map((m) =>
    m.id === id
      ? {
          ...m,
          completed: !m.completed,
          completedDate: !m.completed ? today : undefined,
        }
      : m
  );
  return writeDb(db).milestones;
}

export function updateMilestoneNote(id: string, notes: string): MilestoneItem[] {
  const db = readDb();
  db.milestones = db.milestones.map((m) => (m.id === id ? { ...m, notes } : m));
  return writeDb(db).milestones;
}

export function getPhoneSecurity(): VerifiedPhoneConfig {
  return readDb().phoneSecurity;
}

export function savePhoneSecurity(patch: Partial<VerifiedPhoneConfig>): VerifiedPhoneConfig {
  const db = readDb();
  db.phoneSecurity = { ...db.phoneSecurity, ...patch };
  return writeDb(db).phoneSecurity;
}

export function getTrustedContacts(): TrustedContact[] {
  return readDb().trustedContacts;
}

export function addTrustedContact(input: Omit<TrustedContact, 'id'>): TrustedContact {
  const db = readDb();
  const created: TrustedContact = { ...input, id: uid('tc') };
  db.trustedContacts.push(created);
  writeDb(db);
  return created;
}

export function updateTrustedContact(id: string, patch: Partial<TrustedContact>): TrustedContact[] {
  const db = readDb();
  db.trustedContacts = db.trustedContacts.map((c) => (c.id === id ? { ...c, ...patch } : c));
  return writeDb(db).trustedContacts;
}

export function deleteTrustedContact(id: string): TrustedContact[] {
  const db = readDb();
  db.trustedContacts = db.trustedContacts.filter((c) => c.id !== id);
  return writeDb(db).trustedContacts;
}

export function getSosEvents(): SosEvent[] {
  return readDb().sosEvents;
}

export function addSosEvent(input: Omit<SosEvent, 'id'>): SosEvent {
  const db = readDb();
  const created: SosEvent = { ...input, id: uid('sos') };
  db.sosEvents.unshift(created);
  writeDb(db);
  return created;
}

export function getSmsOutbox(): SmsMessage[] {
  return readDb().smsOutbox;
}

export function addSmsMessage(
  input: Omit<SmsMessage, 'id' | 'time' | 'status'> & {
    status?: SmsMessage['status'];
  }
): SmsMessage {
  const db = readDb();
  const formattedTime = formatLocalDateTime(new Date());
  const created: SmsMessage = {
    ...input,
    id: uid('sms'),
    time: formattedTime,
    status: input.status || 'Sent (Simulated)',
  };
  db.smsOutbox.unshift(created);
  writeDb(db);
  return created;
}

export function clearSmsOutbox(): SmsMessage[] {
  const db = readDb();
  db.smsOutbox = [];
  return writeDb(db).smsOutbox;
}

export function updateSmsMessageById(
  id: string,
  patch: Partial<SmsMessage>
): SmsMessage[] {
  const db = readDb();
  db.smsOutbox = db.smsOutbox.map((m) => (m.id === id ? { ...m, ...patch } : m));
  return writeDb(db).smsOutbox;
}

export function syncZohoLogStatuses(
  logs: Array<{ logid?: string; status?: string }>
): SmsMessage[] {
  const db = readDb();
  const byLogId = new Map<string, string>();
  for (const entry of logs) {
    if (entry.logid && entry.status) {
      byLogId.set(entry.logid, entry.status);
    }
  }
  if (byLogId.size === 0) return db.smsOutbox;
  db.smsOutbox = db.smsOutbox.map((m) => {
    if (!m.dispatchId) return m;
    const remote = byLogId.get(m.dispatchId);
    if (!remote) return m;
    return {
      ...m,
      remoteStatus: remote,
      status: remote === 'DELIVERED' ? 'Delivered via SMS' : m.status,
    };
  });
  return writeDb(db).smsOutbox;
}

export function getNearbyCentres(): NearbyCentre[] {
  return readDb().centres;
}

// Mother Wellness CRUD helpers
export function getWellnessProfiles(): WellnessProfile[] {
  return readDb().wellnessProfiles;
}

export function saveWellnessProfile(profile: WellnessProfile): WellnessProfile {
  const db = readDb();
  const updated: WellnessProfile = {
    ...profile,
    updatedAt: formatLocalDate(),
  };
  const exists = db.wellnessProfiles.some((p) => p.beneficiaryId === updated.beneficiaryId);
  db.wellnessProfiles = exists
    ? db.wellnessProfiles.map((p) => (p.beneficiaryId === updated.beneficiaryId ? updated : p))
    : [updated, ...db.wellnessProfiles];

  // Regenerate stage/allergy/preference tailored diet & exercise plans
  const newDiet = generateDietPlan(updated);
  const newExercise = generateExercisePlan(updated);
  db.dietPlans = db.dietPlans.some((d) => d.beneficiaryId === updated.beneficiaryId)
    ? db.dietPlans.map((d) => (d.beneficiaryId === updated.beneficiaryId ? newDiet : d))
    : [newDiet, ...db.dietPlans];
  db.exercisePlans = db.exercisePlans.some((e) => e.beneficiaryId === updated.beneficiaryId)
    ? db.exercisePlans.map((e) => (e.beneficiaryId === updated.beneficiaryId ? newExercise : e))
    : [newExercise, ...db.exercisePlans];

  writeDb(db);
  return updated;
}

export function getDietPlans(): DietPlan[] {
  return readDb().dietPlans;
}

export function swapMealInDietPlan(
  beneficiaryId: string,
  dayIndex: number,
  slot: MealSlotKey,
  newMeal: MealOptionItem
): DietPlan[] {
  const db = readDb();
  db.dietPlans = db.dietPlans.map((plan) => {
    if (plan.beneficiaryId !== beneficiaryId) return plan;
    return {
      ...plan,
      days: plan.days.map((day) =>
        day.dayIndex === dayIndex
          ? { ...day, meals: { ...day.meals, [slot]: newMeal } }
          : day
      ),
    };
  });
  return writeDb(db).dietPlans;
}

export function getExercisePlans(): ExercisePlan[] {
  return readDb().exercisePlans;
}

export function getDailyWellnessLogs(beneficiaryId?: string): DailyWellnessLog[] {
  const list = readDb().dailyLogs;
  return beneficiaryId ? list.filter((l) => l.beneficiaryId === beneficiaryId) : list;
}

export function upsertDailyWellnessLog(
  beneficiaryId: string,
  date: string,
  patch: Partial<DailyWellnessLog>
): DailyWellnessLog {
  const db = readDb();
  const existing = db.dailyLogs.find(
    (l) => l.beneficiaryId === beneficiaryId && l.date === date
  );
  let saved: DailyWellnessLog;
  if (existing) {
    saved = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    db.dailyLogs = db.dailyLogs.map((l) => (l.id === existing.id ? saved : l));
  } else {
    saved = {
      id: uid('wlog'),
      beneficiaryId,
      date,
      mealsCompletedSlots: [],
      waterGlasses: 0,
      exerciseDone: false,
      exerciseMinutes: 0,
      supplementsReminderDone: false,
      symptoms: [],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    db.dailyLogs.push(saved);
  }

  // Re-evaluate badges for this mother
  const refreshedBadges = evaluateWellnessBadges(beneficiaryId, db.dailyLogs);
  db.badges = [
    ...db.badges.filter((b) => b.beneficiaryId !== beneficiaryId),
    ...refreshedBadges,
  ];
  writeDb(db);
  return saved;
}

export function getKickSessions(beneficiaryId?: string): KickSession[] {
  const list = readDb().kickSessions;
  return beneficiaryId ? list.filter((k) => k.beneficiaryId === beneficiaryId) : list;
}

export function addKickSession(input: Omit<KickSession, 'id'>): KickSession {
  const db = readDb();
  const created: KickSession = { ...input, id: uid('kick') };
  db.kickSessions.unshift(created);
  writeDb(db);
  return created;
}

export function getWellnessBadges(beneficiaryId?: string): WellnessBadge[] {
  const list = readDb().badges;
  return beneficiaryId ? list.filter((b) => b.beneficiaryId === beneficiaryId) : list;
}

export function getCalendarNotes(beneficiaryId?: string): CalendarNote[] {
  const list = readDb().calendarNotes;
  return beneficiaryId ? list.filter((n) => n.beneficiaryId === beneficiaryId) : list;
}

export function addCalendarNote(input: Omit<CalendarNote, 'id'>): CalendarNote {
  const db = readDb();
  const created: CalendarNote = { ...input, id: uid('cnote') };
  db.calendarNotes.unshift(created);
  writeDb(db);
  return created;
}

export function toggleCalendarNoteDone(id: string): CalendarNote[] {
  const db = readDb();
  db.calendarNotes = db.calendarNotes.map((n) => (n.id === id ? { ...n, done: !n.done } : n));
  return writeDb(db).calendarNotes;
}

export function deleteCalendarNote(id: string): CalendarNote[] {
  const db = readDb();
  db.calendarNotes = db.calendarNotes.filter((n) => n.id !== id);
  return writeDb(db).calendarNotes;
}

export function resetDemoData(): MotherguardDb {
  const seed = makeSeedData();
  return writeDb(seed);
}

