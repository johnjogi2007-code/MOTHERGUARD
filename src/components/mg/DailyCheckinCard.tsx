import React, { useEffect, useRef, useState } from 'react';
import {
  Beneficiary,
  DailyWellnessLog,
  Language,
  MoodLevel,
  PhysicalHealthStatus,
  ScreenId,
  UserRole,
} from '../../types/motherguard';
import { getTranslations } from '../../services/i18n';
import { isoDateOffset } from '../../services/wellness';

interface DailyCheckinCardProps {
  role: UserRole;
  language: Language;
  beneficiaries: Beneficiary[];
  activeBeneficiary?: Beneficiary;
  dailyLogs: DailyWellnessLog[];
  onUpdateDailyLog: (
    beneficiaryId: string,
    date: string,
    patch: Partial<DailyWellnessLog>
  ) => void;
  onNavigate: (screen: ScreenId) => void;
}

const MOOD_OPTIONS: Array<{ key: MoodLevel; emoji: string }> = [
  { key: 'happy', emoji: '😄' },
  { key: 'calm', emoji: '😊' },
  { key: 'tired', emoji: '😴' },
  { key: 'stressed', emoji: '😟' },
];

const PHYSICAL_OPTIONS: Array<{ key: PhysicalHealthStatus; emoji: string }> = [
  { key: 'energized', emoji: '💪' },
  { key: 'okay', emoji: '🙂' },
  { key: 'discomfort', emoji: '🤕' },
  { key: 'need_care', emoji: '🩺' },
];

export const DailyCheckinCard: React.FC<DailyCheckinCardProps> = ({
  role,
  language,
  beneficiaries,
  activeBeneficiary,
  dailyLogs,
  onUpdateDailyLog,
  onNavigate,
}) => {
  const t = getTranslations(language);
  const dc = t.dashboard.dailyCheckin;
  const todayStr = isoDateOffset(0);

  const [selectedMotherId, setSelectedMotherId] = useState<string>(
    activeBeneficiary?.id || beneficiaries[0]?.id || ''
  );
  const [noteInput, setNoteInput] = useState<string>('');
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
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
    if (activeBeneficiary?.id) {
      setSelectedMotherId(activeBeneficiary.id);
    }
  }, [activeBeneficiary?.id]);

  useEffect(() => {
    if (beneficiaries.length > 0 && !beneficiaries.some((b) => b.id === selectedMotherId)) {
      setSelectedMotherId(beneficiaries[0].id);
    }
  }, [beneficiaries, selectedMotherId]);

  const targetMother =
    role === 'beneficiary'
      ? activeBeneficiary || beneficiaries[0]
      : beneficiaries.find((b) => b.id === selectedMotherId) ||
        activeBeneficiary ||
        beneficiaries[0];

  const todayLog = targetMother
    ? dailyLogs.find((l) => l.beneficiaryId === targetMother.id && l.date === todayStr)
    : undefined;

  useEffect(() => {
    setNoteInput(todayLog?.notes || '');
  }, [targetMother?.id, todayStr, todayLog?.notes]);

  if (!targetMother) {
    return null;
  }

  const flashSaved = (label: string) => {
    setSavedFeedback(label);
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setSavedFeedback(null);
    }, 2600);
  };

  const handleSelectMood = (mood: MoodLevel) => {
    onUpdateDailyLog(targetMother.id, todayStr, { mood });
    flashSaved(`${dc.savedStatus} (${dc.moods[mood]})`);
  };

  const handleSelectPhysical = (physicalHealth: PhysicalHealthStatus) => {
    onUpdateDailyLog(targetMother.id, todayStr, { physicalHealth });
    flashSaved(`${dc.savedStatus} (${dc.physical[physicalHealth]})`);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateDailyLog(targetMother.id, todayStr, { notes: noteInput.trim() });
    flashSaved(dc.savedStatus);
  };

  const parsedUpdated = todayLog?.updatedAt ? new Date(todayLog.updatedAt) : null;
  const updatedTimeLabel =
    parsedUpdated && !Number.isNaN(parsedUpdated.getTime())
      ? parsedUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : null;

  return (
    <section
      aria-label={dc.title}
      className="bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-5"
    >
      {/* Header & Mother Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#526270] tabular-nums">
            <span className="font-bold text-[#147971]">{targetMother.name}</span>
            <span aria-hidden="true">·</span>
            <span>{todayStr}</span>
            {updatedTimeLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {dc.updatedLabel} {updatedTimeLabel}
                </span>
              </>
            )}
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#122337]">{dc.title}</h2>
          <p className="text-xs sm:text-sm text-[#526270]">{dc.subtitle}</p>
        </div>

        {(role === 'worker' || role === 'admin') && beneficiaries.length > 1 && (
          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="daily-checkin-mother-select"
              className="text-xs font-bold text-[#526270] whitespace-nowrap"
            >
              {dc.motherLabel}:
            </label>
            <select
              id="daily-checkin-mother-select"
              value={targetMother.id}
              onChange={(e) => setSelectedMotherId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-xs font-bold text-[#122337] focus-visible:outline-2 focus-visible:outline-[#1C9B91]"
            >
              {beneficiaries.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Mood & Physical Health Emoji Selectors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-1 border-t border-[#E5EEF1]">
        {/* Mood Selector */}
        <div className="space-y-2.5 pt-4">
          <p className="text-xs font-extrabold text-[#122337]">{dc.moodPrompt}</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" role="group" aria-label={dc.moodPrompt}>
            {MOOD_OPTIONS.map((opt) => {
              const selected = todayLog?.mood === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleSelectMood(opt.key)}
                  className={`min-h-[52px] px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#1C9B91] ${
                    selected
                      ? 'bg-[#DCF4EE] border-[#1C9B91] text-[#122337]'
                      : 'bg-[#F8F7F2] border-[#CCDCE1] text-[#526270] hover:border-[#1C9B91] hover:text-[#122337]'
                  }`}
                >
                  <span className="text-lg leading-none" aria-hidden="true">
                    {opt.emoji}
                  </span>
                  <span>{dc.moods[opt.key]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Physical Health Status Selector */}
        <div className="space-y-2.5 pt-4">
          <p className="text-xs font-extrabold text-[#122337]">{dc.physicalPrompt}</p>
          <div
            className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
            role="group"
            aria-label={dc.physicalPrompt}
          >
            {PHYSICAL_OPTIONS.map((opt) => {
              const selected = todayLog?.physicalHealth === opt.key;
              const isAlertOption = opt.key === 'need_care';
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleSelectPhysical(opt.key)}
                  className={`min-h-[52px] px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#1C9B91] ${
                    selected
                      ? isAlertOption
                        ? 'bg-[#FFF5F3] border-[#EE7869] text-[#B91C1C]'
                        : 'bg-[#DCF4EE] border-[#1C9B91] text-[#122337]'
                      : 'bg-[#F8F7F2] border-[#CCDCE1] text-[#526270] hover:border-[#1C9B91] hover:text-[#122337]'
                  }`}
                >
                  <span className="text-lg leading-none" aria-hidden="true">
                    {opt.emoji}
                  </span>
                  <span>{dc.physical[opt.key]}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Urgent Care Support Row when Need Care is selected */}
      {todayLog?.physicalHealth === 'need_care' && (
        <div className="pt-4 border-t border-[#E5EEF1] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs font-bold text-[#B91C1C]">{dc.needCarePrompt}</p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('sos')}
              className="px-4 py-2 rounded-xl bg-[#EE7869] hover:bg-[#D65141] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              {dc.openSos}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pregnancy')}
              className="px-4 py-2 rounded-xl bg-[#F8F7F2] hover:bg-[#DCF4EE] border border-[#CCDCE1] text-[#122337] text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              {dc.openHealth}
            </button>
          </div>
        </div>
      )}

      {/* Optional Note + Saved Status */}
      <form
        onSubmit={handleSaveNote}
        className="pt-4 border-t border-[#E5EEF1] flex flex-col sm:flex-row sm:items-center gap-3"
      >
        <div className="flex-1">
          <label htmlFor="daily-checkin-note" className="sr-only">
            {dc.noteLabel}
          </label>
          <input
            id="daily-checkin-note"
            type="text"
            maxLength={180}
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder={dc.notePlaceholder}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-xs sm:text-sm text-[#122337] focus:outline-none focus:ring-2 focus:ring-[#1C9B91]"
          />
        </div>
        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          {savedFeedback ? (
            <span className="text-xs font-bold text-[#147971]" role="status" aria-live="polite">
              {savedFeedback} ✓
            </span>
          ) : !todayLog?.mood && !todayLog?.physicalHealth ? (
            <span className="text-xs text-[#526270]">{dc.notLoggedYet}</span>
          ) : null}
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-[#122337] hover:bg-[#1C9B91] text-white text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            {dc.saveNote}
          </button>
        </div>
      </form>
    </section>
  );
};
