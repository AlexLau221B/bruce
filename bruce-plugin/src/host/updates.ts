import type { FocusAreaId, GoalSettings } from '../client/domain/types';
import {
  DataFileError,
  FOCUS_IDS,
  isDateKey,
  isRecord,
  type StoredData,
} from './data';

interface BodyUpdate {
  date: string;
  weightKg?: number;
  bodyFatPct?: number;
  leanMassKg?: number;
}

interface DietUpdate {
  date: string;
  breakfast?: string[];
  lunch?: string[];
  dinner?: string[];
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  kcal?: number;
}

interface WorkoutUpdate {
  date: string;
  exercises?: string[];
  kcal?: number;
}

export interface ChatPayload {
  reply: string;
  body: BodyUpdate[];
  diet: DietUpdate[];
  workout: WorkoutUpdate[];
}

function numberValue(value: unknown, label: string, minimum = 0, maximum = Number.POSITIVE_INFINITY): number {
  const parsed = typeof value === 'number'
    ? value
    : typeof value === 'string' && value.trim() !== ''
      ? Number(value)
      : Number.NaN;
  if (!Number.isFinite(parsed) || parsed < minimum || parsed > maximum) {
    throw new DataFileError(`${label} must be a finite number between ${minimum} and ${maximum}`);
  }
  return parsed;
}

function stringValue(value: unknown, label: string): string {
  if (typeof value !== 'string') throw new DataFileError(`${label} must be a string`);
  return value.trim();
}

function stringList(value: unknown, label: string, allowEmpty = true): string[] {
  if (!Array.isArray(value)) throw new DataFileError(`${label} must be an array of strings`);
  if (value.some((item) => typeof item !== 'string')) {
    throw new DataFileError(`${label} must contain only strings`);
  }
  const list = value.map((item) => String(item).trim()).filter((item) => item.length > 0);
  if (!allowEmpty && list.length === 0) throw new DataFileError(`${label} cannot be empty`);
  return list;
}

function dateValue(value: unknown, today?: string): string {
  const date = stringValue(value, 'date');
  if (!isDateKey(date)) throw new DataFileError(`${date} is not a YYYY-MM-DD date`);
  if (today !== undefined && date > today) throw new DataFileError(`date ${date} is in the future`);
  return date;
}

function hasAnyPatchField(value: Record<string, unknown>, fields: readonly string[]): boolean {
  return fields.some((field) => value[field] !== undefined);
}

function optionalNumber(
  input: Record<string, unknown>,
  key: string,
  label: string,
  minimum = 0,
  maximum = Number.POSITIVE_INFINITY,
): number | undefined {
  if (!(key in input) || input[key] === undefined) return undefined;
  return numberValue(input[key], label, minimum, maximum);
}

function normalizeBodyUpdate(value: unknown): BodyUpdate {
  if (!isRecord(value)) throw new DataFileError('body update must be an object');
  const date = dateValue(value.date);
  const update: BodyUpdate = {
    date,
    ...(value.weightKg === undefined ? {} : { weightKg: numberValue(value.weightKg, 'body.weightKg', 0.01) }),
    ...(value.bodyFatPct === undefined ? {} : { bodyFatPct: numberValue(value.bodyFatPct, 'body.bodyFatPct', 0, 100) }),
    ...(value.leanMassKg === undefined ? {} : { leanMassKg: numberValue(value.leanMassKg, 'body.leanMassKg') }),
  };
  if (!hasAnyPatchField(value, ['weightKg', 'bodyFatPct', 'leanMassKg'])) {
    throw new DataFileError('body update needs at least one measurement field');
  }
  return update;
}

function normalizeDietUpdate(value: unknown): DietUpdate {
  if (!isRecord(value)) throw new DataFileError('diet update must be an object');
  const date = dateValue(value.date);
  const update: DietUpdate = { date };
  for (const meal of ['breakfast', 'lunch', 'dinner'] as const) {
    if (value[meal] !== undefined) {
      update[meal] = stringList(value[meal], `diet.${meal}`);
    }
  }
  for (const [key, target] of [
    ['proteinG', 'proteinG'], ['carbsG', 'carbsG'], ['fatG', 'fatG'], ['kcal', 'kcal'],
  ] as const) {
    const parsed = optionalNumber(value, key, `diet.${key}`);
    if (parsed !== undefined) update[target] = parsed;
  }
  if (!hasAnyPatchField(value, ['breakfast', 'lunch', 'dinner', 'proteinG', 'carbsG', 'fatG', 'kcal'])) {
    throw new DataFileError('diet update needs at least one field besides date');
  }
  return update;
}

function normalizeWorkoutUpdate(value: unknown): WorkoutUpdate {
  if (!isRecord(value)) throw new DataFileError('workout update must be an object');
  const date = dateValue(value.date);
  const update: WorkoutUpdate = { date };
  if (value.exercises !== undefined) update.exercises = stringList(value.exercises, 'workout.exercises');
  const kcal = optionalNumber(value, 'kcal', 'workout.kcal');
  if (kcal !== undefined) update.kcal = kcal;
  if (!hasAnyPatchField(value, ['exercises', 'kcal'])) {
    throw new DataFileError('workout update needs at least one field besides date');
  }
  return update;
}

/** Validate the JSON object returned by the chat LLM. */
export function normalizeChatPayload(input: unknown): ChatPayload {
  if (!isRecord(input)) throw new DataFileError('chat output must be a JSON object');
  const reply = stringValue(input.reply, 'reply');
  if (reply.length === 0) throw new DataFileError('reply cannot be empty');
  const arrayField = (key: 'body' | 'diet' | 'workout'): unknown[] => {
    const value = input[key];
    if (value === undefined) return [];
    if (!Array.isArray(value)) throw new DataFileError(`${key} must be an array`);
    return value;
  };
  return {
    reply,
    body: arrayField('body').map(normalizeBodyUpdate),
    diet: arrayField('diet').map(normalizeDietUpdate),
    workout: arrayField('workout').map(normalizeWorkoutUpdate),
  };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function sortedBody<T extends { date: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => a.date.localeCompare(b.date));
}

function sortedHistory<T extends { date: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Apply a validated chat payload without touching the caller's data object.
 * Returned arrays are sorted the same way the UI snapshot expects them.
 */
export function applyChatPayload(
  data: StoredData,
  payload: ChatPayload,
  today: string,
): { data: StoredData; reply: string; changed: boolean } {
  for (const update of [...payload.body, ...payload.diet, ...payload.workout]) {
    if (update.date > today) throw new DataFileError(`date ${update.date} is in the future`);
  }

  const bodyMap = new Map(data.body.map((row) => [row.date, { ...row }]));
  for (const update of payload.body) {
    const existing = bodyMap.get(update.date);
    const previous = sortedBody([...bodyMap.values()]).filter((row) => row.date < update.date).at(-1);
    const base = existing ?? previous;
    const weightKg = update.weightKg ?? base?.weightKg;
    const bodyFatPct = update.bodyFatPct ?? base?.bodyFatPct;
    if (weightKg === undefined || bodyFatPct === undefined) {
      throw new DataFileError(`body update for ${update.date} needs weightKg and bodyFatPct when no earlier body record exists`);
    }
    const leanMassKg = update.leanMassKg ?? round1(weightKg * (1 - bodyFatPct / 100));
    bodyMap.set(update.date, {
      date: update.date,
      weightKg: round1(weightKg),
      bodyFatPct: round1(bodyFatPct),
      leanMassKg: round1(leanMassKg),
    });
  }

  const dietMap = new Map(data.diet.map((row) => [row.date, { ...row }]));
  for (const update of payload.diet) {
    const existing = dietMap.get(update.date);
    const row = existing ?? {
      date: update.date,
      breakfast: [], lunch: [], dinner: [],
      proteinG: 0, carbsG: 0, fatG: 0, kcal: 0,
    };
    if (update.breakfast !== undefined) row.breakfast = update.breakfast;
    if (update.lunch !== undefined) row.lunch = update.lunch;
    if (update.dinner !== undefined) row.dinner = update.dinner;
    if (update.proteinG !== undefined) row.proteinG = update.proteinG;
    if (update.carbsG !== undefined) row.carbsG = update.carbsG;
    if (update.fatG !== undefined) row.fatG = update.fatG;
    if (update.kcal !== undefined) row.kcal = update.kcal;
    dietMap.set(update.date, row);
  }

  const workoutMap = new Map(data.workout.map((row) => [row.date, { ...row }]));
  for (const update of payload.workout) {
    const existing = workoutMap.get(update.date);
    const row = existing ?? { date: update.date, exercises: [], kcal: 0 };
    if (update.exercises !== undefined) row.exercises = update.exercises;
    if (update.kcal !== undefined) row.kcal = update.kcal;
    workoutMap.set(update.date, row);
  }

  const next: StoredData = {
    ...data,
    body: sortedBody([...bodyMap.values()]),
    diet: sortedHistory([...dietMap.values()]),
    workout: sortedHistory([...workoutMap.values()]),
  };
  return {
    data: next,
    reply: payload.reply,
    changed: JSON.stringify(next) !== JSON.stringify(data),
  };
}

export function normalizeGoalSettings(value: unknown): GoalSettings {
  if (!isRecord(value)) throw new DataFileError('goals must be an object');
  const healthNotes = value.healthNotes === undefined ? '' : stringValue(value.healthNotes, 'goals.healthNotes');
  return {
    age: numberValue(value.age, 'goals.age'),
    heightCm: numberValue(value.heightCm, 'goals.heightCm', 0.01),
    healthNotes,
    bodyFatTargetPct: numberValue(value.bodyFatTargetPct, 'goals.bodyFatTargetPct'),
    weightTargetKg: numberValue(value.weightTargetKg, 'goals.weightTargetKg', 0.01),
    dailyWorkoutMinutes: numberValue(value.dailyWorkoutMinutes, 'goals.dailyWorkoutMinutes'),
  };
}

export function normalizeFocus(value: unknown): FocusAreaId {
  if (typeof value !== 'string' || !FOCUS_IDS.includes(value as FocusAreaId)) {
    throw new DataFileError('focus must be one of ' + FOCUS_IDS.join(', '));
  }
  return value as FocusAreaId;
}

export function normalizeDietRecordInput(value: unknown): {
  breakfast: string[]; lunch: string[]; dinner: string[];
  protein: number; carbs: number; fat: number; energy: number;
} {
  if (!isRecord(value)) throw new DataFileError('diet patch must be an object');
  return {
    breakfast: stringList(value.breakfast, 'diet.breakfast'),
    lunch: stringList(value.lunch, 'diet.lunch'),
    dinner: stringList(value.dinner, 'diet.dinner'),
    protein: numberValue(value.protein, 'diet.protein'),
    carbs: numberValue(value.carbs, 'diet.carbs'),
    fat: numberValue(value.fat, 'diet.fat'),
    energy: numberValue(value.energy, 'diet.energy'),
  };
}

export function normalizeWorkoutRecordInput(value: unknown): { exercises: string[]; kcal: number } {
  if (!isRecord(value)) throw new DataFileError('workout patch must be an object');
  return {
    exercises: stringList(value.exercises, 'workout.exercises'),
    kcal: numberValue(value.kcal, 'workout.kcal'),
  };
}
