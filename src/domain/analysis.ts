/*
 * On-device analysis of the user's own logs. Nothing leaves the phone.
 *
 * 1. Daily notes ("acidity after dinner", "matha betha") become symptoms (data/symptoms).
 * 2. Each day gets factors worked out from what was logged: late dinner, fried food, short sleep, low water...
 * 3. For each symptom, compare how often it shows up on days WITH a factor vs days WITHOUT it.
 *    A link is reported only with enough days on both sides, and the wording says how sure it is.
 * 4. Foods get verdicts from the same comparison plus the user's health conditions.
 * 5. Trends: calories, protein, water, sleep and weight against goals.
 *
 * This finds patterns, not causes. The UI says so.
 */
import { SYMPTOMS, SYMPTOM, FINE_WORDS, type FactorId } from '../data/symptoms';
import { matchKeywords, normalize } from './recognize';
import { dayTotals, sum } from './nutrition';
import { userConditions } from './goals';
import { keyOf, lastNDays, shiftKey } from '../lib/util';
import type { DayLog, Food, FoodTag, Goals, MealId, Profile, SmokeSettings } from '../types';
import { limitOn } from './smoke';

const SYMPTOM_ENTRIES = SYMPTOMS.map(s => ({ key: s.id, keywords: s.keywords }));

/** Symptoms in a note, plus whether it says the day was fine. */
export function readNote(text: string) {
  const { found, negated } = matchKeywords(text, SYMPTOM_ENTRIES);
  const toks = ` ${normalize(text)} `;
  const fine = !found.length && FINE_WORDS.some(w => toks.includes(` ${normalize(w)} `));
  return { symptoms: found.map(h => h.id), matched: found, negated: negated.map(h => h.id), fine };
}

export const FACTOR_LABEL: Record<FactorId, { yes: string; no: string; short: string }> = {
  late_dinner: { yes: 'a late dinner (after 10 PM)', no: 'an earlier dinner', short: 'Late dinner' },
  fried: { yes: 'fried food', no: 'no fried food', short: 'Fried food' },
  spicy: { yes: 'spicy food', no: 'less spicy food', short: 'Spicy food' },
  sweet: { yes: 'sugar over your limit', no: 'sugar within limit', short: 'High sugar' },
  low_water: { yes: 'too little water', no: 'enough water', short: 'Low water' },
  short_sleep: { yes: 'under 6 hours of sleep', no: '6+ hours of sleep', short: 'Short sleep' },
  caffeine: { yes: 'a lot of tea/coffee, or late tea', no: 'less tea/coffee', short: 'Tea / coffee' },
  skipped_breakfast: { yes: 'no breakfast', no: 'breakfast', short: 'No breakfast' },
  low_activity: { yes: 'little movement', no: 'being active', short: 'Little activity' },
  high_sodium: { yes: 'salt over your limit', no: 'salt within limit', short: 'High salt' },
  red_meat: { yes: 'beef or mutton', no: 'no red meat', short: 'Red meat' },
  big_meal: { yes: 'one very big meal', no: 'normal-sized meals', short: 'Very big meal' },
  low_fiber: { yes: 'little fiber', no: 'enough fiber', short: 'Low fiber' },
  long_gap: { yes: 'only 1–2 meals all day', no: 'regular meals', short: 'Few meals' },
  fast_food: { yes: 'fast food or packaged food', no: 'home food', short: 'Fast food' },
  smoking: { yes: 'more cigarettes than usual', no: 'fewer cigarettes', short: 'More smoking' },
};

/** Food tags behind each food factor, used to judge which food is the likely trigger. */
const TRIGGER_TAGS: Partial<Record<FactorId, FoodTag[]>> = {
  fried: ['fried', 'oily'], spicy: ['spicy'], sweet: ['sweet'], caffeine: ['caffeine'], red_meat: ['red_meat'],
  fast_food: ['processed'], high_sodium: ['salty', 'processed'], big_meal: ['oily'],
};

/** Food-related factors also count from the day before (late dinner shows up as morning acidity). */
const CARRY: FactorId[] = ['late_dinner', 'fried', 'spicy', 'big_meal', 'fast_food', 'red_meat'];

type Factors = Partial<Record<FactorId, boolean | null>>;

interface Ctx { getDay: (k: string) => DayLog; foods: Record<string, Food>; goals: Goals; waterTracked: boolean; smokeFrom: string | null; smokeUsual: number }

function hourOn(at: number, date: string) {
  const d = new Date(at);
  const k = keyOf(d);
  if (k === date) return d.getHours();
  if (k === shiftKey(date, 1) && d.getHours() < 3) return 24 + d.getHours(); // just after midnight
  return null; // logged on another day: the time says nothing about when it was eaten
}

function factorsOf(d: DayLog, c: Ctx): Factors {
  const g = c.goals;
  const f: Factors = {};
  const hasFood = d.food.length > 0;
  const tagGrams = (t: FoodTag) => d.food.reduce((s, e) => s + (c.foods[e.foodId]?.tags.includes(t) ? e.grams : 0), 0);
  const has = (t: FoodTag) => d.food.some(e => c.foods[e.foodId]?.tags.includes(t));
  if (hasFood) {
    const n = dayTotals(d);
    const meals = new Set(d.food.map(e => e.meal));
    const dinnerHours = d.food.filter(e => e.meal === 'dinner').map(e => hourOn(e.at, d.date)).filter((h): h is number => h != null);
    f.late_dinner = meals.has('dinner') ? (dinnerHours.length ? Math.max(...dinnerHours) >= 22 : null) : null;
    f.fried = tagGrams('fried') >= 80;
    f.spicy = has('spicy');
    f.sweet = n.sugar > g.sugarMax;
    f.high_sodium = n.sodium > g.sodiumMax;
    f.red_meat = has('red_meat');
    f.fast_food = has('processed');
    const perMeal = (['breakfast', 'lunch', 'snacks', 'dinner', 'late', 'other'] as MealId[]).map(m => sum(d.food.filter(e => e.meal === m).map(e => e.n)).kcal);
    f.big_meal = Math.max(...perMeal) > g.kcal * 0.5;
    f.low_fiber = meals.size >= 2 ? n.fiber < g.fiber * 0.5 : null;
    f.long_gap = meals.size <= 2;
    f.skipped_breakfast = d.skipped.includes('breakfast') || !meals.has('breakfast');
    const caf = d.food.filter(e => c.foods[e.foodId]?.tags.includes('caffeine'));
    const cups = caf.reduce((s, e) => s + e.grams, 0) / 150;
    f.caffeine = cups >= 3 || caf.some(e => (hourOn(e.at, d.date) ?? 0) >= 18);
  } else if (d.skipped.includes('breakfast')) f.skipped_breakfast = true;
  f.low_water = c.waterTracked ? d.waterMl < g.waterMl * 0.6 : null;
  f.short_sleep = d.sleepH == null ? null : d.sleepH < 6;
  f.smoking = c.smokeFrom && d.date >= c.smokeFrom ? (d.cigs?.length ?? 0) > c.smokeUsual : null;
  const actMin = d.activities.reduce((s, a) => s + a.minutes, 0);
  f.low_activity = actMin || d.steps || hasFood ? actMin < 15 && d.steps < 4000 : null;
  return f;
}

export interface Link {
  symptom: string;
  factor: FactorId;
  /** Days the symptom showed up with the factor / days with the factor. */
  withF: [number, number];
  withoutF: [number, number];
  /** 1 = the factor was on the day before the symptom. */
  lag: 0 | 1;
  strength: 'likely' | 'possible';
}
const gap = (l: Link) => l.withF[0] / l.withF[1] - l.withoutF[0] / l.withoutF[1];
export interface Cleared { symptom: string; factor: FactorId; days: number }
export interface FoodVerdict { food: Food; verdict: 'good' | 'limit'; why: string; days: number; name?: string }
export interface Trend { id: string; tone: 'ok' | 'warn' | 'bad'; title: string; body: string }

export interface Analysis {
  windowDays: number;
  observed: number;           // days with a note or mood
  fineDays: number;
  counts: { id: string; days: number }[]; // symptoms by frequency
  links: Link[];
  cleared: Cleared[];
  foods: FoodVerdict[];
  trends: Trend[];
  /** What to log to get more out of the analysis, if anything. */
  needMore: string | null;
}

const isObserved = (d: DayLog) => d.note != null || d.mood != null || (d.symptoms?.length ?? 0) > 0;
const symptomsOf = (d: DayLog) => {
  const s = new Set(d.symptoms ?? []);
  if (d.mood != null && d.mood <= 1) s.add('low_mood');
  return s;
};

export function analyze(p: Profile, g: Goals, getDay: (k: string) => DayLog, foods: Record<string, Food>, windowDays = 60, today?: string, smoke?: SmokeSettings): Analysis {
  const keys = lastNDays(windowDays, today);
  const days = keys.map(getDay);
  const foodDays = days.filter(d => d.food.length > 0);
  const waterTracked = days.filter(d => d.waterMl > 0).length >= Math.max(3, foodDays.length / 3);
  // Cigarettes count from the first day any were logged; "more than usual" = above the median day.
  const smokeFrom = smoke?.on ? days.find(d => d.cigs?.length)?.date ?? null : null;
  const counts0 = smokeFrom ? days.filter(d => d.date >= smokeFrom).map(d => d.cigs?.length ?? 0).sort((a, b) => a - b) : [];
  const smokeUsual = counts0.length ? counts0[Math.floor(counts0.length / 2)] : 0;
  const c: Ctx = { getDay, foods, goals: g, waterTracked, smokeFrom, smokeUsual };

  // Factors per day, with food factors carried over from the previous day.
  const fac = new Map<string, Factors>();
  const raw = (k: string) => { if (!fac.has(k)) fac.set(k, factorsOf(getDay(k), c)); return fac.get(k)!; };
  /** The factor on the day itself (lag 0) or on the day before (lag 1, e.g. late dinner -> morning acidity). */
  const exposure = (k: string, f: FactorId, lag: 0 | 1) => raw(lag ? shiftKey(k, -1) : k)[f] ?? null;

  const obs = days.filter(isObserved);
  const symOf = new Map(obs.map(d => [d.date, symptomsOf(d)]));
  const counts = SYMPTOMS.map(s => ({ id: s.id, days: obs.filter(d => symOf.get(d.date)!.has(s.id)).length })).filter(x => x.days > 0).sort((a, b) => b.days - a.days);
  const fineDays = obs.filter(d => symOf.get(d.date)!.size === 0).length;

  const links: Link[] = [], cleared: Cleared[] = [];
  for (const { id, days: n } of counts) {
    if (n < 3) continue;
    for (const f of SYMPTOM[id].suspects) {
      let best: Link | null = null, flat: Cleared | null = null;
      for (const lag of (CARRY.includes(f) ? [0, 1] : [0]) as (0 | 1)[]) {
        let a = 0, b = 0, cc = 0, dd = 0;
        for (const d of obs) {
          const x = exposure(d.date, f, lag);
          if (x == null) continue;
          const s = symOf.get(d.date)!.has(id);
          if (x) { b++; if (s) a++; } else { dd++; if (s) cc++; }
        }
        if (b < 3 || dd < 2) continue;
        const pF = a / b, pN = cc / dd;
        if (a >= 2 && pF - pN >= 0.3) {
          const l: Link = { symptom: id, factor: f, lag, withF: [a, b], withoutF: [cc, dd], strength: b >= 6 && dd >= 4 && pF - pN >= 0.4 ? 'likely' : 'possible' };
          if (!best || gap(l) > gap(best)) best = l;
        } else if (b >= 4 && pF - pN <= 0.05) flat = { symptom: id, factor: f, days: b };
      }
      if (best) links.push(best); else if (flat) cleared.push(flat);
    }
  }
  links.sort((x, y) => Number(y.strength === 'likely') - Number(x.strength === 'likely') || gap(y) - gap(x));

  return {
    windowDays, observed: obs.length, fineDays, counts, links, cleared,
    foods: foodVerdicts(p, obs, symOf, foods, keys, getDay, counts),
    trends: [...trends(p, g, keys, getDay, waterTracked), ...smokeTrend(smoke, keys, getDay, smokeFrom)],
    needMore: obs.length < 7
      ? `Write how you feel on at least 7 days (good days too) so Nüdge can compare. ${obs.length ? `You have ${obs.length} so far.` : ''}`.trim()
      : fineDays < 2 ? 'Mark the good days too ("felt fine"), so Nüdge can see what\'s different on bad days.' : null,
  };
}

function foodVerdicts(p: Profile, obs: DayLog[], symOf: Map<string, Set<string>>, foods: Record<string, Food>, keys: string[], getDay: (k: string) => DayLog, counts: { id: string; days: number }[]): FoodVerdict[] {
  const out = new Map<string, FoodVerdict>();
  // How often each food (or food group: all styles of rui count as rui) was eaten.
  const groupOf = (f: Food) => f.group ?? f.id;
  const eatenDays = new Map<string, Set<string>>();
  const sample = new Map<string, Food>();
  const tagsOf = new Map<string, Set<FoodTag>>();
  const eatCount = new Map<string, number>();
  const styles = new Map<string, Set<string>>();
  for (const k of keys) for (const e of getDay(k).food) {
    const f = foods[e.foodId];
    if (!f) continue;
    const gk = groupOf(f);
    if (!eatenDays.has(gk)) { eatenDays.set(gk, new Set()); tagsOf.set(gk, new Set()); }
    eatenDays.get(gk)!.add(k);
    f.tags.forEach(t => tagsOf.get(gk)!.add(t));
    if (!styles.has(gk)) styles.set(gk, new Set());
    styles.get(gk)!.add(f.id);
    const key = `${gk}|${f.id}`;
    eatCount.set(key, (eatCount.get(key) ?? 0) + 1);
    const cur = sample.get(gk);
    if (!cur || (eatCount.get(`${gk}|${cur.id}`) ?? 0) < eatCount.get(key)!) sample.set(gk, f);
  }
  // One style eaten: name the dish ("Ilish bhaja"). Several: name the fish or meat ("Ilish").
  const label = (f: Food) => (f.groupName && (styles.get(f.group!)?.size ?? 0) > 1 ? f.groupName : f.name);
  const named = (v: FoodVerdict) => ({ ...v, name: label(v.food) });

  // 1. From the user's own notes: symptom rate on days with the food (or the day after) vs other days.
  //    Foods eaten on the same days are easy to confuse, so for each symptom the most plausible food
  //    (its tags match a known trigger) is kept and others that explain the same bad days are dropped.
  interface Cand { gk: string; id: string; lag: 0 | 1; a: number; n: number; c: number; m: number; gap: number; plausible: boolean; hit: Set<string> }
  const cands: Cand[] = [];
  for (const [gk, ds] of eatenDays) {
    const tags = tagsOf.get(gk)!;
    for (const lag of [0, 1] as const) {
      const ate = (d: DayLog) => ds.has(lag ? shiftKey(d.date, -1) : d.date);
      const withObs = obs.filter(ate), withoutObs = obs.filter(d => !ate(d));
      if (withObs.length < 3 || withoutObs.length < 3) continue;
      for (const { id, days } of counts) {
        if (days < 3) continue;
        const hitDays = withObs.filter(d => symOf.get(d.date)!.has(id));
        const c = withoutObs.filter(d => symOf.get(d.date)!.has(id)).length;
        const gap = hitDays.length / withObs.length - c / withoutObs.length;
        if (hitDays.length < 2 || gap < 0.3) continue;
        const plausible = SYMPTOM[id].suspects.some(f => (TRIGGER_TAGS[f] ?? []).some(t => tags.has(t)));
        cands.push({ gk, id, lag, a: hitDays.length, n: withObs.length, c, m: withoutObs.length, gap, plausible, hit: new Set(hitDays.map(d => d.date)) });
      }
    }
  }
  cands.sort((x, y) => Number(y.plausible) - Number(x.plausible) || y.gap - x.gap);
  const kept: Cand[] = [];
  for (const x of cands) {
    if (out.has(x.gk)) continue;
    const overlap = kept.filter(k => k.id === x.id).some(k => [...x.hit].filter(d => k.hit.has(d)).length >= x.hit.size * 0.7);
    if (overlap) continue;
    kept.push(x);
    const f = sample.get(x.gk)!;
    out.set(x.gk, { food: f, verdict: 'limit', days: eatenDays.get(x.gk)!.size, why: `${SYMPTOM[x.id].name} on ${x.a} of ${x.n} days ${x.lag ? 'after' : 'with'} ${label(f).toLowerCase()}, vs ${x.c} of ${x.m} other days.` });
  }
  const blamed = new Set(cands.map(x => x.gk));
  const bad = (d: DayLog) => symOf.get(d.date)!.size > 0;
  for (const [gk, ds] of eatenDays) {
    if (out.has(gk) || blamed.has(gk)) continue;
    const withObs = obs.filter(d => ds.has(d.date)), withoutObs = obs.filter(d => !ds.has(d.date));
    const a = withObs.filter(bad).length, c = withoutObs.filter(bad).length;
    if (withObs.length >= 4 && withoutObs.length >= 3 && c / withoutObs.length - a / withObs.length >= 0.3) {
      out.set(gk, { food: sample.get(gk)!, verdict: 'good', days: ds.size, why: `You felt fine on ${withObs.length - a} of ${withObs.length} days with it, more often than on other days.` });
    }
  }

  // 2. From the user's health conditions, for foods they actually eat often.
  const conds = userConditions(p);
  for (const [gk, ds] of eatenDays) {
    if (out.has(gk) || ds.size < 3) continue;
    const f = sample.get(gk)!;
    const tags = [...tagsOf.get(gk)!];
    const avoid = conds.find(cn => cn.avoid.some(t => tags.includes(t)));
    const limit = conds.find(cn => cn.limit.some(t => tags.includes(t)));
    const prefer = conds.find(cn => cn.prefer.some(t => tags.includes(t)));
    const cname = (x: { name: string }) => x.name.split(' (')[0].toLowerCase();
    if (avoid) out.set(gk, { food: f, verdict: 'limit', days: ds.size, why: `Best avoided with ${cname(avoid)}. You had it on ${ds.size} days.` });
    else if (limit) out.set(gk, { food: f, verdict: 'limit', days: ds.size, why: `Keep it small with ${cname(limit)}. You had it on ${ds.size} days.` });
    else if (prefer) out.set(gk, { food: f, verdict: 'good', days: ds.size, why: `Good for ${cname(prefer)}. Keep it up.` });
    else if (tags.includes('high_protein') && !tags.includes('fried') && !tags.includes('processed')) out.set(gk, { food: f, verdict: 'good', days: ds.size, why: 'A good protein source you eat often.' });
    else if (tags.includes('processed') || (tags.includes('fried') && ds.size >= 5)) out.set(gk, { food: f, verdict: 'limit', days: ds.size, why: `${tags.includes('processed') ? 'Packaged/fast food' : 'Fried'}, and you had it on ${ds.size} days. Try it less than twice a week.` });
    else if (tags.includes('vegetable') || tags.includes('fruit') || tags.includes('high_fiber')) out.set(gk, { food: f, verdict: 'good', days: ds.size, why: 'Adds fiber, which keeps you full and helps digestion.' });
  }
  return [...out.values()].map(named).sort((a, b) => b.days - a.days).slice(0, 12);
}

function trends(p: Profile, g: Goals, keys: string[], getDay: (k: string) => DayLog, waterTracked: boolean): Trend[] {
  const out: Trend[] = [];
  const recent = keys.slice(-14).map(getDay);
  const fd = recent.filter(d => d.food.length >= 2);
  if (fd.length >= 3) {
    const tot = fd.map(dayTotals);
    const avg = (f: (n: ReturnType<typeof dayTotals>) => number) => tot.reduce((s, n) => s + f(n), 0) / tot.length;
    const kcal = avg(n => n.kcal), prot = avg(n => n.protein), sugar = avg(n => n.sugar), sod = avg(n => n.sodium), fib = avg(n => n.fiber);
    const diff = (kcal - g.kcal) / g.kcal;
    out.push(Math.abs(diff) <= 0.1
      ? { id: 'kcal', tone: 'ok', title: 'Calories on target', body: `About ${Math.round(kcal)} kcal a day over ${fd.length} logged days, close to your ${g.kcal} goal.` }
      : diff > 0
        ? { id: 'kcal', tone: diff > 0.2 ? 'bad' : 'warn', title: `Eating ~${Math.round(kcal - g.kcal)} kcal over`, body: `You average ${Math.round(kcal)} kcal vs a ${g.kcal} goal. ${p.goal.type === 'lose' ? 'That cancels most of the deficit you need.' : 'Smaller rice portions are the easiest fix.'}` }
        : { id: 'kcal', tone: diff < -0.25 ? 'bad' : 'warn', title: `Eating ~${Math.round(g.kcal - kcal)} kcal under`, body: `You average ${Math.round(kcal)} kcal vs ${g.kcal}. ${diff < -0.25 ? 'Too little can slow you down and cost muscle. ' : ''}Or some meals aren't logged.` });
    if (prot < g.protein * 0.8) out.push({ id: 'protein', tone: 'warn', title: `Protein short by ~${Math.round(g.protein - prot)} g a day`, body: 'Add an egg at breakfast, or a piece of fish or chicken, or an extra bowl of dal.' });
    else out.push({ id: 'protein', tone: 'ok', title: 'Protein is good', body: `About ${Math.round(prot)} g a day (goal ${g.protein} g).` });
    if (sugar > g.sugarMax) out.push({ id: 'sugar', tone: sugar > g.sugarMax * 1.5 ? 'bad' : 'warn', title: 'Sugar is high', body: `About ${Math.round(sugar)} g a day; limit ${g.sugarMax} g. Sugar in cha adds up: 2 tsp × 3 cups is 30 g.` });
    if (sod > g.sodiumMax) out.push({ id: 'sodium', tone: 'warn', title: 'Salt is high', body: `About ${Math.round(sod)} mg sodium a day; limit ${g.sodiumMax} mg. Less extra salt on rice and fewer chips/chanachur.` });
    if (fib < g.fiber * 0.6) out.push({ id: 'fiber', tone: 'warn', title: 'Low fiber', body: `About ${Math.round(fib)} g a day; aim for ${g.fiber} g. Add shak, sabji, fruit, or atta ruti instead of some rice.` });
  }
  if (waterTracked) {
    const wd = recent.filter(d => d.waterMl > 0);
    const met = wd.filter(d => d.waterMl >= g.waterMl).length;
    if (wd.length >= 3) out.push(met / wd.length >= 0.7 ? { id: 'water', tone: 'ok', title: 'Water habit is strong', body: `Goal met on ${met} of ${wd.length} days.` } : { id: 'water', tone: 'warn', title: 'Water goal often missed', body: `Met on ${met} of ${wd.length} days. Turn on "water after each Salah" or shorter reminder gaps.` });
  }
  const sl = recent.filter(d => d.sleepH != null).map(d => d.sleepH!);
  if (sl.length >= 3) {
    const a = sl.reduce((x, y) => x + y, 0) / sl.length;
    out.push(a >= g.sleepH - 0.5 ? { id: 'sleep', tone: 'ok', title: 'Sleeping enough', body: `About ${a.toFixed(1)} h a night.` } : { id: 'sleep', tone: a < 6 ? 'bad' : 'warn', title: `Sleep is short: ${a.toFixed(1)} h`, body: `Aim for ${g.sleepH} h. Short sleep raises hunger and cravings the next day.` });
  }
  // Weight trend: least-squares slope over the window.
  const w = keys.map(getDay).filter(d => d.weightKg != null).map(d => ({ x: (new Date(d.date).getTime()) / 864e5, y: d.weightKg! }));
  if (w.length >= 2 && w.at(-1)!.x - w[0].x >= 7) {
    const mx = w.reduce((s, q) => s + q.x, 0) / w.length, my = w.reduce((s, q) => s + q.y, 0) / w.length;
    const slope = w.reduce((s, q) => s + (q.x - mx) * (q.y - my), 0) / (w.reduce((s, q) => s + (q.x - mx) ** 2, 0) || 1) * 7; // kg/week
    const pace = p.goal.type === 'lose' ? -p.goal.pace : p.goal.type === 'gain' ? p.goal.pace : 0;
    const s = `${slope > 0 ? '+' : ''}${slope.toFixed(2)} kg a week`;
    const onTrack = p.goal.type === 'maintain' ? Math.abs(slope) <= 0.15 : Math.sign(slope) === Math.sign(pace) && Math.abs(slope) >= Math.abs(pace) * 0.5 && Math.abs(slope) <= Math.abs(pace) * 1.6;
    out.push(onTrack ? { id: 'weight', tone: 'ok', title: 'Weight on track', body: `${s}, in line with your goal.` }
      : { id: 'weight', tone: 'warn', title: 'Weight off pace', body: `${s}; your goal is ${pace ? `${pace > 0 ? '+' : ''}${pace} kg a week` : 'to stay the same'}. ${Math.abs(slope) > 1 ? 'Changes this fast are usually water; keep weighing weekly.' : ''}`.trim() });
  }
  return out;
}

function smokeTrend(s: SmokeSettings | undefined, keys: string[], getDay: (k: string) => DayLog, from: string | null): Trend[] {
  if (!s?.on || !from) return [];
  const ks = keys.slice(-14).filter(k => k >= from);
  if (ks.length < 3) return [];
  const n = ks.map(k => getDay(k).cigs?.length ?? 0);
  const avg = n.reduce((a, b) => a + b, 0) / n.length;
  const kept = ks.filter((k, i) => n[i] <= limitOn(s, k)).length;
  const beaten = ks.reduce((a, k) => a + (getDay(k).resisted ?? 0), 0);
  const half = Math.floor(n.length / 2);
  const early = n.slice(0, half).reduce((a, b) => a + b, 0) / Math.max(1, half), late = n.slice(half).reduce((a, b) => a + b, 0) / Math.max(1, n.length - half);
  const dir = late < early - 0.4 ? ' and going down' : late > early + 0.4 ? ', going up lately' : '';
  return [{
    id: 'smoke', tone: kept / ks.length >= 0.8 ? 'ok' : kept / ks.length >= 0.5 ? 'warn' : 'bad',
    title: `Cigarettes: ${avg.toFixed(1)} a day${dir}`,
    body: `Within your limit on ${kept} of ${ks.length} days.${beaten ? ` ${beaten} cravings beaten.` : ''} That's about ৳${Math.round(avg * 30 * s.price).toLocaleString('en-IN')} a month.`,
  }];
}

/** Sentence for a link, e.g. "Acidity came on 5 of 6 days after a late dinner, vs 1 of 8 other days." */
export function linkText(l: Link) {
  return `${SYMPTOM[l.symptom].name} on ${l.withF[0]} of ${l.withF[1]} days ${l.lag ? 'after' : 'with'} ${FACTOR_LABEL[l.factor].yes}, vs ${l.withoutF[0]} of ${l.withoutF[1]} other days.`;
}
