// Local reminders only. Nothing is sent to any server.
// Each reminder is a one-time alarm for a real date, planned for the next days.
// The plan is rebuilt every time the app opens or data changes, so it always
// matches the timetable, the cards that are due and the exams.
import { File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { AppState, Linking, Platform } from 'react-native';
import { addDays, dayOfWeek, parseKey, today } from './dates';
import { fmtTime } from './format';
import type { Strings } from './i18n';
import { minutesOn } from './stats';
import type { Data } from './types';

const HORIZON_DAYS = 14;
const MAX_ALARMS = 240; // Android allows about 500 alarms per app; stay well under.
const CH_REMIND = 'reminders';
const CH_TIMER = 'timer';
export const TIMER_ID = 'mehnat-timer';

let handlerSet = false;

export function setupNotificationHandler() {
  if (handlerSet) return;
  handlerSet = true;
  Notifications.setNotificationHandler({
    handleNotification: async (n) => {
      // While the app is open the timer screen shows the end itself, so the alert stays quiet.
      const quiet = n.request.identifier === TIMER_ID && AppState.currentState === 'active';
      return { shouldShowBanner: !quiet, shouldShowList: !quiet, shouldPlaySound: !quiet, shouldSetBadge: false };
    },
  });
}

async function ensureChannels(t: Strings) {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CH_REMIND, {
    name: t.channelReminders,
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 150, 250],
    enableVibrate: true,
  });
  await Notifications.setNotificationChannelAsync(CH_TIMER, {
    name: t.channelTimer,
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 400, 200, 400],
    enableVibrate: true,
  });
}

export async function hasPermission(): Promise<boolean> {
  try {
    const p = await Notifications.getPermissionsAsync();
    return p.granted;
  } catch {
    return false;
  }
}

/** Asks only when needed. Returns true when notifications are allowed. */
export async function askPermission(t: Strings): Promise<boolean> {
  try {
    await ensureChannels(t);
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    const res = await Notifications.requestPermissionsAsync();
    return res.granted;
  } catch {
    return false;
  }
}

/** Android 12+: whether reminders can ring at the exact minute. */
export async function exactAllowed(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    const p = await Notifications.getExactAlarmPermissionsAsync();
    return p.granted;
  } catch {
    return true;
  }
}

export async function askExact(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    const p = await Notifications.requestExactAlarmPermissionsAsync();
    return p.granted;
  } catch {
    return false;
  }
}

export function openAppSettings() {
  Linking.openSettings().catch(() => {});
}

function atTime(day: string, hhmm: string, minusMinutes = 0): Date {
  const d = parseKey(day);
  const [h, m] = hhmm.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  if (minusMinutes) d.setTime(d.getTime() - minusMinutes * 60000);
  return d;
}

export type Plan = { id: string; date: Date; title: string; body: string; data: Record<string, unknown> };

/**
 * backupDue: the day the "keep a copy of your backup" reminder is due (or null).
 * When that day has passed without a backup, it comes again every 7 days, never daily.
 */
export function buildPlan(data: Data, t: Strings, rtl: boolean, subjectName: (id?: string) => string, backupDue: string | null = null, now = new Date()): Plan[] {
  const out: Plan[] = [];
  const start = today();
  const s = data.settings;
  const soon = now.getTime() + 30000;
  const push = (p: Plan) => {
    if (p.date.getTime() > soon) out.push(p);
  };

  if (backupDue) {
    let bd = backupDue;
    while (atTime(bd, '20:00').getTime() <= soon) bd = addDays(bd, 7);
    if (bd <= addDays(start, HORIZON_DAYS)) push({ id: `b-${bd}`, date: atTime(bd, '20:00'), title: t.notifBackupTitle, body: t.notifBackupBody, data: { url: '/backup' } });
  }

  for (let i = 0; i < HORIZON_DAYS; i++) {
    const day = addDays(start, i);
    const wd = dayOfWeek(day);

    // Classes in the timetable
    for (const c of data.classes) {
      if (c.remind === null || !c.days.includes(wd)) continue;
      const quiz = c.kind === 'quiz';
      push({
        id: `c-${c.id}-${day}`,
        date: atTime(day, c.start, c.remind),
        title: c.title || (quiz ? t.quizTime : subjectName(c.subjectId)),
        body: quiz ? t.notifQuizBody(fmtTime(c.start, t, rtl)) : t.notifClassBody(fmtTime(c.start, t, rtl), c.place),
        data: { url: quiz ? '/quiz' : '/timetable' },
      });
    }

    // Flashcards that are ready
    if (s.reviewReminder && data.cards.length) {
      let n = 0;
      for (const c of data.cards) if (c.due <= day) n++;
      if (n > 0) push({ id: `r-${day}`, date: atTime(day, s.reviewTime), title: t.notifReviewTitle, body: t.notifReviewBody(n), data: { url: '/review' } });
    }

    // A friendly study reminder, skipped once today's goal is reached
    if (s.studyReminder && !(i === 0 && minutesOn(data.sessions, day) >= s.dailyGoal)) {
      const line = t.cheers[(parseKey(day).getDate() + i) % t.cheers.length];
      push({ id: `s-${day}`, date: atTime(day, s.studyTime), title: t.notifStudyTitle, body: line, data: { url: '/focus' } });
    }
  }

  // Exams: one week before, the evening before, and on the day
  if (s.examReminders) {
    for (const e of data.exams) {
      if (!e.remind || e.date < start) continue;
      const title = e.name;
      push({ id: `e-${e.id}-7`, date: atTime(addDays(e.date, -7), '18:00'), title, body: t.notifExamWeek, data: { url: `/exam/${e.id}` } });
      push({ id: `e-${e.id}-1`, date: atTime(addDays(e.date, -1), '18:00'), title, body: t.notifExamTomorrow, data: { url: `/exam/${e.id}` } });
      let morning = atTime(e.date, '07:00');
      if (e.time) {
        const before = atTime(e.date, e.time, 120);
        if (before.getTime() > atTime(e.date, '05:00').getTime()) morning = before;
      }
      push({ id: `e-${e.id}-0`, date: morning, title, body: t.notifExamToday, data: { url: `/exam/${e.id}` } });
    }
  }

  out.sort((a, b) => a.date.getTime() - b.date.getTime());
  return out.slice(0, MAX_ALARMS);
}

let running: Promise<void> | null = null;
let again = false;
let pending: (() => Plan[]) | null = null;

/** Rebuilds all reminders. Safe to call often: calls are merged and run one at a time. */
export function syncReminders(makePlan: () => Plan[], t: Strings): Promise<void> {
  if (running) {
    again = true;
    pending = makePlan;
    return running;
  }
  running = (async () => {
    try {
      await doSync(makePlan, t);
      while (again && pending) {
        again = false;
        const p = pending;
        pending = null;
        await doSync(p, t);
      }
    } finally {
      running = null;
      again = false;
      pending = null;
    }
  })();
  return running;
}

let freshChecked = false;

/**
 * After Android restores Mehnat on a new phone (Google account backup), the list of planned
 * reminders comes back but the phone's alarms do not. The cache folder is never backed up,
 * so a missing marker there means: forget the old list and plan every reminder again.
 */
async function clearIfRestored() {
  if (freshChecked || Platform.OS === 'web') return;
  freshChecked = true;
  try {
    const marker = new File(Paths.cache, 'mehnat-alarms-ok');
    if (marker.exists) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    marker.create();
  } catch {
    // best effort
  }
}

async function doSync(makePlan: () => Plan[], t: Strings) {
  try {
    if (!(await hasPermission())) return;
    await clearIfRestored();
    await ensureChannels(t);
    const plan = makePlan();
    const wanted = new Map(plan.map((p) => [p.id, p]));
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    const have = new Map<string, Notifications.NotificationRequest>();
    for (const n of existing) {
      if (n.identifier === TIMER_ID) continue;
      have.set(n.identifier, n);
    }
    // Remove what is no longer wanted, or whose text or time changed.
    for (const [id, n] of have) {
      const w = wanted.get(id);
      const trig = n.trigger as { value?: number; date?: number } | null;
      const when = trig && typeof trig.value === 'number' ? trig.value : trig && typeof trig.date === 'number' ? trig.date : null;
      const moved = w && when !== null && Math.abs(when - w.date.getTime()) > 60000;
      if (!w || moved || n.content.title !== w.title || n.content.body !== w.body) {
        await Notifications.cancelScheduledNotificationAsync(id);
        have.delete(id);
      }
    }
    for (const p of plan) {
      if (have.has(p.id)) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: p.id,
        content: { title: p.title, body: p.body, data: p.data, sound: 'default' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.date, channelId: CH_REMIND },
      });
    }
  } catch {
    // Reminders are best effort; the app keeps working without them.
  }
}

export async function cancelAllReminders() {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // ignore
  }
}

/** The alert for when a running timer ends. Set when the timer starts, so it rings even if the app is closed. */
export async function scheduleTimerEnd(endAt: number, t: Strings, title: string, body: string) {
  try {
    await Notifications.cancelScheduledNotificationAsync(TIMER_ID).catch(() => {});
    if (endAt - Date.now() < 1000) return;
    if (!(await hasPermission())) return;
    await ensureChannels(t);
    await Notifications.scheduleNotificationAsync({
      identifier: TIMER_ID,
      content: { title, body, sound: 'default', data: { url: '/timer' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: endAt, channelId: CH_TIMER },
    });
  } catch {
    // ignore
  }
}

export async function cancelTimerEnd() {
  try {
    await Notifications.cancelScheduledNotificationAsync(TIMER_ID);
  } catch {
    // ignore
  }
}
