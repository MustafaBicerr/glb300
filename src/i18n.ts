import { LANGS, type Lang, type Localized } from './types';
import uiTr from '../content/ui.tr.json';
import uiEn from '../content/ui.en.json';

export const UI: Record<Lang, Record<string, string>> = { tr: uiTr, en: uiEn };

export const DEFAULT_LANG: Lang = 'tr';

// The chosen language is kept in memory only (nothing is stored in the browser).
let current: Lang = DEFAULT_LANG;

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang): void {
  if (!LANGS.includes(lang)) return;
  current = lang;
  document.documentElement.lang = lang;
}

export function otherLang(): Lang {
  return current === 'tr' ? 'en' : 'tr';
}

/** Interface string by key, with {placeholders}. Falls back to Turkish, then the key. */
export function t(key: string, vars?: Record<string, string | number>): string {
  let s = UI[current][key] ?? UI[DEFAULT_LANG][key];
  if (s === undefined) {
    if (import.meta.env.DEV) console.warn(`Missing UI string: ${key}`);
    return key;
  }
  if (vars) {
    for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  }
  return s;
}

/** All strings whose key starts with `prefix.` followed by a number, in order (for short lists). */
export function tList(prefix: string): string[] {
  const out: string[] = [];
  for (let i = 1; ; i++) {
    const key = `${prefix}.${i}`;
    if (UI[current][key] === undefined && UI[DEFAULT_LANG][key] === undefined) break;
    out.push(t(key));
  }
  return out;
}

/** Text from a content file in the current language. */
export function loc(text: Localized): string {
  return text[current] || text[DEFAULT_LANG];
}
