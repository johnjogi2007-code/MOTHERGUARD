import React, { useEffect, useState } from 'react';
import {
  CalendarNote,
  DailyWellnessLog,
  DietPlan,
  ExercisePlan,
  Language,
  MealOptionItem,
  MealSlotKey,
  WellnessProfile,
} from '../../../types/motherguard';
import { CARE_PICTURES } from '../../../lib/realWorldStandards';
import {
  AI_DISCLAIMER,
  AiAssistResult,
  generateWellnessMealIdeas,
  generateWellnessWeeklySummary,
} from '../../../services/ai';
import {
  FOODS_TO_LIMIT_OR_AVOID,
  MEAL_SLOT_META,
  SUPPLEMENT_REMINDER_LABEL,
  WATER_TARGET_LABEL,
  computeDailyCompletionPct,
  computeStreakDays,
  getMealSwapOptions,
  getStageSummary,
  requiresDoctorApproval,
} from '../../../services/wellness';
import { MgIcon } from '../MgIcon';
import { CompletionRing } from './WellnessShared';

interface TodayTabProps {
  language: Language;
  motherName: string;
  profile: WellnessProfile;
  dietPlan: DietPlan;
  exercisePlan: ExercisePlan;
  todayLog: DailyWellnessLog;
  allLogsForMother: DailyWellnessLog[];
  calendarNotes: CalendarNote[];
  dueSoonAlerts: Array<{ id: string; title: string; timeLabel: string }>;
  onUpdateTodayLog: (patch: Partial<DailyWellnessLog>) => void;
  onGoToTab: (tab: 'today' | 'diet' | 'exercise' | 'calendar' | 'progress') => void;
  onSendTodaySms: () => void;
  sendingSms?: boolean;
  smsFeedback: { ok: boolean; text: string } | null;
}

export const WellnessTodayTab: React.FC<TodayTabProps> = ({
  language,
  motherName,
  profile,
  dietPlan,
  exercisePlan,
  todayLog,
  allLogsForMother,
  dueSoonAlerts,
  onUpdateTodayLog,
  onGoToTab,
  onSendTodaySms,
  sendingSms = false,
  smsFeedback,
}) => {
  const stageInfo = getStageSummary(profile);
  const todayPct = computeDailyCompletionPct(todayLog);
  const streak = computeStreakDays(allLogsForMother, profile.beneficiaryId);
  const todayDayPlan = dietPlan.days[(new Date().getDay() + 6) % 7] || dietPlan.days[0];
  const exerciseLocked = requiresDoctorApproval(profile);

  const [quickNote, setQuickNote] = useState(todayLog.notes || '');
  const [aiResult, setAiResult] = useState<AiAssistResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    setQuickNote(todayLog.notes || '');
  }, [todayLog.beneficiaryId, todayLog.notes]);

  useEffect(() => {
    setAiResult(null);
  }, [todayLog.beneficiaryId]);

  const toggleMealSlot = (slot: MealSlotKey) => {
    const has = todayLog.mealsCompletedSlots.includes(slot);
    const next = has
      ? todayLog.mealsCompletedSlots.filter((s) => s !== slot)
      : [...todayLog.mealsCompletedSlots, slot];
    onUpdateTodayLog({ mealsCompletedSlots: next });
  };

  const handleRunWeeklySummary = async () => {
    setAiLoading(true);
    const last7 = allLogsForMother.slice(-7);
    const avgPct =
      last7.length > 0
        ? Math.round(last7.reduce((s, l) => s + computeDailyCompletionPct(l), 0) / last7.length)
        : todayPct;
    const avgWater =
      last7.length > 0
        ? Number((last7.reduce((s, l) => s + l.waterGlasses, 0) / last7.length).toFixed(1))
        : todayLog.waterGlasses;
    const exCount = last7.filter((l) => l.exerciseDone).length;

    const res = await generateWellnessWeeklySummary(
      {
        wellnessStage: stageInfo.stageTitle,
        pregnancyWeek: profile.pregnancyWeek,
        foodPreference: profile.foodPreference,
        allergyKeywords: [...profile.allergyChips, profile.allergiesText].filter(Boolean),
        adherencePct: avgPct,
        waterAvgGlasses: avgWater,
        exerciseSessionsCount: exCount,
      },
      language
    );
    setAiResult(res);
    setAiLoading(false);
  };

  return (
    <div className="space-y-6">
      {/* In-app 1-hour due alerts */}
      {dueSoonAlerts.length > 0 && (
        <div className="rounded-2xl bg-[#FFFBEB] border-2 border-[#E6B55C] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <MgIcon name="bell" badge className="w-10 h-10 shrink-0" />
            <div>
              <p className="text-xs font-extrabold text-[#9A6700] uppercase">
                Due Within 1 Hour Today
              </p>
              {dueSoonAlerts.map((a) => (
                <p key={a.id} className="text-sm font-bold text-[#122337]">
                  {a.timeLabel} — {a.title}
                </p>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onGoToTab('calendar')}
            className="px-4 py-2 rounded-xl bg-[#122337] text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
          >
            Open Day Planner →
          </button>
        </div>
      )}

      {/* Pregnancy Week + Fruit Size Card + Completion Ring */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#CCDCE1] rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-extrabold text-[#1C9B91] uppercase tracking-wide">
                {stageInfo.stageTitle}
              </p>
              <h2 className="mt-1 text-xl sm:text-2xl font-extrabold text-[#122337]">
                {stageInfo.fruitLabel}
              </h2>
              <p className="mt-1 text-sm text-[#526270]">{stageInfo.fruitDetail}</p>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-[#DCF4EE] text-xs font-extrabold text-[#147971]">
              {stageInfo.countdownLabel}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] space-y-1">
            <p className="text-xs font-extrabold text-[#122337]">My Doctor&apos;s Advice</p>
            <p className="text-xs sm:text-sm text-[#526270]">
              {profile.doctorsAdvice || 'Follow your doctor or Anganwadi worker advice for your stage.'}
            </p>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#CCDCE1] rounded-2xl p-6 flex items-center justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-bold text-[#526270]">Today&apos;s Gentle Progress</p>
            <p className="text-xl font-extrabold text-[#122337]">{motherName}</p>
            <p className="text-xs font-bold text-[#147971]">
              {streak > 0
                ? `${streak}-day gentle streak (70%+ days)`
                : 'Every day is a fresh start — gentle steps matter'}
            </p>
            <button
              type="button"
              disabled={sendingSms}
              onClick={onSendTodaySms}
              className="mt-2 px-4 py-2 rounded-xl bg-[#1C9B91] hover:bg-[#147971] disabled:opacity-60 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-2"
            >
              <MgIcon name="send" className="w-4 h-4 [&>svg]:stroke-white" />
              <span>{sendingSms ? 'Sending SMS...' : "Send today's reminder SMS"}</span>
            </button>
            {smsFeedback && (
              <p
                className={`text-[11px] font-bold ${
                  smsFeedback.ok ? 'text-[#147971]' : 'text-[#B91C1C]'
                }`}
              >
                {smsFeedback.text}
              </p>
            )}
          </div>
          <CompletionRing pct={todayPct} size={108} label="Today" />
        </div>
      </div>

      {/* Daily Checklist + Water Tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-extrabold text-[#122337]">Today&apos;s Wellness Checklist</h3>
            <button
              type="button"
              onClick={() => onGoToTab('diet')}
              className="text-xs font-bold text-[#1C9B91] hover:underline cursor-pointer"
            >
              Full 7-Day Diet Plan →
            </button>
          </div>

          <div className="space-y-2.5">
            {MEAL_SLOT_META.slice(0, 5).map((slotMeta) => {
              const meal = todayDayPlan.meals[slotMeta.key];
              const checked = todayLog.mealsCompletedSlots.includes(slotMeta.key);
              return (
                <label
                  key={slotMeta.key}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    checked
                      ? 'bg-[#DCF4EE]/55 border-[#1C9B91]'
                      : 'bg-[#F8F7F2] border-[#CCDCE1]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleMealSlot(slotMeta.key)}
                    className="mt-1 w-4 h-4 accent-[#1C9B91]"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-extrabold text-[#147971]">
                      {slotMeta.label} ({slotMeta.timeHint})
                    </p>
                    <p className="text-sm font-bold text-[#122337]">{meal?.title}</p>
                  </div>
                </label>
              );
            })}

            {/* Supplements reminder (as prescribed by doctor) */}
            <label
              className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                todayLog.supplementsReminderDone
                  ? 'bg-[#DCF4EE]/55 border-[#1C9B91]'
                  : 'bg-[#FFF5F3] border-[#EE7869]/60'
              }`}
            >
              <input
                type="checkbox"
                checked={todayLog.supplementsReminderDone}
                onChange={(e) =>
                  onUpdateTodayLog({ supplementsReminderDone: e.target.checked })
                }
                className="mt-1 w-4 h-4 accent-[#1C9B91]"
              />
              <div>
                <p className="text-xs font-extrabold text-[#B91C1C]">Daily Supplement Reminder</p>
                <p className="text-sm font-bold text-[#122337]">{SUPPLEMENT_REMINDER_LABEL}</p>
              </div>
            </label>

            {/* Exercise quick check */}
            <div className="p-3.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold text-[#122337]">Gentle Movement</p>
                <p className="text-xs text-[#526270]">
                  {exerciseLocked
                    ? "Hidden — needs your doctor's approval first"
                    : `Recommended ${exercisePlan.recommendedMinutes} mins · Logged ${todayLog.exerciseMinutes} mins`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onGoToTab('exercise')}
                className="px-3.5 py-2 rounded-xl bg-[#122337] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                {exerciseLocked ? 'View Status' : todayLog.exerciseDone ? 'Done ✓' : 'Start Session'}
              </button>
            </div>
          </div>
        </div>

        {/* Water + Quick Notes + AI Weekly Summary */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-[#CCDCE1] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#122337]">Gentle Water Tracker</h3>
              <span className="text-lg font-extrabold text-[#1C9B91] tabular-nums">
                {todayLog.waterGlasses} glasses
              </span>
            </div>
            <p className="text-xs text-[#526270]">{WATER_TARGET_LABEL}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdateTodayLog({ waterGlasses: Math.max(0, todayLog.waterGlasses - 1) })
                }
                className="px-4 py-2 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm font-extrabold cursor-pointer"
              >
                − 1
              </button>
              <button
                type="button"
                onClick={() => onUpdateTodayLog({ waterGlasses: todayLog.waterGlasses + 1 })}
                className="flex-1 py-2 rounded-xl bg-[#1C9B91] hover:bg-[#147971] text-white text-sm font-extrabold cursor-pointer"
              >
                + 1 Glass Water
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#CCDCE1] rounded-2xl p-5 space-y-3">
            <h3 className="text-base font-extrabold text-[#122337]">Quick Note for Today</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={quickNote}
                onChange={(e) => setQuickNote(e.target.value)}
                placeholder="How are you feeling today?"
                className="flex-1 px-3 py-2 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-xs sm:text-sm"
              />
              <button
                type="button"
                onClick={() => onUpdateTodayLog({ notes: quickNote })}
                className="px-4 py-2 rounded-xl bg-[#122337] text-white text-xs font-bold cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#CCDCE1] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MgIcon name="heart" className="w-5 h-5" />
                <h3 className="text-base font-extrabold text-[#122337]">Care Coach Summary</h3>
              </div>
              {aiResult && (
                <span className="px-2.5 py-0.5 rounded-md bg-[#122337] text-white text-[11px] font-bold">
                  {aiResult.badge}
                </span>
              )}
            </div>
            <button
              type="button"
              disabled={aiLoading}
              onClick={handleRunWeeklySummary}
              className="w-full py-2.5 rounded-xl bg-[#E6B55C] hover:bg-[#d4a145] text-[#122337] font-extrabold text-xs sm:text-sm cursor-pointer disabled:opacity-60"
            >
              {aiLoading ? 'Generating weekly summary...' : 'Generate AI Weekly Wellness Summary'}
            </button>
            {aiResult && (
              <div className="p-3.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] space-y-2">
                <p className="text-xs sm:text-sm text-[#122337] whitespace-pre-line">{aiResult.text}</p>
                <p className="text-[11px] text-[#526270] italic">{aiResult.disclaimer || AI_DISCLAIMER}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface DietTabProps {
  language: Language;
  profile: WellnessProfile;
  dietPlan: DietPlan;
  todayLog: DailyWellnessLog;
  onUpdateTodayLog: (patch: Partial<DailyWellnessLog>) => void;
  onSwapMeal: (dayIndex: number, slot: MealSlotKey, newMeal: MealOptionItem) => void;
}

export const WellnessDietTab: React.FC<DietTabProps> = ({
  language,
  profile,
  dietPlan,
  todayLog,
  onUpdateTodayLog,
  onSwapMeal,
}) => {
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>((new Date().getDay() + 6) % 7);
  const [swapSlotOpen, setSwapSlotOpen] = useState<MealSlotKey | null>(null);
  const [mealIdeas, setMealIdeas] = useState<AiAssistResult | null>(null);
  const [ideasLoading, setIdeasLoading] = useState(false);

  useEffect(() => {
    setSwapSlotOpen(null);
    setMealIdeas(null);
  }, [profile.beneficiaryId]);

  const activeDay = dietPlan.days[selectedDayIndex] || dietPlan.days[0];
  const stageInfo = getStageSummary(profile);

  const handleSuggestMeals = async () => {
    setIdeasLoading(true);
    const res = await generateWellnessMealIdeas(
      {
        wellnessStage: stageInfo.stageTitle,
        pregnancyWeek: profile.pregnancyWeek,
        foodPreference: profile.foodPreference,
        allergyKeywords: [...profile.allergyChips, profile.allergiesText].filter(Boolean),
        adherencePct: computeDailyCompletionPct(todayLog),
        waterAvgGlasses: todayLog.waterGlasses,
        exerciseSessionsCount: todayLog.exerciseDone ? 1 : 0,
      },
      language
    );
    setMealIdeas(res);
    setIdeasLoading(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Meal Visual + Hydration + AI 3 Meal Ideas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#CCDCE1] rounded-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-12">
          <div className="sm:col-span-7 p-5 flex flex-col justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold text-[#1C9B91] uppercase">
                {profile.foodPreference.replace('_', '-')} · Kerala &amp; Indian Home Plan
              </p>
              <h2 className="mt-1 text-xl font-extrabold text-[#122337]">
                7-Day Nourishing Meal Planner
              </h2>
              <p className="mt-1 text-xs text-[#526270]">
                Balanced maternal nourishment with Anganwadi ICDS ration options — zero calorie counting or weight-loss goals.
              </p>
            </div>
            <button
              type="button"
              disabled={ideasLoading}
              onClick={handleSuggestMeals}
              className="px-4 py-2.5 rounded-xl bg-[#122337] hover:bg-[#1C9B91] text-white text-xs font-bold cursor-pointer self-start transition-colors"
            >
              {ideasLoading ? 'Thinking of meals...' : 'Suggest 3 Meal Ideas (AI)'}
            </button>
          </div>
          <div className="sm:col-span-5 min-h-[150px]">
            <img
              src={CARE_PICTURES.nutrition.src}
              alt={CARE_PICTURES.nutrition.alt}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#CCDCE1] rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#122337]">Daily Hydration</h3>
              <span className="text-xl font-extrabold text-[#1C9B91] tabular-nums">
                {todayLog.waterGlasses} glasses
              </span>
            </div>
            <p className="mt-1 text-xs text-[#526270]">{WATER_TARGET_LABEL}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: 10 }, (_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onUpdateTodayLog({ waterGlasses: idx + 1 })}
                className={`w-8 h-8 rounded-lg text-xs font-extrabold cursor-pointer border ${
                  idx < todayLog.waterGlasses
                    ? 'bg-[#1C9B91] text-white border-[#1C9B91]'
                    : 'bg-[#F8F7F2] text-[#526270] border-[#CCDCE1]'
                }`}
              >
                {idx + 1}
              </button>
            ))}
          </div>
          <p className="text-[11px] font-bold text-[#147971]">{SUPPLEMENT_REMINDER_LABEL}</p>
        </div>
      </div>

      {mealIdeas && (
        <div className="bg-white border-2 border-[#E6B55C] rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#122337]">
              3 Meal Ideas Tailored to Your Preference &amp; Allergies
            </h3>
            <span className="px-2.5 py-0.5 rounded-md bg-[#122337] text-white text-[11px] font-bold">
              {mealIdeas.badge}
            </span>
          </div>
          <p className="text-sm text-[#122337] whitespace-pre-line">{mealIdeas.text}</p>
          <p className="text-[11px] text-[#526270] italic">{mealIdeas.disclaimer}</p>
        </div>
      )}

      {/* Day 1-7 Tabs */}
      <div className="flex flex-wrap gap-2">
        {dietPlan.days.map((d) => (
          <button
            key={d.dayIndex}
            type="button"
            onClick={() => {
              setSelectedDayIndex(d.dayIndex);
              setSwapSlotOpen(null);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
              selectedDayIndex === d.dayIndex
                ? 'bg-[#122337] text-white border-[#122337]'
                : 'bg-white text-[#526270] border-[#CCDCE1] hover:border-[#1C9B91]'
            }`}
          >
            {d.dayLabel}
          </button>
        ))}
      </div>

      {/* 7 Meal Slots */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {MEAL_SLOT_META.map((slotMeta) => {
          const item = activeDay.meals[slotMeta.key];
          const alternatives = getMealSwapOptions(slotMeta.key, profile, item?.id);
          const isOpen = swapSlotOpen === slotMeta.key;

          return (
            <div
              key={slotMeta.key}
              className="bg-white border border-[#CCDCE1] rounded-2xl p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-[#1C9B91]">
                    {slotMeta.label} · {slotMeta.timeHint}
                  </p>
                  <h4 className="mt-1 text-base font-extrabold text-[#122337]">{item.title}</h4>
                </div>
                {item.isIcdsRation && (
                  <span className="px-2.5 py-1 rounded-lg bg-[#FFFBEB] border border-[#E6B55C] text-[10px] font-extrabold text-[#9A6700] whitespace-nowrap shrink-0">
                    Anganwadi Ration / ICDS
                  </span>
                )}
              </div>

              <p className="text-xs text-[#526270]">
                <strong className="text-[#122337]">Why it helps:</strong> {item.whyItHelps}
              </p>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setSwapSlotOpen(isOpen ? null : slotMeta.key)}
                  className="px-3.5 py-1.5 rounded-xl bg-[#F8F7F2] hover:bg-[#DCF4EE] border border-[#CCDCE1] text-xs font-bold text-[#122337] cursor-pointer"
                >
                  {isOpen ? 'Close options' : 'Swap this meal'}
                </button>
              </div>

              {isOpen && (
                <div className="pt-2 border-t border-[#E5EEF1] space-y-2">
                  <p className="text-[11px] font-bold text-[#526270]">
                    Choose an allergy-safe alternative:
                  </p>
                  {alternatives.map((alt) => (
                    <button
                      key={alt.id}
                      type="button"
                      onClick={() => {
                        onSwapMeal(activeDay.dayIndex, slotMeta.key, alt);
                        setSwapSlotOpen(null);
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-[#F8F7F2] hover:bg-[#DCF4EE] border border-[#CCDCE1] text-xs cursor-pointer"
                    >
                      <p className="font-bold text-[#122337]">{alt.title}</p>
                      <p className="text-[#526270] mt-0.5">{alt.whyItHelps}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Foods to limit or avoid */}
      <div className="bg-white border border-[#EE7869] rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-3">
          <MgIcon name="alert-triangle" badge className="w-10 h-10 shrink-0" />
          <div>
            <h3 className="text-base font-extrabold text-[#122337]">
              Foods to Limit or Avoid (ask your doctor if unsure)
            </h3>
            <p className="text-xs text-[#526270]">
              Simple food-safety precautions for maternal &amp; baby protection.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {FOODS_TO_LIMIT_OR_AVOID.map((row) => (
            <div key={row.item} className="p-3.5 rounded-xl bg-[#FFF5F3] border border-[#EE7869]/40">
              <p className="text-xs sm:text-sm font-bold text-[#122337]">{row.item}</p>
              <p className="text-xs text-[#526270] mt-1">{row.note}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
