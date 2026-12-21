import { CONDITION, type Condition } from '../data/conditions';
import type { ActivityLevel, GoalKey, Goals, Profile } from '../types';
import { clamp, round } from '../lib/util';

export const ACTIVITY_LEVELS: { id: ActivityLevel; label: string; sub: string; factor: number }[] = [
  { id: 'sedentary', label: 'Mostly sitting', sub: 'Study or desk work, little walking', factor: 1.2 },
  { id: 'light', label: 'Lightly active', sub: 'Some walking most days', factor: 1.375 },
  { id: 'moderate', label: 'Moderately active', sub: 'On your feet a lot, or exercise 3–5 days a week', factor: 1.55 },
  { id: 'active', label: 'Very active', sub: 'Physical work, or hard exercise most days', factor: 1.725 },
  { id: 'very_active', label: 'Athlete', sub: 'Heavy labour or training twice a day', factor: 1.9 },
];

export const GOAL_META: Record<GoalKey, { label: string; unit: string; step: number; min: number; max: number; kind: 'target' | 'limit' }> = {
  kcal: { label: 'Calories', unit: 'kcal', step: 50, min: 1000, max: 5000, kind: 'target' },
  protein: { label: 'Protein', unit: 'g', step: 5, min: 20, max: 300, kind: 'target' },
  carbs: { label: 'Carbohydrates', unit: 'g', step: 5, min: 50, max: 600, kind: 'target' },
  fat: { label: 'Fat', unit: 'g', step: 5, min: 20, max: 200, kind: 'target' },
  fiber: { label: 'Fiber', unit: 'g', step: 1, min: 10, max: 70, kind: 'target' },
  sugarMax: { label: 'Added sugar', unit: 'g', step: 5, min: 0, max: 150, kind: 'limit' },
  sodiumMax: { label: 'Sodium', unit: 'mg', step: 100, min: 500, max: 5000, kind: 'limit' },
  waterMl: { label: 'Water', unit: 'ml', step: 250, min: 500, max: 6000, kind: 'target' },
  steps: { label: 'Steps', unit: 'steps', step: 500, min: 1000, max: 30000, kind: 'target' },
  activeMin: { label: 'Active minutes', unit: 'min', step: 5, min: 5, max: 240, kind: 'target' },
  sleepH: { label: 'Sleep', unit: 'h', step: 0.5, min: 4, max: 12, kind: 'target' },
};

export const KCAL_PER_KG = 7700;

export function bmiInfo(p: Pick<Profile, 'heightCm' | 'weightKg'>) {
  const h = p.heightCm / 100;
  const bmi = p.weightKg / (h * h);
  // Asian cut-offs (WHO expert consultation, 2004), appropriate for Bangladeshi adults.
  const [cat, tone] =
    bmi < 18.5 ? ['Underweight', 'warn'] : bmi < 23 ? ['Healthy', 'ok'] : bmi < 27.5 ? ['Overweight', 'warn'] : ['Obese', 'bad'];
  return { bmi, cat, tone: tone as 'ok' | 'warn' | 'bad', min: round(18.5 * h * h), max: round(22.9 * h * h) };
}

export const userConditions = (p: Profile) => p.conditions.map(c => CONDITION[c.id]).filter(Boolean) as Condition[];

/** Combines the effects of all the user's conditions, taking the strictest value of each. */
export function combinedEffects(conds: Condition[]) {
  const e: Condition['effects'] = {};
  const minOf = (k: keyof Condition['effects']) => {
    const v = conds.map(c => c.effects[k]).filter((x): x is number => typeof x === 'number');
    return v.length ? Math.min(...v) : undefined;
  };
  const maxOf = (k: keyof Condition['effects']) => {
    const v = conds.map(c => c.effects[k]).filter((x): x is number => typeof x === 'number');
    return v.length ? Math.max(...v) : undefined;
  };
  e.carbPct = minOf('carbPct');
  e.sugarPct = minOf('sugarPct');
  e.sodiumMax = minOf('sodiumMax');
  e.proteinCapPerKg = minOf('proteinCapPerKg');
  e.stepsMax = minOf('stepsMax');
  e.fiberMin = maxOf('fiberMin');
  e.activeMin = maxOf('activeMin');
  e.sleepMin = maxOf('sleepMin');
  e.lowImpact = conds.some(c => c.effects.lowImpact);
  e.noDeficit = conds.some(c => c.effects.noDeficit);
  e.extraSnacks = conds.some(c => c.effects.extraSnacks);
  e.satFatNote = conds.some(c => c.effects.satFatNote);
  if (conds.some(c => c.effects.water === 'doctor')) e.water = 'doctor';
  return e;
}

/** Suggest a weight goal from BMI when the user hasn't chosen one. */
export function suggestedGoalType(p: Pick<Profile, 'heightCm' | 'weightKg'>) {
  const { bmi } = bmiInfo(p);
  return bmi >= 23 ? 'lose' : bmi < 18.5 ? 'gain' : 'maintain';
}

export interface Recommendation {
  goals: Goals;
  reasons: Record<GoalKey, string>;
  bmr: number;
  tdee: number;
  dailyChange: number; // kcal/day added (+) or removed (−) for the weight goal
  goalType: Profile['goal']['type'];
  notes: string[];
  effects: Condition['effects'];
  weeksToTarget: number | null;
}

export function recommend(p: Profile): Recommendation {
  const conds = userConditions(p);
  const eff = combinedEffects(conds);
  const notes: string[] = [];
  const { bmi } = bmiInfo(p);
  const h = p.heightCm / 100;
  const level = ACTIVITY_LEVELS.find(a => a.id === p.activity) ?? ACTIVITY_LEVELS[0];

  // Energy: Mifflin-St Jeor BMR × activity factor.
  const sexAdj = p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78;
  const bmr = round(10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + sexAdj);
  const tdee = round(bmr * level.factor);

  let goalType = p.goal.type;
  if (goalType === 'lose' && eff.noDeficit) {
    goalType = 'maintain';
    notes.push('Weight loss is paused because of your health situation. Calories are set to maintain your weight.');
  }
  if (goalType === 'lose' && p.age < 18) {
    goalType = 'maintain';
    notes.push('Under 18, Nüdge doesn\'t set a calorie deficit. Focus on activity and food quality instead.');
  }
  const pace = clamp(p.goal.pace || 0.5, 0.1, 1);
  let dailyChange = goalType === 'lose' ? -round((pace * KCAL_PER_KG) / 7) : goalType === 'gain' ? round(Math.min(500, (pace * KCAL_PER_KG) / 7)) : 0;
  const floor = Math.max(bmr, p.sex === 'male' ? 1500 : 1200);
  let kcal = round(tdee + dailyChange, 50);
  if (goalType === 'lose' && kcal < floor) {
    kcal = round(floor, 50);
    dailyChange = kcal - tdee;
    notes.push(`Your deficit is capped so you eat at least ${floor} kcal. Going lower makes you lose muscle and feel tired.`);
  }

  // Protein: g per kg of reference weight (weight at BMI 25 if above that).
  const refKg = bmi > 25 ? 25 * h * h : p.weightKg;
  let perKg = goalType === 'lose' ? 1.2 : ['active', 'very_active'].includes(p.activity) ? 1.3 : goalType === 'gain' ? 1.4 : 1.0;
  if (eff.proteinCapPerKg) perKg = Math.min(perKg, eff.proteinCapPerKg);
  let protein = round(refKg * perKg, 5);

  // Fat ~28% of calories (25% with cholesterol/heart), carbs fill the rest.
  const fatPct = eff.satFatNote ? 0.25 : 0.28;
  let fat = round((kcal * fatPct) / 9, 5);
  let carbs = round((kcal - protein * 4 - fat * 9) / 4, 5);
  if (eff.carbPct) {
    const cap = round((kcal * eff.carbPct) / 100 / 4, 5);
    if (carbs > cap) {
      const spare = (carbs - cap) * 4;
      carbs = cap;
      const fatRoom = Math.max(0, (kcal * 0.35) / 9 - fat);
      const addFat = Math.min(fatRoom, spare / 2 / 9);
      fat = round(fat + addFat, 5);
      if (!eff.proteinCapPerKg) protein = round(protein + (spare - addFat * 9) / 4, 5);
    }
  }

  const fiber = Math.round(Math.max(25, (kcal / 1000) * 14, eff.fiberMin ?? 0));
  const sugarPct = eff.sugarPct ?? 10;
  const sugarMax = round((kcal * sugarPct) / 100 / 4, 5);
  const sodiumMax = eff.sodiumMax ?? 2000;

  let waterMl: number;
  if (eff.water === 'doctor') waterMl = 1500;
  else {
    const extra = { sedentary: 0, light: 0, moderate: 250, active: 500, very_active: 750 }[p.activity];
    waterMl = clamp(round(p.weightKg * 35 + extra, 250), 1500, 4000);
  }

  let steps = goalType === 'lose' ? 10000 : 8000;
  if (p.age >= 60 || eff.lowImpact) steps = Math.min(steps, 7000);
  if (eff.stepsMax) steps = Math.min(steps, eff.stepsMax);
  let activeMin = Math.max(30, eff.activeMin ?? 0, goalType === 'lose' ? 45 : 0);
  if (p.age >= 65) activeMin = Math.min(activeMin, 30);
  const sleepH = Math.max(p.age < 18 ? 9 : p.age >= 65 ? 7.5 : 8, eff.sleepMin ?? 0);

  const realPace = +((Math.abs(dailyChange) * 7) / KCAL_PER_KG).toFixed(2);
  const condNames = (pred: (c: Condition) => unknown) => conds.filter(pred).map(c => c.name.split(' (')[0].split(' /')[0]).join(', ');
  const reasons: Record<GoalKey, string> = {
    kcal: `Your body burns about ${tdee.toLocaleString()} kcal a day (BMR ${bmr.toLocaleString()} × ${level.factor} for "${level.label.toLowerCase()}").` +
      (dailyChange < 0 ? ` ${Math.abs(dailyChange)} kcal less per day loses about ${realPace} kg a week.` : dailyChange > 0 ? ` ${dailyChange} kcal more per day gains about ${realPace} kg a week.` : ' This keeps your weight steady.'),
    protein: `${perKg} g per kg of ${bmi > 25 ? 'healthy reference ' : ''}body weight${goalType === 'lose' ? ', higher while losing weight to protect muscle' : ''}${eff.proteinCapPerKg ? `, capped for ${condNames(c => c.effects.proteinCapPerKg)}` : ''}.`,
    carbs: eff.carbPct ? `Capped at ${eff.carbPct}% of calories for ${condNames(c => c.effects.carbPct)}.` : 'The rest of your calories after protein and fat, about 50% of energy.',
    fat: `${Math.round(fatPct * 100)}% of calories${eff.satFatNote ? '. Kept lower for heart health' : ''}.`,
    fiber: eff.fiberMin ? `Raised for ${condNames(c => c.effects.fiberMin)}. Fiber slows sugar absorption and helps digestion.` : '14 g per 1,000 kcal. Most people in Bangladesh eat less than half of this.',
    sugarMax: `WHO advises keeping free sugar under ${sugarPct}% of calories${eff.sugarPct ? ` (stricter for ${condNames(c => c.effects.sugarPct)})` : ''}.`,
    sodiumMax: eff.sodiumMax ? `Lowered for ${condNames(c => c.effects.sodiumMax)}. That's about ¾ teaspoon of salt in total.` : 'WHO limit of 2,000 mg (one teaspoon of salt in total).',
    waterMl: eff.water === 'doctor' ? `With ${condNames(c => c.effects.water)}, your fluid limit should come from your doctor. Set it here.` : `35 ml per kg of body weight${p.activity !== 'sedentary' && p.activity !== 'light' ? ', plus extra for your activity' : ''}. Drink more on hot days.`,
    steps: eff.lowImpact || p.age >= 60 ? 'Kept moderate and gentle on your joints.' : goalType === 'lose' ? '10,000 steps supports weight loss.' : '8,000 steps a day is linked to a much lower health risk.',
    activeMin: eff.activeMin ? `Raised for ${condNames(c => c.effects.activeMin)}.` : goalType === 'lose' ? '45 minutes a day helps you lose weight.' : 'WHO recommends 150+ minutes a week, about 30 a day.',
    sleepH: eff.sleepMin ? `Raised for ${condNames(c => c.effects.sleepMin)}.` : p.age < 18 ? 'Teenagers need 8–10 hours.' : 'Adults need 7–9 hours.',
  };

  if (eff.water === 'doctor') notes.push('Your water goal is a placeholder. Set it to the fluid limit your doctor gave you.');
  if (eff.lowImpact) notes.push('Your activity plan uses low-impact options (walking, cycling, swimming) to protect your joints, back or heart.');

  let weeksToTarget: number | null = null;
  if (p.goal.targetKg && goalType !== 'maintain' && dailyChange) {
    const diff = p.goal.targetKg - p.weightKg;
    if ((diff < 0 && goalType === 'lose') || (diff > 0 && goalType === 'gain')) weeksToTarget = Math.ceil(Math.abs(diff * KCAL_PER_KG) / Math.abs(dailyChange * 7));
  }

  return {
    goals: { kcal, protein, carbs, fat, fiber, sugarMax, sodiumMax, waterMl, steps, activeMin, sleepH },
    reasons, bmr, tdee, dailyChange, goalType, notes, effects: eff, weeksToTarget,
  };
}

export const applyOverrides = (g: Goals, o: Partial<Goals>): Goals => ({ ...g, ...Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === 'number')) });
