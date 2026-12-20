import type { ComponentType } from 'react';

/** The parts of the DSH Client context that Bruce uses. */
export interface ClientContext {
  effect(effect: () => void | (() => void), label?: string): void;

  locale: {
    register(
      namespace: string,
      dictionaries: Readonly<Record<string, Readonly<Record<string, string>>>>,
    ): () => void;
  };

  slots: {
    inject(owner: string, callback: () => void): () => void;
    register(
      options: {
        name: string;
        key?: string;
        id?: string;
        order?: number;
        label?: string | (() => string);
        locale?: string;
      },
      component: ComponentType<any>,
    ): () => void;
  };
}
