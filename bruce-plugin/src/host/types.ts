export interface HostFetchRoute {
  readonly path: string;
  readonly methods: readonly ('GET' | 'HEAD' | 'POST')[];
  readonly requestBody: 'buffered' | 'streaming';
  readonly fetch: (request: Request) => Promise<Response>;
}

export interface HostContext {
  effect(work: () => unknown, label?: string): unknown;
  connection: {
    fetch: {
      register(route: HostFetchRoute): () => Promise<void>;
    };
  };
  llm: {
    stream(options: LlmGenerateOptions): AsyncIterable<LlmStreamChunk>;
    resolveModelInfo?(
      provider: string,
      model: string,
    ): Promise<{
      reasoning?: {
        efforts: readonly { id: string }[];
        defaultEffort?: string;
      };
    }>;
  };
  agentDefaultModel: {
    currentSelection(): {
      provider: string;
      model: string;
      reasoningEffort?: string;
    };
  };
}

export interface LlmMessage {
  readonly role: 'user' | 'assistant';
  readonly content: readonly { readonly type: 'text'; readonly text: string }[];
}

export interface LlmGenerateOptions {
  readonly provider: string;
  readonly model: string;
  readonly reasoningEffort?: string;
  readonly messages: readonly LlmMessage[];
  readonly system?: string;
  readonly maxTokens?: number;
  readonly temperature?: number;
  readonly signal?: AbortSignal;
}

export interface LlmFinishReason {
  readonly kind: string;
  readonly failure?: {
    readonly message?: string;
    readonly code?: string;
  };
}

export type LlmStreamChunk =
  | { readonly type: 'text-delta'; readonly index: number; readonly text: string }
  | { readonly type: 'finish'; readonly reason: LlmFinishReason; readonly replayState?: unknown }
  | { readonly type: string; readonly [key: string]: unknown };
