// Study report as a PDF file the user can keep or share (made on the phone, offline).
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { addDays, parseKey } from './dates';
import { fmtDay, fmtDuration, fmtShortDay } from './format';
import type { Strings } from './i18n';
import { bySubject as quizBySubject, readiness, weakTopics } from './quiz';
import { bySubject as timeBySubject, daysLeft, minutesBetween, sortExams } from './stats';
import type { Data, Lang } from './types';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function fontFor(lang: Lang): string {
  if (lang === 'ur') return "'Noto Nastaliq Urdu', 'Noto Naskh Arabic', serif";
  if (lang === 'ar') return "'Noto Naskh Arabic', 'Noto Sans Arabic', sans-serif";
  if (lang === 'hi') return "'Noto Sans Devanagari', sans-serif";
  if (lang === 'bn') return "'Noto Sans Bengali', sans-serif";
  return "'Roboto', 'Noto Sans', sans-serif";
}

export function reportHtml(opts: {
  data: Data;
  t: Strings;
  lang: Lang;
  rtl: boolean;
  subjectName: (id?: string) => string;
  topicName: (key: string) => string;
  days: number;
  today: string;
}): string {
  const { data, t, lang, rtl, subjectName, topicName, days, today } = opts;
  const from = addDays(today, -(days - 1));
  const year = parseKey(today).getFullYear();
  const period = `${fmtShortDay(from, t)} – ${fmtShortDay(today, t)} ${year}`;
  const num = (s: string | number) => `<span class="num">${esc(String(s))}</span>`;
  const label = (k: string) => (k === 'math' ? t.mathPractice : k ? subjectName(k) : t.general);

  const minutes = minutesBetween(data.sessions, from, today);
  let reviews = 0;
  for (const [d, n] of Object.entries(data.reviews)) if (d >= from && d <= today) reviews += n;
  const qs = quizBySubject(data.quiz, from, today);
  let qa = 0;
  let qc = 0;
  for (const [a, c] of qs.values()) {
    qa += a;
    qc += c;
  }

  const time = new Map(timeBySubject(data.sessions, from, today).map((x) => [x.subjectId, x.minutes]));
  const keys = new Set<string>([...time.keys(), ...qs.keys()]);
  const rows = [...keys]
    .map((k) => {
      const mins = time.get(k) || 0;
      const [a, c] = qs.get(k) || [0, 0];
      return { k, mins, a, c };
    })
    .filter((r) => r.mins || r.a)
    .sort((x, y) => y.mins - x.mins || y.a - x.a)
    .map(
      (r) =>
        `<tr><td>${esc(label(r.k))}</td><td>${r.mins ? esc(fmtDuration(r.mins, t)) : '–'}</td><td>${num(r.a || '–')}</td><td>${r.a ? num(`${Math.round((r.c / r.a) * 100)}%`) : '–'}</td></tr>`,
    )
    .join('');

  const { upcoming } = sortExams(data.exams, today);
  const exams = upcoming
    .slice(0, 8)
    .map((e) => {
      const r = readiness(data, e);
      return `<tr><td>${esc(e.name)}</td><td>${esc(fmtDay(e.date, t))}</td><td>${esc(t.daysLeft(daysLeft(e, today)))}</td><td>${r === null ? '–' : num(`${Math.round(r * 100)}%`)}</td></tr>`;
    })
    .join('');

  const weak = weakTopics(data.quiz)
    .map((w) => `<li>${esc(topicName(w.key))} · ${esc(label(w.key.slice(0, w.key.indexOf('|'))))} · ${num(`${Math.round(w.share * 100)}%`)}</li>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="${lang}" dir="${rtl ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8" />
<style>
  @page { margin: 18mm 14mm; }
  body { font-family: ${fontFor(lang)}; color: #14171C; font-size: 12pt; line-height: ${lang === 'ur' ? 2 : 1.5}; }
  .num { font-family: 'Roboto', 'Noto Sans', sans-serif; direction: ltr; unicode-bidi: isolate; }
  h1 { color: #4F46E5; font-size: 22pt; margin: 0 0 2pt; font-family: 'Roboto', 'Noto Sans', sans-serif; }
  h2 { font-size: 14pt; margin: 18pt 0 6pt; color: #374151; }
  .muted { color: #6B7280; font-size: 10.5pt; }
  .cards { display: flex; gap: 8pt; margin-top: 12pt; }
  .card { flex: 1; border: 1px solid #E5E7EB; border-radius: 10pt; padding: 8pt 10pt; }
  .big { font-size: 18pt; font-weight: 700; color: #4F46E5; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: ${rtl ? 'right' : 'left'}; padding: 6pt 4pt; border-bottom: 1px solid #E5E7EB; }
  th { font-size: 10pt; color: #6B7280; font-weight: 600; }
  .foot { margin-top: 20pt; font-size: 9.5pt; color: #6B7280; }
</style>
</head>
<body>
  <h1>Mehnat</h1>
  <div><b>${esc(t.reportTitle)}</b> · ${esc(days === 7 ? t.last7Days : t.last30Days)}</div>
  <div class="muted">${esc(period)} · ${esc(t.reportMade(fmtDay(today, t)))}</div>
  <div class="cards">
    <div class="card"><div class="muted">${esc(t.studiedWord)}</div><div class="big">${esc(fmtDuration(minutes, t))}</div></div>
    <div class="card"><div class="muted">${esc(t.quizTitle)}</div><div class="big">${qa ? num(`${Math.round((qc / qa) * 100)}%`) : '–'}</div><div class="muted">${esc(t.answeredCount(qa))}</div></div>
    <div class="card"><div class="muted">${esc(t.tabCards)}</div><div class="big">${num(reviews)}</div></div>
  </div>
  ${rows ? `<h2>${esc(t.bySubjectTitle)}</h2><table><tr><th>${esc(t.subject)}</th><th>${esc(t.studiedWord)}</th><th>${esc(t.quizTitle)}</th><th>${esc(t.rightWord)}</th></tr>${rows}</table>` : `<p>${esc(t.reportNothing)}</p>`}
  ${exams ? `<h2>${esc(t.upcomingExams)}</h2><table><tr><th>${esc(t.examsTitle)}</th><th></th><th></th><th>${esc(t.readiness)}</th></tr>${exams}</table>` : ''}
  ${weak ? `<h2>${esc(t.weakTopics)}</h2><ul>${weak}</ul>` : ''}
  <div class="foot">${esc(t.reportFoot)}</div>
</body>
</html>`;
}

/** Makes the PDF and opens the share sheet (Google Drive, WhatsApp, Files...). false = it could not be made. */
export async function shareReport(html: string, day: string): Promise<boolean> {
  try {
    const { uri } = await Print.printToFileAsync({ html });
    let target = new File(uri);
    try {
      const named = new File(Paths.cache, `mehnat-report-${day}.pdf`);
      if (named.exists) named.delete();
      target.copy(named);
      target = named;
    } catch {
      // keep the original file name
    }
    if (!(await Sharing.isAvailableAsync())) return false;
    await Sharing.shareAsync(target.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Mehnat report' });
    return true;
  } catch {
    return false;
  }
}
