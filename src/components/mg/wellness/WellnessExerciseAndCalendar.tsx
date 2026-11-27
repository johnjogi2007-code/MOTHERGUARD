import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarNote,
  CheckupItem,
  ChildRecord,
  DailyWellnessLog,
  DietPlan,
  ExercisePlan,
  UserRole,
  VaccinationItem,
  WellnessProfile,
} from '../../../types/motherguard';
import {
  RISK_CONDITION_LABELS,
  SUPPLEMENT_REMINDER_LABEL,
  computeDailyCompletionPct,
  getStageSummary,
  isoDateOffset,
  requiresDoctorApproval,
} from '../../../services/wellness';
import { MgIcon } from '../MgIcon';
import { ExerciseRedFlagBox } from './WellnessShared';

interface ExerciseTabProps {
  profile: WellnessProfile;
  exercisePlan: ExercisePlan;
  todayLog: DailyWellnessLog;
  role: UserRole;
  onUpdateTodayLog: (patch: Partial<DailyWellnessLog>) => void;
  onToggleDoctorApproved: (approved: boolean) => void;
}

export const WellnessExerciseTab: React.FC<ExerciseTabProps> = ({
  profile,
  exercisePlan,
  todayLog,
  role,
  onUpdateTodayLog,
  onToggleDoctorApproved,
}) => {
  const locked = requiresDoctorApproval(profile);
  const stageInfo = getStageSummary(profile);

  const [sessionMinutes, setSessionMinutes] = useState<number>(15);
  const [secondsLeft, setSecondsLeft] = useState<number>(15 * 60);
  const [running, setRunning] = useState<boolean>(false);

  useEffect(() => {
    setRunning(false);
    setSecondsLeft(sessionMinutes * 60);
  }, [profile.beneficiaryId, sessionMinutes]);

  useEffect(() => {
    if (!running) return;
    if (secondsLeft <= 0) {
      setRunning(false);
      return;
    }
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, secondsLeft]);

  const handleSelectDuration = (mins: number) => {
    setRunning(false);
    setSessionMinutes(mins);
    setSecondsLeft(mins * 60);
  };

  const handleCompleteSession = () => {
    setRunning(false);
    const elapsedMins = Math.max(1, Math.round((sessionMinutes * 60 - secondsLeft) / 60) || sessionMinutes);
    onUpdateTodayLog({
      exerciseDone: true,
      exerciseMinutes: todayLog.exerciseMinutes + elapsedMins,
    });
    setSecondsLeft(sessionMinutes * 60);
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6">
      {/* Permanent Red-Flag Box on every Exercise screen */}
      <ExerciseRedFlagBox />

      {locked ? (
        <div className="bg-white border-2 border-[#EE7869] rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-start gap-4">
            <MgIcon name="shield" badge className="w-12 h-12 shrink-0" />
            <div>
              <h2 className="text-xl font-extrabold text-[#B91C1C]">
                Your plan needs your doctor&apos;s approval first
              </h2>
              <p className="mt-1 text-sm text-[#122337]">
                One or more special health conditions are flagged on this profile:{' '}
                <strong>
                  {profile.riskConditions.map((c) => RISK_CONDITION_LABELS[c]).join(', ')}
                </strong>
                . For your safety, all guided exercises stay hidden until your doctor or Anganwadi worker marks your plan &quot;Doctor approved&quot;.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1]">
            <p className="text-xs font-extrabold text-[#122337]">My Doctor&apos;s Advice</p>
            <p className="text-sm text-[#526270] mt-1">{profile.doctorsAdvice}</p>
          </div>

          {(role === 'worker' || role === 'admin') && (
            <button
              type="button"
              onClick={() => onToggleDoctorApproved(true)}
              className="px-5 py-3 rounded-xl bg-[#1C9B91] hover:bg-[#147971] text-white text-sm font-extrabold cursor-pointer"
            >
              Worker / Admin: Mark Exercise Plan &quot;Doctor Approved&quot;
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Interactive 10-30m Session Builder + Live Timer */}
          <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-lg bg-[#DCF4EE] text-xs font-extrabold text-[#147971]">
                  {stageInfo.stageTitle}
                </span>
                {profile.riskConditions.length > 0 && (
                  <span className="px-3 py-1 rounded-lg bg-[#122337] text-white text-xs font-bold">
                    Doctor Approved Exercise ✓
                  </span>
                )}
              </div>
              <h2 className="text-xl font-extrabold text-[#122337]">
                Gentle Guided Session Builder (10–30 mins)
              </h2>
              <p className="text-xs sm:text-sm text-[#526270]">
                Pick a comfortable session length. Keep the <strong>Talk Test</strong> in mind — you should always be able to speak full sentences easily.
              </p>
              <div className="flex flex-wrap gap-2">
                {[10, 15, 20, 30].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => handleSelectDuration(mins)}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                      sessionMinutes === mins
                        ? 'bg-[#122337] text-white border-[#122337]'
                        : 'bg-[#F8F7F2] text-[#122337] border-[#CCDCE1]'
                    }`}
                  >
                    {mins} mins
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 p-5 rounded-2xl bg-[#F8F7F2] border border-[#CCDCE1] flex flex-col items-center text-center gap-3">
              <p className="text-xs font-bold text-[#526270]">
                Session Timer · Logged Today: {todayLog.exerciseMinutes} mins
              </p>
              <p className="text-4xl font-extrabold text-[#122337] tabular-nums">
                {mm}:{ss}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 w-full">
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="px-4 py-2.5 rounded-xl bg-[#1C9B91] hover:bg-[#147971] text-white text-xs font-extrabold cursor-pointer"
                >
                  {running ? 'Pause' : 'Start Timer'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    setSecondsLeft(sessionMinutes * 60);
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-white border border-[#CCDCE1] text-xs font-bold text-[#122337] cursor-pointer"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={handleCompleteSession}
                  className="px-4 py-2.5 rounded-xl bg-[#122337] text-white text-xs font-extrabold cursor-pointer"
                >
                  Mark Session Done
                </button>
              </div>
            </div>
          </div>

          {/* Safe Exercise Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {exercisePlan.exercises.map((ex) => (
              <div
                key={ex.id}
                className="bg-white border border-[#CCDCE1] rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-start gap-3">
                  <MgIcon name={ex.icon} badge className="w-11 h-11 shrink-0" />
                  <div>
                    <h3 className="text-base font-extrabold text-[#122337]">{ex.title}</h3>
                    <p className="text-xs font-bold text-[#1C9B91]">
                      {ex.durationMin} mins · {ex.repsLabel}
                    </p>
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-[#122337] leading-relaxed">
                  {ex.instructions}
                </p>
                <p className="text-xs font-semibold text-[#147971] bg-[#DCF4EE]/60 px-3 py-2 rounded-xl">
                  {ex.talkTestTip}
                </p>
              </div>
            ))}
          </div>

          {/* Separate Avoid List */}
          <div className="bg-white border border-[#E6B55C] rounded-2xl p-5 space-y-2.5">
            <h3 className="text-base font-extrabold text-[#9A6700]">
              Movements to Avoid in This Stage
            </h3>
            <ul className="space-y-1.5 text-xs sm:text-sm text-[#122337]">
              {exercisePlan.avoidList.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="font-extrabold text-[#9A6700]">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
};

interface CalendarTabProps {
  beneficiaryId: string;
  motherName: string;
  dietPlan: DietPlan;
  allLogsForMother: DailyWellnessLog[];
  checkups: CheckupItem[];
  childrenForMother: ChildRecord[];
  vaccinations: VaccinationItem[];
  calendarNotes: CalendarNote[];
  dueSoonAlerts: Array<{ id: string; title: string; timeLabel: string }>;
  onAddCalendarNote: (note: Omit<CalendarNote, 'id'>) => void;
  onToggleNoteDone: (id: string) => void;
  onDeleteNote: (id: string) => void;
  onSendTodaySms: () => void;
  sendingSms?: boolean;
  smsFeedback: { ok: boolean; text: string } | null;
}

export const WellnessCalendarTab: React.FC<CalendarTabProps> = ({
  beneficiaryId,
  motherName,
  dietPlan,
  allLogsForMother,
  checkups,
  childrenForMother,
  vaccinations,
  calendarNotes,
  dueSoonAlerts,
  onAddCalendarNote,
  onToggleNoteDone,
  onDeleteNote,
  onSendTodaySms,
  sendingSms = false,
  smsFeedback,
}) => {
  const todayStr = isoDateOffset(0);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const [noteTitle, setNoteTitle] = useState('');
  const [noteTime, setNoteTime] = useState('16:00');
  const [noteCategory, setNoteCategory] = useState<CalendarNote['category']>('personal');

  useEffect(() => {
    setNoteTitle('');
  }, [beneficiaryId]);

  const childIds = useMemo(() => new Set(childrenForMother.map((c) => c.id)), [childrenForMother]);
  const motherCheckups = useMemo(
    () => checkups.filter((c) => c.beneficiaryId === beneficiaryId),
    [checkups, beneficiaryId]
  );
  const motherVaccines = useMemo(
    () => vaccinations.filter((v) => childIds.has(v.childId)),
    [vaccinations, childIds]
  );

  const logsByDate = useMemo(
    () => new Map(allLogsForMother.map((l) => [l.date, l])),
    [allLogsForMother]
  );

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const monthTitle = viewMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // Mon=0

  const calendarCells: Array<string | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => {
      const dd = String(i + 1).padStart(2, '0');
      const mm = String(month + 1).padStart(2, '0');
      return `${year}-${mm}-${dd}`;
    }),
  ];

  const selectedLog = logsByDate.get(selectedDate);
  const selectedNotes = calendarNotes.filter(
    (n) => n.beneficiaryId === beneficiaryId && n.date === selectedDate
  );
  const selectedCheckups = motherCheckups.filter((c) => c.dueDate === selectedDate);
  const selectedVaccines = motherVaccines.filter((v) => v.dueDate === selectedDate);
  const selectedDayOfWeekIdx = (new Date(`${selectedDate}T12:00:00`).getDay() + 6) % 7;
  const selectedDayMeals = dietPlan.days[selectedDayOfWeekIdx] || dietPlan.days[0];

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) return;
    onAddCalendarNote({
      beneficiaryId,
      date: selectedDate,
      time: noteTime || undefined,
      category: noteCategory,
      title: noteTitle.trim(),
      done: false,
    });
    setNoteTitle('');
  };

  return (
    <div className="space-y-6">
      {dueSoonAlerts.length > 0 && (
        <div className="rounded-2xl bg-[#FFFBEB] border border-[#E6B55C] p-4 flex items-center gap-3">
          <MgIcon name="bell" badge className="w-9 h-9 shrink-0" />
          <div className="text-xs sm:text-sm">
            <strong className="text-[#9A6700]">Upcoming within 1 hour: </strong>
            {dueSoonAlerts.map((a) => `${a.timeLabel} ${a.title}`).join(' · ')}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Custom React Month Grid */}
        <div className="xl:col-span-7 bg-white border border-[#CCDCE1] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#122337]">{monthTitle}</h2>
              <p className="text-xs text-[#526270]">Tap any day to inspect meals, exercise, check-ups &amp; notes.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMonth(new Date(year, month - 1, 1))}
                className="px-3 py-1.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-xs font-bold cursor-pointer"
              >
                ← Prev
              </button>
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  setViewMonth(new Date(d.getFullYear(), d.getMonth(), 1));
                  setSelectedDate(todayStr);
                }}
                className="px-3 py-1.5 rounded-xl bg-[#DCF4EE] text-xs font-bold text-[#122337] cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setViewMonth(new Date(year, month + 1, 1))}
                className="px-3 py-1.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-xs font-bold cursor-pointer"
              >
                Next →
              </button>
            </div>
          </div>

          {/* 6-Color Dot Legend */}
          <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-[#526270] bg-[#F8F7F2] px-3 py-2 rounded-xl border border-[#CCDCE1]">
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#E6B55C]" /> Meals</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#1C9B91]" /> Exercise</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6]" /> Water</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#EE7869]" /> Supplements</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#122337]" /> Check-ups</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full border-2 border-[#147971] bg-[#DCF4EE]" /> Vaccines</span>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-bold text-[#526270]">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((dateStr, idx) => {
              if (!dateStr) return <div key={`empty-${idx}`} className="h-14 sm:h-16" />;
              const log = logsByDate.get(dateStr);
              const hasMeals = Boolean(log && log.mealsCompletedSlots.length > 0);
              const hasExercise = Boolean(log && log.exerciseDone);
              const hasWater = Boolean(log && log.waterGlasses >= 8);
              const hasSupp = Boolean(log && log.supplementsReminderDone);
              const hasCheckup = motherCheckups.some((c) => c.dueDate === dateStr);
              const hasVaccine = motherVaccines.some((v) => v.dueDate === dateStr);
              const isSelected = dateStr === selectedDate;
              const isToday = dateStr === todayStr;

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setSelectedDate(dateStr)}
                  className={`h-14 sm:h-16 rounded-xl border p-1.5 flex flex-col items-center justify-between cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#122337] text-white border-[#122337]'
                      : isToday
                      ? 'bg-[#DCF4EE]/70 text-[#122337] border-[#1C9B91]'
                      : 'bg-[#F8F7F2]/60 text-[#122337] border-[#CCDCE1] hover:border-[#1C9B91]'
                  }`}
                >
                  <span className="text-xs font-extrabold tabular-nums">
                    {Number(dateStr.slice(8, 10))}
                  </span>
                  <div className="flex flex-wrap items-center justify-center gap-1">
                    {hasMeals && <span className="w-2 h-2 rounded-full bg-[#E6B55C]" title="Meals logged" />}
                    {hasExercise && <span className="w-2 h-2 rounded-full bg-[#1C9B91]" title="Exercise done" />}
                    {hasWater && <span className="w-2 h-2 rounded-full bg-[#3B82F6]" title="Water goal" />}
                    {hasSupp && <span className="w-2 h-2 rounded-full bg-[#EE7869]" title="Supplements" />}
                    {hasCheckup && <span className="w-2 h-2 rounded-full bg-[#64748B]" title="ANC Check-up" />}
                    {hasVaccine && (
                      <span
                        className="w-2 h-2 rounded-full border border-[#147971] bg-[#DCF4EE]"
                        title="Vaccination"
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Timeline + Add Note + Send Reminder SMS */}
        <div className="xl:col-span-5 bg-white border border-[#CCDCE1] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#1C9B91]">Day Timeline · {motherName}</p>
              <h3 className="text-lg font-extrabold text-[#122337] tabular-nums">{selectedDate}</h3>
            </div>
            <button
              type="button"
              disabled={sendingSms}
              onClick={onSendTodaySms}
              className="px-3.5 py-2 rounded-xl bg-[#1C9B91] hover:bg-[#147971] disabled:opacity-60 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              <MgIcon name="send" className="w-3.5 h-3.5 [&>svg]:stroke-white" />
              <span>{sendingSms ? 'Sending SMS...' : "Send today's reminder"}</span>
            </button>
          </div>
          {smsFeedback && (
            <p
              className={`text-xs font-bold ${
                smsFeedback.ok ? 'text-[#147971]' : 'text-[#B91C1C]'
              }`}
            >
              {smsFeedback.text}
            </p>
          )}

          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] space-y-1">
              <p className="font-extrabold text-[#122337]">
                Planned Nourishment ({selectedDayMeals.dayLabel})
              </p>
              <p className="text-[#526270]">
                Breakfast: {selectedDayMeals.meals.breakfast.title} · Lunch: {selectedDayMeals.meals.lunch.title}
              </p>
              {selectedLog && (
                <p className="font-bold text-[#147971] tabular-nums">
                  Logged: {selectedLog.mealsCompletedSlots.length}/7 meals · {selectedLog.waterGlasses} water glasses · {selectedLog.exerciseMinutes}m exercise · {computeDailyCompletionPct(selectedLog)}% overall
                </p>
              )}
            </div>

            <div className="p-3 rounded-xl bg-[#FFF5F3] border border-[#EE7869]/50">
              <p className="font-extrabold text-[#B91C1C]">Supplements Reminder</p>
              <p className="text-[#122337] mt-0.5">{SUPPLEMENT_REMINDER_LABEL}</p>
            </div>

            {selectedCheckups.map((c) => (
              <div key={c.id} className="p-3 rounded-xl bg-[#EEF3F7] border border-[#122337]/30">
                <p className="font-extrabold text-[#122337]">ANC Check-up: {c.title}</p>
                <p className="text-[#526270]">{c.notes}</p>
              </div>
            ))}

            {selectedVaccines.map((v) => (
              <div key={v.id} className="p-3 rounded-xl bg-[#DCF4EE]/70 border border-[#1C9B91]">
                <p className="font-extrabold text-[#147971]">UIP Vaccination: {v.vaccineName}</p>
                <p className="text-[#122337]">{v.centreName}</p>
              </div>
            ))}

            {selectedNotes.map((n) => (
              <div
                key={n.id}
                className="p-3 rounded-xl bg-[#FFFBEB] border border-[#E6B55C] flex items-center justify-between gap-2"
              >
                <label className="flex items-center gap-2 cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={n.done}
                    onChange={() => onToggleNoteDone(n.id)}
                    className="w-4 h-4 accent-[#1C9B91]"
                  />
                  <span className={n.done ? 'line-through text-[#526270]' : 'font-bold text-[#122337]'}>
                    {n.time ? `${n.time} · ` : ''}{n.title}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => onDeleteNote(n.id)}
                  className="text-[11px] font-bold text-[#B91C1C] cursor-pointer"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddNote} className="pt-3 border-t border-[#E5EEF1] space-y-2.5">
            <p className="text-xs font-extrabold text-[#122337]">Add my own note or reminder</p>
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="e.g. Evening walk with Amma or hospital bag check"
              className="w-full px-3 py-2 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={noteTime}
                onChange={(e) => setNoteTime(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-xs tabular-nums"
              />
              <select
                value={noteCategory}
                onChange={(e) => setNoteCategory(e.target.value as CalendarNote['category'])}
                className="px-3 py-2 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-xs"
              >
                <option value="personal">Personal Note</option>
                <option value="meal">Meal Reminder</option>
                <option value="exercise">Movement</option>
                <option value="supplement">Supplement (Doctor Prescribed)</option>
                <option value="doctor">Doctor / Anganwadi</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#122337] hover:bg-[#1C9B91] text-white text-xs font-bold cursor-pointer transition-colors"
            >
              Save Reminder to {selectedDate}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
