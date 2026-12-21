import { PROGRAM, type Program, type ProgramDay } from '../data/programs';
import type { Goals, ProgramSettings } from '../types';
import { daysBetween, shiftKey } from '../lib/util';

export interface ProgramToday {
  program: Program;
  state: 'upcoming' | 'active' | 'finished';
  week: number;            // 1-based
  day: number;             // 1-based day of the week
  dayIndex: number;        // 0-based from the start
  session: ProgramDay | null; // null = rest day (or not in the program window)
  startsInDays: number;
}

/** Where the user is in their program on `date`. */
export function programOn(ps: ProgramSettings | null, date: string): ProgramToday | null {
  if (!ps) return null;
  const program = PROGRAM[ps.id];
  if (!program) return null;
  const i = daysBetween(ps.start, date);
  const total = program.weeks * 7;
  const state = i < 0 ? 'upcoming' : i >= total ? 'finished' : 'active';
  const w = Math.max(0, Math.min(program.weeks - 1, Math.floor(i / 7)));
  const d = ((i % 7) + 7) % 7;
  return {
    program, state, week: w + 1, day: d + 1, dayIndex: i,
    session: state === 'active' ? program.plan[w][d] : null,
    startsInDays: Math.max(0, -i),
  };
}

/**
 * Active minutes today's calorie budget already assumes. With a program running, that's today's
 * session (0 on rest days); otherwise the daily active-minutes goal.
 */
export function plannedMinutes(ps: ProgramSettings | null, date: string, g: Goals) {
  const t = programOn(ps, date);
  return t && t.state === 'active' ? t.session?.min ?? 0 : g.activeMin;
}

/** Sessions done so far vs. sessions scheduled so far (rest days not counted). */
export function programProgress(ps: ProgramSettings, today: string, activeMinOn: (date: string) => number) {
  const t = programOn(ps, today);
  if (!t || t.state === 'upcoming') return { done: 0, due: 0, total: 0 };
  let done = 0, due = 0, total = 0;
  t.program.plan.forEach((wk, w) => wk.forEach((s, d) => {
    if (!s) return;
    total++;
    const i = w * 7 + d;
    if (i > t.dayIndex) return;
    const date = shiftKey(ps.start, i);
    if (i < t.dayIndex || activeMinOn(date) >= s.min) due++;
    if (activeMinOn(date) >= s.min * 0.9) done++;
  }));
  return { done, due, total };
}
