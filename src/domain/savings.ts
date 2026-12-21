/*
 * Savings goals: how much is saved, how much to put aside each day / week / month
 * to reach the target by the deadline, and whether today's saving is done.
 */
import type { SavingFreq, SavingGoal, SavingKind, SavingPlace } from '../types';
import { daysBetween, keyOf, parseKey, shiftKey, todayKey } from '../lib/util';

export const SAVING_KIND: Record<SavingKind, { label: string; hint: string }> = {
  buy: { label: 'Buy something', hint: 'Phone, laptop, cycle, books…' },
  donate: { label: 'Donate', hint: 'Sadaqah, zakat, a cause you care about' },
  gift: { label: 'Gift', hint: 'For family, a friend, Eid' },
  emergency: { label: 'Emergency fund', hint: 'Money kept aside for bad days' },
  trip: { label: 'Trip', hint: 'Tour with friends, going home' },
  study: { label: 'Study', hint: 'Course fee, admission, exam fee' },
  other: { label: 'Other', hint: 'Anything else' },
};
export const SAVING_PLACE: Record<SavingPlace, string> = {
  cash: 'Cash at home', bank: 'Bank account', bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', dps: 'DPS / savings scheme', other: 'Other',
};
export const FREQ_LABEL: Record<SavingFreq, { per: string; every: string }> = {
  daily: { per: 'day', every: 'Daily' }, weekly: { per: 'week', every: 'Weekly' }, monthly: { per: 'month', every: 'Monthly' },
};

export const savedOf = (g: SavingGoal) => g.deposits.reduce((a, d) => a + d.amount, 0);

/** Start of the current period (today, this week from the goal's start weekday, or this month). */
function periodStart(g: SavingGoal, today: string) {
  if (g.freq === 'daily') return today;
  if (g.freq === 'weekly') return shiftKey(today, -(((daysBetween(g.start, today) % 7) + 7) % 7));
  return today.slice(0, 8) + '01';
}

export interface SavingStatus {
  saved: number; left: number; pct: number; daysLeft: number; periodsLeft: number;
  /** Amount to put aside each period from now, rounded up to ৳5. */
  per: number;
  /** Already put aside in the current period. */
  thisPeriod: number;
  /** This period's saving is done. */
  doneNow: boolean;
  overdue: boolean; reached: boolean;
  /** Saving streak in periods, ending now (or last period if this one isn't done yet). */
  streak: number;
}

export function savingStatus(g: SavingGoal, today = todayKey()): SavingStatus {
  const saved = savedOf(g);
  const left = Math.max(0, g.target - saved);
  const daysLeft = daysBetween(today, g.deadline) + 1; // today counts
  const periodsLeft = Math.max(1, g.freq === 'daily' ? daysLeft : g.freq === 'weekly' ? Math.ceil(daysLeft / 7) : monthsLeft(today, g.deadline));
  const ps = periodStart(g, today);
  const thisPeriod = g.deposits.filter(d => d.date >= ps && d.date <= today).reduce((a, d) => a + d.amount, 0);
  // The amount per period is worked out from what was left when this period began, so it does not shrink as you save today.
  const leftAtStart = Math.max(0, left + thisPeriod);
  const per = leftAtStart > 0 ? Math.ceil(leftAtStart / periodsLeft / 5) * 5 : 0;
  const reached = saved >= g.target;
  return {
    saved, left, pct: Math.min(1, saved / g.target), daysLeft, periodsLeft, per, thisPeriod,
    doneNow: reached || (per > 0 && thisPeriod >= per), overdue: !reached && daysLeft <= 0, reached, streak: streakOf(g, today),
  };
}

function monthsLeft(a: string, b: string) {
  const x = parseKey(a), y = parseKey(b);
  return (y.getFullYear() - x.getFullYear()) * 12 + (y.getMonth() - x.getMonth()) + 1;
}

function streakOf(g: SavingGoal, today: string) {
  const has = (from: string, to: string) => g.deposits.some(d => d.amount > 0 && d.date >= from && d.date <= to);
  let n = 0;
  let end = today;
  for (let i = 0; i < 400; i++) {
    const from = periodStart(g, end);
    if (from < g.start && n > 0) break;
    if (has(from, end)) n++;
    else if (i > 0) break; // the current period may still be open
    end = shiftKey(from, -1);
    if (end < g.start) break;
  }
  return n;
}

/** Deadline presets from a start date. */
export function deadlineFor(start: string, months: number) {
  const d = parseKey(start);
  d.setMonth(d.getMonth() + months);
  d.setDate(d.getDate() - 1);
  return keyOf(d);
}
