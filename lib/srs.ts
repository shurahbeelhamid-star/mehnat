// Simple spaced repetition: the app decides when each card comes back.
// "Again" brings it back today, "Good" spaces it out, "Easy" spaces it out further.
import { addDays } from './dates';
import type { Card } from './types';

export type Grade = 'again' | 'good' | 'easy';

export const START_EASE = 2.5;
const MIN_EASE = 1.3;
const MAX_EASE = 3.2;
const MAX_INTERVAL = 365;

/** Days until the next review if the card gets this answer. 0 = again today. */
export function nextInterval(card: Pick<Card, 'interval' | 'ease' | 'reps'>, grade: Grade): number {
  if (grade === 'again') return 0;
  const prev = Math.max(0, card.interval);
  let days: number;
  if (grade === 'good') {
    days = card.reps <= 0 ? 1 : card.reps === 1 ? 3 : Math.max(prev + 1, Math.round(prev * card.ease));
  } else {
    days = card.reps <= 0 ? 3 : card.reps === 1 ? 5 : Math.max(prev + 2, Math.round(prev * card.ease * 1.3));
  }
  return Math.min(MAX_INTERVAL, Math.max(1, days));
}

export function answer(card: Card, grade: Grade, day: string): Card {
  const interval = nextInterval(card, grade);
  if (grade === 'again') {
    return { ...card, interval: 0, reps: 0, lapses: card.lapses + 1, ease: Math.max(MIN_EASE, round2(card.ease - 0.2)), due: day };
  }
  const ease = grade === 'easy' ? Math.min(MAX_EASE, round2(card.ease + 0.15)) : card.ease;
  return { ...card, interval, reps: card.reps + 1, ease, due: addDays(day, interval) };
}

export function isDue(card: Card, day: string) {
  return card.due <= day;
}

/** A card counts as learned once it comes back after three weeks or more. */
export function isLearned(card: Card) {
  return card.interval >= 21;
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}
