import React, { useState } from 'react';
import { ChartPoint, formatWeight } from '../domain/engines';

export const LineChartCard: React.FC<{
  title: string;
  unit: string;
  points: ChartPoint[];
  accent?: string;
}> = ({ title, unit, points, accent = '#38BDF8' }) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
        <div className="text-sm font-semibold text-white">{title}</div>
        <div className="text-xs text-slate-500 mt-3 text-center py-6">
          No completed records in this time range.
        </div>
      </div>
    );
  }

  const W = 320;
  const H = 150;
  const padL = 36;
  const padR = 14;
  const padT = 16;
  const padB = 26;

  const vals = points.map((p) => p.value);
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const minVal = rawMin === rawMax ? Math.max(0, rawMin * 0.85) : rawMin - (rawMax - rawMin) * 0.12;
  const maxVal = rawMin === rawMax ? rawMax * 1.15 + 1 : rawMax + (rawMax - rawMin) * 0.12;
  const span = Math.max(maxVal - minVal, 1);

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? (padL + W - padR) / 2
        : padL + (i / (points.length - 1)) * (W - padL - padR);
    const y = padT + (1 - (p.value - minVal) / span) * (H - padT - padB);
    return { x, y, point: p };
  });

  const lineD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const areaD = `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${(H - padB).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(H - padB).toFixed(1)} Z`;

  const displayPoint = activeIdx !== null ? points[activeIdx] : points[points.length - 1];
  const firstVal = points[0].value;
  const lastVal = points[points.length - 1].value;
  const delta = points.length > 1 ? lastVal - firstVal : null;

  return (
    <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
      <div className="flex items-start justify-between gap-2 mb-2">
        <div>
          <div className="text-sm font-semibold text-white">{title}</div>
          <div className="text-xs text-slate-400 tabular-nums">
            {displayPoint.label}:{' '}
            <span className="text-white font-bold">
              {formatWeight(displayPoint.value)} {unit}
            </span>
          </div>
        </div>
        {delta !== null && (
          <span
            className={`px-2 py-0.5 rounded-md text-xs font-semibold tabular-nums ${
              delta > 0
                ? 'bg-emerald-500/15 text-emerald-300'
                : delta < 0
                ? 'bg-rose-500/15 text-rose-300'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            {delta > 0 ? '+' : ''}
            {formatWeight(delta)} {unit}
          </span>
        )}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible">
        <defs>
          <linearGradient id={`grad-${title.replace(/\W/g, '')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.28" />
            <stop offset="100%" stopColor={accent} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((frac) => {
          const y = padT + frac * (H - padT - padB);
          const v = maxVal - frac * span;
          return (
            <g key={frac}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#1E293B" strokeDasharray="3 3" />
              <text
                x={padL - 5}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-500 text-[9px] tabular-nums"
              >
                {formatWeight(v)}
              </text>
            </g>
          );
        })}

        {coords.length > 1 && (
          <>
            <path d={areaD} fill={`url(#grad-${title.replace(/\W/g, '')})`} />
            <path d={lineD} fill="none" stroke={accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}

        {coords.map((c, idx) => {
          const isSel = activeIdx === idx || (activeIdx === null && idx === coords.length - 1);
          return (
            <g key={idx} onClick={() => setActiveIdx(idx)} className="cursor-pointer">
              <circle cx={c.x} cy={c.y} r="10" fill="transparent" />
              <circle
                cx={c.x}
                cy={c.y}
                r={isSel ? 4.5 : 3.2}
                fill={isSel ? '#FFFFFF' : accent}
                stroke={accent}
                strokeWidth={isSel ? 2 : 1}
              />
            </g>
          );
        })}

        {/* First and last x-axis labels */}
        <text x={coords[0].x} y={H - 6} textAnchor="start" className="fill-slate-400 text-[9px]">
          {points[0].label}
        </text>
        {points.length > 1 && (
          <text
            x={coords[coords.length - 1].x}
            y={H - 6}
            textAnchor="end"
            className="fill-slate-400 text-[9px]"
          >
            {points[points.length - 1].label}
          </text>
        )}
      </svg>
    </div>
  );
};

export const BarChartCard: React.FC<{
  title: string;
  subtitle?: string;
  unit: string;
  bars: { label: string; value: number }[];
  accent?: string;
}> = ({ title, subtitle, unit, bars, accent = '#34D399' }) => {
  const maxV = Math.max(1, ...bars.map((b) => b.value));
  return (
    <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
      <div className="mb-3">
        <div className="text-sm font-semibold text-white">{title}</div>
        {subtitle && <div className="text-xs text-slate-400">{subtitle}</div>}
      </div>
      <div className="flex items-end gap-2 h-36 pt-4">
        {bars.map((b, i) => {
          const pct = Math.max(4, (b.value / maxV) * 100);
          return (
            <div key={i} className="flex-1 flex flex-col items-center gap-1 min-w-0">
              <div className="text-[10px] text-slate-400 tabular-nums truncate">
                {b.value > 0 ? formatWeight(b.value) : ''}
              </div>
              <div className="w-full flex-1 flex items-end">
                <div
                  className="w-full rounded-t-lg transition-all"
                  style={{
                    height: `${b.value > 0 ? pct : 3}%`,
                    backgroundColor: b.value > 0 ? accent : '#1E293B',
                  }}
                  title={`${b.label}: ${formatWeight(b.value)} ${unit}`}
                />
              </div>
              <div className="text-[10px] text-slate-400 truncate max-w-full">{b.label}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
