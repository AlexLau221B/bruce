import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { dateKey } from '../src/client/domain/date';
import { createSampleState } from './sampleData';
import { addDaysKey, todayKey, type StoredData } from '../src/host/data';
import { BRUCE_ROUTE_PATHS, registerBruceRoutes } from '../src/host/service';
import { readDataFile, readPlanFile, writeDataFile } from '../src/host/store';
import type { HostContext, HostFetchRoute, LlmStreamChunk } from '../src/host/types';

function storedDataFor(today: Date): StoredData {
  const state = createSampleState(today);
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

function planPayload(rationale: string) {
  return {
    rationale,
    meals: [
      { id: 'breakfast', time: '07:30', items: ['燕麦粥'], macros: { protein: 20, carbs: 40, fat: 10 } },
      { id: 'lunch', time: '12:10', items: ['鸡胸肉和米饭'], macros: { protein: 45, carbs: 70, fat: 16 } },
      { id: 'dinner', time: '18:30', items: ['清蒸鱼和蔬菜'], macros: { protein: 36, carbs: 48, fat: 15 } },
    ],
    workout: {
      focus: '下肢与核心',
      durationMin: 45,
      intensity: '中等强度',
      exercises: [{ name: '高脚杯深蹲', target: '臀腿', dose: '4 组 × 10 次' }],
      notes: ['动作质量优先'],
    },
  };
}

function jsonReply(text: string): AsyncIterable<LlmStreamChunk> {
  return (async function* () {
    yield { type: 'text-delta', index: 0, text };
    yield { type: 'finish', reason: { kind: 'stop' } };
  })();
}

interface Harness {
  dataFile: string;
  planFile: string;
  route(path: string): HostFetchRoute;
  calls: { plan: number; chat: number };
  ctx: HostContext;
}

function makeHarness(dataFile: string): Harness {
  const routes = new Map<string, HostFetchRoute>();
  const calls = { plan: 0, chat: 0 };
  const ctx: HostContext = {
    effect(work: () => unknown) {
      work();
      return () => {};
    },
    connection: {
      fetch: {
        register(route) {
          routes.set(route.path, route);
          return async () => {};
        },
      },
    },
    llm: {
      stream(options) {
        const isPlan = options.system?.includes('今日计划助手') ?? false;
        if (isPlan) {
          calls.plan += 1;
          return jsonReply(JSON.stringify(planPayload(`计划理由 ${calls.plan}`)));
        }
        calls.chat += 1;
        const yesterday = addDaysKey(todayKey(), -1);
        return jsonReply(JSON.stringify({
          reply: '已记录昨天的早餐。',
          diet: [{
            date: yesterday,
            breakfast: ['燕麦粥', '鸡蛋'],
            proteinG: 25,
            carbsG: 30,
            fatG: 12,
            kcal: 340,
          }],
        }));
      },
    },
    agentDefaultModel: {
      currentSelection: () => ({ provider: 'test', model: 'test-model' }),
    },
  };
  registerBruceRoutes(ctx, path.dirname(dataFile));
  return {
    dataFile,
    planFile: path.join(path.dirname(dataFile), 'plan.json'),
    route: (pathname) => {
      const route = routes.get(pathname);
      assert.ok(route, `route not registered: ${pathname}`);
      return route;
    },
    calls,
    ctx,
  };
}

async function readJson(response: Response): Promise<any> {
  return JSON.parse(await response.text()) as any;
}

test('Host routes: state, plan cache, chat update, and settings invalidate the plan', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'bruce-host-test-'));
  try {
    const dataFile = path.join(dir, 'data.json');
    const today = todayKey();
    const data = storedDataFor(new Date());
    await writeDataFile(dataFile, data);
    const harness = makeHarness(dataFile);

    const stateRoute = harness.route(BRUCE_ROUTE_PATHS.state);
    const initialResponse = await stateRoute.fetch(new Request('http://bruce.test/api/bruce/state'));
    const initial = await readJson(initialResponse);
    assert.equal(initialResponse.status, 200);
    assert.equal(initial.state.today, null);
    assert.equal(initial.state.todayDate, today);
    assert.equal(initial.state.dietHistory.length, 365);

    const planRoute = harness.route(BRUCE_ROUTE_PATHS.plan);
    const planResponse = await planRoute.fetch(new Request('http://bruce.test/api/bruce/plan/update', { method: 'POST' }));
    const firstPlan = await readJson(planResponse);
    assert.equal(planResponse.status, 200);
    assert.equal(firstPlan.updated, true);
    assert.equal(firstPlan.state.today.meals.length, 3);
    assert.equal(firstPlan.state.rationale, '计划理由 1');
    assert.equal(harness.calls.plan, 1);

    const secondPlan = await readJson(
      await planRoute.fetch(new Request('http://bruce.test/api/bruce/plan/update', { method: 'POST' })),
    );
    assert.equal(secondPlan.updated, false);
    assert.equal(secondPlan.state.rationale, '没有数据更新，这就是今天的计划。');
    assert.equal(harness.calls.plan, 1);

    const chatRoute = harness.route(BRUCE_ROUTE_PATHS.chat);
    const chatResponse = await chatRoute.fetch(new Request('http://bruce.test/api/bruce/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: '昨天早餐我吃了燕麦粥和鸡蛋', history: [] }),
    }));
    const chat = await readJson(chatResponse);
    assert.equal(chatResponse.status, 200);
    assert.equal(chat.changed, true);
    assert.equal(chat.reply, '已记录昨天的早餐。');
    const yesterday = addDaysKey(today, -1);
    assert.deepEqual(chat.state.dietHistory.find((row: any) => row.date === yesterday).breakfast, ['燕麦粥', '鸡蛋']);
    assert.equal(harness.calls.chat, 1);

    const afterChatPlan = await readJson(
      await planRoute.fetch(new Request('http://bruce.test/api/bruce/plan/update', { method: 'POST' })),
    );
    assert.equal(afterChatPlan.updated, true, 'a chat change to last-7-day data invalidates the stored plan');
    assert.equal(harness.calls.plan, 2);

    const settingsRoute = harness.route(BRUCE_ROUTE_PATHS.settings);
    const goals = chat.state.goals;
    const settings = await readJson(await settingsRoute.fetch(new Request('http://bruce.test/api/bruce/settings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ goals: { ...goals, weightTargetKg: 69 } }),
    })));
    assert.equal(settings.state.goals.weightTargetKg, 69);
    assert.equal(settings.state.focus, 'legs');

    const afterGoalPlan = await readJson(
      await planRoute.fetch(new Request('http://bruce.test/api/bruce/plan/update', { method: 'POST' })),
    );
    assert.equal(afterGoalPlan.updated, true, 'a goal change invalidates the stored plan');
    assert.equal(harness.calls.plan, 3);

    const stored = await readDataFile(dataFile);
    assert.deepEqual(stored.diet.find((row) => row.date === yesterday)!.breakfast, ['燕麦粥', '鸡蛋']);
    const storedPlan = await readPlanFile(harness.planFile);
    assert.ok(storedPlan);
    assert.equal(storedPlan.date, today);

    const bad = await settingsRoute.fetch(new Request('http://bruce.test/api/bruce/settings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ goals: { ...goals, weightTargetKg: -1 } }),
    }));
    assert.equal(bad.status, 422);
    assert.match((await readJson(bad)).error.message, /weightTargetKg/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
