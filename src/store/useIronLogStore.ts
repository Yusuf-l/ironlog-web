import { useCallback, useEffect, useRef, useState } from 'react';
import { applyBackupRestore, AndroidCompatibleBackupPayload } from '../data/backupExport';
import {
  createInitialEmptyState,
  loadIronLogState,
  loadLocalStorageStateSync,
  requestPersistentStorage,
  saveIronLogState,
} from '../db/storage';
import { computeAllPersonalRecords, detectCardioType, diffNewPersonalRecords } from '../domain/engines';
import {
  AchievedPrAlert,
  CATEGORY_META,
  DropSetStage,
  DumbbellVolumeMode,
  EquipmentType,
  Exercise,
  ExerciseLoadType,
  ExerciseSet,
  ImportConflictPolicy,
  IronLogState,
  MuscleGroup,
  SetType,
  TargetMuscle,
  Workout,
  WorkoutCategory,
  WorkoutExercise,
  WorkoutPlan,
  defaultMusclesForGroup,
  normalizeExerciseName,
  todayEpochDay,
} from '../types/models';

export interface DropStageDraft {
  weightKg: number | null;
  reps: number | null;
}

export function useIronLogStore() {
  const [state, setState] = useState<IronLogState>(
    () => loadLocalStorageStateSync() ?? createInitialEmptyState()
  );
  const [loaded, setLoaded] = useState(true);
  const [prAlerts, setPrAlerts] = useState<AchievedPrAlert[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    requestPersistentStorage();
    loadIronLogState()
      .then((s) => {
        setState(s);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  const commit = useCallback((updater: (prev: IronLogState) => IronLogState) => {
    setState((prev) => {
      const next = updater(prev);
      saveIronLogState(next);
      return next;
    });
  }, []);

  const findPreviousExerciseRecord = useCallback(
    (s: IronLogState, exerciseId: number | null, name: string, excludeWorkoutId: number) => {
      const curr = s.workouts.find((w) => w.id === excludeWorkoutId);
      const norm = normalizeExerciseName(name);
      const prior = s.workouts
        .filter(
          (w) =>
            w.status === 'COMPLETED' &&
            w.id !== excludeWorkoutId &&
            (!curr ||
              w.dateEpochDay < curr.dateEpochDay ||
              (w.dateEpochDay === curr.dateEpochDay && w.startedAtMillis < curr.startedAtMillis))
        )
        .sort((a, b) => b.dateEpochDay - a.dateEpochDay || b.startedAtMillis - a.startedAtMillis);

      for (const w of prior) {
        const found = w.exercises.find(
          (we) =>
            (exerciseId !== null && we.exerciseId === exerciseId) ||
            normalizeExerciseName(we.exerciseNameSnapshot) === norm
        );
        if (found) return { workoutDateEpochDay: w.dateEpochDay, exercise: found };
      }
      return null;
    },
    []
  );

  const startWorkoutFromPlan = useCallback(
    (plan: WorkoutPlan): number => {
      let createdId = 0;
      commit((prev) => {
        let nextId = prev.nextId;
        const now = Date.now();
        const wId = nextId++;
        createdId = wId;

        const exMap = new Map(prev.exercises.map((e) => [e.id, e]));
        const plannedExercises: WorkoutExercise[] = [];
        plan.exerciseIds.forEach((eid, idx) => {
          const ex = exMap.get(eid);
          if (!ex) return;
          const prevRec = findPreviousExerciseRecord(prev, ex.id, ex.name, wId);
          const firstPrevSet = prevRec?.exercise.sets[0];
          const weId = nextId++;
          const firstSetId = nextId++;
          const suggestedSet: ExerciseSet = firstPrevSet
            ? {
                ...firstPrevSet,
                id: firstSetId,
                workoutExerciseId: weId,
                setNumber: 1,
                isCompleted: true,
                createdAt: now,
                stages: firstPrevSet.stages.map((st) => ({ ...st, id: nextId++, setId: firstSetId })),
              }
            : {
                id: firstSetId,
                workoutExerciseId: weId,
                setNumber: 1,
                setType: ex.loadType === 'BODYWEIGHT' ? 'BODYWEIGHT' : 'NORMAL',
                weightKg: ex.loadType === 'BODYWEIGHT' ? null : 0,
                additionalWeightKg: null,
                reps: 10,
                isApproximate: false,
                isCompleted: true,
                notes: '',
                createdAt: now,
                stages: [],
              };

          plannedExercises.push({
            id: weId,
            workoutId: wId,
            exerciseId: ex.id,
            exerciseNameSnapshot: ex.name,
            muscleGroupSnapshot: ex.muscleGroup,
            equipmentSnapshot: ex.equipment,
            loadTypeSnapshot: ex.loadType,
            orderIndex: idx,
            notes: '',
            hasNoPerformanceRecord: false,
            primaryMusclesSnapshot: [...ex.primaryMuscles],
            secondaryMusclesSnapshot: [...ex.secondaryMuscles],
            sets: [suggestedSet],
          });
        });

        const workout: Workout = {
          id: wId,
          dateEpochDay: todayEpochDay(),
          startedAtMillis: now,
          finishedAtMillis: null,
          category: plan.category,
          customSplitLabel: plan.customSplitLabel,
          status: 'IN_PROGRESS',
          notes: `Plan: ${plan.name}`,
          createdAt: now,
          updatedAt: now,
          exercises: plannedExercises,
        };
        return { ...prev, workouts: [workout, ...prev.workouts], nextId };
      });
      showToast(`Started plan: ${plan.name}`);
      return createdId;
    },
    [commit, findPreviousExerciseRecord, showToast]
  );

  const createWorkoutPlan = useCallback(
    (input: {
      name: string;
      category: WorkoutCategory;
      customSplitLabel?: string;
      exerciseIds: number[];
      notes?: string;
    }) => {
      const cleaned = input.name.trim();
      if (!cleaned) return;
      commit((prev) => {
        const now = Date.now();
        const plan: WorkoutPlan = {
          id: prev.nextId,
          name: cleaned,
          category: input.category,
          customSplitLabel: input.customSplitLabel?.trim() || undefined,
          exerciseIds: [...input.exerciseIds],
          notes: input.notes?.trim() ?? '',
          createdAt: now,
          updatedAt: now,
        };
        return { ...prev, workoutPlans: [plan, ...(prev.workoutPlans ?? [])], nextId: prev.nextId + 1 };
      });
      showToast(`Saved plan "${cleaned}"`);
    },
    [commit, showToast]
  );

  const updateWorkoutPlan = useCallback(
    (plan: WorkoutPlan) => {
      commit((prev) => ({
        ...prev,
        workoutPlans: (prev.workoutPlans ?? []).map((p) =>
          p.id === plan.id ? { ...plan, updatedAt: Date.now() } : p
        ),
      }));
      showToast(`Updated plan "${plan.name}"`);
    },
    [commit, showToast]
  );

  const deleteWorkoutPlan = useCallback(
    (planId: number) => {
      commit((prev) => ({
        ...prev,
        workoutPlans: (prev.workoutPlans ?? []).filter((p) => p.id !== planId),
      }));
      showToast('Workout plan deleted');
    },
    [commit, showToast]
  );

  const startWorkout = useCallback(
    (category: WorkoutCategory, prefillFromLast: boolean): number => {
      let createdId = 0;
      commit((prev) => {
        let nextId = prev.nextId;
        const now = Date.now();
        const wId = nextId++;
        createdId = wId;

        const prefilledExercises: WorkoutExercise[] = [];
        if (prefillFromLast) {
          const prevSame = [...prev.workouts]
            .filter((w) => w.status === 'COMPLETED' && w.category === category)
            .sort((a, b) => b.dateEpochDay - a.dateEpochDay || b.startedAtMillis - a.startedAtMillis)[0];
          if (prevSame) {
            prevSame.exercises.forEach((pe, idx) => {
              prefilledExercises.push({
                ...pe,
                id: nextId++,
                workoutId: wId,
                orderIndex: idx,
                notes: '',
                hasNoPerformanceRecord: false,
                sets: [],
              });
            });
          }
        }

        const workout: Workout = {
          id: wId,
          dateEpochDay: todayEpochDay(),
          startedAtMillis: now,
          finishedAtMillis: null,
          category,
          status: 'IN_PROGRESS',
          notes: '',
          createdAt: now,
          updatedAt: now,
          exercises: prefilledExercises,
        };
        return { ...prev, workouts: [workout, ...prev.workouts], nextId };
      });
      showToast(`Started ${CATEGORY_META[category].label} workout`);
      return createdId;
    },
    [commit, showToast]
  );

  const addExerciseToWorkout = useCallback(
    (workoutId: number, exercise: Exercise) => {
      commit((prev) => {
        let nextId = prev.nextId;
        const prevRec = findPreviousExerciseRecord(prev, exercise.id, exercise.name, workoutId);
        const firstPrevSet = prevRec?.exercise.sets[0];
        const weId = nextId++;
        const firstSetId = nextId++;

        const cardioType = detectCardioType(exercise.name, exercise.category);
        const suggestedSet: ExerciseSet = firstPrevSet
          ? {
              ...firstPrevSet,
              id: firstSetId,
              workoutExerciseId: weId,
              setNumber: 1,
              isCompleted: true,
              createdAt: Date.now(),
              stages: firstPrevSet.stages.map((st) => ({ ...st, id: nextId++, setId: firstSetId })),
            }
          : cardioType === 'INDOOR_RUNNING'
          ? {
              id: firstSetId,
              workoutExerciseId: weId,
              setNumber: 1,
              setType: 'NORMAL',
              weightKg: null,
              additionalWeightKg: null,
              reps: null,
              durationSeconds: 20 * 60,
              speedKmh: 8,
              inclinePercent: 1,
              distanceKm: null,
              isApproximate: false,
              isCompleted: true,
              notes: '',
              createdAt: Date.now(),
              stages: [],
            }
          : cardioType === 'OUTDOOR_RUNNING'
          ? {
              id: firstSetId,
              workoutExerciseId: weId,
              setNumber: 1,
              setType: 'NORMAL',
              weightKg: null,
              additionalWeightKg: null,
              reps: null,
              durationSeconds: 20 * 60,
              speedKmh: 9,
              inclinePercent: null,
              distanceKm: 3,
              isApproximate: false,
              isCompleted: true,
              notes: '',
              createdAt: Date.now(),
              stages: [],
            }
          : cardioType === 'JUMP_ROPE'
          ? {
              id: firstSetId,
              workoutExerciseId: weId,
              setNumber: 1,
              setType: 'BODYWEIGHT',
              weightKg: null,
              additionalWeightKg: null,
              reps: 100,
              durationSeconds: 60,
              speedKmh: null,
              inclinePercent: null,
              distanceKm: null,
              isApproximate: false,
              isCompleted: true,
              notes: '',
              createdAt: Date.now(),
              stages: [],
            }
          : cardioType === 'GENERAL_CARDIO'
          ? {
              id: firstSetId,
              workoutExerciseId: weId,
              setNumber: 1,
              setType: 'NORMAL',
              weightKg: null,
              additionalWeightKg: null,
              reps: null,
              durationSeconds: 15 * 60,
              speedKmh: null,
              inclinePercent: null,
              distanceKm: null,
              isApproximate: false,
              isCompleted: true,
              notes: '',
              createdAt: Date.now(),
              stages: [],
            }
          : {
              id: firstSetId,
              workoutExerciseId: weId,
              setNumber: 1,
              setType: exercise.loadType === 'BODYWEIGHT' ? 'BODYWEIGHT' : 'NORMAL',
              weightKg: exercise.loadType === 'BODYWEIGHT' ? null : 0,
              additionalWeightKg: null,
              reps: 10,
              isApproximate: false,
              isCompleted: true,
              notes: '',
              createdAt: Date.now(),
              stages: [],
            };

        const workouts = prev.workouts.map((w) => {
          if (w.id !== workoutId) return w;
          const we: WorkoutExercise = {
            id: weId,
            workoutId,
            exerciseId: exercise.id,
            exerciseNameSnapshot: exercise.name,
            muscleGroupSnapshot: exercise.muscleGroup,
            equipmentSnapshot: exercise.equipment,
            loadTypeSnapshot: exercise.loadType,
            orderIndex: w.exercises.length,
            notes: '',
            hasNoPerformanceRecord: false,
            primaryMusclesSnapshot: [...exercise.primaryMuscles],
            secondaryMusclesSnapshot: [...exercise.secondaryMuscles],
            sets: [suggestedSet],
          };
          return { ...w, updatedAt: Date.now(), exercises: [...w.exercises, we] };
        });
        const prs = computeAllPersonalRecords(
          workouts,
          prev.settings.dumbbellVolumeMode,
          prev.settings.bodyweightKg
        );
        return { ...prev, workouts, personalRecords: prs, nextId };
      });
    },
    [commit, findPreviousExerciseRecord]
  );

  const createExercise = useCallback(
    (input: {
      name: string;
      muscleGroup: MuscleGroup;
      equipment: EquipmentType;
      category: WorkoutCategory;
      loadType: ExerciseLoadType;
      primaryMuscles: TargetMuscle[];
      secondaryMuscles: TargetMuscle[];
    }): Exercise | null => {
      const cleaned = input.name.trim();
      if (!cleaned) return null;
      const norm = normalizeExerciseName(cleaned);
      const existing = state.exercises.find((e) => e.normalizedName === norm && e.category === input.category && !e.isArchived);
      if (existing) {
        showToast(`${existing.name} already exists in this split`);
        return existing;
      }
      let created: Exercise | null = null;
      commit((prev) => {
        const nextId = prev.nextId + 1;
        const primary = input.primaryMuscles.length ? input.primaryMuscles : defaultMusclesForGroup(input.muscleGroup);
        const secondary = input.secondaryMuscles.filter((m) => !primary.includes(m));
        created = {
          id: prev.nextId,
          name: cleaned,
          normalizedName: norm,
          muscleGroup: input.muscleGroup,
          equipment: input.equipment,
          category: input.category,
          loadType: input.loadType,
          isCustom: true,
          isArchived: false,
          notes: '',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          primaryMuscles: primary,
          secondaryMuscles: secondary,
        };
        return { ...prev, exercises: [...prev.exercises, created], nextId };
      });
      showToast(`Added ${cleaned}`);
      return created;
    },
    [commit, showToast, state.exercises]
  );

  const updateExercise = useCallback(
    (updated: Exercise) => {
      commit((prev) => {
        const exercises = prev.exercises.map((e) =>
          e.id === updated.id
            ? {
                ...updated,
                normalizedName: normalizeExerciseName(updated.name),
                primaryMuscles: updated.primaryMuscles.length
                  ? updated.primaryMuscles
                  : defaultMusclesForGroup(updated.muscleGroup),
                secondaryMuscles: updated.secondaryMuscles.filter((m) => !updated.primaryMuscles.includes(m)),
                updatedAt: Date.now(),
              }
            : e
        );
        return { ...prev, exercises };
      });
      showToast(`Updated ${updated.name} (past workouts preserved)`);
    },
    [commit, showToast]
  );

  const archiveExercise = useCallback(
    (exerciseId: number) => {
      commit((prev) => ({
        ...prev,
        exercises: prev.exercises.map((e) => (e.id === exerciseId ? { ...e, isArchived: true } : e)),
      }));
      showToast('Exercise archived (history intact)');
    },
    [commit, showToast]
  );

  const mutateWorkout = useCallback(
    (workoutId: number, fn: (w: Workout, alloc: () => number, prev: IronLogState) => Workout) => {
      commit((prev) => {
        let nextId = prev.nextId;
        const alloc = () => nextId++;
        const workouts = prev.workouts.map((w) => (w.id === workoutId ? fn(w, alloc, prev) : w));
        const prs = computeAllPersonalRecords(
          workouts,
          prev.settings.dumbbellVolumeMode,
          prev.settings.bodyweightKg
        );
        return { ...prev, workouts, personalRecords: prs, nextId };
      });
    },
    [commit]
  );

  const addQuickSet = useCallback(
    (workoutId: number, weId: number, asDropSet = false) => {
      mutateWorkout(workoutId, (w, alloc, prev) => ({
        ...w,
        updatedAt: Date.now(),
        exercises: w.exercises.map((we) => {
          if (we.id !== weId) return we;
          const nextNum = we.sets.length + 1;
          const prevRec = findPreviousExerciseRecord(prev, we.exerciseId, we.exerciseNameSnapshot, workoutId);
          const matchingPrev = prevRec?.exercise.sets[nextNum - 1];
          const lastCurr = we.sets[we.sets.length - 1];
          const newSetId = alloc();

          let newSet: ExerciseSet;
          if (asDropSet) {
            const isBw = we.loadTypeSnapshot === 'BODYWEIGHT';
            const baseW = isBw
              ? lastCurr?.additionalWeightKg ?? matchingPrev?.additionalWeightKg ?? 0
              : lastCurr?.weightKg ?? matchingPrev?.weightKg ?? 20;
            const baseR = lastCurr?.reps ?? matchingPrev?.reps ?? 10;
            const dropW = isBw ? Math.max(0, baseW - 10) : Math.max(2.5, baseW - 10);
            newSet = {
              id: newSetId,
              workoutExerciseId: weId,
              setNumber: nextNum,
              setType: 'DROP_SET',
              weightKg: isBw ? null : baseW,
              additionalWeightKg: isBw ? (baseW > 0 ? baseW : null) : null,
              reps: baseR,
              isApproximate: false,
              isCompleted: true,
              notes: '',
              createdAt: Date.now(),
              stages: [
                { id: alloc(), setId: newSetId, stageOrder: 1, weightKg: baseW, reps: baseR, isApproximate: false },
                { id: alloc(), setId: newSetId, stageOrder: 2, weightKg: dropW, reps: 8, isApproximate: false },
              ],
            };
          } else if (matchingPrev && we.sets.length < (prevRec?.exercise.sets.length ?? 0)) {
            newSet = {
              ...matchingPrev,
              id: newSetId,
              workoutExerciseId: weId,
              setNumber: nextNum,
              isCompleted: true,
              createdAt: Date.now(),
              stages: matchingPrev.stages.map((st) => ({ ...st, id: alloc(), setId: newSetId })),
            };
          } else if (lastCurr) {
            newSet = {
              ...lastCurr,
              id: newSetId,
              workoutExerciseId: weId,
              setNumber: nextNum,
              isCompleted: true,
              createdAt: Date.now(),
              stages: lastCurr.stages.map((st) => ({ ...st, id: alloc(), setId: newSetId })),
            };
          } else {
            const cardioType = detectCardioType(we.exerciseNameSnapshot, w.category);
            newSet =
              cardioType === 'INDOOR_RUNNING'
                ? {
                    id: newSetId,
                    workoutExerciseId: weId,
                    setNumber: nextNum,
                    setType: 'NORMAL',
                    weightKg: null,
                    additionalWeightKg: null,
                    reps: null,
                    durationSeconds: 20 * 60,
                    speedKmh: 8,
                    inclinePercent: 1,
                    distanceKm: null,
                    isApproximate: false,
                    isCompleted: true,
                    notes: '',
                    createdAt: Date.now(),
                    stages: [],
                  }
                : cardioType === 'OUTDOOR_RUNNING'
                ? {
                    id: newSetId,
                    workoutExerciseId: weId,
                    setNumber: nextNum,
                    setType: 'NORMAL',
                    weightKg: null,
                    additionalWeightKg: null,
                    reps: null,
                    durationSeconds: 20 * 60,
                    speedKmh: 9,
                    inclinePercent: null,
                    distanceKm: 3,
                    isApproximate: false,
                    isCompleted: true,
                    notes: '',
                    createdAt: Date.now(),
                    stages: [],
                  }
                : cardioType === 'JUMP_ROPE'
                ? {
                    id: newSetId,
                    workoutExerciseId: weId,
                    setNumber: nextNum,
                    setType: 'BODYWEIGHT',
                    weightKg: null,
                    additionalWeightKg: null,
                    reps: 100,
                    durationSeconds: 60,
                    speedKmh: null,
                    inclinePercent: null,
                    distanceKm: null,
                    isApproximate: false,
                    isCompleted: true,
                    notes: '',
                    createdAt: Date.now(),
                    stages: [],
                  }
                : {
                    id: newSetId,
                    workoutExerciseId: weId,
                    setNumber: nextNum,
                    setType: we.loadTypeSnapshot === 'BODYWEIGHT' ? 'BODYWEIGHT' : 'NORMAL',
                    weightKg: we.loadTypeSnapshot === 'BODYWEIGHT' ? null : 20,
                    additionalWeightKg: null,
                    reps: 10,
                    isApproximate: false,
                    isCompleted: true,
                    notes: '',
                    createdAt: Date.now(),
                    stages: [],
                  };
          }

          return { ...we, hasNoPerformanceRecord: false, sets: [...we.sets, newSet] };
        }),
      }));
    },
    [findPreviousExerciseRecord, mutateWorkout]
  );

  const duplicateSet = useCallback(
    (workoutId: number, weId: number, setId: number) => {
      mutateWorkout(workoutId, (w, alloc) => ({
        ...w,
        updatedAt: Date.now(),
        exercises: w.exercises.map((we) => {
          if (we.id !== weId) return we;
          const src = we.sets.find((s) => s.id === setId);
          if (!src) return we;
          const newId = alloc();
          const copy: ExerciseSet = {
            ...src,
            id: newId,
            setNumber: we.sets.length + 1,
            createdAt: Date.now(),
            stages: src.stages.map((st) => ({ ...st, id: alloc(), setId: newId })),
          };
          return { ...we, sets: [...we.sets, copy] };
        }),
      }));
    },
    [mutateWorkout]
  );

  const updateNormalSet = useCallback(
    (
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
    ) => {
      mutateWorkout(workoutId, (w) => ({
        ...w,
        updatedAt: Date.now(),
        exercises: w.exercises.map((we) =>
          we.id !== weId
            ? we
            : {
                ...we,
                sets: we.sets.map((s) =>
                  s.id !== setId
                    ? s
                    : { ...s, ...patch, stages: patch.setType && patch.setType !== 'DROP_SET' ? [] : s.stages }
                ),
              }
        ),
      }));
    },
    [mutateWorkout]
  );

  const saveDropSetStages = useCallback(
    (workoutId: number, weId: number, setId: number, stages: DropStageDraft[], notes: string) => {
      mutateWorkout(workoutId, (w, alloc) => ({
        ...w,
        updatedAt: Date.now(),
        exercises: w.exercises.map((we) =>
          we.id !== weId
            ? we
            : {
                ...we,
                sets: we.sets.map((s) => {
                  if (s.id !== setId) return s;
                  const isBw = we.loadTypeSnapshot === 'BODYWEIGHT';
                  const clean =
                    stages.length > 0
                      ? stages
                      : [{ weightKg: isBw ? s.additionalWeightKg : s.weightKg, reps: s.reps }];
                  const first = clean[0];
                  const isDrop = clean.length > 1;
                  const nextStages: DropSetStage[] = isDrop
                    ? clean.map((st, idx) => ({
                        id: alloc(),
                        setId,
                        stageOrder: idx + 1,
                        weightKg: isBw ? Math.max(0, st.weightKg ?? 0) : st.weightKg,
                        reps: st.reps,
                        isApproximate: false,
                      }))
                    : [];
                  return {
                    ...s,
                    setType: isDrop ? 'DROP_SET' : isBw ? 'BODYWEIGHT' : 'NORMAL',
                    weightKg: isBw ? null : first.weightKg,
                    additionalWeightKg: isBw
                      ? first.weightKg !== null && first.weightKg > 0
                        ? first.weightKg
                        : null
                      : s.additionalWeightKg,
                    reps: first.reps,
                    notes,
                    stages: nextStages,
                  };
                }),
              }
        ),
      }));
    },
    [mutateWorkout]
  );

  const deleteSet = useCallback(
    (workoutId: number, weId: number, setId: number) => {
      mutateWorkout(workoutId, (w) => ({
        ...w,
        updatedAt: Date.now(),
        exercises: w.exercises.map((we) =>
          we.id !== weId
            ? we
            : { ...we, sets: we.sets.filter((s) => s.id !== setId).map((s, i) => ({ ...s, setNumber: i + 1 })) }
        ),
      }));
    },
    [mutateWorkout]
  );

  const reorderSet = useCallback(
    (workoutId: number, weId: number, setId: number, moveUp: boolean) => {
      mutateWorkout(workoutId, (w) => ({
        ...w,
        updatedAt: Date.now(),
        exercises: w.exercises.map((we) => {
          if (we.id !== weId) return we;
          const arr = [...we.sets];
          const idx = arr.findIndex((s) => s.id === setId);
          const target = moveUp ? idx - 1 : idx + 1;
          if (idx < 0 || target < 0 || target >= arr.length) return we;
          const [moved] = arr.splice(idx, 1);
          arr.splice(target, 0, moved);
          return { ...we, sets: arr.map((s, i) => ({ ...s, setNumber: i + 1 })) };
        }),
      }));
    },
    [mutateWorkout]
  );

  const updateWorkoutExerciseMeta = useCallback(
    (
      workoutId: number,
      weId: number,
      patch: Partial<Pick<WorkoutExercise, 'notes' | 'hasNoPerformanceRecord' | 'loadTypeSnapshot'>>
    ) => {
      mutateWorkout(workoutId, (w) => ({
        ...w,
        updatedAt: Date.now(),
        exercises: w.exercises.map((we) => (we.id === weId ? { ...we, ...patch } : we)),
      }));
    },
    [mutateWorkout]
  );

  const removeExerciseFromWorkout = useCallback(
    (workoutId: number, weId: number) => {
      mutateWorkout(workoutId, (w) => ({
        ...w,
        updatedAt: Date.now(),
        exercises: w.exercises.filter((we) => we.id !== weId).map((we, i) => ({ ...we, orderIndex: i })),
      }));
    },
    [mutateWorkout]
  );

  const moveExerciseInWorkout = useCallback(
    (workoutId: number, weId: number, moveUp: boolean) => {
      mutateWorkout(workoutId, (w) => {
        const arr = [...w.exercises];
        const idx = arr.findIndex((we) => we.id === weId);
        const target = moveUp ? idx - 1 : idx + 1;
        if (idx < 0 || target < 0 || target >= arr.length) return w;
        const [moved] = arr.splice(idx, 1);
        arr.splice(target, 0, moved);
        return { ...w, updatedAt: Date.now(), exercises: arr.map((we, i) => ({ ...we, orderIndex: i })) };
      });
    },
    [mutateWorkout]
  );

  const updateWorkoutNotes = useCallback(
    (workoutId: number, notes: string) => {
      mutateWorkout(workoutId, (w) => ({ ...w, notes, updatedAt: Date.now() }));
    },
    [mutateWorkout]
  );

  const finishWorkout = useCallback(
    (workoutId: number) => {
      let newAlerts: AchievedPrAlert[] = [];
      commit((prev) => {
        const now = Date.now();
        const workouts = prev.workouts.map((w) =>
          w.id === workoutId ? { ...w, status: 'COMPLETED' as const, finishedAtMillis: w.finishedAtMillis ?? now, updatedAt: now } : w
        );
        const updatedPrs = computeAllPersonalRecords(
          workouts,
          prev.settings.dumbbellVolumeMode,
          prev.settings.bodyweightKg
        );
        newAlerts = diffNewPersonalRecords(prev.personalRecords, updatedPrs, workoutId);
        return { ...prev, workouts, personalRecords: updatedPrs };
      });
      if (newAlerts.length > 0) setPrAlerts(newAlerts);
      else showToast('Workout saved!');
    },
    [commit, showToast]
  );

  const deleteWorkout = useCallback(
    (workoutId: number) => {
      commit((prev) => {
        const workouts = prev.workouts.filter((w) => w.id !== workoutId);
        const prs = computeAllPersonalRecords(
          workouts,
          prev.settings.dumbbellVolumeMode,
          prev.settings.bodyweightKg
        );
        return { ...prev, workouts, personalRecords: prs };
      });
      showToast('Workout deleted');
    },
    [commit, showToast]
  );

  const updateSettings = useCallback(
    (patch: Partial<IronLogState['settings']>) => {
      commit((prev) => {
        const nextSettings = { ...prev.settings, ...patch };
        const prs =
          patch.dumbbellVolumeMode !== undefined || patch.bodyweightKg !== undefined
            ? computeAllPersonalRecords(
                prev.workouts,
                nextSettings.dumbbellVolumeMode,
                nextSettings.bodyweightKg
              )
            : prev.personalRecords;
        return { ...prev, settings: nextSettings, personalRecords: prs };
      });
    },
    [commit]
  );

  const restoreFromBackup = useCallback(
    (payload: AndroidCompatibleBackupPayload, policy: ImportConflictPolicy) => {
      let msg = '';
      commit((prev) => {
        const res = applyBackupRestore(payload, prev, policy);
        msg = res.summary;
        return res.nextState;
      });
      showToast(msg);
    },
    [commit, showToast]
  );

  return {
    state,
    loaded,
    toast,
    prAlerts,
    dismissPrAlerts: () => setPrAlerts([]),
    showToast,
    findPreviousExerciseRecord,
    startWorkout,
    startWorkoutFromPlan,
    createWorkoutPlan,
    updateWorkoutPlan,
    deleteWorkoutPlan,
    addExerciseToWorkout,
    createExercise,
    updateExercise,
    archiveExercise,
    addQuickSet,
    duplicateSet,
    updateNormalSet,
    saveDropSetStages,
    deleteSet,
    reorderSet,
    updateWorkoutExerciseMeta,
    removeExerciseFromWorkout,
    moveExerciseInWorkout,
    updateWorkoutNotes,
    finishWorkout,
    deleteWorkout,
    updateSettings,
    restoreFromBackup,
  };
}
