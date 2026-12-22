import { readSteps, healthSupported, readSleep, sleepAuthorized } from '../lib/health';
import { readScreen, screenAccess, screenSupported } from '../lib/screentime';
import { limitOn, usualMinutes } from '../domain/smoke';
import { energy, mealTarget, suggestMeals } from '../domain/plan';
import { userConditions } from '../domain/goals';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Home, NotebookPen, Plus, Wallet, UserRound, LayoutGrid, Lightbulb, ChevronLeft, Utensils, Droplets, Footprints, Scale, Receipt, Pill, Smile } from 'lucide-react';
import { Wordmark, Sheet, Stepper, Button, TextInput, Field } from '../components/ui';
import { FoodSheet } from '../components/FoodSheet';
import { MedSheet } from '../components/MedSheet';
import { phoneStepsSupported, readPhoneSteps } from '../lib/stepsensor';
import { WaterSheet } from '../components/WaterSheet';
import { MoodSheet } from '../components/MoodSheet';
import { AppLock } from '../components/AppLock';
import { usePlan } from '../state/store';
import { useToast } from '../state/toast';
import { ACTIVITIES, ACTIVITY, kcalPerMin } from '../data/activities';
import { mealForNow } from '../domain/nutrition';
import { dueNotices } from '../domain/reminders';
import { emptyDay } from '../state/defaults';
import type { FoodEntry, MealId } from '../types';
import { cx, fromMin, keyOf, litres, num, todayKey } from '../lib/util';
import { isNative, onNotificationTap, replaceScheduled, showNow, type Note } from '../lib/native';

/* ---------- Sheets that any screen can open ---------- */
interface Sheets {
  openFood(date?: string, meal?: MealId, entry?: FoodEntry): void;
  openActivity(date?: string): void;
  openWeight(date?: string): void;
  openMeds(date?: string): void;
  openWater(date?: string): void;
  openMood(date?: string, mood?: number): void;
  addWater(date?: string, ml?: number): void;
}
const SheetCtx = createContext<Sheets | null>(null);
export const useSheets = () => useContext(SheetCtx)!;

type Open =
  | { kind: 'food'; date: string; meal: MealId; entry?: FoodEntry }
  | { kind: 'activity'; date: string }
  | { kind: 'weight'; date: string }
  | { kind: 'meds'; date: string }
  | { kind: 'water'; date: string }
  | { kind: 'mood'; date: string; mood?: number }
  | { kind: 'quick' }
  | null;

const NAV = [
  { to: '/', label: 'Today', icon: Home, end: true },
  { to: '/plan', label: 'Plan', icon: LayoutGrid },
  { to: '/tips', label: 'Tips', icon: Lightbulb },
  { to: '/diary', label: 'Diary', icon: NotebookPen },
];
/** Pages opened from the Plan hub: Plan stays highlighted and they get a back button. */
const PLAN_PAGES = ['/plan/', '/routine', '/study', '/sleep', '/deen', '/money', '/goals', '/insights', '/reminders', '/diary'];
const inPlan = (path: string) => path === '/plan' || PLAN_PAGES.some(p => path.startsWith(p));

/** Screen time and sleep (from phone use or Health Connect): on open, when the app comes back, and every 15 minutes. */
function useWellSync() {
  const latest = usePlan();
  const ref = useRef(latest);
  ref.current = latest;
  const w = latest.data.settings.well;
  const on = screenSupported && (w.screen || w.sleepFromPhone || w.sleepFromHealth);
  useEffect(() => {
    if (!on) return;
    let busy = false;
    const hhmm = (ms: number) => { const d = new Date(ms); return fromMin(d.getHours() * 60 + d.getMinutes()); };
    const sync = async () => {
      if (busy || document.visibilityState === 'hidden') return;
      busy = true;
      try {
        const store = ref.current;
        const ws = store.data.settings.well;
        const phone = (ws.screen || ws.sleepFromPhone) && (await screenAccess()) === 'granted' ? await readScreen(7).catch(() => []) : [];
        const hc = ws.sleepFromHealth && (await sleepAuthorized()) ? await readSleep(7).catch(() => ({} as Awaited<ReturnType<typeof readSleep>>)) : {};
        const byDate = new Map(phone.map(r => [r.date, r]));
        for (const k of new Set([...byDate.keys(), ...Object.keys(hc)])) {
          const d = store.getDay(k);
          const r = byDate.get(k);
          const patch: Partial<typeof d> = {};
          if (ws.screen && r && JSON.stringify(d.screen) !== JSON.stringify(r.screen) && (r.screen.min > 0 || d.screen)) patch.screen = r.screen;
          if (d.sleepSource !== 'manual') {
            const h = hc[k];
            const pick = h ? { src: 'health' as const, start: h.start, end: h.end, hours: h.hours }
              : ws.sleepFromPhone && r?.sleep ? { src: 'phone' as const, start: r.sleep.start, end: r.sleep.end, hours: (r.sleep.end - r.sleep.start) / 3.6e6 } : null;
            if (pick) {
              const hours = Math.round(pick.hours * 4) / 4;
              if (d.sleepH !== hours || d.sleepSource !== pick.src) Object.assign(patch, { sleepH: hours, sleepBed: hhmm(pick.start), sleepWake: hhmm(pick.end), sleepSource: pick.src });
            }
          }
          if (Object.keys(patch).length) store.updateDay(k, x => ({ ...x, ...patch }));
        }
      } catch { /* access removed: the Sleep page shows it */ }
      busy = false;
    };
    sync();
    const id = setInterval(sync, 15 * 60_000);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('nudge:well', sync);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', sync); window.removeEventListener('nudge:well', sync); };
  }, [on]);
}

/** Fills in steps from Health Connect: on open, when the app comes back, and every 5 minutes. */
function useStepSync() {
  const latest = usePlan();
  const ref = useRef(latest);
  ref.current = latest;
  const hc = latest.data.settings.health.steps && healthSupported;
  const phone = !!latest.data.settings.health.phone && phoneStepsSupported;
  const on = hc || phone;
  useEffect(() => {
    if (!on) return;
    let busy = false;
    const sync = async () => {
      if (busy || document.visibilityState === 'hidden') return;
      busy = true;
      try {
        // Health Connect and the phone's sensor both count the same walking: keep the higher number.
        const [a, b] = await Promise.all([hc ? readSteps(7).catch(() => ({})) : {}, phone ? readPhoneSteps().catch(() => ({})) : {}]) as Record<string, number>[];
        localStorage.setItem('nudge.hcToday', String(a[todayKey()] ?? 0));
        const steps: Record<string, number> = { ...a };
        for (const [k, n] of Object.entries(b)) steps[k] = Math.max(steps[k] ?? 0, n);
        const store = ref.current;
        for (const [k, n] of Object.entries(steps)) {
          const d = store.getDay(k);
          if (n > 0 && (d.steps !== n || d.stepsSource !== 'health')) store.updateDay(k, x => ({ ...x, steps: n, stepsSource: 'health' }));
        }
      } catch { /* permission removed or Health Connect missing: the settings card shows it */ }
      busy = false;
    };
    sync();
    const id = setInterval(sync, 5 * 60_000);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('nudge:steps', sync);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', sync); window.removeEventListener('nudge:steps', sync); };
  }, [on, hc, phone]);
}

export function Shell() {
  const store = usePlan();
  useStepSync();
  useWellSync();
  const toast = useToast();
  const navigate = useNavigate();
  const loc = useLocation();
  const sub = loc.pathname !== '/plan' && PLAN_PAGES.some(p => loc.pathname.startsWith(p));
  const back = () => ((window.history.state as { idx?: number } | null)?.idx ? navigate(-1) : navigate('/plan'));
  const [open, setOpen] = useState<Open>(null);
  const close = useCallback(() => setOpen(null), []);

  const sheets: Sheets = {
    openFood: (date = todayKey(), meal = mealForNow(), entry) => setOpen({ kind: 'food', date, meal, entry }),
    openActivity: (date = todayKey()) => setOpen({ kind: 'activity', date }),
    openWeight: (date = todayKey()) => setOpen({ kind: 'weight', date }),
    openMeds: (date = todayKey()) => setOpen({ kind: 'meds', date }),
    openWater: (date = todayKey()) => setOpen({ kind: 'water', date }),
    openMood: (date = todayKey(), mood) => setOpen({ kind: 'mood', date, mood }),
    addWater: (date = todayKey(), ml = store.data.settings.glassMl) => {
      const before = store.getDay(date).waterMl;
      const after = Math.max(0, before + ml);
      store.updateDay(date, d => ({ ...d, waterMl: after }));
      if (ml > 0) {
        const reached = before < store.goals.waterMl && after >= store.goals.waterMl;
        toast({ title: reached ? 'Water goal reached' : `+${ml} ml water`, body: `${litres(after)} of ${litres(store.goals.waterMl)} L today`, action: { label: 'Undo', run: () => store.updateDay(date, d => ({ ...d, waterMl: Math.max(0, d.waterMl - ml) })) } });
      }
    },
  };

  useReminderScheduler(toast, navigate);

  // Notification links like /?mood=1 open the mood check-in.
  useEffect(() => {
    const q = new URLSearchParams(loc.search);
    if (q.get('mood') !== '1') return;
    setOpen({ kind: 'mood', date: todayKey() });
    q.delete('mood');
    navigate({ pathname: loc.pathname, search: q.toString() ? `?${q}` : '' }, { replace: true });
  }, [loc.search, loc.pathname, navigate]);

  return (
    <AppLock>
    <SheetCtx.Provider value={sheets}>
      <div className="shell">
        <aside className="sidebar">
          <div className="brand"><Wordmark /></div>
          <button className="btn primary block" style={{ marginBottom: 12 }} onClick={() => setOpen({ kind: 'quick' })}><Plus size={17} /> Log something</button>
          {NAV.map(n => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('side-link', (n.to === '/plan' ? inPlan(loc.pathname) && !loc.pathname.startsWith('/diary') : isActive) && 'active')}>
              <n.icon size={18} /> {n.label}
            </NavLink>
          ))}
          <div className="side-foot">
            <NavLink to="/me" className={({ isActive }) => cx('side-link', isActive && 'active')}>
              <span className="avatar" style={{ width: 28, height: 28, borderRadius: 8, fontSize: 13 }}>{(store.profile.name || store.user?.name || '?')[0].toUpperCase()}</span>
              <span className="ellipsis">{store.profile.name || store.user?.name}</span>
            </NavLink>
          </div>
        </aside>

        <main className="main">
          {sub && <button className="back-bar" onClick={back}><ChevronLeft size={18} /> Plan</button>}
          <Outlet />
        </main>

        <nav className="bottom-nav" aria-label="Main">
          <NavLink to="/" end className={({ isActive }) => cx('nav-item', isActive && 'active')}><Home size={21} />Today</NavLink>
          <NavLink to="/plan" className={() => cx('nav-item', inPlan(loc.pathname) && 'active')}><LayoutGrid size={21} />Plan</NavLink>
          <button className="nav-add" aria-label="Log something" onClick={() => setOpen({ kind: 'quick' })}><Plus size={24} strokeWidth={2.4} /></button>
          <NavLink to="/tips" className={({ isActive }) => cx('nav-item', isActive && 'active')}><Lightbulb size={21} />Tips</NavLink>
          <NavLink to="/me" className={({ isActive }) => cx('nav-item', isActive && 'active')}><UserRound size={21} />Me</NavLink>
        </nav>
      </div>

      {open?.kind === 'food' && <FoodSheet date={open.date} meal={open.meal} editEntry={open.entry} onClose={close} />}
      {open?.kind === 'activity' && <ActivitySheet date={open.date} onClose={close} />}
      {open?.kind === 'weight' && <WeightSheet date={open.date} onClose={close} />}
      {open?.kind === 'meds' && <MedSheet date={open.date} onClose={close} />}
      {open?.kind === 'water' && <WaterSheet date={open.date} onClose={close} onAdd={ml => sheets.addWater(open.date, ml)} />}
      {open?.kind === 'mood' && <MoodSheet date={open.date} initial={open.mood} onClose={close}
        onWater={() => sheets.addWater(open.date)} onFood={() => setOpen({ kind: 'food', date: open.date, meal: mealForNow() })}
        onActivity={() => setOpen({ kind: 'activity', date: open.date })} onMeds={() => setOpen({ kind: 'meds', date: open.date })} />}
      {open?.kind === 'quick' && (
        <Sheet title="Log something" onClose={close}>
          <div className="quick-grid">
            <button onClick={() => setOpen({ kind: 'food', date: todayKey(), meal: mealForNow() })}><span className="qi" style={{ color: 'var(--c-kcal)' }}><Utensils size={20} /></span>Food<small>Meal or snack</small></button>
            <button onClick={() => setOpen({ kind: 'water', date: todayKey() })}><span className="qi" style={{ color: 'var(--c-water)' }}><Droplets size={20} /></span>Water<small>Sips to a bottle</small></button>
            <button onClick={() => setOpen({ kind: 'mood', date: todayKey() })}><span className="qi" style={{ color: 'var(--c-carbs)' }}><Smile size={20} /></span>Mood<small>How are you now?</small></button>
            <button onClick={() => setOpen({ kind: 'activity', date: todayKey() })}><span className="qi" style={{ color: 'var(--c-move)' }}><Footprints size={20} /></span>Activity<small>Walk, sport, gym</small></button>
            <button onClick={() => setOpen({ kind: 'weight', date: todayKey() })}><span className="qi" style={{ color: 'var(--c-sleep)' }}><Scale size={20} /></span>Weight<small>Weekly check</small></button>
            <button onClick={() => setOpen({ kind: 'meds', date: todayKey() })}><span className="qi" style={{ color: 'var(--c-protein)' }}><Pill size={20} /></span>Medicine<small>Tablet, nasal drop…</small></button>
            <button onClick={() => { close(); navigate('/money?add=payment'); }}><span className="qi" style={{ color: 'var(--c-money)' }}><Receipt size={20} /></span>Payment<small>Bill or rent</small></button>
            <button onClick={() => { close(); navigate('/money?add=loan'); }}><span className="qi" style={{ color: 'var(--c-money)' }}><Wallet size={20} /></span>Loan<small>Track instalments</small></button>
          </div>
        </Sheet>
      )}
    </SheetCtx.Provider>
    </AppLock>
  );
}

function ActivitySheet({ date, onClose }: { date: string; onClose: () => void }) {
  const store = usePlan();
  const toast = useToast();
  const lowImpact = store.rec.effects.lowImpact;
  const [type, setType] = useState('walk_brisk');
  const [min, setMin] = useState(30);
  const a = ACTIVITY[type];
  const kcal = Math.round(kcalPerMin(a.met, store.profile.weightKg) * min);
  const list = [...ACTIVITIES].sort((x, y) => Number(lowImpact && !x.lowImpact) - Number(lowImpact && !y.lowImpact));
  return (
    <Sheet title="Log activity" onClose={onClose} footer={
      <Button variant="primary" size="lg" block onClick={() => {
        store.addActivity(date, type, min);
        toast({ title: `${a.name} · ${min} min`, body: `About ${kcal} kcal burned. Your plan for today is updated.` });
        onClose();
      }}>Add · {kcal} kcal</Button>
    }>
      <div className="act-grid">
        {list.map(x => (
          <button key={x.id} className={cx('act', type === x.id && 'on')} onClick={() => setType(x.id)}>
            <b>{x.name}</b>
            <small>{Math.round(kcalPerMin(x.met, store.profile.weightKg) * 30)} kcal / 30 min{lowImpact && !x.lowImpact ? ' · high impact' : ''}</small>
          </button>
        ))}
      </div>
      <div className="row between">
        <span className="bold">Duration</span>
        <Stepper value={min} onChange={setMin} step={5} min={5} max={300} unit="min" />
      </div>
      <div className="chips">{[10, 20, 30, 45, 60].map(m => <button key={m} className={cx('chip', m === min && 'on')} onClick={() => setMin(m)}>{m} min</button>)}</div>
      <p className="tiny faint">Calories are net (above resting), from MET values in the Compendium of Physical Activities and your weight ({store.profile.weightKg} kg).</p>
    </Sheet>
  );
}

function WeightSheet({ date, onClose }: { date: string; onClose: () => void }) {
  const store = usePlan();
  const toast = useToast();
  const [w, setW] = useState(String(store.getDay(date).weightKg ?? store.profile.weightKg));
  const save = () => {
    const kg = Math.round(num(w) * 10) / 10;
    if (!(kg >= 25 && kg <= 250)) return toast({ tone: 'warn', title: 'Check the weight', body: 'Enter a weight between 25 and 250 kg.' });
    const prev = store.profile.weightKg;
    store.updateDay(date, d => ({ ...(d ?? emptyDay(date)), weightKg: kg }));
    if (date === todayKey() && kg !== prev) store.saveProfile({ ...store.profile, weightKg: kg, updatedAt: new Date().toISOString() });
    toast({ title: `Weight logged: ${kg} kg`, body: kg !== prev ? `${kg < prev ? '−' : '+'}${Math.abs(+(kg - prev).toFixed(1))} kg. Your goals were recalculated.` : 'No change since last time.' });
    onClose();
  };
  return (
    <Sheet title="Log weight" onClose={onClose} footer={<Button variant="primary" size="lg" block onClick={save}>Save</Button>}>
      <Field label="Weight" hint="Same time of day each week works best">
        <TextInput autoFocus type="number" inputMode="decimal" step="0.1" value={w} onChange={e => setW(e.target.value)} suffix="kg" />
      </Field>
    </Sheet>
  );
}

/* ---------- Reminders ----------
 * Web: checks every 30 s while the app is open (system notification in the background, banner otherwise).
 * Phone app: the same rules are run ahead for the next 24 h and handed to the OS as scheduled
 * notifications, so they fire even when the app is closed. Re-planned whenever data changes.
 */
const AHEAD_STEP_MIN = 5, AHEAD_HOURS = 24, MAX_SCHEDULED = 60;

function useReminderScheduler(toast: ReturnType<typeof useToast>, navigate: (to: string) => void) {
  const latest = usePlan();
  const ref = useRef(latest);
  ref.current = latest;
  const userId = latest.user?.id;
  const planSig = useRef('');
  useEffect(() => {
    const key = `nudge.fired.${userId}`;
    const schedKey = `nudge.scheduled.${userId}`;
    // Meal ideas for reminders, worked out once per day and per change in what's logged.
    const ideaCache = new Map<string, Partial<Record<MealId, string>>>();
    const ideasFor = (k: string) => {
      const store = ref.current;
      const day = store.getDay(k);
      const sig = `${k}:${day.food.length}:${day.skipped.join()}:${store.goals.kcal}`;
      if (ideaCache.has(sig)) return ideaCache.get(sig)!;
      const e = energy(store.profile, store.goals, day, store.plannedMin(k));
      const conds = userConditions(store.profile);
      const out: Partial<Record<MealId, string>> = {};
      for (const m of ['breakfast', 'lunch', 'dinner'] as const) {
        if (day.food.some(f => f.meal === m)) continue;
        const target = mealTarget(m, day, Math.max(0, e.remaining), !!store.rec.effects.extraSnacks);
        const s0 = suggestMeals(m, target, store.goals.protein - e.eaten.protein, conds, store.foods, 1)[0];
        if (s0) out[m] = `${s0.items.map(i => i.food.name.split(' (')[0].toLowerCase()).join(' + ')} (~${Math.round(s0.n.kcal)} kcal)`;
      }
      if (ideaCache.size > 20) ideaCache.clear();
      ideaCache.set(sig, out);
      return out;
    };
    const ctxFor = (d: Date) => {
      const store = ref.current;
      return {
        profile: store.profile, goals: store.goals, day: store.getDay(keyOf(d)),
        payments: store.data.payments, loans: store.data.loans, glassMl: store.data.settings.glassMl,
        salah: store.data.settings.salah, program: store.data.settings.program, plannedMin: store.plannedMin(keyOf(d)),
        varsity: store.data.settings.varsity, study: store.data.settings.study, mealIdeas: ideasFor(keyOf(d)), settings: store.data.settings,
        smoke: { on: store.data.settings.smoke.on, remind: store.data.settings.smoke.remind, limit: limitOn(store.data.settings.smoke, keyOf(d)), usual: usualMinutes(store.getDay, keyOf(d)) },
      };
    };
    const check = () => {
      const store = ref.current;
      let fired: Record<string, number> = {};
      try { fired = JSON.parse(localStorage.getItem(key) || '{}'); } catch { /* ignore */ }
      const now = new Date();
      let changed = false;

      if (isNative) {
        // Scheduled notifications whose time has passed were delivered by the OS: don't repeat them.
        let sched: Record<string, number> = {};
        try { sched = JSON.parse(localStorage.getItem(schedKey) || '{}'); } catch { /* ignore */ }
        for (const [k, at] of Object.entries(sched)) if (at <= now.getTime() && !fired[k]) { fired[k] = at; changed = true; }
      }

      const notices = dueNotices(store.data.settings.reminders, ctxFor(now), now);
      for (const n of notices) {
        if (fired[n.key]) continue;
        fired[n.key] = Date.now();
        changed = true;
        const system = isNative || ('Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible');
        if (system) showNow(n).catch(() => {});
        else toast({ tone: 'bell', title: n.title, body: n.body, action: { label: 'Open', run: () => navigate(n.url) } });
      }

      if (isNative) {
        // Plan the next 24 h: first moment each reminder would become due.
        const ahead = new Map<string, Note & { at: Date }>();
        for (let m = AHEAD_STEP_MIN; m <= AHEAD_HOURS * 60 && ahead.size < MAX_SCHEDULED; m += AHEAD_STEP_MIN) {
          const t = new Date(now.getTime() + m * 60000);
          t.setSeconds(0, 0);
          for (const n of dueNotices(store.data.settings.reminders, ctxFor(t), t)) {
            if (!fired[n.key] && !ahead.has(n.key)) ahead.set(n.key, { ...n, at: t });
          }
        }
        const list = [...ahead.values()].slice(0, MAX_SCHEDULED);
        const sig = list.map(n => `${n.key}@${n.at.getTime()}|${n.title}|${n.body}`).join('\n');
        if (sig !== planSig.current) {
          planSig.current = sig;
          localStorage.setItem(schedKey, JSON.stringify(Object.fromEntries(list.map(n => [n.key, n.at.getTime()]))));
          replaceScheduled(list).catch(() => { planSig.current = ''; });
        }
      }

      // forget keys older than 8 days
      const cutoff = Date.now() - 8 * 864e5;
      for (const [k, t] of Object.entries(fired)) if (t < cutoff) { delete fired[k]; changed = true; }
      if (changed) localStorage.setItem(key, JSON.stringify(fired));
    };
    const first = setTimeout(check, isNative ? 800 : 3000);
    const id = setInterval(check, 30_000);
    const onVis = () => (isNative || document.visibilityState === 'visible') && check();
    document.addEventListener('visibilitychange', onVis);
    const onMsg = (e: MessageEvent) => { if (e.data?.type === 'navigate') navigate(e.data.url); };
    navigator.serviceWorker?.addEventListener('message', onMsg);
    const offTap = onNotificationTap(navigate);
    window.addEventListener('nudge:replan', check);
    return () => { window.removeEventListener('nudge:replan', check); clearTimeout(first); clearInterval(id); document.removeEventListener('visibilitychange', onVis); navigator.serviceWorker?.removeEventListener('message', onMsg); offTap(); };
  }, [userId, toast, navigate]);

  // On the phone, re-plan soon after any change (e.g. logging lunch cancels the lunch reminder).
  const data = latest.data;
  useEffect(() => {
    if (!isNative || !userId) return;
    const t = setTimeout(() => window.dispatchEvent(new Event('nudge:replan')), 1500);
    return () => clearTimeout(t);
  }, [data, userId]);
}
