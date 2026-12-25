import React from 'react';
import { Award, X } from 'lucide-react';
import {
  AchievedPrAlert,
  CATEGORY_META,
  PR_TYPE_LABEL,
  TARGET_MUSCLE_META,
  TargetMuscle,
  WorkoutCategory,
} from '../types/models';

export const CategoryBadge: React.FC<{
  category: WorkoutCategory;
  customLabel?: string;
  compact?: boolean;
}> = ({ category, customLabel, compact = false }) => {
  const meta = CATEGORY_META[category];
  const label = customLabel?.trim() || meta.label;
  const isCustom = Boolean(customLabel?.trim() && customLabel.trim().toLowerCase() !== meta.label.toLowerCase());
  const color = isCustom ? '#A78BFA' : meta.color;
  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold tracking-wide ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
      style={{
        backgroundColor: `${color}22`,
        color,
        border: `1px solid ${color}44`,
      }}
    >
      {label}
    </span>
  );
};

export const MuscleTagRow: React.FC<{
  primary: TargetMuscle[];
  secondary: TargetMuscle[];
  maxSecondary?: number;
}> = ({ primary, secondary, maxSecondary = 4 }) => {
  if (primary.length === 0 && secondary.length === 0) return null;
  const shownSec = secondary.slice(0, maxSecondary);
  const extraSec = secondary.length - shownSec.length;
  return (
    <div className="flex flex-wrap gap-1.5 mt-1.5">
      {primary.map((m) => (
        <span
          key={`p-${m}`}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-sky-500/15 text-sky-300 border border-sky-500/30"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
          {TARGET_MUSCLE_META[m]?.short ?? m}
        </span>
      ))}
      {shownSec.map((m) => (
        <span
          key={`s-${m}`}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-800/90 text-slate-300 border border-slate-700/70"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
          {TARGET_MUSCLE_META[m]?.short ?? m}
        </span>
      ))}
      {extraSec > 0 && (
        <span className="px-1.5 py-0.5 rounded-md text-[11px] text-slate-400 bg-slate-800/70">
          +{extraSec}
        </span>
      )}
    </div>
  );
};

export const PrCelebrationModal: React.FC<{
  alerts: AchievedPrAlert[];
  onClose: () => void;
}> = ({ alerts, onClose }) => {
  if (alerts.length === 0) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-amber-500/40 p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">New Personal Record!</h3>
              <p className="text-xs text-slate-400">
                You broke {alerts.length} {alerts.length === 1 ? 'record' : 'records'} this session
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5 max-h-72 overflow-y-auto">
          {alerts.map((a, i) => (
            <div
              key={`${a.exerciseId}-${a.recordType}-${i}`}
              className="rounded-xl bg-slate-800/80 border border-slate-700/80 px-3.5 py-2.5 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">{a.exerciseName}</div>
                <div className="text-xs text-amber-300/90">{PR_TYPE_LABEL[a.recordType]}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-bold text-amber-400 tabular-nums">{a.detailText}</div>
                {a.previousValue !== null && (
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    prev {Math.round(a.previousValue * 10) / 10}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={onClose}
          className="mt-5 w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-bold text-sm transition"
        >
          Awesome!
        </button>
      </div>
    </div>
  );
};
