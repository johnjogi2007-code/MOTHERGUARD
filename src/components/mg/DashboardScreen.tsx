import React from 'react';
import {
  Beneficiary,
  CheckupItem,
  ChildRecord,
  DailyWellnessLog,
  DietPlan,
  ExercisePlan,
  GrowthRecord,
  Language,
  MilestoneItem,
  ScreenId,
  SmsMessage,
  SosEvent,
  TrustedContact,
  UserRole,
  VaccinationItem,
  VerifiedPhoneConfig,
  WellnessProfile,
} from '../../types/motherguard';
import { CARE_PICTURES } from '../../lib/realWorldStandards';
import { assessGrowthTrend } from '../../services/db';
import { getTranslations } from '../../services/i18n';
import {
  computeDailyCompletionPct,
  computeStreakDays,
  computeWorkerAdherenceRows,
  isoDateOffset,
  requiresDoctorApproval,
} from '../../services/wellness';
import { MgIcon } from './MgIcon';
import { GrowthMilestonesChart } from './GrowthMilestonesChart';
import { MilestonesSummaryWidget } from './MilestonesSummaryWidget';
import { DailyCheckinCard } from './DailyCheckinCard';
import { CompletionRing } from './wellness/WellnessShared';

interface DashboardScreenProps {
  role: UserRole;
  language: Language;
  activeBeneficiary?: Beneficiary;
  activeChildId: string;
  onSelectChild: (childId: string) => void;
  beneficiaries: Beneficiary[];
  checkups: CheckupItem[];
  childrenList: ChildRecord[];
  growthRecords: GrowthRecord[];
  milestones: MilestoneItem[];
  vaccinations: VaccinationItem[];
  trustedContacts: TrustedContact[];
  sosEvents: SosEvent[];
  smsOutbox: SmsMessage[];
  phoneSecurity: VerifiedPhoneConfig;
  wellnessProfiles: WellnessProfile[];
  dietPlans: DietPlan[];
  exercisePlans: ExercisePlan[];
  dailyLogs: DailyWellnessLog[];
  onUpdateDailyLog: (
    beneficiaryId: string,
    date: string,
    patch: Partial<DailyWellnessLog>
  ) => void;
  onNavigate: (screen: ScreenId) => void;
  onOpenMilestonesSection: (childId: string) => void;
  onResetDemo: () => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  role,
  language,
  activeBeneficiary,
  activeChildId,
  onSelectChild,
  beneficiaries,
  checkups,
  childrenList,
  growthRecords,
  milestones,
  vaccinations,
  trustedContacts,
  sosEvents,
  smsOutbox,
  phoneSecurity,
  wellnessProfiles,
  dietPlans,
  exercisePlans,
  dailyLogs,
  onUpdateDailyLog,
  onNavigate,
  onOpenMilestonesSection,
  onResetDemo,
}) => {
  const t = getTranslations(language);

  const visibleCheckups =
    role === 'beneficiary' && activeBeneficiary
      ? checkups.filter((c) => c.beneficiaryId === activeBeneficiary.id)
      : checkups;

  const visibleChildren =
    role === 'beneficiary' && activeBeneficiary
      ? childrenList.filter((ch) => ch.beneficiaryId === activeBeneficiary.id)
      : childrenList;

  const chartChildren = visibleChildren.length > 0 ? visibleChildren : childrenList;
  const activeChild =
    chartChildren.find((c) => c.id === activeChildId) || chartChildren[0] || childrenList[0];

  const visibleChildIds = new Set(visibleChildren.map((c) => c.id));
  const visibleVaccines =
    role === 'beneficiary' && activeBeneficiary
      ? vaccinations.filter((v) => visibleChildIds.has(v.childId))
      : vaccinations;

  const missedCheckups = visibleCheckups.filter((c) => c.status === 'missed');
  const upcomingCheckups = visibleCheckups.filter((c) => c.status === 'upcoming');
  const missedVaccines = visibleVaccines.filter((v) => v.status === 'missed');
  const dueSoonVaccines = visibleVaccines.filter((v) => v.status === 'due_soon');

  const flaggedChildren = visibleChildren.filter((child) => {
    const recs = growthRecords.filter((g) => g.childId === child.id);
    return assessGrowthTrend(recs).flagged;
  });

  const totalMissed = missedCheckups.length + missedVaccines.length;
  const totalUpcoming = upcomingCheckups.length + dueSoonVaccines.length;

  // Mother Wellness Summary computations
  const featuredMother = activeBeneficiary || beneficiaries[0];
  const todayStr = isoDateOffset(0);
  const motherTodayLog = dailyLogs.find(
    (l) => l.beneficiaryId === featuredMother?.id && l.date === todayStr
  );
  const wellnessTodayPct = computeDailyCompletionPct(motherTodayLog);
  const wellnessStreak = featuredMother
    ? computeStreakDays(dailyLogs, featuredMother.id)
    : 0;
  const motherDiet = dietPlans.find((d) => d.beneficiaryId === featuredMother?.id);
  const todayDayDiet = motherDiet?.days[(new Date().getDay() + 6) % 7] || motherDiet?.days[0];
  const nextMealTitle =
    todayDayDiet?.meals.lunch?.title ||
    todayDayDiet?.meals.breakfast?.title ||
    'Balanced Kerala home thali';
  const motherExercise = exercisePlans.find((e) => e.beneficiaryId === featuredMother?.id);
  const motherProfile = wellnessProfiles.find((p) => p.beneficiaryId === featuredMother?.id);
  const exerciseLocked = motherProfile ? requiresDoctorApproval(motherProfile) : false;
  const nextExerciseTitle = exerciseLocked
    ? "Awaiting doctor's approval"
    : motherExercise?.exercises[0]?.title || 'Gentle courtyard walk (15m)';
  const workerLowAdherenceCount =
    role === 'worker' || role === 'admin'
      ? computeWorkerAdherenceRows(beneficiaries, wellnessProfiles, dailyLogs).filter(
          (r) => r.needsAttention
        ).length
      : 0;

  return (
    <div className="space-y-6">
      {/* Picturized Welcome Banner */}
      <div className="bg-white border border-[#CCDCE1] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div>
            <p className="text-sm font-bold text-[#1C9B91]">
              {role === 'beneficiary' && activeBeneficiary
                ? `${activeBeneficiary.name} · ${activeBeneficiary.ward}`
                : `${t.roles[role]} · ${beneficiaries.length} registered beneficiaries`}
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-[#122337]">
              {t.dashboard.welcome}
            </h1>
            <p className="mt-2 text-sm text-[#526270] max-w-2xl">
              Real-time maternal check-up alerts, WHO baby growth analytics, CDC developmental milestones, UIP vaccinations, and one-touch family SOS in one connected view.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('sos')}
              className="px-5 py-3 rounded-xl bg-[#EE7869] hover:bg-[#D65141] text-white font-bold text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <MgIcon name="siren" className="w-5 h-5 [&>svg]:stroke-white" />
              <span>{t.dashboard.triggerSos}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('vaccinations')}
              className="px-4 py-3 rounded-xl bg-[#DCF4EE] hover:bg-[#c5ece2] text-[#122337] font-bold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {phoneSecurity.verified ? 'Phone Verified · SMS Ready' : 'Connect Phone & Vaccine SMS'}
            </button>
            <button
              type="button"
              onClick={onResetDemo}
              className="px-4 py-3 rounded-xl bg-[#F8F7F2] hover:bg-[#DCF4EE] border border-[#CCDCE1] text-[#122337] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.resetDemo}
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 bg-[#DCF4EE]/40 min-h-[190px]">
          <img
            src={CARE_PICTURES.maternal.src}
            alt={CARE_PICTURES.maternal.alt}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('vaccinations')}
          className="text-left bg-white border border-[#CCDCE1] hover:border-[#1C9B91] rounded-2xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#526270]">{t.dashboard.upcomingCare}</span>
            <MgIcon name="calendar" badge className="w-10 h-10" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-[#122337] tabular-nums">{totalUpcoming}</p>
          <p className="mt-1 text-xs text-[#526270] tabular-nums">
            {upcomingCheckups.length} ANC · {dueSoonVaccines.length} vaccines due soon
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(missedCheckups.length > 0 ? 'pregnancy' : 'vaccinations')}
          className={`text-left rounded-2xl p-5 border transition-colors cursor-pointer ${
            totalMissed > 0
              ? 'bg-[#FFF5F3] border-[#EE7869]'
              : 'bg-white border-[#CCDCE1] hover:border-[#1C9B91]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#122337]">{t.dashboard.missedItems}</span>
            <MgIcon name="alert-triangle" badge className="w-10 h-10" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-[#B91C1C] tabular-nums">{totalMissed}</p>
          <p className="mt-1 text-xs text-[#526270] tabular-nums">
            {missedCheckups.length} check-ups · {missedVaccines.length} overdue vaccines
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('growth')}
          className={`text-left rounded-2xl p-5 border transition-colors cursor-pointer ${
            flaggedChildren.length > 0
              ? 'bg-[#FFFBEB] border-[#E6B55C]'
              : 'bg-white border-[#CCDCE1] hover:border-[#1C9B91]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#122337]">{t.dashboard.growthAlerts}</span>
            <MgIcon name="trending-up" badge className="w-10 h-10" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-[#122337] tabular-nums">
            {flaggedChildren.length}
          </p>
          <p className="mt-1 text-xs text-[#526270] tabular-nums">
            {flaggedChildren.length > 0
              ? flaggedChildren.map((c) => c.name).join(', ')
              : 'All tracked children steady'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('sos')}
          className="text-left bg-[#DCF4EE]/60 border border-[#1C9B91] rounded-2xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#122337]">{t.dashboard.sosStatus}</span>
            <MgIcon name="shield" badge className="w-10 h-10" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-[#147971]">
            {phoneSecurity.verified ? 'Protected' : t.dashboard.ready}
          </p>
          <p className="mt-1 text-xs text-[#122337] tabular-nums">
            {trustedContacts.length} {t.dashboard.contactsLinked} · {sosEvents.length} SOS · {smsOutbox.length} SMS
          </p>
        </button>
      </div>

      {/* Mother Wellness Summary Card */}
      <div className="bg-white border border-[#CCDCE1] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-9 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <CompletionRing pct={wellnessTodayPct} size={86} label="Today" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-extrabold text-[#1C9B91] uppercase tracking-wide">
                  Mother Wellness · {featuredMother?.name || 'Mother'}
                </p>
                {workerLowAdherenceCount > 0 && (
                  <span className="px-2 py-0.5 rounded bg-[#FFF5F3] border border-[#EE7869] text-[11px] font-extrabold text-[#B91C1C]">
                    {workerLowAdherenceCount} low-adherence follow-up
                  </span>
                )}
              </div>
              <h2 className="text-lg font-extrabold text-[#122337]">
                Diet, Gentle Movement &amp; Daily Planner
              </h2>
              <p className="text-xs text-[#526270]">
                <strong className="text-[#122337]">Next Meal:</strong> {nextMealTitle}
              </p>
              <p className="text-xs text-[#526270]">
                <strong className="text-[#122337]">Next Movement:</strong> {nextExerciseTitle} ·{' '}
                <strong className="text-[#147971]">
                  {wellnessStreak > 0 ? `${wellnessStreak}-day streak` : 'Fresh start today'}
                </strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('wellness')}
            className="px-5 py-3 rounded-xl bg-[#122337] hover:bg-[#1C9B91] text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            Open Mother Wellness →
          </button>
        </div>
        <div className="lg:col-span-3 min-h-[120px]">
          <img
            src={CARE_PICTURES.nutrition.src}
            alt={CARE_PICTURES.nutrition.alt}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        </div>
      </div>

      {/* Mother Daily Check-in Card (Mood & Physical Health Emoji Selectors) */}
      <DailyCheckinCard
        role={role}
        language={language}
        beneficiaries={beneficiaries}
        activeBeneficiary={activeBeneficiary}
        dailyLogs={dailyLogs}
        onUpdateDailyLog={onUpdateDailyLog}
        onNavigate={onNavigate}
      />

      {/* Growth & Milestone Overlay Chart + Milestones Summary Widget */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#122337]">
                Baby Growth &amp; Completed Milestones Chart
              </h2>
              <p className="text-xs text-[#526270]">
                Height &amp; weight logs plotted against WHO 50th percentile medians with milestone markers
              </p>
            </div>
            {activeChild && (
              <select
                aria-label="Select child for growth chart"
                value={activeChild.id}
                onChange={(e) => onSelectChild(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-xs font-bold text-[#122337]"
              >
                {chartChildren.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.name} ({ch.ageMonths}m)
                  </option>
                ))}
              </select>
            )}
          </div>

          {activeChild ? (
            <GrowthMilestonesChart
              child={activeChild}
              growthRecords={growthRecords}
              milestones={milestones}
              heightClassName="h-[270px]"
            />
          ) : (
            <p className="text-sm text-[#526270]">No child records found.</p>
          )}
        </div>

        <div className="xl:col-span-5">
          <MilestonesSummaryWidget
            childrenList={chartChildren}
            activeChildId={activeChild?.id || ''}
            onSelectChild={onSelectChild}
            milestones={milestones}
            onOpenMilestonesSection={onOpenMilestonesSection}
          />
        </div>
      </div>

      {/* Attention Needed + Picturized Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-[#CCDCE1] rounded-2xl p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-lg font-bold text-[#122337]">{t.dashboard.recentAlerts}</h2>
            <button
              type="button"
              onClick={() => onNavigate('ai')}
              className="text-sm font-semibold text-[#1C9B91] hover:underline cursor-pointer"
            >
              Open AI Follow-up →
            </button>
          </div>

          {totalMissed === 0 && flaggedChildren.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#DCF4EE]/50 text-sm text-[#122337]">
              {t.dashboard.allOnTrack}
            </div>
          ) : (
            <div className="divide-y divide-[#E5EEF1]">
              {missedCheckups.map((chk) => {
                const ben = beneficiaries.find((b) => b.id === chk.beneficiaryId);
                return (
                  <div
                    key={chk.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#B91C1C]">
                        Missed Check-up · {ben?.name || 'Beneficiary'}
                      </p>
                      <p className="text-sm text-[#122337]">{chk.title}</p>
                      <p className="text-xs text-[#526270] tabular-nums">Due: {chk.dueDate}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('pregnancy')}
                      className="px-4 py-2 rounded-xl bg-[#F8F7F2] hover:bg-[#DCF4EE] border border-[#CCDCE1] text-xs font-bold text-[#122337] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Review Visit
                    </button>
                  </div>
                );
              })}

              {missedVaccines.map((vac) => {
                const child = childrenList.find((c) => c.id === vac.childId);
                return (
                  <div
                    key={vac.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#B91C1C]">
                        Overdue Vaccine · {child?.name || 'Child'}
                      </p>
                      <p className="text-sm text-[#122337]">{vac.vaccineName}</p>
                      <p className="text-xs text-[#526270] tabular-nums">
                        Due: {vac.dueDate} · {vac.centreName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('vaccinations')}
                      className="px-4 py-2 rounded-xl bg-[#EE7869] hover:bg-[#D65141] text-xs font-bold text-white cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Send Reminder
                    </button>
                  </div>
                );
              })}

              {flaggedChildren.map((child) => {
                const assess = assessGrowthTrend(growthRecords.filter((g) => g.childId === child.id));
                return (
                  <div
                    key={child.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#9A6700]">
                        Growth Attention · {child.name} ({child.ageMonths}m)
                      </p>
                      <p className="text-sm text-[#122337]">{assess.reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('growth')}
                      className="px-4 py-2 rounded-xl bg-[#E6B55C] hover:bg-[#d4a145] text-xs font-bold text-[#122337] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Inspect Chart
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Picturized Touch-Friendly Shortcuts */}
        <div className="lg:col-span-5 bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#122337]">{t.dashboard.quickActions}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onNavigate('sos')}
              className="rounded-2xl overflow-hidden border border-[#EE7869] bg-[#FFF5F3] hover:bg-[#FFE8E4] text-left transition-colors cursor-pointer"
            >
              <img
                src={CARE_PICTURES.safety.src}
                alt={CARE_PICTURES.safety.alt}
                className="w-full h-24 object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="p-3">
                <p className="text-sm font-bold text-[#122337]">{t.dashboard.triggerSos}</p>
                <p className="text-xs text-[#526270]">3s SOS + live GPS</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('vaccinations')}
              className="rounded-2xl overflow-hidden border border-[#CCDCE1] bg-[#F8F7F2] hover:border-[#1C9B91] text-left transition-colors cursor-pointer"
            >
              <img
                src={CARE_PICTURES.vaccine.src}
                alt={CARE_PICTURES.vaccine.alt}
                className="w-full h-24 object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="p-3">
                <p className="text-sm font-bold text-[#122337]">{t.dashboard.checkVaccinations}</p>
                <p className="text-xs text-[#526270]">OTP SMS + Anganwadi</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('growth')}
              className="rounded-2xl overflow-hidden border border-[#CCDCE1] bg-[#F8F7F2] hover:border-[#1C9B91] text-left transition-colors cursor-pointer"
            >
              <img
                src={CARE_PICTURES.growth.src}
                alt={CARE_PICTURES.growth.alt}
                className="w-full h-24 object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="p-3">
                <p className="text-sm font-bold text-[#122337]">{t.nav.growth}</p>
                <p className="text-xs text-[#526270]">WHO charts &amp; milestones</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('centres')}
              className="p-4 rounded-2xl bg-[#DCF4EE]/60 border border-[#1C9B91] hover:bg-[#DCF4EE] text-left flex flex-col justify-between transition-colors cursor-pointer"
            >
              <MgIcon name="map-pin" badge className="w-10 h-10" />
              <div className="mt-3">
                <p className="text-sm font-bold text-[#122337]">{t.dashboard.findCentre}</p>
                <p className="text-xs text-[#526270]">OpenStreetMap Kochi</p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
