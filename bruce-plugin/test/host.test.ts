import assert from 'node:assert/strict';
import test from 'node:test';
import { dateKey } from '../src/client/domain/date';
import { hydrateSnapshot } from '../src/client/domain/snapshot';
import { createSampleState } from './sampleData';
import {
  addDaysKey,
  normalizePlanPayload,
  parseStoredData,
  planFingerprint,
  serializeStoredData,
  todayKey,
  toWireSnapshot,
  type StoredData,
  type StoredPlan,
} from '../src/host/data';
import { applyChatPayload, normalizeChatPayload, normalizeGoalSettings } from '../src/host/updates';

const TODAY = new Date(2026, 11, 20);
const TODAY_KEY = '2026-12-20';

function sampleData(): StoredData {
  const state = createSampleState(TODAY);
  return {
    v: 1,
    body: state.bodySeries.map((point) => ({
      date: dateKey(point.date),
      weightKg: point.weight,
      bodyFatPct: point.bodyFat,
      leanMassKg: point.leanMass,
    })),
    diet: state.dietHistory.map((row) => ({
      date: dateKey(row.date),
      breakfast: [...row.breakfast],
      lunch: [...row.lunch],
      dinner: [...row.dinner],
      proteinG: row.protein,
      carbsG: row.carbs,
      fatG: row.fat,
      kcal: row.energy,
    })),
    workout: state.workoutHistory.map((row) => ({
      date: dateKey(row.date),
      exercises: [...row.exercises],
      kcal: row.kcal,
    })),
    goals: { ...state.goals, focus: state.focus },
  };
}

test('todayKey follows the Asia/Shanghai calendar date', () => {
  assert.equal(todayKey(new Date('2026-12-19T16:30:00Z')), '2026-12-20');
  assert.equal(todayKey(new Date('2026-12-19T15:59:59Z')), '2026-12-19');
  assert.equal(addDaysKey('2026-12-31', 1), '2027-01-01');
});

test('data.json table layout round-trips through the Host parser', () => {
  const data = sampleData();
  const text = serializeStoredData(data);
  const parsed = parseStoredData(JSON.parse(text));
  assert.deepEqual(parsed, data);
  assert.ok(text.split('\n').length > 700, 'serialized rows should each get their own line');
  assert.ok(text.includes('\n    ["2026-12-20",'), 'data rows should stay compact inside their own line');
  assert.equal(parsed.body.length, 52);
  assert.equal(parsed.diet.length, 365);
  assert.equal(parsed.workout.length, 365);
  assert.equal(parsed.goals.focus, 'legs');
});

test('empty histories still serialize to a valid, readable template-shaped data file', () => {
  const empty = { ...sampleData(), body: [], diet: [], workout: [] };
  const text = serializeStoredData(empty);
  const parsed = parseStoredData(JSON.parse(text));
  assert.deepEqual(parsed.body, []);
  assert.deepEqual(parsed.diet, []);
  assert.deepEqual(parsed.workout, []);
  assert.ok(text.includes('\n  "body": [\n    ["date","weightKg","bodyFatPct","leanMassKg"]\n  ],'));
});

test('plan fingerprint tracks last-7-day records and goals, not old records or body data', () => {
  const data = sampleData();
  const baseline = planFingerprint(data, TODAY_KEY);

  const inWindow = structuredClone(data);
  inWindow.diet[0].kcal += 10;
  assert.notEqual(planFingerprint(inWindow, TODAY_KEY), baseline);

  const oldDate = addDaysKey(TODAY_KEY, -8);
  const oldRow = data.diet.find((row) => row.date === oldDate);
  assert.ok(oldRow);
  const oldChange = structuredClone(data);
  oldChange.diet.find((row) => row.date === oldDate)!.kcal += 10;
  assert.equal(planFingerprint(oldChange, TODAY_KEY), baseline);

  const goalChange = structuredClone(data);
  goalChange.goals.weightTargetKg -= 1;
  assert.notEqual(planFingerprint(goalChange, TODAY_KEY), baseline);

  const focusChange = structuredClone(data);
  focusChange.goals.focus = 'core';
  assert.notEqual(planFingerprint(focusChange, TODAY_KEY), baseline);

  const bodyChange = structuredClone(data);
  bodyChange.body.at(-1)!.weightKg -= 1;
  assert.equal(planFingerprint(bodyChange, TODAY_KEY), baseline);
});

test('chat updates merge partial diet and workout information for the same date', () => {
  const data = sampleData();
  const yesterday = addDaysKey(TODAY_KEY, -1);
  const existingDiet = data.diet.find((row) => row.date === yesterday)!;
  assert.ok(existingDiet);

  const first = applyChatPayload(data, normalizeChatPayload({
    reply: '已记录昨天的早餐。',
    diet: [{ date: yesterday, breakfast: ['燕麦', '鸡蛋'], proteinG: 30, carbsG: 35, fatG: 12, kcal: 350 }],
  }), TODAY_KEY);
  assert.equal(first.changed, true);
  const firstDiet = first.data.diet.find((row) => row.date === yesterday)!;
  assert.deepEqual(firstDiet.breakfast, ['燕麦', '鸡蛋']);
  assert.deepEqual(firstDiet.lunch, existingDiet.lunch);
  assert.deepEqual(firstDiet.dinner, existingDiet.dinner);
  assert.equal(firstDiet.kcal, 350);

  const second = applyChatPayload(first.data, normalizeChatPayload({
    reply: '已记录昨天的运动。',
    workout: [{ date: yesterday, exercises: ['慢跑 5km'], kcal: 340 }],
    body: [{ date: yesterday, weightKg: 72.2 }],
  }), TODAY_KEY);
  assert.equal(second.changed, true);
  assert.deepEqual(second.data.workout.find((row) => row.date === yesterday)!.exercises, ['慢跑 5km']);
  assert.deepEqual(second.data.diet.find((row) => row.date === yesterday)!.breakfast, ['燕麦', '鸡蛋']);
  assert.equal(second.data.body.find((row) => row.date === yesterday)!.weightKg, 72.2);
  assert.ok(second.data.body.find((row) => row.date === yesterday)!.leanMassKg > 50);

  const noChange = applyChatPayload(second.data, normalizeChatPayload({ reply: '没有问题。' }), TODAY_KEY);
  assert.equal(noChange.changed, false);
});

test('chat updates reject dates in the future', () => {
  assert.throws(() => applyChatPayload(sampleData(), normalizeChatPayload({
    reply: '不会写入。',
    workout: [{ date: addDaysKey(TODAY_KEY, 1), exercises: ['快走'], kcal: 100 }],
  }), TODAY_KEY), /future/);
});

test('goals validation accepts the form shape and blocks negative numbers', () => {
  const goals = normalizeGoalSettings({
    age: 31, heightCm: 175.5, healthNotes: '无', bodyFatTargetPct: 15,
    weightTargetKg: 70, dailyWorkoutMinutes: 45,
  });
  assert.equal(goals.age, 31);
  assert.equal(goals.heightCm, 175.5);
  assert.throws(() => normalizeGoalSettings({ ...goals, weightTargetKg: -1 }), /weightTargetKg/);
});

test('plan validation normalizes meal order and rejects incomplete plans', () => {
  const meal = (id: 'breakfast' | 'lunch' | 'dinner') => ({
    id, time: '08:00', items: ['食物'], macros: { protein: 20, carbs: 30, fat: 10 },
  });
  const valid = {
    rationale: '训练频率稳定，今天继续安排下肢训练。',
    meals: [meal('dinner'), meal('breakfast'), meal('lunch')],
    workout: {
      focus: '下肢', durationMin: 45, intensity: '中等',
      exercises: [{ name: '深蹲', target: '臀腿', dose: '4 组 × 10 次' }], notes: [],
    },
  };
  const normalized = normalizePlanPayload(valid);
  assert.deepEqual(normalized.meals.map((item) => item.id), ['breakfast', 'lunch', 'dinner']);
  assert.equal(normalized.workout.durationMin, 45);
  assert.throws(() => normalizePlanPayload({ ...valid, meals: [meal('breakfast'), meal('lunch')] }), /exactly/);
});

test('snapshots map stored data to the wire shape and back to Dates', () => {
  const data = sampleData();
  const empty = toWireSnapshot(data, null, TODAY_KEY);
  assert.equal(empty.today, null);
  assert.equal(empty.rationale, '');
  assert.equal(empty.todayDate, TODAY_KEY);
  assert.deepEqual(empty.dietHistory[0].breakfast, data.diet[0].breakfast);

  const plan: StoredPlan = {
    v: 1,
    date: TODAY_KEY,
    hash: 'hash',
    ...normalizePlanPayload({
      rationale: '理由',
      meals: [
        { id: 'breakfast', time: '07:30', items: ['燕麦'], macros: { protein: 20, carbs: 30, fat: 10 } },
        { id: 'lunch', time: '12:10', items: ['鸡胸'], macros: { protein: 40, carbs: 50, fat: 15 } },
        { id: 'dinner', time: '18:30', items: ['鱼'], macros: { protein: 30, carbs: 40, fat: 12 } },
      ],
      workout: {
        focus: '下肢', durationMin: 45, intensity: '中等',
        exercises: [{ name: '深蹲', target: '臀腿', dose: '4 组 × 10 次' }], notes: [],
      },
    }),
  };
  const wire = toWireSnapshot(data, plan, TODAY_KEY);
  assert.ok(wire.today);
  assert.equal(wire.rationale, '理由');
  const hydrated = hydrateSnapshot(wire);
  assert.equal(hydrated.today?.meals.length, 3);
  assert.ok(hydrated.dietHistory[0].date instanceof Date);
  assert.equal(hydrated.rationale, '理由');
});
