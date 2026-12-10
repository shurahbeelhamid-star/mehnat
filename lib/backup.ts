// Backup to a file the user keeps, and a strict check when a file is restored:
// only clean, expected data is accepted, so a wrong or damaged file cannot break the app.
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { isValidKey, isValidTime, today } from './dates';
import { BOX_DAYS, emptyQuiz } from './quiz';
import { START_EASE } from './srs';
import { SUBJECT_COLORS } from './theme';
import type { ActiveTimer, Card, ClassSlot, Data, Deck, Exam, Lang, MathMistake, OwnQuestion, QuizData, QuizMem, Session, Settings, Subject, Topic } from './types';
import { LANGS } from './types';

const MAX_BYTES = 10 * 1024 * 1024;
export const LIMITS = { subjects: 60, classes: 300, sessions: 20000, decks: 300, cards: 20000, exams: 300, topics: 200, own: 5000, mathMistakes: 50 };

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown, min: number, max: number, dflt: number) =>
  typeof v === 'number' && isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : dflt;
const color = (v: unknown) => (typeof v === 'string' && /^#[0-9A-Fa-f]{6}$/.test(v) ? v : SUBJECT_COLORS[0]);
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);

function uniqueById<T extends { id: string }>(list: T[]): T[] {
  const seen = new Set<string>();
  return list.filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true)));
}

export function cleanData(raw: any, fallback: Settings, fromFile = false): Data | null {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.subjects)) return null;

  const subjects: Subject[] = uniqueById(
    arr(raw.subjects)
      .slice(0, LIMITS.subjects)
      .map((s) => ({ id: str(s?.id, 40), name: str(s?.name, 60).trim(), color: color(s?.color), createdAt: isValidKey(s?.createdAt) ? s.createdAt : today() }))
      .filter((s) => s.id && s.name),
  );
  const sid = new Set(subjects.map((s) => s.id));
  const subj = (v: unknown) => (typeof v === 'string' && sid.has(v) ? v : undefined);

  const classes: ClassSlot[] = uniqueById(
    arr(raw.classes)
      .slice(0, LIMITS.classes)
      .map((c) => {
        const days = [...new Set(arr(c?.days).filter((d) => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6))].sort() as number[];
        const start = isValidTime(c?.start) ? c.start : '';
        const end = isValidTime(c?.end) ? c.end : '';
        const remind = c?.remind === null || c?.remind === undefined ? null : num(c.remind, 0, 120, 10);
        const kind: ClassSlot['kind'] = c?.kind === 'quiz' ? 'quiz' : undefined;
        return { id: str(c?.id, 40), subjectId: subj(c?.subjectId) || '', title: str(c?.title, 60).trim(), days, start, end, place: str(c?.place, 60).trim(), remind, kind };
      })
      .filter((c) => c.id && c.subjectId && c.days.length && c.start && c.end && c.end > c.start),
  );

  const sessions: Session[] = uniqueById(
    arr(raw.sessions)
      .slice(-LIMITS.sessions)
      .map((s) => ({ id: str(s?.id, 40), subjectId: subj(s?.subjectId), day: isValidKey(s?.day) ? s.day : '', minutes: num(s?.minutes, 0, 1440, 0) }))
      .filter((s) => s.id && s.day && s.minutes > 0),
  );

  const decks: Deck[] = uniqueById(
    arr(raw.decks)
      .slice(0, LIMITS.decks)
      .map((d) => ({ id: str(d?.id, 40), name: str(d?.name, 60).trim(), subjectId: subj(d?.subjectId), createdAt: isValidKey(d?.createdAt) ? d.createdAt : today() }))
      .filter((d) => d.id && d.name),
  );
  const did = new Set(decks.map((d) => d.id));

  const cards: Card[] = uniqueById(
    arr(raw.cards)
      .slice(0, LIMITS.cards)
      .map((c) => ({
        id: str(c?.id, 40),
        deckId: str(c?.deckId, 40),
        front: str(c?.front, 500).trim(),
        back: str(c?.back, 1000).trim(),
        due: isValidKey(c?.due) ? c.due : today(),
        interval: num(c?.interval, 0, 365, 0),
        ease: typeof c?.ease === 'number' && isFinite(c.ease) ? Math.min(3.2, Math.max(1.3, c.ease)) : START_EASE,
        reps: num(c?.reps, 0, 10000, 0),
        lapses: num(c?.lapses, 0, 10000, 0),
        createdAt: isValidKey(c?.createdAt) ? c.createdAt : today(),
      }))
      .filter((c) => c.id && did.has(c.deckId) && c.front && c.back),
  );

  const exams: Exam[] = uniqueById(
    arr(raw.exams)
      .slice(0, LIMITS.exams)
      .map((e) => ({
        id: str(e?.id, 40),
        name: str(e?.name, 80).trim(),
        subjectId: subj(e?.subjectId),
        date: isValidKey(e?.date) ? e.date : '',
        time: isValidTime(e?.time) ? e.time : undefined,
        place: str(e?.place, 60).trim(),
        topics: uniqueById(
          arr(e?.topics)
            .slice(0, LIMITS.topics)
            .map((x): Topic => ({ id: str(x?.id, 40), text: str(x?.text, 120).trim(), done: x?.done === true }))
            .filter((x) => x.id && x.text),
        ),
        remind: e?.remind !== false,
        quizGoal: e?.quizGoal ? num(e.quizGoal, 0, 200, 0) || undefined : undefined,
      }))
      .filter((e) => e.id && e.name && e.date),
  );

  const reviews: Record<string, number> = {};
  if (raw.reviews && typeof raw.reviews === 'object') {
    const keys = Object.keys(raw.reviews).filter(isValidKey).sort().slice(-400);
    for (const k of keys) {
      const n = num(raw.reviews[k], 0, 100000, 0);
      if (n > 0) reviews[k] = n;
    }
  }

  let timer: ActiveTimer | null = null;
  const tm = raw.timer;
  if (!fromFile && tm && typeof tm === 'object' && (tm.kind === 'focus' || tm.kind === 'break') && typeof tm.endAt === 'number' && isFinite(tm.endAt)) {
    timer = {
      kind: tm.kind,
      subjectId: subj(tm.subjectId),
      minutes: num(tm.minutes, 1, 240, 25),
      endAt: tm.endAt,
      pausedLeft: typeof tm.pausedLeft === 'number' && isFinite(tm.pausedLeft) ? Math.max(0, Math.min(240 * 60, tm.pausedLeft)) : undefined,
    };
  }

  const s = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  const settings: Settings = {
    lang: LANGS.includes(s.lang) ? (s.lang as Lang) : fallback.lang,
    theme: ['system', 'light', 'dark'].includes(s.theme) ? s.theme : fallback.theme,
    weekStart: [0, 1, 6].includes(s.weekStart) ? s.weekStart : fallback.weekStart,
    dailyGoal: num(s.dailyGoal, 10, 720, fallback.dailyGoal),
    focusMin: num(s.focusMin, 5, 180, fallback.focusMin),
    breakMin: num(s.breakMin, 1, 60, fallback.breakMin),
    reviewReminder: typeof s.reviewReminder === 'boolean' ? s.reviewReminder : fallback.reviewReminder,
    reviewTime: isValidTime(s.reviewTime) ? s.reviewTime : fallback.reviewTime,
    studyReminder: typeof s.studyReminder === 'boolean' ? s.studyReminder : fallback.studyReminder,
    studyTime: isValidTime(s.studyTime) ? s.studyTime : fallback.studyTime,
    examReminders: typeof s.examReminders === 'boolean' ? s.examReminders : fallback.examReminders,
    haptics: typeof s.haptics === 'boolean' ? s.haptics : fallback.haptics,
    onboarded: fromFile || s.onboarded === true,
    quizGoal: num(s.quizGoal, 5, 200, fallback.quizGoal),
    quizCap: num(s.quizCap, 20, 500, fallback.quizCap),
  };
  if (settings.quizCap < settings.quizGoal) settings.quizCap = settings.quizGoal;

  const quiz = cleanQuiz(raw.quiz, sid, new Set(cards.map((c) => c.id)));
  return { subjects, classes, sessions, decks, cards, exams, reviews, timer, settings, quiz };
}

function pair(v: unknown): [number, number] | null {
  if (!Array.isArray(v) || v.length !== 2) return null;
  const a = num(v[0], 0, 1e7, 0);
  const c = Math.min(a, num(v[1], 0, 1e7, 0));
  return a > 0 ? [a, c] : null;
}

/** Only clean quiz data is kept; questions and memory of deleted cards are dropped. */
export function cleanQuiz(raw: any, subjectIds: Set<string>, cardIds: Set<string>): QuizData {
  const q = emptyQuiz();
  if (!raw || typeof raw !== 'object') return q;
  const subj = (v: unknown) => (typeof v === 'string' && subjectIds.has(v) ? v : undefined);

  q.own = uniqueById(
    arr(raw.own)
      .slice(0, LIMITS.own)
      .map((o): OwnQuestion | null => {
        const type = o?.type === 'mcq' || o?.type === 'tf' || o?.type === 'typed' ? o.type : null;
        const text = str(o?.text, 500).trim();
        if (!type || !text) return null;
        const options = type === 'mcq' ? arr(o?.options).slice(0, 4).map((x) => str(x, 200).trim()) : [];
        if (type === 'mcq' && (options.length !== 4 || options.some((x) => !x))) return null;
        const answer = type === 'typed' ? str(o?.answer, 200).trim() : '';
        if (type === 'typed' && !answer) return null;
        const correct = type === 'mcq' ? num(o?.correct, 0, 3, 0) : type === 'tf' ? (o?.correct === 1 ? 1 : 0) : 0;
        return {
          id: str(o?.id, 40),
          subjectId: subj(o?.subjectId),
          topic: str(o?.topic, 60).trim(),
          type,
          text,
          options,
          correct,
          answer,
          createdAt: isValidKey(o?.createdAt) ? o.createdAt : today(),
        };
      })
      .filter((o): o is OwnQuestion => !!o && !!o.id),
  );
  const ownIds = new Set(q.own.map((o) => o.id));

  if (raw.mem && typeof raw.mem === 'object') {
    for (const [k, m] of Object.entries(raw.mem as Record<string, any>)) {
      const ok = (k.startsWith('c:') && cardIds.has(k.slice(2))) || (k.startsWith('q:') && ownIds.has(k.slice(2)));
      if (!ok || !m || typeof m !== 'object') continue;
      const mem: QuizMem = {
        box: num(m.box, 0, BOX_DAYS.length - 1, 0),
        due: isValidKey(m.due) ? m.due : today(),
        right: num(m.right, 0, 1e6, 0),
        wrong: num(m.wrong, 0, 1e6, 0),
      };
      q.mem[k] = mem;
    }
  }

  if (raw.days && typeof raw.days === 'object') {
    for (const k of Object.keys(raw.days).filter(isValidKey).sort().slice(-400)) {
      const d = raw.days[k];
      if (!d || typeof d !== 'object') continue;
      const answered = num(d.answered, 0, 1e5, 0);
      q.days[k] = {
        answered,
        correct: Math.min(answered, num(d.correct, 0, 1e5, 0)),
        points: num(d.points, 0, 1e7, 0),
        quizzes: num(d.quizzes, 0, 1e4, 0),
      };
    }
  }

  if (raw.subj && typeof raw.subj === 'object') {
    for (const k of Object.keys(raw.subj).filter(isValidKey).sort().slice(-400)) {
      const row = raw.subj[k];
      if (!row || typeof row !== 'object') continue;
      const out: Record<string, [number, number]> = {};
      for (const [sk, v] of Object.entries(row)) {
        const key = sk === '' || sk === 'math' ? sk : subj(sk) || '';
        const p = pair(v);
        if (!p) continue;
        const cur = out[key] || [0, 0];
        out[key] = [cur[0] + p[0], cur[1] + p[1]];
      }
      if (Object.keys(out).length) q.subj[k] = out;
    }
  }

  if (raw.topics && typeof raw.topics === 'object') {
    for (const [k, v] of Object.entries(raw.topics).slice(0, 3000)) {
      if (typeof k !== 'string' || k.length > 140 || !k.includes('|')) continue;
      const p = pair(v);
      if (p) q.topics[k] = p;
    }
  }

  q.points = num(raw.points, 0, 1e9, 0);
  if (raw.badges && typeof raw.badges === 'object') {
    for (const b of ['streak7', 'correct100', 'perfect']) if (isValidKey(raw.badges[b])) q.badges[b] = raw.badges[b];
  }
  q.mathLevel = num(raw.mathLevel, 1, 10, 5);
  q.mathMistakes = uniqueById(
    arr(raw.mathMistakes)
      .slice(-LIMITS.mathMistakes)
      .map((m): MathMistake => ({ id: str(m?.id, 40), text: str(m?.text, 80), answer: str(m?.answer, 30), topic: str(m?.topic, 10), level: num(m?.level, 1, 10, 5) }))
      .filter((m) => m.id && m.text && m.answer),
  );
  return q;
}

function backupText(data: Data): string {
  const { timer: _timer, ...rest } = data;
  return JSON.stringify({ app: 'mehnat', version: 1, exportedAt: new Date().toISOString(), data: rest });
}

export async function exportBackup(data: Data): Promise<boolean> {
  try {
    const file = new File(Paths.cache, `mehnat-backup-${today()}.json`);
    if (file.exists) file.delete();
    file.create();
    file.write(backupText(data));
    if (!(await Sharing.isAvailableAsync())) return false;
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Mehnat backup' });
    return true;
  } catch {
    return false;
  }
}

/** null = the user cancelled; 'bad' = not a valid Mehnat backup. */
export async function pickBackup(fallback: Settings): Promise<Data | null | 'bad'> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.length) return null;
  try {
    const asset = res.assets[0];
    if (asset.size && asset.size > MAX_BYTES) return 'bad';
    const text = await new File(asset.uri).text();
    if (text.length > MAX_BYTES) return 'bad';
    const parsed = JSON.parse(text);
    if (parsed?.app !== 'mehnat' || !parsed.data) return 'bad';
    return cleanData(parsed.data, fallback, true) || 'bad';
  } catch {
    return 'bad';
  }
}

// ---------- Weekly automatic backup file ----------
// The user picks a folder on the phone once (Android's own folder picker). Kadam then
// writes a backup file there every week by itself and keeps the newest few files.
// Nothing goes over the internet: the app has no internet permission at all.

/** Backup bookkeeping. Kept apart from the habit data, because a picked folder only works on this phone. */
export type BackupMeta = {
  /** Last time the user saved a backup file with the Save button (ISO time). */
  lastFileAt?: string;
  /** Last weekly automatic file (ISO time). */
  lastAutoAt?: string;
  folderUri?: string;
  folderLabel?: string;
  /** Automatic files Kadam wrote, newest last, so old ones can be removed. */
  autoFiles: { day: string; uri: string }[];
  /** The last automatic write failed (folder deleted, or permission gone after a phone change). */
  autoError?: boolean;
  /** Weekly reminder to keep a copy outside the phone. */
  remind: boolean;
};

export const KEEP_AUTO_FILES = 4;
export const WEEK_MS = 7 * 86400000;

export function emptyMeta(): BackupMeta {
  return { autoFiles: [], remind: true };
}

export function cleanMeta(raw: any): BackupMeta {
  const m = emptyMeta();
  if (!raw || typeof raw !== 'object') return m;
  const iso = (v: unknown) => (typeof v === 'string' && !isNaN(Date.parse(v)) ? v : undefined);
  m.lastFileAt = iso(raw.lastFileAt);
  m.lastAutoAt = iso(raw.lastAutoAt);
  if (typeof raw.folderUri === 'string' && /^content:\/\//.test(raw.folderUri) && raw.folderUri.length < 2000) {
    m.folderUri = raw.folderUri;
    m.folderLabel = str(raw.folderLabel, 200) || undefined;
  }
  m.autoFiles = (Array.isArray(raw.autoFiles) ? raw.autoFiles : [])
    .filter((f: any) => f && isValidKey(f.day) && typeof f.uri === 'string' && f.uri.length < 2000)
    .slice(-20)
    .map((f: any) => ({ day: f.day, uri: f.uri }));
  m.autoError = raw.autoError === true || undefined;
  m.remind = raw.remind !== false;
  return m;
}

/** A short readable name for a picked folder, e.g. "Documents/Kadam". */
export function folderLabelOf(uri: string): string {
  try {
    const decoded = decodeURIComponent(uri);
    const tree = decoded.split('/tree/')[1] || decoded;
    const path = tree.split('/document/')[0];
    const afterColon = path.includes(':') ? path.slice(path.indexOf(':') + 1) : path;
    return afterColon.replace(/\/+$/, '') || path || 'Folder';
  } catch {
    return 'Folder';
  }
}

export function autoSupported(): boolean {
  return Platform.OS === 'android';
}

/** Opens Android's folder picker. null = cancelled or not possible. */
export async function pickFolder(): Promise<{ uri: string; label: string } | null> {
  if (!autoSupported()) return null;
  try {
    const dir = await Directory.pickDirectoryAsync();
    if (!dir?.uri) return null;
    return { uri: dir.uri, label: folderLabelOf(dir.uri) };
  } catch {
    return null;
  }
}

/** Writes this week's automatic backup file and removes old ones. Returns the new list of files, or null on failure. */
export function writeAutoFile(folderUri: string, data: Data, prev: BackupMeta['autoFiles']): BackupMeta['autoFiles'] | null {
  try {
    const day = today();
    const dir = new Directory(folderUri);
    let files = [...prev];
    // One file per day at most: replace today's file if it exists.
    for (const f of files.filter((x) => x.day === day)) {
      try {
        new File(f.uri).delete();
      } catch {
        // already gone
      }
    }
    files = files.filter((x) => x.day !== day);
    const file = dir.createFile(`mehnat-auto-${day}.json`, 'application/json');
    file.write(backupText(data));
    files.push({ day, uri: file.uri });
    while (files.length > KEEP_AUTO_FILES) {
      const old = files.shift()!;
      try {
        new File(old.uri).delete();
      } catch {
        // the user may have moved or deleted it already
      }
    }
    return files;
  } catch {
    return null;
  }
}
