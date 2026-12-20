import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ChatResponse, ChatTurn, PlanUpdateResponse, StateResponse } from '../shared/wire';
import {
  DataFileError,
  isDateKey,
  isRecord,
  normalizePlanPayload,
  planFingerprint,
  toWireSnapshot,
  todayKey,
  type StoredData,
  type StoredPlan,
} from './data';
import { requestJson } from './llm';
import { buildChatPrompt, buildPlanPrompt } from './prompts';
import { readDataFile, readPlanFile, writeDataFile, writePlanFile } from './store';
import type { HostContext, HostFetchRoute } from './types';
import {
  applyChatPayload,
  normalizeChatPayload,
  normalizeDietRecordInput,
  normalizeFocus,
  normalizeGoalSettings,
  normalizeWorkoutRecordInput,
} from './updates';

export const BRUCE_ROUTE_PATHS = {
  state: '/api/bruce/state',
  plan: '/api/bruce/plan/update',
  chat: '/api/bruce/chat',
  settings: '/api/bruce/settings',
  record: '/api/bruce/record',
} as const;

const NO_UPDATE_RATIONALE = '没有数据更新，这就是今天的计划。';

class RequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'RequestError';
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function errorResponse(error: unknown): Response {
  let status = 500;
  if (error instanceof RequestError) status = error.status;
  else if (error instanceof DataFileError) status = 422;
  const message = error instanceof Error ? error.message : 'Unknown error';
  if (status >= 500) console.error('[bruce] request failed', error);
  return jsonResponse(
    { error: { code: status === 500 ? 'internal-error' : 'request-error', message } },
    status,
  );
}

async function readJsonBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > 1_000_000) throw new RequestError(413, '请求内容过大');
  if (text.trim().length === 0) throw new RequestError(400, '请求内容为空');
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new RequestError(400, '请求内容不是有效的 JSON');
  }
}

function chatRequestFrom(value: unknown): { text: string; history: ChatTurn[] } {
  if (!isRecord(value)) throw new RequestError(400, '请求内容必须是对象');
  if (typeof value.text !== 'string' || value.text.trim().length === 0) {
    throw new RequestError(400, '消息内容不能为空');
  }
  const text = value.text.trim();
  if (text.length > 6000) throw new RequestError(400, '消息内容过长');
  const history: ChatTurn[] = [];
  if (value.history !== undefined) {
    if (!Array.isArray(value.history)) throw new RequestError(400, 'history 必须是数组');
    for (const item of value.history.slice(-30)) {
      if (!isRecord(item)) continue;
      if ((item.role !== 'user' && item.role !== 'assistant') || typeof item.text !== 'string') continue;
      if (item.text.trim().length === 0) continue;
      history.push({ role: item.role, text: item.text.slice(0, 4000) });
    }
  }
  return { text, history };
}

function createExclusive(): <T>(work: () => Promise<T>) => Promise<T> {
  let chain: Promise<void> = Promise.resolve();
  return <T>(work: () => Promise<T>): Promise<T> => {
    const result = chain.then(work, work);
    chain = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  };
}

function resolveDataDirectory(explicit?: string): string {
  if (explicit !== undefined && explicit.trim().length > 0) return path.resolve(explicit);
  const candidates: string[] = [];
  if (process.env.BRUCE_DATA_DIR) candidates.push(process.env.BRUCE_DATA_DIR);
  let cursor = path.dirname(fileURLToPath(import.meta.url));
  for (let level = 0; level < 5; level++) {
    candidates.push(path.join(cursor, 'data'));
    cursor = path.dirname(cursor);
  }
  candidates.push(path.join(process.cwd(), 'data'));
  for (const candidate of candidates) {
    if (existsSync(path.join(candidate, 'data.json'))) return candidate;
  }
  throw new Error('Bruce: cannot find data/data.json; set BRUCE_DATA_DIR or place the data directory beside the plugin');
}

interface ServicePaths {
  data: string;
  plan: string;
}

function pathsFor(dataDir: string): ServicePaths {
  return {
    data: path.join(dataDir, 'data.json'),
    plan: path.join(dataDir, 'plan.json'),
  };
}

async function loadPair(paths: ServicePaths): Promise<{ data: StoredData; plan: StoredPlan | null; today: string }> {
  const today = todayKey();
  const [data, plan] = await Promise.all([readDataFile(paths.data), readPlanFile(paths.plan)]);
  return { data, plan, today };
}

async function stateResponse(paths: ServicePaths): Promise<Response> {
  try {
    const { data, plan, today } = await loadPair(paths);
    const body: StateResponse = { state: toWireSnapshot(data, plan, today) };
    return jsonResponse(body);
  } catch (error) {
    return errorResponse(error);
  }
}

function applyGoalPatch(data: StoredData, value: Record<string, unknown>): StoredData {
  if (value.goals === undefined && value.focus === undefined) {
    throw new RequestError(400, '需要提供 goals 或 focus');
  }
  let goals = data.goals;
  if (value.goals !== undefined) {
    const patch = normalizeGoalSettings(value.goals);
    goals = { ...goals, ...patch, focus: goals.focus };
  }
  if (value.focus !== undefined) {
    goals = { ...goals, focus: normalizeFocus(value.focus) };
  }
  return { ...data, goals };
}

function applyRecordPatch(data: StoredData, value: Record<string, unknown>): StoredData {
  if (typeof value.date !== 'string' || !isDateKey(value.date)) {
    throw new RequestError(400, 'date 必须是 YYYY-MM-DD');
  }
  if (value.kind !== 'diet' && value.kind !== 'workout') {
    throw new RequestError(400, 'kind 必须是 diet 或 workout');
  }
  const date = value.date;
  if (value.kind === 'diet') {
    const patch = normalizeDietRecordInput(value.patch);
    const index = data.diet.findIndex((row) => row.date === date);
    if (index < 0) throw new RequestError(404, '找不到这一天的饮食记录');
    const rows = [...data.diet];
    rows[index] = {
      date,
      breakfast: patch.breakfast,
      lunch: patch.lunch,
      dinner: patch.dinner,
      proteinG: patch.protein,
      carbsG: patch.carbs,
      fatG: patch.fat,
      kcal: patch.energy,
    };
    return { ...data, diet: rows };
  }
  const patch = normalizeWorkoutRecordInput(value.patch);
  const index = data.workout.findIndex((row) => row.date === date);
  if (index < 0) throw new RequestError(404, '找不到这一天的运动记录');
  const rows = [...data.workout];
  rows[index] = { date, exercises: patch.exercises, kcal: patch.kcal };
  return { ...data, workout: rows };
}

function makeRoutes(ctx: HostContext, paths: ServicePaths): HostFetchRoute[] {
  const exclusive = createExclusive();

  const getState: HostFetchRoute = {
    path: BRUCE_ROUTE_PATHS.state,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: () => stateResponse(paths),
  };

  const updatePlan: HostFetchRoute = {
    path: BRUCE_ROUTE_PATHS.plan,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: () => exclusive(async (): Promise<Response> => {
      try {
        const { data, plan, today } = await loadPair(paths);
        const hash = planFingerprint(data, today);
        if (plan !== null && plan.date === today && plan.hash === hash) {
          const nextPlan: StoredPlan = { ...plan, rationale: NO_UPDATE_RATIONALE };
          await writePlanFile(paths.plan, nextPlan);
          const body: PlanUpdateResponse = {
            state: toWireSnapshot(data, nextPlan, today),
            updated: false,
          };
          return jsonResponse(body);
        }
        const prompt = buildPlanPrompt(data, today);
        const generated = await requestJson(
          ctx,
          prompt.system,
          [{ role: 'user', text: prompt.user }],
          normalizePlanPayload,
          { maxTokens: 6000 },
        );
        const nextPlan: StoredPlan = { v: 1, date: today, hash, ...generated };
        await writePlanFile(paths.plan, nextPlan);
        const body: PlanUpdateResponse = {
          state: toWireSnapshot(data, nextPlan, today),
          updated: true,
        };
        return jsonResponse(body);
      } catch (error) {
        return errorResponse(error);
      }
    }),
  };

  const chat: HostFetchRoute = {
    path: BRUCE_ROUTE_PATHS.chat,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      try {
        const { text, history } = chatRequestFrom(await readJsonBody(request));
        return await exclusive(async (): Promise<Response> => {
          try {
            const { data, plan, today } = await loadPair(paths);
            const prompt = buildChatPrompt(data, today, history, text);
            const applied = await requestJson(
              ctx,
              prompt.system,
              [{ role: 'user', text: prompt.user }],
              (value) => applyChatPayload(data, normalizeChatPayload(value), today),
              { maxTokens: 3000 },
            );
            if (applied.changed) await writeDataFile(paths.data, applied.data);
            const body: ChatResponse = {
              state: toWireSnapshot(applied.data, plan, today),
              reply: applied.reply,
              changed: applied.changed,
            };
            return jsonResponse(body);
          } catch (error) {
            return errorResponse(error);
          }
        });
      } catch (error) {
        return errorResponse(error);
      }
    },
  };

  const settings: HostFetchRoute = {
    path: BRUCE_ROUTE_PATHS.settings,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: (request) => exclusive(async (): Promise<Response> => {
      try {
        const value = await readJsonBody(request);
        if (!isRecord(value)) throw new RequestError(400, '请求内容必须是对象');
        const { data, plan, today } = await loadPair(paths);
        const changed = applyGoalPatch(data, value);
        await writeDataFile(paths.data, changed);
        const body: StateResponse = { state: toWireSnapshot(changed, plan, today) };
        return jsonResponse(body);
      } catch (error) {
        return errorResponse(error);
      }
    }),
  };

  const record: HostFetchRoute = {
    path: BRUCE_ROUTE_PATHS.record,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: (request) => exclusive(async (): Promise<Response> => {
      try {
        const value = await readJsonBody(request);
        if (!isRecord(value)) throw new RequestError(400, '请求内容必须是对象');
        const { data, plan, today } = await loadPair(paths);
        const changed = applyRecordPatch(data, value);
        await writeDataFile(paths.data, changed);
        const body: StateResponse = { state: toWireSnapshot(changed, plan, today) };
        return jsonResponse(body);
      } catch (error) {
        return errorResponse(error);
      }
    }),
  };

  return [getState, updatePlan, chat, settings, record];
}

/** Wire all Bruce routes under `/api` and return a disposer (via ctx.effect). */
export function registerBruceRoutes(ctx: HostContext, dataDir?: string): void {
  const directory = resolveDataDirectory(dataDir);
  const paths = pathsFor(directory);
  const routes = makeRoutes(ctx, paths);
  for (const route of routes) {
    ctx.effect(() => ctx.connection.fetch.register(route), `bruce: ${route.path}`);
  }
}
