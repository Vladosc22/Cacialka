export const MUSCLES = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs',
  'quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors',
] as const;
export type MuscleId = (typeof MUSCLES)[number];

export const MUSCLE_LABEL: Record<MuscleId, string> = {
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps',
  forearms: 'Forearms', abs: 'Abs', quads: 'Quadriceps', hamstrings: 'Hamstrings', glutes: 'Glutes',
  calves: 'Calves', adductors: 'Adductors', abductors: 'Abductors',
};

export const EQUIPMENT = ['barbell', 'dumbbell', 'ez-bar', 'cable', 'machine', 'bodyweight', 'kettlebell', 'band', 'other'] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const EXERCISE_TYPES = ['compound', 'isolation', 'core'] as const;
export type ExerciseType = (typeof EXERCISE_TYPES)[number];

export const PATTERNS = ['push', 'pull', 'squat', 'hinge', 'lunge', 'raise', 'curl', 'extension', 'core'] as const;
export type Pattern = (typeof PATTERNS)[number];

export interface Exercise {
  id: string;
  name: string;
  primary: MuscleId;
  secondary: MuscleId[];
  equipment: Equipment;
  type: ExerciseType;
  pattern: Pattern;
  description: string;
  instructions: string[];
  image?: string; // data URL for user-supplied images
  custom: boolean;
  defaultRest: number; // seconds
  createdAt: number;
}

export interface Favorite { exerciseId: string; createdAt: number }

export interface Routine {
  id: string;
  name: string;
  description: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface RoutineExercise {
  id: string;
  routineId: string;
  exerciseId: string;
  order: number;
  sets: number;
  reps: string; // target, e.g. "6-8"
  targetWeight: number | null;
  targetRpe: number | null;
  rest: number; // seconds
  notes: string;
}

export interface Session {
  id: string;
  name: string;
  routineId: string | null;
  date: string; // YYYY-MM-DD local, day the workout belongs to
  startedAt: number;
  endedAt: number | null;
  status: 'active' | 'completed';
  notes: string;
}

export interface SessionExercise {
  id: string;
  sessionId: string;
  exerciseId: string;
  order: number;
  rest: number;
  notes: string;
  targetReps: string;
}

export interface SetEntry {
  id: string;
  sessionId: string;
  sessionExerciseId: string;
  order: number;
  weight: number | null;
  reps: number | null;
  rpe: number | null;
  completed: boolean;
  completedAt: number | null;
  warmup?: boolean; // warm-up sets never count toward volume, stats or PRs
}

export type PrKind = 'weight' | 'reps' | 'e1rm' | 'volume' | 'range';

export interface PersonalRecord {
  id: string;
  exerciseId: string;
  sessionId: string;
  date: string;
  kind: PrKind;
  range: string | null; // for kind 'range': '1-3', '4-6', '7-10', '11-15'
  value: number;
  weight: number;
  reps: number;
  previous: number;
}

export interface CalendarEvent {
  id: string;
  date: string;
  kind: 'scheduled' | 'rest';
  routineId: string | null;
}

export interface Note {
  id: string;
  scope: 'general' | 'exercise';
  exerciseId: string | null;
  text: string;
  createdAt: number;
  updatedAt: number;
}

export interface Setting { key: string; value: unknown }

export interface BodyweightEntry { id: string; date: string; kg: number; createdAt: number }
