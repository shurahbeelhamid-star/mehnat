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
  /** 'quiz' marks a quiz time in the timetable. */
  kind?: 'class' | 'quiz';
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
  /** Quiz questions to answer each day for this exam's subject (0 = no goal). */
  quizGoal?: number;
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
  /** Quiz questions a day that count as "today's quiz done". */
  quizGoal: number;
  /** Most quiz questions allowed in one day, so the quiz never becomes an endless game. */
  quizCap: number;
};

// ---------- Quiz ----------

/** A question the student wrote. */
export type OwnQuestion = {
  id: string;
  subjectId?: string;
  /** Short topic name for the weak-topics report (optional). */
  topic: string;
  type: 'mcq' | 'tf' | 'typed';
  text: string;
  /** mcq: the 4 options. */
  options: string[];
  /** mcq: index of the right option. tf: 1 = true, 0 = false. */
  correct: number;
  /** typed: the right answer. */
  answer: string;
  createdAt: string;
};

/** How well one question is known. box 0 = comes back today, higher boxes come back later. */
export type QuizMem = { box: number; due: string; right: number; wrong: number };

/** A maths question answered wrong, kept for "mistakes" review. */
export type MathMistake = { id: string; text: string; answer: string; topic: string; level: number };

export type QuizDay = { answered: number; correct: number; points: number; quizzes: number };

export type QuizData = {
  own: OwnQuestion[];
  /** key: "c:<cardId>" for flashcards, "q:<id>" for own questions. */
  mem: Record<string, QuizMem>;
  days: Record<string, QuizDay>;
  /** day -> subject key ('' = none, 'math' = maths) -> [answered, correct] */
  subj: Record<string, Record<string, [number, number]>>;
  /** "subjectKey|topic" -> [answered, correct] */
  topics: Record<string, [number, number]>;
  points: number;
  /** badge id -> day it was earned */
  badges: Record<string, string>;
  /** class level for maths practice, 1..10 */
  mathLevel: number;
  mathMistakes: MathMistake[];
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
  quiz: QuizData;
};
