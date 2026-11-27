import React, { useEffect, useMemo, useState } from 'react';
import {
  Beneficiary,
  CalendarNote,
  CheckupItem,
  ChildRecord,
  DailyWellnessLog,
  DietPlan,
  ExercisePlan,
  KickSession,
  Language,
  MealOptionItem,
  MealSlotKey,
  UserRole,
  VaccinationItem,
  VerifiedPhoneConfig,
  WellnessBadge,
  WellnessProfile,
} from '../../types/motherguard';
import { CARE_PICTURES } from '../../lib/realWorldStandards';
import { getTranslations } from '../../services/i18n';
import { SendSmsResult, sendSms } from '../../services/sms';
import {
  generateDietPlan,
  generateExercisePlan,
  isoDateOffset,
} from '../../services/wellness';
import { MgIcon } from './MgIcon';
import { WellnessProfileEditor, WellnessSafetyBanner } from './wellness/WellnessShared';
import { WellnessDietTab, WellnessTodayTab } from './wellness/WellnessTodayAndDiet';
import {
  WellnessCalendarTab,
  WellnessExerciseTab,
} from './wellness/WellnessExerciseAndCalendar';
import {
  WellnessProgressTab,
  WellnessWorkerAdherenceSection,
} from './wellness/WellnessProgressAndWorker';

export type WellnessTabId = 'today' | 'diet' | 'exercise' | 'calendar' | 'progress';

interface WellnessScreenProps {
  language: Language;
  role: UserRole;
  activeBeneficiary?: Beneficiary;
  beneficiaries: Beneficiary[];
  checkups: CheckupItem[];
  childrenList: ChildRecord[];
  vaccinations: VaccinationItem[];
  phoneSecurity: VerifiedPhoneConfig;
  wellnessProfiles: WellnessProfile[];
  dietPlans: DietPlan[];
  exercisePlans: ExercisePlan[];
  dailyLogs: DailyWellnessLog[];
  kickSessions: KickSession[];
  badges: WellnessBadge[];
  calendarNotes: CalendarNote[];
  onSaveWellnessProfile: (profile: WellnessProfile) => void;
  onSwapMeal: (
    beneficiaryId: string,
    dayIndex: number,
    slot: MealSlotKey,
    newMeal: MealOptionItem
  ) => void;
  onUpdateDailyLog: (
    beneficiaryId: string,
    date: string,
    patch: Partial<DailyWellnessLog>
  ) => void;
  onAddKickSession: (session: Omit<KickSession, 'id'>) => void;
  onAddCalendarNote: (note: Omit<CalendarNote, 'id'>) => void;
  onToggleNoteDone: (id: string) => void;
  onDeleteNote: (id: string) => void;
  onSmsLogged: () => void;
}

export const WellnessScreen: React.FC<WellnessScreenProps> = ({
  language,
  role,
  activeBeneficiary,
  beneficiaries,
  checkups,
  childrenList,
  vaccinations,
  phoneSecurity,
  wellnessProfiles,
  dietPlans,
  exercisePlans,
  dailyLogs,
  kickSessions,
  badges,
  calendarNotes,
  onSaveWellnessProfile,
  onSwapMeal,
  onUpdateDailyLog,
  onAddKickSession,
  onAddCalendarNote,
  onToggleNoteDone,
  onDeleteNote,
  onSmsLogged,
}) => {
  const t = getTranslations(language);
  const [selectedMotherId, setSelectedMotherId] = useState<string>(
    activeBeneficiary?.id || beneficiaries[0]?.id || 'ben-1'
  );
  const [activeTab, setActiveTab] = useState<WellnessTabId>('today');
  const [showProfileEditor, setShowProfileEditor] = useState<boolean>(false);
  const [sendingTodaySms, setSendingTodaySms] = useState<boolean>(false);
  const [smsFeedback, setSmsFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (activeBeneficiary?.id) {
      setSelectedMotherId(activeBeneficiary.id);
    }
  }, [activeBeneficiary?.id]);

  useEffect(() => {
    if (beneficiaries.length > 0 && !beneficiaries.some((b) => b.id === selectedMotherId)) {
      setSelectedMotherId(beneficiaries[0].id);
    }
    setSmsFeedback(null);
  }, [beneficiaries, selectedMotherId]);

  const selectedMother =
    beneficiaries.find((b) => b.id === selectedMotherId) ||
    activeBeneficiary ||
    beneficiaries[0];

  const todayStr = isoDateOffset(0);

  const profile: WellnessProfile = useMemo(() => {
    const found = wellnessProfiles.find((p) => p.beneficiaryId === selectedMother?.id);
    if (found) return found;
    return {
      beneficiaryId: selectedMother?.id || 'ben-1',
      stage: selectedMother?.category === 'pregnant' ? 'pregnant' : 'postpartum',
      pregnancyWeek: selectedMother?.pregnancyWeek || 20,
      dueDate: selectedMother?.dueDate,
      foodPreference: 'vegetarian',
      allergyChips: [],
      allergiesText: selectedMother?.allergies || 'None',
      activityLevelBefore: 'low',
      riskConditions: [],
      doctorApprovedExercise: true,
      doctorsAdvice: 'Follow your doctor or Anganwadi worker advice.',
      updatedAt: todayStr,
    };
  }, [wellnessProfiles, selectedMother, todayStr]);

  const dietPlan: DietPlan = useMemo(
    () =>
      dietPlans.find((d) => d.beneficiaryId === profile.beneficiaryId) ||
      generateDietPlan(profile),
    [dietPlans, profile]
  );

  const exercisePlan: ExercisePlan = useMemo(
    () =>
      exercisePlans.find((e) => e.beneficiaryId === profile.beneficiaryId) ||
      generateExercisePlan(profile),
    [exercisePlans, profile]
  );

  const allLogsForMother = useMemo(
    () =>
      dailyLogs
        .filter((l) => l.beneficiaryId === profile.beneficiaryId)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [dailyLogs, profile.beneficiaryId]
  );

  const todayLog: DailyWellnessLog = useMemo(() => {
    const existing = allLogsForMother.find((l) => l.date === todayStr);
    if (existing) return existing;
    return {
      id: `draft-${profile.beneficiaryId}-${todayStr}`,
      beneficiaryId: profile.beneficiaryId,
      date: todayStr,
      mealsCompletedSlots: [],
      waterGlasses: 0,
      exerciseDone: false,
      exerciseMinutes: 0,
      supplementsReminderDone: false,
      symptoms: [],
      updatedAt: new Date().toISOString(),
    };
  }, [allLogsForMother, profile.beneficiaryId, todayStr]);

  const motherChildren = useMemo(
    () => childrenList.filter((c) => c.beneficiaryId === profile.beneficiaryId),
    [childrenList, profile.beneficiaryId]
  );

  const motherKicks = useMemo(
    () => kickSessions.filter((k) => k.beneficiaryId === profile.beneficiaryId),
    [kickSessions, profile.beneficiaryId]
  );

  const motherBadges = useMemo(
    () => badges.filter((b) => b.beneficiaryId === profile.beneficiaryId),
    [badges, profile.beneficiaryId]
  );

  // In-app 1-hour due alerts for today's timed notes
  const dueSoonAlerts = useMemo(() => {
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    return calendarNotes
      .filter((n) => n.beneficiaryId === profile.beneficiaryId && n.date === todayStr && !n.done && n.time)
      .filter((n) => {
        const [hh, mm] = (n.time || '00:00').split(':').map(Number);
        if (!Number.isFinite(hh) || !Number.isFinite(mm)) return false;
        const noteMins = hh * 60 + mm;
        return noteMins >= nowMinutes - 15 && noteMins <= nowMinutes + 60;
      })
      .map((n) => ({
        id: n.id,
        title: n.title,
        timeLabel: n.time || '',
      }));
  }, [calendarNotes, profile.beneficiaryId, todayStr]);

  if (!selectedMother) {
    return (
      <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 text-sm text-[#526270]">
        No mother profiles found.
      </div>
    );
  }

  const handleSendTodayReminderSms = async () => {
    const targetPhone =
      phoneSecurity.verified && phoneSecurity.phone ? phoneSecurity.phone : selectedMother.phone;
    const message = `MOTHERGUARD Wellness Reminder for ${selectedMother.name}: Enjoy your balanced meals, gentle water goal (8-10 glasses), and supplements as prescribed by your doctor. Follow your doctor's or Anganwadi worker's advice.`;
    setSendingTodaySms(true);
    setSmsFeedback(null);
    try {
      const res = await sendSms(targetPhone, message, {
        recipientName: selectedMother.name,
        category: 'wellness',
      });
      onSmsLogged();
      if (res.ok) {
        setSmsFeedback({
          ok: true,
          text: `Wellness reminder SMS Sent to ${res.to}${res.sid ? ` (SID: ${res.sid})` : ''}.`,
        });
      } else {
        setSmsFeedback({
          ok: false,
          text: `Failed to send wellness SMS to ${res.to}: ${res.error || 'Unknown error'}`,
        });
      }
    } finally {
      setSendingTodaySms(false);
    }
  };

  const handleSendEncouragementSms = async (ben: Beneficiary): Promise<SendSmsResult> => {
    const message = `MOTHERGUARD Care Check-in for ${ben.name}: Your Anganwadi worker is thinking of you! Take one small nourishing meal and gentle rest today. Call ${ben.anganwadiCentre} if you need anything.`;
    const res = await sendSms(ben.phone, message, {
      recipientName: ben.name,
      category: 'wellness',
    });
    onSmsLogged();
    return res;
  };

  const tabMeta: Array<{ id: WellnessTabId; label: string; icon: string }> = [
    { id: 'today', label: t.wellness.tabs.today, icon: 'heart' },
    { id: 'diet', label: t.wellness.tabs.diet, icon: 'apple' },
    { id: 'exercise', label: t.wellness.tabs.exercise, icon: 'activity' },
    { id: 'calendar', label: t.wellness.tabs.calendar, icon: 'calendar' },
    { id: 'progress', label: t.wellness.tabs.progress, icon: 'trending-up' },
  ];

  return (
    <div className="space-y-6">
      {/* Picturized Header */}
      <div className="bg-white border border-[#CCDCE1] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 p-6 flex flex-col justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#122337]">
              {t.wellness.title}
            </h1>
            <p className="mt-1 text-sm text-[#526270]">{t.wellness.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="wellness-mother-select" className="text-xs font-bold text-[#526270]">
              Mother Profile:
            </label>
            <select
              id="wellness-mother-select"
              value={selectedMother.id}
              onChange={(e) => setSelectedMotherId(e.target.value)}
              className="px-4 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm font-bold text-[#122337]"
            >
              {beneficiaries.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.category === 'pregnant' ? `Week ${b.pregnancyWeek}` : 'Postpartum'})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowProfileEditor((v) => !v)}
              className="px-4 py-2.5 rounded-xl bg-[#122337] hover:bg-[#1C9B91] text-white text-xs font-bold cursor-pointer transition-colors"
            >
              {showProfileEditor ? 'Hide Profile Settings' : 'Edit Wellness Profile & Health Flags'}
            </button>
          </div>
        </div>
        <div className="lg:col-span-4 min-h-[160px]">
          <img
            src={CARE_PICTURES.pregnant.src}
            alt={CARE_PICTURES.pregnant.alt}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        </div>
      </div>

      {/* Mandatory Safety Banner on Every Wellness Screen */}
      <WellnessSafetyBanner text={t.wellness.safetyBanner} />

      {showProfileEditor && (
        <WellnessProfileEditor
          profile={profile}
          motherName={selectedMother.name}
          role={role}
          onSaveProfile={onSaveWellnessProfile}
          onClose={() => setShowProfileEditor(false)}
        />
      )}

      {/* 5-Tab Navigation Bar */}
      <div
        role="tablist"
        aria-label="Mother Wellness Sections"
        className="flex flex-wrap items-center gap-2 p-1.5 bg-white border border-[#CCDCE1] rounded-2xl"
      >
        {tabMeta.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#122337] text-white'
                  : 'text-[#526270] hover:bg-[#F8F7F2] hover:text-[#122337]'
              }`}
            >
              <MgIcon
                name={tab.icon}
                className={`w-4 h-4 ${active ? '[&>svg]:stroke-white' : ''}`}
              />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'today' && (
        <WellnessTodayTab
          language={language}
          motherName={selectedMother.name}
          profile={profile}
          dietPlan={dietPlan}
          exercisePlan={exercisePlan}
          todayLog={todayLog}
          allLogsForMother={allLogsForMother}
          calendarNotes={calendarNotes}
          dueSoonAlerts={dueSoonAlerts}
          onUpdateTodayLog={(patch) =>
            onUpdateDailyLog(profile.beneficiaryId, todayStr, patch)
          }
          onGoToTab={setActiveTab}
          onSendTodaySms={handleSendTodayReminderSms}
          sendingSms={sendingTodaySms}
          smsFeedback={smsFeedback}
        />
      )}

      {activeTab === 'diet' && (
        <WellnessDietTab
          language={language}
          profile={profile}
          dietPlan={dietPlan}
          todayLog={todayLog}
          onUpdateTodayLog={(patch) =>
            onUpdateDailyLog(profile.beneficiaryId, todayStr, patch)
          }
          onSwapMeal={(dayIndex, slot, newMeal) =>
            onSwapMeal(profile.beneficiaryId, dayIndex, slot, newMeal)
          }
        />
      )}

      {activeTab === 'exercise' && (
        <WellnessExerciseTab
          profile={profile}
          exercisePlan={exercisePlan}
          todayLog={todayLog}
          role={role}
          onUpdateTodayLog={(patch) =>
            onUpdateDailyLog(profile.beneficiaryId, todayStr, patch)
          }
          onToggleDoctorApproved={(approved) =>
            onSaveWellnessProfile({ ...profile, doctorApprovedExercise: approved })
          }
        />
      )}

      {activeTab === 'calendar' && (
        <WellnessCalendarTab
          beneficiaryId={profile.beneficiaryId}
          motherName={selectedMother.name}
          dietPlan={dietPlan}
          allLogsForMother={allLogsForMother}
          checkups={checkups}
          childrenForMother={motherChildren}
          vaccinations={vaccinations}
          calendarNotes={calendarNotes}
          dueSoonAlerts={dueSoonAlerts}
          onAddCalendarNote={onAddCalendarNote}
          onToggleNoteDone={onToggleNoteDone}
          onDeleteNote={onDeleteNote}
          onSendTodaySms={handleSendTodayReminderSms}
          sendingSms={sendingTodaySms}
          smsFeedback={smsFeedback}
        />
      )}

      {activeTab === 'progress' && (
        <WellnessProgressTab
          language={language}
          motherName={selectedMother.name}
          profile={profile}
          todayLog={todayLog}
          allLogsForMother={allLogsForMother}
          kickSessions={motherKicks}
          badges={motherBadges}
          onUpdateTodayLog={(patch) =>
            onUpdateDailyLog(profile.beneficiaryId, todayStr, patch)
          }
          onAddKickSession={onAddKickSession}
        />
      )}

      {/* Worker & Admin Adherence Table */}
      <WellnessWorkerAdherenceSection
        role={role}
        beneficiaries={beneficiaries}
        profiles={wellnessProfiles}
        dailyLogs={dailyLogs}
        onSelectMother={(id) => {
          setSelectedMotherId(id);
          setActiveTab('progress');
        }}
        onSaveProfile={onSaveWellnessProfile}
        onSendEncouragementSms={handleSendEncouragementSms}
      />
    </div>
  );
};
