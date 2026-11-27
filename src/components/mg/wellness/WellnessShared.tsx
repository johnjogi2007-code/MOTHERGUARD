import React, { useEffect, useState } from 'react';
import {
  ActivityLevel,
  FoodPreference,
  UserRole,
  WellnessProfile,
  WellnessRiskCondition,
  WellnessStage,
} from '../../../types/motherguard';
import {
  ALLERGY_CHIP_OPTIONS,
  EXERCISE_RED_FLAGS,
  RISK_CONDITION_LABELS,
  WELLNESS_SAFETY_BANNER,
} from '../../../services/wellness';
import { MgIcon } from '../MgIcon';

export const CompletionRing: React.FC<{
  pct: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}> = ({ pct, size = 96, strokeWidth = 9, label = 'Today' }) => {
  const clamped = Math.max(0, Math.min(100, pct));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#DCF4EE"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={clamped >= 70 ? '#1C9B91' : '#E6B55C'}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.35s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-lg font-extrabold text-[#122337] tabular-nums leading-none">
          {clamped}%
        </span>
        <span className="text-[10px] font-bold text-[#526270] mt-0.5">{label}</span>
      </div>
    </div>
  );
};

export const WellnessSafetyBanner: React.FC<{ text?: string }> = ({ text }) => (
  <div className="rounded-2xl bg-[#DCF4EE]/70 border border-[#1C9B91] px-4 py-3 flex items-center gap-3">
    <MgIcon name="heart" badge className="w-9 h-9 shrink-0" />
    <p className="text-xs sm:text-sm font-bold text-[#122337]">
      {text || WELLNESS_SAFETY_BANNER}
    </p>
  </div>
);

export const ExerciseRedFlagBox: React.FC<{ title?: string }> = ({
  title = 'Stop and call your doctor if you feel',
}) => (
  <div className="rounded-2xl bg-[#FFF5F3] border-2 border-[#EE7869] p-5 space-y-3">
    <div className="flex items-center gap-3">
      <MgIcon name="alert-triangle" badge className="w-10 h-10 shrink-0" />
      <div>
        <h3 className="text-base font-extrabold text-[#B91C1C]">{title}</h3>
        <p className="text-xs text-[#526270]">
          Stop movement immediately, rest comfortably, and contact your doctor or trigger SOS if urgent.
        </p>
      </div>
    </div>
    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm text-[#122337] font-semibold">
      {EXERCISE_RED_FLAGS.map((flag) => (
        <li key={flag} className="flex items-center gap-2 bg-white/80 rounded-xl px-3 py-2 border border-[#EE7869]/40">
          <span className="w-2 h-2 rounded-full bg-[#EE7869] shrink-0" />
          <span>{flag}</span>
        </li>
      ))}
    </ul>
  </div>
);

interface ProfileEditorProps {
  profile: WellnessProfile;
  motherName: string;
  role: UserRole;
  onSaveProfile: (updated: WellnessProfile) => void;
  onClose: () => void;
}

export const WellnessProfileEditor: React.FC<ProfileEditorProps> = ({
  profile,
  motherName,
  role,
  onSaveProfile,
  onClose,
}) => {
  const [draft, setDraft] = useState<WellnessProfile>(profile);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  const canApproveExercise = role === 'worker' || role === 'admin';

  const toggleAllergyChip = (chip: string) => {
    const exists = draft.allergyChips.includes(chip);
    setDraft({
      ...draft,
      allergyChips: exists
        ? draft.allergyChips.filter((c) => c !== chip)
        : [...draft.allergyChips, chip],
    });
  };

  const toggleRisk = (cond: WellnessRiskCondition) => {
    const exists = draft.riskConditions.includes(cond);
    const nextRisks = exists
      ? draft.riskConditions.filter((c) => c !== cond)
      : [...draft.riskConditions, cond];
    setDraft({
      ...draft,
      riskConditions: nextRisks,
      // Safety rule: whenever a new high-risk flag is added by a mother, require fresh doctor approval
      doctorApprovedExercise:
        !exists && !canApproveExercise ? false : draft.doctorApprovedExercise,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile(draft);
    setSavedNotice(true);
    window.setTimeout(() => {
      setSavedNotice(false);
      onClose();
    }, 900);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border-2 border-[#1C9B91] rounded-2xl p-6 space-y-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#122337]">
            Wellness Profile · {motherName}
          </h2>
          <p className="text-xs text-[#526270]">
            Personalizes your 7-day Kerala meal plan, gentle exercise routine, and safety locks.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-2 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-xs font-bold text-[#122337] cursor-pointer"
        >
          Close
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-bold text-[#526270] mb-1">Stage</label>
          <select
            value={draft.stage}
            onChange={(e) => setDraft({ ...draft, stage: e.target.value as WellnessStage })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm font-semibold"
          >
            <option value="pregnant">Pregnant</option>
            <option value="postpartum">Postpartum / New Mother</option>
          </select>
        </div>

        {draft.stage === 'pregnant' ? (
          <>
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">
                Pregnancy Week (1–42)
              </label>
              <input
                type="number"
                min={1}
                max={42}
                value={draft.pregnancyWeek || 20}
                onChange={(e) =>
                  setDraft({ ...draft, pregnancyWeek: Math.max(1, Math.min(42, Number(e.target.value) || 1)) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">
                Expected Due Date
              </label>
              <input
                type="date"
                value={draft.dueDate || ''}
                onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm tabular-nums"
              />
            </div>
          </>
        ) : (
          <div>
            <label className="block text-xs font-bold text-[#526270] mb-1">Delivery Date</label>
            <input
              type="date"
              value={draft.deliveryDate || ''}
              onChange={(e) => setDraft({ ...draft, deliveryDate: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm tabular-nums"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-[#526270] mb-1">Food Preference</label>
          <select
            value={draft.foodPreference}
            onChange={(e) =>
              setDraft({ ...draft, foodPreference: e.target.value as FoodPreference })
            }
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm font-semibold"
          >
            <option value="vegetarian">Vegetarian</option>
            <option value="eggetarian">Eggetarian</option>
            <option value="non_vegetarian">Non-vegetarian</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#526270] mb-1">
            Activity Level Before Pregnancy
          </label>
          <select
            value={draft.activityLevelBefore}
            onChange={(e) =>
              setDraft({ ...draft, activityLevelBefore: e.target.value as ActivityLevel })
            }
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm font-semibold"
          >
            <option value="low">Low (Mostly light daily chores)</option>
            <option value="medium">Medium (Regular walks / active routine)</option>
            <option value="high">High (Very active prior to pregnancy)</option>
          </select>
        </div>
      </div>

      {/* Allergies / Foods to avoid */}
      <div className="space-y-2">
        <label className="block text-xs font-bold text-[#526270]">
          Allergies or Foods to Avoid (tap chips or type below)
        </label>
        <div className="flex flex-wrap gap-2">
          {ALLERGY_CHIP_OPTIONS.map((chip) => {
            const active = draft.allergyChips.includes(chip);
            return (
              <button
                key={chip}
                type="button"
                onClick={() => toggleAllergyChip(chip)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#122337] text-white border-[#122337]'
                    : 'bg-[#F8F7F2] text-[#122337] border-[#CCDCE1] hover:border-[#1C9B91]'
                }`}
              >
                {active ? `✓ ${chip}` : `+ ${chip}`}
              </button>
            );
          })}
        </div>
        <input
          type="text"
          value={draft.allergiesText}
          onChange={(e) => setDraft({ ...draft, allergiesText: e.target.value })}
          placeholder="Other food allergies or items to avoid..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm"
        />
      </div>

      {/* High-Risk / Special Conditions Checkboxes */}
      <div className="p-4 rounded-xl bg-[#FFF5F3] border border-[#EE7869]/60 space-y-3">
        <p className="text-xs font-extrabold text-[#B91C1C]">
          Special / High-Risk Health Conditions (Exercise hides until Doctor Approved)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {(Object.keys(RISK_CONDITION_LABELS) as WellnessRiskCondition[]).map((cond) => (
            <label
              key={cond}
              className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-[#CCDCE1] text-xs font-semibold text-[#122337] cursor-pointer"
            >
              <input
                type="checkbox"
                checked={draft.riskConditions.includes(cond)}
                onChange={() => toggleRisk(cond)}
                className="w-4 h-4 accent-[#EE7869]"
              />
              <span>{RISK_CONDITION_LABELS[cond]}</span>
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {canApproveExercise ? (
            <label className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#DCF4EE] border border-[#1C9B91] text-xs font-extrabold text-[#122337] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.doctorApprovedExercise}
                onChange={(e) =>
                  setDraft({ ...draft, doctorApprovedExercise: e.target.checked })
                }
                className="w-4 h-4 accent-[#1C9B91]"
              />
              <span>Worker/Admin Approval: Mark Exercise Plan &quot;Doctor Approved&quot;</span>
            </label>
          ) : (
            <p className="text-xs font-bold text-[#526270]">
              Doctor Exercise Approval Status:{' '}
              <span className={draft.doctorApprovedExercise ? 'text-[#147971]' : 'text-[#B91C1C]'}>
                {draft.doctorApprovedExercise ? 'Approved' : 'Pending Doctor / Worker Approval'}
              </span>
            </p>
          )}
        </div>
      </div>

      {/* My Doctor's Advice */}
      <div>
        <label className="block text-xs font-bold text-[#526270] mb-1">
          My Doctor&apos;s Advice (personal guidance &amp; supplement reminders)
        </label>
        <textarea
          rows={2}
          value={draft.doctorsAdvice}
          onChange={(e) => setDraft({ ...draft, doctorsAdvice: e.target.value })}
          placeholder="Record your doctor's or Anganwadi worker's instructions..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm"
        />
      </div>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          className="px-6 py-2.5 rounded-xl bg-[#1C9B91] hover:bg-[#147971] text-white font-bold text-sm cursor-pointer"
        >
          Save Wellness Profile
        </button>
        {savedNotice && (
          <span className="text-xs font-bold text-[#147971]">Profile &amp; plans updated!</span>
        )}
      </div>
    </form>
  );
};
