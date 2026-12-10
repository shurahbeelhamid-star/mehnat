import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, useColorScheme, Vibration } from 'react-native';
import { cleanData, cleanMeta, emptyMeta, LIMITS, pickFolder, WEEK_MS, writeAutoFile, type BackupMeta } from './backup';
import { addDays, keyOf, parseKey, today } from './dates';
import { detectLang, detectWeekStart, isRTL, STRINGS, type Strings } from './i18n';
import { buildPlan, cancelAllReminders, cancelTimerEnd, scheduleTimerEnd, syncReminders } from './notify';
import { emptyQuiz, nextMem, POINTS_FAST, POINTS_RIGHT, quizStreak, totalCorrect, type Q } from './quiz';
import { answer, START_EASE, type Grade } from './srs';
import { dark as darkPalette, light as lightPalette, SUBJECT_COLORS, type Palette } from './theme';
import type { ActiveTimer, Card, ClassSlot, Data, Deck, Exam, Lang, OwnQuestion, Settings, Subject } from './types';

const KEY = 'mehnat.data.v1';
const KEY_BAK = 'mehnat.data.v1.bak';
const KEY_META = 'mehnat.backup.v1';

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function defaultSettings(): Settings {
  return {
    lang: detectLang(),
    theme: 'system',
    weekStart: detectWeekStart(),
    dailyGoal: 60,
    focusMin: 25,
    breakMin: 5,
    reviewReminder: true,
    reviewTime: '19:00',
    studyReminder: false,
    studyTime: '17:00',
    examReminders: true,
    haptics: true,
    onboarded: false,
    quizGoal: 20,
    quizCap: 100,
  };
}

export function emptyData(settings?: Settings): Data {
  return { subjects: [], classes: [], sessions: [], decks: [], cards: [], exams: [], reviews: {}, timer: null, settings: settings || defaultSettings(), quiz: emptyQuiz() };
}

/** Seconds left on a timer right now. */
export function timerLeft(tm: ActiveTimer, now = Date.now()): number {
  if (tm.pausedLeft !== undefined) return tm.pausedLeft;
  return Math.max(0, (tm.endAt - now) / 1000);
}

export type Finished = { kind: 'focus' | 'break'; minutes: number; subjectId?: string };

type Ctx = {
  ready: boolean;
  data: Data;
  day: string;
  t: Strings;
  lang: Lang;
  rtl: boolean;
  colors: Palette;
  isDark: boolean;
  tap: (kind?: 'light' | 'success' | 'warn') => void;
  subjectById: (id?: string) => Subject | undefined;
  subjectName: (id?: string) => string;
  subjectColor: (id?: string) => string;
  // subjects
  addSubject: (name: string, color?: string) => string | null;
  updateSubject: (id: string, patch: Partial<Pick<Subject, 'name' | 'color'>>) => void;
  deleteSubject: (id: string) => void;
  // timetable
  saveClass: (c: ClassSlot) => void;
  deleteClass: (id: string) => void;
  // study time
  addSession: (minutes: number, subjectId?: string, day?: string) => void;
  deleteSession: (id: string) => void;
  startTimer: (kind: 'focus' | 'break', minutes: number, subjectId?: string) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  stopTimer: (save: boolean) => number;
  finished: Finished | null;
  clearFinished: () => void;
  // flashcards
  saveDeck: (d: Deck) => void;
  deleteDeck: (id: string) => void;
  saveCard: (c: { id?: string; deckId: string; front: string; back: string }) => void;
  deleteCard: (id: string) => void;
  answerCard: (id: string, grade: Grade, update: boolean) => void;
  resetCard: (id: string) => void;
  // exams
  saveExam: (e: Exam) => void;
  deleteExam: (id: string) => void;
  addTopics: (examId: string, texts: string[]) => void;
  toggleTopic: (examId: string, topicId: string) => void;
  deleteTopic: (examId: string, topicId: string) => void;
  // quiz
  /** Saves one answer at once (so nothing is lost if the app closes). Returns the points earned. */
  recordAnswer: (q: Q, correct: boolean, fast: boolean, perKey?: boolean[]) => number;
  /** Marks a quiz as finished; returns badges earned now. */
  finishQuiz: (answered: number, correct: number) => string[];
  saveOwn: (o: OwnQuestion) => void;
  deleteOwn: (id: string) => void;
  setMathLevel: (n: number) => void;
  // backup
  backup: BackupMeta;
  backupOverdue: boolean;
  markFileSaved: () => void;
  chooseFolder: () => Promise<'ok' | 'cancel' | 'fail'>;
  forgetFolder: () => void;
  runAutoBackup: (force?: boolean) => boolean;
  setBackupRemind: (on: boolean) => void;
  // app
  updateSettings: (patch: Partial<Settings>) => void;
  finishOnboarding: (opts: { subjects: string[]; dailyGoal: number; reviewReminder: boolean }) => void;
  replaceAll: (d: Data) => void;
  resetAll: () => Promise<void>;
};

const AppContext = createContext<Ctx | null>(null);

export function useApp(): Ctx {
  const c = useContext(AppContext);
  if (!c) throw new Error('useApp outside provider');
  return c;
}

const clean = (s: string, max: number) => s.replace(/\s+/g, ' ').trim().slice(0, max);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Data>(() => emptyData());
  const [meta, setMeta] = useState<BackupMeta>(emptyMeta);
  const metaRef = useRef(meta);
  metaRef.current = meta;
  const [ready, setReady] = useState(false);
  const [day, setDay] = useState(today());
  const [finished, setFinished] = useState<Finished | null>(null);
  const scheme = useColorScheme();
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(data);
  latest.current = data;

  // ---------- load ----------
  useEffect(() => {
    let alive = true;
    (async () => {
      const fallback = defaultSettings();
      let loaded: Data | null = null;
      for (const key of [KEY, KEY_BAK]) {
        try {
          const raw = await AsyncStorage.getItem(key);
          if (!raw) continue;
          loaded = cleanData(JSON.parse(raw), fallback);
          if (loaded) break;
        } catch {
          // try the next copy
        }
      }
      let m = emptyMeta();
      try {
        const raw = await AsyncStorage.getItem(KEY_META);
        if (raw) m = cleanMeta(JSON.parse(raw));
      } catch {
        // start with empty bookkeeping
      }
      if (!alive) return;
      if (loaded) {
        setData(loaded);
        latest.current = loaded;
        AsyncStorage.setItem(KEY_BAK, JSON.stringify(loaded)).catch(() => {});
      }
      setMeta(m);
      metaRef.current = m;
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  // ---------- save ----------
  const flush = useCallback(() => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    AsyncStorage.setItem(KEY, JSON.stringify(latest.current)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, 250);
  }, [data, ready, flush]);

  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(KEY_META, JSON.stringify(meta)).catch(() => {});
  }, [meta, ready]);

  // ---------- weekly automatic backup file ----------
  const runAutoBackup = useCallback((force = false): boolean => {
    const m = metaRef.current;
    const d = latest.current;
    if (!m.folderUri || !d.settings.onboarded || !hasContent(d)) return false;
    if (!force && m.lastAutoAt && Date.now() - Date.parse(m.lastAutoAt) < WEEK_MS) return false;
    // A broken folder is not retried on its own; the Backup tab asks the user to pick it again.
    if (!force && m.autoError) return false;
    const files = writeAutoFile(m.folderUri, d, m.autoFiles);
    const next: BackupMeta = files ? { ...m, autoFiles: files, lastAutoAt: new Date().toISOString(), autoError: undefined } : { ...m, autoError: true };
    metaRef.current = next;
    setMeta(next);
    return !!files;
  }, []);

  // ---------- day change and app return ----------
  const [activeTick, setActiveTick] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        setDay(today());
        setActiveTick((n) => n + 1);
      } else {
        flush();
        // Leaving the app is a good moment for the weekly file: it then holds today's changes too.
        if (s === 'background') runAutoBackup();
      }
    });
    return () => sub.remove();
  }, [flush, runAutoBackup]);

  useEffect(() => {
    if (!ready) return;
    const id = setTimeout(() => runAutoBackup(), 3000);
    return () => clearTimeout(id);
  }, [ready, runAutoBackup]);

  useEffect(() => {
    const next = parseKey(addDays(day, 1));
    next.setHours(0, 0, 5, 0);
    const ms = Math.max(1000, next.getTime() - Date.now());
    const id = setTimeout(() => setDay(today()), ms);
    return () => clearTimeout(id);
  }, [day]);

  const lang = data.settings.lang;
  const t = STRINGS[lang] || STRINGS.en;
  const rtl = isRTL(lang);
  const isDark = data.settings.theme === 'dark' || (data.settings.theme === 'system' && scheme === 'dark');
  const colors = isDark ? darkPalette : lightPalette;

  const subjectMap = useMemo(() => new Map(data.subjects.map((s) => [s.id, s])), [data.subjects]);
  const subjectById = useCallback((id?: string) => (id ? subjectMap.get(id) : undefined), [subjectMap]);
  const subjectName = useCallback((id?: string) => (id && subjectMap.get(id)?.name) || t.general, [subjectMap, t]);
  const subjectColor = useCallback((id?: string) => (id && subjectMap.get(id)?.color) || colors.muted, [subjectMap, colors.muted]);

  // ---------- reminders ----------
  useEffect(() => {
    if (!ready || !data.settings.onboarded) return;
    const id = setTimeout(() => {
      syncReminders(() => buildPlan(latest.current, t, rtl, subjectName, backupDueDay(latest.current, metaRef.current)), t);
    }, 1200);
    return () => clearTimeout(id);
  }, [data.classes, data.cards, data.exams, data.sessions, data.settings, data.subjects, day, activeTick, ready, t, rtl, subjectName, meta.lastFileAt, meta.remind]);

  // ---------- feedback ----------
  const hapticsOn = data.settings.haptics;
  const tap = useCallback(
    (kind: 'light' | 'success' | 'warn' = 'light') => {
      if (!hapticsOn) return;
      try {
        if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        else if (kind === 'warn') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // ignore
      }
    },
    [hapticsOn],
  );

  // ---------- timer: finishes on time even if the screen was closed ----------
  const finishTimer = useCallback(() => {
    const tm = latest.current.timer;
    if (!tm || tm.pausedLeft !== undefined || tm.endAt > Date.now() + 500) return;
    const endDay = keyOf(new Date(tm.endAt));
    setData((p) => {
      if (!p.timer || p.timer.endAt !== tm.endAt) return p;
      const next = { ...p, timer: null };
      if (tm.kind === 'focus') next.sessions = [...p.sessions, { id: newId(), subjectId: tm.subjectId, day: endDay, minutes: tm.minutes }].slice(-LIMITS.sessions);
      return next;
    });
    setFinished({ kind: tm.kind, minutes: tm.minutes, subjectId: tm.subjectId });
    if (AppState.currentState === 'active' && Date.now() - tm.endAt < 60000) {
      Vibration.vibrate([0, 400, 200, 400]);
      tap('success');
    }
  }, [tap]);

  useEffect(() => {
    const tm = data.timer;
    if (!ready || !tm || tm.pausedLeft !== undefined) return;
    const id = setTimeout(finishTimer, Math.max(0, tm.endAt - Date.now()) + 50);
    return () => clearTimeout(id);
  }, [ready, data.timer, activeTick, finishTimer]);

  // A timer alert left over from an old session is removed.
  useEffect(() => {
    if (ready && !latest.current.timer) cancelTimerEnd();
  }, [ready]);

  const timerTexts = useCallback(
    (kind: 'focus' | 'break', subjectId?: string) => {
      if (kind === 'break') return { title: t.breakOver, body: t.breakOverText };
      const name = subjectId ? subjectName(subjectId) : t.focusSession;
      return { title: `${name} · ${t.timeUp}`, body: t.focusDoneText };
    },
    [t, subjectName],
  );

  const startTimer = useCallback(
    (kind: 'focus' | 'break', minutes: number, subjectId?: string) => {
      const m = Math.min(240, Math.max(1, Math.round(minutes)));
      const endAt = Date.now() + m * 60000;
      setFinished(null);
      setData((p) => ({ ...p, timer: { kind, minutes: m, subjectId, endAt } }));
      const tx = timerTexts(kind, subjectId);
      scheduleTimerEnd(endAt, t, tx.title, tx.body);
      tap();
    },
    [t, tap, timerTexts],
  );

  const pauseTimer = useCallback(() => {
    const tm = latest.current.timer;
    if (!tm || tm.pausedLeft !== undefined) return;
    const left = timerLeft(tm);
    setData((p) => (p.timer ? { ...p, timer: { ...p.timer, pausedLeft: left } } : p));
    cancelTimerEnd();
    tap();
  }, [tap]);

  const resumeTimer = useCallback(() => {
    const tm = latest.current.timer;
    if (!tm || tm.pausedLeft === undefined) return;
    const endAt = Date.now() + tm.pausedLeft * 1000;
    setData((p) => (p.timer ? { ...p, timer: { ...p.timer, endAt, pausedLeft: undefined } } : p));
    const tx = timerTexts(tm.kind, tm.subjectId);
    scheduleTimerEnd(endAt, t, tx.title, tx.body);
    tap();
  }, [t, tap, timerTexts]);

  /** Stops the timer. For a focus session, the minutes done so far are saved when asked. */
  const stopTimer = useCallback((save: boolean) => {
    const tm = latest.current.timer;
    if (!tm) return 0;
    const doneMin = Math.floor((tm.minutes * 60 - timerLeft(tm)) / 60);
    const keep = save && tm.kind === 'focus' && doneMin >= 1;
    setData((p) => {
      const next = { ...p, timer: null };
      if (keep) next.sessions = [...p.sessions, { id: newId(), subjectId: tm.subjectId, day: today(), minutes: doneMin }].slice(-LIMITS.sessions);
      return next;
    });
    cancelTimerEnd();
    return keep ? doneMin : 0;
  }, []);

  const clearFinished = useCallback(() => setFinished(null), []);

  // ---------- subjects ----------
  const addSubject = useCallback((name: string, color?: string) => {
    const n = clean(name, 60);
    if (!n) return null;
    const cur = latest.current.subjects;
    const same = cur.find((s) => s.name.toLowerCase() === n.toLowerCase());
    if (same) return same.id;
    if (cur.length >= LIMITS.subjects) return null;
    const id = newId();
    const c = color || SUBJECT_COLORS[cur.length % SUBJECT_COLORS.length];
    const s: Subject = { id, name: n, color: c, createdAt: today() };
    latest.current = { ...latest.current, subjects: [...cur, s] };
    setData((p) => (p.subjects.some((x) => x.id === id) ? p : { ...p, subjects: [...p.subjects, s] }));
    return id;
  }, []);

  const updateSubject = useCallback((id: string, patch: Partial<Pick<Subject, 'name' | 'color'>>) => {
    setData((p) => ({
      ...p,
      subjects: p.subjects.map((s) => (s.id === id ? { ...s, ...patch, name: patch.name !== undefined ? clean(patch.name, 60) || s.name : s.name } : s)),
    }));
  }, []);

  /** Classes of the subject go too; study time, flashcards and exams stay, without the subject. */
  const deleteSubject = useCallback((id: string) => {
    setData((p) => ({
      ...p,
      subjects: p.subjects.filter((s) => s.id !== id),
      classes: p.classes.filter((c) => c.subjectId !== id),
      sessions: p.sessions.map((s) => (s.subjectId === id ? { ...s, subjectId: undefined } : s)),
      quiz: { ...p.quiz, own: p.quiz.own.map((o) => (o.subjectId === id ? { ...o, subjectId: undefined } : o)) },
      decks: p.decks.map((d) => (d.subjectId === id ? { ...d, subjectId: undefined } : d)),
      exams: p.exams.map((e) => (e.subjectId === id ? { ...e, subjectId: undefined } : e)),
      timer: p.timer && p.timer.subjectId === id ? { ...p.timer, subjectId: undefined } : p.timer,
    }));
  }, []);

  // ---------- timetable ----------
  const saveClass = useCallback((c: ClassSlot) => {
    const slot: ClassSlot = { ...c, title: clean(c.title, 60), place: clean(c.place, 60), days: [...new Set(c.days)].sort() };
    setData((p) => {
      const i = p.classes.findIndex((x) => x.id === c.id);
      if (i >= 0) {
        const classes = [...p.classes];
        classes[i] = slot;
        return { ...p, classes };
      }
      if (p.classes.length >= LIMITS.classes) return p;
      return { ...p, classes: [...p.classes, slot] };
    });
  }, []);

  const deleteClass = useCallback((id: string) => {
    setData((p) => ({ ...p, classes: p.classes.filter((c) => c.id !== id) }));
  }, []);

  // ---------- study time ----------
  const addSession = useCallback((minutes: number, subjectId?: string, d?: string) => {
    const m = Math.min(1440, Math.max(1, Math.round(minutes)));
    setData((p) => ({ ...p, sessions: [...p.sessions, { id: newId(), subjectId, day: d || today(), minutes: m }].slice(-LIMITS.sessions) }));
  }, []);

  const deleteSession = useCallback((id: string) => {
    setData((p) => ({ ...p, sessions: p.sessions.filter((s) => s.id !== id) }));
  }, []);

  // ---------- flashcards ----------
  const saveDeck = useCallback((d: Deck) => {
    const deck = { ...d, name: clean(d.name, 60) };
    if (!deck.name) return;
    setData((p) => {
      const i = p.decks.findIndex((x) => x.id === d.id);
      if (i >= 0) {
        const decks = [...p.decks];
        decks[i] = deck;
        return { ...p, decks };
      }
      if (p.decks.length >= LIMITS.decks) return p;
      return { ...p, decks: [...p.decks, deck] };
    });
  }, []);

  const deleteDeck = useCallback((id: string) => {
    setData((p) => {
      const gone = new Set(p.cards.filter((c) => c.deckId === id).map((c) => `c:${c.id}`));
      const mem = Object.fromEntries(Object.entries(p.quiz.mem).filter(([k]) => !gone.has(k)));
      return { ...p, decks: p.decks.filter((d) => d.id !== id), cards: p.cards.filter((c) => c.deckId !== id), quiz: { ...p.quiz, mem } };
    });
  }, []);

  const saveCard = useCallback((c: { id?: string; deckId: string; front: string; back: string }) => {
    const front = c.front.trim().slice(0, 500);
    const back = c.back.trim().slice(0, 1000);
    if (!front || !back) return;
    setData((p) => {
      if (c.id) return { ...p, cards: p.cards.map((x) => (x.id === c.id ? { ...x, front, back, deckId: c.deckId } : x)) };
      if (p.cards.length >= LIMITS.cards) return p;
      const d = today();
      const card: Card = { id: newId(), deckId: c.deckId, front, back, due: d, interval: 0, ease: START_EASE, reps: 0, lapses: 0, createdAt: d };
      return { ...p, cards: [...p.cards, card] };
    });
  }, []);

  const deleteCard = useCallback((id: string) => {
    setData((p) => {
      const { [`c:${id}`]: _gone, ...mem } = p.quiz.mem;
      return { ...p, cards: p.cards.filter((c) => c.id !== id), quiz: { ...p.quiz, mem } };
    });
  }, []);

  // ---------- quiz ----------
  const recordAnswer = useCallback((q: Q, correct: boolean, fast: boolean, perKey?: boolean[]) => {
    const d = today();
    const pts = correct ? POINTS_RIGHT + (fast ? POINTS_FAST : 0) : 0;
    setData((p) => {
      const qz = p.quiz;
      const mem = { ...qz.mem };
      q.keys.forEach((k, i) => {
        mem[k] = nextMem(mem[k], perKey ? perKey[i] : correct, d);
      });
      const day0 = qz.days[d] || { answered: 0, correct: 0, points: 0, quizzes: 0 };
      const days = { ...qz.days, [d]: { ...day0, answered: day0.answered + 1, correct: day0.correct + (correct ? 1 : 0), points: day0.points + pts } };
      const row = { ...(qz.subj[d] || {}) };
      const cur = row[q.subjectKey] || [0, 0];
      row[q.subjectKey] = [cur[0] + 1, cur[1] + (correct ? 1 : 0)];
      const subj = { ...qz.subj, [d]: row };
      for (const obj of [days, subj] as Record<string, unknown>[]) {
        const keys = Object.keys(obj);
        if (keys.length > 400) for (const k of keys.sort().slice(0, keys.length - 400)) delete obj[k];
      }
      let topics = qz.topics;
      if (q.topic) {
        const tk = `${q.subjectKey}|${q.topic}`;
        const tc = topics[tk] || [0, 0];
        topics = { ...topics, [tk]: [tc[0] + 1, tc[1] + (correct ? 1 : 0)] };
      }
      let mathMistakes = qz.mathMistakes;
      if (q.mathItem) {
        if (!correct && !q.mistakeId) mathMistakes = [...mathMistakes, { id: newId(), ...q.mathItem }].slice(-LIMITS.mathMistakes);
        if (correct && q.mistakeId) mathMistakes = mathMistakes.filter((m) => m.id !== q.mistakeId);
      }
      return { ...p, quiz: { ...qz, mem, days, subj, topics, mathMistakes, points: qz.points + pts } };
    });
    return pts;
  }, []);

  const finishQuiz = useCallback((answered: number, correct: number) => {
    const d = today();
    const qz = latest.current.quiz;
    const day0 = qz.days[d] || { answered: 0, correct: 0, points: 0, quizzes: 0 };
    const after = { ...qz, days: { ...qz.days, [d]: { ...day0, quizzes: day0.quizzes + 1 } } };
    const fresh: string[] = [];
    if (!qz.badges.streak7 && quizStreak(after, d) >= 7) fresh.push('streak7');
    if (!qz.badges.correct100 && totalCorrect(after) >= 100) fresh.push('correct100');
    if (!qz.badges.perfect && answered >= 5 && correct === answered) fresh.push('perfect');
    setData((p) => {
      const pd = p.quiz.days[d] || { answered: 0, correct: 0, points: 0, quizzes: 0 };
      const badges = { ...p.quiz.badges };
      for (const b of fresh) if (!badges[b]) badges[b] = d;
      return { ...p, quiz: { ...p.quiz, days: { ...p.quiz.days, [d]: { ...pd, quizzes: pd.quizzes + 1 } }, badges } };
    });
    return fresh;
  }, []);

  const saveOwn = useCallback((o: OwnQuestion) => {
    const q: OwnQuestion = {
      ...o,
      text: o.text.trim().slice(0, 500),
      topic: clean(o.topic, 60),
      options: o.type === 'mcq' ? o.options.map((x) => x.trim().slice(0, 200)) : [],
      answer: o.type === 'typed' ? o.answer.trim().slice(0, 200) : '',
    };
    if (!q.text) return;
    setData((p) => {
      const i = p.quiz.own.findIndex((x) => x.id === q.id);
      if (i >= 0) {
        const own = [...p.quiz.own];
        own[i] = q;
        // A changed question starts fresh in the smart repetition.
        const { [`q:${q.id}`]: _old, ...mem } = p.quiz.mem;
        return { ...p, quiz: { ...p.quiz, own, mem } };
      }
      if (p.quiz.own.length >= LIMITS.own) return p;
      return { ...p, quiz: { ...p.quiz, own: [...p.quiz.own, q] } };
    });
  }, []);

  const deleteOwn = useCallback((id: string) => {
    setData((p) => {
      const { [`q:${id}`]: _gone, ...mem } = p.quiz.mem;
      return { ...p, quiz: { ...p.quiz, own: p.quiz.own.filter((o) => o.id !== id), mem } };
    });
  }, []);

  const setMathLevel = useCallback((n: number) => {
    setData((p) => ({ ...p, quiz: { ...p.quiz, mathLevel: Math.max(1, Math.min(10, Math.round(n))) } }));
  }, []);

  // ---------- backup ----------
  const markFileSaved = useCallback(() => {
    setMeta((m) => ({ ...m, lastFileAt: new Date().toISOString() }));
  }, []);

  const chooseFolder = useCallback(async (): Promise<'ok' | 'cancel' | 'fail'> => {
    const picked = await pickFolder();
    if (!picked) return 'cancel';
    const m: BackupMeta = { ...metaRef.current, folderUri: picked.uri, folderLabel: picked.label, autoFiles: [], autoError: undefined };
    metaRef.current = m;
    setMeta(m);
    // Write the first file right away, so the user sees it works.
    if (!hasContent(latest.current)) return 'ok';
    return runAutoBackup(true) ? 'ok' : 'fail';
  }, [runAutoBackup]);

  const forgetFolder = useCallback(() => {
    setMeta((m) => ({ ...m, folderUri: undefined, folderLabel: undefined, autoFiles: [], autoError: undefined, lastAutoAt: undefined }));
  }, []);

  const setBackupRemind = useCallback((on: boolean) => {
    setMeta((m) => ({ ...m, remind: on }));
  }, []);

  const backupOverdue = useMemo(() => {
    const due = backupDueDay(data, meta);
    return !!due && due <= day;
  }, [data, meta, day]);

  /** update = false is practice: it counts the answer but does not change when the card comes back. */
  const answerCard = useCallback((id: string, grade: Grade, update: boolean) => {
    setData((p) => {
      const d = today();
      const reviews = { ...p.reviews, [d]: (p.reviews[d] || 0) + 1 };
      const keys = Object.keys(reviews);
      if (keys.length > 400) for (const k of keys.sort().slice(0, keys.length - 400)) delete reviews[k];
      if (!update) return { ...p, reviews };
      return { ...p, reviews, cards: p.cards.map((c) => (c.id === id ? answer(c, grade, d) : c)) };
    });
  }, []);

  const resetCard = useCallback((id: string) => {
    setData((p) => ({ ...p, cards: p.cards.map((c) => (c.id === id ? { ...c, due: today(), interval: 0, reps: 0, ease: START_EASE } : c)) }));
  }, []);

  // ---------- exams ----------
  const saveExam = useCallback((e: Exam) => {
    const exam = { ...e, name: clean(e.name, 80), place: clean(e.place, 60) };
    if (!exam.name) return;
    setData((p) => {
      const i = p.exams.findIndex((x) => x.id === e.id);
      if (i >= 0) {
        const exams = [...p.exams];
        exams[i] = exam;
        return { ...p, exams };
      }
      if (p.exams.length >= LIMITS.exams) return p;
      return { ...p, exams: [...p.exams, exam] };
    });
  }, []);

  const deleteExam = useCallback((id: string) => {
    setData((p) => ({ ...p, exams: p.exams.filter((e) => e.id !== id) }));
  }, []);

  const addTopics = useCallback((examId: string, texts: string[]) => {
    const add = texts.map((x) => clean(x, 120)).filter(Boolean);
    if (!add.length) return;
    setData((p) => ({
      ...p,
      exams: p.exams.map((e) => (e.id === examId ? { ...e, topics: [...e.topics, ...add.map((text) => ({ id: newId(), text, done: false }))].slice(0, LIMITS.topics) } : e)),
    }));
  }, []);

  const toggleTopic = useCallback((examId: string, topicId: string) => {
    setData((p) => ({
      ...p,
      exams: p.exams.map((e) => (e.id === examId ? { ...e, topics: e.topics.map((x) => (x.id === topicId ? { ...x, done: !x.done } : x)) } : e)),
    }));
  }, []);

  const deleteTopic = useCallback((examId: string, topicId: string) => {
    setData((p) => ({ ...p, exams: p.exams.map((e) => (e.id === examId ? { ...e, topics: e.topics.filter((x) => x.id !== topicId) } : e)) }));
  }, []);

  // ---------- app ----------
  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setData((p) => ({ ...p, settings: { ...p.settings, ...patch } }));
  }, []);

  const finishOnboarding = useCallback((opts: { subjects: string[]; dailyGoal: number; reviewReminder: boolean }) => {
    setData((p) => {
      const subjects = [...p.subjects];
      for (const raw of opts.subjects) {
        const name = clean(raw, 60);
        if (!name || subjects.some((s) => s.name.toLowerCase() === name.toLowerCase())) continue;
        if (subjects.length >= LIMITS.subjects) break;
        subjects.push({ id: newId(), name, color: SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length], createdAt: today() });
      }
      return { ...p, subjects, settings: { ...p.settings, dailyGoal: opts.dailyGoal, reviewReminder: opts.reviewReminder, onboarded: true } };
    });
  }, []);

  const replaceAll = useCallback((d: Data) => {
    cancelTimerEnd();
    setFinished(null);
    setData({ ...d, timer: null, settings: { ...d.settings, onboarded: true } });
  }, []);

  const resetAll = useCallback(async () => {
    await cancelAllReminders();
    setFinished(null);
    const s = { ...defaultSettings(), lang: latest.current.settings.lang, theme: latest.current.settings.theme };
    const fresh = emptyData(s);
    latest.current = fresh;
    setData(fresh);
    metaRef.current = emptyMeta();
    setMeta(emptyMeta());
    try {
      await AsyncStorage.multiRemove([KEY, KEY_BAK, KEY_META]);
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      ready,
      data,
      day,
      t,
      lang,
      rtl,
      colors,
      isDark,
      tap,
      subjectById,
      subjectName,
      subjectColor,
      addSubject,
      updateSubject,
      deleteSubject,
      saveClass,
      deleteClass,
      addSession,
      deleteSession,
      startTimer,
      pauseTimer,
      resumeTimer,
      stopTimer,
      finished,
      clearFinished,
      saveDeck,
      deleteDeck,
      saveCard,
      deleteCard,
      answerCard,
      resetCard,
      saveExam,
      deleteExam,
      addTopics,
      toggleTopic,
      deleteTopic,
      recordAnswer,
      finishQuiz,
      saveOwn,
      deleteOwn,
      setMathLevel,
      backup: meta,
      backupOverdue,
      markFileSaved,
      chooseFolder,
      forgetFolder,
      runAutoBackup,
      setBackupRemind,
      updateSettings,
      finishOnboarding,
      replaceAll,
      resetAll,
    }),
    [ready, data, day, t, lang, rtl, colors, isDark, tap, subjectById, subjectName, subjectColor, addSubject, updateSubject, deleteSubject, saveClass, deleteClass, addSession, deleteSession, startTimer, pauseTimer, resumeTimer, stopTimer, finished, clearFinished, saveDeck, deleteDeck, saveCard, deleteCard, answerCard, resetCard, saveExam, deleteExam, addTopics, toggleTopic, deleteTopic, recordAnswer, finishQuiz, saveOwn, deleteOwn, setMathLevel, meta, backupOverdue, markFileSaved, chooseFolder, forgetFolder, runAutoBackup, setBackupRemind, updateSettings, finishOnboarding, replaceAll, resetAll],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

/** Something worth backing up. */
function hasContent(d: Data): boolean {
  return !!(d.subjects.length || d.cards.length || d.sessions.length || d.exams.length || d.classes.length || d.quiz.own.length);
}

/**
 * The day the "keep a copy" reminder is due: a week after the last backup file the user
 * saved, or a week after the first subject when none was saved yet. null = no reminder.
 */
export function backupDueDay(d: Data, m: BackupMeta): string | null {
  if (!m.remind || !d.settings.onboarded || !hasContent(d)) return null;
  if (m.lastFileAt) return addDays(keyOf(new Date(m.lastFileAt)), 7);
  const first = d.subjects.reduce((min, s) => (s.createdAt < min ? s.createdAt : min), today());
  return addDays(first, 7);
}
