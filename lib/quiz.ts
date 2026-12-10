// Quiz: questions from the student's own flashcards, their own written questions,
// and maths practice made by the app. Everything works offline, on the phone.
import { addDays } from './dates';
import type { Card, Data, Exam, MathMistake, OwnQuestion, QuizData, QuizMem } from './types';

// ---------- memory (smart repetition) ----------

/** Days until a question comes back, by box. A wrong answer goes to box 0 (back today). */
export const BOX_DAYS = [0, 1, 3, 7, 14, 30];

export function emptyQuiz(): QuizData {
  return { own: [], mem: {}, days: {}, subj: {}, topics: {}, points: 0, badges: {}, mathLevel: 5, mathMistakes: [] };
}

export function nextMem(m: QuizMem | undefined, correct: boolean, day: string): QuizMem {
  const cur = m || { box: 0, due: day, right: 0, wrong: 0 };
  if (!correct) return { box: 0, due: day, right: cur.right, wrong: cur.wrong + 1 };
  const box = Math.min(BOX_DAYS.length - 1, cur.box + 1);
  return { box, due: addDays(day, BOX_DAYS[box]), right: cur.right + 1, wrong: cur.wrong };
}

// ---------- points, levels, badges ----------

export const POINTS_RIGHT = 10;
export const POINTS_FAST = 5;
/** Points needed for each level. Level names are in the language files (levelNames). */
export const LEVELS = [0, 100, 300, 800, 2000, 5000];

export function levelOf(points: number): { index: number; from: number; next: number | null } {
  let index = 0;
  for (let i = 0; i < LEVELS.length; i++) if (points >= LEVELS[i]) index = i;
  return { index, from: LEVELS[index], next: index + 1 < LEVELS.length ? LEVELS[index + 1] : null };
}

export const BADGES = ['streak7', 'correct100', 'perfect'] as const;
export type BadgeId = (typeof BADGES)[number];

/** Days in a row (ending today, or yesterday if today has no quiz yet) with at least one finished quiz. */
export function quizStreak(q: QuizData, day: string): number {
  let k = q.days[day]?.quizzes ? day : addDays(day, -1);
  let n = 0;
  while (q.days[k]?.quizzes) {
    n++;
    k = addDays(k, -1);
  }
  return n;
}

export function totalCorrect(q: QuizData): number {
  let n = 0;
  for (const d of Object.values(q.days)) n += d.correct;
  return n;
}

// ---------- questions ----------

export type Q = {
  id: string;
  kind: 'mcq' | 'tf' | 'typed' | 'match';
  prompt: string;
  /** tf: the answer shown with the question */
  shown?: string;
  options?: string[];
  correctIndex?: number;
  tfTrue?: boolean;
  answer?: string;
  /** typed answer is a number (maths) */
  numeric?: boolean;
  /** maths questions are shown left-to-right in a number font */
  math?: boolean;
  pairs?: { left: string; right: string; key: string }[];
  /** memory keys this question changes */
  keys: string[];
  subjectKey: string;
  topic: string;
  /** maths question to keep if answered wrong */
  mathItem?: Omit<MathMistake, 'id'>;
  mistakeId?: string;
};

export type Source = { kind: 'all' } | { kind: 'subject'; id: string } | { kind: 'deck'; id: string } | { kind: 'math' } | { kind: 'exam'; id: string };
export type Mode = 'quick' | 'challenge' | 'mistakes' | 'exam' | 'deck';

type Item = { key: string; q: string; a: string; subjectKey: string; topic: string; group: string; own?: OwnQuestion };

const SHORT = 40;
let uid = 0;
const qid = () => `q${Date.now().toString(36)}${(uid++).toString(36)}`;

export function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Text compared without case, extra spaces, end punctuation or Arabic-script vowel marks. */
export function norm(s: string): string {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ً-ٰٟۖ-ۭ]/g, '')
    .replace(/[.,!?;:،۔؟"'«»()\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function lev(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

function numValue(s: string): number | null {
  const t = s.replace(/\s+/g, '').replace(/[−–]/g, '-').replace(',', '.');
  const f = /^(-?\d+)\/(\d+)$/.exec(t);
  if (f) return Number(f[2]) ? Number(f[1]) / Number(f[2]) : null;
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

/** A typed answer is right when it matches, allowing one small typo in longer answers. */
export function typedRight(q: Q, given: string): boolean {
  const want = q.answer || '';
  if (q.numeric) {
    const a = numValue(given);
    const b = numValue(want);
    return a !== null && b !== null && Math.abs(a - b) < 1e-9;
  }
  const g = norm(given);
  const w = norm(want);
  if (!g) return false;
  return g === w || (w.length >= 6 && lev(g, w) <= 1);
}

function subjectOfDeck(data: Data, deckId: string): string | undefined {
  return data.decks.find((d) => d.id === deckId)?.subjectId;
}

/** Everything that can become a question for this source (maths is made separately). */
export function itemsFor(data: Data, src: Source): Item[] {
  const exam = src.kind === 'exam' ? data.exams.find((e) => e.id === src.id) : undefined;
  const wantSubject = src.kind === 'subject' ? src.id : exam?.subjectId;
  const out: Item[] = [];
  for (const c of data.cards) {
    const sub = subjectOfDeck(data, c.deckId);
    if (src.kind === 'deck' && c.deckId !== src.id) continue;
    if ((src.kind === 'subject' || src.kind === 'exam') && sub !== wantSubject) continue;
    if (src.kind === 'math') continue;
    out.push({ key: `c:${c.id}`, q: c.front, a: c.back, subjectKey: sub || '', topic: `d:${c.deckId}`, group: c.deckId });
  }
  if (src.kind === 'all' || src.kind === 'subject' || src.kind === 'exam') {
    for (const o of data.quiz.own) {
      if ((src.kind === 'subject' || src.kind === 'exam') && o.subjectId !== wantSubject) continue;
      out.push({ key: `q:${o.id}`, q: o.text, a: o.type === 'typed' ? o.answer : '', subjectKey: o.subjectId || '', topic: o.topic ? `t:${o.topic}` : '', group: `own:${o.subjectId || ''}`, own: o });
    }
  }
  return out;
}

/** Due and new questions first, then the least known; random inside each group. */
function ordered(items: Item[], mem: Record<string, QuizMem>, day: string): Item[] {
  const rank = (it: Item) => {
    const m = mem[it.key];
    if (!m) return 1;
    if (m.due <= day) return m.box === 0 ? 0 : 1;
    return 2 + m.box;
  };
  return shuffle(items).sort((a, b) => rank(a) - rank(b));
}

function ownQuestion(o: OwnQuestion, it: Item): Q {
  const base = { id: qid(), keys: [it.key], subjectKey: it.subjectKey, topic: it.topic, prompt: o.text };
  if (o.type === 'mcq') {
    const order = shuffle(o.options.map((_, i) => i));
    return { ...base, kind: 'mcq', options: order.map((i) => o.options[i]), correctIndex: order.indexOf(o.correct) };
  }
  if (o.type === 'tf') return { ...base, kind: 'tf', tfTrue: o.correct === 1 };
  return { ...base, kind: 'typed', answer: o.answer };
}

function cardQuestion(it: Item, all: Item[], allowTyped: boolean): Q {
  const want = norm(it.a);
  const others = (pool: Item[]) => [...new Set(pool.filter((x) => !x.own && norm(x.a) !== want).map((x) => x.a))];
  let wrong = others(all.filter((x) => x.group === it.group));
  if (wrong.length < 3) wrong = [...new Set([...wrong, ...others(all.filter((x) => x.subjectKey === it.subjectKey))])];
  if (wrong.length < 3) wrong = [...new Set([...wrong, ...others(all)])];
  const base = { id: qid(), keys: [it.key], subjectKey: it.subjectKey, topic: it.topic, prompt: it.q };
  const kinds: Q['kind'][] = [];
  if (wrong.length >= 3) kinds.push('mcq', 'mcq', 'mcq');
  if (wrong.length >= 1) kinds.push('tf');
  if (allowTyped && it.a.length <= SHORT) kinds.push('typed');
  const kind = kinds.length ? kinds[Math.floor(Math.random() * kinds.length)] : 'typed';
  if (kind === 'mcq') {
    const opts = shuffle([it.a, ...shuffle(wrong).slice(0, 3)]);
    return { ...base, kind, options: opts, correctIndex: opts.indexOf(it.a) };
  }
  if (kind === 'tf') {
    const truth = Math.random() < 0.5 || !wrong.length;
    return { ...base, kind, shown: truth ? it.a : shuffle(wrong)[0], tfTrue: truth };
  }
  return { ...base, kind: 'typed', answer: it.a };
}

/** Four pairs to match, from short flashcards with different fronts and backs. */
function matchQuestion(items: Item[]): Q | null {
  const seenF = new Set<string>();
  const seenB = new Set<string>();
  const pick: Item[] = [];
  for (const it of items) {
    if (it.own || it.q.length > SHORT || it.a.length > SHORT) continue;
    const f = norm(it.q);
    const b = norm(it.a);
    if (seenF.has(f) || seenB.has(b)) continue;
    seenF.add(f);
    seenB.add(b);
    pick.push(it);
    if (pick.length === 4) break;
  }
  if (pick.length < 4) return null;
  return {
    id: qid(),
    kind: 'match',
    prompt: '',
    pairs: pick.map((x) => ({ left: x.q, right: x.a, key: x.key })),
    keys: pick.map((x) => x.key),
    subjectKey: pick[0].subjectKey,
    topic: pick[0].topic,
  };
}

/** Builds the questions for one quiz. For the 60-second challenge, n is the most it can show. */
export function buildQuiz(data: Data, mode: Mode, src: Source, n: number, day: string): Q[] {
  if (src.kind === 'math') {
    return Array.from({ length: n }, () => mathQ(data.quiz.mathLevel));
  }
  const mem = data.quiz.mem;
  let items = itemsFor(data, src);
  if (mode === 'mistakes') {
    items = items.filter((it) => {
      const m = mem[it.key];
      return !!m && m.wrong > 0 && m.box <= 1;
    });
    const out = ordered(items, mem, day)
      .slice(0, n)
      .map((it) => (it.own ? ownQuestion(it.own, it) : cardQuestion(it, itemsFor(data, { kind: 'all' }), true)));
    for (const mm of data.quiz.mathMistakes.slice(-Math.max(0, n - out.length))) out.push(mathFromMistake(mm));
    return shuffle(out).slice(0, n);
  }
  if (!items.length) return [];
  const list = ordered(items, mem, day);
  const out: Q[] = [];
  // One "match the pairs" question in longer quizzes, when there are enough short cards.
  const wantMatch = mode !== 'challenge' && n >= 8 && list.filter((x) => !x.own).length >= 6;
  const match = wantMatch ? matchQuestion(shuffle(list.slice(0, 12))) : null;
  // The cards in the match can still be asked one by one, so small decks still get a full quiz.
  const rest = list;
  for (let i = 0; out.length < n - (match ? 1 : 0) && rest.length; i++) {
    const it = rest[i % rest.length];
    if (i >= rest.length && mode !== 'challenge') break; // only the challenge repeats questions
    out.push(it.own ? ownQuestion(it.own, it) : cardQuestion(it, items, mode !== 'challenge'));
  }
  if (match) out.splice(Math.min(4, out.length), 0, match);
  return out;
}

// ---------- maths practice ----------

const ri = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const pickOne = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const fr = (n: number, d: number) => {
  const g = gcd(n, d) || 1;
  const nn = n / g;
  const dd = d / g;
  return dd === 1 ? `${nn}` : `${nn}/${dd}`;
};
const minus = (n: number) => (n < 0 ? `−${-n}` : `${n}`);
const paren = (n: number) => (n < 0 ? `(${minus(n)})` : `${n}`);

type MathRaw = { text: string; answer: string; topic: string };

function raw(level: number): MathRaw {
  const L = Math.max(1, Math.min(10, Math.round(level)));
  const add = (max: number): MathRaw => {
    const a = ri(1, max);
    const b = ri(1, max);
    return { text: `${a} + ${b} = ?`, answer: `${a + b}`, topic: 'add' };
  };
  const sub = (max: number): MathRaw => {
    const a = ri(2, max);
    const b = ri(1, a - 1);
    return { text: `${a} − ${b} = ?`, answer: `${a - b}`, topic: 'sub' };
  };
  const mul = (a1: number, a2: number, b1: number, b2: number): MathRaw => {
    const a = ri(a1, a2);
    const b = ri(b1, b2);
    return { text: `${a} × ${b} = ?`, answer: `${a * b}`, topic: 'mul' };
  };
  const div = (b1: number, b2: number, c1: number, c2: number): MathRaw => {
    const b = ri(b1, b2);
    const c = ri(c1, c2);
    return { text: `${b * c} ÷ ${b} = ?`, answer: `${c}`, topic: 'div' };
  };
  const pct = (pcts: number[], base: number, maxMul: number): MathRaw => {
    const p = pickOne(pcts);
    const n = base * ri(1, maxMul);
    const v = (p * n) / 100;
    return { text: `${p}% × ${n} = ?`, answer: Number.isInteger(v) ? `${v}` : `${Math.round(v * 100) / 100}`, topic: 'pct' };
  };
  const fracAddSame = (): MathRaw => {
    const d = pickOne([3, 4, 5, 6, 8, 10]);
    const a = ri(1, d - 1);
    const b = ri(1, d - a);
    return { text: `${a}/${d} + ${b}/${d} = ?`, answer: fr(a + b, d), topic: 'frac' };
  };
  const fracAddDiff = (): MathRaw => {
    const [d1, d2] = pickOne([[2, 4], [2, 3], [3, 6], [4, 8], [2, 6], [3, 4], [5, 10]]);
    const a = ri(1, d1 - 1);
    const b = ri(1, d2 - 1);
    const l = (d1 * d2) / gcd(d1, d2);
    return { text: `${a}/${d1} + ${b}/${d2} = ?`, answer: fr(a * (l / d1) + b * (l / d2), l), topic: 'frac' };
  };
  const fracOf = (): MathRaw => {
    const d = pickOne([2, 3, 4, 5, 6, 8, 10]);
    const a = ri(1, d - 1);
    const n = d * ri(2, 12);
    return { text: `${a}/${d} × ${n} = ?`, answer: `${(a * n) / d}`, topic: 'frac' };
  };
  const dec = (): MathRaw => {
    const a = ri(11, 99) / 10;
    const b = ri(11, 99) / 10;
    return { text: `${a} + ${b} = ?`, answer: `${Math.round((a + b) * 10) / 10}`, topic: 'dec' };
  };
  const neg = (): MathRaw => {
    const a = ri(-20, 20);
    const b = ri(-20, 20);
    const op = pickOne(['+', '−', '×']);
    const v = op === '+' ? a + b : op === '−' ? a - b : a * b;
    return { text: `${minus(a)} ${op} ${paren(b)} = ?`, answer: `${v}`, topic: 'neg' };
  };
  const eq1 = (): MathRaw => {
    const x = ri(1, 20);
    const a = ri(2, 30);
    return Math.random() < 0.5 ? { text: `x + ${a} = ${x + a}\nx = ?`, answer: `${x}`, topic: 'eq' } : { text: `${a} × x = ${a * x}\nx = ?`, answer: `${x}`, topic: 'eq' };
  };
  const eq2 = (): MathRaw => {
    const x = ri(-10, 15);
    const a = ri(2, 9);
    const b = ri(-20, 20);
    return { text: `${a}x ${b < 0 ? '−' : '+'} ${Math.abs(b)} = ${minus(a * x + b)}\nx = ?`, answer: `${x}`, topic: 'eq' };
  };
  const eq3 = (): MathRaw => {
    const x = ri(-10, 10);
    const a = ri(3, 9);
    const c = ri(1, a - 1);
    const b = ri(-15, 15);
    const d = a * x + b - c * x;
    const s = (n: number) => (n < 0 ? `− ${-n}` : `+ ${n}`);
    return { text: `${a}x ${s(b)} = ${c}x ${s(d)}\nx = ?`, answer: `${x}`, topic: 'eq' };
  };
  const pow = (): MathRaw => {
    const r = Math.random();
    if (r < 0.4) {
      const n = ri(2, 20);
      return { text: `${n}² = ?`, answer: `${n * n}`, topic: 'pow' };
    }
    if (r < 0.7) {
      const n = ri(2, 20);
      return { text: `√${n * n} = ?`, answer: `${n}`, topic: 'pow' };
    }
    const b = pickOne([2, 3, 5, 10]);
    const e = b === 2 ? ri(2, 10) : b === 3 ? ri(2, 5) : ri(2, 4);
    const sup = '⁰¹²³⁴⁵⁶⁷⁸⁹';
    return { text: `${b}${String(e).split('').map((c) => sup[Number(c)]).join('')} = ?`, answer: `${Math.pow(b, e)}`, topic: 'pow' };
  };
  const fracMul = (): MathRaw => {
    const a = ri(1, 5);
    const b = ri(2, 6);
    const c = ri(1, 5);
    const d = ri(2, 6);
    return { text: `${a}/${b} × ${c}/${d} = ?`, answer: fr(a * c, b * d), topic: 'frac' };
  };

  const menu: (() => MathRaw)[][] = [
    [], // index 0 unused
    [() => add(10), () => sub(20)],
    [() => add(50), () => sub(100)],
    [() => add(500), () => sub(1000), () => mul(2, 10, 1, 10)],
    [() => mul(2, 12, 2, 12), () => div(2, 10, 2, 12), () => mul(11, 99, 2, 9)],
    [() => mul(11, 30, 2, 12), () => div(2, 9, 11, 99), fracAddSame, () => pct([10, 25, 50], 20, 10)],
    [fracAddDiff, fracOf, () => pct([5, 10, 15, 20, 25, 30, 40, 50], 20, 10), dec],
    [neg, eq1, () => pct([5, 12, 15, 35, 45, 60, 75], 20, 15), fracAddDiff],
    [eq2, pow, fracMul, () => pct([8, 12, 15, 35, 65, 75], 25, 16)],
    [eq3, pow, eq2, neg],
    [eq3, pow, () => pct([2.5, 7.5, 12.5, 17.5], 40, 20), fracMul, eq2],
  ];
  return pickOne(menu[L])();
}

function nearNumbers(answer: string): string[] {
  const v = numValue(answer);
  const out = new Set<string>();
  if (answer.includes('/')) {
    const [n, d] = answer.split('/').map(Number);
    for (const [a, b] of [[n + 1, d], [n, d + 1], [Math.max(1, n - 1), d], [n + 2, d], [d, n]]) {
      const s = fr(a, b);
      if (s !== answer) out.add(s);
    }
  } else if (v !== null) {
    const step = Number.isInteger(v) ? (Math.abs(v) >= 100 ? pickOne([10, 1]) : 1) : 0.1;
    for (const k of shuffle([1, -1, 2, -2, 3, -3, 10, -10])) {
      const w = Math.round((v + k * step) * 100) / 100;
      if (`${w}` !== answer && (v < 0 || w >= 0)) out.add(`${w}`);
    }
  }
  return [...out].slice(0, 3);
}

function mathFromRaw(r: MathRaw, level: number, mistakeId?: string): Q {
  const base = {
    id: qid(),
    prompt: r.text,
    math: true,
    keys: [] as string[],
    subjectKey: 'math',
    topic: r.topic,
    mathItem: { text: r.text, answer: r.answer, topic: r.topic, level },
    mistakeId,
  };
  const wrong = nearNumbers(r.answer);
  if (wrong.length >= 3 && Math.random() < 0.7) {
    const opts = shuffle([r.answer, ...wrong]);
    return { ...base, kind: 'mcq', options: opts, correctIndex: opts.indexOf(r.answer) };
  }
  return { ...base, kind: 'typed', answer: r.answer, numeric: true };
}

export function mathQ(level: number): Q {
  return mathFromRaw(raw(level), level);
}

function mathFromMistake(m: MathMistake): Q {
  return mathFromRaw({ text: m.text, answer: m.answer, topic: m.topic }, m.level, m.id);
}

// ---------- reports ----------

/** Share of this subject's questions that are well known (answered right at least twice in a row). */
export function mastery(data: Data, subjectId: string): number | null {
  const items = itemsFor(data, { kind: 'subject', id: subjectId });
  if (!items.length) return null;
  const known = items.filter((it) => (data.quiz.mem[it.key]?.box || 0) >= 2).length;
  return known / items.length;
}

/** Exam readiness: topics done and quiz questions known, as one share (0..1), or null if nothing to measure. */
export function readiness(data: Data, exam: Exam): number | null {
  const parts: number[] = [];
  if (exam.topics.length) parts.push(exam.topics.filter((x) => x.done).length / exam.topics.length);
  if (exam.subjectId) {
    const m = mastery(data, exam.subjectId);
    if (m !== null) parts.push(m);
  }
  if (!parts.length) return null;
  return parts.reduce((a, b) => a + b, 0) / parts.length;
}

export function answeredOn(q: QuizData, day: string, subjectKey?: string): number {
  if (subjectKey === undefined) return q.days[day]?.answered || 0;
  return q.subj[day]?.[subjectKey]?.[0] || 0;
}

/** [answered, correct] per subject key between two days. */
export function bySubject(q: QuizData, from: string, to: string): Map<string, [number, number]> {
  const m = new Map<string, [number, number]>();
  for (const [day, row] of Object.entries(q.subj)) {
    if (day < from || day > to) continue;
    for (const [k, [a, c]] of Object.entries(row)) {
      const cur = m.get(k) || [0, 0];
      m.set(k, [cur[0] + a, cur[1] + c]);
    }
  }
  return m;
}

/** Topics answered at least 4 times with under 60% right, weakest first. */
export function weakTopics(q: QuizData): { key: string; answered: number; share: number }[] {
  return Object.entries(q.topics)
    .filter(([key, [a]]) => a >= 4 && !key.endsWith('|'))
    .map(([key, [a, c]]) => ({ key, answered: a, share: c / a }))
    .filter((x) => x.share < 0.6)
    .sort((a, b) => a.share - b.share)
    .slice(0, 8);
}

/** Questions the student can be asked from cards and own questions. */
export function questionCount(data: Data): number {
  return data.cards.length + data.quiz.own.length;
}

export function mistakesCount(data: Data): number {
  const keys = new Set([...data.cards.map((c: Card) => `c:${c.id}`), ...data.quiz.own.map((o) => `q:${o.id}`)]);
  let n = data.quiz.mathMistakes.length;
  for (const [k, m] of Object.entries(data.quiz.mem)) if (keys.has(k) && m.wrong > 0 && m.box <= 1) n++;
  return n;
}
