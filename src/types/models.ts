export type WorkoutCategory = 'PUSH' | 'PULL' | 'LEG_ABS' | 'CARDIO';

export type MuscleGroup =
  | 'CHEST'
  | 'SHOULDERS'
  | 'TRICEPS'
  | 'BACK'
  | 'BICEPS'
  | 'LEGS'
  | 'ABS'
  | 'FULL_BODY';

export type TargetMuscle =
  | 'UPPER_CHEST'
  | 'MID_CHEST'
  | 'LOWER_CHEST'
  | 'FRONT_DELTS'
  | 'SIDE_DELTS'
  | 'REAR_DELTS'
  | 'EXTERNAL_ROTATORS'
  | 'UPPER_TRAPS'
  | 'MID_BACK'
  | 'LATS'
  | 'LOWER_BACK'
  | 'BICEPS'
  | 'BRACHIALIS'
  | 'FOREARMS'
  | 'TRICEPS_LONG_HEAD'
  | 'TRICEPS_LATERAL_MEDIAL'
  | 'UPPER_ABS'
  | 'LOWER_ABS'
  | 'OBLIQUES_CORE'
  | 'QUADS'
  | 'HAMSTRINGS'
  | 'GLUTES'
  | 'CALVES';

export type EquipmentType =
  | 'BARBELL'
  | 'DUMBBELL'
  | 'MACHINE'
  | 'CABLE'
  | 'BODYWEIGHT'
  | 'EZ_BAR'
  | 'SMITH_MACHINE'
  | 'OTHER';

export type ExerciseLoadType =
  | 'STANDARD'
  | 'UNILATERAL'
  | 'DUMBBELL_SINGLE'
  | 'DUMBBELL_COMBINED'
  | 'BODYWEIGHT';

export type WorkoutStatus = 'IN_PROGRESS' | 'COMPLETED';
export type SetType = 'NORMAL' | 'DROP_SET' | 'BODYWEIGHT' | 'WARMUP';
export type PersonalRecordType = 'MAX_WEIGHT' | 'MAX_REPS' | 'MAX_SET_VOLUME' | 'ESTIMATED_1RM';
export type DumbbellVolumeMode = 'SINGLE_AS_ENTERED' | 'DOUBLE_PER_DUMBBELL';
export type TimeRangeFilter = '1M' | '3M' | '6M' | '1Y' | 'ALL';
export type AnatomyPeriodMode = 'WEEK' | 'DAYS_30' | 'UNTRAINED';
export type MuscleHeatLevel = 'UNTOUCHED' | 'LIGHT' | 'MODERATE' | 'HIGH' | 'FULL_VOLUME';
export type ImportConflictPolicy = 'SKIP_DUPLICATES' | 'UPDATE_MATCHING' | 'REPLACE_ALL';
export type AppThemeId = 'MIDNIGHT' | 'AMOLED' | 'CRIMSON' | 'EMERALD' | 'LIGHT';
export type CardioSpeedUnit = 'KMH' | 'MPH' | 'MS';
export type CardioDistanceUnit = 'KM' | 'M' | 'MI';

export const CARDIO_SPEED_UNITS: { id: CardioSpeedUnit; label: string }[] = [
  { id: 'KMH', label: 'km/h' },
  { id: 'MPH', label: 'mph' },
  { id: 'MS', label: 'm/s' },
];

export const CARDIO_DISTANCE_UNITS: { id: CardioDistanceUnit; label: string }[] = [
  { id: 'KM', label: 'km' },
  { id: 'M', label: 'm' },
  { id: 'MI', label: 'mi' },
];

export const APP_THEMES: { id: AppThemeId; label: string; desc: string; bg: string; accent: string }[] = [
  { id: 'MIDNIGHT', label: 'Midnight', desc: 'Dark slate & cyan', bg: '#0B0E14', accent: '#38BDF8' },
  { id: 'AMOLED', label: 'AMOLED Black', desc: 'Pure #000000 OLED', bg: '#000000', accent: '#22D3EE' },
  { id: 'CRIMSON', label: 'Crimson Iron', desc: 'Obsidian & crimson red', bg: '#110B0E', accent: '#F43F5E' },
  { id: 'EMERALD', label: 'Emerald Pulse', desc: 'Charcoal & emerald', bg: '#09110E', accent: '#10B981' },
  { id: 'LIGHT', label: 'Clean Light', desc: 'Bright daytime mode', bg: '#F1F5F9', accent: '#0284C7' },
];

export interface Exercise {
  id: number;
  name: string;
  normalizedName: string;
  muscleGroup: MuscleGroup;
  equipment: EquipmentType;
  category: WorkoutCategory;
  loadType: ExerciseLoadType;
  isCustom: boolean;
  isArchived: boolean;
  notes: string;
  createdAt: number;
  updatedAt: number;
  primaryMuscles: TargetMuscle[];
  secondaryMuscles: TargetMuscle[];
}

export interface DropSetStage {
  id: number;
  setId: number;
  stageOrder: number;
  weightKg: number | null;
  reps: number | null;
  isApproximate: boolean;
}

export interface ExerciseSet {
  id: number;
  workoutExerciseId: number;
  setNumber: number;
  setType: SetType;
  weightKg: number | null;
  additionalWeightKg: number | null;
  reps: number | null;
  durationSeconds?: number | null;
  speedKmh?: number | null;
  inclinePercent?: number | null;
  distanceKm?: number | null;
  isApproximate: boolean;
  isCompleted: boolean;
  notes: string;
  createdAt: number;
  stages: DropSetStage[];
}

export interface WorkoutExercise {
  id: number;
  workoutId: number;
  exerciseId: number | null;
  exerciseNameSnapshot: string;
  muscleGroupSnapshot: MuscleGroup;
  equipmentSnapshot: EquipmentType;
  loadTypeSnapshot: ExerciseLoadType;
  orderIndex: number;
  notes: string;
  hasNoPerformanceRecord: boolean;
  primaryMusclesSnapshot: TargetMuscle[];
  secondaryMusclesSnapshot: TargetMuscle[];
  sets: ExerciseSet[];
}

export interface Workout {
  id: number;
  dateEpochDay: number;
  startedAtMillis: number;
  finishedAtMillis: number | null;
  category: WorkoutCategory;
  customSplitLabel?: string;
  status: WorkoutStatus;
  notes: string;
  createdAt: number;
  updatedAt: number;
  exercises: WorkoutExercise[];
}

export interface PersonalRecord {
  id: number;
  exerciseId: number;
  exerciseNameSnapshot: string;
  recordType: PersonalRecordType;
  value: number;
  weightKg: number | null;
  reps: number | null;
  workoutId: number | null;
  setId: number | null;
  achievedDateEpochDay: number;
  achievedAtMillis: number;
}

export interface UserSettings {
  id: number;
  weightIncrementKg: number;
  fineWeightIncrementKg: number;
  dumbbellVolumeMode: DumbbellVolumeMode;
  bodyweightKg: number | null;
  isSeedInitialized: boolean;
  lastBackupAtMillis: number | null;
  useAmoledBlack: boolean;
  appTheme?: AppThemeId;
  cardioSpeedUnit?: CardioSpeedUnit;
  cardioDistanceUnit?: CardioDistanceUnit;
}

export interface WorkoutPlan {
  id: number;
  name: string;
  category: WorkoutCategory;
  customSplitLabel?: string;
  exerciseIds: number[];
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface IronLogState {
  exercises: Exercise[];
  workouts: Workout[];
  personalRecords: PersonalRecord[];
  workoutPlans: WorkoutPlan[];
  settings: UserSettings;
  nextId: number;
}

export interface AchievedPrAlert {
  exerciseId: number;
  exerciseName: string;
  recordType: PersonalRecordType;
  newValue: number;
  previousValue: number | null;
  detailText: string;
}

export const CATEGORY_META: Record<WorkoutCategory, { label: string; muscles: string; color: string }> = {
  PUSH: { label: 'Push', muscles: 'Chest, Shoulders, Triceps', color: '#38BDF8' },
  PULL: { label: 'Pull', muscles: 'Back, Biceps', color: '#34D399' },
  LEG_ABS: { label: 'Leg & Abs', muscles: 'Legs, Abs', color: '#F59E0B' },
  CARDIO: { label: 'Cardio', muscles: 'Running, Jump Rope, Endurance', color: '#F43F5E' },
};

export const MUSCLE_GROUP_LABEL: Record<MuscleGroup, string> = {
  CHEST: 'Chest',
  SHOULDERS: 'Shoulders',
  TRICEPS: 'Triceps',
  BACK: 'Back',
  BICEPS: 'Biceps',
  LEGS: 'Legs',
  ABS: 'Abs',
  FULL_BODY: 'Full Body',
};

export const EQUIPMENT_LABEL: Record<EquipmentType, string> = {
  BARBELL: 'Barbell',
  DUMBBELL: 'Dumbbell',
  MACHINE: 'Machine',
  CABLE: 'Cable',
  BODYWEIGHT: 'Bodyweight',
  EZ_BAR: 'Z-Bar / EZ-Bar',
  SMITH_MACHINE: 'Smith Machine',
  OTHER: 'Other',
};

export const LOAD_TYPE_META: Record<ExerciseLoadType, { label: string; short: string }> = {
  STANDARD: { label: 'Standard (Both Sides)', short: 'kg' },
  UNILATERAL: { label: 'Single Arm / Unilateral (L/R)', short: 'kg/side' },
  DUMBBELL_SINGLE: { label: 'Single Dumbbell', short: 'kg/db' },
  DUMBBELL_COMBINED: { label: 'Combined Dumbbells', short: 'kg total' },
  BODYWEIGHT: { label: 'Bodyweight', short: 'BW' },
};

export const PR_TYPE_LABEL: Record<PersonalRecordType, string> = {
  MAX_WEIGHT: 'Max Weight',
  MAX_REPS: 'Max Reps',
  MAX_SET_VOLUME: 'Max Set Volume',
  ESTIMATED_1RM: 'Estimated 1RM',
};

export const TARGET_MUSCLE_META: Record<
  TargetMuscle,
  { name: string; short: string; group: MuscleGroup }
> = {
  UPPER_CHEST: { name: 'Upper Chest', short: 'Upper Chest', group: 'CHEST' },
  MID_CHEST: { name: 'Mid Chest', short: 'Mid Chest', group: 'CHEST' },
  LOWER_CHEST: { name: 'Lower Chest', short: 'Lower Chest', group: 'CHEST' },
  FRONT_DELTS: { name: 'Front Delts', short: 'Front Delt', group: 'SHOULDERS' },
  SIDE_DELTS: { name: 'Side Delts', short: 'Side Delt', group: 'SHOULDERS' },
  REAR_DELTS: { name: 'Rear Delts', short: 'Rear Delt', group: 'SHOULDERS' },
  EXTERNAL_ROTATORS: { name: 'External Rotators', short: 'Rotators', group: 'SHOULDERS' },
  UPPER_TRAPS: { name: 'Upper Traps', short: 'Upper Traps', group: 'BACK' },
  MID_BACK: { name: 'Mid Back (Rhomboids / Traps)', short: 'Mid Back', group: 'BACK' },
  LATS: { name: 'Lats', short: 'Lats', group: 'BACK' },
  LOWER_BACK: { name: 'Lower Back (Erectors)', short: 'Lower Back', group: 'BACK' },
  BICEPS: { name: 'Biceps (Short & Long Head)', short: 'Biceps', group: 'BICEPS' },
  BRACHIALIS: { name: 'Brachialis', short: 'Brachialis', group: 'BICEPS' },
  FOREARMS: { name: 'Forearms (Brachioradialis)', short: 'Forearms', group: 'BICEPS' },
  TRICEPS_LONG_HEAD: { name: 'Triceps (Long Head)', short: 'Triceps Long', group: 'TRICEPS' },
  TRICEPS_LATERAL_MEDIAL: { name: 'Triceps (Lat & Med Head)', short: 'Triceps Lat/Med', group: 'TRICEPS' },
  UPPER_ABS: { name: 'Upper Abs', short: 'Upper Abs', group: 'ABS' },
  LOWER_ABS: { name: 'Lower Abs', short: 'Lower Abs', group: 'ABS' },
  OBLIQUES_CORE: { name: 'Core / Obliques', short: 'Obliques', group: 'ABS' },
  QUADS: { name: 'Quads', short: 'Quads', group: 'LEGS' },
  HAMSTRINGS: { name: 'Hamstrings', short: 'Hamstrings', group: 'LEGS' },
  GLUTES: { name: 'Glutes', short: 'Glutes', group: 'LEGS' },
  CALVES: { name: 'Calves', short: 'Calves', group: 'LEGS' },
};

export const ALL_TARGET_MUSCLES = Object.keys(TARGET_MUSCLE_META) as TargetMuscle[];
export const ALL_CATEGORIES: WorkoutCategory[] = ['PUSH', 'PULL', 'LEG_ABS', 'CARDIO'];
export const ALL_MUSCLE_GROUPS: MuscleGroup[] = [
  'CHEST',
  'SHOULDERS',
  'TRICEPS',
  'BACK',
  'BICEPS',
  'LEGS',
  'ABS',
  'FULL_BODY',
];
export const ALL_EQUIPMENT: EquipmentType[] = [
  'BARBELL',
  'DUMBBELL',
  'MACHINE',
  'CABLE',
  'BODYWEIGHT',
  'EZ_BAR',
  'SMITH_MACHINE',
  'OTHER',
];
export const ALL_LOAD_TYPES: ExerciseLoadType[] = [
  'STANDARD',
  'UNILATERAL',
  'DUMBBELL_SINGLE',
  'DUMBBELL_COMBINED',
  'BODYWEIGHT',
];

export function normalizeExerciseName(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function defaultMusclesForGroup(group: MuscleGroup): TargetMuscle[] {
  switch (group) {
    case 'CHEST':
      return ['MID_CHEST'];
    case 'SHOULDERS':
      return ['FRONT_DELTS', 'SIDE_DELTS'];
    case 'TRICEPS':
      return ['TRICEPS_LATERAL_MEDIAL', 'TRICEPS_LONG_HEAD'];
    case 'BACK':
      return ['LATS', 'MID_BACK'];
    case 'BICEPS':
      return ['BICEPS'];
    case 'LEGS':
      return ['QUADS', 'HAMSTRINGS', 'GLUTES'];
    case 'ABS':
      return ['UPPER_ABS', 'LOWER_ABS'];
    default:
      return ['QUADS', 'LATS', 'MID_CHEST', 'OBLIQUES_CORE'];
  }
}

export function todayEpochDay(): number {
  const now = new Date();
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
}

export function epochDayToDate(epochDay: number): Date {
  return new Date(epochDay * 86_400_000);
}

export function dateToEpochDay(d: Date): number {
  return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 86_400_000);
}

export function formatEpochDay(epochDay: number, withWeekday = false): string {
  const d = epochDayToDate(epochDay);
  return d.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    weekday: withWeekday ? 'short' : undefined,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatEpochDayShort(epochDay: number): string {
  const d = epochDayToDate(epochDay);
  return d.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  });
}

export function formatEpochDayIso(epochDay: number): string {
  const d = epochDayToDate(epochDay);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
