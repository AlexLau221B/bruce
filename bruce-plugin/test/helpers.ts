import { dictionaries, type Translate, type TranslateParams } from '../src/client/i18n';

export function makeT(lang: 'zh' | 'en'): Translate {
  const dictionary = dictionaries[lang];
  return (key, params) => {
    const template = dictionary[key] ?? key;
    if (!params) return template;
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in (params as TranslateParams) ? String((params as TranslateParams)[name]) : match,
    );
  };
}
