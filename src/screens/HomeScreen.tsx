import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Calendar,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Flame,
  Play,
  TrendingUp,
} from 'lucide-react';
import { BodyAnatomyMap } from '../components/BodyAnatomyMap';
import { CategoryBadge } from '../components/MuscleBadges';
import {
  DEFAULT_CYCLE,
  calculateWorkoutVolume,
  computeRecentImprovements,
  computeWeeklyMuscleAnatomy,
  formatWeight,
  isTimedHoldExercise,
  mondayBoundsFor,
  resolveWorkoutCycle,
} from '../domain/engines';
import {
  AnatomyPeriodMode,
  CATEGORY_META,
  IronLogState,
  PR_TYPE_LABEL,
  WorkoutCategory,
  formatEpochDay,
  formatEpochDayShort,
  todayEpochDay,
} from '../types/models';

interface Props {
  state: IronLogState;
  activeWorkoutId: number | null;
  onStartWorkout: (cat: WorkoutCategory, prefill: boolean) => void;
  onResumeWorkout: (workoutId: number) => void;
  onOpenProgressAnatomy: () => void;
  onOpenHistory: () => void;
}

export const HomeScreen: React.FC<Props> = ({
  state,
  activeWorkoutId,
  onStartWorkout,
  onResumeWorkout,
  onOpenProgressAnatomy,
  onOpenHistory,
}) => {
  const [periodMode, setPeriodMode] = useState<AnatomyPeriodMode>('WEEK');
  const [weekOffset, setWeekOffset] = useState(0);
  const [showRecentPrs, setShowRecentPrs] = useState(true);
  const [showRecentImprovements, setShowRecentImprovements] = useState(true);

  const cycle = useMemo(() => resolveWorkoutCycle(state.workouts), [state.workouts]);
  const completed = useMemo(
    () =>
      state.workouts
        .filter((w) => w.status === 'COMPLETED')
        .sort((a, b) => b.dateEpochDay - a.dateEpochDay || b.startedAtMillis - a.startedAtMillis),
    [state.workouts]
  );

  const activeWorkout = useMemo(
    () =>
      state.workouts.find((w) => w.id === activeWorkoutId) ??
      state.workouts.find((w) => w.status === 'IN_PROGRESS') ??
      null,
    [state.workouts, activeWorkoutId]
  );

  const today = todayEpochDay();
  const [weekStart, weekEnd] = mondayBoundsFor(today, 0);

  const weekWorkouts = useMemo(
    () => completed.filter((w) => w.dateEpochDay >= weekStart && w.dateEpochDay <= weekEnd),
    [completed, weekStart, weekEnd]
  );

  const weeklyVolume = useMemo(
    () =>
      weekWorkouts.reduce(
        (sum, w) =>
          sum +
          calculateWorkoutVolume(
            w,
            state.settings.dumbbellVolumeMode,
            state.settings.bodyweightKg
          ),
        0
      ),
    [weekWorkouts, state.settings.dumbbellVolumeMode, state.settings.bodyweightKg]
  );

  const anatomy = useMemo(
    () => computeWeeklyMuscleAnatomy(state.workouts, today, weekOffset, periodMode),
    [state.workouts, today, weekOffset, periodMode]
  );

  const lastWorkout = completed[0] ?? null;
  const recentPrs = state.personalRecords.slice(0, 6);
  const recentImprovements = useMemo(
    () =>
      computeRecentImprovements(
        state.workouts,
        state.settings.dumbbellVolumeMode,
        6,
        state.settings.bodyweightKg
      ),
    [state.workouts, state.settings.dumbbellVolumeMode, state.settings.bodyweightKg]
  );
  const nextMeta = CATEGORY_META[cycle.nextRecommendedCategory];

  return (
    <div className="space-y-4 pb-6">
      {/* Header */}
      <div className="flex items-center justify-between pt-1">
        <div>
          <div className="text-[11px] font-bold tracking-[0.18em] uppercase text-sky-400">
            IronLog
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">Dashboard</h1>
        </div>
        <div className="text-right">
          <div className="text-xs font-medium text-slate-400">Offline Ready</div>
          <div className="text-[11px] text-emerald-400 font-semibold">Local Vault</div>
        </div>
      </div>

      {/* Resume active workout banner */}
      {activeWorkout && (
        <button
          onClick={() => onResumeWorkout(activeWorkout.id)}
          className="w-full rounded-2xl bg-emerald-500/15 border border-emerald-500/40 p-4 flex items-center justify-between gap-3 active:scale-[0.99] transition text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/25 flex items-center justify-center text-emerald-300 shrink-0">
              <Play className="w-5 h-5 fill-current" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white">Workout In Progress</div>
              <div className="text-xs text-emerald-300 truncate">
                {CATEGORY_META[activeWorkout.category].label} · {activeWorkout.exercises.length} exercises
              </div>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs shrink-0">
            Resume
          </span>
        </button>
      )}

      {/* Next Recommended Cycle Hero Card */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950/50 border border-slate-800 p-4 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="text-[11px] font-bold tracking-[0.14em] uppercase text-slate-400">
            Workout Cycle
          </span>
          <div className="flex items-center gap-1 text-[10px]">
            {DEFAULT_CYCLE.map((cat, idx) => {
              const isNext = cat === cycle.nextRecommendedCategory;
              return (
                <React.Fragment key={cat}>
                  <span
                    className={`px-2 py-0.5 rounded-full font-semibold whitespace-nowrap ${
                      isNext
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-800/90 text-slate-400'
                    }`}
                  >
                    {CATEGORY_META[cat].label}
                  </span>
                  {idx < DEFAULT_CYCLE.length - 1 && (
                    <span className="text-slate-600">→</span>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="text-xs text-slate-400">Next Recommended</div>
            <div className="text-2xl font-extrabold text-white mt-0.5">{nextMeta.label}</div>
            <div className="text-xs text-slate-400 mt-0.5">{nextMeta.muscles}</div>
          </div>
          <button
            onClick={() => onStartWorkout(cycle.nextRecommendedCategory, true)}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 active:scale-[0.98] text-slate-950 font-bold text-sm shadow-lg shadow-sky-500/20 transition shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            Start {nextMeta.label}
          </button>
        </div>

        {cycle.lastCompletedCategory && cycle.lastCompletedDateEpochDay !== null ? (
          <div className="mt-3 pt-2.5 border-t border-slate-800/80 text-xs text-slate-400">
            Last completed:{' '}
            <span className="text-slate-200 font-semibold">
              {CATEGORY_META[cycle.lastCompletedCategory].label}
            </span>{' '}
            on {formatEpochDay(cycle.lastCompletedDateEpochDay)}
          </div>
        ) : (
          <div className="mt-3 pt-2.5 border-t border-slate-800/80 text-xs text-slate-400">
            Clean slate ready — log your first Push session to begin your cycle.
          </div>
        )}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
            <Calendar className="w-3.5 h-3.5 text-sky-400" />
            This Week
          </div>
          <div className="text-xl font-extrabold text-white mt-1 tabular-nums">
            {weekWorkouts.length}
          </div>
          <div className="text-[10px] text-slate-500">workouts</div>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
            <Dumbbell className="w-3.5 h-3.5 text-emerald-400" />
            Total
          </div>
          <div className="text-xl font-extrabold text-white mt-1 tabular-nums">
            {completed.length}
          </div>
          <div className="text-[10px] text-slate-500">logged</div>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            Week Vol
          </div>
          <div className="text-lg font-extrabold text-white mt-1 tabular-nums truncate">
            {weeklyVolume >= 1000
              ? `${(weeklyVolume / 1000).toFixed(1)}t`
              : `${formatWeight(weeklyVolume)}`}
          </div>
          <div className="text-[10px] text-slate-500">
            {weeklyVolume >= 1000 ? `${Math.round(weeklyVolume)} kg` : 'kg lifted'}
          </div>
        </div>
      </div>

      {/* Sculpted Muscle Map Card */}
      <div>
        <div className="flex items-center justify-between mb-1.5 px-0.5">
          <span className="text-xs font-semibold text-slate-300">Weekly Muscle Volume</span>
          <button
            onClick={onOpenProgressAnatomy}
            className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400 hover:text-sky-300"
          >
            Full Map <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <BodyAnatomyMap
          summary={anatomy}
          periodMode={periodMode}
          onPeriodModeChange={setPeriodMode}
          weekOffset={weekOffset}
          onWeekOffsetChange={setWeekOffset}
          compact
        />
      </div>

      {/* Last Completed Workout */}
      {lastWorkout && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <CategoryBadge category={lastWorkout.category} compact />
              <span className="text-xs text-slate-400">
                {formatEpochDay(lastWorkout.dateEpochDay, true)}
              </span>
            </div>
            <button
              onClick={onOpenHistory}
              className="text-xs font-semibold text-sky-400 hover:text-sky-300"
            >
              History
            </button>
          </div>
          <div className="flex items-baseline justify-between">
            <div className="text-sm font-bold text-white">
              {lastWorkout.exercises.length} exercises ·{' '}
              {lastWorkout.exercises.reduce((a, e) => a + e.sets.length, 0)} sets
            </div>
            <div className="text-sm font-bold text-emerald-400 tabular-nums">
              {formatWeight(
                calculateWorkoutVolume(
                  lastWorkout,
                  state.settings.dumbbellVolumeMode,
                  state.settings.bodyweightKg
                )
              )}{' '}
              kg
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {lastWorkout.exercises.slice(0, 5).map((we) => (
              <span
                key={we.id}
                className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-[11px] text-slate-300"
              >
                {we.exerciseNameSnapshot}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Collapsible Recent Personal Records */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
        <button
          type="button"
          onClick={() => setShowRecentPrs((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-bold text-white">Recent Personal Records</h2>
            {recentPrs.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-300 tabular-nums">
                {recentPrs.length}
              </span>
            )}
          </div>
          {showRecentPrs ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {showRecentPrs && (
          <div className="mt-2.5">
            {recentPrs.length === 0 ? (
              <div className="text-xs text-slate-400 flex items-center gap-2 py-1">
                <TrendingUp className="w-4 h-4 text-slate-500 shrink-0" />
                Complete your first workout to start tracking Max Weight, Reps, Set Volume &amp; Est. 1RM records.
              </div>
            ) : (
              <div className="space-y-2">
                {recentPrs.map((pr) => (
                  <div
                    key={pr.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/75 border border-slate-800/80 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {pr.exerciseNameSnapshot}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {PR_TYPE_LABEL[pr.recordType]} · {formatEpochDayShort(pr.achievedDateEpochDay)}
                      </div>
                    </div>
                    <div className="text-sm font-bold text-amber-400 tabular-nums shrink-0">
                      {pr.recordType === 'MAX_REPS'
                        ? isTimedHoldExercise(pr.exerciseNameSnapshot)
                          ? `${Math.round(pr.value)}s`
                          : `${Math.round(pr.value)} reps`
                        : `${formatWeight(pr.value)} kg`}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Collapsible Recent Performance Improvements */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
        <button
          type="button"
          onClick={() => setShowRecentImprovements((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-white">Recent Performance Improvements</h2>
            {recentImprovements.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-300 tabular-nums">
                {recentImprovements.length}
              </span>
            )}
          </div>
          {showRecentImprovements ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {showRecentImprovements && (
          <div className="mt-2.5">
            {recentImprovements.length === 0 ? (
              <div className="text-xs text-slate-400 py-1">
                Log your next Push or Pull session to automatically highlight exercise-by-exercise improvements here.
              </div>
            ) : (
              <div className="space-y-2">
                {recentImprovements.map((imp, idx) => (
                  <div
                    key={`${imp.exerciseName}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/75 border border-emerald-500/25 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {imp.exerciseName}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {imp.summary} · {formatEpochDayShort(imp.workoutDateEpochDay)}
                      </div>
                    </div>
                    <div className="text-xs font-bold text-emerald-400 tabular-nums shrink-0">
                      {imp.deltaText}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
