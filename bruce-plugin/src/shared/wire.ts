import type {
  FocusAreaId,
  GoalSettings,
  TodayPlan,
} from '../client/domain/types';

/** JSON-safe form of the UI snapshot, exchanged with the Bruce Host routes. */
export interface WireBodyPoint {
  date: string;
  weight: number;
  bodyFat: number;
  leanMass: number;
}

export interface WireDietRecord {
  date: string;
  breakfast: string[];
  lunch: string[];
  dinner: string[];
  protein: number;
  carbs: number;
  fat: number;
  energy: number;
}

export interface WireWorkoutRecord {
  date: string;
  exercises: string[];
  kcal: number;
}

export interface WireSnapshot {
  /** The Host's local date, YYYY-MM-DD. */
  todayDate: string;
  focus: FocusAreaId;
  goals: GoalSettings;
  /** Only set when the stored plan belongs to today's date. */
  today: TodayPlan | null;
  rationale: string;
  bodySeries: WireBodyPoint[];
  dietHistory: WireDietRecord[];
  workoutHistory: WireWorkoutRecord[];
}

export interface StateResponse {
  state: WireSnapshot;
}

export interface PlanUpdateResponse extends StateResponse {
  updated: boolean;
}

export interface ChatResponse extends StateResponse {
  reply: string;
  changed: boolean;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface ChatRequest {
  text: string;
  history?: ChatTurn[];
}

export interface DietRecordInput {
  breakfast: string[];
  lunch: string[];
  dinner: string[];
  protein: number;
  carbs: number;
  fat: number;
  energy: number;
}

export interface WorkoutRecordInput {
  exercises: string[];
  kcal: number;
}
