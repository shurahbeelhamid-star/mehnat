import { getCalendars } from 'expo-localization';
import { addDays, parseKey, today } from './dates';
import type { Strings } from './i18n';

let use24: boolean | null = null;
export function uses24h(): boolean {
  if (use24 === null) {
    try {
      use24 = getCalendars()[0]?.uses24hourClock ?? false;
    } catch {
      use24 = false;
    }
  }
  return use24;
}

const LRI = '⁦';
const PDI = '⁩';

/** "21:30" → "9:30 PM" or "21:30", kept left-to-right inside Urdu/Arabic text. */
export function fmtTime(hhmm: string, t: Strings, rtl: boolean): string {
  const [h, m] = hhmm.split(':').map(Number);
  let s: string;
  if (uses24h()) s = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  else {
    const h12 = h % 12 === 0 ? 12 : h % 12;
    s = `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? t.am : t.pm}`;
  }
  return rtl ? LRI + s + PDI : s;
}

export function fmtDay(day: string, t: Strings): string {
  const d = parseKey(day);
  return t.fmtDate(t.wdLong[d.getDay()], d.getDate(), t.months[d.getMonth()]);
}

export function fmtShortDay(day: string, t: Strings): string {
  const d = parseKey(day);
  return t.fmtShort(d.getDate(), t.months[d.getMonth()]);
}

/** "Today", "Yesterday", "Tomorrow" or the full date. */
export function fmtRelative(day: string, t: Strings): string {
  const now = today();
  if (day === now) return t.todayTitle;
  if (day === addDays(now, -1)) return t.yesterday;
  if (day === addDays(now, 1)) return t.tomorrow;
  return fmtDay(day, t);
}

export function monthTitle(year: number, month: number, t: Strings): string {
  return t.fmtMonth(t.months[month], year);
}

/** 45 → "45 min", 80 → "1 h 20 min". */
export function fmtDuration(min: number, t: Strings): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return t.mins(m);
  return t.hoursMins(Math.floor(m / 60), m % 60);
}

/** Keeps a short left-to-right piece (a time, a number) in order inside Urdu/Arabic text. */
export function iso(s: string, rtl: boolean): string {
  return rtl ? LRI + s + PDI : s;
}
