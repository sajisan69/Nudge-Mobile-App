import { ACTIVITY, BURN_OPTIONS, kcalPerMin, kcalPerStep } from '../data/activities';
import { MEAL_TEMPLATES } from '../data/mealTemplates';
import type { Condition } from '../data/conditions';
import type { DayLog, Food, FoodTag, Goals, MealId, Nutrients, Profile } from '../types';
import { dayTotals, entryGrams, PLANNED_MEALS as MEALS, scale, sum } from './nutrition';
import { round } from '../lib/util';

/* ============ Energy balance & burn plan ============ */

export interface Energy {
  eaten: Nutrients;
  burned: number;          // net kcal from logged activity and steps
  activeMin: number;
  plannedBurn: number;     // net kcal the calorie target already assumes (your active-minutes goal)
  bonus: number;           // extra burn beyond the plan; added to today's budget
  budget: number;
  remaining: number;       // budget − eaten (negative = over)
  plannedLeftMin: number;  // active minutes still to do today
}

/** `plannedMin`: active minutes the calorie target already assumes today (the goal, or a program session). */
export function energy(p: Profile, g: Goals, d: DayLog, plannedMin = g.activeMin): Energy {
  const kg = p.weightKg;
  const eaten = dayTotals(d);
  let walkKcal = 0, walkMin = 0, otherKcal = 0, otherMin = 0;
  for (const a of d.activities) {
    if (ACTIVITY[a.type]?.stepsPerMin) { walkKcal += a.kcal; walkMin += a.minutes; } else { otherKcal += a.kcal; otherMin += a.minutes; }
  }
  // Steps from the phone include logged walks, so count whichever is larger.
  const stepKcal = d.steps * kcalPerStep(kg);
  const stepMin = d.steps / 100;
  const burned = otherKcal + Math.max(walkKcal, stepKcal);
  const activeMin = Math.round(otherMin + Math.max(walkMin, stepMin * 0.6)); // not every step is a brisk minute
  const plannedBurn = plannedMin * kcalPerMin(3.5, kg);
  const bonus = Math.max(0, burned - plannedBurn);
  const budget = g.kcal + bonus;
  return {
    eaten, burned, activeMin, plannedBurn, bonus, budget,
    remaining: budget - eaten.kcal,
    plannedLeftMin: Math.max(0, plannedMin - activeMin),
  };
}

export interface BurnOption { id: string; name: string; minutes: number }

/** How long each activity takes to burn `kcal` net calories. */
export function burnOptions(kcal: number, kg: number, lowImpact: boolean): BurnOption[] {
  return BURN_OPTIONS.map(id => ACTIVITY[id])
    .filter(a => !lowImpact || a.lowImpact)
    .map(a => ({ id: a.id, name: a.name, minutes: Math.max(1, Math.ceil(kcal / kcalPerMin(a.met, kg))) }));
}
export const stepsFor = (kcal: number, kg: number) => round(kcal / kcalPerStep(kg), 100);
export const walkMinutesFor = (kcal: number, kg: number) => Math.ceil(kcal / kcalPerMin(4.3, kg));

export interface BurnPlan {
  plannedLeftMin: number;   // still to do from the daily goal
  extraKcal: number;        // over budget, needs burning
  extraWalkMin: number;     // extra brisk-walk minutes to cover it
  totalWalkMin: number;
  options: BurnOption[];
  steps: number;
  status: 'done' | 'on_track' | 'over';
}

export function burnPlan(p: Profile, e: Energy, lowImpact: boolean): BurnPlan {
  const extraKcal = Math.max(0, Math.round(-e.remaining));
  const extraWalkMin = extraKcal ? walkMinutesFor(extraKcal, p.weightKg) : 0;
  return {
    plannedLeftMin: e.plannedLeftMin,
    extraKcal,
    extraWalkMin,
    totalWalkMin: e.plannedLeftMin + extraWalkMin,
    options: extraKcal ? burnOptions(extraKcal, p.weightKg, lowImpact) : [],
    steps: extraKcal ? stepsFor(extraKcal, p.weightKg) : 0,
    status: extraKcal ? 'over' : e.plannedLeftMin === 0 ? 'done' : 'on_track',
  };
}

/* ============ Food impact & warnings ============ */

export interface FoodFlag { level: 'avoid' | 'limit' | 'good' | 'info'; text: string }

const TAG_WORD: Partial<Record<FoodTag, string>> = {
  sweet: 'sugary', fried: 'fried', salty: 'high in salt', spicy: 'spicy', oily: 'oily', refined_carb: 'refined carbs',
  red_meat: 'red meat', caffeine: 'caffeine', processed: 'processed', purine: 'high in purines',
  high_fiber: 'high in fiber', high_protein: 'high in protein', whole_grain: 'whole grain', vegetable: 'vegetables', fruit: 'fruit', dairy: 'dairy',
};

/** Checks a food portion against the user's conditions and what's left of today's limits. */
export function foodFlags(food: Food, n: Nutrients, conds: Condition[], g: Goals, eatenToday: Nutrients): FoodFlag[] {
  const flags: FoodFlag[] = [];
  for (const c of conds) {
    const short = c.name.split(' (')[0].split(' /')[0];
    const avoid = food.tags.filter(t => c.avoid.includes(t));
    const limit = food.tags.filter(t => c.limit.includes(t));
    const prefer = food.tags.filter(t => c.prefer.includes(t));
    if (avoid.length) flags.push({ level: 'avoid', text: `Best avoided with ${short}: ${avoid.map(t => TAG_WORD[t]).join(', ')}.` });
    else if (limit.length) flags.push({ level: 'limit', text: `Keep small with ${short}: ${limit.map(t => TAG_WORD[t]).join(', ')}.` });
    else if (prefer.length) flags.push({ level: 'good', text: `Good choice for ${short}: ${prefer.map(t => TAG_WORD[t]).join(', ')}.` });
  }
  const after = (k: keyof Nutrients) => eatenToday[k] + n[k];
  if (after('sodium') > g.sodiumMax && n.sodium > 150)
    flags.push({ level: 'limit', text: `Takes you to ${Math.round(after('sodium'))} mg sodium, over your ${g.sodiumMax} mg limit.` });
  if (after('sugar') > g.sugarMax && n.sugar > 5 && food.tags.includes('sweet'))
    flags.push({ level: 'limit', text: `Takes you to ${Math.round(after('sugar'))} g sugar, over your ${g.sugarMax} g limit.` });
  if (n.protein >= 15) flags.push({ level: 'good', text: `${Math.round(n.protein)} g protein, ${Math.round((n.protein / g.protein) * 100)}% of your daily goal.` });
  if (n.fiber >= 5) flags.push({ level: 'good', text: `${Math.round(n.fiber)} g fiber, ${Math.round((n.fiber / g.fiber) * 100)}% of your daily goal.` });
  // Dedupe identical texts
  return flags.filter((f, i) => flags.findIndex(x => x.text === f.text) === i);
}

/* ============ Next meal suggestions ============ */

export function nextMeal(d: DayLog, h = new Date().getHours()): MealId | null {
  const logged = new Set(d.food.map(e => e.meal));
  const open = MEALS.filter(m => !logged.has(m.id) && !d.skipped.includes(m.id) && h <= m.by + 1);
  return open[0]?.id ?? null;
}

/** Calories to aim for at `meal`, sharing what's left of today across the meals still to come. */
export function mealTarget(meal: MealId, d: DayLog, remaining: number, extraSnacks: boolean) {
  const logged = new Set(d.food.map(e => e.meal));
  const idx = MEALS.findIndex(m => m.id === meal);
  if (idx < 0) return Math.min(200, Math.max(0, Math.round(remaining))); // midnight craving / other: keep it small
  const shares = (id: MealId) => (id === 'snacks' && extraSnacks ? 0.15 : MEALS.find(m => m.id === id)!.share);
  const upcoming = MEALS.slice(idx).filter(m => !logged.has(m.id) && !d.skipped.includes(m.id));
  const total = upcoming.reduce((s, m) => s + shares(m.id), 0) || 1;
  return Math.max(meal === 'snacks' ? 100 : 250, Math.round((remaining * shares(meal)) / total));
}

export interface Suggestion {
  id: string;
  name: string;
  items: { food: Food; portionId: string; qty: number; n: Nutrients }[];
  n: Nutrients;
  flags: number; // count of foods to limit for the user's conditions
}

export function suggestMeals(meal: MealId, targetKcal: number, proteinGap: number, conds: Condition[], foods: Record<string, Food>, count = 3): Suggestion[] {
  const avoidTags = new Set(conds.flatMap(c => c.avoid));
  const limitTags = new Set(conds.flatMap(c => c.limit));
  const out: (Suggestion & { score: number })[] = [];
  for (const t of MEAL_TEMPLATES.filter(t => t.meals.includes(meal))) {
    const base = t.items.map(([id, portionId, qty]) => ({ food: foods[id], portionId, qty })).filter(i => i.food);
    if (base.some(i => i.food.tags.some(tag => avoidTags.has(tag)))) continue;
    const baseKcal = sum(base.map(i => scale(i.food.per100, entryGrams(i.food, i.portionId, i.qty)))).kcal;
    // Scale portions toward the target (between 0.5× and 1.5×), in half-portion steps.
    const factor = Math.min(1.5, Math.max(0.5, targetKcal / baseKcal));
    const items = base.map(i => {
      const qty = Math.max(0.5, Math.round(i.qty * factor * 2) / 2);
      return { ...i, qty, n: scale(i.food.per100, entryGrams(i.food, i.portionId, qty)) };
    });
    const n = sum(items.map(i => i.n));
    const flags = items.filter(i => i.food.tags.some(tag => limitTags.has(tag))).length;
    const fit = Math.abs(n.kcal - targetKcal) / targetKcal;
    const proteinFit = proteinGap > 0 ? Math.min(1, n.protein / Math.max(10, proteinGap * 0.4)) : 0.5;
    const score = fit + flags * 0.2 - proteinFit * 0.25 - Math.min(n.fiber, 10) * 0.01;
    out.push({ id: t.id, name: t.name, items, n, flags, score });
  }
  return out.sort((a, b) => a.score - b.score).slice(0, count);
}

/* ============ Nüdge Score (daily) ============ */

export function dayScore(g: Goals, d: DayLog, e: Energy, overdueBills: number) {
  const ratio = e.eaten.kcal / (e.budget || 1);
  const kcalPts = e.eaten.kcal === 0 ? 0 : ratio <= 1.1 ? Math.min(1, ratio / 0.85) : Math.max(0, 1 - (ratio - 1.1) * 4);
  const mainMeals = new Set(d.food.filter(f => f.meal === 'breakfast' || f.meal === 'lunch' || f.meal === 'dinner').map(f => f.meal)).size;
  const parts = {
    food: Math.round(kcalPts * 20),
    protein: Math.round(Math.min(1, e.eaten.protein / g.protein) * 10),
    water: Math.round(Math.min(1, d.waterMl / g.waterMl) * 20),
    move: Math.round(Math.min(1, Math.max(e.activeMin / g.activeMin, d.steps / g.steps)) * 20),
    meals: Math.round((mainMeals / 3) * 15),
    sleep: d.sleepH ? Math.round(Math.min(1, d.sleepH / g.sleepH) * 5) : 0,
    money: Math.round(Math.max(0, 1 - overdueBills * 0.5) * 10),
  };
  return { total: Object.values(parts).reduce((a, b) => a + b, 0), parts };
}
