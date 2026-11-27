import React from 'react';
import { ChildRecord, MilestoneItem } from '../../types/motherguard';
import { MgIcon } from './MgIcon';

interface MilestonesSummaryWidgetProps {
  childrenList: ChildRecord[];
  activeChildId: string;
  onSelectChild: (childId: string) => void;
  milestones: MilestoneItem[];
  onOpenMilestonesSection: (childId: string) => void;
}

const DOMAIN_ICONS: Record<MilestoneItem['domain'], string> = {
  physical: 'activity',
  language: 'message',
  cognitive: 'cpu',
  social: 'heart',
};

export const MilestonesSummaryWidget: React.FC<MilestonesSummaryWidgetProps> = ({
  childrenList,
  activeChildId,
  onSelectChild,
  milestones,
  onOpenMilestonesSection,
}) => {
  const activeChild = childrenList.find((c) => c.id === activeChildId) || childrenList[0];

  if (!activeChild) {
    return (
      <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 text-sm text-[#526270]">
        Register a child to track upcoming developmental milestones.
      </div>
    );
  }

  const childMilestones = milestones
    .filter((m) => m.childId === activeChild.id)
    .sort((a, b) => a.ageMonths - b.ageMonths);

  const completedCount = childMilestones.filter((m) => m.completed).length;
  const upcomingThree = childMilestones.filter((m) => !m.completed).slice(0, 3);

  return (
    <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <MgIcon name="baby" badge className="w-10 h-10" />
          <div>
            <h2 className="text-lg font-extrabold text-[#122337]">Milestones Summary</h2>
            <p className="text-xs text-[#526270] tabular-nums">
              Next 3 upcoming goals for {activeChild.name} ({activeChild.ageMonths}m) ·{' '}
              {completedCount}/{childMilestones.length} achieved
            </p>
          </div>
        </div>

        <select
          aria-label="Select child for milestones summary"
          value={activeChild.id}
          onChange={(e) => onSelectChild(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] text-xs font-bold text-[#122337]"
        >
          {childrenList.map((ch) => (
            <option key={ch.id} value={ch.id}>
              {ch.name} ({ch.ageMonths}m)
            </option>
          ))}
        </select>
      </div>

      {upcomingThree.length === 0 ? (
        <div className="p-4 rounded-xl bg-[#DCF4EE]/60 border border-[#1C9B91] text-sm font-semibold text-[#122337]">
          All current developmental milestones through 24 months are completed for {activeChild.name}!
        </div>
      ) : (
        <div className="space-y-2.5">
          {upcomingThree.map((ms) => (
            <div
              key={ms.id}
              className="p-3.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1] flex items-start gap-3"
            >
              <MgIcon name={DOMAIN_ICONS[ms.domain]} className="w-5 h-5 mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#1C9B91] capitalize">
                    {ms.domain} · Target {ms.ageMonths} months
                  </span>
                </div>
                <p className="text-sm font-bold text-[#122337] mt-0.5">{ms.title}</p>
                <p className="text-xs text-[#526270] mt-0.5">{ms.guidance}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="pt-1 flex items-center justify-between gap-3">
        <span className="text-xs text-[#526270]">Source: CDC &amp; IAP Developmental Guidelines</span>
        <button
          type="button"
          onClick={() => onOpenMilestonesSection(activeChild.id)}
          className="px-4 py-2.5 rounded-xl bg-[#1C9B91] hover:bg-[#147971] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Open Milestones Tracker →
        </button>
      </div>
    </div>
  );
};
