import { createHash } from 'node:crypto';
import type {
  FocusAreaId,
  GoalSettings,
  MealId,
  MealPlan,
  WorkoutExercise,
  WorkoutPlan,
} from '../client/domain/types';
import type { WireSnapshot } from '../shared/wire';

export const BODY_COLUMNS = ['date', 'weightKg', 'bodyFatPct', 'leanMassKg'] as const;
export const DIET_COLUMNS = ['date', 'breakfast', 'lunch', 'dinner', 'proteinG', 'carbsG', 'fatG', 'kcal'] as const;
export const WORKOUT_COLUMNS = ['date', 'exercises', 'kcal'] as const;
export const FOCUS_IDS: readonly FocusAreaId[] = [
  'chest', 'back', 'shoulders', 'arms', 'core', 'glutes', 'legs', 'full', 'none',
];
export const FOCUS_LABELS: Record<FocusAreaId, string> = {
  chest: '胸部',
  back: '背部',
  shoulders: '肩部',
  arms: '手臂',
  core: '核心',
  glutes: '臀部',
  legs: '腿部',
  full: '全身',
  none: '暂不设重点',
};

export interface BodyDataRow {
  date: string;
  weightKg: number;
  bodyFatPct: number;
  leanMassKg: number;
}

export interface DietDataRow {
  date: string;
  breakfast: string[];
  lunch: string[];
  dinner: string[];
  proteinG: number;
  carbsG: number;
  fatG: number;
  kcal: number;
}

export interface WorkoutDataRow {
  date: string;
  exercises: string[];
  kcal: number;
}

export interface StoredGoalSettings extends GoalSettings {
  focus: FocusAreaId;
}

/** The part of `data.json` that matches the shape template. */
export interface StoredData {
  v: 1;
  body: BodyDataRow[];
  diet: DietDataRow[];
  workout: WorkoutDataRow[];
  goals: StoredGoalSettings;
}

/** Stateful output of the plan LLM, stored separately from the shape-compliant data. */
export interface StoredPlan {
  v: 1;
  date: string;
  hash: string;
  rationale: string;
  meals: MealPlan[];
  workout: WorkoutPlan;
}

type UnknownRecord = Record<string, unknown>;
type TableCell = string | number | string[];

export class DataFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DataFileError';
  }
}

export function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function todayKey(now = new Date(), timeZone = 'Asia/Shanghai'): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const part = (type: 'year' | 'month' | 'day') => parts.find((item) => item.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function addDaysKey(key: string, days: number): string {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function isInLastDays(date: string, today: string, days: number): boolean {
  return date >= addDaysKey(today, -(days - 1)) && date <= today;
}

function numberValue(value: unknown, label: string, minimum = 0): number {
  const parsed = typeof value === 'number'
    ? value
    : typeof value === 'string' && value.trim() !== ''
      ? Number(value)
      : Number.NaN;
  if (!Number.isFinite(parsed) || parsed < minimum) {
    throw new DataFileError(`${label} must be a finite number >= ${minimum}`);
  }
  return parsed;
}

function stringValue(value: unknown, label: string): string {
  if (typeof value !== 'string') throw new DataFileError(`${label} must be a string`);
  return value;
}

function stringList(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new DataFileError(`${label} must be an array of strings`);
  }
  return value.map((item) => String(item).trim()).filter((item) => item.length > 0);
}

function tableRecords(table: unknown, requiredColumns: readonly string[], label: string): UnknownRecord[] {
  if (!Array.isArray(table) || table.length === 0) throw new DataFileError(`${label} must have a header row`);
  const header = stringList(table[0], `${label} header`);
  for (const column of requiredColumns) {
    if (!header.includes(column)) throw new DataFileError(`${label} is missing column ${column}`);
  }
  return table.slice(1).map((row, index) => {
    if (!Array.isArray(row)) throw new DataFileError(`${label} row ${index + 1} must be an array`);
    if (row.length !== header.length) throw new DataFileError(`${label} row ${index + 1} has the wrong length`);
    return Object.fromEntries(header.map((name, column) => [name, row[column]]));
  });
}

function byDateAscending<T extends { date: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => a.date.localeCompare(b.date));
}

function dedupeByDate<T extends { date: string }>(rows: T[]): T[] {
  const map = new Map<string, T>();
  for (const row of rows) map.set(row.date, row);
  return [...map.values()];
}

/** Parse `data.json` (table-shaped, same layout as template.json) into our row model. */
export function parseStoredData(raw: unknown): StoredData {
  if (!isRecord(raw)) throw new DataFileError('data.json must be a JSON object');
  if (raw.v !== 1) throw new DataFileError('data.json must have "v": 1');

  const body = tableRecords(raw.body, BODY_COLUMNS, 'body').map((row, index): BodyDataRow => {
    const date = stringValue(row.date, `body row ${index + 1} date`);
    if (!isDateKey(date)) throw new DataFileError(`body row ${index + 1} has an invalid date`);
    return {
      date,
      weightKg: numberValue(row.weightKg, `body row ${index + 1} weightKg`, 0.01),
      bodyFatPct: numberValue(row.bodyFatPct, `body row ${index + 1} bodyFatPct`, 0),
      leanMassKg: numberValue(row.leanMassKg, `body row ${index + 1} leanMassKg`, 0),
    };
  });

  const diet = tableRecords(raw.diet, DIET_COLUMNS, 'diet').map((row, index): DietDataRow => {
    const date = stringValue(row.date, `diet row ${index + 1} date`);
    if (!isDateKey(date)) throw new DataFileError(`diet row ${index + 1} has an invalid date`);
    return {
      date,
      breakfast: stringList(row.breakfast, `diet row ${index + 1} breakfast`),
      lunch: stringList(row.lunch, `diet row ${index + 1} lunch`),
      dinner: stringList(row.dinner, `diet row ${index + 1} dinner`),
      proteinG: numberValue(row.proteinG, `diet row ${index + 1} proteinG`),
      carbsG: numberValue(row.carbsG, `diet row ${index + 1} carbsG`),
      fatG: numberValue(row.fatG, `diet row ${index + 1} fatG`),
      kcal: numberValue(row.kcal, `diet row ${index + 1} kcal`),
    };
  });

  const workout = tableRecords(raw.workout, WORKOUT_COLUMNS, 'workout').map((row, index): WorkoutDataRow => {
    const date = stringValue(row.date, `workout row ${index + 1} date`);
    if (!isDateKey(date)) throw new DataFileError(`workout row ${index + 1} has an invalid date`);
    return {
      date,
      exercises: stringList(row.exercises, `workout row ${index + 1} exercises`),
      kcal: numberValue(row.kcal, `workout row ${index + 1} kcal`),
    };
  });

  if (!isRecord(raw.goals)) throw new DataFileError('goals must be an object');
  const goals = raw.goals;
  const focus = stringValue(goals.focus, 'goals.focus');
  if (!FOCUS_IDS.includes(focus as FocusAreaId)) throw new DataFileError('goals.focus is not a known focus id');
  const storedGoals: StoredGoalSettings = {
    age: numberValue(goals.age, 'goals.age'),
    heightCm: numberValue(goals.heightCm, 'goals.heightCm'),
    healthNotes: stringValue(goals.healthNotes, 'goals.healthNotes'),
    bodyFatTargetPct: numberValue(goals.bodyFatTargetPct, 'goals.bodyFatTargetPct'),
    weightTargetKg: numberValue(goals.weightTargetKg, 'goals.weightTargetKg'),
    dailyWorkoutMinutes: numberValue(goals.dailyWorkoutMinutes, 'goals.dailyWorkoutMinutes'),
    focus: focus as FocusAreaId,
  };

  return {
    v: 1,
    body: byDateAscending(dedupeByDate(body)),
    diet: dedupeByDate(diet).sort((a, b) => b.date.localeCompare(a.date)),
    workout: dedupeByDate(workout).sort((a, b) => b.date.localeCompare(a.date)),
    goals: storedGoals,
  };
}

function bodyTable(rows: readonly BodyDataRow[]): TableCell[][] {
  return rows.map((row) => [row.date, row.weightKg, row.bodyFatPct, row.leanMassKg]);
}

function dietTable(rows: readonly DietDataRow[]): TableCell[][] {
  return rows.map((row) => [
    row.date, row.breakfast, row.lunch, row.dinner,
    row.proteinG, row.carbsG, row.fatG, row.kcal,
  ]);
}

function workoutTable(rows: readonly WorkoutDataRow[]): TableCell[][] {
  return rows.map((row) => [row.date, row.exercises, row.kcal]);
}

/**
 * Serialize the template's table layout with one header/data row per line.
 * Long histories therefore stay readable and diffable instead of becoming one
 * enormous JSON line; the nested arrays inside a row remain compact.
 */
export function serializeStoredData(data: StoredData): string {
  const lines = ['{', '  "v": 1,'];
  const appendTable = (
    name: string,
    header: readonly string[],
    rows: TableCell[][],
    trailingComma: boolean,
  ) => {
    const allRows: TableCell[][] = [[...header], ...rows];
    lines.push(`  "${name}": [`);
    allRows.forEach((row, index) => {
      lines.push(`    ${JSON.stringify(row)}${index < allRows.length - 1 ? ',' : ''}`);
    });
    lines.push(`  ]${trailingComma ? ',' : ''}`);
  };
  appendTable('body', BODY_COLUMNS, bodyTable(data.body), true);
  appendTable('diet', DIET_COLUMNS, dietTable(data.diet), true);
  appendTable('workout', WORKOUT_COLUMNS, workoutTable(data.workout), true);
  lines.push(`  "goals": ${JSON.stringify({
    age: data.goals.age,
    heightCm: data.goals.heightCm,
    healthNotes: data.goals.healthNotes,
    bodyFatTargetPct: data.goals.bodyFatTargetPct,
    weightTargetKg: data.goals.weightTargetKg,
    dailyWorkoutMinutes: data.goals.dailyWorkoutMinutes,
    focus: data.goals.focus,
  })}`);
  lines.push('}');
  return lines.join('\n') + '\n';
}

export function recentDietRows(data: StoredData, today: string, days = 7): DietDataRow[] {
  return byDateAscending(data.diet.filter((row) => isInLastDays(row.date, today, days)));
}

export function recentWorkoutRows(data: StoredData, today: string, days = 7): WorkoutDataRow[] {
  return byDateAscending(data.workout.filter((row) => isInLastDays(row.date, today, days)));
}

/**
 * Stable fingerprint of exactly the inputs that justify generating a plan:
 * date + the last seven days of diet/workout + the footer's focus + goals.
 * Body history is intentionally not a plan input in this phase.
 */
export function planFingerprint(data: StoredData, today: string): string {
  const start = addDaysKey(today, -6);
  const payload = {
    v: 1,
    date: today,
    window: [start, today],
    diet: recentDietRows(data, today, 7).map((row) => [
      row.date, row.breakfast, row.lunch, row.dinner,
      row.proteinG, row.carbsG, row.fatG, row.kcal,
    ]),
    workout: recentWorkoutRows(data, today, 7).map((row) => [
      row.date, row.exercises, row.kcal,
    ]),
    goals: {
      age: data.goals.age,
      heightCm: data.goals.heightCm,
      healthNotes: data.goals.healthNotes,
      bodyFatTargetPct: data.goals.bodyFatTargetPct,
      weightTargetKg: data.goals.weightTargetKg,
      dailyWorkoutMinutes: data.goals.dailyWorkoutMinutes,
      focus: data.goals.focus,
    },
  };
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function copyGoalSettings(goals: StoredGoalSettings): GoalSettings {
  return {
    age: goals.age,
    heightCm: goals.heightCm,
    healthNotes: goals.healthNotes,
    bodyFatTargetPct: goals.bodyFatTargetPct,
    weightTargetKg: goals.weightTargetKg,
    dailyWorkoutMinutes: goals.dailyWorkoutMinutes,
  };
}

export function toWireSnapshot(data: StoredData, plan: StoredPlan | null, today: string): WireSnapshot {
  const planIsToday = plan !== null && plan.date === today;
  return {
    todayDate: today,
    focus: data.goals.focus,
    goals: copyGoalSettings(data.goals),
    today: planIsToday ? { meals: plan.meals, workout: plan.workout } : null,
    rationale: planIsToday ? plan.rationale : '',
    bodySeries: data.body.map((row) => ({
      date: row.date, weight: row.weightKg, bodyFat: row.bodyFatPct, leanMass: row.leanMassKg,
    })),
    dietHistory: data.diet.map((row) => ({
      date: row.date,
      breakfast: [...row.breakfast],
      lunch: [...row.lunch],
      dinner: [...row.dinner],
      protein: row.proteinG,
      carbs: row.carbsG,
      fat: row.fatG,
      energy: row.kcal,
    })),
    workoutHistory: data.workout.map((row) => ({
      date: row.date, exercises: [...row.exercises], kcal: row.kcal,
    })),
  };
}

const MEAL_IDS: readonly MealId[] = ['breakfast', 'lunch', 'dinner'];

function plainText(value: unknown, label: string, allowEmpty = false): string {
  const text = stringValue(value, label).trim();
  if (!allowEmpty && text.length === 0) throw new DataFileError(`${label} cannot be empty`);
  return text;
}

function finiteNumber(value: unknown, label: string, minimum = 0): number {
  const parsed = typeof value === 'number'
    ? value
    : typeof value === 'string' && value.trim() !== ''
      ? Number(value)
      : Number.NaN;
  if (Number.isFinite(parsed) && parsed >= minimum) return parsed;
  throw new DataFileError(`${label} must be a finite number >= ${minimum}`);
}

function normalizeMeal(input: unknown, index: number): MealPlan {
  if (!isRecord(input)) throw new DataFileError(`plan.meals[${index}] must be an object`);
  const id = input.id;
  if (id !== 'breakfast' && id !== 'lunch' && id !== 'dinner') {
    throw new DataFileError(`plan.meals[${index}].id is invalid`);
  }
  const items = stringList(input.items, `plan.meals[${index}].items`);
  if (items.length === 0) throw new DataFileError(`plan.meals[${index}].items cannot be empty`);
  const macros = input.macros;
  if (!isRecord(macros)) throw new DataFileError(`plan.meals[${index}].macros must be an object`);
  return {
    id,
    time: plainText(input.time, `plan.meals[${index}].time`),
    items,
    macros: {
      protein: finiteNumber(macros.protein, `plan.meals[${index}].macros.protein`),
      carbs: finiteNumber(macros.carbs, `plan.meals[${index}].macros.carbs`),
      fat: finiteNumber(macros.fat, `plan.meals[${index}].macros.fat`),
    },
  };
}

function normalizeExercise(input: unknown, index: number): WorkoutExercise {
  if (!isRecord(input)) throw new DataFileError(`plan.workout.exercises[${index}] must be an object`);
  return {
    name: plainText(input.name, `plan.workout.exercises[${index}].name`),
    target: plainText(input.target, `plan.workout.exercises[${index}].target`),
    dose: plainText(input.dose, `plan.workout.exercises[${index}].dose`),
  };
}

/** Validate the JSON object the plan LLM is required to return. */
export function normalizePlanPayload(input: unknown): { rationale: string; meals: MealPlan[]; workout: WorkoutPlan } {
  if (!isRecord(input)) throw new DataFileError('plan output must be a JSON object');
  const rationale = plainText(input.rationale, 'plan.rationale');
  if (!Array.isArray(input.meals) || input.meals.length !== 3) {
    throw new DataFileError('plan.meals must contain exactly breakfast, lunch, and dinner');
  }
  const meals = input.meals.map((meal, index) => normalizeMeal(meal, index));
  const ids = new Set(meals.map((meal) => meal.id));
  if (ids.size !== 3 || !MEAL_IDS.every((id) => ids.has(id))) {
    throw new DataFileError('plan.meals must contain one each of breakfast, lunch, and dinner');
  }
  meals.sort((a, b) => MEAL_IDS.indexOf(a.id) - MEAL_IDS.indexOf(b.id));

  const workoutValue = input.workout;
  if (!isRecord(workoutValue)) throw new DataFileError('plan.workout must be an object');
  if (!Array.isArray(workoutValue.exercises) || workoutValue.exercises.length === 0) {
    throw new DataFileError('plan.workout.exercises must be a non-empty array');
  }
  const durationMin = finiteNumber(workoutValue.durationMin, 'plan.workout.durationMin');
  return {
    rationale,
    meals,
    workout: {
      focus: plainText(workoutValue.focus, 'plan.workout.focus'),
      durationMin,
      intensity: plainText(workoutValue.intensity, 'plan.workout.intensity'),
      exercises: workoutValue.exercises.map((exercise, index) => normalizeExercise(exercise, index)),
      notes: Array.isArray(workoutValue.notes)
        ? stringList(workoutValue.notes, 'plan.workout.notes')
        : [],
    },
  };
}

export function parseStoredPlan(raw: unknown): StoredPlan | null {
  if (raw === null || raw === undefined) return null;
  if (!isRecord(raw)) throw new DataFileError('plan.json must be a JSON object');
  if (raw.v !== 1) throw new DataFileError('plan.json must have "v": 1');
  const date = stringValue(raw.date, 'plan.date');
  if (!isDateKey(date)) throw new DataFileError('plan.date is invalid');
  const hash = plainText(raw.hash, 'plan.hash');
  const payload = normalizePlanPayload(raw);
  return { v: 1, date, hash, ...payload };
}
