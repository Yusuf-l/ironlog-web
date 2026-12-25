import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Info } from 'lucide-react';
import {
  AnatomyMuscleVector,
  BACK_MUSCLES,
  BODY_SILHOUETTE_PATH,
  FRONT_MUSCLES,
  VIEWBOX_HEIGHT,
  VIEWBOX_WIDTH,
} from '../data/bodyAnatomyPaths';
import { WeeklyAnatomySummary, formatWeight } from '../domain/engines';
import {
  ALL_TARGET_MUSCLES,
  AnatomyPeriodMode,
  MuscleHeatLevel,
  TARGET_MUSCLE_META,
  TargetMuscle,
  formatEpochDayShort,
} from '../types/models';

const HEAT_COLORS: Record<MuscleHeatLevel, string> = {
  UNTOUCHED: '#3A414E',
  LIGHT: '#8C5327',
  MODERATE: '#D99B26',
  HIGH: '#F97316',
  FULL_VOLUME: '#EF4444',
};

const HEAT_LABELS: Record<MuscleHeatLevel, string> = {
  UNTOUCHED: 'Untouched',
  LIGHT: 'Light (0.5–3.5 sets)',
  MODERATE: 'Moderate (4–7.5 sets)',
  HIGH: 'High (8–11.5 sets)',
  FULL_VOLUME: 'Full Volume (12+ sets)',
};

function muscleFill(level: MuscleHeatLevel, periodMode: AnatomyPeriodMode): string {
  if (periodMode === 'UNTRAINED') {
    return level === 'UNTOUCHED' ? '#22D3EE' : '#2A313D';
  }
  return HEAT_COLORS[level];
}

const BodySilhouetteSvg: React.FC<{
  title: string;
  vectors: AnatomyMuscleVector[];
  summary: WeeklyAnatomySummary;
  selected: TargetMuscle | null;
  onSelect: (m: TargetMuscle) => void;
}> = ({ title, vectors, summary, selected, onSelect }) => {
  return (
    <div className="flex flex-col items-center flex-1 min-w-0">
      <div className="text-[11px] font-semibold tracking-widest uppercase text-slate-400 mb-1.5">
        {title}
      </div>
      <svg
        viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
        className="w-full max-w-[175px] h-auto select-none"
        role="img"
        aria-label={`${title} muscle anatomy map`}
      >
        <path
          d={BODY_SILHOUETTE_PATH}
          fill="#222833"
          stroke="#475569"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        {vectors.map((vec) => {
          const st = summary.musclesByTarget[vec.muscle];
          const fill = muscleFill(st?.heatLevel ?? 'UNTOUCHED', summary.periodMode);
          const isSelected = selected === vec.muscle;
          return (
            <g
              key={`${title}-${vec.muscle}`}
              onClick={() => onSelect(vec.muscle)}
              className="cursor-pointer transition-opacity"
            >
              {vec.svgPaths.map((d, idx) => (
                <path
                  key={idx}
                  d={d}
                  fill={fill}
                  fillOpacity={isSelected ? 1 : 0.92}
                  stroke={isSelected ? '#FFFFFF' : '#10151F'}
                  strokeWidth={isSelected ? 2.2 : 1.05}
                  strokeLinejoin="round"
                />
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export interface BodyAnatomyMapProps {
  summary: WeeklyAnatomySummary;
  periodMode: AnatomyPeriodMode;
  onPeriodModeChange: (mode: AnatomyPeriodMode) => void;
  weekOffset: number;
  onWeekOffsetChange: (offset: number) => void;
  compact?: boolean;
}

export const BodyAnatomyMap: React.FC<BodyAnatomyMapProps> = ({
  summary,
  periodMode,
  onPeriodModeChange,
  weekOffset,
  onWeekOffsetChange,
  compact = false,
}) => {
  const [selectedMuscle, setSelectedMuscle] = useState<TargetMuscle | null>(null);
  const [showRuleInfo, setShowRuleInfo] = useState(false);

  const selectedStatus = selectedMuscle ? summary.musclesByTarget[selectedMuscle] : null;

  const activeMusclesSorted = useMemo(() => {
    return ALL_TARGET_MUSCLES.map((m) => summary.musclesByTarget[m])
      .filter((st) => (periodMode === 'UNTRAINED' ? st.effectiveSets === 0 : st.effectiveSets > 0))
      .sort((a, b) => b.effectiveSets - a.effectiveSets);
  }, [summary, periodMode]);

  const dateRangeLabel = `${formatEpochDayShort(summary.rangeStartEpochDay)} – ${formatEpochDayShort(
    summary.rangeEndEpochDay
  )}`;

  const modes: { id: AnatomyPeriodMode; label: string }[] = [
    { id: 'WEEK', label: 'Week' },
    { id: 'DAYS_30', label: '30D' },
    { id: 'UNTRAINED', label: 'Untrained' },
  ];

  return (
    <div className="rounded-2xl bg-slate-900/95 border border-slate-800/90 p-4 shadow-lg">
      {/* Header row */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] uppercase text-slate-400">
            Muscle Map
          </div>
          <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
            {dateRangeLabel} · {summary.workoutCountInRange}{' '}
            {summary.workoutCountInRange === 1 ? 'session' : 'sessions'}
          </div>
        </div>
        <button
          onClick={() => setShowRuleInfo((v) => !v)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/80 transition"
          title="Fractional volume rules"
        >
          <Info className="w-3.5 h-3.5 text-sky-400" />
          Rules
        </button>
      </div>

      {showRuleInfo && (
        <div className="mb-3 rounded-xl bg-slate-800/80 border border-slate-700/80 p-3 text-xs text-slate-300 space-y-1">
          <div className="font-semibold text-white">Fractional Effective Working Sets</div>
          <div>• Primary muscle = <span className="text-sky-300 font-semibold">+1.0 set</span> per working set</div>
          <div>• Secondary synergist = <span className="text-amber-300 font-semibold">+0.5 set</span> per working set</div>
          <div>• Warm-up &amp; no-record entries are excluded. Weekly cycle resets every Monday.</div>
          <div>• Full Volume target: <span className="text-red-400 font-semibold">{summary.targetFullVolumeSets} effective sets</span>.</div>
        </div>
      )}

      {/* Segmented pill control */}
      <div className="space-y-2 mb-3">
        <div className="grid grid-cols-3 rounded-full bg-slate-950/90 p-1 border border-slate-800">
          {modes.map((m) => {
            const active = periodMode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => onPeriodModeChange(m.id)}
                className={`py-1.5 px-2 rounded-full text-xs font-semibold transition ${
                  active
                    ? 'bg-white text-slate-950 shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {periodMode !== 'DAYS_30' && (
          <div className="flex items-center justify-between bg-slate-950/75 border border-slate-800/80 rounded-xl px-2 py-1">
            <button
              onClick={() => onWeekOffsetChange(weekOffset - 1)}
              className="p-1 rounded-lg text-slate-300 hover:bg-slate-800"
              aria-label="Previous week"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => onWeekOffsetChange(0)}
              disabled={weekOffset === 0}
              className="px-2 text-[11px] font-semibold text-slate-300 disabled:text-slate-400 tabular-nums"
            >
              {weekOffset === 0
                ? 'This Week (Mon – Sun)'
                : `${Math.abs(weekOffset)}w ago · Tap for Now`}
            </button>
            <button
              onClick={() => onWeekOffsetChange(Math.min(0, weekOffset + 1))}
              disabled={weekOffset >= 0}
              className="p-1 rounded-lg text-slate-300 hover:bg-slate-800 disabled:opacity-35"
              aria-label="Next week"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Dual Sculpted Front & Back Figures */}
      <div className="flex items-center justify-center gap-3 py-1">
        <BodySilhouetteSvg
          title="Front"
          vectors={FRONT_MUSCLES}
          summary={summary}
          selected={selectedMuscle}
          onSelect={(m) => setSelectedMuscle((prev) => (prev === m ? null : m))}
        />
        <BodySilhouetteSvg
          title="Back"
          vectors={BACK_MUSCLES}
          summary={summary}
          selected={selectedMuscle}
          onSelect={(m) => setSelectedMuscle((prev) => (prev === m ? null : m))}
        />
      </div>

      {/* 5-step heat scale legend */}
      {periodMode === 'UNTRAINED' ? (
        <div className="mt-3 flex items-center justify-center gap-4 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 rounded-sm bg-cyan-400 inline-block" />
            Untrained ({summary.untouchedCount})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 rounded-sm bg-[#2A313D] border border-slate-700 inline-block" />
            Trained ({ALL_TARGET_MUSCLES.length - summary.untouchedCount})
          </span>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-400">
          <span className="shrink-0">Untouched</span>
          <div className="flex-1 grid grid-cols-5 gap-1">
            {(['UNTOUCHED', 'LIGHT', 'MODERATE', 'HIGH', 'FULL_VOLUME'] as MuscleHeatLevel[]).map(
              (lvl) => (
                <div
                  key={lvl}
                  className="h-2 rounded-full"
                  style={{ backgroundColor: HEAT_COLORS[lvl] }}
                  title={HEAT_LABELS[lvl]}
                />
              )
            )}
          </div>
          <span className="shrink-0">Full volume</span>
        </div>
      )}

      {/* Selected Muscle Inspector */}
      {selectedStatus ? (
        <div className="mt-3 rounded-xl bg-slate-950/90 border border-slate-800 p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-white">
                {TARGET_MUSCLE_META[selectedStatus.muscle].name}
              </div>
              <div className="text-xs text-slate-400">
                {HEAT_LABELS[selectedStatus.heatLevel]} · {selectedStatus.sessionsTrained}{' '}
                {selectedStatus.sessionsTrained === 1 ? 'session' : 'sessions'}
              </div>
            </div>
            <div className="text-right tabular-nums">
              <div className="text-base font-bold text-white">
                {formatWeight(selectedStatus.effectiveSets)}{' '}
                <span className="text-xs font-normal text-slate-400">
                  / {selectedStatus.targetFullVolumeSets} sets
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                {selectedStatus.directSets} direct · {selectedStatus.secondarySets} sec
              </div>
            </div>
          </div>

          {selectedStatus.contributions.length > 0 ? (
            <div className="mt-2.5 pt-2.5 border-t border-slate-800 space-y-1.5">
              {selectedStatus.contributions.map((c, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs gap-2"
                >
                  <div className="truncate text-slate-200">
                    <span className="text-slate-500 mr-1.5">
                      {formatEpochDayShort(c.workoutDateEpochDay)}
                    </span>
                    {c.exerciseName}
                  </div>
                  <span
                    className={`shrink-0 px-1.5 py-0.5 rounded text-[11px] font-semibold tabular-nums ${
                      c.isPrimary
                        ? 'bg-sky-500/15 text-sky-300'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {c.isPrimary ? 'P' : 'S'} +{formatWeight(c.effectiveSetsAdded)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-2 text-xs text-slate-400">
              No working sets logged for this muscle in this window.
            </div>
          )}
        </div>
      ) : (
        <div className="mt-3 text-xs text-slate-400 text-center">
          {summary.workoutCountInRange === 0
            ? 'Log a session and your body starts lighting up here.'
            : 'Tap any muscle region on Front or Back to inspect effective set breakdown.'}
        </div>
      )}

      {/* Compact muscle chips list on full view */}
      {!compact && activeMusclesSorted.length > 0 && (
        <div className="mt-3 pt-3 border-t border-slate-800/80">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            {periodMode === 'UNTRAINED'
              ? `Untrained Muscles (${activeMusclesSorted.length})`
              : `Active Muscles (${activeMusclesSorted.length})`}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activeMusclesSorted.map((st) => {
              const isSel = selectedMuscle === st.muscle;
              const dotColor = muscleFill(st.heatLevel, periodMode);
              return (
                <button
                  key={st.muscle}
                  onClick={() => setSelectedMuscle(isSel ? null : st.muscle)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border transition tabular-nums ${
                    isSel
                      ? 'bg-slate-800 border-white/70 text-white'
                      : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: dotColor }}
                  />
                  <span>{TARGET_MUSCLE_META[st.muscle].short}</span>
                  {periodMode !== 'UNTRAINED' && (
                    <span className="text-slate-400 font-semibold">
                      {formatWeight(st.effectiveSets)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
