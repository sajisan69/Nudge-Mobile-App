/* Study tracker and varsity days: exam countdowns, study time against a daily goal. */
import type { DayLog, Exam, StudySettings, VarsitySettings } from '../types';
import { daysBetween, lastNDays, todayKey } from '../lib/util';

export const EXAM_KINDS: Exam['kind'][] = ['CT', 'Quiz', 'Mid', 'Final', 'Assignment', 'Lab', 'Presentation'];
export const EXAM_LABEL: Record<Exam['kind'], string> = {
  CT: 'Class test', Quiz: 'Quiz', Mid: 'Mid-term', Final: 'Final', Assignment: 'Assignment', Lab: 'Lab', Presentation: 'Presentation',
};

export const studiedMin = (d: DayLog) => (d.study ?? []).reduce((a, s) => a + s.min, 0);

/** Exams not done yet, soonest first, with days left. */
export function upcoming(st: StudySettings, today = todayKey()) {
  return st.exams.filter(e => !e.done && e.date >= today)
    .map(e => ({ ...e, days: daysBetween(today, e.date) }))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''));
}

/** Daily goal goes up when a big exam is close: +50% within 7 days of a mid or final. */
export function goalFor(st: StudySettings, today = todayKey()) {
  const near = upcoming(st, today).some(e => (e.kind === 'Mid' || e.kind === 'Final') && e.days <= 7);
  return Math.round(st.goalMin * (near ? 1.5 : 1) / 5) * 5;
}

export function studyWeek(getDay: (k: string) => DayLog, today = todayKey()) {
  return lastNDays(7, today).map(k => ({ date: k, min: studiedMin(getDay(k)) }));
}

export function bySubject(days: DayLog[]) {
  const out: Record<string, number> = {};
  for (const d of days) for (const s of d.study ?? []) out[s.subject] = (out[s.subject] ?? 0) + s.min;
  return Object.entries(out).sort((a, b) => b[1] - a[1]);
}

export const isClassDay = (v: VarsitySettings, date: Date) => v.on && v.days.includes(date.getDay());

export const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);

export const countdown = (days: number) => (days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`);

/** Nudges for on-campus smoking checks, rotated. */
export const CAMPUS_SMOKE = [
  'Between classes is when the habit hits. Water or a walk to the next room instead?',
  'Friends lighting up? Hold a tea or water and stay in the chat without a cigarette.',
  'Smoke check: can this one wait until after class?',
  'Every cigarette skipped at campus is ৳15+ saved and clearer lungs for the stairs.',
];
