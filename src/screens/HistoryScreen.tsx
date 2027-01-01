import React, { useMemo, useState } from 'react';
import { Calendar, Edit3, Search, Trash2, X } from 'lucide-react';
import { CategoryBadge, MuscleTagRow } from '../components/MuscleBadges';
import {
  calculateExerciseVolume,
  calculateWorkoutVolume,
  detectCardioType,
  formatSetSummary,
  formatWeight,
  isTimedHoldExercise,
} from '../domain/engines';
import {
  ALL_CATEGORIES,
  CATEGORY_META,
  IronLogState,
  Workout,
  WorkoutCategory,
  formatEpochDay,
} from '../types/models';

interface Props {
  state: IronLogState;
  onEditWorkout: (workoutId: number) => void;
  onDeleteWorkout: (workoutId: number) => void;
}

export const HistoryScreen: React.FC<Props> = ({ state, onEditWorkout, onDeleteWorkout }) => {
  const [catFilter, setCatFilter] = useState<WorkoutCategory | 'ALL'>('ALL');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Workout | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...state.workouts]
      .sort((a, b) => b.dateEpochDay - a.dateEpochDay || b.startedAtMillis - a.startedAtMillis)
      .filter((w) => catFilter === 'ALL' || w.category === catFilter)
      .filter((w) => {
        if (!q) return true;
        if (formatEpochDay(w.dateEpochDay, true).toLowerCase().includes(q)) return true;
        if (w.notes.toLowerCase().includes(q)) return true;
        return w.exercises.some((we) => we.exerciseNameSnapshot.toLowerCase().includes(q));
      });
  }, [state.workouts, catFilter, query]);

  return (
    <div className="space-y-4 pb-6">
      <div className="pt-1">
        <div className="text-[11px] font-bold tracking-[0.18em] uppercase text-sky-400">
          Archive
        </div>
        <h1 className="text-2xl font-extrabold text-white">Workout History</h1>
      </div>

      {/* Search & Filter */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by exercise, date, or notes..."
            className="w-full rounded-xl bg-slate-900 border border-slate-800 pl-10 pr-3.5 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {(['ALL', ...ALL_CATEGORIES] as const).map((cat) => {
            const active = catFilter === cat;
            return (
              <button
                key={cat}
                onClick={() => setCatFilter(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 transition ${
                  active
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-900 border border-slate-800 text-slate-300'
                }`}
              >
                {cat === 'ALL' ? 'All Splits' : CATEGORY_META[cat].label}
              </button>
            );
          })}
        </div>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-8 text-center">
          <Calendar className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          <div className="text-sm font-semibold text-white">No workouts recorded yet</div>
          <div className="text-xs text-slate-400 mt-1">
            Completed sessions appear here chronologically and can be edited anytime.
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((w) => {
            const vol = calculateWorkoutVolume(
              w,
              state.settings.dumbbellVolumeMode,
              state.settings.bodyweightKg
            );
            const totalSets = w.exercises.reduce((a, e) => a + e.sets.length, 0);
            return (
              <button
                key={w.id}
                onClick={() => setSelected(w)}
                className="w-full text-left rounded-2xl bg-slate-900 hover:bg-slate-800/80 border border-slate-800 p-4 transition"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <CategoryBadge category={w.category} customLabel={w.customSplitLabel} compact />
                    {w.status === 'IN_PROGRESS' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                        Active
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {formatEpochDay(w.dateEpochDay, true)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <div className="text-sm font-bold text-white">
                    {w.exercises.length} exercises · {totalSets} sets
                  </div>
                  <div className="text-sm font-bold text-sky-400 tabular-nums">
                    {formatWeight(vol)} kg
                  </div>
                </div>
                <div className="mt-2 text-xs text-slate-400 truncate">
                  {w.exercises.map((e) => e.exerciseNameSnapshot).join(' · ') || 'No exercises'}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end sm:items-center sm:justify-center bg-black/75 backdrop-blur-sm">
          <div className="w-full sm:max-w-lg max-h-[86vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-slate-800 overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <CategoryBadge category={selected.category} customLabel={selected.customSplitLabel} />
                <span className="text-sm font-bold text-white">
                  {formatEpochDay(selected.dateEpochDay, true)}
                </span>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Edit & Delete action bar at the TOP so it's immediately visible */}
            <div className="px-4 py-2.5 border-b border-slate-800/80 flex items-center gap-2 bg-slate-950/60">
              <button
                onClick={() => {
                  const id = selected.id;
                  setSelected(null);
                  onEditWorkout(id);
                }}
                className="flex-1 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <Edit3 className="w-4 h-4" /> Edit Workout
              </button>
              <button
                onClick={() => setConfirmDeleteId(selected.id)}
                className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 font-bold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 safe-bottom">
              {selected.exercises.map((we) => {
                const exVol = calculateExerciseVolume(
                  we,
                  state.settings.dumbbellVolumeMode,
                  state.settings.bodyweightKg
                );
                return (
                  <div
                    key={we.id}
                    className="rounded-xl bg-slate-950/90 border border-slate-800 p-3 space-y-2"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="font-bold text-sm text-white">{we.exerciseNameSnapshot}</div>
                      {exVol !== null && (
                        <span className="text-xs font-semibold text-sky-400 tabular-nums">
                          {formatWeight(exVol)} kg
                        </span>
                      )}
                    </div>
                    <MuscleTagRow
                      primary={we.primaryMusclesSnapshot}
                      secondary={we.secondaryMusclesSnapshot}
                      maxSecondary={3}
                    />
                    {we.hasNoPerformanceRecord || we.sets.length === 0 ? (
                      <div className="text-xs text-slate-400 italic">
                        No performance record {we.notes ? `— ${we.notes}` : ''}
                      </div>
                    ) : (
                      <div className="space-y-1 pt-1">
                        {we.sets.map((s) => (
                          <div
                            key={s.id}
                            className="flex items-center justify-between text-xs text-slate-200 tabular-nums"
                          >
                            <span className="text-slate-500">Set {s.setNumber}</span>
                            <span className="font-semibold">
                              {formatSetSummary(
                                s,
                                we.loadTypeSnapshot,
                                isTimedHoldExercise(we.exerciseNameSnapshot),
                                detectCardioType(we.exerciseNameSnapshot, selected.category),
                                state.settings.cardioSpeedUnit ?? 'KMH',
                                state.settings.cardioDistanceUnit ?? 'KM'
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {we.notes && !we.hasNoPerformanceRecord && (
                      <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-800/70">
                        {we.notes}
                      </div>
                    )}
                  </div>
                );
              })}

              {selected.notes && (
                <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3 text-xs text-slate-300">
                  <span className="font-semibold text-slate-400 block mb-0.5">Session Notes</span>
                  {selected.notes}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {confirmDeleteId !== null && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-5 space-y-4">
            <h3 className="text-base font-bold text-white">Delete this workout?</h3>
            <p className="text-xs text-slate-400">
              This removes the session and recalculates Personal Records. This cannot be undone.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmDeleteId(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-semibold text-sm"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onDeleteWorkout(confirmDeleteId);
                  setConfirmDeleteId(null);
                  setSelected(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-rose-500 text-white font-bold text-sm"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
