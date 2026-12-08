// Study time numbers for Today, Focus and the exam screens.
import { addDays, daysBetween, weekStartOf } from './dates';
import type { ClassSlot, Exam, Session } from './types';

export function minutesOn(sessions: Session[], day: string): number {
  let n = 0;
  for (const s of sessions) if (s.day === day) n += s.minutes;
  return n;
}

export function minutesBetween(sessions: Session[], from: string, to: string, subjectId?: string): number {
  let n = 0;
  for (const s of sessions) {
    if (s.day < from || s.day > to) continue;
    if (subjectId !== undefined && s.subjectId !== subjectId) continue;
    n += s.minutes;
  }
  return n;
}

/** Minutes per day for the 7 days ending on `day`, oldest first. */
export function lastDays(sessions: Session[], day: string, n = 7): { day: string; minutes: number }[] {
  const from = addDays(day, -(n - 1));
  const map = new Map<string, number>();
  for (const s of sessions) if (s.day >= from && s.day <= day) map.set(s.day, (map.get(s.day) || 0) + s.minutes);
  return Array.from({ length: n }, (_, i) => {
    const k = addDays(from, i);
    return { day: k, minutes: map.get(k) || 0 };
  });
}

/** Minutes per subject between two days, biggest first. Sessions without a subject use the key ''. */
export function bySubject(sessions: Session[], from: string, to: string): { subjectId: string; minutes: number }[] {
  const map = new Map<string, number>();
  for (const s of sessions) {
    if (s.day < from || s.day > to) continue;
    const k = s.subjectId || '';
    map.set(k, (map.get(k) || 0) + s.minutes);
  }
  return [...map.entries()].map(([subjectId, minutes]) => ({ subjectId, minutes })).sort((a, b) => b.minutes - a.minutes);
}

/** Days with any study in the week that contains `day`. */
export function studyDaysThisWeek(sessions: Session[], day: string, weekStart: number): number {
  const from = weekStartOf(day, weekStart);
  const to = addDays(from, 6);
  const set = new Set<string>();
  for (const s of sessions) if (s.day >= from && s.day <= to && s.minutes > 0) set.add(s.day);
  return set.size;
}

/** Classes on a day of the week, sorted by start time. */
export function classesOn(classes: ClassSlot[], weekday: number): ClassSlot[] {
  return classes.filter((c) => c.days.includes(weekday)).sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.end < b.end ? -1 : 1));
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** Days from `day` until the exam (0 = today, negative = past). */
export function daysLeft(exam: Exam, day: string): number {
  return daysBetween(day, exam.date);
}

export function topicShare(exam: Exam): number {
  if (!exam.topics.length) return 0;
  return exam.topics.filter((x) => x.done).length / exam.topics.length;
}

/** Topics to finish per day to be done one day before the exam (the last day is for revision). */
export function topicsPerDay(exam: Exam, day: string): number {
  const left = exam.topics.filter((x) => !x.done).length;
  if (!left) return 0;
  const d = daysLeft(exam, day);
  const days = Math.max(1, d - 1);
  return Math.ceil(left / days);
}

/** Upcoming exams first (soonest first), then past exams (latest first). */
export function sortExams(exams: Exam[], day: string): { upcoming: Exam[]; past: Exam[] } {
  const upcoming = exams.filter((e) => e.date >= day).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  const past = exams.filter((e) => e.date < day).sort((a, b) => b.date.localeCompare(a.date));
  return { upcoming, past };
}
