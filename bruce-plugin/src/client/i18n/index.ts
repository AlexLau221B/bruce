import { en } from './en';
import { zh, type MessageKey } from './zh';

export { en, zh };
export type { MessageKey } from './zh';

export type TranslateParams = Readonly<Record<string, string | number>>;
export type Translate = (key: MessageKey, params?: TranslateParams) => string;

export const dictionaries = { zh, en };
