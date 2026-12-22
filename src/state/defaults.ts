import { todayKey } from '../lib/util';
import type { DayLog, Profile, SalahSettings, Settings, UserData } from '../types';
import { defaultReminders } from '../domain/reminders';

export const emptyDay = (date: string): DayLog => ({
  date, food: [], activities: [], waterMl: 0, steps: 0, sleepH: null, mood: null, weightKg: null, skipped: [],
});

export const defaultSalah = (): SalahSettings => ({
  on: false, city: 'dhaka', asr: 'hanafi', remind: true, remindBefore: 0,
  prayers: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'],
  anchorWater: false, anchorWalk: false, track: true, ramadan: false,
});

export const defaultSettings = (p?: Profile | null): Settings => ({
  goalOverrides: {},
  reminders: defaultReminders(p),
  theme: 'dark',
  glassMl: 250,
  salah: defaultSalah(),
  program: null,
  health: { steps: false },
  deen: { daanGoal: 0, tasbih: 'subhanallah' },
  varsity: { on: false, days: [0, 1, 2, 3, 4], askTime: '08:00', start: '09:00', end: '16:00', waterEvery: 60, smokeEvery: 30 },
  study: { goalMin: 120, subjects: [], exams: [], remind: true, remindTime: '20:00' },
  routine: { classes: [], remindBefore: 10, askOff: true, askOffTime: '09:00', bedNudge: true },
  savings: [],
  moodCheck: { remind: true, times: ['13:30', '21:30'] },
  well: { screen: false, screenGoalMin: 180, sleepFromPhone: true, sleepFromHealth: false },
  lock: null,
  smoke: { on: false, limit: 5, cutDown: false, cutEveryDays: 14, cutFrom: todayKey(), price: 15, remind: true },
});

export const emptyUserData = (): UserData => ({
  profile: null, settings: defaultSettings(), days: {}, payments: [], loans: [], customFoods: [],
});

/** Fills in settings added in newer versions, so data saved by an older version still works. */
export function withDefaults(d: UserData): UserData {
  const base = defaultSettings(d.profile);
  const s = d.settings ?? base;
  return {
    ...d,
    settings: {
      ...base, ...s,
      reminders: { ...base.reminders, ...s.reminders },
      salah: { ...base.salah, ...s.salah },
      program: s.program ?? null,
      lock: s.lock ?? null,
      health: { ...base.health, ...s.health },
      smoke: { ...base.smoke, ...s.smoke },
      deen: { ...base.deen, ...s.deen },
      varsity: { ...base.varsity, ...s.varsity },
      study: { ...base.study, ...s.study },
      routine: { ...base.routine, ...s.routine },
      well: { ...base.well, ...s.well },
      moodCheck: { ...base.moodCheck, ...s.moodCheck },
    },
  };
}
