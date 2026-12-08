import { useSyncExternalStore } from 'react';
import { zhCN } from './locales/zh-CN';

export type Locale = 'ko' | 'zh-CN';
export type TranslateParams = Record<string, string | number>;

export const localeStorageKey = 'metis.locale.v1';
export const supportedLocales: { id: Locale; label: string }[] = [
  { id: 'ko', label: '한국어' },
  { id: 'zh-CN', label: '简体中文' }
];

const dictionaries: Partial<Record<Locale, Record<string, string>>> = { 'zh-CN': zhCN };
const listeners = new Set<() => void>();

function isLocale(value: string | null | undefined): value is Locale {
  return value === 'ko' || value === 'zh-CN';
}

function detectLocale(): Locale {
  try {
    const saved = globalThis.localStorage?.getItem(localeStorageKey);
    if (isLocale(saved)) return saved;
  } catch { /* Storage may be unavailable in private contexts. */ }
  const language = globalThis.navigator?.language?.toLowerCase() ?? '';
  return language.startsWith('zh') ? 'zh-CN' : 'ko';
}

let currentLocale: Locale = detectLocale();

try { globalThis.document?.documentElement.setAttribute('lang', currentLocale); } catch { /* Non-DOM environments. */ }

export function getLocale(): Locale { return currentLocale; }

export function setLocale(next: Locale): void {
  if (!isLocale(next) || next === currentLocale) return;
  currentLocale = next;
  try { globalThis.localStorage?.setItem(localeStorageKey, next); } catch { /* Keep the change in memory. */ }
  try { globalThis.document?.documentElement.setAttribute('lang', next); } catch { /* Non-DOM environments. */ }
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function getServerSnapshot(): Locale { return 'ko'; }

/** Pure translation helper; exported for tests and non-React call sites. */
export function translate(locale: Locale, source: string, params?: TranslateParams): string {
  const template = locale === 'ko' ? source : dictionaries[locale]?.[source] ?? source;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) => key in params ? String(params[key]) : match);
}

/** Translate using the current locale without subscribing to changes. */
export function t(source: string, params?: TranslateParams): string {
  return translate(currentLocale, source, params);
}

export function useI18n() {
  const locale = useSyncExternalStore(subscribe, getLocale, getServerSnapshot);
  return {
    locale,
    setLocale,
    t: (source: string, params?: TranslateParams) => translate(locale, source, params)
  };
}
