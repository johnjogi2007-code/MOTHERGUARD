import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChildRecord, GrowthRecord, MilestoneItem } from '../../types/motherguard';
import {
  WHO_GROWTH_STANDARDS,
  computeBabyGrowthAnalytics,
  interpolateWhoStandard,
} from '../../lib/realWorldStandards';

export type ChartViewMode = 'dual_who' | 'weight_who' | 'height_who' | 'combined';

interface GrowthMilestonesChartProps {
  child: ChildRecord;
  growthRecords: GrowthRecord[];
  milestones: MilestoneItem[];
  heightClassName?: string;
  defaultViewMode?: ChartViewMode;
}

interface CombinedChartPoint {
  ageMonths: number;
  ageLabel: string;
  weightKg: number;
  heightCm: number;
  whoMedianWeightKg: number;
  whoMedianHeightCm: number;
  completedMilestones: MilestoneItem[];
}

interface WhoTimelinePoint {
  ageMonths: number;
  childWeightKg: number | null;
  childHeightCm: number | null;
  whoWeightP3: number;
  whoWeightP50: number;
  whoWeightP97: number;
  whoHeightP3: number;
  whoHeightP50: number;
  whoHeightP97: number;
  completedMilestones: MilestoneItem[];
}

export const GrowthMilestonesChart: React.FC<GrowthMilestonesChartProps> = ({
  child,
  growthRecords,
  milestones,
  heightClassName = 'h-[310px]',
  defaultViewMode = 'combined',
}) => {
  const [viewMode, setViewMode] = useState<ChartViewMode>(defaultViewMode);

  const sorted = useMemo(
    () =>
      [...growthRecords]
        .filter((g) => g.childId === child.id)
        .sort((a, b) => a.ageMonths - b.ageMonths),
    [child.id, growthRecords]
  );

  const completed = useMemo(
    () => milestones.filter((m) => m.childId === child.id && m.completed),
    [child.id, milestones]
  );

  const analytics = useMemo(
    () => computeBabyGrowthAnalytics(sorted, child.gender),
    [sorted, child.gender]
  );

  const combinedData: CombinedChartPoint[] = useMemo(() => {
    return sorted.map((rec) => {
      const who = interpolateWhoStandard(rec.ageMonths, child.gender);
      const matched = completed.filter((ms) => {
        const closestPoint = sorted.reduce((best, curr) =>
          Math.abs(curr.ageMonths - ms.ageMonths) < Math.abs(best.ageMonths - ms.ageMonths)
            ? curr
            : best
        );
        return closestPoint.id === rec.id;
      });

      return {
        ageMonths: rec.ageMonths,
        ageLabel: `${rec.ageMonths}m`,
        weightKg: rec.weightKg,
        heightCm: rec.heightCm,
        whoMedianWeightKg: who.medianWeightKg,
        whoMedianHeightCm: who.medianHeightCm,
        completedMilestones: matched,
      };
    });
  }, [sorted, completed, child.gender]);

  // Full 0–24 month WHO reference curve timeline merged with child measurements
  const whoTimelineData: WhoTimelinePoint[] = useMemo(() => {
    const ageSet = new Set<number>(WHO_GROWTH_STANDARDS.map((r) => r.ageMonths));
    for (const rec of sorted) {
      if (rec.ageMonths >= 0 && rec.ageMonths <= 24) {
        ageSet.add(rec.ageMonths);
      }
    }
    const ages = Array.from(ageSet).sort((a, b) => a - b);

    return ages.map((age) => {
      const who = interpolateWhoStandard(age, child.gender);
      const exactRec = sorted.find((r) => r.ageMonths === age);
      const matched = exactRec
        ? completed.filter((ms) => {
            const closestPoint = sorted.reduce((best, curr) =>
              Math.abs(curr.ageMonths - ms.ageMonths) < Math.abs(best.ageMonths - ms.ageMonths)
                ? curr
                : best
            );
            return closestPoint.id === exactRec.id;
          })
        : [];

      return {
        ageMonths: age,
        childWeightKg: exactRec ? exactRec.weightKg : null,
        childHeightCm: exactRec ? exactRec.heightCm : null,
        whoWeightP3: who.weightP3,
        whoWeightP50: who.weightP50,
        whoWeightP97: who.weightP97,
        whoHeightP3: who.heightP3,
        whoHeightP50: who.heightP50,
        whoHeightP97: who.heightP97,
        completedMilestones: matched,
      };
    });
  }, [sorted, completed, child.gender]);

  const combinedMarkers = combinedData.filter((pt) => pt.completedMilestones.length > 0);
  const whoWeightMarkers = whoTimelineData.filter(
    (pt) => pt.childWeightKg !== null && pt.completedMilestones.length > 0
  );
  const whoHeightMarkers = whoTimelineData.filter(
    (pt) => pt.childHeightCm !== null && pt.completedMilestones.length > 0
  );

  const genderLabel = child.gender === 'boy' ? 'Boys' : 'Girls';

  return (
    <div className="space-y-4">
      {/* Baby Growth Analytics Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1]">
          <p className="text-xs font-semibold text-[#526270]">Weight vs WHO ({genderLabel})</p>
          <p className="mt-1 text-lg font-extrabold text-[#122337] tabular-nums">
            {analytics.latestWeightKg !== null ? `${analytics.latestWeightKg.toFixed(1)} kg` : '—'}
          </p>
          <p className="text-[11px] text-[#147971] font-semibold tabular-nums">
            {analytics.weightBand} · 50th: {analytics.whoMedianWeightKg ?? '—'} kg
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1]">
          <p className="text-xs font-semibold text-[#526270]">Length / Height vs WHO</p>
          <p className="mt-1 text-lg font-extrabold text-[#122337] tabular-nums">
            {analytics.latestHeightCm !== null ? `${analytics.latestHeightCm.toFixed(1)} cm` : '—'}
          </p>
          <p className="text-[11px] text-[#526270] font-semibold tabular-nums">
            {analytics.heightBand} · 50th: {analytics.whoMedianHeightCm ?? '—'} cm
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-[#F8F7F2] border border-[#CCDCE1]">
          <p className="text-xs font-semibold text-[#526270]">Growth Velocity</p>
          <p
            className={`mt-1 text-lg font-extrabold tabular-nums ${
              analytics.weightVelocityKgPerMonth !== null && analytics.weightVelocityKgPerMonth <= 0
                ? 'text-[#B91C1C]'
                : 'text-[#147971]'
            }`}
          >
            {analytics.weightVelocityKgPerMonth !== null
              ? `${analytics.weightVelocityKgPerMonth > 0 ? '+' : ''}${analytics.weightVelocityKgPerMonth} kg/mo`
              : '—'}
          </p>
          <p className="text-[11px] text-[#526270] tabular-nums">
            {analytics.heightVelocityCmPerMonth !== null
              ? `+${analytics.heightVelocityCmPerMonth} cm/mo height`
              : 'Needs 2+ logs'}
          </p>
        </div>

        <div
          className={`p-3.5 rounded-xl border ${
            analytics.statusLabel === 'Watch Closely'
              ? 'bg-[#FFF5F3] border-[#EE7869]'
              : 'bg-[#DCF4EE]/60 border-[#1C9B91]'
          }`}
        >
          <p className="text-xs font-semibold text-[#526270]">WHO Growth Status</p>
          <p
            className={`mt-1 text-lg font-extrabold ${
              analytics.statusLabel === 'Watch Closely' ? 'text-[#B91C1C]' : 'text-[#147971]'
            }`}
          >
            {analytics.statusLabel}
          </p>
          <p className="text-[11px] text-[#122337] font-semibold tabular-nums">
            {completed.length} milestones overlaid
          </p>
        </div>
      </div>

      {/* Interactive WHO Curve Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Growth chart reference mode"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F8F7F2] border border-[#CCDCE1] rounded-xl"
        >
          {(
            [
              ['dual_who', 'Both WHO Curves (0–24m)'],
              ['weight_who', 'WHO Weight (0–24m)'],
              ['height_who', 'WHO Length/Height (0–24m)'],
              ['combined', 'Combined View'],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={viewMode === mode}
              onClick={() => setViewMode(mode)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                viewMode === mode
                  ? 'bg-[#122337] text-white'
                  : 'text-[#526270] hover:text-[#122337]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <span className="text-xs text-[#526270] tabular-nums">
          WHO 2006 Child Growth Standards ({genderLabel}, 0–24m)
        </span>
      </div>

      {viewMode === 'dual_who' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div className="p-3 rounded-2xl bg-[#F8F7F2]/60 border border-[#CCDCE1]">
              <p className="text-xs font-extrabold text-[#122337] mb-2">
                Weight-for-Age · WHO 3rd / 50th / 97th ({genderLabel}, 0–24m)
              </p>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={whoTimelineData} margin={{ top: 14, right: 14, left: -6, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5EEF1" />
                    <XAxis
                      dataKey="ageMonths"
                      type="number"
                      domain={[0, 24]}
                      ticks={[0, 6, 12, 18, 24]}
                      tickFormatter={(v) => `${v}m`}
                      stroke="#526270"
                      fontSize={11}
                    />
                    <YAxis stroke="#122337" fontSize={11} domain={[2, 16]} />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const pt = payload[0].payload as WhoTimelinePoint;
                        return (
                          <div className="bg-white border border-[#CCDCE1] rounded-xl p-3 shadow-lg text-xs space-y-1">
                            <p className="font-extrabold text-[#122337]">
                              {pt.ageMonths}m · Weight (WHO {genderLabel})
                            </p>
                            {pt.childWeightKg !== null && (
                              <p className="text-[#147971] font-extrabold tabular-nums">
                                {child.name}: {pt.childWeightKg.toFixed(1)} kg
                              </p>
                            )}
                            <p className="text-[#526270] tabular-nums">
                              97th: {pt.whoWeightP97} · 50th: {pt.whoWeightP50} · 3rd: {pt.whoWeightP3} kg
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Line type="monotone" dataKey="whoWeightP97" name="97th" stroke="#147971" strokeWidth={1.5} strokeDasharray="5 4" dot={false} />
                    <Line type="monotone" dataKey="whoWeightP50" name="50th" stroke="#E6B55C" strokeWidth={2.2} strokeDasharray="4 4" dot={false} />
                    <Line type="monotone" dataKey="whoWeightP3" name="3rd" stroke="#EE7869" strokeWidth={1.5} strokeDasharray="5 4" dot={false} />
                    <Line
                      type="monotone"
                      dataKey="childWeightKg"
                      name={`${child.name} (kg)`}
                      stroke="#122337"
                      strokeWidth={3}
                      connectNulls
                      dot={{ r: 4, fill: '#1C9B91', stroke: '#122337', strokeWidth: 1.5 }}
                    />
                    {whoWeightMarkers.map((pt) => (
                      <ReferenceDot
                        key={`dual-w-${pt.ageMonths}`}
                        x={pt.ageMonths}
                        y={pt.childWeightKg as number}
                        r={6}
                        fill="#E6B55C"
                        stroke="#122337"
                        strokeWidth={1.5}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-[#F8F7F2]/60 border border-[#CCDCE1]">
              <p className="text-xs font-extrabold text-[#122337] mb-2">
                Length / Height-for-Age · WHO 3rd / 50th / 97th ({genderLabel}, 0–24m)
              </p>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={whoTimelineData} margin={{ top: 14, right: 14, left: -4, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5EEF1" />
                    <XAxis
                      dataKey="ageMonths"
                      type="number"
                      domain={[0, 24]}
                      ticks={[0, 6, 12, 18, 24]}
                      tickFormatter={(v) => `${v}m`}
                      stroke="#526270"
                      fontSize={11}
                    />
                    <YAxis stroke="#122337" fontSize={11} domain={[44, 96]} />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const pt = payload[0].payload as WhoTimelinePoint;
                        return (
                          <div className="bg-white border border-[#CCDCE1] rounded-xl p-3 shadow-lg text-xs space-y-1">
                            <p className="font-extrabold text-[#122337]">
                              {pt.ageMonths}m · Length/Height (WHO {genderLabel})
                            </p>
                            {pt.childHeightCm !== null && (
                              <p className="text-[#147971] font-extrabold tabular-nums">
                                {child.name}: {pt.childHeightCm.toFixed(1)} cm
                              </p>
                            )}
                            <p className="text-[#526270] tabular-nums">
                              97th: {pt.whoHeightP97} · 50th: {pt.whoHeightP50} · 3rd: {pt.whoHeightP3} cm
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Line type="monotone" dataKey="whoHeightP97" name="97th" stroke="#147971" strokeWidth={1.5} strokeDasharray="5 4" dot={false} />
                    <Line type="monotone" dataKey="whoHeightP50" name="50th" stroke="#E6B55C" strokeWidth={2.2} strokeDasharray="4 4" dot={false} />
                    <Line type="monotone" dataKey="whoHeightP3" name="3rd" stroke="#EE7869" strokeWidth={1.5} strokeDasharray="5 4" dot={false} />
                    <Line
                      type="monotone"
                      dataKey="childHeightCm"
                      name={`${child.name} (cm)`}
                      stroke="#122337"
                      strokeWidth={3}
                      connectNulls
                      dot={{ r: 4, fill: '#1C9B91', stroke: '#122337', strokeWidth: 1.5 }}
                    />
                    {whoHeightMarkers.map((pt) => (
                      <ReferenceDot
                        key={`dual-h-${pt.ageMonths}`}
                        x={pt.ageMonths}
                        y={pt.childHeightCm as number}
                        r={6}
                        fill="#E6B55C"
                        stroke="#122337"
                        strokeWidth={1.5}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
          <p className="text-xs text-[#526270]">
            Gold dots (<span className="font-bold text-[#9A6700]">●</span>) mark completed developmental milestones overlaid onto WHO 0–24m 3rd, 50th, and 97th percentile curves for both weight and length/height.
          </p>
        </div>
      ) : viewMode === 'combined' && combinedData.length === 0 ? (
        <div
          className={`${heightClassName} flex items-center justify-center bg-[#F8F7F2] border border-[#CCDCE1] rounded-xl text-sm text-[#526270]`}
        >
          No growth measurements recorded yet for {child.name}.
        </div>
      ) : viewMode === 'combined' ? (
        <div className="space-y-2">
          <div className={`${heightClassName} w-full`}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={combinedData} margin={{ top: 18, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EEF1" />
                <XAxis dataKey="ageLabel" stroke="#526270" fontSize={12} />
                <YAxis
                  yAxisId="left"
                  stroke="#1C9B91"
                  fontSize={12}
                  domain={['auto', 'auto']}
                  label={{
                    value: 'Weight (kg)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#1C9B91',
                    fontSize: 11,
                  }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke="#122337"
                  fontSize={12}
                  domain={['auto', 'auto']}
                  label={{
                    value: 'Height (cm)',
                    angle: 90,
                    position: 'insideRight',
                    fill: '#122337',
                    fontSize: 11,
                  }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const pt = payload[0].payload as CombinedChartPoint;
                    return (
                      <div className="bg-white border border-[#CCDCE1] rounded-xl p-3.5 shadow-lg max-w-xs space-y-1.5 text-xs">
                        <p className="font-extrabold text-[#122337]">
                          {child.name} · Age {pt.ageMonths} Months
                        </p>
                        <p className="text-[#147971] font-bold tabular-nums">
                          Weight: {pt.weightKg.toFixed(1)} kg (WHO 50th: {pt.whoMedianWeightKg} kg)
                        </p>
                        <p className="text-[#122337] font-bold tabular-nums">
                          Height: {pt.heightCm.toFixed(1)} cm (WHO 50th: {pt.whoMedianHeightCm} cm)
                        </p>
                        {pt.completedMilestones.length > 0 && (
                          <div className="pt-1.5 border-t border-[#E5EEF1]">
                            <p className="font-extrabold text-[#9A6700]">
                              Completed Milestones ({pt.completedMilestones.length}):
                            </p>
                            <ul className="mt-1 space-y-0.5 text-[#122337]">
                              {pt.completedMilestones.map((ms) => (
                                <li key={ms.id}>★ {ms.title}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
                <Legend />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="weightKg"
                  name="Child Weight (kg)"
                  stroke="#1C9B91"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#1C9B91' }}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="whoMedianWeightKg"
                  name="WHO 50th Weight (kg)"
                  stroke="#E6B55C"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="heightCm"
                  name="Child Height (cm)"
                  stroke="#122337"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#122337' }}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="whoMedianHeightCm"
                  name="WHO 50th Height (cm)"
                  stroke="#64748B"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={false}
                />

                {combinedMarkers.map((pt) => (
                  <ReferenceDot
                    key={`ms-dot-${pt.ageLabel}`}
                    yAxisId="left"
                    x={pt.ageLabel}
                    y={pt.weightKg}
                    r={8}
                    fill="#E6B55C"
                    stroke="#122337"
                    strokeWidth={2}
                    label={{
                      value: `★${pt.completedMilestones.length}`,
                      position: 'top',
                      fill: '#122337',
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-[#526270]">
            Gold star markers (<span className="font-bold text-[#9A6700]">★</span>) show completed CDC milestones; dashed lines plot WHO 50th-percentile weight and height medians. Switch to WHO Weight or WHO Length/Height above to inspect 3rd–97th percentile corridors (0–24m).
          </p>
        </div>
      ) : viewMode === 'weight_who' ? (
        <div className="space-y-2">
          <div className={`${heightClassName} w-full`}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={whoTimelineData} margin={{ top: 18, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EEF1" />
                <XAxis
                  dataKey="ageMonths"
                  type="number"
                  domain={[0, 24]}
                  ticks={[0, 3, 6, 9, 12, 18, 24]}
                  tickFormatter={(v) => `${v}m`}
                  stroke="#526270"
                  fontSize={12}
                />
                <YAxis
                  stroke="#122337"
                  fontSize={12}
                  domain={[2, 16]}
                  label={{
                    value: 'Weight (kg)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#122337',
                    fontSize: 11,
                  }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const pt = payload[0].payload as WhoTimelinePoint;
                    return (
                      <div className="bg-white border border-[#CCDCE1] rounded-xl p-3.5 shadow-lg max-w-xs space-y-1.5 text-xs">
                        <p className="font-extrabold text-[#122337]">
                          Age {pt.ageMonths} Months · WHO {genderLabel} Weight
                        </p>
                        {pt.childWeightKg !== null && (
                          <p className="text-[#147971] font-extrabold tabular-nums">
                            {child.name}: {pt.childWeightKg.toFixed(1)} kg
                          </p>
                        )}
                        <p className="text-[#526270] tabular-nums">
                          WHO 97th: {pt.whoWeightP97} kg · 50th: {pt.whoWeightP50} kg · 3rd:{' '}
                          {pt.whoWeightP3} kg
                        </p>
                        {pt.completedMilestones.length > 0 && (
                          <div className="pt-1.5 border-t border-[#E5EEF1]">
                            <p className="font-extrabold text-[#9A6700]">
                              Milestones ({pt.completedMilestones.length}):
                            </p>
                            <ul className="mt-1 space-y-0.5 text-[#122337]">
                              {pt.completedMilestones.map((ms) => (
                                <li key={ms.id}>★ {ms.title}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="whoWeightP97"
                  name="WHO 97th Percentile (kg)"
                  stroke="#147971"
                  strokeWidth={1.75}
                  strokeDasharray="6 4"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="whoWeightP50"
                  name="WHO 50th Median (kg)"
                  stroke="#E6B55C"
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="whoWeightP3"
                  name="WHO 3rd Percentile (kg)"
                  stroke="#EE7869"
                  strokeWidth={1.75}
                  strokeDasharray="6 4"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="childWeightKg"
                  name={`${child.name} Weight (kg)`}
                  stroke="#122337"
                  strokeWidth={3.2}
                  connectNulls
                  dot={{ r: 5, fill: '#1C9B91', stroke: '#122337', strokeWidth: 1.5 }}
                />

                {whoWeightMarkers.map((pt) => (
                  <ReferenceDot
                    key={`who-w-ms-${pt.ageMonths}`}
                    x={pt.ageMonths}
                    y={pt.childWeightKg as number}
                    r={8}
                    fill="#E6B55C"
                    stroke="#122337"
                    strokeWidth={2}
                    label={{
                      value: `★${pt.completedMilestones.length}`,
                      position: 'top',
                      fill: '#122337',
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-[#526270]">
            Healthy growth tracks steadily between the dashed coral <span className="font-bold text-[#B91C1C]">WHO 3rd</span> and teal <span className="font-bold text-[#147971]">WHO 97th</span> reference curves across 0–24 months.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <div className={`${heightClassName} w-full`}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={whoTimelineData} margin={{ top: 18, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EEF1" />
                <XAxis
                  dataKey="ageMonths"
                  type="number"
                  domain={[0, 24]}
                  ticks={[0, 3, 6, 9, 12, 18, 24]}
                  tickFormatter={(v) => `${v}m`}
                  stroke="#526270"
                  fontSize={12}
                />
                <YAxis
                  stroke="#122337"
                  fontSize={12}
                  domain={[44, 96]}
                  label={{
                    value: 'Length / Height (cm)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#122337',
                    fontSize: 11,
                  }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const pt = payload[0].payload as WhoTimelinePoint;
                    return (
                      <div className="bg-white border border-[#CCDCE1] rounded-xl p-3.5 shadow-lg max-w-xs space-y-1.5 text-xs">
                        <p className="font-extrabold text-[#122337]">
                          Age {pt.ageMonths} Months · WHO {genderLabel} Length/Height
                        </p>
                        {pt.childHeightCm !== null && (
                          <p className="text-[#147971] font-extrabold tabular-nums">
                            {child.name}: {pt.childHeightCm.toFixed(1)} cm
                          </p>
                        )}
                        <p className="text-[#526270] tabular-nums">
                          WHO 97th: {pt.whoHeightP97} cm · 50th: {pt.whoHeightP50} cm · 3rd:{' '}
                          {pt.whoHeightP3} cm
                        </p>
                        {pt.completedMilestones.length > 0 && (
                          <div className="pt-1.5 border-t border-[#E5EEF1]">
                            <p className="font-extrabold text-[#9A6700]">
                              Milestones ({pt.completedMilestones.length}):
                            </p>
                            <ul className="mt-1 space-y-0.5 text-[#122337]">
                              {pt.completedMilestones.map((ms) => (
                                <li key={ms.id}>★ {ms.title}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="whoHeightP97"
                  name="WHO 97th Percentile (cm)"
                  stroke="#147971"
                  strokeWidth={1.75}
                  strokeDasharray="6 4"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="whoHeightP50"
                  name="WHO 50th Median (cm)"
                  stroke="#E6B55C"
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="whoHeightP3"
                  name="WHO 3rd Percentile (cm)"
                  stroke="#EE7869"
                  strokeWidth={1.75}
                  strokeDasharray="6 4"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="childHeightCm"
                  name={`${child.name} Length/Height (cm)`}
                  stroke="#122337"
                  strokeWidth={3.2}
                  connectNulls
                  dot={{ r: 5, fill: '#1C9B91', stroke: '#122337', strokeWidth: 1.5 }}
                />

                {whoHeightMarkers.map((pt) => (
                  <ReferenceDot
                    key={`who-h-ms-${pt.ageMonths}`}
                    x={pt.ageMonths}
                    y={pt.childHeightCm as number}
                    r={8}
                    fill="#E6B55C"
                    stroke="#122337"
                    strokeWidth={2}
                    label={{
                      value: `★${pt.completedMilestones.length}`,
                      position: 'top',
                      fill: '#122337',
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-[#526270]">
            Recumbent length-for-age standards (0–24 months) compare {child.name}&apos;s stature against global WHO 3rd, 50th, and 97th percentile curves.
          </p>
        </div>
      )}
    </div>
  );
};
