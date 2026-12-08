// Everything Mehnat stores lives on the phone only. Nothing is sent anywhere.

export type Lang = 'en' | 'ur' | 'hi' | 'ar' | 'es' | 'id' | 'pt' | 'fr' | 'tr' | 'bn';
export const LANGS: Lang[] = ['en', 'ur', 'hi', 'ar', 'es', 'id', 'pt', 'fr', 'tr', 'bn'];
export const RTL_LANGS: Lang[] = ['ur', 'ar'];

export type Subject = {
  id: string;
  name: string;
  color: string;
  createdAt: string; // YYYY-MM-DD
};

/** A repeating class or study block in the weekly timetable. */
export type ClassSlot = {
  id: string;
  subjectId: string;
  /** Optional own label, e.g. "Lab" or "Tuition". Empty = the subject's name. */
  title: string;
  /** 0 = Sunday ... 6 = Saturday */
  days: number[];
  start: string; // HH:MM
  end: string; // HH:MM
  place: string;
  /** Minutes before the start to remind, or null for no reminder. */
  remind: number | null;
};

/** Time spent studying, from the focus timer or added by hand. */
export type Session = {
  id: string;
  subjectId?: string;
  day: string; // YYYY-MM-DD
  minutes: number;
};

export type Deck = {
  id: string;
  name: string;
  subjectId?: string;
  createdAt: string;
};

export type Card = {
  id: string;
  deckId: string;
  front: string;
  back: string;
  /** Next day to review (YYYY-MM-DD). New cards are due the day they are made. */
  due: string;
  /** Days until the next review after the last answer. */
  interval: number;
  ease: number;
  reps: number;
  lapses: number;
  createdAt: string;
};

export type Topic = { id: string; text: string; done: boolean };

export type Exam = {
  id: string;
  name: string;
  subjectId?: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  place: string;
  topics: Topic[];
  remind: boolean;
};

/** A focus timer that is running or paused. Kept in storage so it survives the app being closed. */
export type ActiveTimer = {
  kind: 'focus' | 'break';
  subjectId?: string;
  minutes: number;
  /** When it ends (ms since 1970) while running. */
  endAt: number;
  /** Seconds left while paused; undefined while running. */
  pausedLeft?: number;
};

export type Settings = {
  lang: Lang;
  theme: 'system' | 'light' | 'dark';
  weekStart: 0 | 1 | 6; // Sunday, Monday or Saturday
  dailyGoal: number; // minutes
  focusMin: number;
  breakMin: number;
  reviewReminder: boolean;
  reviewTime: string; // HH:MM
  studyReminder: boolean;
  studyTime: string; // HH:MM
  examReminders: boolean;
  haptics: boolean;
  onboarded: boolean;
};

export type Data = {
  subjects: Subject[];
  classes: ClassSlot[];
  sessions: Session[];
  decks: Deck[];
  cards: Card[];
  exams: Exam[];
  /** Number of flashcard answers per day, for the review count on Today. */
  reviews: Record<string, number>;
  timer: ActiveTimer | null;
  settings: Settings;
};
