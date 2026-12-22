/*
 * Checks a backup (or data loaded from storage) before the app uses it, so a damaged or
 * edited file can't crash the app. Bad pieces are dropped or reset to defaults; a file that
 * isn't a Nüdge backup at all is rejected.
 */
import type { DayLog, Food, Loan, MedKind, Payment, Profile, SavingGoal, UserData } from '../types';
import { defaultSettings, emptyDay, withDefaults } from './defaults';

const MED_KINDS = ['tablet', 'capsule', 'syrup', 'nasal', 'drops', 'inhaler', 'cream', 'injection', 'other'];
const MEAL_KEYS = ['breakfast', 'lunch', 'snacks', 'dinner', 'late', 'other'];

export class BackupError extends Error {}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const isDate = (v: unknown): v is string => typeof v === 'string' && DATE.test(v) && !Number.isNaN(Date.parse(v));
const num = (v: unknown, lo: number, hi: number, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback);
const str = (v: unknown, max: number, fallback = '') => (typeof v === 'string' ? v.slice(0, max) : fallback);
const arr = (v: unknown) => (Array.isArray(v) ? v : []);

/** Recursively shapes `value` like `template`: wrong types fall back to the template's value. */
function conform<T>(value: unknown, template: T): T {
  if (template === null || template === undefined) return (value ?? template) as T;
  if (Array.isArray(template)) {
    if (!Array.isArray(value)) return template;
    const sample = template[0];
    if (sample === undefined) return value.filter(x => ['string', 'number', 'boolean'].includes(typeof x) || isObj(x)).slice(0, 500) as T;
    return value.filter(x => typeof x === typeof sample).slice(0, 500) as T;
  }
  if (isObj(template)) {
    if (!isObj(value)) return template;
    const out: Obj = {};
    for (const [k, t] of Object.entries(template)) out[k] = k in value ? conform(value[k], t) : t;
    return out as T;
  }
  if (typeof template === 'number') return (typeof value === 'number' && Number.isFinite(value) ? value : template) as T;
  if (typeof template === 'string' && typeof value === 'string') {
    // Times and dates must stay valid, or reminders and plans would silently break.
    if (TIME.test(template)) return (TIME.test(value) ? value : template) as T;
    if (DATE.test(template)) return (isDate(value) ? value : template) as T;
    return value.slice(0, 2000) as T;
  }
  if (typeof value === typeof template) return value as T;
  return template;
}

const NUTRIENTS = ['kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium'] as const;
const nutrients = (v: unknown, max = 50_000) => Object.fromEntries(NUTRIENTS.map(k => [k, num(isObj(v) ? v[k] : 0, 0, max, 0)])) as unknown as Food['per100'];
const history = (v: unknown) => arr(v).filter(isObj).filter(h => isDate(h.due) && isDate(h.paidOn)).map(h => ({ due: h.due as string, paidOn: h.paidOn as string, amount: num(h.amount, 0, 1e9, 0) })).slice(-240);

function day(date: string, v: unknown): DayLog | null {
  if (!isObj(v) || !isDate(date)) return null;
  const d = emptyDay(date);
  const ids = (x: unknown) => typeof x === 'string' && x.length > 0 && x.length <= 64;
  return {
    ...d,
    food: arr(v.food).filter(isObj).filter(e => ids(e.id) && ids(e.foodId) && typeof e.grams === 'number' && e.grams > 0).map(e => ({
      id: e.id as string, foodId: e.foodId as string,
      meal: (MEAL_KEYS.includes(e.meal as string) ? e.meal : 'other') as DayLog['food'][number]['meal'],
      portionId: str(e.portionId, 32, 'g'), qty: num(e.qty, 0, 2000, 1), grams: num(e.grams, 0, 10_000, 0), n: nutrients(e.n, 20_000), at: num(e.at, 0, 1e14, 0),
    })).slice(0, 200),
    activities: arr(v.activities).filter(isObj).filter(a => ids(a.id) && ids(a.type)).map(a => ({ id: a.id as string, type: a.type as string, minutes: num(a.minutes, 0, 1440, 0), kcal: num(a.kcal, 0, 10_000, 0), at: num(a.at, 0, 1e14, 0) })).slice(0, 100),
    waterMl: num(v.waterMl, 0, 10_000, 0),
    steps: num(v.steps, 0, 150_000, 0),
    sleepH: v.sleepH == null ? null : num(v.sleepH, 0, 24, 0),
    mood: v.mood == null ? null : num(v.mood, 0, 4, 2),
    weightKg: v.weightKg == null ? null : num(v.weightKg, 20, 300, 60),
    skipped: arr(v.skipped).filter(m => ['breakfast', 'lunch', 'snacks', 'dinner'].includes(m as string)) as DayLog['skipped'],
    ...(v.stepsSource === 'health' ? { stepsSource: 'health' as const } : {}),
    ...(Array.isArray(v.prayers) ? { prayers: v.prayers.filter(p => ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(p as string)) as DayLog['prayers'] } : {}),
    ...(typeof v.note === 'string' ? { note: v.note.slice(0, 500) } : {}),
    ...(Array.isArray(v.symptoms) ? { symptoms: v.symptoms.filter(s => typeof s === 'string').slice(0, 20) as string[] } : {}),
    ...(Array.isArray(v.cigs) ? { cigs: v.cigs.filter(t => typeof t === 'number' && Number.isFinite(t)).slice(0, 100) as number[] } : {}),
    ...(typeof v.resisted === 'number' ? { resisted: num(v.resisted, 0, 1000, 0) } : {}),
    ...(typeof v.urgeAt === 'number' ? { urgeAt: num(v.urgeAt, 0, 1e14, 0) } : {}),
    ...(v.campus === 'on' || v.campus === 'off' ? { campus: v.campus } : {}),
    ...(v.dayType === 'class' || v.dayType === 'off' || v.dayType === 'busy' ? { dayType: v.dayType } : {}),
    ...(TIME.test(String(v.sleepBed)) ? { sleepBed: String(v.sleepBed) } : {}),
    ...(TIME.test(String(v.sleepWake)) ? { sleepWake: String(v.sleepWake) } : {}),
    ...(v.sleepSource === 'phone' || v.sleepSource === 'health' || v.sleepSource === 'manual' ? { sleepSource: v.sleepSource } : {}),
    ...(isObj(v.screen) ? { screen: {
      min: num(v.screen.min, 0, 1440, 0), late: num(v.screen.late, 0, 1440, 0), unlocks: num(v.screen.unlocks, 0, 5000, 0),
      top: arr(v.screen.top).filter(t => Array.isArray(t) && typeof t[0] === 'string' && typeof t[1] === 'number').map(t => [(t[0] as string).slice(0, 60), num(t[1], 0, 1440, 0)] as [string, number]).slice(0, 8),
      ...(Array.isArray(v.screen.hours) && v.screen.hours.length === 24 ? { hours: v.screen.hours.map(n => num(n, 0, 60, 0)) } : {}),
    } } : {}),
    ...(Array.isArray(v.study) ? { study: v.study.filter(isObj).filter(s => ids(s.id)).map(s => ({ id: s.id as string, subject: str(s.subject, 40, 'General'), min: num(s.min, 0, 1440, 0), at: num(s.at, 0, 1e14, 0) })).slice(0, 50) } : {}),
    ...(isObj(v.dhikr) ? { dhikr: Object.fromEntries(Object.entries(v.dhikr).filter(([k, n]) => k.length <= 40 && typeof n === 'number').slice(0, 20).map(([k, n]) => [k, num(n, 0, 1e6, 0)])) } : {}),
    ...(Array.isArray(v.checkins) ? { checkins: v.checkins.filter(isObj).map(c => ({ at: num(c.at, 0, 1e14, 0), mood: num(c.mood, 0, 4, 2),
      ...(Array.isArray(c.tags) ? { tags: c.tags.filter(t => typeof t === 'string').map(t => (t as string).slice(0, 24)).slice(0, 10) } : {}) })).slice(0, 30) } : {}),
    ...(Array.isArray(v.meds) ? { meds: v.meds.filter(isObj).filter(x => ids(x.id) && typeof x.name === 'string' && x.name.trim()).map(x => ({
      id: x.id as string, name: str(x.name, 60).trim(), kind: (MED_KINDS.includes(x.kind as string) ? x.kind : 'other') as MedKind,
      ...(typeof x.reason === 'string' && x.reason.trim() ? { reason: x.reason.slice(0, 80) } : {}),
      ...(typeof x.dose === 'string' && x.dose.trim() ? { dose: x.dose.slice(0, 40) } : {}),
      at: num(x.at, 0, 1e14, 0),
    })).slice(0, 50) } : {}),
    ...(Array.isArray(v.daan) ? { daan: v.daan.filter(isObj).filter(x => ids(x.id)).map(x => ({ id: x.id as string, amount: num(x.amount, 0, 1e9, 0), kind: str(x.kind, 40, 'Other'), note: str(x.note, 80), at: num(x.at, 0, 1e14, 0) })).slice(0, 100) } : {}),
  };
}

function profile(v: unknown): Profile | null {
  if (!isObj(v)) return null;
  const sex = ['male', 'female', 'other'].includes(v.sex as string) ? v.sex as Profile['sex'] : 'other';
  const activity = ['sedentary', 'light', 'moderate', 'active', 'very_active'].includes(v.activity as string) ? v.activity as Profile['activity'] : 'light';
  const g = isObj(v.goal) ? v.goal : {};
  return {
    name: str(v.name, 60, 'Friend').trim() || 'Friend',
    age: num(v.age, 13, 100, 22), sex, heightCm: num(v.heightCm, 120, 230, 165), weightKg: num(v.weightKg, 25, 250, 60), activity,
    goal: { type: ['lose', 'maintain', 'gain'].includes(g.type as string) ? g.type as Profile['goal']['type'] : 'maintain', pace: num(g.pace, 0, 1, 0.5), ...(typeof g.targetKg === 'number' ? { targetKg: num(g.targetKg, 25, 250, 60) } : {}) },
    conditions: arr(v.conditions).filter(isObj).filter(c => typeof c.id === 'string').map(c => ({ id: (c.id as string).slice(0, 40), source: c.source === 'recognized' ? 'recognized' as const : 'picked' as const, ...(typeof c.matched === 'string' ? { matched: c.matched.slice(0, 60) } : {}) })).slice(0, 30),
    familyHistory: arr(v.familyHistory).filter(x => typeof x === 'string').slice(0, 20) as string[],
    healthNotes: str(v.healthNotes, 2000),
    bodyAreas: arr(v.bodyAreas).filter(x => typeof x === 'string').slice(0, 20) as Profile['bodyAreas'],
    updatedAt: str(v.updatedAt, 40, new Date().toISOString()),
  };
}

const payment = (v: unknown): Payment | null => (!isObj(v) || typeof v.id !== 'string' || !isDate(v.due) ? null : {
  id: v.id.slice(0, 64), name: str(v.name, 60, 'Payment'), cat: str(v.cat, 40, 'other'), amount: num(v.amount, 0, 1e9, 0), due: v.due,
  day: num(v.day, 1, 31, 1), repeat: v.repeat === 'once' ? 'once' : 'monthly', paidAt: isDate(v.paidAt) ? v.paidAt : null, history: history(v.history),
});

const loan = (v: unknown): Loan | null => (!isObj(v) || typeof v.id !== 'string' || !isDate(v.nextDue) ? null : {
  id: v.id.slice(0, 64), name: str(v.name, 60, 'Loan'), total: num(v.total, 0, 1e10, 0), instalment: num(v.instalment, 0, 1e9, 0), paid: num(v.paid, 0, 1e10, 0),
  nextDue: v.nextDue, day: num(v.day, 1, 31, 1), history: history(v.history), ...(v.mode === 'once' ? { mode: 'once' as const } : {}),
});

function food(v: unknown): Food | null {
  if (!isObj(v) || typeof v.id !== 'string' || typeof v.name !== 'string') return null;
  const portions = arr(v.portions).filter(isObj).filter(p => typeof p.id === 'string').map(p => ({ id: (p.id as string).slice(0, 32), label: str(p.label, 40, 'portion'), grams: num(p.grams, 1, 5000, 100) })).slice(0, 10);
  if (!portions.length) portions.push({ id: 'g100', label: '100 g', grams: 100 });
  return {
    id: v.id.slice(0, 64), name: v.name.slice(0, 60), bn: str(v.bn, 60), aliases: arr(v.aliases).filter(x => typeof x === 'string').slice(0, 20) as string[],
    cat: 'My foods', per100: nutrients(v.per100, 10_000), portions, tags: arr(v.tags).filter(x => typeof x === 'string').slice(0, 20) as Food['tags'], source: 'Recipe', custom: true,
  };
}

/** Shapes any parsed JSON into safe UserData. Throws BackupError if it isn't a Nüdge backup. */
export function sanitize(raw: unknown): UserData {
  if (!isObj(raw) || !isObj(raw.days) || !isObj(raw.settings)) throw new BackupError('That file is not a Nüdge backup.');
  const p = raw.profile == null ? null : profile(raw.profile);
  const days: Record<string, DayLog> = {};
  for (const [k, v] of Object.entries(raw.days).slice(-3000)) { const d = day(k, v); if (d) days[k] = d; }
  const base = defaultSettings(p);
  const s = raw.settings as Obj;
  const settings = conform(s, base);
  // Fields whose default is null or an empty list need their own checks.
  settings.program = isObj(s.program) && typeof s.program.id === 'string' && isDate(s.program.start) ? { id: s.program.id.slice(0, 40), start: s.program.start, time: TIME.test(String(s.program.time)) ? String(s.program.time) : '17:30', remind: s.program.remind !== false } : null;
  settings.goalOverrides = isObj(s.goalOverrides) ? Object.fromEntries(Object.entries(s.goalOverrides).filter(([, n]) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n < 1e6)) : {};
  const rem = isObj(s.reminders) ? s.reminders : {};
  settings.reminders.custom = arr(rem.custom).filter(isObj).filter(c => typeof c.id === 'string' && TIME.test(String(c.time))).map(c => ({ id: (c.id as string).slice(0, 64), title: str(c.title, 60, 'Reminder'), time: String(c.time), days: arr(c.days).filter(n => typeof n === 'number' && n >= 0 && n <= 6) as number[], on: c.on !== false })).slice(0, 50);
  settings.reminders.snacks.times = settings.reminders.snacks.times.filter(t => TIME.test(t)).slice(0, 6);
  const study = isObj(s.study) ? s.study : {};
  settings.study.exams = arr(study.exams).filter(isObj).filter(e => typeof e.id === 'string' && isDate(e.date)).map(e => ({
    id: (e.id as string).slice(0, 64), kind: (['CT', 'Quiz', 'Mid', 'Final', 'Assignment', 'Lab', 'Presentation'].includes(e.kind as string) ? e.kind : 'CT') as 'CT', subject: str(e.subject, 40, 'Subject'), date: e.date as string,
    ...(TIME.test(String(e.time)) ? { time: String(e.time) } : {}), ...(typeof e.note === 'string' ? { note: e.note.slice(0, 80) } : {}), ...(e.done === true ? { done: true } : {}), ...(typeof e.marks === 'string' ? { marks: e.marks.slice(0, 12) } : {}),
  })).slice(0, 300);
  settings.study.subjects = arr(study.subjects).filter(x => typeof x === 'string').map(x => (x as string).slice(0, 40)).slice(0, 20);
  settings.moodCheck.times = arr(isObj(s.moodCheck) ? s.moodCheck.times : undefined).filter(t => TIME.test(String(t))).map(String).slice(0, 4);
  if (!isObj(s.moodCheck)) settings.moodCheck = { ...base.moodCheck };
  const KINDS = ['buy', 'donate', 'gift', 'emergency', 'trip', 'study', 'other'], PLACES = ['cash', 'bank', 'bkash', 'nagad', 'rocket', 'dps', 'other'];
  settings.savings = arr(s.savings).filter(isObj).filter(g => typeof g.id === 'string' && isDate(g.start) && isDate(g.deadline)).map(g => ({
    id: (g.id as string).slice(0, 64), kind: (KINDS.includes(g.kind as string) ? g.kind : 'other') as SavingGoal['kind'], title: str(g.title, 50, 'Savings').trim() || 'Savings',
    target: num(g.target, 1, 1e9, 1000), start: g.start as string, deadline: g.deadline as string,
    place: (PLACES.includes(g.place as string) ? g.place : 'cash') as SavingGoal['place'], ...(typeof g.placeNote === 'string' && g.placeNote ? { placeNote: g.placeNote.slice(0, 40) } : {}),
    freq: (['daily', 'weekly', 'monthly'].includes(g.freq as string) ? g.freq : 'daily') as SavingGoal['freq'], remind: g.remind === true, remindTime: TIME.test(String(g.remindTime)) ? String(g.remindTime) : '21:00',
    deposits: arr(g.deposits).filter(isObj).filter(x => typeof x.id === 'string' && isDate(x.date)).map(x => ({ id: (x.id as string).slice(0, 64), date: x.date as string, amount: num(x.amount, -1e9, 1e9, 0) })).slice(-2000),
    ...(g.done === true ? { done: true } : {}),
  })).slice(0, 50);
  const routine = isObj(s.routine) ? s.routine : {};
  settings.routine.classes = arr(routine.classes).filter(isObj).filter(c => typeof c.id === 'string' && TIME.test(String(c.start)) && TIME.test(String(c.end)) && typeof c.day === 'number' && c.day >= 0 && c.day <= 6).map(c => ({
    id: (c.id as string).slice(0, 64), day: Math.round(c.day as number), start: String(c.start), end: String(c.end), subject: str(c.subject, 40, 'Class'), ...(typeof c.room === 'string' && c.room ? { room: c.room.slice(0, 30) } : {}),
  })).slice(0, 100);
  settings.theme = settings.theme === 'light' ? 'light' : 'dark';
  settings.lock = isObj(s.lock) && typeof s.lock.hash === 'string' && typeof s.lock.salt === 'string' && s.lock.hash.startsWith('pin:')
    ? { hash: s.lock.hash.slice(0, 200), salt: s.lock.salt.slice(0, 100), afterMin: num(s.lock.afterMin, 0, 60, 1) } : null;
  return withDefaults({
    profile: p, settings, days,
    payments: arr(raw.payments).map(payment).filter((x): x is Payment => !!x).slice(0, 500),
    loans: arr(raw.loans).map(loan).filter((x): x is Loan => !!x).slice(0, 200),
    customFoods: arr(raw.customFoods).map(food).filter((x): x is Food => !!x).slice(0, 500),
  });
}

/** Parses a backup file's text. */
export function parseBackup(text: string): UserData {
  if (text.length > 20_000_000) throw new BackupError('That file is too big to be a Nüdge backup.');
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new BackupError('That file is not a Nüdge backup.'); }
  return sanitize(raw);
}
