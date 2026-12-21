import { sanitize } from './validate';
import { clearAllReminders } from '../lib/native';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import { ALL_FOODS, entryGrams, scale } from '../domain/nutrition';
import { applyOverrides, recommend, type Recommendation } from '../domain/goals';
import { ACTIVITY, kcalPerMin } from '../data/activities';
import { defaultReminders } from '../domain/reminders';
import { plannedMinutes } from '../domain/program';
import type { ActivityEntry, DayLog, Food, FoodEntry, Goals, Loan, MealId, Payment, Profile, Settings, User, UserData } from '../types';
import { emptyDay, emptyUserData, withDefaults } from './defaults';
import { todayKey, uid } from '../lib/util';
import { useToast } from './toast';

interface Store {
  status: 'loading' | 'guest' | 'ready';
  user: User | null;
  data: UserData;
  foods: Record<string, Food>;
  foodList: Food[];
  rec: Recommendation | null;
  goals: Goals | null;
  apiMode: 'local' | 'http';
  /** Active minutes planned for a date: today's program session, or the daily goal. */
  plannedMin(date: string): number;

  signup(name: string, email: string, password: string): Promise<void>;
  login(email: string, password: string): Promise<void>;
  logout(): Promise<void>;
  deleteAccount(): Promise<void>;

  saveProfile(p: Profile): void;
  updateSettings(fn: (s: Settings) => Settings): void;
  getDay(date: string): DayLog;
  updateDay(date: string, fn: (d: DayLog) => DayLog): void;
  addFood(date: string, meal: MealId, food: Food, portionId: string, qty: number): FoodEntry;
  updateFood(date: string, id: string, portionId: string, qty: number): void;
  removeFood(date: string, id: string): FoodEntry | undefined;
  restoreFood(date: string, entry: FoodEntry): void;
  addActivity(date: string, type: string, minutes: number): ActivityEntry;
  removeActivity(date: string, id: string): void;
  savePayment(p: Payment): void;
  deletePayment(id: string): void;
  saveLoan(l: Loan): void;
  deleteLoan(id: string): void;
  saveCustomFood(f: Food): void;
  deleteCustomFood(id: string): void;
  importData(d: UserData): void;
}

const Ctx = createContext<Store | null>(null);
/** Share of the ~5 MB browser storage in use (localStorage stores 2 bytes per character). */
function storageUsed() {
  let chars = 0;
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; chars += k.length + (localStorage.getItem(k)?.length ?? 0); }
  return (chars * 2) / (5 * 1024 * 1024);
}

export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
};
/** For screens that only render once a profile exists. */
export const usePlan = () => {
  const s = useStore();
  return { ...s, profile: s.data.profile!, rec: s.rec!, goals: s.goals! };
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [status, setStatus] = useState<Store['status']>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<UserData>(emptyUserData);
  const ref = useRef(data);

  const warned = useRef(false);
  const commit = useCallback((next: UserData, persist?: () => Promise<void>) => {
    const prev = ref.current;
    ref.current = next;
    setData(next);
    persist?.().then(() => {
      // Warn once per session when on-device storage is getting full.
      if (!warned.current && api.mode === 'local' && storageUsed() > 0.8) {
        warned.current = true;
        toast({ tone: 'warn', title: 'Storage almost full', body: 'Export a backup from the Me page. New entries may stop saving soon.' });
      }
    }).catch(e => {
      // Put the screen back the way it was, unless something newer has happened since.
      if (ref.current === next) { ref.current = prev; setData(prev); }
      toast({ tone: 'warn', title: 'Not saved', body: e instanceof ApiError ? e.message : 'Please try again.' });
    });
  }, [toast]);

  const enter = useCallback(async (u: User) => {
    const loaded = await api.loadData();
    let d: UserData;
    try { d = sanitize(loaded); } catch { d = withDefaults(loaded); }
    ref.current = d;
    setData(d);
    setUser(u);
    setStatus('ready');
  }, []);

  useEffect(() => {
    api.restore()
      .then(s => (s ? enter(s.user) : setStatus('guest')))
      .catch(() => setStatus('guest'));
  }, [enter]);

  // Theme
  useEffect(() => {
    document.documentElement.dataset.theme = data.settings.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', data.settings.theme === 'light' ? '#f5f5f2' : '#0b0c0e');
  }, [data.settings.theme]);

  const foods = useMemo(() => Object.fromEntries([...ALL_FOODS, ...data.customFoods].map(f => [f.id, f])), [data.customFoods]);
  const foodList = useMemo(() => [...data.customFoods, ...ALL_FOODS], [data.customFoods]);
  const rec = useMemo(() => (data.profile ? recommend(data.profile) : null), [data.profile]);
  const goals = useMemo(() => (rec ? applyOverrides(rec.goals, data.settings.goalOverrides) : null), [rec, data.settings.goalOverrides]);

  const getDay = useCallback((date: string) => ref.current.days[date] ?? emptyDay(date), []);

  const updateDay = useCallback((date: string, fn: (d: DayLog) => DayLog) => {
    const cur = ref.current;
    const day = fn(cur.days[date] ?? emptyDay(date));
    commit({ ...cur, days: { ...cur.days, [date]: day } }, () => api.saveDay(day));
  }, [commit]);

  const store: Store = {
    status, user, data, foods, foodList, rec, goals, apiMode: api.mode,
    plannedMin: (date: string) => (goals ? plannedMinutes(data.settings.program, date, goals) : 0),

    async signup(name, email, password) {
      const s = await api.signup({ name, email, password });
      await enter(s.user);
    },
    async login(email, password) {
      const s = await api.login({ email, password });
      await enter(s.user);
    },
    async logout() {
      await clearAllReminders(user?.id).catch(() => {});
      await api.logout();
      ref.current = emptyUserData();
      setData(ref.current);
      setUser(null);
      setStatus('guest');
    },
    async deleteAccount() {
      await clearAllReminders(user?.id).catch(() => {});
      await api.deleteAccount();
      ref.current = emptyUserData();
      setData(ref.current);
      setUser(null);
      setStatus('guest');
    },

    saveProfile(p) {
      const cur = ref.current;
      const first = !cur.profile;
      const prevIds = new Set(cur.profile?.conditions.map(c => c.id) ?? []);
      const changedConds = p.conditions.some(c => !prevIds.has(c.id)) || prevIds.size !== p.conditions.length;
      let settings = cur.settings;
      // Re-tune reminder defaults the first time, and when conditions change (keeps the user's custom ones).
      if (first || changedConds) {
        const d = defaultReminders(p);
        settings = { ...settings, reminders: first ? d : { ...settings.reminders, meals: { ...settings.reminders.meals, ...(p.conditions.some(c => c.id === 'gastric') ? { breakfast: d.meals.breakfast, lunch: d.meals.lunch, dinner: d.meals.dinner } : {}) }, postMealWalk: { ...settings.reminders.postMealWalk, on: d.postMealWalk.on || settings.reminders.postMealWalk.on }, snacks: { ...settings.reminders.snacks, on: d.snacks.on || settings.reminders.snacks.on } } };
      }
      // Log a weight change in today's diary too, for the weight trend.
      let days = cur.days;
      if (cur.profile && cur.profile.weightKg !== p.weightKg) {
        const t = todayKey();
        days = { ...days, [t]: { ...(days[t] ?? emptyDay(t)), weightKg: p.weightKg } };
        void api.saveDay(days[t]);
      }
      commit({ ...cur, profile: p, settings, days }, async () => {
        await api.saveProfile(p);
        if (settings !== cur.settings) await api.saveSettings(settings);
      });
    },

    updateSettings(fn) {
      const cur = ref.current;
      const s = fn(cur.settings);
      commit({ ...cur, settings: s }, () => api.saveSettings(s));
    },

    getDay,
    updateDay,

    addFood(date, meal, food, portionId, qty) {
      const grams = entryGrams(food, portionId, qty);
      const entry: FoodEntry = { id: uid(), foodId: food.id, meal, portionId, qty, grams, n: scale(food.per100, grams), at: Date.now() };
      updateDay(date, d => ({ ...d, food: [...d.food, entry], skipped: d.skipped.filter(m => m !== meal) }));
      return entry;
    },
    updateFood(date, id, portionId, qty) {
      updateDay(date, d => ({
        ...d,
        food: d.food.map(e => {
          if (e.id !== id) return e;
          const f = foods[e.foodId];
          if (!f) return e;
          const grams = entryGrams(f, portionId, qty);
          return { ...e, portionId, qty, grams, n: scale(f.per100, grams) };
        }),
      }));
    },
    removeFood(date, id) {
      const entry = getDay(date).food.find(e => e.id === id);
      updateDay(date, d => ({ ...d, food: d.food.filter(e => e.id !== id) }));
      return entry;
    },
    restoreFood(date, entry) {
      updateDay(date, d => ({ ...d, food: [...d.food, entry] }));
    },
    addActivity(date, type, minutes) {
      const kg = ref.current.profile?.weightKg ?? 60;
      const a = ACTIVITY[type];
      const entry: ActivityEntry = { id: uid(), type, minutes, kcal: Math.round(kcalPerMin(a?.met ?? 3.5, kg) * minutes), at: Date.now() };
      updateDay(date, d => ({ ...d, activities: [...d.activities, entry] }));
      return entry;
    },
    removeActivity(date, id) {
      updateDay(date, d => ({ ...d, activities: d.activities.filter(a => a.id !== id) }));
    },

    savePayment(p) {
      const cur = ref.current;
      const list = cur.payments.some(x => x.id === p.id) ? cur.payments.map(x => (x.id === p.id ? p : x)) : [...cur.payments, p];
      commit({ ...cur, payments: list }, () => api.savePayment(p));
    },
    deletePayment(id) {
      const cur = ref.current;
      commit({ ...cur, payments: cur.payments.filter(x => x.id !== id) }, () => api.deletePayment(id));
    },
    saveLoan(l) {
      const cur = ref.current;
      const list = cur.loans.some(x => x.id === l.id) ? cur.loans.map(x => (x.id === l.id ? l : x)) : [...cur.loans, l];
      commit({ ...cur, loans: list }, () => api.saveLoan(l));
    },
    deleteLoan(id) {
      const cur = ref.current;
      commit({ ...cur, loans: cur.loans.filter(x => x.id !== id) }, () => api.deleteLoan(id));
    },
    saveCustomFood(f) {
      const cur = ref.current;
      const list = cur.customFoods.some(x => x.id === f.id) ? cur.customFoods.map(x => (x.id === f.id ? f : x)) : [...cur.customFoods, f];
      commit({ ...cur, customFoods: list }, () => api.saveCustomFood(f));
    },
    deleteCustomFood(id) {
      const cur = ref.current;
      commit({ ...cur, customFoods: cur.customFoods.filter(x => x.id !== id) }, () => api.deleteCustomFood(id));
    },
    importData(raw) {
      const d = sanitize(raw);
      commit(d, async () => {
        if (d.profile) await api.saveProfile(d.profile);
        await api.saveSettings(d.settings);
        for (const day of Object.values(d.days)) await api.saveDay(day);
        for (const p of d.payments) await api.savePayment(p);
        for (const l of d.loans) await api.saveLoan(l);
        for (const f of d.customFoods) await api.saveCustomFood(f);
      });
    },
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
