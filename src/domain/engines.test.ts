import { describe, expect, it } from 'vitest';
import { matchesSplitForPlan } from '../components/WorkoutPlanModal';
import {
  applyBackupRestore,
  buildBackupPayload,
  exportWorkoutsCsv,
  exportWorkoutsXlsx,
  inspectBackup,
  parseBackupJson,
} from '../data/backupExport';
import { createInitialEmptyState } from '../db/storage';
import { findCatalogSpec } from '../data/exerciseCatalog';
import {
  calculateBestSet1Rm,
  calculateEpley1Rm,
  calculateExerciseVolume,
  calculateSetVolume,
  compareExercisePerformance,
  computeAllPersonalRecords,
  computeRecentImprovements,
  computeWeeklyMuscleAnatomy,
  countsBodyweightTowardVolume,
  detectCardioType,
  extractMaxWeight,
  formatSetSummary,
  isTimedHoldExercise,
  primaryWeight,
  resolveWorkoutCycle,
} from './engines';
import { ExerciseSet, Workout, WorkoutExercise, dateToEpochDay } from '../types/models';

function makeSet(overrides: Partial<ExerciseSet> = {}): ExerciseSet {
  return {
    id: 1,
    workoutExerciseId: 10,
    setNumber: 1,
    setType: 'NORMAL',
    weightKg: 100,
    additionalWeightKg: null,
    reps: 10,
    isApproximate: false,
    isCompleted: true,
    notes: '',
    createdAt: 1000,
    stages: [],
    ...overrides,
  };
}

function makeWe(overrides: Partial<WorkoutExercise> = {}): WorkoutExercise {
  return {
    id: 10,
    workoutId: 100,
    exerciseId: 1,
    exerciseNameSnapshot: 'Chest Press',
    muscleGroupSnapshot: 'CHEST',
    equipmentSnapshot: 'MACHINE',
    loadTypeSnapshot: 'STANDARD',
    orderIndex: 0,
    notes: '',
    hasNoPerformanceRecord: false,
    primaryMusclesSnapshot: ['MID_CHEST'],
    secondaryMusclesSnapshot: ['FRONT_DELTS', 'TRICEPS_LATERAL_MEDIAL'],
    sets: [makeSet()],
    ...overrides,
  };
}

function makeWorkout(overrides: Partial<Workout> = {}): Workout {
  const id = overrides.id ?? 100;
  return {
    id,
    dateEpochDay: dateToEpochDay(new Date(Date.UTC(2026, 4, 4))), // Monday May 4, 2026
    startedAtMillis: 1000,
    finishedAtMillis: 5000,
    category: 'PUSH',
    status: 'COMPLETED',
    notes: '',
    createdAt: 1000,
    updatedAt: 5000,
    exercises: [makeWe({ workoutId: id })],
    ...overrides,
  };
}

describe('IronLog PWA clean initial state', () => {
  it('starts with 37 exercises (including Biceps Curl Machine & Cable Biceps Curl) and ZERO seeded workouts', () => {
    const initial = createInitialEmptyState();
    expect(initial.exercises.length).toBeGreaterThanOrEqual(37);
    expect(initial.exercises.some((e) => e.name === 'Biceps Curl Machine')).toBe(true);
    expect(initial.exercises.some((e) => e.name === 'Cable Biceps Curl')).toBe(true);
    expect(initial.workouts).toHaveLength(0);
    expect(initial.personalRecords).toHaveLength(0);
    expect(initial.workoutPlans).toHaveLength(0);
  });
});

describe('Volume, Drop Sets, Bodyweight & Incomplete records', () => {
  it('calculates drop-set stage volumes independently and ignores incomplete stages', () => {
    const drop = makeSet({
      setType: 'DROP_SET',
      stages: [
        { id: 1, setId: 1, stageOrder: 1, weightKg: 40, reps: 20, isApproximate: false },
        { id: 2, setId: 1, stageOrder: 2, weightKg: 25, reps: 5, isApproximate: false },
        { id: 3, setId: 1, stageOrder: 3, weightKg: 15, reps: null, isApproximate: false },
      ],
    });
    const res = calculateSetVolume(drop, 'STANDARD');
    expect(res.weightedVolumeKg).toBe(40 * 20 + 25 * 5);
    expect(res.hasIncompleteData).toBe(true);
  });

  it('distinguishes bodyweight reps from additional weight volume and uses settings bodyweightKg when set', () => {
    const bw = makeSet({
      setType: 'BODYWEIGHT',
      weightKg: null,
      additionalWeightKg: 10,
      reps: 12,
    });
    const withoutBw = calculateSetVolume(bw, 'BODYWEIGHT');
    expect(withoutBw.bodyweightReps).toBe(12);
    expect(withoutBw.additionalWeightVolumeKg).toBe(120);
    expect(withoutBw.weightedVolumeKg).toBe(120);

    const withBw = calculateSetVolume(bw, 'BODYWEIGHT', 'SINGLE_AS_ENTERED', 79);
    expect(withBw.weightedVolumeKg).toBe((79 + 10) * 12);
    expect(formatSetSummary(bw, 'BODYWEIGHT')).toBe('BW + 10 kg × 12 reps');

    const pureBw = makeSet({ setType: 'BODYWEIGHT', weightKg: null, additionalWeightKg: null, reps: 10 });
    expect(calculateSetVolume(pureBw, 'BODYWEIGHT', 'SINGLE_AS_ENTERED', 79).weightedVolumeKg).toBe(790);
    expect(formatSetSummary(pureBw, 'BODYWEIGHT')).toBe('BW × 10 reps');

    // Only suspended bar/dip exercises add settings BW to total volume
    expect(countsBodyweightTowardVolume('Pull-ups')).toBe(true);
    expect(countsBodyweightTowardVolume('Dips')).toBe(true);
    expect(countsBodyweightTowardVolume('Muscle-up')).toBe(true);
    expect(countsBodyweightTowardVolume('Weighted Chin-ups')).toBe(true);
    expect(countsBodyweightTowardVolume('Geniş Barfiks')).toBe(true);
    expect(countsBodyweightTowardVolume('Push-ups')).toBe(false);
    expect(countsBodyweightTowardVolume('Diamond Push-ups')).toBe(false);
    expect(countsBodyweightTowardVolume('45° Back Extension (Hyperextension)')).toBe(false);
    expect(countsBodyweightTowardVolume('Hanging Leg Raise')).toBe(false);
    expect(countsBodyweightTowardVolume('Ab Wheel Rollout')).toBe(false);
    expect(countsBodyweightTowardVolume('Decline Crunch')).toBe(false);
    expect(countsBodyweightTowardVolume('Incline Reverse Crunch')).toBe(false);
    expect(countsBodyweightTowardVolume('Dragon Flag')).toBe(false);
    expect(countsBodyweightTowardVolume('Hanging Knee Raise')).toBe(false);
    expect(countsBodyweightTowardVolume('Hanging Oblique Knee Raise')).toBe(false);
    expect(countsBodyweightTowardVolume('Hollow Body Hold')).toBe(false);
    expect(countsBodyweightTowardVolume('Bench Dips')).toBe(false);
    expect(countsBodyweightTowardVolume('Assisted Pull-ups')).toBe(false);

    const pullUps = makeWe({
      exerciseNameSnapshot: 'Pull-ups',
      loadTypeSnapshot: 'BODYWEIGHT',
      sets: [pureBw],
    });
    expect(calculateExerciseVolume(pullUps, 'SINGLE_AS_ENTERED', 79)).toBe(790);

    const pushUps = makeWe({
      exerciseNameSnapshot: 'Push-ups',
      loadTypeSnapshot: 'BODYWEIGHT',
      sets: [pureBw],
    });
    expect(calculateExerciseVolume(pushUps, 'SINGLE_AS_ENTERED', 79)).toBeNull();

    const backExtWeighted = makeWe({
      exerciseNameSnapshot: '45° Back Extension (Hyperextension)',
      loadTypeSnapshot: 'BODYWEIGHT',
      sets: [bw],
    });
    // Only the 10 kg plate counts toward volume, not 79 kg bodyweight
    expect(calculateExerciseVolume(backExtWeighted, 'SINGLE_AS_ENTERED', 79)).toBe(120);
  });

  it('does not treat no-record exercises as zero volume', () => {
    const we = makeWe({ hasNoPerformanceRecord: true, sets: [] });
    expect(calculateExerciseVolume(we)).toBeNull();
  });

  it('keeps Dumbbell 1x/2x mode intact while Unilateral L/R always counts 2x total volume', () => {
    const s = makeSet({ weightKg: 17.5, reps: 10 });
    expect(calculateSetVolume(s, 'DUMBBELL_SINGLE', 'SINGLE_AS_ENTERED').weightedVolumeKg).toBe(175);
    expect(calculateSetVolume(s, 'DUMBBELL_SINGLE', 'DOUBLE_PER_DUMBBELL').weightedVolumeKg).toBe(350);
    // Unilateral (1-Arm L/R) always counts Left + Right (2x total volume)
    expect(calculateSetVolume(s, 'UNILATERAL', 'SINGLE_AS_ENTERED').weightedVolumeKg).toBe(350);
    expect(calculateSetVolume(s, 'UNILATERAL', 'DOUBLE_PER_DUMBBELL').weightedVolumeKg).toBe(350);
    expect(formatSetSummary(s, 'UNILATERAL')).toBe('17.5 kg/side × 10');
  });

  it('computes recent performance improvements across consecutive workouts', () => {
    const mon = dateToEpochDay(new Date(Date.UTC(2026, 4, 4)));
    const w1 = makeWorkout({
      id: 1,
      dateEpochDay: mon,
      exercises: [makeWe({ workoutId: 1, sets: [makeSet({ weightKg: 40, reps: 10 })] })],
    });
    const w2 = makeWorkout({
      id: 2,
      dateEpochDay: mon + 3,
      exercises: [makeWe({ workoutId: 2, sets: [makeSet({ weightKg: 45, reps: 10 })] })],
    });
    const imps = computeRecentImprovements([w1, w2]);
    expect(imps).toHaveLength(1);
    expect(imps[0].exerciseName).toBe('Chest Press');
    expect(imps[0].deltaText).toContain('+50 kg');
  });

  it('computes Epley 1RM accurately', () => {
    expect(calculateEpley1Rm(100, 1)).toBe(100);
    expect(calculateEpley1Rm(100, 10)).toBeCloseTo(133.33, 1);
    expect(calculateEpley1Rm(null, 10)).toBeNull();
  });
});

describe('Workout Cycle & Previous Comparison', () => {
  it('determines next workout from last completed category (Push -> Pull -> Leg & Abs -> Push)', () => {
    expect(resolveWorkoutCycle([]).nextRecommendedCategory).toBe('PUSH');
    expect(resolveWorkoutCycle([makeWorkout({ category: 'PUSH' })]).nextRecommendedCategory).toBe('PULL');
    expect(resolveWorkoutCycle([makeWorkout({ category: 'PULL' })]).nextRecommendedCategory).toBe('LEG_ABS');
    expect(resolveWorkoutCycle([makeWorkout({ category: 'LEG_ABS' })]).nextRecommendedCategory).toBe('PUSH');
  });

  it('compares set-by-set weight, reps, and volume deltas against previous session', () => {
    const prev = makeWe({
      sets: [
        makeSet({ id: 1, setNumber: 1, weightKg: 110, reps: 10 }),
        makeSet({ id: 2, setNumber: 2, weightKg: 120, reps: 8 }),
      ],
    });
    const curr = makeWe({
      sets: [
        makeSet({ id: 3, setNumber: 1, weightKg: 110, reps: 11 }),
        makeSet({ id: 4, setNumber: 2, weightKg: 125, reps: 8 }),
      ],
    });
    const comp = compareExercisePerformance(curr, prev, 20000, []);
    expect(comp.hasPreviousRecord).toBe(true);
    expect(comp.setComparisons[0].direction).toBe('IMPROVED');
    expect(comp.setComparisons[0].repsDelta).toBe(1);
    expect(comp.setComparisons[1].weightDeltaKg).toBe(5);
    expect(comp.volumeDeltaKg).toBe((110 * 11 + 125 * 8) - (110 * 10 + 120 * 8));
  });
});

describe('Fractional Effective Working Sets Muscle Map', () => {
  it('counts primary = +1.0 set and secondary = +0.5 set, resets on Monday, and scales 30D', () => {
    const mon = dateToEpochDay(new Date(Date.UTC(2026, 4, 4))); // Monday
    const prevSun = mon - 1; // Previous week's Sunday

    const oldWorkout = makeWorkout({
      id: 1,
      dateEpochDay: prevSun,
      exercises: [makeWe({ sets: [makeSet(), makeSet({ id: 2, setNumber: 2 })] })],
    });
    const thisWeekWorkout = makeWorkout({
      id: 2,
      dateEpochDay: mon,
      exercises: [
        makeWe({
          primaryMusclesSnapshot: ['MID_CHEST'],
          secondaryMusclesSnapshot: ['FRONT_DELTS'],
          sets: [
            makeSet({ id: 10, setNumber: 1 }),
            makeSet({ id: 11, setNumber: 2 }),
            makeSet({ id: 12, setNumber: 3 }),
            makeSet({ id: 13, setNumber: 4, setType: 'WARMUP' }), // Warmup excluded
          ],
        }),
      ],
    });

    const weekSummary = computeWeeklyMuscleAnatomy([oldWorkout, thisWeekWorkout], mon + 2, 0, 'WEEK');
    expect(weekSummary.workoutCountInRange).toBe(1);
    expect(weekSummary.musclesByTarget.MID_CHEST.effectiveSets).toBe(3);
    expect(weekSummary.musclesByTarget.MID_CHEST.heatLevel).toBe('LIGHT');
    expect(weekSummary.musclesByTarget.FRONT_DELTS.effectiveSets).toBe(1.5);
    expect(weekSummary.musclesByTarget.QUADS.heatLevel).toBe('UNTOUCHED');

    const d30Summary = computeWeeklyMuscleAnatomy([oldWorkout, thisWeekWorkout], mon + 2, 0, 'DAYS_30');
    expect(d30Summary.workoutCountInRange).toBe(2);
    expect(d30Summary.musclesByTarget.MID_CHEST.effectiveSets).toBe(5);
  });
});

describe('Android-Compatible JSON Backup, CSV & 4-Sheet XLSX Exports', () => {
  it('round-trips backup JSON safely without silently overwriting conflicts', () => {
    const state = createInitialEmptyState();
    const w = makeWorkout({ id: 500 });
    const withWorkout = {
      ...state,
      workouts: [w],
      personalRecords: computeAllPersonalRecords([w]),
    };

    const json = JSON.stringify(buildBackupPayload(withWorkout));
    const parsed = parseBackupJson(json);
    expect(parsed.schemaVersion).toBe(2);

    const preview = inspectBackup(parsed, withWorkout);
    expect(preview.conflictingWorkoutCount).toBe(1);

    const skipped = applyBackupRestore(parsed, withWorkout, 'SKIP_DUPLICATES');
    expect(skipped.nextState.workouts).toHaveLength(1);

    const fresh = applyBackupRestore(parsed, createInitialEmptyState(), 'SKIP_DUPLICATES');
    expect(fresh.nextState.workouts).toHaveLength(1);
    expect(fresh.nextState.personalRecords.length).toBeGreaterThan(0);
  });

  it('produces valid UTF-8 BOM CSV and 4-worksheet OOXML XLSX ZIP archive', () => {
    const state = createInitialEmptyState();
    const w = makeWorkout({ id: 501 });
    const prs = computeAllPersonalRecords([w]);

    const csv = exportWorkoutsCsv([w], 'SINGLE_AS_ENTERED');
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Chest Press');

    const xlsx = exportWorkoutsXlsx([w], state.exercises, prs, 'SINGLE_AS_ENTERED');
    // Standard ZIP local file header magic: PK\x03\x04
    expect(xlsx[0]).toBe(0x50);
    expect(xlsx[1]).toBe(0x4b);
    expect(xlsx[2]).toBe(0x03);
    expect(xlsx[3]).toBe(0x04);
    const decoded = new TextDecoder().decode(xlsx);
    expect(decoded).toContain('Workout History');
    expect(decoded).toContain('Exercise Records');
    expect(decoded).toContain('Personal Records');
    expect(decoded).toContain('Progress Statistics');
  });
});

describe('Workout Plan split exercise sorting', () => {
  it('prioritizes Legs, Abs, Leg & Abs, Push, Pull, and custom combo splits accurately', () => {
    const squat = { muscleGroup: 'LEGS' as const, category: 'LEG_ABS' as const };
    const crunch = { muscleGroup: 'ABS' as const, category: 'LEG_ABS' as const };
    const bench = { muscleGroup: 'CHEST' as const, category: 'PUSH' as const };
    const pushdown = { muscleGroup: 'TRICEPS' as const, category: 'PUSH' as const };
    const row = { muscleGroup: 'BACK' as const, category: 'PULL' as const };

    expect(matchesSplitForPlan(squat, 'Legs', 'LEG_ABS')).toBe(true);
    expect(matchesSplitForPlan(crunch, 'Legs', 'LEG_ABS')).toBe(false);
    expect(matchesSplitForPlan(crunch, 'Abs', 'LEG_ABS')).toBe(true);
    expect(matchesSplitForPlan(squat, 'Abs', 'LEG_ABS')).toBe(false);
    expect(matchesSplitForPlan(squat, 'Leg & Abs', 'LEG_ABS')).toBe(true);
    expect(matchesSplitForPlan(crunch, 'Leg & Abs', 'LEG_ABS')).toBe(true);
    expect(matchesSplitForPlan(row, 'Leg & Abs', 'LEG_ABS')).toBe(false);
    expect(matchesSplitForPlan(bench, 'Göğüs & Triceps', 'PUSH')).toBe(true);
    expect(matchesSplitForPlan(pushdown, 'Göğüs & Triceps', 'PUSH')).toBe(true);
    expect(matchesSplitForPlan(row, 'Göğüs & Triceps', 'PUSH')).toBe(false);
  });
});

describe('v1.5.10 Chest catalog, Timed Hold seconds, and BW Drop Sets', () => {
  it('adds LOWER_CHEST to Chest Press & Barbell Bench Press and includes Smith Machine Decline Press', () => {
    const chestPress = findCatalogSpec('Chest Press');
    const benchPress = findCatalogSpec('Barbell Bench Press');
    const smithDecline = findCatalogSpec('Smith Machine Decline Press');

    expect(chestPress?.secondaryMuscles).toContain('LOWER_CHEST');
    expect(benchPress?.secondaryMuscles).toContain('LOWER_CHEST');
    expect(smithDecline?.equipment).toBe('SMITH_MACHINE');
    expect(smithDecline?.primaryMuscles).toEqual(['LOWER_CHEST', 'MID_CHEST']);
    expect(smithDecline?.secondaryMuscles).toEqual(['FRONT_DELTS', 'TRICEPS_LATERAL_MEDIAL']);
  });

  it('formats Hollow Body Hold & Plank exercises in seconds (s)', () => {
    expect(isTimedHoldExercise('Hollow Body Hold')).toBe(true);
    expect(isTimedHoldExercise('Side Plank')).toBe(true);
    expect(isTimedHoldExercise('Pull-ups')).toBe(false);
    expect(isTimedHoldExercise('Decline Crunch')).toBe(false);

    const pureHold = makeSet({ setType: 'BODYWEIGHT', weightKg: null, additionalWeightKg: null, reps: 35 });
    expect(formatSetSummary(pureHold, 'BODYWEIGHT', true)).toBe('BW × 35s');

    const weightedHold = makeSet({ setType: 'BODYWEIGHT', weightKg: null, additionalWeightKg: 10, reps: 30 });
    expect(formatSetSummary(weightedHold, 'BODYWEIGHT', true)).toBe('BW + 10 kg × 30s');
  });

  it('handles BODYWEIGHT + DROP_SET formatting, volume (v1.5.7 rule), max weight, primary weight, and 1RM', () => {
    const bwDrop = makeSet({
      setType: 'DROP_SET',
      weightKg: null,
      additionalWeightKg: 10,
      reps: 8,
      stages: [
        { id: 1, setId: 1, stageOrder: 1, weightKg: 10, reps: 8, isApproximate: false },
        { id: 2, setId: 1, stageOrder: 2, weightKg: 0, reps: 6, isApproximate: false },
      ],
    });

    expect(formatSetSummary(bwDrop, 'BODYWEIGHT')).toBe('BW + 10 kg × 8 → BW × 6');
    expect(formatSetSummary(bwDrop, 'BODYWEIGHT', true)).toBe('BW + 10 kg × 8s → BW × 6s');

    // Pull-ups: (79 + 10)*8 + 79*6 = 712 + 474 = 1186 kg
    const pullUps = makeWe({
      exerciseNameSnapshot: 'Pull-ups',
      loadTypeSnapshot: 'BODYWEIGHT',
      sets: [bwDrop],
    });
    expect(calculateExerciseVolume(pullUps, 'SINGLE_AS_ENTERED', 79)).toBe(1186);

    // Decline Crunch: only extra 10*8 = 80 kg; pure BW (0 kg) stage is NOT incomplete
    const crunchRes = calculateSetVolume(bwDrop, 'BODYWEIGHT', 'SINGLE_AS_ENTERED', 79, false);
    expect(crunchRes.weightedVolumeKg).toBe(80);
    expect(crunchRes.bodyweightReps).toBe(14);
    expect(crunchRes.hasIncompleteData).toBe(false);

    // Stage-reading helpers
    expect(extractMaxWeight(bwDrop, 'BODYWEIGHT')).toBe(10);
    expect(primaryWeight(bwDrop, 'BODYWEIGHT')).toBe(10);
    expect(calculateBestSet1Rm(bwDrop, 'BODYWEIGHT')).toBeCloseTo(10 * (1 + 8 / 30), 3);
  });

  it('includes Machine Chest Fly (Pec Deck) + Cable Chest Fly and supports Cardio metrics & cycle skip', () => {
    const machineFly = findCatalogSpec('Machine Chest Fly (Pec Deck)');
    const cableFly = findCatalogSpec('Cable Chest Fly');
    expect(machineFly?.equipment).toBe('MACHINE');
    expect(machineFly?.primaryMuscles).toEqual(['MID_CHEST']);
    expect(machineFly?.secondaryMuscles).toContain('LOWER_CHEST');
    expect(cableFly?.equipment).toBe('CABLE');
    expect(cableFly?.primaryMuscles).toEqual(['MID_CHEST', 'LOWER_CHEST']);

    expect(detectCardioType('Indoor Running')).toBe('INDOOR_RUNNING');
    expect(detectCardioType('Outdoor Running')).toBe('OUTDOOR_RUNNING');
    expect(detectCardioType('Jump Rope')).toBe('JUMP_ROPE');

    const indoor = makeSet({
      weightKg: null,
      reps: null,
      durationSeconds: 20 * 60,
      speedKmh: 10.5,
      inclinePercent: 6,
    });
    expect(formatSetSummary(indoor, 'STANDARD', false, 'INDOOR_RUNNING')).toBe('20 min · 10.5 km/h · 6% incl');
    expect(calculateSetVolume(indoor, 'STANDARD').weightedVolumeKg).toBeNull();

    const outdoor = makeSet({
      weightKg: null,
      reps: null,
      durationSeconds: 30 * 60,
      speedKmh: 9.5,
      distanceKm: 4.75,
    });
    expect(formatSetSummary(outdoor, 'BODYWEIGHT', false, 'OUTDOOR_RUNNING')).toBe('30 min · 9.5 km/h · 4.75 km');

    const jumpRope = makeSet({
      setType: 'BODYWEIGHT',
      weightKg: null,
      reps: 120,
      durationSeconds: 60,
    });
    expect(formatSetSummary(jumpRope, 'BODYWEIGHT', false, 'JUMP_ROPE')).toBe('120 reps · 1 min');

    // Cardio does not break Push -> Pull -> Leg & Abs cycle
    const pushW = makeWorkout({ id: 1, category: 'PUSH', dateEpochDay: 20000 });
    const cardioW = makeWorkout({ id: 2, category: 'CARDIO', dateEpochDay: 20001 });
    expect(resolveWorkoutCycle([pushW, cardioW]).nextRecommendedCategory).toBe('PULL');

    // Configurable Cardio speed (km/h, mph, m/s) & distance (km, m, mi) units
    const imperialRun = makeSet({
      weightKg: null,
      reps: null,
      durationSeconds: 30 * 60,
      speedKmh: 16.09344, // exact 10 mph
      distanceKm: 1.609344, // exact 1 mi
    });
    expect(formatSetSummary(imperialRun, 'BODYWEIGHT', false, 'OUTDOOR_RUNNING', 'MPH', 'MI')).toBe(
      '30 min · 10 mph · 1 mi'
    );
    const msRun = makeSet({
      weightKg: null,
      reps: null,
      durationSeconds: 10 * 60,
      speedKmh: 10.8, // exact 3 m/s
      distanceKm: 1.8, // exact 1800 m
    });
    expect(formatSetSummary(msRun, 'BODYWEIGHT', false, 'OUTDOOR_RUNNING', 'MS', 'M')).toBe(
      '10 min · 3 m/s · 1800 m'
    );
  });
});
