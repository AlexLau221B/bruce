/**
 * Bruce's UI view model.
 *
 * These types describe a snapshot of the user's health history as the UI needs
 * it. The eventual JSON template is the durable source of truth; an adapter
 * will map that JSON into these view types before the UI renders it.
 */

export type TabId = 'today' | 'body' | 'diet' | 'workout' | 'goals';

export type MealId = 'breakfast' | 'lunch' | 'dinner';

export type FocusAreaId =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'arms'
  | 'core'
  | 'glutes'
  | 'legs'
  | 'full'
  | 'none';

export type BodyMetricField = 'weight' | 'bodyFat' | 'leanMass';
export type BodyMetricId = BodyMetricField;
export type BodyRangeId = '12w' | '26w' | '52w';
export type HistoryRangeId = '15d' | '1m' | '3m' | '6m' | '1y';

export interface Macros {
  protein: number;
  carbs: number;
  fat: number;
}

export interface MealPlan {
  id: MealId;
  time: string;
  items: string[];
  macros: Macros;
}

export interface WorkoutExercise {
  name: string;
  target: string;
  /** Human-readable prescription, e.g. "4 组 × 10 次" or "3 组 × 45 秒". */
  dose: string;
}

export interface WorkoutPlan {
  focus: string;
  durationMin: number;
  intensity: string;
  exercises: WorkoutExercise[];
  notes: string[];
}

export interface TodayPlan {
  meals: MealPlan[];
  workout: WorkoutPlan;
}

export interface BodyPoint {
  date: Date;
  weight: number;
  bodyFat: number;
  leanMass: number;
}

export interface DietRecord {
  date: Date;
  breakfast: string[];
  lunch: string[];
  dinner: string[];
  protein: number;
  carbs: number;
  fat: number;
  energy: number;
}

export interface WorkoutRecord {
  date: Date;
  exercises: string[];
  kcal: number;
}

/** Baseline and mid-term goals edited from the Goals & plan tab. */
export interface GoalSettings {
  age: number;
  heightCm: number;
  healthNotes: string;
  bodyFatTargetPct: number;
  weightTargetKg: number;
  dailyWorkoutMinutes: number;
}

/** Everything the page reads from the (future) JSON history snapshot. */
export interface BruceState {
  focus: FocusAreaId;
  goals: GoalSettings;
  /** Today's generated plan; null until the first successful plan update. */
  today: TodayPlan | null;
  /** LLM-written plan rationale, or a short plugin message when no data changed. */
  rationale: string;
  bodySeries: BodyPoint[];
  dietHistory: DietRecord[];
  workoutHistory: WorkoutRecord[];
}

/** Fields a hand edit may replace; the date is the row key. */
export type DietRecordPatch = Pick<DietRecord, 'breakfast' | 'lunch' | 'dinner' | 'protein' | 'carbs' | 'fat' | 'energy'>;
export type WorkoutRecordPatch = Pick<WorkoutRecord, 'exercises' | 'kcal'>;
