import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Award,
  Check,
  ClipboardList,
  Copy,
  History,
  Layers,
  Minus,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { DropSetModal } from '../components/DropSetModal';
import { ExercisePickerModal } from '../components/ExercisePickerModal';
import { CategoryBadge, MuscleTagRow } from '../components/MuscleBadges';
import { WorkoutPlanModal } from '../components/WorkoutPlanModal';
import {
  calculateExerciseVolume,
  compareExercisePerformance,
  detectCardioType,
  distanceUnitLabel,
  formatSetSummary,
  formatWeight,
  fromKm,
  fromKmh,
  isTimedHoldExercise,
  resolveWorkoutCycle,
  speedUnitLabel,
  toKm,
  toKmh,
} from '../domain/engines';
import { DropStageDraft } from '../store/useIronLogStore';
import {
  ALL_CATEGORIES,
  CATEGORY_META,
  EQUIPMENT_LABEL,
  EquipmentType,
  Exercise,
  ExerciseLoadType,
  ExerciseSet,
  IronLogState,
  MuscleGroup,
  TargetMuscle,
  Workout,
  WorkoutCategory,
  WorkoutExercise,
  WorkoutPlan,
  formatEpochDay,
} from '../types/models';

interface Props {
  state: IronLogState;
  activeWorkoutId: number | null;
  showLauncher: boolean;
  onSetShowLauncher: (show: boolean) => void;
  onSelectActiveWorkout: (id: number | null) => void;
  onStartWorkout: (cat: WorkoutCategory, prefill: boolean) => number;
  onStartWorkoutFromPlan: (plan: WorkoutPlan) => number;
  onCreateWorkoutPlan: (input: {
    name: string;
    category: WorkoutCategory;
    customSplitLabel?: string;
    exerciseIds: number[];
    notes?: string;
  }) => void;
  onUpdateWorkoutPlan: (plan: WorkoutPlan) => void;
  onDeleteWorkoutPlan: (planId: number) => void;
  onDeleteWorkout: (workoutId: number) => void;
  findPreviousExerciseRecord: (
    s: IronLogState,
    exerciseId: number | null,
    name: string,
    excludeWorkoutId: number
  ) => { workoutDateEpochDay: number; exercise: WorkoutExercise } | null;
  onAddExercise: (workoutId: number, exercise: Exercise) => void;
  onCreateExercise: (input: {
    name: string;
    muscleGroup: MuscleGroup;
    equipment: EquipmentType;
    category: WorkoutCategory;
    loadType: ExerciseLoadType;
    primaryMuscles: TargetMuscle[];
    secondaryMuscles: TargetMuscle[];
  }) => Exercise | null;
  onAddQuickSet: (workoutId: number, weId: number, asDropSet?: boolean) => void;
  onDuplicateSet: (workoutId: number, weId: number, setId: number) => void;
  onUpdateNormalSet: (
    workoutId: number,
    weId: number,
    setId: number,
    patch: Partial<
      Pick<
        ExerciseSet,
        | 'weightKg'
        | 'additionalWeightKg'
        | 'reps'
        | 'durationSeconds'
        | 'speedKmh'
        | 'inclinePercent'
        | 'distanceKm'
        | 'setType'
        | 'isApproximate'
        | 'notes'
      >
    >
  ) => void;
  onSaveDropSetStages: (
    workoutId: number,
    weId: number,
    setId: number,
    stages: DropStageDraft[],
    notes: string
  ) => void;
  onDeleteSet: (workoutId: number, weId: number, setId: number) => void;
  onReorderSet: (workoutId: number, weId: number, setId: number, moveUp: boolean) => void;
  onUpdateExerciseMeta: (
    workoutId: number,
    weId: number,
    patch: Partial<Pick<WorkoutExercise, 'notes' | 'hasNoPerformanceRecord' | 'loadTypeSnapshot'>>
  ) => void;
  onRemoveExercise: (workoutId: number, weId: number) => void;
  onMoveExercise: (workoutId: number, weId: number, moveUp: boolean) => void;
  onUpdateWorkoutNotes: (workoutId: number, notes: string) => void;
  onFinishWorkout: (workoutId: number) => void;
}

export const WorkoutScreen: React.FC<Props> = (props) => {
  const { state, activeWorkoutId, showLauncher } = props;
  const [prefill, setPrefill] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dropModal, setDropModal] = useState<{
    weId: number;
    set: ExerciseSet;
    isBodyweight: boolean;
    isTimed: boolean;
  } | null>(null);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<WorkoutPlan | null>(null);
  const [confirmDiscardId, setConfirmDiscardId] = useState<number | null>(null);

  const cycle = useMemo(() => resolveWorkoutCycle(state.workouts), [state.workouts]);

  const inProgressWorkout = useMemo(
    () => state.workouts.find((w) => w.status === 'IN_PROGRESS') ?? null,
    [state.workouts]
  );

  const workout: Workout | null = useMemo(() => {
    if (showLauncher) return null;
    if (activeWorkoutId !== null) {
      const match = state.workouts.find((w) => w.id === activeWorkoutId);
      if (match) return match;
    }
    return inProgressWorkout;
  }, [state.workouts, activeWorkoutId, inProgressWorkout, showLauncher]);

  if (!workout) {
    const plans = state.workoutPlans ?? [];
    const exById = new Map(state.exercises.map((e) => [e.id, e]));

    return (
      <div className="space-y-4 pb-6">
        <div className="pt-1">
          <div className="text-[11px] font-bold tracking-[0.18em] uppercase text-sky-400">
            Quick Start
          </div>
          <h1 className="text-2xl font-extrabold text-white">Start a Workout</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Next in your cycle:{' '}
            <span className="text-sky-300 font-semibold">
              {CATEGORY_META[cycle.nextRecommendedCategory].label}
            </span>
          </p>
        </div>

        {/* Continue paused/in-progress workout */}
        {inProgressWorkout && (
          <div className="rounded-2xl bg-emerald-500/12 border border-emerald-500/45 p-4 space-y-3 shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CategoryBadge
                  category={inProgressWorkout.category}
                  customLabel={inProgressWorkout.customSplitLabel}
                  compact
                />
                <span className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                  In Progress
                </span>
              </div>
              <button
                onClick={() => setConfirmDiscardId(inProgressWorkout.id)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-900/60"
                aria-label="Discard active workout"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <div>
              <div className="text-base font-extrabold text-white">
                {CATEGORY_META[inProgressWorkout.category].label} Session Paused
              </div>
              <div className="text-xs text-slate-300 mt-0.5 tabular-nums">
                {inProgressWorkout.exercises.length} exercises ·{' '}
                {inProgressWorkout.exercises.reduce((a, e) => a + e.sets.length, 0)} sets logged ·{' '}
                {formatEpochDay(inProgressWorkout.dateEpochDay)}
              </div>
            </div>
            <button
              onClick={() => {
                props.onSelectActiveWorkout(inProgressWorkout.id);
                props.onSetShowLauncher(false);
              }}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"
            >
              <Play className="w-4 h-4 fill-current" /> Continue Workout
            </button>
          </div>
        )}

        <label className="flex items-center justify-between rounded-2xl bg-slate-900 border border-slate-800 px-4 py-3 cursor-pointer">
          <div>
            <div className="text-sm font-semibold text-white">Preload Last Exercises</div>
            <div className="text-xs text-slate-400">
              Start with exercises from your previous session in that split
            </div>
          </div>
          <input
            type="checkbox"
            checked={prefill}
            onChange={(e) => setPrefill(e.target.checked)}
            className="w-5 h-5 accent-sky-500 rounded"
          />
        </label>

        <div className="space-y-3">
          {ALL_CATEGORIES.map((cat) => {
            const meta = CATEGORY_META[cat];
            const isRec = cat === cycle.nextRecommendedCategory;
            return (
              <button
                key={cat}
                onClick={() => {
                  const id = props.onStartWorkout(cat, prefill);
                  props.onSelectActiveWorkout(id);
                  props.onSetShowLauncher(false);
                }}
                className={`w-full rounded-2xl p-4 border text-left flex items-center justify-between gap-3 active:scale-[0.99] transition ${
                  isRec
                    ? 'bg-sky-500/12 border-sky-500/50 shadow-lg shadow-sky-950/30'
                    : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-extrabold text-white">{meta.label}</span>
                    {isRec && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-sky-500 text-slate-950">
                        Recommended
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">{meta.muscles}</div>
                </div>
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${meta.color}22`, color: meta.color }}
                >
                  <Play className="w-5 h-5 fill-current" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Workout Plans */}
        <div className="pt-2 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-sky-400" />
              <h2 className="text-sm font-bold text-white">Workout Plans</h2>
            </div>
            <button
              onClick={() => {
                setEditingPlan(null);
                setPlanModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" /> Create Workout Plan
            </button>
          </div>

          {plans.length === 0 ? (
            <div className="rounded-2xl bg-slate-900/80 border border-dashed border-slate-800 p-4 text-xs text-slate-400 text-center">
              Build reusable workout routines (e.g. Heavy Push, Arms &amp; Back) and start them in one tap.
            </div>
          ) : (
            <div className="space-y-2.5">
              {plans.map((plan) => (
                <div
                  key={plan.id}
                  className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white truncate">{plan.name}</span>
                        <CategoryBadge
                          category={plan.category}
                          customLabel={plan.customSplitLabel}
                          compact
                        />
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 truncate">
                        {plan.exerciseIds
                          .map((id) => exById.get(id)?.name)
                          .filter(Boolean)
                          .join(' · ') || `${plan.exerciseIds.length} exercises`}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => {
                          setEditingPlan(plan);
                          setPlanModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-slate-800"
                        aria-label="Edit plan"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => props.onDeleteWorkoutPlan(plan.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800"
                        aria-label="Delete plan"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      const id = props.onStartWorkoutFromPlan(plan);
                      props.onSelectActiveWorkout(id);
                      props.onSetShowLauncher(false);
                    }}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Start Plan ({plan.exerciseIds.length} exercises)
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <WorkoutPlanModal
          open={planModalOpen}
          editingPlan={editingPlan}
          exercises={state.exercises}
          onClose={() => {
            setPlanModalOpen(false);
            setEditingPlan(null);
          }}
          onSave={(input) => {
            if (editingPlan) {
              props.onUpdateWorkoutPlan({ ...editingPlan, ...input });
            } else {
              props.onCreateWorkoutPlan(input);
            }
          }}
        />

        {confirmDiscardId !== null && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-5 space-y-4">
              <h3 className="text-base font-bold text-white">Discard active workout?</h3>
              <p className="text-xs text-slate-400">
                This permanently deletes this unfinished session and its sets.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setConfirmDiscardId(null)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-semibold text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    props.onDeleteWorkout(confirmDiscardId);
                    props.onSelectActiveWorkout(null);
                    setConfirmDiscardId(null);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-rose-500 text-white font-bold text-sm"
                >
                  Discard
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const inc = state.settings.weightIncrementKg || 2.5;
  const isEditingHistory = workout.status === 'COMPLETED';

  return (
    <div className="space-y-4 pb-8">
      {/* Sticky workout header with Back/Exit (Pause) button */}
      <div className="sticky top-0 z-20 -mx-4 px-4 py-3 bg-[#0B0E14]/92 backdrop-blur-md border-b border-slate-800/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => {
              if (isEditingHistory) {
                props.onSelectActiveWorkout(null);
              }
              props.onSetShowLauncher(true);
            }}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 shrink-0"
            title={isEditingHistory ? 'Back' : 'Exit & keep workout paused'}
            aria-label="Back to workout menu"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <CategoryBadge
                category={workout.category}
                customLabel={workout.customSplitLabel}
                compact
              />
              <span className="text-xs text-slate-400 tabular-nums truncate">
                {formatEpochDay(workout.dateEpochDay)}
              </span>
            </div>
            <div className="text-xs text-slate-400 mt-0.5 truncate">
              {isEditingHistory ? 'Editing History' : 'Live Logger'} · {workout.exercises.length} exercises
            </div>
          </div>
        </div>
        <button
          onClick={() => {
            props.onFinishWorkout(workout.id);
            props.onSelectActiveWorkout(null);
            props.onSetShowLauncher(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-bold text-sm shrink-0 shadow-lg shadow-emerald-500/20"
        >
          <Check className="w-4 h-4 stroke-[2.8]" />
          {isEditingHistory ? 'Save' : 'Finish'}
        </button>
      </div>

      {/* Exercise cards */}
      {workout.exercises.length === 0 ? (
        <div className="rounded-2xl bg-slate-900 border border-dashed border-slate-700 p-6 text-center space-y-3">
          <div className="text-sm font-semibold text-white">No exercises added yet</div>
          <div className="text-xs text-slate-400">
            Tap below to pick from 35 built-in exercises or create a custom one. Previous workout sets load automatically.
          </div>
          <button
            onClick={() => setPickerOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-500 text-slate-950 font-bold text-sm"
          >
            <Plus className="w-4 h-4" /> Add First Exercise
          </button>
        </div>
      ) : (
        workout.exercises.map((we, weIdx) => {
          const prevRec = props.findPreviousExerciseRecord(
            state,
            we.exerciseId,
            we.exerciseNameSnapshot,
            workout.id
          );
          const existingPrs = state.personalRecords.filter((r) => r.exerciseId === we.exerciseId);
          const speedUnit = state.settings.cardioSpeedUnit ?? 'KMH';
          const distanceUnit = state.settings.cardioDistanceUnit ?? 'KM';
          const comp = compareExercisePerformance(
            we,
            prevRec?.exercise ?? null,
            prevRec?.workoutDateEpochDay ?? null,
            existingPrs,
            state.settings.dumbbellVolumeMode,
            state.settings.bodyweightKg,
            speedUnit,
            distanceUnit
          );
          const isBw = we.loadTypeSnapshot === 'BODYWEIGHT';
          const isTimed = isTimedHoldExercise(we.exerciseNameSnapshot);
          const cardioType = detectCardioType(we.exerciseNameSnapshot, workout.category);
          const isCardio = cardioType !== 'NONE';
          const isDb =
            we.equipmentSnapshot === 'DUMBBELL' ||
            we.loadTypeSnapshot === 'DUMBBELL_SINGLE' ||
            we.loadTypeSnapshot === 'DUMBBELL_COMBINED';

          return (
            <div
              key={we.id}
              className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-3 shadow-md"
            >
              {/* Exercise title & controls */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-bold text-white leading-tight">
                      {we.exerciseNameSnapshot}
                    </h3>
                    {comp.achievedPrTypes.length > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                        <Award className="w-3 h-3" /> PR
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {EQUIPMENT_LABEL[we.equipmentSnapshot]}
                    {we.loadTypeSnapshot === 'UNILATERAL' && ' · Single Arm (L/R · ×2 vol)'}
                    {we.loadTypeSnapshot === 'DUMBBELL_SINGLE' && ' · Single DB'}
                    {we.loadTypeSnapshot === 'DUMBBELL_COMBINED' && ' · Combined DBs'}
                    {we.loadTypeSnapshot === 'BODYWEIGHT' && ' · Bodyweight'}
                    {(() => {
                      const exVol = calculateExerciseVolume(
                        we,
                        state.settings.dumbbellVolumeMode,
                        state.settings.bodyweightKg
                      );
                      return exVol !== null ? ` · ${formatWeight(exVol)} kg` : '';
                    })()}
                  </div>
                  <MuscleTagRow
                    primary={we.primaryMusclesSnapshot}
                    secondary={we.secondaryMusclesSnapshot}
                    maxSecondary={3}
                  />
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {weIdx > 0 && (
                    <button
                      onClick={() => props.onMoveExercise(workout.id, we.id, true)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                      aria-label="Move exercise up"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                  )}
                  {weIdx < workout.exercises.length - 1 && (
                    <button
                      onClick={() => props.onMoveExercise(workout.id, we.id, false)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                      aria-label="Move exercise down"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => props.onRemoveExercise(workout.id, we.id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800"
                    aria-label="Remove exercise"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Quick options row: Execution Mode (Single-Arm vs Both-Arms / 1DB vs 2DB) + No Record toggle */}
              <div className="flex flex-wrap items-center gap-2">
                {isDb ? (
                  <button
                    onClick={() =>
                      props.onUpdateExerciseMeta(workout.id, we.id, {
                        loadTypeSnapshot:
                          we.loadTypeSnapshot === 'DUMBBELL_SINGLE'
                            ? 'DUMBBELL_COMBINED'
                            : 'DUMBBELL_SINGLE',
                      })
                    }
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-800 text-sky-300 border border-slate-700"
                  >
                    {we.loadTypeSnapshot === 'DUMBBELL_SINGLE'
                      ? '1 Dumbbell (tap to switch)'
                      : 'Combined 2 DBs (tap to switch)'}
                  </button>
                ) : !isBw && !isCardio ? (
                  <button
                    onClick={() =>
                      props.onUpdateExerciseMeta(workout.id, we.id, {
                        loadTypeSnapshot:
                          we.loadTypeSnapshot === 'UNILATERAL' ? 'STANDARD' : 'UNILATERAL',
                      })
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      we.loadTypeSnapshot === 'UNILATERAL'
                        ? 'bg-violet-500/20 border-violet-400/50 text-violet-200'
                        : 'bg-slate-800 border-slate-700 text-sky-300'
                    }`}
                  >
                    {we.loadTypeSnapshot === 'UNILATERAL'
                      ? 'Single Arm / L·R (tap: Both Arms)'
                      : 'Both Arms (tap: Single Arm L·R)'}
                  </button>
                ) : null}
                <button
                  onClick={() =>
                    props.onUpdateExerciseMeta(workout.id, we.id, {
                      hasNoPerformanceRecord: !we.hasNoPerformanceRecord,
                    })
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                    we.hasNoPerformanceRecord
                      ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  {we.hasNoPerformanceRecord ? 'Notes Only (No Record)' : 'Mark No Record'}
                </button>
              </div>

              {/* ESSENTIAL: Previous Workout Comparison Panel right above current sets */}
              <div className="rounded-xl bg-slate-950/90 border border-slate-800/90 p-3">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-400">
                    <History className="w-3.5 h-3.5" />
                    {comp.hasPreviousRecord && comp.previousWorkoutDateEpochDay !== null
                      ? `Previous · ${formatEpochDay(comp.previousWorkoutDateEpochDay)}`
                      : 'Previous Performance'}
                  </div>
                  {comp.volumeDeltaKg !== null && (
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-md tabular-nums ${
                        comp.volumeDeltaKg > 0
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : comp.volumeDeltaKg < 0
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      Vol {comp.volumeDeltaKg > 0 ? '+' : ''}
                      {formatWeight(comp.volumeDeltaKg)} kg
                      {comp.volumeDeltaPercent !== null &&
                        ` (${comp.volumeDeltaPercent > 0 ? '+' : ''}${Math.round(
                          comp.volumeDeltaPercent
                        )}%)`}
                    </span>
                  )}
                </div>

                {!comp.hasPreviousRecord ? (
                  <div className="text-xs text-slate-400">
                    First recorded performance for this exercise.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {comp.previousSetsFormatted.map((str, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-xs text-slate-200 tabular-nums"
                      >
                        <span className="text-slate-500 mr-1">S{i + 1}:</span>
                        {str}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Sets List */}
              {!we.hasNoPerformanceRecord && (
                <div className="space-y-2.5">
                  {we.sets.map((s, sIdx) => {
                    const sc = comp.setComparisons.find((c) => c.setNumber === s.setNumber);
                    const deltaBadge =
                      sc && sc.direction !== 'INCOMPLETE' && sc.direction !== 'NEW' ? (
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
                            sc.direction === 'IMPROVED'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : sc.direction === 'DECREASED'
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {sc.weightDeltaKg ? `${sc.weightDeltaKg > 0 ? '+' : ''}${formatWeight(sc.weightDeltaKg)}kg ` : ''}
                          {sc.repsDelta !== null && sc.repsDelta !== 0
                            ? `${sc.repsDelta > 0 ? '+' : ''}${sc.repsDelta}${isTimed ? 's' : 'r'}`
                            : sc.direction === 'MAINTAINED'
                            ? '= same'
                            : ''}
                        </span>
                      ) : null;

                    if (isCardio) {
                      const minsVal =
                        s.durationSeconds !== null && s.durationSeconds !== undefined
                          ? Math.round((s.durationSeconds / 60) * 100) / 100
                          : '';
                      const speedVal =
                        s.speedKmh !== null && s.speedKmh !== undefined
                          ? Math.round(fromKmh(s.speedKmh, speedUnit) * 100) / 100
                          : '';
                      const distVal =
                        s.distanceKm !== null && s.distanceKm !== undefined
                          ? Math.round(fromKm(s.distanceKm, distanceUnit) * 100) / 100
                          : '';
                      return (
                        <div
                          key={s.id}
                          className="rounded-xl bg-slate-950/75 border border-slate-800 p-2.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-6 h-6 rounded-lg bg-rose-500/20 text-rose-300 text-xs font-bold flex items-center justify-center tabular-nums shrink-0">
                                {s.setNumber}
                              </span>
                              <span className="text-xs font-semibold text-slate-300 truncate tabular-nums">
                                {formatSetSummary(s, we.loadTypeSnapshot, isTimed, cardioType, speedUnit, distanceUnit)}
                              </span>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              {sIdx > 0 && (
                                <button
                                  onClick={() => props.onReorderSet(workout.id, we.id, s.id, true)}
                                  className="p-1.5 text-slate-500 hover:text-white"
                                  aria-label="Move set up"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                onClick={() => props.onDuplicateSet(workout.id, we.id, s.id)}
                                className="p-1.5 text-slate-400 hover:text-white"
                                aria-label="Duplicate set"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => props.onDeleteSet(workout.id, we.id, s.id)}
                                className="p-1.5 text-slate-500 hover:text-rose-400"
                                aria-label="Delete set"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {cardioType === 'JUMP_ROPE' ? (
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <div className="text-[10px] font-medium text-slate-400 mb-1">Reps (Jumps)</div>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      props.onUpdateNormalSet(workout.id, we.id, s.id, {
                                        reps: Math.max(0, (s.reps ?? 0) - 10) || null,
                                      })
                                    }
                                    className="w-10 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-white shrink-0"
                                  >
                                    <Minus className="w-4 h-4" />
                                  </button>
                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    placeholder="reps"
                                    value={s.reps ?? ''}
                                    onChange={(e) =>
                                      props.onUpdateNormalSet(workout.id, we.id, s.id, {
                                        reps: e.target.value === '' ? null : Math.max(0, parseInt(e.target.value, 10)),
                                      })
                                    }
                                    className="w-full h-11 rounded-xl bg-slate-900 border border-slate-700 text-center text-base font-extrabold text-white tabular-nums focus:border-sky-500 focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      props.onUpdateNormalSet(workout.id, we.id, s.id, {
                                        reps: (s.reps ?? 0) + 10,
                                      })
                                    }
                                    className="w-10 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-white shrink-0"
                                  >
                                    <Plus className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] font-medium text-slate-400 mb-1">Time (Sec)</div>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      props.onUpdateNormalSet(workout.id, we.id, s.id, {
                                        durationSeconds: Math.max(0, (s.durationSeconds ?? 0) - 15) || null,
                                      })
                                    }
                                    className="w-10 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-white shrink-0"
                                  >
                                    <Minus className="w-4 h-4" />
                                  </button>
                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    placeholder="sec"
                                    value={s.durationSeconds ?? ''}
                                    onChange={(e) =>
                                      props.onUpdateNormalSet(workout.id, we.id, s.id, {
                                        durationSeconds:
                                          e.target.value === '' ? null : Math.max(0, parseInt(e.target.value, 10)),
                                      })
                                    }
                                    className="w-full h-11 rounded-xl bg-slate-900 border border-slate-700 text-center text-base font-extrabold text-white tabular-nums focus:border-sky-500 focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      props.onUpdateNormalSet(workout.id, we.id, s.id, {
                                        durationSeconds: (s.durationSeconds ?? 0) + 15,
                                      })
                                    }
                                    className="w-10 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-white shrink-0"
                                  >
                                    <Plus className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <div className="text-[10px] font-medium text-slate-400 mb-1">Time (min)</div>
                                <input
                                  type="number"
                                  step="0.5"
                                  inputMode="decimal"
                                  placeholder="min"
                                  value={minsVal}
                                  onChange={(e) =>
                                    props.onUpdateNormalSet(workout.id, we.id, s.id, {
                                      durationSeconds:
                                        e.target.value === ''
                                          ? null
                                          : Math.max(0, Math.round(parseFloat(e.target.value) * 60)),
                                    })
                                  }
                                  className="w-full h-11 rounded-xl bg-slate-900 border border-slate-700 text-center text-sm font-extrabold text-white tabular-nums focus:border-sky-500 focus:outline-none"
                                />
                              </div>
                              <div>
                                <div className="text-[10px] font-medium text-slate-400 mb-1">
                                  Speed ({speedUnitLabel(speedUnit)})
                                </div>
                                <input
                                  type="number"
                                  step="0.5"
                                  inputMode="decimal"
                                  placeholder={speedUnitLabel(speedUnit)}
                                  value={speedVal}
                                  onChange={(e) =>
                                    props.onUpdateNormalSet(workout.id, we.id, s.id, {
                                      speedKmh:
                                        e.target.value === ''
                                          ? null
                                          : toKmh(Math.max(0, parseFloat(e.target.value)), speedUnit),
                                    })
                                  }
                                  className="w-full h-11 rounded-xl bg-slate-900 border border-slate-700 text-center text-sm font-extrabold text-white tabular-nums focus:border-sky-500 focus:outline-none"
                                />
                              </div>
                              {cardioType === 'OUTDOOR_RUNNING' ? (
                                <div>
                                  <div className="text-[10px] font-medium text-slate-400 mb-1">
                                    Distance ({distanceUnitLabel(distanceUnit)})
                                  </div>
                                  <input
                                    type="number"
                                    step={distanceUnit === 'M' ? '100' : '0.1'}
                                    inputMode="decimal"
                                    placeholder={distanceUnitLabel(distanceUnit)}
                                    value={distVal}
                                    onChange={(e) =>
                                      props.onUpdateNormalSet(workout.id, we.id, s.id, {
                                        distanceKm:
                                          e.target.value === ''
                                            ? null
                                            : toKm(Math.max(0, parseFloat(e.target.value)), distanceUnit),
                                      })
                                    }
                                    className="w-full h-11 rounded-xl bg-slate-900 border border-slate-700 text-center text-sm font-extrabold text-white tabular-nums focus:border-sky-500 focus:outline-none"
                                  />
                                </div>
                              ) : (
                                <div>
                                  <div className="text-[10px] font-medium text-slate-400 mb-1">Incline (%)</div>
                                  <input
                                    type="number"
                                    step="0.5"
                                    inputMode="decimal"
                                    placeholder="%"
                                    value={s.inclinePercent ?? ''}
                                    onChange={(e) =>
                                      props.onUpdateNormalSet(workout.id, we.id, s.id, {
                                        inclinePercent:
                                          e.target.value === '' ? null : Math.max(0, parseFloat(e.target.value)),
                                      })
                                    }
                                    className="w-full h-11 rounded-xl bg-slate-900 border border-slate-700 text-center text-sm font-extrabold text-white tabular-nums focus:border-sky-500 focus:outline-none"
                                  />
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    }

                    if (s.setType === 'DROP_SET') {
                      return (
                        <div
                          key={s.id}
                          className="rounded-xl bg-amber-500/8 border border-amber-500/35 p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-300 text-xs font-bold flex items-center justify-center tabular-nums">
                                {s.setNumber}
                              </span>
                              <span className="text-xs font-bold text-amber-300 uppercase">
                                Drop Set
                              </span>
                              {deltaBadge}
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() =>
                                  setDropModal({
                                    weId: we.id,
                                    set: s,
                                    isBodyweight: isBw || s.setType === 'BODYWEIGHT',
                                    isTimed,
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-200 text-xs font-semibold"
                              >
                                Edit Stages
                              </button>
                              <button
                                onClick={() => props.onDuplicateSet(workout.id, we.id, s.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                                aria-label="Duplicate set"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => props.onDeleteSet(workout.id, we.id, s.id)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400"
                                aria-label="Delete set"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="text-sm font-bold text-white tabular-nums">
                            {formatSetSummary(s, we.loadTypeSnapshot, isTimed)}
                          </div>
                        </div>
                      );
                    }

                    const weightVal = isBw ? s.additionalWeightKg : s.weightKg;
                    const setWeight = (val: number | null) => {
                      if (isBw) {
                        props.onUpdateNormalSet(workout.id, we.id, s.id, {
                          additionalWeightKg: val,
                        });
                      } else {
                        props.onUpdateNormalSet(workout.id, we.id, s.id, { weightKg: val });
                      }
                    };

                    return (
                      <div
                        key={s.id}
                        className="rounded-xl bg-slate-950/75 border border-slate-800 p-2.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-lg bg-slate-800 text-slate-200 text-xs font-bold flex items-center justify-center tabular-nums">
                              {s.setNumber}
                            </span>
                            <button
                              onClick={() =>
                                props.onUpdateNormalSet(workout.id, we.id, s.id, {
                                  setType: s.setType === 'WARMUP' ? (isBw ? 'BODYWEIGHT' : 'NORMAL') : 'WARMUP',
                                })
                              }
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                s.setType === 'WARMUP'
                                  ? 'bg-violet-500/20 text-violet-300'
                                  : 'bg-slate-800/80 text-slate-400'
                              }`}
                            >
                              {s.setType === 'WARMUP' ? 'Warmup' : isBw ? 'BW' : 'Normal'}
                            </button>
                            {deltaBadge}
                          </div>

                          <div className="flex items-center gap-0.5">
                            <button
                              onClick={() =>
                                setDropModal({
                                  weId: we.id,
                                  set: s,
                                  isBodyweight: isBw || s.setType === 'BODYWEIGHT',
                                  isTimed,
                                })
                              }
                              className="px-2 py-1 rounded-lg text-[11px] font-semibold text-amber-300/90 hover:bg-slate-800"
                              title="Convert to Drop Set"
                            >
                              Drop
                            </button>
                            {sIdx > 0 && (
                              <button
                                onClick={() => props.onReorderSet(workout.id, we.id, s.id, true)}
                                className="p-1.5 text-slate-500 hover:text-white"
                                aria-label="Move set up"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => props.onDuplicateSet(workout.id, we.id, s.id)}
                              className="p-1.5 text-slate-400 hover:text-white"
                              aria-label="Duplicate set"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => props.onDeleteSet(workout.id, we.id, s.id)}
                              className="p-1.5 text-slate-500 hover:text-rose-400"
                              aria-label="Delete set"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* One-handed gym input row: large touch targets */}
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <div className="text-[10px] font-medium text-slate-400 mb-1">
                              {isBw
                                ? '+Extra Weight (kg)'
                                : we.loadTypeSnapshot === 'DUMBBELL_SINGLE'
                                ? 'Weight (kg / db)'
                                : we.loadTypeSnapshot === 'UNILATERAL'
                                ? 'Weight (kg / side)'
                                : 'Weight (kg)'}
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setWeight(Math.max(0, (weightVal ?? 0) - inc))}
                                className="w-10 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 flex items-center justify-center text-white shrink-0"
                                aria-label="Decrease weight"
                              >
                                <Minus className="w-4 h-4" />
                              </button>
                              <input
                                type="number"
                                step="0.5"
                                inputMode="decimal"
                                placeholder={isBw ? '0' : 'kg'}
                                value={weightVal ?? ''}
                                onChange={(e) =>
                                  setWeight(
                                    e.target.value === '' ? null : Math.max(0, parseFloat(e.target.value))
                                  )
                                }
                                className="w-full h-11 rounded-xl bg-slate-900 border border-slate-700 text-center text-base font-extrabold text-white tabular-nums focus:border-sky-500 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => setWeight((weightVal ?? 0) + inc)}
                                className="w-10 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 flex items-center justify-center text-white shrink-0"
                                aria-label="Increase weight"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          <div>
                            <div className="text-[10px] font-medium text-slate-400 mb-1">
                              {isTimed ? 'Sec' : 'Reps'}
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  props.onUpdateNormalSet(workout.id, we.id, s.id, {
                                    reps: Math.max(0, (s.reps ?? 0) - 1),
                                  })
                                }
                                className="w-10 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 flex items-center justify-center text-white shrink-0"
                                aria-label={isTimed ? 'Decrease seconds' : 'Decrease reps'}
                              >
                                <Minus className="w-4 h-4" />
                              </button>
                              <input
                                type="number"
                                inputMode="numeric"
                                placeholder={isTimed ? 'sec' : 'reps'}
                                value={s.reps ?? ''}
                                onChange={(e) =>
                                  props.onUpdateNormalSet(workout.id, we.id, s.id, {
                                    reps:
                                      e.target.value === ''
                                        ? null
                                        : Math.max(0, parseInt(e.target.value, 10)),
                                  })
                                }
                                className="w-full h-11 rounded-xl bg-slate-900 border border-slate-700 text-center text-base font-extrabold text-white tabular-nums focus:border-sky-500 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  props.onUpdateNormalSet(workout.id, we.id, s.id, {
                                    reps: (s.reps ?? 0) + 1,
                                  })
                                }
                                className="w-10 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 flex items-center justify-center text-white shrink-0"
                                aria-label="Increase reps"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* 1-tap Add Set / Add Drop Set */}
                  <div className={`grid ${isCardio ? 'grid-cols-1' : 'grid-cols-2'} gap-2 pt-0.5`}>
                    <button
                      onClick={() => props.onAddQuickSet(workout.id, we.id, false)}
                      className="py-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 active:scale-[0.98] border border-sky-500/35 text-sky-300 font-bold text-xs flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" /> {isCardio && cardioType !== 'JUMP_ROPE' ? 'Add Interval / Set' : 'Add Set'}
                    </button>
                    {!isCardio && (
                      <button
                        onClick={() => props.onAddQuickSet(workout.id, we.id, true)}
                        className="py-2.5 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 active:scale-[0.98] border border-amber-500/30 text-amber-300 font-bold text-xs flex items-center justify-center gap-1.5"
                      >
                        <Layers className="w-4 h-4" /> Add Drop Set
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Exercise Notes */}
              <input
                type="text"
                value={we.notes}
                onChange={(e) =>
                  props.onUpdateExerciseMeta(workout.id, we.id, { notes: e.target.value })
                }
                placeholder="Exercise note (form cue, machine seat height...)"
                className="w-full rounded-xl bg-slate-950/70 border border-slate-800 px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
          );
        })
      )}

      {/* Add Exercise CTA */}
      <button
        onClick={() => setPickerOpen(true)}
        className="w-full py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-sky-500/40 text-sky-300 font-bold text-sm flex items-center justify-center gap-2"
      >
        <Plus className="w-5 h-5" /> Add Exercise
      </button>

      {/* Workout Notes */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5">
        <label className="text-xs font-semibold text-slate-400 block mb-1.5">
          Workout Notes
        </label>
        <textarea
          rows={2}
          value={workout.notes}
          onChange={(e) => props.onUpdateWorkoutNotes(workout.id, e.target.value)}
          placeholder="Energy level, recovery, session summary..."
          className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
        />
      </div>

      {/* Modals */}
      <ExercisePickerModal
        open={pickerOpen}
        defaultCategory={workout.category}
        exercises={state.exercises}
        onClose={() => setPickerOpen(false)}
        onSelect={(ex) => props.onAddExercise(workout.id, ex)}
        onCreate={props.onCreateExercise}
      />

      <DropSetModal
        set={dropModal?.set ?? null}
        weightIncrement={inc}
        isBodyweight={dropModal?.isBodyweight ?? false}
        isTimed={dropModal?.isTimed ?? false}
        onClose={() => setDropModal(null)}
        onSave={(stages, notes) => {
          if (dropModal) {
            props.onSaveDropSetStages(workout.id, dropModal.weId, dropModal.set.id, stages, notes);
          }
        }}
      />
    </div>
  );
};
