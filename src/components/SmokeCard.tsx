import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Cigarette, Settings2, Timer, ShieldCheck, Wind } from 'lucide-react';
import { usePlan } from '../state/store';
import { useToast } from '../state/toast';
import { Button, Sheet, Stepper, Switch, Segmented } from './ui';
import { cigsOf, limitOn, minLabel, motivation, nextAllowed, PRAISE } from '../domain/smoke';
import { cx, lastNDays, shiftKey, todayKey, fmtDate } from '../lib/util';
import type { SmokeSettings } from '../types';

const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

/** Today's cigarettes against the limit, with a pause before going over. */
export function SmokeCard() {
  const store = usePlan();
  const toast = useToast();
  const s = store.data.settings.smoke;
  const t = todayKey();
  const day = store.getDay(t);
  const [params, setParams] = useSearchParams();
  const [urge, setUrge] = useState(false);
  const [settings, setSettings] = useState(false);
  const [asked, setAsked] = useState(() => !!localStorage.getItem('nudge.smokeAsked'));
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick(x => x + 1), 60_000); return () => clearInterval(id); }, []);
  useEffect(() => {
    if (params.get('smoke') && s.on) { setUrge(true); params.delete('smoke'); setParams(params, { replace: true }); }
  }, [params, s.on, setParams]);

  if (!s.on) {
    if (asked) return null;
    return (
      <section className="card tight row between wrap">
        <span className="small"><Cigarette size={15} style={{ verticalAlign: -2 }} /> Smoke? Set a daily limit and Nüdge helps you keep it.</span>
        <span className="row">
          <Button size="sm" variant="ghost" onClick={() => { localStorage.setItem('nudge.smokeAsked', '1'); setAsked(true); }}>No</Button>
          <Button size="sm" variant="primary" onClick={() => { localStorage.setItem('nudge.smokeAsked', '1'); setSettings(true); }}>Set up</Button>
        </span>
        {settings && <SmokeSettingsSheet onClose={() => setSettings(false)} />}
      </section>
    );
  }

  const cigs = cigsOf(day);
  const bed = store.data.settings.reminders.sleep.bedtime;
  const plan = nextAllowed(s, day, t, bed, new Date(), store.data.settings.reminders.quietEnd);
  const now = nowMin();
  const okNow = plan.left > 0 && plan.at != null && plan.at <= now;
  const month = lastNDays(30).reduce((n, k) => n + cigsOf(store.getDay(k)).length, 0);
  const tomorrowLimit = limitOn(s, shiftKey(t, 1));

  const log = () => {
    const at = Date.now();
    store.updateDay(t, d => ({ ...d, cigs: [...cigsOf(d), at], urgeAt: undefined }));
    const n = cigs.length + 1;
    toast({
      title: n > plan.limit ? `Logged: ${n} today` : `${n} of ${plan.limit} today`,
      body: n > plan.limit ? 'No shame. Tomorrow is a fresh count.' : n === plan.limit ? 'That was the last one for today.' : undefined,
      action: { label: 'Undo', run: () => store.updateDay(t, d => ({ ...d, cigs: cigsOf(d).filter(x => x !== at) })) },
    });
  };

  return (
    <section className="card smoke-card">
      <div className="card-head">
        <h3><Cigarette size={16} /> Cigarettes</h3>
        <button className="icon-btn sm" aria-label="Cigarette settings" onClick={() => setSettings(true)}><Settings2 size={15} /></button>
      </div>
      <div className="row between">
        <div className="smoke-count num"><b className={cx(cigs.length > plan.limit && 'over')}>{cigs.length}</b><span>/ {plan.limit}</span></div>
        <div className="smoke-dots">
          {Array.from({ length: Math.max(plan.limit, cigs.length) }, (_, i) => <i key={i} className={cx(i < cigs.length && 'on', i >= plan.limit && 'over')} />)}
        </div>
      </div>
      <div className="small muted mt-6">
        {plan.left <= 0 ? (cigs.length > plan.limit ? `${cigs.length - plan.limit} over today. Stop here and you still win the day.` : `That's all ${plan.limit} for today. Well kept.`)
          : okNow ? `One is OK now if you need it. ${plan.left} left today.` : `Next one after ${minLabel(plan.at!)}${plan.at! >= 1440 ? ' tomorrow' : ''} · ${plan.left} left. Spacing them out makes each craving weaker.`}
      </div>
      {(day.resisted ?? 0) > 0 && <div className="small mt-6" style={{ color: 'var(--ok)' }}><ShieldCheck size={14} style={{ verticalAlign: -2 }} /> {day.resisted} {day.resisted === 1 ? 'craving' : 'cravings'} beaten today</div>}
      <div className="row mt-12">
        <Button size="sm" variant={okNow ? undefined : 'primary'} block onClick={() => (okNow ? log() : setUrge(true))}>{okNow ? 'Log one' : 'I want one'}</Button>
        {!okNow && <Button size="sm" variant="ghost" onClick={log}>I had one</Button>}
      </div>
      <div className="tiny faint mt-6">Last 30 days: {month} · ৳{Math.round(month * s.price).toLocaleString('en-IN')}{s.cutDown && tomorrowLimit < plan.limit ? ` · limit drops to ${tomorrowLimit} tomorrow` : ''}</div>
      {urge && <UrgeSheet onClose={() => setUrge(false)} onSmoke={() => { log(); setUrge(false); }} plan={plan} month={month} />}
      {settings && <SmokeSettingsSheet onClose={() => setSettings(false)} />}
    </section>
  );
}

function UrgeSheet({ onClose, onSmoke, plan, month }: { onClose: () => void; onSmoke: () => void; plan: ReturnType<typeof nextAllowed>; month: number }) {
  const store = usePlan();
  const toast = useToast();
  const s = store.data.settings.smoke;
  const t = todayKey();
  const day = store.getDay(t);
  const n = cigsOf(day).length;
  const m = useMemo(() => motivation(s, store.profile, day, month), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [left, setLeft] = useState<number | null>(null); // seconds left in the 5-minute pause
  useEffect(() => {
    if (left == null || left <= 0) return;
    const id = setTimeout(() => setLeft(x => (x ?? 0) - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);
  const phase = left == null ? '' : ['Breathe in…', 'Hold…', 'Breathe out slowly…'][Math.floor(((300 - left) % 14) / 14 * 3)];

  const beat = () => {
    store.updateDay(t, d => ({ ...d, resisted: (d.resisted ?? 0) + 1, urgeAt: undefined }));
    toast({ title: 'Craving beaten', body: PRAISE[(day.resisted ?? 0) % PRAISE.length] });
    onClose();
  };
  const wait = () => {
    const at = Date.now() + 10 * 60000;
    store.updateDay(t, d => ({ ...d, urgeAt: at }));
    toast({ title: 'Wait 10 minutes', body: `I'll check on you at ${new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` });
    onClose();
  };
  const last = cigsOf(day).length ? Math.round((Date.now() - Math.max(...cigsOf(day))) / 60000) : null;

  return (
    <Sheet title={plan.left <= 0 ? `That would be #${n + 1}` : 'Can it wait?'} onClose={onClose} icon={<Wind size={18} />}
      footer={<div className="stack-sm" style={{ width: '100%' }}>
        <div className="row"><Button variant="primary" block onClick={beat}><ShieldCheck size={16} /> I beat it</Button><Button block onClick={wait}><Timer size={16} /> Remind me in 10 min</Button></div>
        <Button variant="ghost" block onClick={onSmoke}>Smoke anyway</Button>
      </div>}>
      <p className="small">
        {plan.left <= 0 ? <>Your limit today is <b>{plan.limit}</b> and you've had <b>{n}</b>.</> : <>Your plan says the next one is after <b>{minLabel(plan.at!)}</b>{last != null && <> (last one was {last} min ago)</>}.</>}
        {' '}You chose this limit for a reason.
      </p>

      <div className="urge-timer">
        {left == null ? (
          <Button onClick={() => setLeft(300)}><Timer size={16} /> Start a 5-minute pause</Button>
        ) : left > 0 ? (
          <><b className="num">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b><span>{phase}</span></>
        ) : (
          <><b>5 minutes done</b><span>Most cravings are gone by now. How do you feel?</span></>
        )}
      </div>

      <div className="stack-sm mt-12">
        <div className="urge-box"><b>Right now</b><ul className="tips">{m.urge.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
        <div className="urge-box"><b>Why it matters</b><p className="small muted">{m.why}</p>{m.money && <p className="small muted">{m.money}</p>}</div>
        {m.resisted > 0 && <p className="small" style={{ color: 'var(--ok)' }}>You've already beaten {m.resisted} today. You can do it again.</p>}
      </div>
    </Sheet>
  );
}

export function SmokeSettingsSheet({ onClose }: { onClose: () => void }) {
  const store = usePlan();
  const cur = store.data.settings.smoke;
  const [v, setV] = useState<SmokeSettings>({ ...cur, on: true });
  const set = (p: Partial<SmokeSettings>) => setV(x => ({ ...x, ...p }));
  const save = (on = true) => {
    store.updateSettings(s => ({ ...s, smoke: { ...v, on, cutFrom: v.cutDown && !cur.cutDown ? todayKey() : v.cutFrom } }));
    onClose();
  };
  const endDate = v.cutDown ? shiftKey(todayKey(), v.limit * v.cutEveryDays) : null;
  return (
    <Sheet title="Cigarette limit" onClose={onClose} icon={<Cigarette size={18} />}
      footer={<div className="row" style={{ width: '100%' }}>{cur.on && <Button variant="ghost" onClick={() => save(false)}>Turn off</Button>}<Button variant="primary" block onClick={() => save(true)}>Save</Button></div>}>
      <div className="stack">
        <div className="rem-row"><span>Most cigarettes a day</span><Stepper value={v.limit} onChange={x => set({ limit: x })} min={0} max={40} /></div>
        <div className="rem-row"><span>Price of one</span><Stepper value={v.price} onChange={x => set({ price: x })} min={1} max={100} format={x => `৳${x}`} /></div>
        <div className="rem-row"><span>Cut down slowly<small className="tiny faint" style={{ display: 'block' }}>Lower the limit by 1 every few days</small></span><Switch checked={v.cutDown} onChange={x => set({ cutDown: x })} /></div>
        {v.cutDown && (
          <>
            <div className="rem-row"><span>Every</span><Segmented size="sm" value={v.cutEveryDays} onChange={x => set({ cutEveryDays: x })} options={[{ value: 7, label: '1 week' }, { value: 14, label: '2 weeks' }, { value: 21, label: '3 weeks' }]} /></div>
            {endDate && <p className="tiny faint">At this pace you reach 0 around {fmtDate(endDate, { day: 'numeric', month: 'long', year: 'numeric' })}.</p>}
          </>
        )}
        <div className="rem-row"><span>Warn me at my usual smoking times<small className="tiny faint" style={{ display: 'block' }}>Only after the day's limit is used up</small></span><Switch checked={v.remind} onChange={x => set({ remind: x })} /></div>
        <p className="tiny faint">Nüdge spreads your cigarettes through the day until bedtime ({store.data.settings.reminders.sleep.bedtime}). Going over or smoking early asks you to pause first. Quitting completely is the biggest health win; a doctor can help with nicotine gum or patches.</p>
      </div>
    </Sheet>
  );
}
