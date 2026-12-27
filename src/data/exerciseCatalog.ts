import {
  EquipmentType,
  Exercise,
  ExerciseLoadType,
  MuscleGroup,
  TargetMuscle,
  WorkoutCategory,
  defaultMusclesForGroup,
  normalizeExerciseName,
} from '../types/models';

export interface BuiltInExerciseSpec {
  name: string;
  muscleGroup: MuscleGroup;
  primaryMuscles: TargetMuscle[];
  secondaryMuscles: TargetMuscle[];
  equipment: EquipmentType;
  category: WorkoutCategory;
  loadType?: ExerciseLoadType;
  notes?: string;
}

/**
 * Clean 35-exercise library with detailed Primary & Secondary anatomical muscles.
 * Ships with ZERO personal workout history so every new user starts completely fresh.
 */
export const BUILT_IN_EXERCISES: BuiltInExerciseSpec[] = [
  // PULL (12)
  {
    name: 'Pull-ups',
    muscleGroup: 'BACK',
    primaryMuscles: ['LATS'],
    secondaryMuscles: ['BICEPS', 'FOREARMS', 'MID_BACK', 'OBLIQUES_CORE'],
    equipment: 'BODYWEIGHT',
    category: 'PULL',
    loadType: 'BODYWEIGHT',
  },
  {
    name: 'Seated Row',
    muscleGroup: 'BACK',
    primaryMuscles: ['MID_BACK', 'LATS'],
    secondaryMuscles: ['REAR_DELTS', 'LOWER_BACK', 'BICEPS', 'FOREARMS'],
    equipment: 'CABLE',
    category: 'PULL',
  },
  {
    name: 'Seated Cable Row (Low Pull / Lats)',
    muscleGroup: 'BACK',
    primaryMuscles: ['LATS'],
    secondaryMuscles: ['MID_BACK', 'LOWER_BACK', 'REAR_DELTS', 'BICEPS', 'FOREARMS'],
    equipment: 'CABLE',
    category: 'PULL',
    notes: 'Low pull toward lower abdomen / waist (lat-focused; lower back stabilizes)',
  },
  {
    name: '45° Back Extension (Hyperextension)',
    muscleGroup: 'BACK',
    primaryMuscles: ['LOWER_BACK', 'GLUTES'],
    secondaryMuscles: ['HAMSTRINGS'],
    equipment: 'BODYWEIGHT',
    category: 'PULL',
    loadType: 'BODYWEIGHT',
    notes: '45° bench hyperextension; add plate weight via BW + extra kg',
  },
  {
    name: 'Cable Pull-Through',
    muscleGroup: 'BACK',
    primaryMuscles: ['LOWER_BACK', 'GLUTES'],
    secondaryMuscles: ['HAMSTRINGS'],
    equipment: 'CABLE',
    category: 'PULL',
    notes: 'Cable rope hip hinge between legs; spine-friendly lower back & glute builder',
  },
  {
    name: 'Plate-Loaded Seated Row',
    muscleGroup: 'BACK',
    primaryMuscles: ['MID_BACK', 'LATS'],
    secondaryMuscles: ['REAR_DELTS', 'BICEPS', 'FOREARMS'],
    equipment: 'MACHINE',
    category: 'PULL',
  },
  {
    name: 'Cable Pullover',
    muscleGroup: 'BACK',
    primaryMuscles: ['LATS'],
    secondaryMuscles: ['TRICEPS_LONG_HEAD', 'OBLIQUES_CORE', 'LOWER_CHEST'],
    equipment: 'CABLE',
    category: 'PULL',
  },
  {
    name: 'Face Pull',
    muscleGroup: 'SHOULDERS',
    primaryMuscles: ['REAR_DELTS', 'EXTERNAL_ROTATORS'],
    secondaryMuscles: ['MID_BACK', 'UPPER_TRAPS'],
    equipment: 'CABLE',
    category: 'PULL',
  },
  {
    name: 'Z-Bar Biceps Curl',
    muscleGroup: 'BICEPS',
    primaryMuscles: ['BICEPS'],
    secondaryMuscles: ['BRACHIALIS', 'FOREARMS'],
    equipment: 'EZ_BAR',
    category: 'PULL',
  },
  {
    name: 'Cable Hammer Curl',
    muscleGroup: 'BICEPS',
    primaryMuscles: ['BRACHIALIS', 'FOREARMS'],
    secondaryMuscles: ['BICEPS'],
    equipment: 'CABLE',
    category: 'PULL',
  },
  {
    name: 'Dumbbell Hammer Curl',
    muscleGroup: 'BICEPS',
    primaryMuscles: ['BRACHIALIS', 'FOREARMS'],
    secondaryMuscles: ['BICEPS'],
    equipment: 'DUMBBELL',
    category: 'PULL',
    loadType: 'DUMBBELL_SINGLE',
  },
  {
    name: 'Lat Pulldown',
    muscleGroup: 'BACK',
    primaryMuscles: ['LATS'],
    secondaryMuscles: ['MID_BACK', 'BICEPS', 'FOREARMS'],
    equipment: 'CABLE',
    category: 'PULL',
  },
  {
    name: 'Barbell Row',
    muscleGroup: 'BACK',
    primaryMuscles: ['MID_BACK', 'LATS'],
    secondaryMuscles: ['REAR_DELTS', 'LOWER_BACK', 'BICEPS', 'FOREARMS'],
    equipment: 'BARBELL',
    category: 'PULL',
  },
  {
    name: 'Single-Arm Dumbbell Row',
    muscleGroup: 'BACK',
    primaryMuscles: ['LATS', 'MID_BACK'],
    secondaryMuscles: ['REAR_DELTS', 'BICEPS', 'FOREARMS'],
    equipment: 'DUMBBELL',
    category: 'PULL',
    loadType: 'DUMBBELL_SINGLE',
  },
  {
    name: 'Incline Dumbbell Curl',
    muscleGroup: 'BICEPS',
    primaryMuscles: ['BICEPS'],
    secondaryMuscles: ['BRACHIALIS', 'FOREARMS'],
    equipment: 'DUMBBELL',
    category: 'PULL',
    loadType: 'DUMBBELL_SINGLE',
  },
  {
    name: 'Biceps Curl Machine',
    muscleGroup: 'BICEPS',
    primaryMuscles: ['BICEPS'],
    secondaryMuscles: ['BRACHIALIS', 'FOREARMS'],
    equipment: 'MACHINE',
    category: 'PULL',
  },
  {
    name: 'Cable Biceps Curl',
    muscleGroup: 'BICEPS',
    primaryMuscles: ['BICEPS'],
    secondaryMuscles: ['BRACHIALIS', 'FOREARMS'],
    equipment: 'CABLE',
    category: 'PULL',
  },
  {
    name: 'Muscle-up',
    muscleGroup: 'BACK',
    primaryMuscles: ['LATS', 'MID_CHEST', 'TRICEPS_LATERAL_MEDIAL'],
    secondaryMuscles: ['FRONT_DELTS', 'BICEPS', 'FOREARMS', 'OBLIQUES_CORE'],
    equipment: 'BODYWEIGHT',
    category: 'PULL',
    loadType: 'BODYWEIGHT',
  },

  // PUSH (13)
  {
    name: 'Chest Press',
    muscleGroup: 'CHEST',
    primaryMuscles: ['MID_CHEST'],
    secondaryMuscles: ['FRONT_DELTS', 'TRICEPS_LATERAL_MEDIAL'],
    equipment: 'MACHINE',
    category: 'PUSH',
  },
  {
    name: 'Barbell Bench Press',
    muscleGroup: 'CHEST',
    primaryMuscles: ['MID_CHEST'],
    secondaryMuscles: ['UPPER_CHEST', 'FRONT_DELTS', 'TRICEPS_LATERAL_MEDIAL'],
    equipment: 'BARBELL',
    category: 'PUSH',
  },
  {
    name: 'Incline Dumbbell Press',
    muscleGroup: 'CHEST',
    primaryMuscles: ['UPPER_CHEST'],
    secondaryMuscles: ['FRONT_DELTS', 'TRICEPS_LATERAL_MEDIAL'],
    equipment: 'DUMBBELL',
    category: 'PUSH',
    loadType: 'DUMBBELL_SINGLE',
  },
  {
    name: 'Incline Dumbbell Chest Press',
    muscleGroup: 'CHEST',
    primaryMuscles: ['UPPER_CHEST', 'MID_CHEST'],
    secondaryMuscles: ['FRONT_DELTS', 'TRICEPS_LATERAL_MEDIAL'],
    equipment: 'DUMBBELL',
    category: 'PUSH',
    loadType: 'DUMBBELL_SINGLE',
  },
  {
    name: 'Cable Chest Fly',
    muscleGroup: 'CHEST',
    primaryMuscles: ['MID_CHEST', 'LOWER_CHEST'],
    secondaryMuscles: ['FRONT_DELTS'],
    equipment: 'CABLE',
    category: 'PUSH',
  },
  {
    name: 'Dips',
    muscleGroup: 'CHEST',
    primaryMuscles: ['LOWER_CHEST', 'TRICEPS_LATERAL_MEDIAL'],
    secondaryMuscles: ['FRONT_DELTS', 'TRICEPS_LONG_HEAD'],
    equipment: 'BODYWEIGHT',
    category: 'PUSH',
    loadType: 'BODYWEIGHT',
  },
  {
    name: 'Dumbbell Shoulder Press',
    muscleGroup: 'SHOULDERS',
    primaryMuscles: ['FRONT_DELTS', 'SIDE_DELTS'],
    secondaryMuscles: ['TRICEPS_LATERAL_MEDIAL', 'UPPER_TRAPS'],
    equipment: 'DUMBBELL',
    category: 'PUSH',
    loadType: 'DUMBBELL_SINGLE',
  },
  {
    name: 'Machine Shoulder Press',
    muscleGroup: 'SHOULDERS',
    primaryMuscles: ['FRONT_DELTS', 'SIDE_DELTS'],
    secondaryMuscles: ['TRICEPS_LATERAL_MEDIAL', 'UPPER_TRAPS'],
    equipment: 'MACHINE',
    category: 'PUSH',
  },
  {
    name: 'Lateral Raise',
    muscleGroup: 'SHOULDERS',
    primaryMuscles: ['SIDE_DELTS'],
    secondaryMuscles: ['UPPER_TRAPS'],
    equipment: 'DUMBBELL',
    category: 'PUSH',
    loadType: 'DUMBBELL_SINGLE',
  },
  {
    name: 'Rear Delt Fly',
    muscleGroup: 'SHOULDERS',
    primaryMuscles: ['REAR_DELTS'],
    secondaryMuscles: ['MID_BACK', 'EXTERNAL_ROTATORS'],
    equipment: 'MACHINE',
    category: 'PUSH',
  },
  {
    name: 'Triceps Pushdown',
    muscleGroup: 'TRICEPS',
    primaryMuscles: ['TRICEPS_LATERAL_MEDIAL'],
    secondaryMuscles: ['TRICEPS_LONG_HEAD'],
    equipment: 'CABLE',
    category: 'PUSH',
  },
  {
    name: 'Overhead Cable Triceps Extension',
    muscleGroup: 'TRICEPS',
    primaryMuscles: ['TRICEPS_LONG_HEAD'],
    secondaryMuscles: ['TRICEPS_LATERAL_MEDIAL'],
    equipment: 'CABLE',
    category: 'PUSH',
    notes: 'Facing away from cable stack, overhead pull',
  },
  {
    name: 'Overhead Dumbbell Triceps Extension',
    muscleGroup: 'TRICEPS',
    primaryMuscles: ['TRICEPS_LONG_HEAD'],
    secondaryMuscles: ['TRICEPS_LATERAL_MEDIAL'],
    equipment: 'DUMBBELL',
    category: 'PUSH',
    loadType: 'DUMBBELL_SINGLE',
  },
  {
    name: 'Back Triceps',
    muscleGroup: 'TRICEPS',
    primaryMuscles: ['TRICEPS_LONG_HEAD'],
    secondaryMuscles: ['TRICEPS_LATERAL_MEDIAL'],
    equipment: 'CABLE',
    category: 'PUSH',
    notes: 'Facing-away overhead cable triceps extension',
  },
  {
    name: 'Push-ups',
    muscleGroup: 'CHEST',
    primaryMuscles: ['MID_CHEST'],
    secondaryMuscles: ['FRONT_DELTS', 'TRICEPS_LATERAL_MEDIAL', 'OBLIQUES_CORE'],
    equipment: 'BODYWEIGHT',
    category: 'PUSH',
    loadType: 'BODYWEIGHT',
  },
  {
    name: 'Diamond Push-ups',
    muscleGroup: 'TRICEPS',
    primaryMuscles: ['TRICEPS_LATERAL_MEDIAL', 'MID_CHEST'],
    secondaryMuscles: ['TRICEPS_LONG_HEAD', 'FRONT_DELTS'],
    equipment: 'BODYWEIGHT',
    category: 'PUSH',
    loadType: 'BODYWEIGHT',
  },

  // LEG & ABS
  {
    name: 'Barbell Squat',
    muscleGroup: 'LEGS',
    primaryMuscles: ['QUADS', 'GLUTES'],
    secondaryMuscles: ['HAMSTRINGS', 'LOWER_BACK', 'OBLIQUES_CORE'],
    equipment: 'BARBELL',
    category: 'LEG_ABS',
  },
  {
    name: 'Smith Machine Squat',
    muscleGroup: 'LEGS',
    primaryMuscles: ['QUADS', 'GLUTES'],
    secondaryMuscles: ['HAMSTRINGS', 'LOWER_BACK', 'OBLIQUES_CORE'],
    equipment: 'SMITH_MACHINE',
    category: 'LEG_ABS',
  },
  {
    name: 'Leg Press',
    muscleGroup: 'LEGS',
    primaryMuscles: ['QUADS', 'GLUTES'],
    secondaryMuscles: ['HAMSTRINGS'],
    equipment: 'MACHINE',
    category: 'LEG_ABS',
  },
  {
    name: 'Romanian Deadlift',
    muscleGroup: 'LEGS',
    primaryMuscles: ['HAMSTRINGS', 'GLUTES'],
    secondaryMuscles: ['LOWER_BACK', 'FOREARMS'],
    equipment: 'BARBELL',
    category: 'LEG_ABS',
  },
  {
    name: 'Leg Extension',
    muscleGroup: 'LEGS',
    primaryMuscles: ['QUADS'],
    secondaryMuscles: [],
    equipment: 'MACHINE',
    category: 'LEG_ABS',
  },
  {
    name: 'Seated Leg Curl',
    muscleGroup: 'LEGS',
    primaryMuscles: ['HAMSTRINGS'],
    secondaryMuscles: ['CALVES'],
    equipment: 'MACHINE',
    category: 'LEG_ABS',
  },
  {
    name: 'Standing Calf Raise',
    muscleGroup: 'LEGS',
    primaryMuscles: ['CALVES'],
    secondaryMuscles: [],
    equipment: 'MACHINE',
    category: 'LEG_ABS',
  },
  {
    name: 'Bulgarian Split Squat',
    muscleGroup: 'LEGS',
    primaryMuscles: ['QUADS', 'GLUTES'],
    secondaryMuscles: ['HAMSTRINGS', 'OBLIQUES_CORE'],
    equipment: 'DUMBBELL',
    category: 'LEG_ABS',
    loadType: 'DUMBBELL_SINGLE',
  },
  {
    name: 'Hanging Leg Raise',
    muscleGroup: 'ABS',
    primaryMuscles: ['LOWER_ABS'],
    secondaryMuscles: ['UPPER_ABS', 'OBLIQUES_CORE', 'FOREARMS'],
    equipment: 'BODYWEIGHT',
    category: 'LEG_ABS',
    loadType: 'BODYWEIGHT',
  },
  {
    name: 'Cable Crunch',
    muscleGroup: 'ABS',
    primaryMuscles: ['UPPER_ABS'],
    secondaryMuscles: ['LOWER_ABS', 'OBLIQUES_CORE'],
    equipment: 'CABLE',
    category: 'LEG_ABS',
  },
  {
    name: 'Ab Wheel Rollout',
    muscleGroup: 'ABS',
    primaryMuscles: ['UPPER_ABS', 'LOWER_ABS', 'OBLIQUES_CORE'],
    secondaryMuscles: ['LATS', 'FRONT_DELTS'],
    equipment: 'BODYWEIGHT',
    category: 'LEG_ABS',
    loadType: 'BODYWEIGHT',
  },
];

const BY_NAME = new Map<string, BuiltInExerciseSpec>(
  BUILT_IN_EXERCISES.map((s) => [normalizeExerciseName(s.name), s])
);
const lowPullRowSpec = BY_NAME.get(normalizeExerciseName('Seated Cable Row (Low Pull / Lats)'));
if (lowPullRowSpec) {
  BY_NAME.set(normalizeExerciseName('Seated Cable Row (Lower Back)'), lowPullRowSpec);
}

export function findCatalogSpec(name: string): BuiltInExerciseSpec | undefined {
  return BY_NAME.get(normalizeExerciseName(name));
}

export function defaultPrimaryFor(name: string, fallbackGroup: MuscleGroup): TargetMuscle[] {
  return findCatalogSpec(name)?.primaryMuscles ?? defaultMusclesForGroup(fallbackGroup);
}

export function defaultSecondaryFor(name: string): TargetMuscle[] {
  return findCatalogSpec(name)?.secondaryMuscles ?? [];
}

export function buildInitialExercises(): Exercise[] {
  const now = Date.now();
  return BUILT_IN_EXERCISES.map((spec, idx) => ({
    id: idx + 1,
    name: spec.name,
    normalizedName: normalizeExerciseName(spec.name),
    muscleGroup: spec.muscleGroup,
    equipment: spec.equipment,
    category: spec.category,
    loadType: spec.loadType ?? 'STANDARD',
    isCustom: false,
    isArchived: false,
    notes: spec.notes ?? '',
    createdAt: now,
    updatedAt: now,
    primaryMuscles: [...spec.primaryMuscles],
    secondaryMuscles: [...spec.secondaryMuscles],
  }));
}
