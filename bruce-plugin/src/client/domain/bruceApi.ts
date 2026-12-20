import type {
  ChatRequest,
  ChatResponse,
  ChatTurn,
  DietRecordInput,
  PlanUpdateResponse,
  StateResponse,
  WorkoutRecordInput,
} from '../../shared/wire';
import type { FocusAreaId, GoalSettings } from './types';

export class BruceApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
    this.name = 'BruceApiError';
  }
}

function messageFrom(body: unknown): { message?: string; code?: string } {
  if (typeof body !== 'object' || body === null) return {};
  const error = (body as { error?: unknown }).error;
  if (typeof error !== 'object' || error === null) return {};
  const value = error as { message?: unknown; code?: unknown };
  return {
    ...(typeof value.message === 'string' ? { message: value.message } : {}),
    ...(typeof value.code === 'string' ? { code: value.code } : {}),
  };
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, init);
  } catch (error) {
    throw new BruceApiError(
      error instanceof Error ? error.message : '无法连接本地 Bruce 服务',
      0,
      'network-error',
    );
  }
  const text = await response.text();
  let body: unknown = null;
  if (text.length > 0) {
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      body = null;
    }
  }
  if (!response.ok) {
    const detail = messageFrom(body);
    throw new BruceApiError(detail.message ?? `请求失败（${response.status}）`, response.status, detail.code);
  }
  return body as T;
}

function postJson<T>(path: string, body?: unknown): Promise<T> {
  return requestJson<T>(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

export function fetchBruceState(): Promise<StateResponse> {
  return requestJson<StateResponse>('/api/bruce/state', { cache: 'no-store' });
}

export function updateBrucePlan(): Promise<PlanUpdateResponse> {
  return postJson<PlanUpdateResponse>('/api/bruce/plan/update');
}

export function sendBruceChat(text: string, history: ChatTurn[]): Promise<ChatResponse> {
  const body: ChatRequest = { text, history };
  return postJson<ChatResponse>('/api/bruce/chat', body);
}

export function saveBruceSettings(input: {
  goals?: GoalSettings;
  focus?: FocusAreaId;
}): Promise<StateResponse> {
  return postJson<StateResponse>('/api/bruce/settings', input);
}

export function saveBruceDiet(date: string, patch: DietRecordInput): Promise<StateResponse> {
  return postJson<StateResponse>('/api/bruce/record', { kind: 'diet', date, patch });
}

export function saveBruceWorkout(date: string, patch: WorkoutRecordInput): Promise<StateResponse> {
  return postJson<StateResponse>('/api/bruce/record', { kind: 'workout', date, patch });
}
