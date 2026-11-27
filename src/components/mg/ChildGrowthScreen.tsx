import React, { useEffect, useRef, useState } from 'react';
import {
  ChildRecord,
  GrowthPhotoRecord,
  GrowthRecord,
  Language,
  MilestoneItem,
} from '../../types/motherguard';
import { CARE_PICTURES } from '../../lib/realWorldStandards';
import { assessGrowthTrend, formatLocalDate } from '../../services/db';
import { getTranslations } from '../../services/i18n';
import { MgIcon } from './MgIcon';
import { GrowthMilestonesChart } from './GrowthMilestonesChart';
import { GrowthPhotoCaptureCard } from './GrowthPhotoCaptureCard';
import { ChildGrowthD3Chart } from './ChildGrowthD3Chart';

interface ChildGrowthScreenProps {
  language: Language;
  childrenList: ChildRecord[];
  activeChildId: string;
  onSelectChild: (childId: string) => void;
  growthRecords: GrowthRecord[];
  growthPhotos: GrowthPhotoRecord[];
  milestones: MilestoneItem[];
  onAddGrowthRecord: (rec: Omit<GrowthRecord, 'id'>) => void;
  onAddGrowthPhoto: (photo: Omit<GrowthPhotoRecord, 'id'>) => void;
  onDeleteGrowthPhoto: (id: string) => void;
  onToggleMilestone: (id: string) => void;
  onUpdateMilestoneNote: (id: string, notes: string) => void;
  scrollToMilestonesSignal: number;
}

export const ChildGrowthScreen: React.FC<ChildGrowthScreenProps> = ({
  language,
  childrenList,
  activeChildId,
  onSelectChild,
  growthRecords,
  growthPhotos,
  milestones,
  onAddGrowthRecord,
  onAddGrowthPhoto,
  onDeleteGrowthPhoto,
  onToggleMilestone,
  onUpdateMilestoneNote,
  scrollToMilestonesSignal,
}) => {
  const t = getTranslations(language);
  const activeChild = childrenList.find((c) => c.id === activeChildId) || childrenList[0];

  const [ageMonths, setAgeMonths] = useState('11');
  const [weightKg, setWeightKg] = useState('8.6');
  const [heightCm, setHeightCm] = useState('72.8');
  const [muacCm, setMuacCm] = useState('13.5');
  const [formError, setFormError] = useState<string | null>(null);
  const [domainFilter, setDomainFilter] = useState<'all' | MilestoneItem['domain']>('all');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  useEffect(() => {
    if (scrollToMilestonesSignal > 0) {
      const el = document.getElementById('milestones-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [scrollToMilestonesSignal]);

  const activeChildIdResolved = activeChild?.id;
  const activeChildAgeMonths = activeChild?.ageMonths ?? 0;
  const growthRecordsRef = useRef(growthRecords);
  growthRecordsRef.current = growthRecords;

  const childRecords = activeChildIdResolved
    ? growthRecords
        .filter((g) => g.childId === activeChildIdResolved)
        .sort((a, b) => a.ageMonths - b.ageMonths)
    : [];

  const latestRecord = childRecords[childRecords.length - 1];

  useEffect(() => {
    if (!activeChildIdResolved) return;
    const recordsForChild = growthRecordsRef.current
      .filter((g) => g.childId === activeChildIdResolved)
      .sort((a, b) => a.ageMonths - b.ageMonths);
    const latest = recordsForChild[recordsForChild.length - 1];
    setFormError(null);
    setEditingNoteId(null);
    setNoteDraft('');
    setAgeMonths(String((latest?.ageMonths ?? activeChildAgeMonths) + 1));
    setWeightKg(latest ? String(latest.weightKg) : '8.0');
    setHeightCm(latest ? String(latest.heightCm) : '70.0');
    setMuacCm(latest?.muacCm ? String(latest.muacCm) : '13.5');
  }, [activeChildIdResolved, activeChildAgeMonths]);

  if (!activeChild) {
    return (
      <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 text-sm text-[#526270]">
        No children registered yet. Register a mother or child in the Beneficiaries tab.
      </div>
    );
  }

  const childPhotos = growthPhotos
    .filter((p) => p.childId === activeChild.id)
    .sort((a, b) =>
      a.ageMonths !== b.ageMonths
        ? a.ageMonths - b.ageMonths
        : a.capturedDate.localeCompare(b.capturedDate)
    );

  const assessment = assessGrowthTrend(childRecords);

  const childMilestones = milestones
    .filter((m) => m.childId === activeChild.id)
    .filter((m) => domainFilter === 'all' || m.domain === domainFilter)
    .sort((a, b) => a.ageMonths - b.ageMonths);

  const totalChildMilestones = milestones.filter((m) => m.childId === activeChild.id);
  const completedCount = totalChildMilestones.filter((m) => m.completed).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const ageVal = Number(ageMonths);
    const wtVal = Number(weightKg);
    const htVal = Number(heightCm);
    const muacVal = Number(muacCm);

    if (!Number.isFinite(ageVal) || ageVal < 0 || ageVal > 72) {
      setFormError('Enter valid age in months (0–72).');
      return;
    }
    if (!Number.isFinite(wtVal) || wtVal < 1.5 || wtVal > 35) {
      setFormError('Enter valid weight in kg (1.5–35).');
      return;
    }
    if (!Number.isFinite(htVal) || htVal < 40 || htVal > 130) {
      setFormError('Enter valid height in cm (40–130).');
      return;
    }

    onAddGrowthRecord({
      childId: activeChild.id,
      recordedDate: formatLocalDate(),
      ageMonths: ageVal,
      weightKg: wtVal,
      heightCm: htVal,
      muacCm: Number.isFinite(muacVal) && muacVal > 0 ? muacVal : undefined,
    });
  };

  return (
    <div className="space-y-6">
      {/* Picturized Header */}
      <div className="bg-white border border-[#CCDCE1] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 p-6 flex flex-col justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#122337]">{t.growth.title}</h1>
            <p className="mt-1 text-sm text-[#526270]">{t.growth.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="growth-child-select" className="text-xs font-bold text-[#526270]">
              {t.growth.selectChild}:
            </label>
            <select
              id="growth-child-select"
              value={activeChild.id}
              onChange={(e) => onSelectChild(e.target.value)}
              className="px-4 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm font-bold text-[#122337]"
            >
              {childrenList.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.name} ({ch.ageMonths}m · {ch.gender}) — {ch.motherName}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="lg:col-span-4 min-h-[160px]">
          <img
            src={CARE_PICTURES.growth.src}
            alt={CARE_PICTURES.growth.alt}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        </div>
      </div>

      {/* Automatic Growth-Trend Highlight Banner */}
      <div
        className={`rounded-2xl p-5 border flex items-start gap-4 ${
          assessment.flagged
            ? 'bg-[#FFF5F3] border-[#EE7869]'
            : 'bg-[#DCF4EE]/60 border-[#1C9B91]'
        }`}
      >
        <MgIcon
          name={assessment.flagged ? 'alert-triangle' : 'trending-up'}
          badge
          className="w-11 h-11"
        />
        <div>
          <h2 className="text-base font-extrabold text-[#122337]">
            {assessment.flagged ? t.growth.trendAlert : t.growth.trendNormal} · {activeChild.name}
          </h2>
          <p className="mt-1 text-sm text-[#122337]">{assessment.reason}</p>
        </div>
      </div>

      {/* Baby Growth Analytics + Recharts Chart with Milestone Overlays + Add Record Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[#122337]">
              WHO Baby Growth Analytics &amp; Milestone Overlays ({activeChild.name})
            </h2>
            <span className="text-xs text-[#526270] tabular-nums">
              {childRecords.length} measurements
            </span>
          </div>

          <GrowthMilestonesChart
            child={activeChild}
            growthRecords={growthRecords}
            milestones={milestones}
            heightClassName="h-[340px]"
            defaultViewMode="dual_who"
          />
        </div>

        <div className="lg:col-span-4 bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#122337]">{t.growth.addRecord}</h2>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">
                {t.growth.ageLabel}
              </label>
              <input
                type="number"
                value={ageMonths}
                onChange={(e) => setAgeMonths(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">
                {t.growth.weightLabel}
              </label>
              <input
                type="number"
                step="0.1"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">
                {t.growth.heightLabel}
              </label>
              <input
                type="number"
                step="0.1"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#526270] mb-1">
                MUAC (cm, optional)
              </label>
              <input
                type="number"
                step="0.1"
                value={muacCm}
                onChange={(e) => setMuacCm(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-sm tabular-nums"
              />
            </div>
            {formError && <p className="text-xs font-semibold text-[#B91C1C]">{formError}</p>}
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#1C9B91] hover:bg-[#147971] text-white font-bold text-sm cursor-pointer transition-colors"
            >
              {t.common.save}
            </button>
          </form>
        </div>
      </div>

      {/* D3-Based Child Growth Trends Visualization */}
      <ChildGrowthD3Chart growthRecords={childRecords} childName={activeChild.name} />

      {/* Infant Monthly Measurement-Mat Photo Capture & Timeline */}
      <GrowthPhotoCaptureCard
        child={activeChild}
        latestRecord={latestRecord}
        photos={childPhotos}
        onAddPhoto={onAddGrowthPhoto}
        onDeletePhoto={onDeleteGrowthPhoto}
      />

      {/* Interactive Developmental Milestones Section */}
      <section
        id="milestones-section"
        className="bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-[#122337]">
              Developmental Milestones ({activeChild.name})
            </h2>
            <p className="text-xs sm:text-sm text-[#526270] tabular-nums">
              {completedCount} of {totalChildMilestones.length} CDC milestones achieved — checking any milestone adds its marker onto the growth chart above.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-[#F8F7F2] border border-[#CCDCE1] rounded-xl self-start">
            {(['all', 'physical', 'language', 'cognitive', 'social'] as const).map((dom) => (
              <button
                key={dom}
                type="button"
                onClick={() => setDomainFilter(dom)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                  domainFilter === dom
                    ? 'bg-[#122337] text-white'
                    : 'text-[#526270] hover:text-[#122337]'
                }`}
              >
                {dom}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {childMilestones.map((ms) => (
            <div
              key={ms.id}
              className={`p-4 rounded-xl border transition-colors space-y-2 ${
                ms.completed
                  ? 'bg-[#DCF4EE]/55 border-[#1C9B91]'
                  : 'bg-[#F8F7F2] border-[#CCDCE1]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <label className="flex items-start gap-3 cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={ms.completed}
                    onChange={() => onToggleMilestone(ms.id)}
                    className="mt-1 w-4 h-4 accent-[#1C9B91] cursor-pointer"
                  />
                  <div>
                    <p className="text-xs font-extrabold text-[#1C9B91] capitalize tabular-nums">
                      {ms.ageMonths} Months · {ms.domain}
                    </p>
                    <p className="text-sm font-bold text-[#122337]">{ms.title}</p>
                  </div>
                </label>
                {ms.completed && (
                  <span className="text-xs font-extrabold text-[#9A6700] whitespace-nowrap">
                    ★ Done
                  </span>
                )}
              </div>

              <p className="text-xs text-[#526270] pl-7">{ms.guidance}</p>

              <div className="pl-7">
                {editingNoteId === ms.id ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Caregiver note..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#CCDCE1] text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateMilestoneNote(ms.id, noteDraft);
                        setEditingNoteId(null);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#122337] text-white text-xs font-bold cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNoteId(ms.id);
                      setNoteDraft(ms.notes || '');
                    }}
                    className="text-xs font-semibold text-[#1C9B91] hover:underline cursor-pointer"
                  >
                    {ms.notes ? `Note: ${ms.notes}` : '+ Add observation note'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Historical Records Table */}
      <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 overflow-x-auto">
        <h3 className="text-base font-bold text-[#122337] mb-3">Recorded Measurements</h3>
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-[#CCDCE1] text-xs text-[#526270]">
              <th className="py-2 pr-4">Date</th>
              <th className="py-2 pr-4 text-right">Age</th>
              <th className="py-2 pr-4 text-right">Weight</th>
              <th className="py-2 pr-4 text-right">Height</th>
              <th className="py-2 text-right">MUAC</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5EEF1]">
            {childRecords.map((rec) => (
              <tr key={rec.id}>
                <td className="py-2.5 pr-4 tabular-nums">{rec.recordedDate}</td>
                <td className="py-2.5 pr-4 text-right tabular-nums">{rec.ageMonths} months</td>
                <td className="py-2.5 pr-4 text-right font-bold tabular-nums">
                  {rec.weightKg.toFixed(1)} kg
                </td>
                <td className="py-2.5 pr-4 text-right tabular-nums">
                  {rec.heightCm.toFixed(1)} cm
                </td>
                <td className="py-2.5 text-right tabular-nums">
                  {rec.muacCm ? `${rec.muacCm.toFixed(1)} cm` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
