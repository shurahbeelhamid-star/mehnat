import { getCalendars, getLocales } from 'expo-localization';
import type { Lang } from '../types';
import { LANGS, RTL_LANGS } from '../types';
import ar from './ar';
import bn from './bn';
import en, { Strings } from './en';
import es from './es';
import fr from './fr';
import hi from './hi';
import id from './id';
import pt from './pt';
import tr from './tr';
import ur from './ur';

export type { Strings };

export const STRINGS: Record<Lang, Strings> = { en, ur, hi, ar, es, id, pt, fr, tr, bn };

/** Each language written in its own script, for the language picker. */
export const LANG_NAMES: Record<Lang, string> = {
  en: 'English',
  ur: 'اردو',
  hi: 'हिन्दी',
  ar: 'العربية',
  es: 'Español',
  id: 'Bahasa Indonesia',
  pt: 'Português',
  fr: 'Français',
  tr: 'Türkçe',
  bn: 'বাংলা',
};

export function isRTL(lang: Lang) {
  return RTL_LANGS.includes(lang);
}

export function detectLang(): Lang {
  try {
    for (const l of getLocales()) {
      const code = (l.languageCode || '').toLowerCase() as Lang;
      if (LANGS.includes(code)) return code;
      if (code === ('in' as Lang)) return 'id';
    }
  } catch {
    // fall through
  }
  return 'en';
}

/** 0 Sunday, 1 Monday, 6 Saturday, from the phone's calendar settings. */
export function detectWeekStart(): 0 | 1 | 6 {
  try {
    const first = getCalendars()[0]?.firstWeekday; // 1 = Sunday ... 7 = Saturday
    if (first === 1) return 0;
    if (first === 7) return 6;
  } catch {
    // fall through
  }
  return 1;
}
