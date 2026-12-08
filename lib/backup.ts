// Backup to a file the user keeps, and a strict check when a file is restored:
// only clean, expected data is accepted, so a wrong or damaged file cannot break the app.
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { isValidKey, isValidTime, today } from './dates';
import { START_EASE } from './srs';
import { SUBJECT_COLORS } from './theme';
import type { ActiveTimer, Card, ClassSlot, Data, Deck, Exam, Lang, Session, Settings, Subject, Topic } from './types';
import { LANGS } from './types';

const MAX_BYTES = 10 * 1024 * 1024;
export const LIMITS = { subjects: 60, classes: 300, sessions: 20000, decks: 300, cards: 20000, exams: 300, topics: 200 };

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
        return { id: str(c?.id, 40), subjectId: subj(c?.subjectId) || '', title: str(c?.title, 60).trim(), days, start, end, place: str(c?.place, 60).trim(), remind };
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
  };

  return { subjects, classes, sessions, decks, cards, exams, reviews, timer, settings };
}

export async function exportBackup(data: Data): Promise<boolean> {
  try {
    const file = new File(Paths.cache, `mehnat-backup-${today()}.json`);
    if (file.exists) file.delete();
    file.create();
    const { timer: _timer, ...rest } = data;
    file.write(JSON.stringify({ app: 'mehnat', version: 1, exportedAt: new Date().toISOString(), data: rest }));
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
