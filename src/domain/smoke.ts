/*
 * Cigarette organizer: a daily limit, spacing the allowed ones through the waking day,
 * an optional slow cut-down, and a pause-and-motivate step before going over.
 * Facts used in messages are the standard public-health ones (WHO / CDC quit timelines).
 */
import type { DayLog, Profile, SmokeSettings } from '../types';
import { daysBetween, fromMin, fmtTime, shiftKey, toMin } from '../lib/util';

export const cigsOf = (d: DayLog) => d.cigs ?? [];

/** The limit on `date`, after any cut-down steps. */
export function limitOn(s: SmokeSettings, date: string) {
  if (!s.cutDown) return s.limit;
  const steps = Math.floor(Math.max(0, daysBetween(s.cutFrom, date)) / Math.max(1, s.cutEveryDays));
  return Math.max(0, s.limit - steps);
}

/** When the next cigarette fits the plan: the waking time left, shared out evenly over the ones left. */
export function nextAllowed(s: SmokeSettings, d: DayLog, date: string, bedtime: string, now = new Date(), wake = '07:00') {
  const cigs = cigsOf(d), limit = limitOn(s, date);
  const left = limit - cigs.length;
  if (left <= 0) return { left: 0, limit, at: null as number | null, gapMin: 0 };
  const nowMin = now.getHours() * 60 + now.getMinutes();
  let bed = toMin(bedtime);
  if (bed < 12 * 60) bed += 24 * 60; // bedtime after midnight
  const last = cigs.length ? new Date(Math.max(...cigs)) : null;
  const lastMin = last ? last.getHours() * 60 + last.getMinutes() : null;
  // Gap that spreads the remaining ones until bedtime, at least 45 min, at most 4 h.
  const from = lastMin ?? nowMin;
  const gapMin = Math.round(Math.min(240, Math.max(45, (bed - from) / (left + (lastMin == null ? 0 : 0.5)))));
  let at = lastMin == null ? nowMin : lastMin + gapMin;
  // Never suggest one in sleeping hours: push it to wake-up time.
  const w = toMin(wake), b = toMin(bedtime), m = at % 1440;
  const asleep = b > w ? m >= b || m < w : m >= b && m < w;
  if (asleep && at > nowMin) at = (m < w ? at - m : at + (1440 - m)) + w;
  return { left, limit, at: at <= nowMin ? nowMin : at, gapMin };
}

export const minLabel = (m: number) => fmtTime(fromMin(Math.round(m) % 1440));

/** Typical hours the user smokes, from the last two weeks (for heads-up reminders). */
export function usualMinutes(getDay: (k: string) => DayLog, today: string) {
  const counts = new Map<number, number>();
  for (let i = 1; i <= 14; i++) for (const t of cigsOf(getDay(shiftKey(today, -i)))) {
    const d = new Date(t);
    const slot = d.getHours() * 2 + (d.getMinutes() >= 30 ? 1 : 0); // half-hour slots
    counts.set(slot, (counts.get(slot) ?? 0) + 1);
  }
  return [...counts.entries()].filter(([, n]) => n >= 4).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([slot]) => slot * 30).sort((a, b) => a - b);
}

const TIMELINE = [
  'Within 20 minutes of a cigarette, your heart rate and blood pressure start to settle.',
  'After 12 hours without smoking, the carbon monoxide in your blood drops back to normal.',
  'Within 2–12 weeks of cutting down, circulation improves and walking gets easier.',
  'Within 1–9 months, coughing and shortness of breath go down.',
  'One year smoke-free cuts your extra heart-attack risk roughly in half.',
];

const URGE = [
  'A craving peaks and fades in about 5 minutes. You only have to get through the next 5.',
  'Drink a full glass of cold water slowly. It gives your hands and mouth something to do.',
  'Breathe in for 4, hold for 4, out for 6. Do it five times; it\'s the same calm a cigarette promises.',
  'Walk somewhere for 5 minutes: to the roof, the shop, around the room.',
  'Chew something: chewing gum, a clove (lobongo), mouri or a few roasted chickpeas.',
  'Wash your face or brush your teeth. A fresh mouth makes a cigarette taste worse.',
];

/** Messages for the "about to smoke" pause, personalised with money and health. */
export function motivation(s: SmokeSettings, p: Profile | null, day: DayLog, monthCigs: number, seed = Date.now()) {
  const pick = <T,>(a: T[], k = 0) => a[Math.floor(seed / 60000 + k) % a.length];
  const conds = new Set(p?.conditions.map(c => c.id) ?? []);
  const why: string[] = [];
  if (conds.has('gastric')) why.push('Smoking loosens the valve at the top of your stomach, which makes acidity and heartburn worse.');
  if (conds.has('diabetes') || conds.has('prediabetes')) why.push('Smoking makes blood sugar harder to control and raises the risk of diabetes complications.');
  if (conds.has('hypertension')) why.push('Each cigarette raises your blood pressure for about 20–30 minutes.');
  if (conds.has('heart') || p?.familyHistory.includes('heart')) why.push('With heart disease in the picture, smoking is the single biggest risk you can change.');
  const money = Math.round(monthCigs * s.price);
  return {
    urge: [pick(URGE), pick(URGE, 3)].filter((x, i, a) => a.indexOf(x) === i),
    why: why.length ? why[Math.floor(seed / 60000) % why.length] : pick(TIMELINE, 1),
    money: money > 0 ? `${monthCigs} cigarettes in the last 30 days: ৳${money.toLocaleString('en-IN')}.` : null,
    resisted: day.resisted ?? 0,
  };
}

/** Short praise after a beaten craving. */
export const PRAISE = [
  'You beat that one. Each "no" makes the next craving weaker.',
  'Nice. That\'s money saved and your lungs say thanks.',
  'Craving beaten. You\'re in control, not the cigarette.',
  'Strong move. The habit gets quieter every time you do that.',
];

/** Pause-reminder text when the limit is used up and it's a usual smoking time. */
export function headsUp(limit: number, n: number) {
  return {
    title: n >= limit ? `You've had your ${limit} today` : 'Craving time',
    body: n >= limit
      ? 'This is usually when you smoke. It\'s the habit, not a need: it passes in about 5 minutes. Water, a short walk, or chewing gum.'
      : 'Usual smoking time. Can you push it back 15 minutes?',
  };
}
