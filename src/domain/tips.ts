/*
 * Tips worked out from what the user actually logged: sleep, screen time, food, water, steps,
 * cigarettes, study and Salah, with class days compared against off days. Every tip says what
 * in the logs it is based on. Also the plan for an off day and the pressure check for a class day.
 */
import type { DayLog, Food, Goals, MealId, Profile, Settings } from '../types';
import { mealLabel } from './nutrition';
import { fromMin, lastNDays, parseKey, toMin } from '../lib/util';
import { energy, stepsFor, walkMinutesFor } from './plan';
import { kcalPerMin } from '../data/activities';
import { analyze, linkText } from './analysis';
import { dueList } from './finance';
import { goalFor, studiedMin, upcoming, EXAM_LABEL, countdown, fmtMin } from './study';
import { busyMinutes, classesOn, dayKind, firstClassTomorrow, gaps } from './routine';
import { limitOn } from './smoke';
import { PRAYER_NAME, prayerTimes } from './salah';
import { PRAYER_IDS } from './deen';
import type { PrayerId } from '../types';

export type TipArea = 'sleep' | 'screen' | 'food' | 'water' | 'move' | 'smoke' | 'study' | 'deen' | 'money' | 'health' | 'day';
export interface Tip {
  id: string;
  area: TipArea;
  tone: 'good' | 'warn' | 'bad' | 'info';
  title: string;
  /** What in the logs this is based on. */
  why: string;
  /** One concrete thing to do. */
  try?: string;
  url?: string;
  weight: number;
}

export interface TipInput {
  profile: Profile;
  goals: Goals;
  settings: Settings;
  getDay: (k: string) => DayLog;
  foods: Record<string, Food>;
  plannedMin: (k: string) => number;
  today: string;
  payments?: Parameters<typeof dueList>[0];
  loans?: Parameters<typeof dueList>[1];
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const r1 = (n: number) => Math.round(n * 10) / 10;
export const fmtH = (h: number) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} m` : ''}`; };
export const fmt12 = (hhmm: string | number) => {
  const m = typeof hhmm === 'number' ? ((Math.round(hhmm) % 1440) + 1440) % 1440 : toMin(hhmm);
  const h = Math.floor(m / 60), mm = m % 60;
  return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
/** Bedtimes after midnight count as later, not earlier. */
const bedMin = (t: string) => { const m = toMin(t); return m < 12 * 60 ? m + 1440 : m; };
const cigs = (d: DayLog) => d.cigs?.length ?? 0;
const tracked = (d: DayLog) => d.food.length > 0 || d.waterMl > 0 || d.steps > 0 || d.sleepH != null || cigs(d) > 0 || !!d.screen;

/** Bed-by time so the user gets their sleep goal before the first class (leaves 1 h to get ready and travel). */
export function bedBy(s: Settings, g: Goals, today: string) {
  const f = firstClassTomorrow(s, today);
  if (!f) return null;
  const wake = toMin(f.start) - 60;
  return { first: f, wake: fromMin(wake), bed: fromMin(((wake - Math.round(g.sleepH * 60)) % 1440 + 1440) % 1440) };
}

/** Usual wake time from logged sleep, or the end of quiet hours. */
function usualWake(s: Settings, days: DayLog[]) {
  const w = days.map(d => d.sleepWake).filter((x): x is string => !!x).map(toMin);
  return w.length >= 3 ? Math.round(avg(w)! / 5) * 5 : toMin(s.reminders.quietEnd);
}

/* ---------- Patterns over the last two weeks ---------- */

export function patternTips(x: TipInput): Tip[] {
  const { goals: g, settings: s, today } = x;
  const keys = lastNDays(15, today).slice(0, -1); // complete days only
  const days = keys.map(x.getDay).filter(tracked);
  const out: Tip[] = [];
  const add = (t: Omit<Tip, 'weight'> & { weight?: number }) => out.push({ weight: t.tone === 'bad' ? 3 : t.tone === 'warn' ? 2 : t.tone === 'info' ? 1 : 0.5, ...t });
  const kind = (d: DayLog) => dayKind(s, d, parseKey(d.date));
  const classD = days.filter(d => kind(d) === 'class'), offD = days.filter(d => kind(d) === 'off');
  const split = <T,>(f: (d: DayLog) => T | null) => {
    const a = classD.map(f).filter((v): v is T => v != null), b = offD.map(f).filter((v): v is T => v != null);
    return { cls: a, off: b, ok: a.length >= 2 && b.length >= 2 };
  };
  const bb = bedBy(s, g, today);

  // Sleep
  const nights = days.filter(d => d.sleepH != null && d.sleepH > 0);
  if (nights.length >= 3) {
    const a = avg(nights.map(d => d.sleepH!))!;
    if (a < g.sleepH - 0.5) {
      let ev = '';
      const short = nights.filter(d => d.sleepH! < 6), ok = nights.filter(d => d.sleepH! >= 6);
      if (s.smoke.on && short.length >= 2 && ok.length >= 2) {
        const cs = avg(short.map(cigs))!, co = avg(ok.map(cigs))!;
        if (cs - co >= 1) ev += ` After nights under 6 h you smoked ${r1(cs)} a day vs ${r1(co)}.`;
      }
      const fs = short.filter(d => d.food.length), fo = ok.filter(d => d.food.length);
      if (fs.length >= 2 && fo.length >= 2) {
        const ks = avg(fs.map(d => energy(x.profile, g, d).eaten.kcal))!, ko = avg(fo.map(d => energy(x.profile, g, d).eaten.kcal))!;
        if (ks - ko >= 200) ev += ` You ate about ${Math.round(ks - ko)} kcal more on those days.`;
      }
      add({ id: 'sleep-short', area: 'sleep', tone: a < 6 ? 'bad' : 'warn', title: `You sleep ${fmtH(a)} a night on average`,
        why: `${nights.length} nights logged; your goal is ${g.sleepH} h.${ev || ' Short sleep makes cravings and snacking stronger the next day.'}`,
        try: bb ? `First class tomorrow is ${fmt12(bb.first.start)}: be in bed by ${fmt12(bb.bed)}.` : 'Pick one bedtime and keep it, even on off days. Charge the phone away from the bed.', url: '/sleep' });
    } else add({ id: 'sleep-ok', area: 'sleep', tone: 'good', title: `Sleep is on track: ${fmtH(a)} a night`, why: `${nights.length} nights logged against a ${g.sleepH} h goal.`, url: '/sleep' });
    const beds = nights.map(d => d.sleepBed).filter((b): b is string => !!b).map(bedMin);
    if (beds.length >= 4 && Math.max(...beds) - Math.min(...beds) >= 150)
      add({ id: 'sleep-swing', area: 'sleep', tone: 'warn', title: `Your bedtime swings by ${fmtH((Math.max(...beds) - Math.min(...beds)) / 60)}`,
        why: `From ${fmt12(Math.min(...beds))} to ${fmt12(Math.max(...beds))} over ${beds.length} nights. An irregular bedtime makes early classes much harder.`,
        try: 'Keep bedtime within 30 minutes of the same time every night.', url: '/sleep' });
    const sl = split(d => (d.sleepH != null && d.sleepH > 0 ? d.sleepH : null));
    if (sl.ok && avg(sl.off)! - avg(sl.cls)! >= 1)
      add({ id: 'sleep-classdays', area: 'sleep', tone: 'info', title: 'You sleep much less before class days',
        why: `${fmtH(avg(sl.cls)!)} on class days vs ${fmtH(avg(sl.off)!)} on off days: catching up on off days doesn't fully repay it.`,
        try: bb ? `Bed by ${fmt12(bb.bed)} tonight.` : 'Move bedtime 30 minutes earlier on nights before classes.', url: '/sleep' });
  }

  // Screen time
  const sd = days.filter(d => d.screen);
  if (sd.length >= 3) {
    const a = avg(sd.map(d => d.screen!.min))!;
    const apps: Record<string, number> = {};
    for (const d of sd) for (const [n, m] of d.screen!.top) apps[n] = (apps[n] ?? 0) + m;
    const top = Object.entries(apps).sort((p, q) => q[1] - p[1])[0];
    if (a > s.well.screenGoalMin + 30)
      add({ id: 'screen-high', area: 'screen', tone: a > s.well.screenGoalMin * 1.5 ? 'bad' : 'warn', title: `${fmtMin(Math.round(a))} of screen time a day`,
        why: `Your goal is ${fmtMin(s.well.screenGoalMin)}.${top ? ` Most of it is ${top[0]} (about ${fmtMin(Math.round(top[1] / sd.length))} a day).` : ''}`,
        try: top ? `Set a daily limit on ${top[0]} in your phone's screen time settings (Settings → Screen time / Digital Wellbeing).` : 'Keep the phone in your bag during study blocks.', url: '/sleep' });
    else add({ id: 'screen-ok', area: 'screen', tone: 'good', title: `Screen time within your goal`, why: `${fmtMin(Math.round(a))} a day on average, goal ${fmtMin(s.well.screenGoalMin)}.`, url: '/sleep' });
    const late = avg(sd.map(d => d.screen!.late))!;
    if (late >= 30) {
      let ev = '';
      if (s.salah.on) {
        const lateDays = sd.filter(d => d.screen!.late >= 30).map(d => x.getDay(keys[keys.indexOf(d.date) + 1] ?? today));
        const missed = lateDays.filter(n => !(n.prayers ?? []).includes('fajr')).length;
        if (lateDays.length >= 2 && missed / lateDays.length >= 0.5) ev = ` After those nights you missed Fajr ${missed} of ${lateDays.length} times.`;
      }
      add({ id: 'screen-late', area: 'screen', tone: late >= 60 ? 'bad' : 'warn', title: `${fmtMin(Math.round(late))} on the phone after 11 PM`,
        why: `Average over ${sd.length} days. Late scrolling pushes sleep back and makes mornings harder.${ev}`,
        try: 'At bedtime put the phone on charge across the room and turn on Do not disturb.', url: '/sleep' });
    }
    const unl = avg(sd.map(d => d.screen!.unlocks))!;
    if (unl >= 100)
      add({ id: 'screen-unlocks', area: 'screen', tone: 'info', title: `You unlock your phone ~${Math.round(unl)} times a day`,
        why: 'Each check breaks focus for several minutes.', try: 'Turn off notifications for social apps; check them twice a day instead.', url: '/sleep' });
    const sc = split(d => d.screen?.min ?? null);
    if (sc.ok && avg(sc.off)! - avg(sc.cls)! >= 60)
      add({ id: 'screen-offdays', area: 'screen', tone: 'info', title: 'Off days are your heaviest phone days',
        why: `${fmtMin(Math.round(avg(sc.off)!))} on off days vs ${fmtMin(Math.round(avg(sc.cls)!))} on class days.`, try: 'Plan your off day (Nüdge makes one for you) so the phone fills less of it.', url: '/tips' });
  }

  // Water
  const wd = days.filter(d => d.waterMl > 0 || d.food.length > 0);
  if (wd.length >= 3) {
    const a = avg(wd.map(d => d.waterMl))!;
    const ws = split(d => (d.waterMl > 0 || d.food.length ? d.waterMl : null));
    if (ws.ok && avg(ws.off)! - avg(ws.cls)! >= 400)
      add({ id: 'water-class', area: 'water', tone: 'warn', title: 'You drink much less on class days',
        why: `${(avg(ws.cls)! / 1000).toFixed(1)} L on class days vs ${(avg(ws.off)! / 1000).toFixed(1)} L at home; goal ${(g.waterMl / 1000).toFixed(1)} L.`,
        try: 'Carry a 1 L bottle to varsity and refill it at lunch.' });
    else if (a < g.waterMl * 0.75)
      add({ id: 'water-low', area: 'water', tone: 'warn', title: `About ${(a / 1000).toFixed(1)} L of water a day`, why: `Goal is ${(g.waterMl / 1000).toFixed(1)} L. Low water shows up as headaches and tiredness in the afternoon.`, try: 'One glass after each Salah or meal covers most of it.' });
  }

  // Food
  const fd = days.filter(d => d.food.length > 0);
  if (fd.length >= 3) {
    const skippedBf = fd.filter(d => d.skipped.includes('breakfast') || !d.food.some(f => f.meal === 'breakfast'));
    if (skippedBf.length / fd.length >= 0.4) {
      const onClass = skippedBf.filter(d => kind(d) === 'class').length;
      const gastric = x.profile.conditions.some(c => c.id === 'gastric');
      add({ id: 'breakfast', area: 'food', tone: gastric ? 'bad' : 'warn', title: `No breakfast on ${skippedBf.length} of ${fd.length} days`,
        why: `${onClass ? `${onClass} of them were class days. ` : ''}${gastric ? 'With gastric problems an empty stomach sets off acidity.' : 'Skipping it usually means a much bigger lunch.'}`,
        try: 'If mornings are rushed: 2 boiled eggs and a banana, ready the night before.' });
    }
    const prot = avg(fd.map(d => energy(x.profile, g, d).eaten.protein))!;
    if (prot < g.protein * 0.75)
      add({ id: 'protein', area: 'food', tone: 'warn', title: `Protein is low: ${Math.round(prot)} g a day`, why: `Goal ${g.protein} g. Low protein leaves you hungry sooner.`, try: 'Add one of: 2 eggs, a bowl of dal, a piece of fish or chicken, or a cup of doi.', url: '/plan/food' });
    const over = fd.filter(d => { const e = energy(x.profile, g, d, x.plannedMin(d.date)); return e.remaining < -150; });
    if (over.length >= 3 && over.length / fd.length >= 0.35) {
      const byMeal: Record<string, number[]> = { breakfast: [], lunch: [], snacks: [], dinner: [], late: [], other: [] };
      for (const d of over) for (const m of Object.keys(byMeal)) byMeal[m].push(d.food.filter(f => f.meal === m).reduce((a, f) => a + f.n.kcal, 0));
      const big = Object.entries(byMeal).map(([m, v]) => [m, avg(v)!] as const).sort((p, q) => q[1] - p[1])[0];
      const bigName = mealLabel(big[0] as MealId).toLowerCase();
      add({ id: 'kcal-over', area: 'food', tone: 'warn', title: `Over your calories on ${over.length} of ${fd.length} days`,
        why: `On those days ${bigName} averaged ${Math.round(big[1])} kcal, your biggest meal.`, try: `Cut ${bigName} by a third: less rice or one less fried item. Keep the protein.`, url: '/plan/food' });
    }
    const lateDin = fd.filter(d => d.food.some(f => f.meal === 'dinner' && new Date(f.at).getHours() * 60 + new Date(f.at).getMinutes() >= 22 * 60 + 30));
    if (lateDin.length >= 3) {
      const acid = lateDin.filter(d => d.symptoms?.includes('acidity')).length;
      add({ id: 'late-dinner', area: 'food', tone: acid ? 'bad' : 'warn', title: `Dinner after 10:30 PM on ${lateDin.length} days`,
        why: acid ? `You noted acidity on ${acid} of those days.` : 'Eating late right before sleep disturbs sleep and causes acidity.', try: 'Eat dinner by 9:30 PM; if you are hungry later, have something light like muri or a banana.' });
    }
    const crave = fd.filter(d => d.food.some(f => f.meal === 'late'));
    if (crave.length >= 3) {
      const kc = avg(crave.map(d => d.food.filter(f => f.meal === 'late').reduce((t, f) => t + f.n.kcal, 0)))!;
      const short = crave.filter(d => d.sleepH != null && d.sleepH < 6).length;
      add({ id: 'late-craving', area: 'food', tone: kc >= 250 ? 'bad' : 'warn', title: `Midnight cravings on ${crave.length} of ${fd.length} days`,
        why: `About ${Math.round(kc)} kcal each time${short ? `, and ${short} of those nights you slept under 6 h` : ''}. Late eating is stored more easily and disturbs sleep.`,
        try: 'Eat a proper dinner with protein, brush your teeth after it, and keep muri, a banana or tea without sugar for when you really are hungry.' });
    }
    const sweet = fd.filter(d => energy(x.profile, g, d).eaten.sugar > g.sugarMax);
    if (sweet.length >= 3) {
      const byFood: Record<string, number> = {};
      for (const d of sweet) for (const f of d.food) byFood[f.foodId] = (byFood[f.foodId] ?? 0) + f.n.sugar;
      const top = Object.entries(byFood).sort((p, q) => q[1] - p[1])[0];
      const name = top ? x.foods[top[0]]?.name.split(' (')[0] : null;
      add({ id: 'sugar', area: 'food', tone: 'warn', title: `Too much sugar on ${sweet.length} days`, why: `${name ? `Mostly from ${name.toLowerCase()}. ` : ''}Limit is ${g.sugarMax} g a day.`, try: name ? `Have ${name.toLowerCase()} on two days a week only, or half the usual amount.` : 'Take tea with half the sugar.' });
    }
  }

  // Steps
  const st = days.filter(d => d.steps > 0);
  if (st.length >= 3) {
    const a = avg(st.map(d => d.steps))!;
    const ss = split(d => (d.steps > 0 ? d.steps : null));
    if (ss.ok && avg(ss.cls)! - avg(ss.off)! >= 2000)
      add({ id: 'steps-off', area: 'move', tone: 'warn', title: 'You barely move on off days',
        why: `${Math.round(avg(ss.off)!).toLocaleString()} steps on off days vs ${Math.round(avg(ss.cls)!).toLocaleString()} on class days.`, try: 'Put a 40-minute walk into your off-day plan (after Asr works well).' });
    else if (a < g.steps * 0.7)
      add({ id: 'steps-low', area: 'move', tone: 'warn', title: `${Math.round(a).toLocaleString()} steps a day`, why: `Goal ${g.steps.toLocaleString()}.`, try: 'Walk part of the way to varsity or home, and take stairs between classes.', url: '/plan/food' });
    else add({ id: 'steps-ok', area: 'move', tone: 'good', title: `Good walking: ${Math.round(a).toLocaleString()} steps a day`, why: `Goal ${g.steps.toLocaleString()}.` });
  }

  // Cigarettes
  if (s.smoke.on) {
    const sm = keys.map(x.getDay).filter(d => d.cigs !== undefined || tracked(d));
    const withC = sm.filter(d => d.cigs !== undefined);
    if (withC.length >= 3) {
      const a = avg(withC.map(cigs))!;
      const overN = withC.filter(d => cigs(d) > limitOn(s.smoke, d.date)).length;
      const hours: number[] = Array(24).fill(0);
      for (const d of withC) for (const t of d.cigs ?? []) hours[new Date(t).getHours()]++;
      const peak = hours.indexOf(Math.max(...hours));
      const cs = split(d => (d.cigs !== undefined ? cigs(d) : null));
      if (overN > 0)
        add({ id: 'smoke-over', area: 'smoke', tone: overN >= 3 ? 'bad' : 'warn', title: `Over your limit on ${overN} of ${withC.length} days`,
          why: `${r1(a)} cigarettes a day on average. Most often around ${fmt12(peak * 60)}.`, try: `Plan for ${fmt12(peak * 60)}: tea or a short walk instead, and keep your cigarettes at home.`, url: '/?smoke=1' });
      else add({ id: 'smoke-ok', area: 'smoke', tone: 'good', title: 'Within your cigarette limit every day', why: `${r1(a)} a day on average over ${withC.length} days. Keep going.` });
      if (cs.ok && Math.abs(avg(cs.cls)! - avg(cs.off)!) >= 1) {
        const more = avg(cs.cls)! > avg(cs.off)! ? 'class' : 'off';
        add({ id: 'smoke-days', area: 'smoke', tone: 'info', title: `You smoke more on ${more} days`,
          why: `${r1(avg(cs.cls)!)} a day on class days vs ${r1(avg(cs.off)!)} on off days.`,
          try: more === 'class' ? 'Between classes is when friends light up. Hold a tea or water and stay in the chat.' : 'Boredom is the trigger at home: keep your off day planned and step out for a walk.' });
      }
    }
  }

  // Study
  const ups = upcoming(s.study, today).filter(e => e.days <= 7);
  const week = lastNDays(7, today).map(x.getDay);
  for (const e of ups.slice(0, 2)) {
    const m = week.reduce((a, d) => a + (d.study ?? []).filter(z => z.subject.toLowerCase() === e.subject.toLowerCase()).reduce((b, z) => b + z.min, 0), 0);
    if (m < 60)
      add({ id: `exam-${e.id}`, area: 'study', tone: e.days <= 3 ? 'bad' : 'warn', title: `${e.subject} ${EXAM_LABEL[e.kind].toLowerCase()} ${countdown(e.days)}`,
        why: m ? `Only ${fmtMin(m)} of ${e.subject} logged this week.` : `No ${e.subject} study logged this week.`, try: `Two 25-minute blocks of ${e.subject} today.`, url: '/study' });
  }
  const sdays = days.filter(d => (d.study?.length ?? 0) > 0 || d.food.length > 0);
  if (sdays.length >= 4 && (s.study.exams.length || days.some(d => d.study?.length))) {
    const a = avg(sdays.map(studiedMin))!;
    if (a < s.study.goalMin * 0.6)
      add({ id: 'study-low', area: 'study', tone: 'warn', title: `${fmtMin(Math.round(a))} of study a day`, why: `Your goal is ${fmtMin(s.study.goalMin)}.`, try: 'Use the gaps between classes: one 25-minute review in each gap adds up fast.', url: '/study' });
  }

  // Salah
  if (s.salah.on) {
    const pd = days.filter(d => (d.prayers?.length ?? 0) > 0);
    if (pd.length >= 4) {
      const missed = PRAYER_IDS.map(id => [id, pd.filter(d => !(d.prayers ?? []).includes(id)).length] as [PrayerId, number]).sort((p, q) => q[1] - p[1]);
      const [id, n] = missed[0];
      if (n / pd.length >= 0.4)
        add({ id: 'salah-missed', area: 'deen', tone: 'warn', title: `${PRAYER_NAME[id]} is the one you miss most`, why: `Missed on ${n} of ${pd.length} days you tracked.`,
          try: id === 'fajr' ? 'Sleep earlier and put the alarm across the room. Wudu before bed helps too.' : `Turn on the ${PRAYER_NAME[id]} reminder and pray before starting anything else.`, url: '/deen' });
      else if (n === 0) add({ id: 'salah-ok', area: 'deen', tone: 'good', title: 'All five prayers, every day you tracked', why: `${pd.length} days. MashaAllah.`, url: '/deen' });
    }
  }

  // Symptom patterns from the analysis
  const an = analyze(x.profile, g, x.getDay, x.foods, 60, today, s.smoke.on ? s.smoke : undefined);
  for (const l of an.links.slice(0, 2))
    add({ id: `link-${l.symptom}-${l.factor}`, area: 'health', tone: l.strength === 'likely' ? 'bad' : 'warn', title: 'A pattern in how you feel', why: linkText(l), try: 'Try a week without it and see if it improves.', url: '/insights' });

  return out.sort((a, b) => b.weight - a.weight);
}

/** Bills due within a week (needs payments, so it's separate from the day logs). */
export function moneyTips(payments: Parameters<typeof dueList>[0], loans: Parameters<typeof dueList>[1], today: string): Tip[] {
  const d = dueList(payments, loans, today).filter(x => x.days <= 7);
  if (!d.length) return [];
  const total = d.reduce((a, x) => a + x.amount, 0);
  const late = d.filter(x => x.days < 0).length;
  return [{ id: 'money-due', area: 'money', tone: late ? 'bad' : 'info', weight: late ? 3 : 1, title: late ? `${late} payment${late > 1 ? 's' : ''} overdue` : `${d.length} payment${d.length > 1 ? 's' : ''} due this week`,
    why: `৳${Math.round(total).toLocaleString('en-IN')} in total: ${d.slice(0, 3).map(x => x.name).join(', ')}.`, try: 'Set the money aside today so it isn\'t spent on other things.', url: '/money' }];
}

/* ---------- Class day: how heavy is today? ---------- */

export interface Pressure { score: number; level: 'Light' | 'Moderate' | 'Heavy'; reasons: string[] }

export function pressure(x: TipInput): Pressure {
  const { settings: s, today } = x;
  const d = x.getDay(today);
  const cls = classesOn(s, parseKey(today).getDay());
  let score = 0;
  const reasons: string[] = [];
  const mins = busyMinutes(cls);
  if (cls.length) {
    score += Math.min(40, (mins / 60) * 8);
    reasons.push(`${cls.length} class${cls.length > 1 ? 'es' : ''}, ${fmtMin(mins)}`);
    if (toMin(cls[0].start) < 8 * 60 + 30) { score += 10; reasons.push(`first at ${fmt12(cls[0].start)}`); }
    if (cls.length >= 3 && gaps(cls).length === 0) { score += 5; reasons.push('back to back'); }
  }
  let ex = 0;
  for (const e of upcoming(s.study, today).filter(e => e.days <= 3)) {
    const base = [30, 25, 15, 10][e.days];
    ex += base * (e.kind === 'Mid' || e.kind === 'Final' ? 1.3 : e.kind === 'CT' || e.kind === 'Quiz' ? 1 : 0.8);
    reasons.push(`${e.subject} ${EXAM_LABEL[e.kind].toLowerCase()} ${countdown(e.days)}`);
  }
  score += Math.min(45, ex);
  if (d.sleepH != null && d.sleepH > 0) {
    if (d.sleepH < 6) { score += 15; reasons.push(`slept ${fmtH(d.sleepH)}`); } else if (d.sleepH < 7) score += 8;
  }
  if (goalFor(s.study, today) - studiedMin(d) > 60) score += 5;
  score = Math.round(Math.min(100, score));
  return { score, level: score < 35 ? 'Light' : score < 65 ? 'Moderate' : 'Heavy', reasons };
}

/** Tips for a class day: around the classes, the gaps and what's coming up. */
export function classDayTips(x: TipInput, mealIdea?: string): Tip[] {
  const { settings: s, goals: g, today } = x;
  const d = x.getDay(today);
  const cls = classesOn(s, parseKey(today).getDay());
  const out: Tip[] = [];
  const add = (t: Omit<Tip, 'weight' | 'area'> & { area?: TipArea; weight?: number }) => out.push({ area: 'day', weight: 1, ...t });
  const p = pressure(x);
  const past = lastNDays(15, today).slice(0, -1).map(x.getDay).filter(tracked);
  const classPast = past.filter(z => dayKind(s, z) === 'class'), offPast = past.filter(z => dayKind(s, z) === 'off');
  const exams = upcoming(s.study, today).filter(e => e.days <= 3);
  const gp = gaps(cls);

  if (cls.length && toMin(cls[0].start) <= 9 * 60 && !d.food.some(f => f.meal === 'breakfast'))
    add({ id: 'cd-breakfast', tone: 'info', area: 'food', title: `Eat before your ${fmt12(cls[0].start)} class`, why: 'An early class without breakfast means low focus by 11 and a huge lunch.', try: mealIdea ? `Quick option: ${mealIdea}.` : '2 roti with egg, or bread, banana and milk.' });
  if (exams.length) {
    const e = exams[0];
    const big = gp.sort((a, b) => b.min - a.min)[0];
    add({ id: 'cd-exam', tone: e.days <= 1 ? 'bad' : 'warn', area: 'study', title: `${e.subject} ${EXAM_LABEL[e.kind].toLowerCase()} ${countdown(e.days)}`,
      why: e.note ? `Syllabus: ${e.note}.` : 'Short, frequent reviews beat one long night.',
      try: big ? `Use the ${fmt12(big.from)}–${fmt12(big.to)} gap: ${Math.min(2, Math.floor(big.min / 30))} × 25 min of ${e.subject}.` : `Tonight: 2 × 25 min of ${e.subject}, then sleep on time.`, url: '/study' });
  }
  for (const gg of gp.slice(0, 1)) if (!exams.length && gg.min >= 60)
    add({ id: 'cd-gap', tone: 'info', title: `${fmtMin(gg.min)} free from ${fmt12(gg.from)}`, why: 'Long gaps disappear into the phone or the tea stall.', try: `Lunch${s.salah.on ? ', Dhuhr' : ''} and 25 minutes of reviewing today's lecture while it's fresh.` });
  if (d.sleepH != null && d.sleepH > 0 && d.sleepH < 6)
    add({ id: 'cd-tired', tone: 'warn', area: 'sleep', title: `Only ${fmtH(d.sleepH)} of sleep last night`, why: 'Expect a slump after lunch.', try: 'Keep lunch light (rice, dal, fish rather than biryani), have your last tea before 3 PM, and a 15-minute nap if you get a gap.' });
  const wc = classPast.filter(z => z.waterMl > 0).map(z => z.waterMl);
  if (wc.length >= 2 && avg(wc)! < g.waterMl * 0.7)
    add({ id: 'cd-water', tone: 'info', area: 'water', title: 'Take a water bottle', why: `On class days you drink about ${(avg(wc)! / 1000).toFixed(1)} L; your goal is ${(g.waterMl / 1000).toFixed(1)} L.`, try: 'A 1 L bottle, refilled at lunch, covers most of it.' });
  if (s.smoke.on && classPast.length >= 2 && offPast.length >= 2) {
    const c = avg(classPast.map(cigs))!, o = avg(offPast.map(cigs))!;
    if (c - o >= 1) {
      const hours: number[] = Array(24).fill(0);
      for (const z of classPast) for (const t of z.cigs ?? []) hours[new Date(t).getHours()]++;
      const peak = hours.indexOf(Math.max(...hours));
      add({ id: 'cd-smoke', tone: 'warn', area: 'smoke', title: 'Class days are your heavy smoking days', why: `${r1(c)} a day on class days vs ${r1(o)} on off days, mostly around ${fmt12(peak * 60)}.`, try: `Today's limit is ${limitOn(s.smoke, today)}. At ${fmt12(peak * 60)}, get a tea or walk to your next room instead.` });
    }
  }
  if (cls.length >= 3 && gp.length === 0)
    add({ id: 'cd-b2b', tone: 'info', area: 'move', title: 'Classes back to back', why: `${fmt12(cls[0].start)} to ${fmt12(cls[cls.length - 1].end)} without a break.`, try: 'Eat a banana or biscuits before, stand and stretch between classes, sip water.' });
  if (cls.length && toMin(cls[cls.length - 1].end) >= 16 * 60)
    add({ id: 'cd-late', tone: 'info', area: 'move', title: `Classes end at ${fmt12(cls[cls.length - 1].end)}`, why: 'Late days leave little time to move.', try: 'Walk part of the way home: 20 minutes is about 2,000 steps.' });
  if (p.level === 'Heavy')
    add({ id: 'cd-heavy', tone: 'warn', title: 'Heavy day: keep the evening simple', why: p.reasons.join(', ') + '.', try: 'Revise only what is due soonest, no new topics tonight, and protect your sleep.' });
  const bb = bedBy(s, g, today);
  if (bb) add({ id: 'cd-bed', tone: 'info', area: 'sleep', title: `Bed by ${fmt12(bb.bed)} tonight`, why: `Tomorrow's first class is ${fmt12(bb.first.start)}; that gives you ${g.sleepH} h.`, url: '/sleep' });
  return out;
}

/* ---------- Off day: a plan that makes it count ---------- */

export interface Block { at: number; end?: number; kind: 'meal' | 'study' | 'move' | 'salah' | 'rest' | 'chore' | 'sleep'; title: string; sub?: string }
export interface OffPlan { blocks: Block[]; studyMin: number; screenCap: number | null; tips: Tip[] }

const CHORES = [
  ['Laundry and ironing', 'Clothes for the week, done in one go.'],
  ['Meal prep for class days', 'Boil 6 eggs, cut fruit, keep muri and peanuts ready for the bag.'],
  ['Tidy your room and study table', 'A clear desk makes starting study easier.'],
  ['Plan next week', 'Check the routine, assignments and exams; add them to Nüdge.'],
  ['Call family', 'Ten minutes with home.'],
  ['Groceries and bazaar', 'Buy for the week: dal, eggs, vegetables, fruit.'],
  ['Clean up your phone and notes', 'Sort lecture photos and notes into folders.'],
] as const;

export function offDayPlan(x: TipInput): OffPlan {
  const { settings: s, goals: g, today } = x;
  const date = parseKey(today);
  const past = lastNDays(15, today).slice(0, -1).map(x.getDay);
  const d = x.getDay(today);
  const pt = s.salah.on ? prayerTimes(date, s.salah.city, s.salah.asr) : null;
  const nights = past.filter(z => z.sleepH != null && z.sleepH > 0).slice(-7);
  const debt = nights.reduce((a, z) => a + Math.max(0, g.sleepH - z.sleepH!), 0);
  const wake = Math.min(toMin('09:30'), usualWake(s, past) + (debt >= 3 ? 60 : 30));
  const exams = upcoming(s.study, today);
  const near = exams.find(e => e.days <= 7);
  const base = goalFor(s.study, today);
  const studyMin = Math.max(60, Math.min(360, Math.round((base * (near ? 2 : 1.5)) / 25) * 25));
  const subj = (() => {
    if (near) return near.subject;
    const m: Record<string, number> = {};
    for (const sub of s.study.subjects) m[sub] = 0;
    for (const z of past) for (const e of z.study ?? []) m[e.subject] = (m[e.subject] ?? 0) + e.min;
    const least = Object.entries(m).sort((a, b) => a[1] - b[1])[0];
    return least?.[0] ?? null;
  })();
  const blocks: Block[] = [];
  const studyBlock = (at: number, min: number, n: number) => {
    const inside = pt ? (['dhuhr', 'asr', 'maghrib'] as const).find(id => pt[id] > at && pt[id] < at + min) : undefined;
    blocks.push({ at, end: at + min, kind: 'study', title: `Study block ${n}${subj ? `: ${subj}` : ''}`, sub: `${Math.round(min / 30)} × 25 min with 5-min breaks${inside ? `. Pause for ${PRAYER_NAME[inside]} at ${fmt12(pt![inside])}` : ''}.` });
  };
  blocks.push({ at: wake, kind: 'rest', title: debt >= 3 ? 'Wake up (a little later today)' : 'Wake up', sub: debt >= 3 ? `You're ${fmtH(debt)} short on sleep this week. A lie-in helps, but more than an hour makes tomorrow harder.` : 'Same time as usual keeps tomorrow easy.' });
  const bf = wake + 30;
  blocks.push({ at: bf, kind: 'meal', title: 'Breakfast', sub: 'With protein: egg, dal or doi.' });
  const s1 = Math.min(100, Math.round(studyMin * 0.45 / 25) * 25 || 50);
  let t = bf + 45;
  studyBlock(t, s1, 1);
  t += s1 + 15;
  const chore = CHORES[date.getDate() % CHORES.length];
  const dues = dueList(x.payments ?? [], x.loans ?? [], today).filter(z => z.days <= 7);
  blocks.push({ at: t, end: t + 40, kind: 'chore', title: dues.length ? `Pay ${dues[0].name}` : chore[0], sub: dues.length ? `৳${Math.round(dues[0].amount).toLocaleString('en-IN')} due ${dues[0].days <= 0 ? 'now' : `in ${dues[0].days} day${dues[0].days > 1 ? 's' : ''}`}. Then: ${chore[0].toLowerCase()}.` : chore[1] });
  const lunch = Math.max(t + 60, toMin(s.reminders.meals.lunch) - 30);
  blocks.push({ at: lunch, kind: 'meal', title: 'Lunch', sub: 'A normal plate; off days are not cheat days.' });
  let left = studyMin - s1;
  const s2 = Math.min(100, Math.round(left * 0.6 / 25) * 25);
  let t2 = lunch + 75;
  if (s2 >= 25) { studyBlock(t2, s2, 2); left -= s2; t2 += s2 + 15; }
  const walkAt = Math.max(t2, pt ? pt.asr + 20 : toMin('17:00'));
  const prog = s.program ? x.plannedMin(today) : 0;
  blocks.push({ at: walkAt, end: walkAt + Math.max(40, prog), kind: 'move', title: `${Math.max(40, prog)}-minute walk`, sub: 'Outside if you can: daylight helps you sleep tonight.' });
  blocks.push({ at: walkAt + Math.max(40, prog) + 15, kind: 'rest', title: 'Free time', sub: 'Friends, family, a game or a show. Guilt-free: you earned it.' });
  const dinner = toMin(s.reminders.meals.dinner) - 30;
  if (left >= 25) { const t3 = Math.max(walkAt + 150, pt ? pt.maghrib + 30 : toMin('19:30')); studyBlock(Math.min(t3, dinner - left - 10), left, 3); }
  blocks.push({ at: dinner, kind: 'meal', title: 'Dinner', sub: 'Before 9:30 PM if you can.' });
  if (pt) for (const id of PRAYER_IDS) if (pt[id] >= wake) blocks.push({ at: pt[id], kind: 'salah', title: PRAYER_NAME[id] });
  const bb = bedBy(s, g, today);
  const bed = bb ? toMin(bb.bed) : toMin(s.reminders.sleep.bedtime);
  blocks.push({ at: bed < 12 * 60 ? bed + 1440 : bed, kind: 'sleep', title: `Bed by ${fmt12(bed)}`, sub: bb ? `First class tomorrow at ${fmt12(bb.first.start)}.` : `${g.sleepH} h of sleep sets up tomorrow.` });
  blocks.sort((a, b) => a.at - b.at);

  const offScreen = past.filter(z => z.screen && dayKind(s, z) === 'off').map(z => z.screen!.min);
  const screenCap = offScreen.length >= 2 ? Math.max(60, Math.min(s.well.screenGoalMin, Math.round((avg(offScreen)! - 30) / 15) * 15)) : null;
  const tips: Tip[] = [];
  if (screenCap) tips.push({ id: 'od-screen', area: 'screen', tone: 'info', weight: 1, title: `Keep the phone under ${fmtMin(screenCap)} today`, why: `Your off days average ${fmtMin(Math.round(avg(offScreen)!))} of screen time.`, try: 'Leave the phone in another room during study blocks.' });
  if (s.smoke.on) {
    const offC = past.filter(z => dayKind(s, z) === 'off' && z.cigs !== undefined).map(cigs);
    const clsC = past.filter(z => dayKind(s, z) === 'class' && z.cigs !== undefined).map(cigs);
    if (offC.length >= 2 && clsC.length >= 2 && avg(offC)! - avg(clsC)! >= 1)
      tips.push({ id: 'od-smoke', area: 'smoke', tone: 'warn', weight: 2, title: 'You smoke more when you\'re at home', why: `${r1(avg(offC)!)} on off days vs ${r1(avg(clsC)!)} on class days.`, try: 'Boredom is the trigger. Stick to the plan and step out for the walk when a craving hits.' });
  }
  if (near) tips.push({ id: 'od-exam', area: 'study', tone: near.days <= 2 ? 'bad' : 'warn', weight: 2, title: `${near.subject} ${EXAM_LABEL[near.kind].toLowerCase()} ${countdown(near.days)}`, why: `That's why today's study target is ${fmtMin(studyMin)}.`, url: '/study' });
  if (!d.food.some(f => f.meal === 'breakfast') && new Date().getHours() >= 11)
    tips.push({ id: 'od-late', area: 'food', tone: 'info', weight: 1, title: 'Late start? Shift the plan', why: 'The times are a guide.', try: 'Do the first study block after lunch instead and keep the walk.' });
  return { blocks, studyMin, screenCap, tips };
}

/* ---------- Right after logging food ---------- */

export interface MealTip { title: string; body: string; tone: 'ok' | 'info' | 'warn' }

/**
 * A tip for the moment food is logged, based on the time, how big the meal is (everything logged
 * for this meal in the last 90 minutes) and the day so far. Late heavy meals get a walk.
 */
export function afterMealTip(o: { profile: Profile; goals: Goals; settings: Settings; day: DayLog; meal: string; plannedMin: number; now?: Date }): MealTip {
  const { profile: p, goals: g, settings: s, day } = o;
  const now = o.now ?? new Date();
  const kg = p.weightKg;
  const e = energy(p, g, day, o.plannedMin);
  const recent = day.food.filter(f => f.meal === o.meal && now.getTime() - f.at < 90 * 60000);
  const mealKcal = Math.round(recent.reduce((a, f) => a + f.n.kcal, 0));
  const mealProt = Math.round(recent.reduce((a, f) => a + f.n.protein, 0));
  const mealCarb = recent.reduce((a, f) => a + f.n.carbs, 0);
  const over = Math.round(-e.remaining);
  const walkFor = (kcal: number) => Math.max(10, Math.min(60, Math.round(walkMinutesFor(kcal, kg) / 5) * 5));
  const steps = (min: number) => stepsFor(min * kcalPerMin(4.3, kg), kg).toLocaleString();
  const has = (id: string) => p.conditions.some(c => c.id === id);

  // Minutes until bed: tomorrow's first class decides it on class nights, otherwise the bedtime setting.
  const bb = bedBy(s, g, keyOfDay(day));
  const bed = bedMin(bb ? bb.bed : s.reminders.sleep.bedtime);
  let nowM = now.getHours() * 60 + now.getMinutes();
  if (nowM < 5 * 60) nowM += 1440;
  const toBed = bed - nowM;
  const time = fmt12(now.getHours() * 60 + now.getMinutes());

  if (mealKcal >= 350 && (toBed <= 150 || nowM >= 22 * 60 + 30)) {
    const w = Math.min(30, walkFor(Math.max(over, mealKcal * 0.3)));
    return {
      tone: 'warn', title: 'Heavy meal close to bedtime',
      body: `${mealKcal} kcal at ${time}${toBed > 0 ? `, about ${fmtH(toBed / 60)} before bed` : ''}. Food you don't burn before sleep is more likely stored as fat${has('gastric') ? ' and sets off acidity' : ''}. Walk ${w} min now (about ${steps(w)} steps) and wait 2 hours before lying down.`,
    };
  }
  if (over > 100) {
    const w = walkFor(over);
    return {
      tone: 'warn', title: `${over} kcal over for today`,
      body: w <= 45 ? `Balance it with a ${w}-min brisk walk (about ${steps(w)} steps). Next meal: half plate of rice, dal, vegetables and fish or egg.`
        : `A 45-min brisk walk (about ${steps(45)} steps) covers part of it. Keep the next meals light, but don't skip them.`,
    };
  }
  if ((has('diabetes') || has('prediabetes')) && mealCarb >= 75)
    return { tone: 'info', title: 'Walk after this meal', body: `${Math.round(mealCarb)} g of carbs. A 15-minute walk in the next half hour keeps blood sugar from spiking.` };
  if (mealKcal >= g.kcal * 0.45)
    return { tone: 'info', title: `Big ${o.meal}: ${Math.round((mealKcal / g.kcal) * 100)}% of your day`, body: `A 10–15 minute walk after it helps digestion. ${Math.max(0, Math.round(e.remaining))} kcal left for the rest of today: keep the next meal light.` };
  if ((o.meal === 'lunch' || o.meal === 'dinner') && mealKcal >= 300 && mealProt < 15)
    return { tone: 'info', title: 'Low on protein', body: `This ${o.meal} has only ${mealProt} g of protein. Next time add an egg, a piece of fish or chicken, or a few spoons of dal.` };
  if (nowM >= 23 * 60)
    return { tone: 'info', title: 'Late snack', body: 'Keep late snacks small and light: muri, a banana or a glass of milk. Brush and sleep within the hour.' };
  const protLeft = Math.max(0, Math.round(g.protein - e.eaten.protein));
  return { tone: 'ok', title: `${Math.max(0, Math.round(e.remaining))} kcal left today`, body: protLeft ? `${protLeft} g of protein still to go: plan an egg, fish, dal or doi.` : 'Protein goal reached today.' };
}

const keyOfDay = (d: DayLog) => d.date;
