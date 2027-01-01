import { defaultPrimaryFor, defaultSecondaryFor } from '../data/exerciseCatalog';
import {
  ALL_TARGET_MUSCLES,
  AchievedPrAlert,
  AnatomyPeriodMode,
  CardioDistanceUnit,
  CardioSpeedUnit,
  DumbbellVolumeMode,
  ExerciseLoadType,
  ExerciseSet,
  MuscleHeatLevel,
  PersonalRecord,
  PersonalRecordType,
  TargetMuscle,
  TimeRangeFilter,
  Workout,
  WorkoutCategory,
  WorkoutExercise,
  dateToEpochDay,
  epochDayToDate,
  formatEpochDayShort,
  normalizeExerciseName,
  todayEpochDay,
} from '../types/models';

export const DEFAULT_CYCLE: WorkoutCategory[] = ['PUSH', 'PULL', 'LEG_ABS'];

export function formatWeight(w: number | null | undefined): string {
  if (w === null || w === undefined || Number.isNaN(w)) return '—';
  if (Math.abs(w - Math.round(w)) < 1e-6) return String(Math.round(w));
  return w.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

export function dumbbellMultiplier(loadType: ExerciseLoadType, mode: DumbbellVolumeMode): number {
  if (loadType === 'UNILATERAL') return 2.0; // Left + Right sides = 2x total volume
  if (loadType === 'DUMBBELL_SINGLE' && mode === 'DOUBLE_PER_DUMBBELL') return 2.0;
  return 1.0;
}

export interface SetVolumeResult {
  weightedVolumeKg: number | null;
  bodyweightReps: number | null;
  additionalWeightVolumeKg: number | null;
  hasIncompleteData: boolean;
}

const FULL_BW_SUSPENDED_REGEX = /\b(pull[\s-]?ups?|chin[\s-]?ups?|muscle[\s-]?ups?|barfiks|dips?)\b/;
const EXCLUDED_PARTIAL_BW_REGEX = /\b(assisted|bench\s+dips?|australian)\b/;
const TIMED_HOLD_EXERCISE_REGEX = /\b(hold|holds|plank|planks|dead\s*hang|wall\s*sit|l-?sit)\b/;

export type CardioExerciseType =
  | 'NONE'
  | 'INDOOR_RUNNING'
  | 'OUTDOOR_RUNNING'
  | 'JUMP_ROPE'
  | 'GENERAL_CARDIO';

export function isTimedHoldExercise(exerciseName: string | null | undefined): boolean {
  if (!exerciseName) return false;
  const norm = exerciseName.trim().toLowerCase().replace(/ı/g, 'i');
  if (!norm) return false;
  return TIMED_HOLD_EXERCISE_REGEX.test(norm);
}

export function detectCardioType(
  exerciseName: string | null | undefined,
  category?: WorkoutCategory
): CardioExerciseType {
  const norm = (exerciseName ?? '').trim().toLowerCase().replace(/ı/g, 'i');
  if (norm.includes('indoor run') || norm.includes('treadmill') || norm.includes('kosu bandi') || norm.includes('koşu band')) {
    return 'INDOOR_RUNNING';
  }
  if (norm.includes('outdoor run') || norm.includes('acik hava kosu') || norm.includes('açık hava koşu')) {
    return 'OUTDOOR_RUNNING';
  }
  if (norm.includes('jump rope') || norm.includes('skipping') || norm.includes('ip atla')) {
    return 'JUMP_ROPE';
  }
  if (
    category === 'CARDIO' ||
    ['running', 'cycling', 'rowing', 'elliptical', 'stairmaster', 'cardio', 'kardiyo', 'kardio'].some((k) =>
      norm.includes(k)
    )
  ) {
    return 'GENERAL_CARDIO';
  }
  return 'NONE';
}

export const KM_PER_MILE = 1.609344;

export function fromKmh(kmh: number, unit: CardioSpeedUnit): number {
  if (unit === 'MPH') return kmh / KM_PER_MILE;
  if (unit === 'MS') return kmh / 3.6;
  return kmh;
}

export function toKmh(value: number, unit: CardioSpeedUnit): number {
  if (unit === 'MPH') return value * KM_PER_MILE;
  if (unit === 'MS') return value * 3.6;
  return value;
}

export function speedUnitLabel(unit: CardioSpeedUnit): string {
  return unit === 'MPH' ? 'mph' : unit === 'MS' ? 'm/s' : 'km/h';
}

export function fromKm(km: number, unit: CardioDistanceUnit): number {
  if (unit === 'M') return km * 1000;
  if (unit === 'MI') return km / KM_PER_MILE;
  return km;
}

export function toKm(value: number, unit: CardioDistanceUnit): number {
  if (unit === 'M') return value / 1000;
  if (unit === 'MI') return value * KM_PER_MILE;
  return value;
}

export function distanceUnitLabel(unit: CardioDistanceUnit): string {
  return unit === 'M' ? 'm' : unit === 'MI' ? 'mi' : 'km';
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || seconds <= 0) return '—';
  if (seconds < 60) return `${seconds}s`;
  if (seconds % 60 === 0) return `${seconds / 60} min`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

/**
 * Only full-bodyweight suspended bar & dip movements (Pull-ups, Chin-ups, Dips, Muscle-up
 * and their derivatives) include Settings bodyweightKg in lifted volume.
 * Other bodyweight exercises (Push-ups, Back Extension, Hanging Leg Raise, Ab Wheel, etc.)
 * still show as BW / BW + extra kg, but only extra weight counts toward lifted volume.
 */
export function countsBodyweightTowardVolume(exerciseName: string): boolean {
  const norm = exerciseName.trim().toLowerCase().replace(/ı/g, 'i');
  if (!norm) return false;
  if (EXCLUDED_PARTIAL_BW_REGEX.test(norm)) return false;
  return FULL_BW_SUSPENDED_REGEX.test(norm);
}

export function calculateSetVolume(
  set: ExerciseSet,
  loadType: ExerciseLoadType,
  mode: DumbbellVolumeMode = 'SINGLE_AS_ENTERED',
  bodyweightKg: number | null = null,
  includeBodyweightInVolume = true
): SetVolumeResult {
  if (!set.isCompleted) {
    return { weightedVolumeKg: null, bodyweightReps: null, additionalWeightVolumeKg: null, hasIncompleteData: true };
  }
  const hasCardioMetrics =
    (set.durationSeconds ?? null) !== null ||
    (set.speedKmh ?? null) !== null ||
    (set.inclinePercent ?? null) !== null ||
    (set.distanceKm ?? null) !== null;
  if (hasCardioMetrics && set.weightKg === null && set.additionalWeightKg === null && set.setType !== 'DROP_SET') {
    return {
      weightedVolumeKg: null,
      bodyweightReps: set.reps !== null && set.reps > 0 ? set.reps : null,
      additionalWeightVolumeKg: null,
      hasIncompleteData: false,
    };
  }
  const mult = dumbbellMultiplier(loadType, mode);

  if (set.setType === 'DROP_SET' && set.stages.length > 0) {
    const ordered = [...set.stages].sort((a, b) => a.stageOrder - b.stageOrder);
    if (loadType === 'BODYWEIGHT') {
      const baseBw = includeBodyweightInVolume && bodyweightKg !== null && bodyweightKg > 0 ? bodyweightKg : null;
      let total = 0;
      let validWeightedStages = 0;
      let totalBwReps = 0;
      let totalAddVol = 0;
      let hasAddVol = false;
      let incomplete = false;
      for (const st of ordered) {
        const extraKg = st.weightKg !== null && st.weightKg > 0 ? st.weightKg : 0;
        if (st.reps !== null && st.reps > 0) {
          totalBwReps += st.reps;
          if (extraKg > 0) {
            totalAddVol += extraKg * st.reps;
            hasAddVol = true;
          }
          const stageWeight = (baseBw ?? 0) + extraKg;
          if (stageWeight > 0) {
            total += stageWeight * st.reps;
            validWeightedStages++;
          }
        } else {
          incomplete = true;
        }
      }
      return {
        weightedVolumeKg: validWeightedStages > 0 ? total : null,
        bodyweightReps: totalBwReps > 0 ? totalBwReps : null,
        additionalWeightVolumeKg: hasAddVol ? totalAddVol : null,
        hasIncompleteData: incomplete,
      };
    }

    let total = 0;
    let validStages = 0;
    let incomplete = false;
    for (const st of ordered) {
      if (st.weightKg !== null && st.weightKg > 0 && st.reps !== null && st.reps > 0) {
        total += st.weightKg * mult * st.reps;
        validStages++;
      } else {
        incomplete = true;
      }
    }
    return {
      weightedVolumeKg: validStages > 0 ? total : null,
      bodyweightReps: null,
      additionalWeightVolumeKg: null,
      hasIncompleteData: incomplete,
    };
  }

  if (loadType === 'BODYWEIGHT' || set.setType === 'BODYWEIGHT') {
    const bwReps = set.reps !== null && set.reps > 0 ? set.reps : null;
    const extraKg = set.additionalWeightKg !== null && set.additionalWeightKg > 0 ? set.additionalWeightKg : 0;
    const addVol = extraKg > 0 && bwReps !== null ? extraKg * bwReps : null;
    const baseBw = includeBodyweightInVolume && bodyweightKg !== null && bodyweightKg > 0 ? bodyweightKg : null;
    const totalBwVol =
      bwReps !== null
        ? baseBw !== null
          ? (baseBw + extraKg) * bwReps
          : addVol
        : null;
    return {
      weightedVolumeKg: totalBwVol,
      bodyweightReps: bwReps,
      additionalWeightVolumeKg: addVol,
      hasIncompleteData: set.reps === null,
    };
  }

  if (set.weightKg !== null && set.weightKg > 0 && set.reps !== null && set.reps > 0) {
    return {
      weightedVolumeKg: set.weightKg * mult * set.reps,
      bodyweightReps: null,
      additionalWeightVolumeKg: null,
      hasIncompleteData: set.isApproximate,
    };
  }

  return { weightedVolumeKg: null, bodyweightReps: null, additionalWeightVolumeKg: null, hasIncompleteData: true };
}

export function calculateExerciseVolume(
  we: WorkoutExercise,
  mode: DumbbellVolumeMode = 'SINGLE_AS_ENTERED',
  bodyweightKg: number | null = null
): number | null {
  if (we.hasNoPerformanceRecord || we.sets.length === 0) return null;
  if (detectCardioType(we.exerciseNameSnapshot) !== 'NONE') return null;
  const includeBw = countsBodyweightTowardVolume(we.exerciseNameSnapshot);
  let sum = 0;
  let any = false;
  for (const s of we.sets) {
    if (s.setType === 'WARMUP') continue;
    const vol = calculateSetVolume(s, we.loadTypeSnapshot, mode, bodyweightKg, includeBw).weightedVolumeKg;
    if (vol !== null) {
      sum += vol;
      any = true;
    }
  }
  return any ? sum : null;
}

export function calculateExerciseTotalReps(we: WorkoutExercise): number | null {
  if (we.hasNoPerformanceRecord || we.sets.length === 0) return null;
  let total = 0;
  let any = false;
  for (const s of we.sets) {
    if (s.setType === 'WARMUP' || !s.isCompleted) continue;
    if (s.setType === 'DROP_SET' && s.stages.length > 0) {
      for (const st of s.stages) {
        if (st.reps !== null && st.reps > 0) {
          total += st.reps;
          any = true;
        }
      }
    } else if (s.reps !== null && s.reps > 0) {
      total += s.reps;
      any = true;
    }
  }
  return any ? total : null;
}

export function calculateWorkoutVolume(
  workout: Workout,
  mode: DumbbellVolumeMode = 'SINGLE_AS_ENTERED',
  bodyweightKg: number | null = null
): number {
  let sum = 0;
  for (const we of workout.exercises) {
    const v = calculateExerciseVolume(we, mode, bodyweightKg);
    if (v !== null) sum += v;
  }
  return sum;
}

export function formatSetSummary(
  set: ExerciseSet,
  loadType: ExerciseLoadType,
  isTimed = false,
  cardioType: CardioExerciseType = 'NONE',
  speedUnit: CardioSpeedUnit = 'KMH',
  distanceUnit: CardioDistanceUnit = 'KM'
): string {
  const hasCardioFields =
    (set.durationSeconds ?? null) !== null ||
    (set.speedKmh ?? null) !== null ||
    (set.inclinePercent ?? null) !== null ||
    (set.distanceKm ?? null) !== null;
  if (cardioType !== 'NONE' || (hasCardioFields && set.weightKg === null && set.additionalWeightKg === null && set.setType !== 'DROP_SET')) {
    const parts: string[] = [];
    if (cardioType === 'JUMP_ROPE') {
      if (set.reps !== null && set.reps > 0) parts.push(`${set.reps} reps`);
      if (set.durationSeconds !== null && set.durationSeconds !== undefined && set.durationSeconds > 0) {
        parts.push(formatDuration(set.durationSeconds));
      }
    } else {
      if (set.durationSeconds !== null && set.durationSeconds !== undefined && set.durationSeconds > 0) {
        parts.push(formatDuration(set.durationSeconds));
      }
      if (set.speedKmh !== null && set.speedKmh !== undefined && set.speedKmh > 0) {
        parts.push(`${formatWeight(fromKmh(set.speedKmh, speedUnit))} ${speedUnitLabel(speedUnit)}`);
      }
      if (set.inclinePercent !== null && set.inclinePercent !== undefined && set.inclinePercent > 0) {
        parts.push(`${formatWeight(set.inclinePercent)}% incl`);
      }
      if (set.distanceKm !== null && set.distanceKm !== undefined && set.distanceKm > 0) {
        parts.push(`${formatWeight(fromKm(set.distanceKm, distanceUnit))} ${distanceUnitLabel(distanceUnit)}`);
      }
      if (set.reps !== null && set.reps > 0) parts.push(`${set.reps} reps`);
    }
    return parts.join(' · ') || 'Cardio set';
  }
  if (set.setType === 'DROP_SET' && set.stages.length > 0) {
    const ordered = [...set.stages].sort((a, b) => a.stageOrder - b.stageOrder);
    if (loadType === 'BODYWEIGHT') {
      return ordered
        .map((st) => {
          const w = st.weightKg !== null && st.weightKg > 0 ? `BW + ${formatWeight(st.weightKg)} kg` : 'BW';
          if (st.reps !== null) return isTimed ? `${w} × ${st.reps}s` : `${w} × ${st.reps}`;
          return `${w} drop`;
        })
        .join(' → ');
    }
    return ordered
      .map((st) => {
        const w = st.weightKg !== null ? `${formatWeight(st.weightKg)} kg` : '? kg';
        if (st.reps !== null) return isTimed ? `${w} × ${st.reps}s` : `${w} × ${st.reps}`;
        return `${w} drop`;
      })
      .join(' → ');
  }
  if (loadType === 'BODYWEIGHT' || set.setType === 'BODYWEIGHT') {
    const bw =
      set.additionalWeightKg !== null && set.additionalWeightKg > 0
        ? `BW + ${formatWeight(set.additionalWeightKg)} kg`
        : 'BW';
    const reps = isTimed
      ? set.reps !== null
        ? `${set.reps}s`
        : '?s'
      : set.reps !== null
      ? `${set.reps} reps`
      : '? reps';
    return `${bw} × ${reps}`;
  }
  const approx = set.isApproximate ? '~' : '';
  const unit =
    loadType === 'DUMBBELL_SINGLE'
      ? 'kg/db'
      : loadType === 'UNILATERAL'
      ? 'kg/side'
      : 'kg';
  if (set.weightKg !== null && set.reps !== null) {
    return isTimed
      ? `${approx}${formatWeight(set.weightKg)} ${unit} × ${set.reps}s`
      : `${approx}${formatWeight(set.weightKg)} ${unit} × ${set.reps}`;
  }
  if (set.weightKg !== null) {
    return isTimed
      ? `${approx}${formatWeight(set.weightKg)} ${unit} (sec N/A)`
      : `${approx}${formatWeight(set.weightKg)} ${unit} (reps N/A)`;
  }
  if (set.reps !== null) return isTimed ? `${set.reps}s` : `${set.reps} reps`;
  return 'Incomplete';
}

export function calculateEpley1Rm(weightKg: number | null, reps: number | null): number | null {
  if (weightKg === null || weightKg <= 0 || reps === null || reps <= 0) return null;
  if (reps === 1) return weightKg;
  return weightKg * (1 + Math.min(reps, 30) / 30);
}

export function calculateBestSet1Rm(set: ExerciseSet, loadType: ExerciseLoadType): number | null {
  if (!set.isCompleted || set.setType === 'WARMUP') return null;
  if (set.setType === 'DROP_SET' && set.stages.length > 0) {
    const vals = set.stages
      .map((st) => calculateEpley1Rm(st.weightKg, st.reps))
      .filter((v): v is number => v !== null);
    return vals.length > 0 ? Math.max(...vals) : null;
  }
  if (loadType === 'BODYWEIGHT' || set.setType === 'BODYWEIGHT') {
    return calculateEpley1Rm(set.additionalWeightKg, set.reps);
  }
  return calculateEpley1Rm(set.weightKg, set.reps);
}

export function extractMaxWeight(set: ExerciseSet, loadType: ExerciseLoadType): number | null {
  if (set.setType === 'DROP_SET' && set.stages.length > 0) {
    const ws = set.stages.map((s) => s.weightKg).filter((w): w is number => w !== null && w > 0);
    return ws.length > 0 ? Math.max(...ws) : null;
  }
  if (loadType === 'BODYWEIGHT' || set.setType === 'BODYWEIGHT') {
    return set.additionalWeightKg !== null && set.additionalWeightKg > 0 ? set.additionalWeightKg : null;
  }
  if (set.isApproximate && set.reps === null) return null;
  return set.weightKg !== null && set.weightKg > 0 ? set.weightKg : null;
}

export function extractMaxReps(set: ExerciseSet): number | null {
  if (set.setType === 'DROP_SET' && set.stages.length > 0) {
    const rs = set.stages.map((s) => s.reps).filter((r): r is number => r !== null && r > 0);
    return rs.length > 0 ? Math.max(...rs) : null;
  }
  return set.reps !== null && set.reps > 0 ? set.reps : null;
}

export interface CycleStatus {
  cycleOrder: WorkoutCategory[];
  lastCompletedCategory: WorkoutCategory | null;
  lastCompletedDateEpochDay: number | null;
  nextRecommendedCategory: WorkoutCategory;
}

export function resolveWorkoutCycle(workouts: Workout[]): CycleStatus {
  const completed = workouts
    .filter((w) => w.status === 'COMPLETED' && DEFAULT_CYCLE.includes(w.category))
    .sort((a, b) => b.dateEpochDay - a.dateEpochDay || (b.finishedAtMillis ?? b.startedAtMillis) - (a.finishedAtMillis ?? a.startedAtMillis));
  const last = completed[0];
  if (!last) {
    return {
      cycleOrder: DEFAULT_CYCLE,
      lastCompletedCategory: null,
      lastCompletedDateEpochDay: null,
      nextRecommendedCategory: 'PUSH',
    };
  }
  const idx = DEFAULT_CYCLE.indexOf(last.category);
  const next = DEFAULT_CYCLE[(idx + 1) % DEFAULT_CYCLE.length];
  return {
    cycleOrder: DEFAULT_CYCLE,
    lastCompletedCategory: last.category,
    lastCompletedDateEpochDay: last.dateEpochDay,
    nextRecommendedCategory: next,
  };
}

export type DeltaDirection = 'IMPROVED' | 'MAINTAINED' | 'DECREASED' | 'NEW' | 'INCOMPLETE';

export interface SetComparison {
  setNumber: number;
  previousSummary: string | null;
  weightDeltaKg: number | null;
  repsDelta: number | null;
  direction: DeltaDirection;
}

export interface ExerciseComparison {
  hasPreviousRecord: boolean;
  previousWorkoutDateEpochDay: number | null;
  previousSetsFormatted: string[];
  setComparisons: SetComparison[];
  previousVolumeKg: number | null;
  currentVolumeKg: number | null;
  volumeDeltaKg: number | null;
  volumeDeltaPercent: number | null;
  repsDeltaTotal: number | null;
  achievedPrTypes: PersonalRecordType[];
}

export function primaryWeight(s: ExerciseSet, lt: ExerciseLoadType): number | null {
  if (s.setType === 'DROP_SET' && s.stages.length > 0) {
    return [...s.stages].sort((a, b) => a.stageOrder - b.stageOrder)[0]?.weightKg ?? null;
  }
  if (lt === 'BODYWEIGHT' || s.setType === 'BODYWEIGHT') return s.additionalWeightKg;
  return s.weightKg;
}

function primaryReps(s: ExerciseSet): number | null {
  if (s.setType === 'DROP_SET' && s.stages.length > 0) {
    return [...s.stages].sort((a, b) => a.stageOrder - b.stageOrder)[0]?.reps ?? null;
  }
  return s.reps;
}

export function compareExercisePerformance(
  current: WorkoutExercise,
  previous: WorkoutExercise | null,
  previousDateEpochDay: number | null,
  existingRecords: PersonalRecord[],
  mode: DumbbellVolumeMode = 'SINGLE_AS_ENTERED',
  bodyweightKg: number | null = null,
  speedUnit: CardioSpeedUnit = 'KMH',
  distanceUnit: CardioDistanceUnit = 'KM'
): ExerciseComparison {
  const lt = current.loadTypeSnapshot;
  const prevLt = previous?.loadTypeSnapshot ?? lt;
  const isTimed = isTimedHoldExercise(current.exerciseNameSnapshot);
  const cardioType = detectCardioType(current.exerciseNameSnapshot);
  const prevSets = (previous?.sets ?? []).filter((s) => s.setType !== 'WARMUP').sort((a, b) => a.setNumber - b.setNumber);
  const currSets = [...current.sets].filter((s) => s.setType !== 'WARMUP').sort((a, b) => a.setNumber - b.setNumber);

  const previousSetsFormatted =
    previous === null
      ? []
      : previous.hasNoPerformanceRecord || prevSets.length === 0
      ? [`No performance record (${previous.notes || 'notes only'})`]
      : prevSets.map((s) => formatSetSummary(s, prevLt, isTimed, cardioType, speedUnit, distanceUnit));

  const setComparisons: SetComparison[] = currSets.map((cs, i) => {
    const ps = prevSets[i] ?? null;
    const cw = primaryWeight(cs, lt);
    const cr = primaryReps(cs);
    const pw = ps ? primaryWeight(ps, prevLt) : null;
    const pr = ps ? primaryReps(ps) : null;
    const wDelta = cw !== null && pw !== null ? cw - pw : null;
    const rDelta = cr !== null && pr !== null ? cr - pr : null;

    let direction: DeltaDirection = 'INCOMPLETE';
    if (!ps) direction = 'NEW';
    else if (cr === null && cw === null) direction = 'INCOMPLETE';
    else if (lt === 'BODYWEIGHT') {
      if ((wDelta ?? 0) > 0 || (rDelta ?? 0) > 0) direction = 'IMPROVED';
      else if ((wDelta ?? 0) < 0 || (rDelta ?? 0) < 0) direction = 'DECREASED';
      else if (rDelta === 0) direction = 'MAINTAINED';
    } else if (wDelta !== null && rDelta !== null) {
      if (wDelta > 0 || (wDelta === 0 && rDelta > 0)) direction = 'IMPROVED';
      else if (wDelta === 0 && rDelta === 0) direction = 'MAINTAINED';
      else direction = 'DECREASED';
    } else if (wDelta !== null) {
      direction = wDelta > 0 ? 'IMPROVED' : wDelta === 0 ? 'MAINTAINED' : 'DECREASED';
    }

    return {
      setNumber: cs.setNumber,
      previousSummary: ps ? formatSetSummary(ps, prevLt, isTimed, cardioType, speedUnit, distanceUnit) : null,
      weightDeltaKg: wDelta,
      repsDelta: rDelta,
      direction,
    };
  });

  const prevVol = previous ? calculateExerciseVolume(previous, mode, bodyweightKg) : null;
  const currVol = calculateExerciseVolume(current, mode, bodyweightKg);
  const volDelta = prevVol !== null && currVol !== null ? currVol - prevVol : null;
  const volPct = prevVol !== null && prevVol > 0 && volDelta !== null ? (volDelta / prevVol) * 100 : null;

  const prevReps = previous ? calculateExerciseTotalReps(previous) : null;
  const currReps = calculateExerciseTotalReps(current);
  const repsDeltaTotal = prevReps !== null && currReps !== null ? currReps - prevReps : null;

  // Live PR detection against existing PRs
  const prByType = new Map(existingRecords.map((r) => [r.recordType, r]));
  const achieved = new Set<PersonalRecordType>();
  if (!current.hasNoPerformanceRecord) {
    for (const s of currSets) {
      if (!s.isCompleted) continue;
      const mw = extractMaxWeight(s, lt);
      const pmw = prByType.get('MAX_WEIGHT')?.value;
      if (mw !== null && pmw !== undefined && mw > pmw) achieved.add('MAX_WEIGHT');

      const mr = extractMaxReps(s);
      const pmr = prByType.get('MAX_REPS')?.value;
      if (mr !== null && pmr !== undefined && mr > pmr) achieved.add('MAX_REPS');

      const sv = calculateSetVolume(
        s,
        lt,
        mode,
        bodyweightKg,
        countsBodyweightTowardVolume(current.exerciseNameSnapshot)
      ).weightedVolumeKg;
      const psv = prByType.get('MAX_SET_VOLUME')?.value;
      if (sv !== null && psv !== undefined && sv > psv) achieved.add('MAX_SET_VOLUME');

      const e1 = calculateBestSet1Rm(s, lt);
      const pe1 = prByType.get('ESTIMATED_1RM')?.value;
      if (e1 !== null && pe1 !== undefined && e1 > pe1) achieved.add('ESTIMATED_1RM');
    }
  }

  return {
    hasPreviousRecord: previous !== null,
    previousWorkoutDateEpochDay: previousDateEpochDay,
    previousSetsFormatted,
    setComparisons,
    previousVolumeKg: prevVol,
    currentVolumeKg: currVol,
    volumeDeltaKg: volDelta,
    volumeDeltaPercent: volPct,
    repsDeltaTotal,
    achievedPrTypes: Array.from(achieved),
  };
}

export function computeAllPersonalRecords(
  workouts: Workout[],
  mode: DumbbellVolumeMode = 'SINGLE_AS_ENTERED',
  bodyweightKg: number | null = null
): PersonalRecord[] {
  const best = new Map<string, PersonalRecord>();
  let idSeq = 1;

  const chrono = workouts
    .filter((w) => w.status === 'COMPLETED')
    .sort((a, b) => a.dateEpochDay - b.dateEpochDay || a.startedAtMillis - b.startedAtMillis);

  const consider = (cand: Omit<PersonalRecord, 'id'>) => {
    const key = `${cand.exerciseId}:${cand.recordType}`;
    const existing = best.get(key);
    if (!existing || cand.value > existing.value + 1e-6) {
      best.set(key, { ...cand, id: existing?.id ?? idSeq++ });
    }
  };

  for (const w of chrono) {
    for (const we of w.exercises) {
      if (we.exerciseId === null || we.hasNoPerformanceRecord) continue;
      const lt = we.loadTypeSnapshot;
      for (const s of we.sets) {
        if (!s.isCompleted || s.setType === 'WARMUP') continue;
        const mw = extractMaxWeight(s, lt);
        if (mw !== null && mw > 0) {
          consider({
            exerciseId: we.exerciseId,
            exerciseNameSnapshot: we.exerciseNameSnapshot,
            recordType: 'MAX_WEIGHT',
            value: mw,
            weightKg: mw,
            reps: s.reps,
            workoutId: w.id,
            setId: s.id,
            achievedDateEpochDay: w.dateEpochDay,
            achievedAtMillis: w.finishedAtMillis ?? w.startedAtMillis,
          });
        }
        const mr = extractMaxReps(s);
        if (mr !== null && mr > 0) {
          consider({
            exerciseId: we.exerciseId,
            exerciseNameSnapshot: we.exerciseNameSnapshot,
            recordType: 'MAX_REPS',
            value: mr,
            weightKg: s.weightKg ?? s.additionalWeightKg,
            reps: mr,
            workoutId: w.id,
            setId: s.id,
            achievedDateEpochDay: w.dateEpochDay,
            achievedAtMillis: w.finishedAtMillis ?? w.startedAtMillis,
          });
        }
        const sv = calculateSetVolume(
          s,
          lt,
          mode,
          bodyweightKg,
          countsBodyweightTowardVolume(we.exerciseNameSnapshot)
        ).weightedVolumeKg;
        if (sv !== null && sv > 0) {
          consider({
            exerciseId: we.exerciseId,
            exerciseNameSnapshot: we.exerciseNameSnapshot,
            recordType: 'MAX_SET_VOLUME',
            value: sv,
            weightKg: s.weightKg,
            reps: s.reps,
            workoutId: w.id,
            setId: s.id,
            achievedDateEpochDay: w.dateEpochDay,
            achievedAtMillis: w.finishedAtMillis ?? w.startedAtMillis,
          });
        }
        const e1 = calculateBestSet1Rm(s, lt);
        if (e1 !== null && e1 > 0) {
          consider({
            exerciseId: we.exerciseId,
            exerciseNameSnapshot: we.exerciseNameSnapshot,
            recordType: 'ESTIMATED_1RM',
            value: e1,
            weightKg: s.weightKg,
            reps: s.reps,
            workoutId: w.id,
            setId: s.id,
            achievedDateEpochDay: w.dateEpochDay,
            achievedAtMillis: w.finishedAtMillis ?? w.startedAtMillis,
          });
        }
      }
    }
  }
  return Array.from(best.values()).sort((a, b) => b.achievedDateEpochDay - a.achievedDateEpochDay);
}

export function diffNewPersonalRecords(
  previous: PersonalRecord[],
  updated: PersonalRecord[],
  targetWorkoutId: number
): AchievedPrAlert[] {
  const prevMap = new Map(previous.map((p) => [`${p.exerciseId}:${p.recordType}`, p]));
  const alerts: AchievedPrAlert[] = [];
  for (const u of updated) {
    if (u.workoutId !== targetWorkoutId) continue;
    const p = prevMap.get(`${u.exerciseId}:${u.recordType}`);
    if (!p || u.value > p.value + 1e-6) {
      const isTimed = isTimedHoldExercise(u.exerciseNameSnapshot);
      const detail =
        u.recordType === 'MAX_REPS'
          ? isTimed
            ? `${Math.round(u.value)}s`
            : `${Math.round(u.value)} reps`
          : u.recordType === 'MAX_WEIGHT'
          ? `${formatWeight(u.value)} kg`
          : u.recordType === 'MAX_SET_VOLUME'
          ? `${formatWeight(u.value)} kg vol`
          : `${formatWeight(u.value)} kg 1RM`;
      alerts.push({
        exerciseId: u.exerciseId,
        exerciseName: u.exerciseNameSnapshot,
        recordType: u.recordType,
        newValue: u.value,
        previousValue: p?.value ?? null,
        detailText: detail,
      });
    }
  }
  return alerts;
}

// ==================== FRACTIONAL EFFECTIVE SETS MUSCLE MAP ENGINE ====================
export interface MuscleContribution {
  workoutDateEpochDay: number;
  exerciseName: string;
  workingSets: number;
  isPrimary: boolean;
  effectiveSetsAdded: number;
}

export interface MuscleWeeklyStatus {
  muscle: TargetMuscle;
  directSets: number;
  secondarySets: number;
  effectiveSets: number;
  sessionsTrained: number;
  targetFullVolumeSets: number;
  heatLevel: MuscleHeatLevel;
  contributions: MuscleContribution[];
}

export interface WeeklyAnatomySummary {
  periodMode: AnatomyPeriodMode;
  rangeStartEpochDay: number;
  rangeEndEpochDay: number;
  workoutCountInRange: number;
  targetFullVolumeSets: number;
  musclesByTarget: Record<TargetMuscle, MuscleWeeklyStatus>;
  highOrFullCount: number;
  lightOrModerateCount: number;
  untouchedCount: number;
}

export function mondayBoundsFor(referenceEpochDay: number, weekOffset = 0): [number, number] {
  const d = epochDayToDate(referenceEpochDay);
  const dow = d.getUTCDay(); // 0=Sun, 1=Mon, ... 6=Sat
  const daysSinceMon = (dow + 6) % 7;
  const monEpoch = referenceEpochDay - daysSinceMon + weekOffset * 7;
  return [monEpoch, monEpoch + 6];
}

export function computeWeeklyMuscleAnatomy(
  workouts: Workout[],
  referenceEpochDay: number = todayEpochDay(),
  weekOffset = 0,
  periodMode: AnatomyPeriodMode = 'WEEK'
): WeeklyAnatomySummary {
  const [startEpoch, endEpoch, targetFullSets] =
    periodMode === 'DAYS_30'
      ? [referenceEpochDay - 29, referenceEpochDay, 48]
      : [...mondayBoundsFor(referenceEpochDay, weekOffset), 12];

  const inRange = workouts
    .filter((w) => w.status === 'COMPLETED' && w.dateEpochDay >= startEpoch && w.dateEpochDay <= endEpoch)
    .sort((a, b) => a.dateEpochDay - b.dateEpochDay);

  const direct = new Map<TargetMuscle, number>();
  const secondary = new Map<TargetMuscle, number>();
  const sessions = new Map<TargetMuscle, Set<number>>();
  const contribs = new Map<TargetMuscle, MuscleContribution[]>();

  for (const w of inRange) {
    if (w.category === 'CARDIO') continue;
    for (const we of w.exercises) {
      if (we.hasNoPerformanceRecord) continue;
      if (detectCardioType(we.exerciseNameSnapshot) !== 'NONE') continue;
      const workingSets = we.sets.filter(
        (s) => s.isCompleted && s.setType !== 'WARMUP' && (s.reps !== null || s.weightKg !== null || s.stages.length > 0)
      ).length;
      if (workingSets <= 0) continue;

      const pList =
        we.primaryMusclesSnapshot.length > 0
          ? Array.from(new Set(we.primaryMusclesSnapshot))
          : defaultPrimaryFor(we.exerciseNameSnapshot, we.muscleGroupSnapshot);
      const sList = (
        we.secondaryMusclesSnapshot.length > 0
          ? we.secondaryMusclesSnapshot
          : we.primaryMusclesSnapshot.length === 0
          ? defaultSecondaryFor(we.exerciseNameSnapshot)
          : []
      ).filter((m, i, arr) => arr.indexOf(m) === i && !pList.includes(m));

      for (const m of pList) {
        direct.set(m, (direct.get(m) ?? 0) + workingSets);
        if (!sessions.has(m)) sessions.set(m, new Set());
        sessions.get(m)!.add(w.dateEpochDay);
        if (!contribs.has(m)) contribs.set(m, []);
        contribs.get(m)!.push({
          workoutDateEpochDay: w.dateEpochDay,
          exerciseName: we.exerciseNameSnapshot,
          workingSets,
          isPrimary: true,
          effectiveSetsAdded: workingSets,
        });
      }
      for (const m of sList) {
        secondary.set(m, (secondary.get(m) ?? 0) + workingSets);
        if (!sessions.has(m)) sessions.set(m, new Set());
        sessions.get(m)!.add(w.dateEpochDay);
        if (!contribs.has(m)) contribs.set(m, []);
        contribs.get(m)!.push({
          workoutDateEpochDay: w.dateEpochDay,
          exerciseName: we.exerciseNameSnapshot,
          workingSets,
          isPrimary: false,
          effectiveSetsAdded: workingSets * 0.5,
        });
      }
    }
  }

  const scale = targetFullSets / 12;
  const musclesByTarget = {} as Record<TargetMuscle, MuscleWeeklyStatus>;
  let highOrFullCount = 0;
  let lightOrModerateCount = 0;
  let untouchedCount = 0;

  for (const m of ALL_TARGET_MUSCLES) {
    const d = direct.get(m) ?? 0;
    const s = secondary.get(m) ?? 0;
    const eff = d + s * 0.5;
    const norm = eff / scale;
    let heatLevel: MuscleHeatLevel;
    if (eff <= 0) {
      heatLevel = 'UNTOUCHED';
      untouchedCount++;
    } else if (norm >= 12 - 1e-9) {
      heatLevel = 'FULL_VOLUME';
      highOrFullCount++;
    } else if (norm >= 8 - 1e-9) {
      heatLevel = 'HIGH';
      highOrFullCount++;
    } else if (norm >= 4 - 1e-9) {
      heatLevel = 'MODERATE';
      lightOrModerateCount++;
    } else {
      heatLevel = 'LIGHT';
      lightOrModerateCount++;
    }
    musclesByTarget[m] = {
      muscle: m,
      directSets: d,
      secondarySets: s,
      effectiveSets: eff,
      sessionsTrained: sessions.get(m)?.size ?? 0,
      targetFullVolumeSets: targetFullSets,
      heatLevel,
      contributions: contribs.get(m) ?? [],
    };
  }

  return {
    periodMode,
    rangeStartEpochDay: startEpoch,
    rangeEndEpochDay: endEpoch,
    workoutCountInRange: inRange.length,
    targetFullVolumeSets: targetFullSets,
    musclesByTarget,
    highOrFullCount,
    lightOrModerateCount,
    untouchedCount,
  };
}

export interface ChartPoint {
  dateEpochDay: number;
  label: string;
  value: number;
}

export function filterWorkoutsByTimeRange(workouts: Workout[], range: TimeRangeFilter): Workout[] {
  if (range === 'ALL') return workouts;
  const months = range === '1M' ? 1 : range === '3M' ? 3 : range === '6M' ? 6 : 12;
  const ref = Math.max(todayEpochDay(), ...workouts.map((w) => w.dateEpochDay));
  const d = epochDayToDate(ref);
  d.setUTCMonth(d.getUTCMonth() - months);
  const cutoff = dateToEpochDay(d);
  return workouts.filter((w) => w.dateEpochDay >= cutoff);
}

export function computeExerciseProgressCharts(
  exerciseId: number,
  exerciseName: string,
  workouts: Workout[],
  range: TimeRangeFilter,
  mode: DumbbellVolumeMode,
  bodyweightKg: number | null = null
) {
  const normName = normalizeExerciseName(exerciseName);
  const filtered = filterWorkoutsByTimeRange(
    workouts.filter((w) => w.status === 'COMPLETED'),
    range
  ).sort((a, b) => a.dateEpochDay - b.dateEpochDay || a.startedAtMillis - b.startedAtMillis);

  const weightPoints: ChartPoint[] = [];
  const oneRmPoints: ChartPoint[] = [];
  const volumePoints: ChartPoint[] = [];
  const repsPoints: ChartPoint[] = [];
  let sessions = 0;

  for (const w of filtered) {
    const matches = w.exercises.filter(
      (we) => we.exerciseId === exerciseId || normalizeExerciseName(we.exerciseNameSnapshot) === normName
    );
    const label = formatEpochDayShort(w.dateEpochDay);
    for (const we of matches) {
      sessions++;
      if (we.hasNoPerformanceRecord) continue;
      const lt = we.loadTypeSnapshot;
      const valid = we.sets.filter((s) => s.isCompleted && s.setType !== 'WARMUP');
      const maxW = valid.map((s) => extractMaxWeight(s, lt)).filter((v): v is number => v !== null);
      const max1 = valid.map((s) => calculateBestSet1Rm(s, lt)).filter((v): v is number => v !== null);
      const vol = calculateExerciseVolume(we, mode, bodyweightKg);
      const reps = calculateExerciseTotalReps(we);
      if (maxW.length > 0) weightPoints.push({ dateEpochDay: w.dateEpochDay, label, value: Math.max(...maxW) });
      if (max1.length > 0) oneRmPoints.push({ dateEpochDay: w.dateEpochDay, label, value: Math.max(...max1) });
      if (vol !== null) volumePoints.push({ dateEpochDay: w.dateEpochDay, label, value: vol });
      if (reps !== null) repsPoints.push({ dateEpochDay: w.dateEpochDay, label, value: reps });
    }
  }

  return { sessions, weightPoints, oneRmPoints, volumePoints, repsPoints };
}

export interface RecentImprovement {
  exerciseName: string;
  workoutDateEpochDay: number;
  summary: string;
  deltaText: string;
}

export function computeRecentImprovements(
  workouts: Workout[],
  mode: DumbbellVolumeMode = 'SINGLE_AS_ENTERED',
  limit = 6,
  bodyweightKg: number | null = null
): RecentImprovement[] {
  const completed = workouts
    .filter((w) => w.status === 'COMPLETED')
    .sort((a, b) => b.dateEpochDay - a.dateEpochDay || b.startedAtMillis - a.startedAtMillis);

  const out: RecentImprovement[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < completed.length && out.length < limit; i++) {
    const currW = completed[i];
    for (const currWe of currW.exercises) {
      if (out.length >= limit || currWe.hasNoPerformanceRecord) continue;
      const key =
        currWe.exerciseId !== null
          ? `id:${currWe.exerciseId}`
          : `name:${normalizeExerciseName(currWe.exerciseNameSnapshot)}`;
      if (seen.has(key)) continue;

      let prevWe: WorkoutExercise | null = null;
      let prevDate: number | null = null;
      for (let j = i + 1; j < completed.length; j++) {
        const match = completed[j].exercises.find(
          (e) =>
            (currWe.exerciseId !== null && e.exerciseId === currWe.exerciseId) ||
            normalizeExerciseName(e.exerciseNameSnapshot) === normalizeExerciseName(currWe.exerciseNameSnapshot)
        );
        if (match && !match.hasNoPerformanceRecord) {
          prevWe = match;
          prevDate = completed[j].dateEpochDay;
          break;
        }
      }
      if (!prevWe || prevDate === null) continue;

      const comp = compareExercisePerformance(currWe, prevWe, prevDate, [], mode, bodyweightKg);
      if (comp.volumeDeltaKg !== null && comp.volumeDeltaKg > 0.5) {
        seen.add(key);
        const pct = comp.volumeDeltaPercent !== null ? ` (+${Math.round(comp.volumeDeltaPercent)}%)` : '';
        out.push({
          exerciseName: currWe.exerciseNameSnapshot,
          workoutDateEpochDay: currW.dateEpochDay,
          summary: `Volume up vs ${formatEpochDayShort(prevDate)}`,
          deltaText: `+${formatWeight(comp.volumeDeltaKg)} kg${pct}`,
        });
      } else if (comp.repsDeltaTotal !== null && comp.repsDeltaTotal > 0) {
        seen.add(key);
        out.push({
          exerciseName: currWe.exerciseNameSnapshot,
          workoutDateEpochDay: currW.dateEpochDay,
          summary: `Total reps up vs ${formatEpochDayShort(prevDate)}`,
          deltaText: `+${comp.repsDeltaTotal} reps`,
        });
      }
    }
  }
  return out;
}
