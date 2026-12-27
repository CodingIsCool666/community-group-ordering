import { dictionary, type TranslationEntry } from './dictionary';

export const SUPPORTED_LOCALES = ['en', 'zh-Hant', 'zh-Hans'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'zh-Hant';

export const localeLabels: Record<Locale, string> = {
  en: 'English',
  'zh-Hant': '繁體中文',
  'zh-Hans': '简体中文',
};

export type TranslationParams = Record<string, string | number>;

const formatMessage = (template: string, params?: TranslationParams) => {
  if (!params) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (match, token) => {
    const replacement = params[token];
    return replacement !== undefined ? String(replacement) : match;
  });
};

const getTemplate = (locale: Locale, key: string): string => {
  const entry: TranslationEntry | undefined = dictionary[key];
  if (!entry) {
    return key;
  }
  return entry[locale] ?? entry[DEFAULT_LOCALE] ?? key;
};

export const translate = (locale: Locale, key: string, params?: TranslationParams) => {
  const template = getTemplate(locale, key);
  return formatMessage(template, params);
};

export const createTranslator = (locale: Locale) => {
  return (key: string, params?: TranslationParams) => translate(locale, key, params);
};

export const isLocale = (value: string | undefined | null): value is Locale =>
  Boolean(value && SUPPORTED_LOCALES.includes(value as Locale));

export const getLabelForLocale = (locale: Locale) => localeLabels[locale];
