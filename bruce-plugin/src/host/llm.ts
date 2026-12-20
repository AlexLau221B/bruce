import { DataFileError } from './data';
import type { HostContext, LlmMessage } from './types';

const REQUEST_TIMEOUT_MS = 75_000;

export interface ConversationMessage {
  role: 'user' | 'assistant';
  text: string;
}

function toLlmMessages(messages: readonly ConversationMessage[]): LlmMessage[] {
  return messages.map((message) => ({
    role: message.role,
    content: [{ type: 'text', text: message.text }],
  }));
}

/** Stream one model call and return its visible text. */
export async function callModelText(
  ctx: HostContext,
  system: string,
  messages: readonly ConversationMessage[],
  options: { maxTokens: number; temperature?: number },
): Promise<string> {
  const selection = ctx.agentDefaultModel.currentSelection();
  let reasoningEffort: string | undefined;
  if (ctx.llm.resolveModelInfo !== undefined) {
    try {
      const info = await ctx.llm.resolveModelInfo(selection.provider, selection.model);
      const efforts = info.reasoning?.efforts ?? [];
      const chosen = efforts.find((effort) => effort.id === 'low')
        ?? efforts.find((effort) => effort.id === 'off')
        ?? efforts.find((effort) => effort.id === info.reasoning?.defaultEffort)
        ?? efforts[0];
      if (chosen !== undefined) reasoningEffort = chosen.id;
    } catch {
      // The provider may reject metadata lookup; omit the control and use its default.
    }
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let text = '';
  let finish: { kind: string; failure?: { message?: string; code?: string } } | undefined;
  try {
    for await (const chunk of ctx.llm.stream({
      provider: selection.provider,
      model: selection.model,
      ...(reasoningEffort === undefined ? {} : { reasoningEffort }),
      system,
      messages: toLlmMessages(messages),
      maxTokens: options.maxTokens,
      ...(options.temperature === undefined ? {} : { temperature: options.temperature }),
      signal: controller.signal,
    })) {
      if (chunk.type === 'text-delta' && typeof chunk.text === 'string') {
        text += chunk.text;
      } else if (chunk.type === 'finish') {
        finish = chunk.reason as { kind: string; failure?: { message?: string; code?: string } };
      }
    }
  } finally {
    clearTimeout(timeout);
  }

  if (finish === undefined) {
    throw new Error(controller.signal.aborted ? '模型请求超时' : '模型流没有返回结束状态');
  }
  if (finish.kind === 'error') {
    const message = finish.failure?.message ?? '模型调用失败';
    throw new Error(message);
  }
  if (finish.kind === 'aborted') {
    throw new Error(finish.failure?.message ?? (controller.signal.aborted ? '模型请求超时' : '模型调用被中止'));
  }
  if (finish.kind === 'max-tokens') {
    throw new Error('模型输出达到最大 token 数，结果被截断');
  }
  if (finish.kind !== 'stop') {
    throw new Error(`模型以意外状态结束：${finish.kind}`);
  }
  if (text.trim().length === 0) throw new Error('模型返回了空文本');
  return text;
}

/** Parse one JSON object out of a model reply, tolerating code fences or leading prose. */
export function extractJsonObject(text: string): unknown {
  const cleaned = text.replace(/^\uFEFF/, '').trim();
  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');
  if (first < 0 || last <= first) throw new DataFileError('模型回复中没有 JSON 对象');
  const candidate = cleaned.slice(first, last + 1);
  try {
    return JSON.parse(candidate) as unknown;
  } catch (error) {
    throw new DataFileError(
      `模型返回的 JSON 无法解析：${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * Ask for one JSON object and validate it. A validation failure gets one
 * corrective retry; transport failures are surfaced without baking them into
 * the conversation prompt.
 */
export async function requestJson<T>(
  ctx: HostContext,
  system: string,
  messages: readonly ConversationMessage[],
  validate: (value: unknown) => T,
  options: { maxTokens: number; temperature?: number },
): Promise<T> {
  let feedback = '';
  let lastOutput = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const attemptMessages: ConversationMessage[] = feedback.length === 0
      ? [...messages]
      : [
          ...messages,
          {
            role: 'user',
            text: `你上一次的输出是：\n${lastOutput.slice(0, 4000)}\n\n它没有通过校验：${feedback}。请重新只输出符合要求的 JSON 对象，不要解释。`,
          },
        ];
    const reply = await callModelText(ctx, system, attemptMessages, options);
    lastOutput = reply;
    try {
      return validate(extractJsonObject(reply));
    } catch (error) {
      feedback = error instanceof Error ? error.message : String(error);
    }
  }
  throw new DataFileError(`模型两次输出都未通过校验：${feedback}`);
}
