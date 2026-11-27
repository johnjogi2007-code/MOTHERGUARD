import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Beneficiary,
  DailyWellnessLog,
  KickSession,
  Language,
  MoodLevel,
  PhysicalHealthStatus,
  UserRole,
  WellnessBadge,
  WellnessProfile,
} from '../../../types/motherguard';
import {
  AiAssistResult,
  generateWellnessWeeklySummary,
} from '../../../services/ai';
import {
  SYMPTOM_OPTIONS,
  computeDailyCompletionPct,
  computeStreakDays,
  computeWorkerAdherenceRows,
  detectUnusualWeightSwing,
  getStageSummary,
  isoDateOffset,
} from '../../../services/wellness';
import { MgIcon } from '../MgIcon';
import { CompletionRing } from './WellnessShared';

interface ProgressTabProps {
  language: Language;
  motherName: string;
  profile: WellnessProfile;
  todayLog: DailyWellnessLog;
  allLogsForMother: DailyWellnessLog[];
  kickSessions: KickSession[];
  badges: WellnessBadge[];
  onUpdateTodayLog: (patch: Partial<DailyWellnessLog>) => void;
  onAddKickSession: (session: Omit<KickSession, 'id'>) => void;
}

export const WellnessProgressTab: React.FC<ProgressTabProps> = ({
  language,
  motherName,
  profile,
  todayLog,
  allLogsForMother,
  kickSessions,
  badges,
  onUpdateTodayLog,
  onAddKickSession,
}) => {
  const stageInfo = getStageSummary(profile);
  const todayPct = computeDailyCompletionPct(todayLog);
  const streak = computeStreakDays(allLogsForMother, profile.beneficiaryId);
  const weightNotice = detectUnusualWeightSwing(allLogsForMother);

  // Wellbeing form states
  const [weightInput, setWeightInput] = useState(
    todayLog.weightKg ? String(todayLog.weightKg) : ''
  );
  const [stepsInput, setStepsInput] = useState(
    todayLog.stepsCount ? String(todayLog.stepsCount) : '4200'
  );
  const [sleepInput, setSleepInput] = useState(
    todayLog.sleepHours ? String(todayLog.sleepHours) : '7.5'
  );
  const [postpartumFeedings, setPostpartumFeedings] = useState(
    todayLog.postpartumFeedings ? String(todayLog.postpartumFeedings) : '8'
  );
  const [postpartumNote, setPostpartumNote] = useState(
    todayLog.postpartumRecoveryNote || ''
  );
  const [wellbeingSaved, setWellbeingSaved] = useState(false);

  // Trimester 3 Kick Counter live session
  const [kickRunning, setKickRunning] = useState(false);
  const [kickCount, setKickCount] = useState(0);
  const [kickSeconds, setKickSeconds] = useState(0);
  const [kickStartTime, setKickStartTime] = useState('');

  // AI Weekly Summary
  const [aiSummary, setAiSummary] = useState<AiAssistResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const savedTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setWeightInput(todayLog.weightKg ? String(todayLog.weightKg) : '');
    setStepsInput(todayLog.stepsCount ? String(todayLog.stepsCount) : '4200');
    setSleepInput(todayLog.sleepHours ? String(todayLog.sleepHours) : '7.5');
    setPostpartumFeedings(todayLog.postpartumFeedings ? String(todayLog.postpartumFeedings) : '8');
    setPostpartumNote(todayLog.postpartumRecoveryNote || '');
  }, [
    todayLog.beneficiaryId,
    todayLog.weightKg,
    todayLog.stepsCount,
    todayLog.sleepHours,
    todayLog.postpartumFeedings,
    todayLog.postpartumRecoveryNote,
  ]);

  useEffect(() => {
    setWellbeingSaved(false);
    setAiSummary(null);
    setKickRunning(false);
    setKickCount(0);
    setKickSeconds(0);
    setKickStartTime('');
  }, [todayLog.beneficiaryId]);

  useEffect(() => {
    if (!kickRunning) return;
    const id = window.setInterval(() => setKickSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [kickRunning]);

  const weeklyBarData = useMemo(() => {
    const byDate = new Map(allLogsForMother.map((l) => [l.date, l]));
    return Array.from({ length: 7 }, (_, i) => {
      const date = isoDateOffset(i - 6);
      const log = byDate.get(date);
      return {
        day: date.slice(5),
        dietPct: log ? Math.min(100, Math.round((log.mealsCompletedSlots.length / 5) * 100)) : 0,
        waterPct: log ? Math.min(100, Math.round((log.waterGlasses / 8) * 100)) : 0,
        exercisePct: log?.exerciseDone ? 100 : 0,
      };
    });
  }, [allLogsForMother]);

  const weightChartData = useMemo(() => {
    return [...allLogsForMother]
      .filter((l) => typeof l.weightKg === 'number' && (l.weightKg as number) > 25)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((l) => ({
        date: l.date.slice(5),
        weightKg: l.weightKg,
      }));
  }, [allLogsForMother]);

  const handleSaveWellbeing = (e: React.FormEvent) => {
    e.preventDefault();
    const wVal = Number(weightInput);
    const stVal = Number(stepsInput);
    const slVal = Number(sleepInput);
    onUpdateTodayLog({
      weightKg: Number.isFinite(wVal) && wVal > 25 && wVal < 180 ? wVal : todayLog.weightKg,
      stepsCount: Number.isFinite(stVal) && stVal >= 0 ? stVal : todayLog.stepsCount,
      sleepHours: Number.isFinite(slVal) && slVal >= 0 && slVal <= 24 ? slVal : todayLog.sleepHours,
      postpartumFeedings:
        profile.stage === 'postpartum' ? Number(postpartumFeedings) || 0 : undefined,
      postpartumRecoveryNote:
        profile.stage === 'postpartum' ? postpartumNote.trim() : undefined,
    });
    setWellbeingSaved(true);
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setWellbeingSaved(false);
    }, 1800);
  };

  const toggleSymptom = (sym: string) => {
    const has = todayLog.symptoms.includes(sym);
    onUpdateTodayLog({
      symptoms: has ? todayLog.symptoms.filter((s) => s !== sym) : [...todayLog.symptoms, sym],
    });
  };

  const handleTapKick = () => {
    if (!kickRunning) {
      setKickRunning(true);
      setKickStartTime(new Date().toTimeString().slice(0, 5));
    }
    setKickCount((c) => c + 1);
  };

  const handleSaveKickSession = () => {
    if (kickCount === 0) return;
    onAddKickSession({
      beneficiaryId: profile.beneficiaryId,
      date: isoDateOffset(0),
      startTime: kickStartTime || new Date().toTimeString().slice(0, 5),
      durationMin: Math.max(1, Math.round(kickSeconds / 60)),
      kickCount,
    });
    setKickRunning(false);
    setKickCount(0);
    setKickSeconds(0);
    setKickStartTime('');
  };

  const handleWeeklyAi = async () => {
    setAiLoading(true);
    try {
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
      if (mountedRef.current) setAiSummary(res);
    } finally {
      if (mountedRef.current) setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Ring + Kind Streak + AI Weekly Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 bg-white border border-[#CCDCE1] rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-extrabold text-[#1C9B91]">Gentle Consistency</p>
            <h2 className="text-2xl font-extrabold text-[#122337] tabular-nums">
              {streak} {streak === 1 ? 'Day' : 'Days'} Streak
            </h2>
            <p className="text-xs text-[#526270]">
              Counts days at 70%+ gentle care. Missed days never punish you — every morning is a fresh start.
            </p>
          </div>
          <CompletionRing pct={todayPct} size={96} label="Today" />
        </div>

        <div className="lg:col-span-7 bg-white border border-[#CCDCE1] rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-[#122337]">
                Weekly Wellness Reflection ({motherName})
              </h3>
              <p className="text-xs text-[#526270]">
                Privacy-safe AI summary (uses anonymized habits only — no name or phone sent).
              </p>
            </div>
            <button
              type="button"
              disabled={aiLoading}
              onClick={handleWeeklyAi}
              className="px-4 py-2 rounded-xl bg-[#E6B55C] hover:bg-[#d4a145] text-[#122337] text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              {aiLoading ? 'Summarizing...' : 'AI Weekly Summary'}
            </button>
          </div>
          {aiSummary && (
            <div className="p-3.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#147971]">Gentle Care Coach</span>
                <span className="px-2 py-0.5 rounded bg-[#122337] text-white text-[10px] font-bold">
                  {aiSummary.badge}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#122337]">{aiSummary.text}</p>
              <p className="text-[11px] text-[#526270] italic">{aiSummary.disclaimer}</p>
            </div>
          )}
        </div>
      </div>

      {/* Recharts Weekly Adherence + Neutral Weight LineChart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 bg-white border border-[#CCDCE1] rounded-2xl p-5 space-y-3">
          <h3 className="text-base font-extrabold text-[#122337]">
            7-Day Habit Consistency (Diet, Water &amp; Movement)
          </h3>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyBarData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EEF1" />
                <XAxis dataKey="day" stroke="#526270" fontSize={11} />
                <YAxis stroke="#526270" fontSize={11} domain={[0, 100]} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="dietPct" name="Meals %" fill="#E6B55C" radius={[4, 4, 0, 0]} />
                <Bar dataKey="waterPct" name="Water %" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="exercisePct" name="Exercise %" fill="#1C9B91" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-[#CCDCE1] rounded-2xl p-5 space-y-3">
          <div>
            <h3 className="text-base font-extrabold text-[#122337]">
              Weight Trend Log (Neutral Check-in)
            </h3>
            <p className="text-xs text-[#526270]">
              Informational log for your maternity card — no target lines or weight-loss goals.
            </p>
          </div>
          {weightNotice.flagged && weightNotice.message && (
            <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#E6B55C] text-xs font-bold text-[#9A6700]">
              {weightNotice.message}
            </div>
          )}
          <div className="h-[230px] w-full">
            {weightChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center bg-[#F8F7F2] rounded-xl text-xs text-[#526270]">
                Log a weight check-in below to view your trend.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weightChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EEF1" />
                  <XAxis dataKey="date" stroke="#526270" fontSize={11} />
                  <YAxis stroke="#122337" fontSize={11} domain={['auto', 'auto']} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="weightKg"
                    name="Logged Weight (kg)"
                    stroke="#122337"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#1C9B91' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Daily Wellbeing Logs + 3-Emoji Mood + Symptoms + Postpartum/Kick Counter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSaveWellbeing}
          className="lg:col-span-7 bg-white border border-[#CCDCE1] rounded-2xl p-5 space-y-4"
        >
          <h3 className="text-base font-extrabold text-[#122337]">
            Daily Wellbeing, Mood &amp; Symptoms Log
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">
                Weight (kg, optional)
              </label>
              <input
                type="number"
                step="0.1"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                placeholder="e.g. 62.4"
                className="w-full px-3 py-2 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">Steps Today</label>
              <input
                type="number"
                value={stepsInput}
                onChange={(e) => setStepsInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">Sleep Hours</label>
              <input
                type="number"
                step="0.5"
                value={sleepInput}
                onChange={(e) => setSleepInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm tabular-nums"
              />
            </div>
          </div>

          {profile.stage === 'postpartum' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#DCF4EE]/45 border border-[#1C9B91]">
              <div>
                <label className="block text-xs font-bold text-[#122337] mb-1">
                  Baby Feedings Today
                </label>
                <input
                  type="number"
                  value={postpartumFeedings}
                  onChange={(e) => setPostpartumFeedings(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#CCDCE1] text-sm tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#122337] mb-1">
                  Postpartum Recovery Note
                </label>
                <input
                  type="text"
                  value={postpartumNote}
                  onChange={(e) => setPostpartumNote(e.target.value)}
                  placeholder="Energy, stitches healing comfort, rest..."
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#CCDCE1] text-sm"
                />
              </div>
            </div>
          )}

          {/* Emoji Mood Picker */}
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-[#526270]">How is your mood today?</p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['happy', '😄 Happy'],
                  ['calm', '😊 Calm'],
                  ['tired', '😴 Tired'],
                  ['stressed', '😟 Stressed'],
                ] as Array<[MoodLevel, string]>
              ).map(([mKey, mLabel]) => (
                <button
                  key={mKey}
                  type="button"
                  onClick={() => onUpdateTodayLog({ mood: mKey })}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    todayLog.mood === mKey
                      ? 'bg-[#122337] text-white border-[#122337]'
                      : 'bg-[#F8F7F2] text-[#122337] border-[#CCDCE1]'
                  }`}
                >
                  {mLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Emoji Physical Health Picker */}
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-[#526270]">How is your body feeling physically?</p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['energized', '💪 Strong'],
                  ['okay', '🙂 Comfortable'],
                  ['discomfort', '🤕 Discomfort'],
                  ['need_care', '🩺 Need Care'],
                ] as Array<[PhysicalHealthStatus, string]>
              ).map(([pKey, pLabel]) => (
                <button
                  key={pKey}
                  type="button"
                  onClick={() => onUpdateTodayLog({ physicalHealth: pKey })}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    todayLog.physicalHealth === pKey
                      ? pKey === 'need_care'
                        ? 'bg-[#FFF5F3] text-[#B91C1C] border-[#EE7869]'
                        : 'bg-[#122337] text-white border-[#122337]'
                      : 'bg-[#F8F7F2] text-[#122337] border-[#CCDCE1]'
                  }`}
                >
                  {pLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Symptoms Checkboxes */}
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-[#526270]">Symptoms to note for your doctor</p>
            <div className="flex flex-wrap gap-2">
              {SYMPTOM_OPTIONS.map((sym) => {
                const active = todayLog.symptoms.includes(sym);
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => toggleSymptom(sym)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      active
                        ? 'bg-[#FFF5F3] border-[#EE7869] text-[#B91C1C] font-bold'
                        : 'bg-[#F8F7F2] border-[#CCDCE1] text-[#526270]'
                    }`}
                  >
                    {active ? `✓ ${sym}` : sym}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#1C9B91] hover:bg-[#147971] text-white text-xs sm:text-sm font-bold cursor-pointer"
            >
              Save Today&apos;s Wellbeing
            </button>
            {wellbeingSaved && (
              <span className="text-xs font-bold text-[#147971]">Saved ✓</span>
            )}
          </div>
        </form>

        {/* Trimester 3 Baby Kick Counter + Badges Grid */}
        <div className="lg:col-span-5 space-y-5">
          {stageInfo.stageKey === 't3' && (
            <div className="bg-white border-2 border-[#E6B55C] rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-[#9A6700]">Trimester 3 Tracker</p>
                  <h3 className="text-base font-extrabold text-[#122337]">Baby Kick Counter</h3>
                </div>
                <span className="text-xs font-bold text-[#526270] tabular-nums">
                  {Math.floor(kickSeconds / 60)}m {kickSeconds % 60}s
                </span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleTapKick}
                  className="flex-1 py-3.5 rounded-xl bg-[#122337] hover:bg-[#1C9B91] text-white font-extrabold text-sm cursor-pointer transition-colors"
                >
                  Tap on Kick ({kickCount})
                </button>
                <button
                  type="button"
                  disabled={kickCount === 0}
                  onClick={handleSaveKickSession}
                  className="px-4 py-3.5 rounded-xl bg-[#E6B55C] text-[#122337] font-extrabold text-xs cursor-pointer disabled:opacity-50"
                >
                  Save Session
                </button>
              </div>
              <p className="text-[11px] text-[#526270]">
                If baby movements feel noticeably reduced, rest on your left side and contact your doctor or Anganwadi worker promptly.
              </p>

              {kickSessions.length > 0 && (
                <div className="pt-2 border-t border-[#E5EEF1] space-y-1">
                  <p className="text-xs font-bold text-[#122337]">Recent Kick Sessions</p>
                  {kickSessions.slice(0, 3).map((ks) => (
                    <p key={ks.id} className="text-xs text-[#526270] tabular-nums">
                      {ks.date} ({ks.startTime}) — <strong>{ks.kickCount} kicks</strong> in {ks.durationMin} min
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="bg-white border border-[#CCDCE1] rounded-2xl p-5 space-y-3">
            <h3 className="text-base font-extrabold text-[#122337]">Milestone Badges</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {badges.map((b) => (
                <div
                  key={b.id}
                  className={`p-3 rounded-xl border space-y-1 ${
                    b.earned
                      ? 'bg-[#DCF4EE]/70 border-[#1C9B91]'
                      : 'bg-[#F8F7F2] border-[#CCDCE1]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#122337]">{b.title}</span>
                    <span className="text-xs font-bold text-[#9A6700]">
                      {b.earned ? '★' : ''}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#526270]">{b.description}</p>
                  <p className="text-[11px] font-bold text-[#147971] tabular-nums">
                    {b.progressLabel}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface WorkerAdherenceProps {
  role: UserRole;
  beneficiaries: Beneficiary[];
  profiles: WellnessProfile[];
  dailyLogs: DailyWellnessLog[];
  onSelectMother: (beneficiaryId: string) => void;
  onSaveProfile: (updated: WellnessProfile) => void;
  onSendEncouragementSms: (
    ben: Beneficiary
  ) => Promise<{ ok: boolean; to: string; sid?: string; error?: string }>;
}

export const WellnessWorkerAdherenceSection: React.FC<WorkerAdherenceProps> = ({
  role,
  beneficiaries,
  profiles,
  dailyLogs,
  onSelectMother,
  onSaveProfile,
  onSendEncouragementSms,
}) => {
  const [editingAdviceId, setEditingAdviceId] = useState<string | null>(null);
  const [adviceDraft, setAdviceDraft] = useState('');
  const [sendingBenId, setSendingBenId] = useState<string | null>(null);
  const [sentNote, setSentNote] = useState<{ ok: boolean; text: string } | null>(null);
  const workerMountedRef = useRef(true);

  useEffect(() => {
    workerMountedRef.current = true;
    return () => {
      workerMountedRef.current = false;
    };
  }, []);

  if (role !== 'worker' && role !== 'admin') return null;

  const rows = computeWorkerAdherenceRows(beneficiaries, profiles, dailyLogs);

  const handleEncourageClick = async (ben: Beneficiary) => {
    setSentNote(null);
    setSendingBenId(ben.id);
    try {
      const res = await onSendEncouragementSms(ben);
      if (!workerMountedRef.current) return;
      if (res.ok) {
        setSentNote({
          ok: true,
          text: `Encouragement SMS Sent to ${ben.name} (${res.to})${res.sid ? ` · SID: ${res.sid}` : ''}`,
        });
      } else {
        setSentNote({
          ok: false,
          text: `Failed to send SMS to ${ben.name}: ${res.error || 'Unknown backend error'}`,
        });
      }
    } finally {
      if (workerMountedRef.current) setSendingBenId(null);
    }
  };

  return (
    <section className="bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <MgIcon name="clipboard-check" badge className="w-10 h-10 shrink-0" />
          <div>
            <h2 className="text-lg font-extrabold text-[#122337]">
              Worker &amp; Admin: Mother Wellness Adherence &amp; Doctor Approvals
            </h2>
            <p className="text-xs text-[#526270]">
              Coral highlights indicate &lt;40% 7-day adherence or 3+ inactive days for gentle follow-up.
            </p>
          </div>
        </div>
        {sentNote && (
          <span
            className={`text-xs font-bold ${
              sentNote.ok ? 'text-[#147971]' : 'text-[#B91C1C]'
            }`}
          >
            {sentNote.text}
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-sm text-left">
          <thead>
            <tr className="border-b border-[#CCDCE1] text-xs text-[#526270]">
              <th className="py-2.5 pr-3">Mother</th>
              <th className="py-2.5 pr-3">Stage</th>
              <th className="py-2.5 pr-3 text-right">7-Day %</th>
              <th className="py-2.5 pr-3">Last Active</th>
              <th className="py-2.5 pr-3">Exercise Safety</th>
              <th className="py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5EEF1]">
            {rows.map((row) => (
              <React.Fragment key={row.beneficiary.id}>
                <tr className={row.needsAttention ? 'bg-[#FFF5F3]' : ''}>
                  <td className="py-3 pr-3 font-bold text-[#122337]">
                    <button
                      type="button"
                      onClick={() => onSelectMother(row.beneficiary.id)}
                      className="hover:underline text-left cursor-pointer"
                    >
                      {row.beneficiary.name}
                    </button>
                    {row.needsAttention && (
                      <span className="ml-2 px-2 py-0.5 rounded bg-[#EE7869] text-white text-[10px] font-extrabold">
                        Follow-up
                      </span>
                    )}
                  </td>
                  <td className="py-3 pr-3 text-[#526270]">{row.stageLabel}</td>
                  <td
                    className={`py-3 pr-3 text-right font-extrabold tabular-nums ${
                      row.needsAttention ? 'text-[#B91C1C]' : 'text-[#147971]'
                    }`}
                  >
                    {row.sevenDayPct}%
                  </td>
                  <td className="py-3 pr-3 tabular-nums text-[#526270]">
                    {row.lastActiveDate || 'No logs'} ({row.inactiveDays}d ago)
                  </td>
                  <td className="py-3 pr-3">
                    {row.profile.riskConditions.length > 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          onSaveProfile({
                            ...row.profile,
                            doctorApprovedExercise: !row.profile.doctorApprovedExercise,
                          })
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          row.profile.doctorApprovedExercise
                            ? 'bg-[#DCF4EE] text-[#147971]'
                            : 'bg-[#FFF5F3] border border-[#EE7869] text-[#B91C1C]'
                        }`}
                      >
                        {row.profile.doctorApprovedExercise
                          ? 'Doctor Approved ✓'
                          : 'Needs Doctor Approval (Tap)'}
                      </button>
                    ) : (
                      <span className="text-xs text-[#147971] font-semibold">Cleared</span>
                    )}
                  </td>
                  <td className="py-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAdviceId(row.beneficiary.id);
                        setAdviceDraft(row.profile.doctorsAdvice);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#F8F7F2] border border-[#CCDCE1] text-xs font-bold text-[#122337] cursor-pointer"
                    >
                      Advice
                    </button>
                    <button
                      type="button"
                      disabled={sendingBenId === row.beneficiary.id}
                      onClick={() => handleEncourageClick(row.beneficiary)}
                      className="px-3 py-1.5 rounded-lg bg-[#1C9B91] hover:bg-[#147971] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                    >
                      {sendingBenId === row.beneficiary.id
                        ? 'Sending...'
                        : 'Send encouragement SMS'}
                    </button>
                  </td>
                </tr>
                {editingAdviceId === row.beneficiary.id && (
                  <tr className="bg-[#F8F7F2]">
                    <td colSpan={6} className="p-3">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={adviceDraft}
                          onChange={(e) => setAdviceDraft(e.target.value)}
                          className="flex-1 px-3 py-2 rounded-lg bg-white border border-[#CCDCE1] text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onSaveProfile({ ...row.profile, doctorsAdvice: adviceDraft });
                            setEditingAdviceId(null);
                          }}
                          className="px-4 py-2 rounded-lg bg-[#122337] text-white text-xs font-bold cursor-pointer"
                        >
                          Save Advice
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingAdviceId(null)}
                          className="px-3 py-2 rounded-lg bg-white border border-[#CCDCE1] text-xs font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
