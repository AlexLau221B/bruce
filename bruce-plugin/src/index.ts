/**
 * Host half of Bruce: owns the JSON store, the plan/chat model calls, and the
 * authenticated Host routes consumed by the client half.
 */
import { registerBruceRoutes } from './host/service';
import type { HostContext } from './host/types';

export const inject = ['connection', 'llm', 'agentDefaultModel'] as const;

export function apply(ctx: HostContext, config?: { dataDir?: string }): void {
  registerBruceRoutes(ctx, config?.dataDir);
}
