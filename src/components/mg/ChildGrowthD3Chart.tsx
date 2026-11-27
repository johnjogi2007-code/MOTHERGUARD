import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { GrowthRecord } from '../../types/motherguard';

interface ChildGrowthD3ChartProps {
  growthRecords: GrowthRecord[];
  childName: string;
}

export const ChildGrowthD3Chart: React.FC<ChildGrowthD3ChartProps> = ({
  growthRecords,
  childName,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<{
    visible: boolean;
    x: number;
    y: number;
    record: GrowthRecord | null;
  }>({ visible: false, x: 0, y: 0, record: null });

  const sortedRecords = [...growthRecords].sort((a, b) => a.ageMonths - b.ageMonths);

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;
    container.innerHTML = ''; // clear previous svg

    if (sortedRecords.length === 0) {
      const emptyDiv = document.createElement('div');
      emptyDiv.className = 'h-64 flex items-center justify-center text-sm text-[#526270] bg-[#F8F7F2] rounded-xl border border-[#CCDCE1]';
      emptyDiv.textContent = `No growth records available for ${childName} yet.`;
      container.appendChild(emptyDiv);
      return;
    }

    const margin = { top: 30, right: 60, bottom: 50, left: 60 };
    const width = container.clientWidth || 600;
    const height = 360;
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3
      .select(container)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', '100%')
      .attr('height', '100%')
      .style('font-family', 'var(--font-sans)')
      .style('overflow', 'visible');

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // X Scale (Age in Months)
    const xMin = d3.min(sortedRecords, (d) => d.ageMonths) ?? 0;
    const xMax = Math.max(d3.max(sortedRecords, (d) => d.ageMonths) ?? 12, 12);
    const xScale = d3
      .scaleLinear()
      .domain([Math.max(0, xMin - 1), xMax + 1])
      .range([0, innerWidth]);

    // Left Y Scale (Weight kg)
    const weightMin = 1;
    const weightMax = (d3.max(sortedRecords, (d) => d.weightKg) ?? 15) * 1.15;
    const yScaleWeight = d3
      .scaleLinear()
      .domain([weightMin, weightMax])
      .range([innerHeight, 0]);

    // Right Y Scale (Height cm)
    const heightMin = 40;
    const heightMax = (d3.max(sortedRecords, (d) => d.heightCm) ?? 90) * 1.1;
    const yScaleHeight = d3
      .scaleLinear()
      .domain([heightMin, heightMax])
      .range([innerHeight, 0]);

    // Grid lines
    g.append('g')
      .attr('class', 'grid')
      .attr('stroke', '#CCDCE1')
      .attr('stroke-opacity', 0.4)
      .call(
        d3
          .axisLeft(yScaleWeight)
          .tickSize(-innerWidth)
          .tickFormat(() => '')
      )
      .selectAll('line')
      .style('stroke-dasharray', '3,3');

    // X Axis
    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(d3.axisBottom(xScale).ticks(6).tickFormat((d) => `${d}m`))
      .selectAll('text')
      .style('font-size', '11px')
      .style('fill', '#526270');

    // Left Y Axis (Weight kg)
    g.append('g')
      .call(d3.axisLeft(yScaleWeight).ticks(5).tickFormat((d) => `${d} kg`))
      .selectAll('text')
      .style('font-size', '11px')
      .style('fill', '#1C9B91');

    // Right Y Axis (Height cm)
    g.append('g')
      .attr('transform', `translate(${innerWidth},0)`)
      .call(d3.axisRight(yScaleHeight).ticks(5).tickFormat((d) => `${d} cm`))
      .selectAll('text')
      .style('font-size', '11px')
      .style('fill', '#E6B55C');

    // Axis Labels
    svg
      .append('text')
      .attr('transform', `translate(${width / 2}, ${height - 5})`)
      .style('text-anchor', 'middle')
      .style('font-size', '12px')
      .style('fill', '#526270')
      .style('font-weight', '600')
      .text('Age (Months)');

    svg
      .append('text')
      .attr('transform', 'rotate(-90)')
      .attr('y', 15)
      .attr('x', -height / 2)
      .style('text-anchor', 'middle')
      .style('font-size', '12px')
      .style('fill', '#1C9B91')
      .style('font-weight', '600')
      .text('Weight (kg)');

    svg
      .append('text')
      .attr('transform', 'rotate(90)')
      .attr('y', -width + 15)
      .attr('x', height / 2)
      .style('text-anchor', 'middle')
      .style('font-size', '12px')
      .style('fill', '#E6B55C')
      .style('font-weight', '600')
      .text('Height (cm)');

    // Line Generators
    const lineWeight = d3
      .line<GrowthRecord>()
      .x((d) => xScale(d.ageMonths))
      .y((d) => yScaleWeight(d.weightKg))
      .curve(d3.curveMonotoneX);

    const lineHeight = d3
      .line<GrowthRecord>()
      .x((d) => xScale(d.ageMonths))
      .y((d) => yScaleHeight(d.heightCm))
      .curve(d3.curveMonotoneX);

    // Render Weight Path
    g.append('path')
      .datum(sortedRecords)
      .attr('fill', 'none')
      .attr('stroke', '#1C9B91')
      .attr('stroke-width', 3)
      .attr('d', lineWeight);

    // Render Height Path
    g.append('path')
      .datum(sortedRecords)
      .attr('fill', 'none')
      .attr('stroke', '#E6B55C')
      .attr('stroke-width', 3)
      .attr('stroke-dasharray', '5,5')
      .attr('d', lineHeight);

    // Weight Dots
    g.selectAll('.dot-weight')
      .data(sortedRecords)
      .enter()
      .append('circle')
      .attr('cx', (d) => xScale(d.ageMonths))
      .attr('cy', (d) => yScaleWeight(d.weightKg))
      .attr('r', 5)
      .attr('fill', '#FFFFFF')
      .attr('stroke', '#1C9B91')
      .attr('stroke-width', 2.5);

    // Height Dots
    g.selectAll('.dot-height')
      .data(sortedRecords)
      .enter()
      .append('circle')
      .attr('cx', (d) => xScale(d.ageMonths))
      .attr('cy', (d) => yScaleHeight(d.heightCm))
      .attr('r', 5)
      .attr('fill', '#FFFFFF')
      .attr('stroke', '#E6B55C')
      .attr('stroke-width', 2.5);

    // Interactive overlay for tooltips
    const bisect = d3.bisector((d: GrowthRecord) => d.ageMonths).left;

    const focusLine = g
      .append('line')
      .attr('stroke', '#122337')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '2,2')
      .style('opacity', 0);

    const rect = g
      .append('rect')
      .attr('width', innerWidth)
      .attr('height', innerHeight)
      .attr('fill', 'none')
      .attr('pointer-events', 'all');

    rect
      .on('mousemove', (event) => {
        const [mx] = d3.pointer(event);
        const xVal = xScale.invert(mx);
        const index = bisect(sortedRecords, xVal, 1);
        const d0 = sortedRecords[index - 1];
        const d1 = sortedRecords[index];
        if (!d0) return;
        const record =
          d1 && xVal - d0.ageMonths > d1.ageMonths - xVal ? d1 : d0;

        const cx = xScale(record.ageMonths);
        focusLine
          .attr('x1', cx)
          .attr('x2', cx)
          .attr('y1', 0)
          .attr('y2', innerHeight)
          .style('opacity', 0.6);

        setTooltip({
          visible: true,
          x: margin.left + cx,
          y: margin.top + innerHeight / 2,
          record,
        });
      })
      .on('mouseleave', () => {
        focusLine.style('opacity', 0);
        setTooltip((prev) => ({ ...prev, visible: false }));
      });
  }, [sortedRecords, childName]);

  return (
    <div className="relative bg-white border border-[#CCDCE1] rounded-2xl p-5 space-y-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-[#122337]">
            Growth Trajectory ({childName})
          </h3>
          <p className="text-xs text-[#526270]">
            Dual y-axis growth tracking: Weight (kg, teal) & Height (cm, gold) over age (months).
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-bold">
          <span className="flex items-center gap-1.5 text-[#1C9B91]">
            <span className="w-3 h-3 rounded-full bg-[#1C9B91] inline-block"></span> Weight (kg)
          </span>
          <span className="flex items-center gap-1.5 text-[#D97706]">
            <span className="w-3 h-3 rounded-full bg-[#E6B55C] inline-block"></span> Height (cm)
          </span>
        </div>
      </div>

      <div ref={containerRef} className="w-full relative select-none">
        {/* D3 SVG injected here */}
      </div>

      {tooltip.visible && tooltip.record && (
        <div
          className="absolute z-20 bg-[#122337] text-white text-xs rounded-xl p-3 shadow-xl pointer-events-none transform -translate-x-1/2 -translate-y-full mb-3 space-y-1 border border-[#2f5278]"
          style={{ left: `${tooltip.x}px`, top: `${tooltip.y}px` }}
        >
          <p className="font-bold text-[#E6B55C] border-b border-[#2f5278] pb-1">
            Age: {tooltip.record.ageMonths} Months ({tooltip.record.recordedDate})
          </p>
          <div className="flex justify-between gap-4 pt-1">
            <span className="text-[#DCF4EE]">Weight:</span>
            <span className="font-mono tabular-nums font-bold">{tooltip.record.weightKg} kg</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-[#FDF2D9]">Height:</span>
            <span className="font-mono tabular-nums font-bold">{tooltip.record.heightCm} cm</span>
          </div>
          {tooltip.record.muacCm && (
            <div className="flex justify-between gap-4">
              <span className="text-[#9fb0b8]">MUAC:</span>
              <span className="font-mono tabular-nums font-bold">{tooltip.record.muacCm} cm</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
