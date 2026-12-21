/*
 * Class routine and day types. The routine decides which days are class days, when to ask
 * "Going to varsity?", the on-campus window and the reminders before each class.
 * Also reads a routine or exam list pasted as text (English or Bangla).
 */
import type { ClassSlot, DayLog, Exam, Settings } from '../types';
import { fromMin, keyOf, parseKey, toMin, todayKey, uid } from '../lib/util';

export const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5]; // Saturday first, as in Bangladesh
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const classesOn = (s: Settings, weekday: number) =>
  s.routine.classes.filter(c => c.day === weekday).sort((a, b) => a.start.localeCompare(b.start));

export const hasRoutine = (s: Settings) => s.routine.classes.length > 0;

/** Classes are scheduled that weekday: from the routine, or the class days picked by hand. */
export function scheduledClassDay(s: Settings, date: Date) {
  if (hasRoutine(s)) return classesOn(s, date.getDay()).length > 0;
  return s.varsity.on && s.varsity.days.includes(date.getDay());
}

export type DayKind = 'class' | 'off' | 'busy' | 'unknown';

/** What today is: the user's answer wins, then the routine. */
export function dayKind(s: Settings, d: DayLog, date = parseKey(d.date)): DayKind {
  if (d.dayType) return d.dayType;
  if (d.campus === 'on') return 'class';
  if (scheduledClassDay(s, date)) return 'class';
  if (hasRoutine(s) || s.varsity.on) return 'off';
  return 'unknown';
}

/** On-campus window and the "going?" question time, or null on a day without classes. */
export function campusWindow(s: Settings, d: DayLog, date = parseKey(d.date)) {
  if (d.dayType === 'off' || d.dayType === 'busy' || d.campus === 'off') return null;
  const cls = classesOn(s, date.getDay());
  if (cls.length) {
    const first = toMin(cls[0].start), last = Math.max(...cls.map(c => toMin(c.end)));
    return { start: fromMin(Math.max(0, first - 30)), end: fromMin(last), ask: fromMin(Math.max(toMin('06:30'), first - 75)), classes: cls };
  }
  if (d.dayType === 'class' || d.campus === 'on' || (!hasRoutine(s) && s.varsity.on && s.varsity.days.includes(date.getDay())))
    return { start: s.varsity.start, end: s.varsity.end, ask: s.varsity.askTime, classes: [] as ClassSlot[] };
  return null;
}

/** First class on the next day that has one (within a day), for the bedtime nudge. */
export function firstClassTomorrow(s: Settings, today: string) {
  const t = parseKey(today);
  t.setDate(t.getDate() + 1);
  return classesOn(s, t.getDay())[0] ?? null;
}

export const classMinutes = (c: ClassSlot) => Math.max(0, toMin(c.end) - toMin(c.start));

/** Time in class, counting overlapping classes (B1/B2 sections, mistakes) once. */
export function busyMinutes(cls: ClassSlot[]) {
  const iv = cls.map(c => [toMin(c.start), toMin(c.end)] as const).sort((a, b) => a[0] - b[0]);
  let total = 0, curS = -1, curE = -1;
  for (const [a, b] of iv) {
    if (a > curE) { if (curE > curS) total += curE - curS; curS = a; curE = b; } else curE = Math.max(curE, b);
  }
  if (curE > curS) total += curE - curS;
  return total;
}

/** Gaps of 30+ minutes between classes. */
export function gaps(cls: ClassSlot[]) {
  const out: { from: string; to: string; min: number }[] = [];
  for (let i = 1; i < cls.length; i++) {
    const a = toMin(cls[i - 1].end), b = toMin(cls[i].start);
    if (b - a >= 30) out.push({ from: cls[i - 1].end, to: cls[i].start, min: b - a });
  }
  return out;
}

/* ---------- Reading pasted text ---------- */

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const normalize = (t: string) => t.replace(/[০-৯]/g, d => String(BN_DIGITS.indexOf(d))).replace(/[–—]/g, '-').replace(/\u00a0/g, ' ')
  // Photo text: O and l next to digits are almost always 0 and 1 ("1O:3O" → "10:30").
  .replace(/(?<=\d[:.]?)[oO]|[oO](?=[:.]?\d)/g, '0').replace(/(?<=\d)[lI|](?=\d|:)|(?<=\s|^)[lI](?=\d)/g, '1');

const DAY_WORDS: [RegExp, number][] = [
  [/\b(sun(day)?)\b|রবি(বার)?/i, 0], [/\b(mon(day)?)\b|সোম(বার)?/i, 1], [/\b(tue(s(day)?)?)\b|মঙ্গল(বার)?/i, 2], [/\b(wed(nesday)?)\b|বুধ(বার)?/i, 3],
  [/\b(thu(r(s(day)?)?)?)\b|বৃহস্পতি(বার)?/i, 4], [/\b(fri(day)?)\b|শুক্র(বার)?/i, 5], [/\b(sat(urday)?)\b|শনি(বার)?/i, 6],
];
const dayIn = (line: string) => { for (const [re, n] of DAY_WORDS) if (re.test(line)) return n; return -1; };

// 9:00, 09.30, 9am, 2:30 PM, 14:00
const TIME_RE = /(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?/i;
const RANGE_RE = new RegExp(`${TIME_RE.source}\\s*(?:-|to|থেকে)\\s*${TIME_RE.source}`, 'i');

function toHHMM(h: number, m: number, ap: string | undefined, guessPm: boolean) {
  const a = ap?.toLowerCase().replace(/\./g, '');
  if (a === 'pm' && h < 12) h += 12;
  else if (a === 'am' && h === 12) h = 0;
  else if (!a && guessPm && h >= 1 && h <= 7) h += 12; // classes at "2:30" mean 2:30 PM
  if (h > 23 || m > 59) return null;
  return fromMin(h * 60 + m);
}

export interface ParsedRoutine { classes: ClassSlot[]; skipped: string[] }

/**
 * Reads lines like "Sun 9:00-10:30 CSE101 Room 302" or a day heading followed by
 * "9:00 - 10:20 Physics". Bangla day names and digits work too.
 */
export function parseRoutine(text: string): ParsedRoutine {
  const classes: ClassSlot[] = [], skipped: string[] = [];
  let current = -1;
  for (const raw of normalize(text).split(/\r?\n/)) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line) continue;
    const d = dayIn(line);
    const r = RANGE_RE.exec(line);
    if (d >= 0) current = d;
    if (!r) { if (d < 0) skipped.push(line); continue; }
    if (current < 0) { skipped.push(line); continue; }
    const pmEnd = /pm|p\.m\./i.test(r[6] ?? '');
    const start = toHHMM(+r[1], +(r[2] ?? 0), r[3] ?? (pmEnd && +r[1] <= +r[4] ? 'pm' : undefined), true);
    let end = toHHMM(+r[4], +(r[5] ?? 0), r[6], true);
    if (!start || !end) { skipped.push(line); continue; }
    if (toMin(end) <= toMin(start)) end = fromMin(Math.min(23 * 60 + 59, toMin(start) + 50));
    // What's left after removing the day and time is the subject and room.
    let rest = line.slice(0, r.index) + ' ' + line.slice(r.index + r[0].length);
    for (const [re] of DAY_WORDS) rest = rest.replace(new RegExp(re.source, 'gi'), ' ');
    rest = rest.replace(/[|,;:\t]+/g, ' ').replace(/\s+/g, ' ').trim();
    const roomM = /\b(?:room|rm|r)\.?\s*[-#:]?\s*([A-Z]?\d{2,4}[A-Z]?)\b|\b(\d{3,4}[A-Z]?)$/i.exec(rest);
    const room = roomM ? (roomM[1] ?? roomM[2]) : undefined;
    const subject = (roomM ? rest.replace(roomM[0], ' ') : rest).replace(/\s+/g, ' ').replace(/^[-–\s]+|[-–\s]+$/g, '').slice(0, 40) || 'Class';
    classes.push({ id: uid(), day: current, start, end, subject, ...(room ? { room } : {}) });
  }
  return { classes, skipped };
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const KIND_WORDS: [RegExp, Exam['kind']][] = [
  [/\bmid(-?\s?term)?\b/i, 'Mid'], [/\bfinal\b/i, 'Final'], [/\b(ct|class test)\b/i, 'CT'], [/\bquiz\b/i, 'Quiz'],
  [/\bassignment\b/i, 'Assignment'], [/\blab\b/i, 'Lab'], [/\bpresentation\b/i, 'Presentation'],
];

/** Next date with that day and month, or this year if the year is given. */
function makeDate(day: number, month: number, year: number | null, today: string) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const t = parseKey(today);
  let y = year ?? t.getFullYear();
  if (y < 100) y += 2000;
  const d = new Date(y, month - 1, day);
  if (d.getMonth() !== month - 1) return null;
  if (year == null && keyOf(d) < today) d.setFullYear(y + 1);
  return keyOf(d);
}

export interface ParsedExams { exams: Exam[]; skipped: string[] }

/** Reads lines like "12/01/2027 CSE101 Mid 10:00 AM" or "Jan 12 Physics CT". Day comes before month. */
export function parseExams(text: string, fallbackKind: Exam['kind'], today = todayKey()): ParsedExams {
  const exams: Exam[] = [], skipped: string[] = [];
  let lastDate: string | null = null;
  for (const raw of normalize(text).split(/\r?\n/)) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line) continue;
    let date: string | null = null, rest = line;
    const tries: [RegExp, (m: RegExpExecArray) => string | null][] = [
      [/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/, m => makeDate(+m[3], +m[2], +m[1], today)],
      [/\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/, m => makeDate(+m[1], +m[2], m[3] ? +m[3] : null, today)],
      [new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS.join('|')})[a-z]*\\.?,?(?:\\s+(\\d{4}))?`, 'i'), m => makeDate(+m[1], MONTHS.indexOf(m[2].toLowerCase().slice(0, 3)) + 1, m[3] ? +m[3] : null, today)],
      [new RegExp(`\\b(${MONTHS.join('|')})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?(?:\\s+(\\d{4}))?`, 'i'), m => makeDate(+m[2], MONTHS.indexOf(m[1].toLowerCase().slice(0, 3)) + 1, m[3] ? +m[3] : null, today)],
    ];
    for (const [re, mk] of tries) {
      const m = re.exec(line);
      const d = m && mk(m);
      if (d) { date = d; rest = line.replace(m[0], ' '); break; }
    }
    if (!date && lastDate && COURSE.test(line)) date = lastDate; // merged date cell in a table
    if (!date) { skipped.push(line); continue; }
    lastDate = date;
    let time: string | undefined;
    const tm = /\b(\d{1,2})[:.](\d{2})\s*(am|pm)?\b|\b(\d{1,2})\s*(am|pm)\b/i.exec(rest);
    if (tm) {
      const t = tm[1] ? toHHMM(+tm[1], +tm[2], tm[3], true) : toHHMM(+tm[4], 0, tm[5], true);
      if (t) { time = t; rest = rest.replace(tm[0], ' '); }
    }
    let kind = fallbackKind;
    for (const [re, k] of KIND_WORDS) if (re.test(rest)) { kind = k; rest = rest.replace(re, ' '); break; }
    for (const [re] of DAY_WORDS) rest = rest.replace(new RegExp(re.source, 'gi'), ' ');
    const cleaned = rest.replace(/\b(exam|test|examination|date|time|day|room)\b/gi, ' ').replace(/[|,;:()\t]+/g, ' ').replace(/\s+/g, ' ').trim();
    const subject = (courseCode(cleaned) ? tidySubject(cleaned.replace(/\s+\b\d{3,4}\b\s*$/, '')) : cleaned.replace(/-+/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 40);
    if (!subject) { skipped.push(line); continue; }
    exams.push({ id: uid(), kind, subject, date, ...(time ? { time } : {}) });
  }
  return { exams, skipped };
}

/* ---------- Photos: rebuilding the table from text positions ---------- */

export interface TextBox { text: string; x: number; y: number; w: number; h: number }

/** Groups text boxes into rows (by height on the page), each row left to right. */
export function toRows(boxes: TextBox[]): TextBox[][] {
  const hs = boxes.map(b => b.h).sort((a, b) => a - b);
  const tol = (hs[Math.floor(hs.length / 2)] ?? 20) * 0.6;
  const sorted = [...boxes].sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2));
  const rows: { cy: number; items: TextBox[] }[] = [];
  for (const b of sorted) {
    const cy = b.y + b.h / 2;
    const row = rows.find(r => Math.abs(r.cy - cy) <= tol);
    if (row) { row.items.push(b); row.cy = (row.cy * (row.items.length - 1) + cy) / row.items.length; } else rows.push({ cy, items: [b] });
  }
  return rows.sort((a, b) => a.cy - b.cy).map(r => r.items.sort((a, b) => a.x - b.x));
}

export const rowsToText = (rows: TextBox[][]) => rows.map(r => r.map(b => b.text).join(' | ')).join('\n');

function rangeOf(text: string) {
  const r = RANGE_RE.exec(normalize(text));
  if (!r) return null;
  const pmEnd = /pm|p\.m\./i.test(r[6] ?? '');
  const start = toHHMM(+r[1], +(r[2] ?? 0), r[3] ?? (pmEnd && +r[1] <= +r[4] ? 'pm' : undefined), true);
  let end = toHHMM(+r[4], +(r[5] ?? 0), r[6], true);
  if (!start || !end) return null;
  if (toMin(end) <= toMin(start)) end = fromMin(Math.min(23 * 60 + 59, toMin(start) + 50));
  return { start, end };
}

const isBreak = (t: string) => /^(break|lunch|prayer|namaz|recess|free|-+|—|x)$/i.test(t.trim());

/** Course codes like CSE 3106, STA - 3001, CSE3106. */
const COURSE = /\b([A-Z]{2,4})\s*-?\s*(\d{3,4}[A-Z]?)\b/;
export const courseCode = (t: string) => { const m = COURSE.exec(normalize(t).toUpperCase()); return m ? `${m[1]} ${m[2]}` : null; };
/** Same subject: by course code when both have one, otherwise by name. */
export const sameSubject = (a: string, b: string) => {
  const x = courseCode(a), y = courseCode(b);
  return x && y ? x === y : a.trim().toLowerCase() === b.trim().toLowerCase();
};
const SECTION = /[([]\s*([A-Z]\d{1,2})\s*[)\]]/g;
const isSectionOnly = (t: string) => /^([([]\s*[A-Z]\d{1,2}\s*[)\]][,\s]*)+$/.test(t.trim());
/** Teacher initials and room numbers: no small letters, not a course, not just a section tag. */
const isMeta = (t: string) => !/[a-z]/.test(t) && !COURSE.test(t) && !isSectionOnly(t) && !isBreak(t);

/** "CSE - 3102 [B2] (Formal Languages & Compilers Sessional)" → "CSE 3102 Formal Languages & Compil… B2". */
function tidySubject(raw: string) {
  const t = normalize(raw).replace(/\s+/g, ' ').trim();
  const code = courseCode(t);
  const sections = [...new Set([...t.matchAll(SECTION)].map(m => m[1].toUpperCase()))];
  let title = t.replace(COURSE, ' ').replace(SECTION, ' ').replace(/\(\d{3,4}[A-Z]?\)|\b(?:room|rm|r)\.?\s*[-#:]?\s*[A-Z]?\d{2,4}[A-Z]?\b/gi, ' ').replace(/[()[\],]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!code) return t.slice(0, 40);
  const tail = sections.length ? ` ${sections.join('/')}` : '';
  const room = 40 - code.length - tail.length - 1;
  if (title.length > room) title = title.slice(0, Math.max(0, room - 1)).trim() + '…';
  return `${code}${title ? ' ' + title : ''}${tail}`;
}

function roomOf(metas: string[]) {
  for (const m of metas) {
    const t = normalize(m).replace(/\s+/g, ' ').trim();
    if (t.includes('/') && /\d{3,4}/.test(t)) return t.slice(0, 30);
    const r = /\b((?:[A-Z]{1,3}[-\s]?)?\d{3,4}[A-Z]?)\b/.exec(t);
    if (r) return r[1];
  }
  return undefined;
}

/**
 * Reads a timetable photo: class times across the top and days down the side (or the other way
 * round). Handles cells where the course is on one line and teacher + room on the next, course
 * names that wrap, classes spanning two time slots, and day names centred in tall rows.
 */
export function parseGrid(boxes: TextBox[]): ClassSlot[] | null {
  const rows = toRows(boxes);
  const cx = (b: TextBox) => b.x + b.w / 2, cy = (b: TextBox) => b.y + b.h / 2;
  const hs = boxes.map(b => b.h).sort((a, b) => a - b);
  const lineH = hs[Math.floor(hs.length / 2)] ?? 20;
  const out: ClassSlot[] = [];

  const hi = rows.findIndex(r => r.filter(b => rangeOf(b.text)).length >= 2);
  if (hi >= 0) {
    const cols = rows[hi].map(b => ({ x: cx(b), t: rangeOf(b.text) })).filter((c): c is { x: number; t: { start: string; end: string } } => !!c.t).sort((a, b) => a.x - b.x);
    const headerBottom = Math.max(...rows[hi].map(b => b.y + b.h));
    const firstLeft = cols.length > 1 ? cols[0].x - (cols[1].x - cols[0].x) / 2 : cols[0].x - 80;
    const days = boxes.filter(b => b.y > headerBottom && cx(b) < firstLeft && dayIn(normalize(b.text)) >= 0).map(b => ({ y: cy(b), d: dayIn(normalize(b.text)) }));
    if (!days.length) return null;
    const body = boxes.filter(b => b.y >= headerBottom - 2 && cx(b) >= firstLeft && !rangeOf(b.text));
    // Which time columns a box covers: column centres inside it, else the column it sits in.
    const span = (b: TextBox) => {
      const inside = cols.map((c, i) => (c.x >= b.x - lineH * 0.3 && c.x <= b.x + b.w + lineH * 0.3 ? i : -1)).filter(i => i >= 0);
      if (inside.length) return [inside[0], inside[inside.length - 1]] as [number, number];
      let best = 0;
      cols.forEach((c, i) => { if (Math.abs(c.x - cx(b)) < Math.abs(cols[best].x - cx(b))) best = i; });
      return [best, best] as [number, number];
    };
    const overlaps = (a: [number, number], b: [number, number]) => a[0] <= b[1] && b[0] <= a[1];
    // Day rows: a day name sits in the middle of its row, so each row edge is estimated from the
    // top and from the bottom of the table, then moved to the nearest empty strip between lines.
    const ds = [...days].sort((a, b) => a.y - b.y);
    const inBody = body.filter(b => dayIn(normalize(b.text)) < 0 || cx(b) >= firstLeft);
    const top = headerBottom + lineH * 0.5, bottom = Math.max(...boxes.map(b => b.y + b.h)) + lineH * 0.5;
    const n = ds.length;
    const down: number[] = [top], up: number[] = Array(n + 1).fill(bottom);
    for (let i = 0; i < n; i++) down.push(2 * ds[i].y - down[i]);
    for (let i = n - 1; i >= 0; i--) up[i] = 2 * ds[i].y - up[i + 1];
    const covered = inBody.map(b => [b.y, b.y + b.h] as const).sort((a, b) => a[0] - b[0]);
    const gapsY: { a: number; b: number }[] = [];
    let reach = top;
    for (const [a, b] of covered) { if (a > reach + 2) gapsY.push({ a: reach, b: a }); reach = Math.max(reach, b); }
    const edges = [top];
    for (let i = 1; i < n; i++) {
      const est = Math.min(ds[i].y - lineH * 0.6, Math.max(ds[i - 1].y + lineH * 0.6, (down[i] + up[i]) / 2));
      const g = gapsY.filter(x => (x.a + x.b) / 2 > ds[i - 1].y && (x.a + x.b) / 2 < ds[i].y)
        .sort((p, q) => Math.abs((p.a + p.b) / 2 - est) - (p.b - p.a) / 2 - (Math.abs((q.a + q.b) / 2 - est) - (q.b - q.a) / 2))[0];
      edges.push(g && Math.abs((g.a + g.b) / 2 - est) < lineH * 3 ? (g.a + g.b) / 2 : est);
    }
    const rowOf = (b: TextBox) => { const y = b.y + Math.min(b.h, lineH) / 2; let i = 0; while (i + 1 < n && y >= edges[i + 1]) i++; return i; };
    const sameRow = (upper: TextBox, lower: TextBox) => rowOf(upper) === rowOf(lower);
    const anyCourse = body.some(b => COURSE.test(normalize(b.text)));
    const cand = body.filter(b => !isBreak(b.text) && (anyCourse ? COURSE.test(normalize(b.text)) : /[a-z]/i.test(b.text) && !isMeta(b.text) && !isSectionOnly(b.text) && dayIn(normalize(b.text)) < 0));
    // A bare code right under a class ("UB 110") is its room, not another class.
    const bare = (b: TextBox) => /^[A-Z]{1,4}[-\s]?\d{2,4}[A-Z]?$/.test(normalize(b.text).trim());
    const roomLike = new Set(cand.filter(b => bare(b) && cand.some(o => o !== b && o.y < b.y && b.y - (o.y + o.h) < lineH * 4.5 && overlaps(span(o), span(b)) && sameRow(o, b))));
    const starts = cand.filter(b => !roomLike.has(b));
    const cls = starts.map(b => ({ box: b, text: b.text, span: span(b), metas: [] as string[], top: b.y, bottom: b.y + b.h }));
    // Attach the lines under each course: wrapped name, then teacher and room.
    const rest = body.filter(b => !starts.includes(b) && !isBreak(b.text)).sort((a, b) => a.y - b.y);
    for (const b of rest) {
      const sp = span(b);
      const above = cls.filter(c => c.top < b.y && overlaps(c.span, sp) && b.y - c.bottom < lineH * 4.5 && sameRow(c.box, b)).sort((p, q) => q.top - p.top)[0];
      if (!above) continue;
      if (isMeta(b.text) || roomLike.has(b)) {
        above.metas.push(b.text);
        above.span = [Math.min(above.span[0], sp[0]), Math.max(above.span[1], sp[1])];
      } else if (!above.metas.length && b.y - above.bottom < lineH * 2.5) above.text += ' ' + b.text;
      else continue;
      above.bottom = Math.max(above.bottom, b.y + b.h);
    }
    for (const c of cls) {
      const d = ds[rowOf(c.box)];
      const subject = tidySubject(c.text);
      if (subject.length < 2) continue;
      const room = roomOf(c.metas) ?? /\((\d{3,4}[A-Z]?)\)|\b(?:room|rm|r)\.?\s*[-#:]?\s*([A-Z]?\d{2,4}[A-Z]?)\b/i.exec(c.text)?.slice(1).find(Boolean);
      out.push({ id: uid(), day: d.d, start: cols[c.span[0]].t.start, end: cols[c.span[1]].t.end, subject, ...(room ? { room } : {}) });
    }
    return out.length ? out : null;
  }
  // Days across the top, times down the side.
  const di = rows.findIndex(r => new Set(r.map(b => dayIn(normalize(b.text))).filter(n => n >= 0)).size >= 2);
  if (di >= 0) {
    const cols = rows[di].map(b => ({ x: cx(b), d: dayIn(normalize(b.text)) })).filter(c => c.d >= 0).sort((a, b) => a.x - b.x);
    const gap = cols.length > 1 ? Math.min(...cols.slice(1).map((c, i) => c.x - cols[i].x)) : Infinity;
    let t: { start: string; end: string } | null = null;
    for (const r of rows.slice(di + 1)) {
      const rt = rangeOf(r[0].text);
      if (rt) t = rt;
      if (!t) continue;
      for (const b of rt ? r.slice(1) : r) {
        if (isBreak(b.text) || isMeta(b.text) || isSectionOnly(b.text)) continue;
        const col = cols.reduce((p, q) => (Math.abs(q.x - cx(b)) < Math.abs(p.x - cx(b)) ? q : p));
        if (Math.abs(col.x - cx(b)) > gap * 0.75) continue;
        const subject = tidySubject(b.text);
        if (subject.length < 2) continue;
        out.push({ id: uid(), day: col.d, start: t.start, end: t.end, subject });
      }
    }
    return out.length ? out : null;
  }
  return null;
}

/** One class per line, in the format the routine reader understands (so the user can fix it). */
export const classesToText = (cls: ClassSlot[]) =>
  [...cls].sort((a, b) => WEEK_ORDER.indexOf(a.day) - WEEK_ORDER.indexOf(b.day) || a.start.localeCompare(b.start))
    .map(c => `${DAY_SHORT[c.day]} ${c.start}-${c.end} ${c.subject}${c.room ? ` Room ${c.room}` : ''}`).join('\n');

/** Exam type from a heading such as "Mid Term Examination Schedule". */
export function examKindIn(text: string): Exam['kind'] | null {
  for (const line of text.split(/\r?\n/).slice(0, 6)) for (const [re, k] of KIND_WORDS) if (re.test(line)) return k;
  return null;
}

/** Section tags (B1, B2…) found in class names, for the "Your section" filter. */
export const sectionsIn = (subjects: string[]) => [...new Set(subjects.flatMap(s => (/\b([A-Z]\d{1,2}(?:\/[A-Z]\d{1,2})*)$/.exec(s)?.[1] ?? '').split('/').filter(Boolean)))].sort();
