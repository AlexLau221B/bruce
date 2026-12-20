import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

type Cell = string | number | string[];
type Table = Cell[][];

interface Goals {
  age: string;
  heightCm: string;
  healthNotes: string;
  bodyFatTargetPct: string;
  weightTargetKg: string;
  dailyWorkoutMinutes: string;
  focus: string;
}

interface DataTemplate {
  v: number;
  body: Table;
  diet: Table;
  workout: Table;
  goals: Goals;
}

const path = new URL('../../data/template.json', import.meta.url);
const raw = readFileSync(path, 'utf8');
const template = JSON.parse(raw) as DataTemplate;

test('template.json is a compact shape template with placeholders, not filled data', () => {
  assert.equal(template.v, 1);
  assert.deepEqual(Object.keys(template), ['v', 'body', 'diet', 'workout', 'goals']);
  assert.equal((raw.match(/"date"/g) || []).length, 3, 'column headers should appear once per table');
  assert.ok(!raw.includes('"description"'), 'no prose fields in the JSON');
  assert.ok(raw.includes('"<YYYY-MM-DD>"') && raw.includes('"<number>"'));
  assert.ok(!raw.includes('72.4'), 'the template must not contain sample measurements');
});

test('body, diet, and workout tables have a header row and a placeholder row', () => {
  assert.deepEqual(template.body[0], ['date', 'weightKg', 'bodyFatPct', 'leanMassKg']);
  assert.deepEqual(template.diet[0], ['date', 'breakfast', 'lunch', 'dinner', 'proteinG', 'carbsG', 'fatG', 'kcal']);
  assert.deepEqual(template.workout[0], ['date', 'exercises', 'kcal']);
  for (const table of [template.body, template.diet, template.workout]) {
    assert.equal(table.length, 2, 'one header row plus one placeholder row');
    assert.equal(table[1].length, table[0].length, 'placeholder row must match its header width');
    assert.equal(table[1][0], '<YYYY-MM-DD>');
  }
  assert.deepEqual(template.body[1], ['<YYYY-MM-DD>', '<number>', '<number>', '<number>']);
  assert.equal(template.diet[1][4], '<number>');
  assert.equal(template.diet[1][7], '<number>');
});

test('placeholder rows document meal lists and both exercise doses', () => {
  const [, breakfast, lunch, dinner] = template.diet[1];
  for (const meal of [breakfast, lunch, dinner]) {
    assert.ok(Array.isArray(meal) && meal.length > 0);
    assert.ok(meal.every((item) => typeof item === 'string'));
  }
  const [, exercises, burned] = template.workout[1];
  assert.ok(Array.isArray(exercises) && exercises.length > 0);
  assert.ok(exercises.some((item) => String(item).includes('<sets>×<reps>')));
  assert.ok(exercises.some((item) => String(item).includes('<distance>')));
  assert.equal(burned, '<number>');
});

test('goals is a single dateless object, with placeholder values', () => {
  assert.equal(Array.isArray(template.goals), false);
  assert.deepEqual(Object.keys(template.goals), [
    'age', 'heightCm', 'healthNotes', 'bodyFatTargetPct', 'weightTargetKg', 'dailyWorkoutMinutes', 'focus',
  ]);
  assert.ok(!('date' in template.goals));
  assert.ok(!Object.keys(template.goals).some((key) => /time/i.test(key)));
  for (const value of Object.values(template.goals)) assert.equal(typeof value, 'string');
  assert.ok(Object.values(template.goals).every((value) => value.startsWith('<')));
});
