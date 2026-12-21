import { FOODS } from '../data/foods';
import type { DayLog, Food, FoodEntry, MealId, Nutrients } from '../types';
import { normalize } from './recognize';

export const ZERO: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 };
export const NUTRIENT_KEYS = Object.keys(ZERO) as (keyof Nutrients)[];

export const scale = (per100: Nutrients, grams: number): Nutrients =>
  Object.fromEntries(NUTRIENT_KEYS.map(k => [k, (per100[k] * grams) / 100])) as unknown as Nutrients;

export const add = (a: Nutrients, b: Nutrients): Nutrients =>
  Object.fromEntries(NUTRIENT_KEYS.map(k => [k, a[k] + b[k]])) as unknown as Nutrients;

export const sum = (list: Nutrients[]) => list.reduce(add, ZERO);

export const entryGrams = (food: Food, portionId: string, qty: number) =>
  (food.portions.find(p => p.id === portionId)?.grams ?? food.portions[0].grams) * qty;

export const dayTotals = (d: DayLog) => sum(d.food.map(e => e.n));
export const mealTotals = (d: DayLog, meal: MealId) => sum(d.food.filter(e => e.meal === meal).map(e => e.n));
export const mealEntries = (d: DayLog, meal: MealId): FoodEntry[] => d.food.filter(e => e.meal === meal);

/** Share of calories from protein, carbs and fat. */
export function macroSplit(n: Nutrients) {
  const p = n.protein * 4, c = n.carbs * 4, f = n.fat * 9, t = p + c + f || 1;
  return { protein: p / t, carbs: c / t, fat: f / t };
}

export const MEALS: { id: MealId; label: string; by: number; share: number }[] = [
  { id: 'breakfast', label: 'Breakfast', by: 10, share: 0.25 },
  { id: 'lunch', label: 'Lunch', by: 15, share: 0.35 },
  { id: 'snacks', label: 'Snacks', by: 18, share: 0.1 },
  { id: 'dinner', label: 'Dinner', by: 22, share: 0.3 },
  // Extra slots: no planned share, so they never get a calorie target of their own.
  { id: 'late', label: 'Midnight craving', by: 27, share: 0 },
  { id: 'other', label: 'Other', by: 24, share: 0 },
];
export const MEAL_IDS = MEALS.map(m => m.id);
/** Breakfast, lunch, snacks, dinner: the slots the day plan is built around. */
export const PLANNED_MEALS = MEALS.filter(m => m.share > 0);
export const EXTRA_MEALS: MealId[] = ['late', 'other'];
export const MAIN_MEALS: MealId[] = ['breakfast', 'lunch', 'dinner'];
export const mealLabel = (id: MealId) => MEALS.find(m => m.id === id)!.label;

export function mealForNow(h = new Date().getHours()): MealId {
  return h < 4 || h >= 23 ? 'late' : h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 19 ? 'snacks' : 'dinner';
}

/** Words people type around a food name ("1 bati", "2 pcs", "ek plate") that aren't part of it. */
const QTY_WORDS = new Set([
  'pc', 'pcs', 'piece', 'pieces', 'pis', 'ta', 'ti', 'khan', 'tukra', 'bati', 'bowl', 'plate', 'cup', 'glass', 'gilas',
  'half', 'adha', 'ek', 'dui', 'tin', 'char', 'one', 'two', 'three', 'g', 'gm', 'gram', 'grams', 'x',
  'টা', 'টি', 'পিস', 'বাটি', 'প্লেট', 'কাপ', 'গ্লাস', 'এক', 'দুই', 'তিন', 'আধা',
]);
/**
 * Banglish is spelled many ways: bhaji / vaji, shorshe / sorshe, roshogolla / rosogolla.
 * Comparing a simplified sound-alike key as well catches these. Bangla script is left as is.
 */
export const soundKey = (s: string) => s
  .replace(/bh/g, 'v').replace(/ph/g, 'f').replace(/([kgcjtd])h/g, '$1').replace(/sh/g, 's')
  .replace(/z/g, 'j').replace(/y/g, 'i').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/([a-z])\1+/g, '$1');

const cleanQuery = (query: string) =>
  normalize(query).split(' ').filter(w => w && !/^[\d০-৯.½¼¾]+$/.test(w) && !QTY_WORDS.has(w)).join(' ');

/**
 * Search foods by English, Bangla or Banglish names. Quantities and portion words are ignored,
 * so "1 bati buter dal" finds Buter dal. Prefix and word matches rank first; for several words,
 * every word has to match somewhere in the food's names.
 */
export function searchFoods(query: string, foods: Food[]) {
  const q = cleanQuery(query) || normalize(query);
  if (!q) return foods;
  const words = q.split(' ');
  const qk = soundKey(q), wordKeys = words.map(soundKey);
  const scored: [Food, number][] = [];
  const rank = (nm: string, query: string) =>
    nm === query ? 100 : nm.startsWith(query) ? 80 : nm.split(/\s+/).some(w => w.startsWith(query)) ? 60 : nm.includes(query) ? 40 : 0;
  for (const f of foods) {
    const names = [f.name.toLowerCase(), f.bn, ...f.aliases];
    let best = 0;
    for (const nm of names) best = Math.max(best, rank(nm, q), rank(soundKey(nm), qk) - 5);
    if (!best && words.length > 1) {
      const tokens = names.join(' ').replace(/[()/&,]/g, ' ').split(/\s+/).filter(Boolean);
      const keys = tokens.map(soundKey);
      // Also accept Bangla possessives typed in Banglish: "ilisher", "hasher", "murgir".
      const stem = (w: string) => (w.length > 4 ? w.replace(/(er|r)$/, '') : w);
      const hits = words.filter((w, i) => tokens.some(t => t.startsWith(w) || t.startsWith(stem(w))) || keys.some(t => t.startsWith(wordKeys[i]) || t.startsWith(stem(wordKeys[i])))).length;
      if (hits === words.length) best = 30;
    }
    if (best) scored.push([f, best]);
  }
  return scored.sort((a, b) => b[1] - a[1]).map(([f]) => f);
}

export const ALL_FOODS = FOODS;
