export type UserRole = 'beneficiary' | 'worker' | 'admin';

export type Language = 'en' | 'ml';

export type ScreenId =
  | 'dashboard'
  | 'wellness'
  | 'sos'
  | 'beneficiaries'
  | 'pregnancy'
  | 'growth'
  | 'vaccinations'
  | 'centres'
  | 'ai'
  | 'sms'
  | 'settings'
  | 'about';

export type BeneficiaryCategory = 'pregnant' | 'mother' | 'child';

export interface Beneficiary {
  id: string;
  name: string;
  phone: string;
  age: number;
  bloodGroup: string;
  category: BeneficiaryCategory;
  pregnancyWeek?: number;
  dueDate?: string;
  allergies: string;
  anganwadiCentre: string;
  ward: string;
  guardianName: string;
  registeredAt: string;
}

export interface MaternalHealthRecord {
  id: string;
  beneficiaryId: string;
  recordedDate: string;
  bpSystolic: number;
  bpDiastolic: number;
  weightKg: number;
  hemoglobin: number;
  notes: string;
}

export interface CheckupItem {
  id: string;
  beneficiaryId: string;
  title: string;
  dueDate: string;
  status: 'completed' | 'upcoming' | 'missed';
  notes: string;
}

export interface NutritionLog {
  id: string;
  beneficiaryId: string;
  date: string;
  mealType: string;
  items: string;
  ironFolicTaken: boolean;
  caloriesEstimate: number;
  notes: string;
}

export interface ChildRecord {
  id: string;
  beneficiaryId: string;
  name: string;
  dob: string;
  ageMonths: number;
  gender: 'girl' | 'boy';
  motherName: string;
  motherPhone: string;
}

export interface GrowthRecord {
  id: string;
  childId: string;
  recordedDate: string;
  ageMonths: number;
  weightKg: number;
  heightCm: number;
  muacCm?: number;
}

export interface GrowthPhotoRecord {
  id: string;
  childId: string;
  capturedDate: string;
  ageMonths: number;
  weightKg?: number;
  heightCm?: number;
  matGuideChecked: boolean;
  captureSource: 'camera' | 'upload';
  dataUrl: string;
  notes: string;
}

export interface VaccinationItem {
  id: string;
  childId: string;
  vaccineName: string;
  dueAgeLabel: string;
  dueDate: string;
  status: 'done' | 'due_soon' | 'missed';
  completedDate?: string;
  centreName: string;
}

export interface TrustedContact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  priority: 'primary' | 'secondary';
}

export interface SosEvent {
  id: string;
  triggeredByName: string;
  triggeredByRole: UserRole;
  timestamp: string;
  latitude: number;
  longitude: number;
  mapsUrl: string;
  healthSummary: string;
  recipientsCount: number;
  status: 'dispatched';
}

export interface SosContactDelivery {
  contactId: string;
  contactName: string;
  relation: string;
  phone: string;
  status: 'sending' | 'sent' | 'failed';
  sid?: string;
  error?: string;
}

export interface SmsMessage {
  id: string;
  to: string;
  recipientName: string;
  message: string;
  category: 'sos' | 'vaccination' | 'appointment' | 'wellness' | 'general';
  time: string;
  status:
    | 'Sent'
    | 'Delivered'
    | 'Failed'
    | 'Delivered via SMS'
    | 'Queued (Offline)'
    | 'Carrier Error (Outbox Saved)'
    | 'Sent (Simulated)';
  sid?: string;
  provider?: string;
  dispatchId?: string;
  carrierNote?: string;
  remoteStatus?: string;
  providerCode?: string;
}

export interface NearbyCentre {
  id: string;
  name: string;
  type: 'hospital' | 'anganwadi' | 'vaccination';
  address: string;
  phone: string;
  timings: string;
  latitude: number;
  longitude: number;
  services: string[];
}

export interface MilestoneItem {
  id: string;
  childId: string;
  ageMonths: number;
  domain: 'physical' | 'language' | 'cognitive' | 'social';
  title: string;
  guidance: string;
  completed: boolean;
  completedDate?: string;
  notes?: string;
}

export interface VerifiedPhoneConfig {
  phone: string;
  ownerName: string;
  verified: boolean;
  verifiedAt?: string;
  preferredCentreId: string;
  smsAlertsEnabled: boolean;
}

// Mother Wellness: Diet, Exercise & Daily Planner
export type WellnessStage = 'pregnant' | 'postpartum';
export type FoodPreference = 'vegetarian' | 'eggetarian' | 'non_vegetarian';
export type ActivityLevel = 'low' | 'medium' | 'high';
export type WellnessRiskCondition =
  | 'diabetes'
  | 'high_bp'
  | 'bleeding_history'
  | 'twin_pregnancy'
  | 'other';

export interface WellnessProfile {
  beneficiaryId: string;
  stage: WellnessStage;
  pregnancyWeek?: number;
  dueDate?: string;
  deliveryDate?: string;
  foodPreference: FoodPreference;
  allergyChips: string[];
  allergiesText: string;
  activityLevelBefore: ActivityLevel;
  riskConditions: WellnessRiskCondition[];
  otherConditionNote?: string;
  doctorApprovedExercise: boolean;
  doctorsAdvice: string;
  updatedAt: string;
}

export type MealSlotKey =
  | 'early_morning'
  | 'breakfast'
  | 'mid_morning'
  | 'lunch'
  | 'evening_snack'
  | 'dinner'
  | 'bedtime';

export interface MealOptionItem {
  id: string;
  slot: MealSlotKey;
  title: string;
  whyItHelps: string;
  isIcdsRation?: boolean;
  preferences: FoodPreference[];
  allergens: string[];
}

export interface DayDietPlan {
  dayIndex: number; // 0 (Mon) to 6 (Sun)
  dayLabel: string;
  meals: Record<MealSlotKey, MealOptionItem>;
}

export interface DietPlan {
  beneficiaryId: string;
  generatedAt: string;
  days: DayDietPlan[];
}

export interface ExerciseItem {
  id: string;
  title: string;
  icon: string;
  durationMin: number;
  repsLabel: string;
  instructions: string;
  talkTestTip: string;
  stages: Array<'t1' | 't2' | 't3' | 'postpartum'>;
}

export interface ExercisePlan {
  beneficiaryId: string;
  recommendedMinutes: number;
  exercises: ExerciseItem[];
  avoidList: string[];
  updatedAt: string;
}

export type MoodLevel = 'happy' | 'calm' | 'tired' | 'stressed';

export type PhysicalHealthStatus = 'energized' | 'okay' | 'discomfort' | 'need_care';

export interface DailyWellnessLog {
  id: string;
  beneficiaryId: string;
  date: string; // YYYY-MM-DD
  mealsCompletedSlots: MealSlotKey[];
  waterGlasses: number;
  exerciseDone: boolean;
  exerciseMinutes: number;
  supplementsReminderDone: boolean; // iron, folic acid, calcium as prescribed by doctor
  weightKg?: number;
  stepsCount?: number;
  sleepHours?: number;
  mood?: MoodLevel;
  physicalHealth?: PhysicalHealthStatus;
  symptoms: string[];
  postpartumFeedings?: number;
  postpartumRecoveryNote?: string;
  notes?: string;
  updatedAt: string;
}

export interface KickSession {
  id: string;
  beneficiaryId: string;
  date: string;
  startTime: string;
  durationMin: number;
  kickCount: number;
}

export type BadgeKey = 'streak_7' | 'first_week' | 'water_30' | 'exercise_10';

export interface WellnessBadge {
  id: string;
  beneficiaryId: string;
  key: BadgeKey;
  title: string;
  description: string;
  earned: boolean;
  earnedDate?: string;
  progressLabel: string;
}

export interface CalendarNote {
  id: string;
  beneficiaryId: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  category: 'meal' | 'exercise' | 'supplement' | 'doctor' | 'personal';
  title: string;
  done: boolean;
}

export interface MotherguardDb {
  beneficiaries: Beneficiary[];
  maternalRecords: MaternalHealthRecord[];
  checkups: CheckupItem[];
  nutritionLogs: NutritionLog[];
  children: ChildRecord[];
  growthRecords: GrowthRecord[];
  growthPhotos: GrowthPhotoRecord[];
  vaccinations: VaccinationItem[];
  trustedContacts: TrustedContact[];
  sosEvents: SosEvent[];
  smsOutbox: SmsMessage[];
  centres: NearbyCentre[];
  milestones: MilestoneItem[];
  phoneSecurity: VerifiedPhoneConfig;
  wellnessProfiles: WellnessProfile[];
  dietPlans: DietPlan[];
  exercisePlans: ExercisePlan[];
  dailyLogs: DailyWellnessLog[];
  kickSessions: KickSession[];
  badges: WellnessBadge[];
  calendarNotes: CalendarNote[];
}

