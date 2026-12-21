import { useEffect, useState } from 'react';
import { Moon, Smartphone, ShieldCheck, RefreshCw } from 'lucide-react';
import { usePlan } from '../../state/store';
import { useToast } from '../../state/toast';
import { BarChart, Button, Stepper, Switch, Notice } from '../../components/ui';
import { fmtH, fmt12 } from '../../domain/tips';
import { dayKind } from '../../domain/routine';
import { fmtMin } from '../../domain/study';
import { screenAccess, openUsageAccess, screenSupported } from '../../lib/screentime';
import { connectSleep, sleepAuthorized, healthSupported } from '../../lib/health';
import { fmtDate, lastNDays, todayKey, toMin, fromMin } from '../../lib/util';
import type { DayLog } from '../../types';

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const SRC: Record<NonNullable<DayLog['sleepSource']>, string> = { phone: 'estimated from phone use', health: 'from Health Connect', manual: 'typed in' };

export function SleepPage() {
  const store = usePlan();
  const toast = useToast();
  const s = store.data.settings;
  const w = s.well;
  const g = store.goals;
  const t = todayKey();
  const day = store.getDay(t);
  const setW = (patch: Partial<typeof w>) => store.updateSettings(x => ({ ...x, well: { ...x.well, ...patch } }));
  const keys = lastNDays(7, t);
  const days = keys.map(store.getDay);
  const [access, setAccess] = useState<'unsupported' | 'granted' | 'needs_access' | null>(null);
  const [hcSleep, setHcSleep] = useState(false);

  useEffect(() => {
    const check = () => { screenAccess().then(setAccess); sleepAuthorized().then(setHcSleep); };
    check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);
  // When usage access is turned on in Settings, start reading straight away.
  useEffect(() => { if (access === 'granted' && (w.screen || w.sleepFromPhone)) window.dispatchEvent(new Event('nudge:well')); }, [access, w.screen, w.sleepFromPhone]);

  const nights = days.filter(d => d.sleepH != null && d.sleepH > 0);
  const avgSleep = avg(nights.map(d => d.sleepH!));
  const debt = nights.reduce((a, d) => a + Math.max(0, g.sleepH - d.sleepH!), 0);
  const clsN = nights.filter(d => dayKind(s, d) === 'class').map(d => d.sleepH!), offN = nights.filter(d => dayKind(s, d) === 'off').map(d => d.sleepH!);
  const sd = days.filter(d => d.screen);
  const today = day.screen;

  const [bed, setBed] = useState(day.sleepBed ?? '23:30');
  const [wake, setWake] = useState(day.sleepWake ?? '07:00');
  const manualH = (() => { const m = (toMin(wake) - toMin(bed) + 1440) % 1440; return Math.round((m / 60) * 4) / 4; })();
  const saveManual = () => {
    if (manualH < 1 || manualH > 16) return toast({ tone: 'warn', title: 'Check the times', body: 'Sleep should be between 1 and 16 hours.' });
    store.updateDay(t, d => ({ ...d, sleepH: manualH, sleepBed: bed, sleepWake: wake, sleepSource: 'manual' }));
    toast({ title: `Slept ${fmtH(manualH)}`, body: manualH < g.sleepH ? `${fmtH(g.sleepH - manualH)} short of your goal.` : 'Goal met.' });
  };

  const turnOnScreen = () => {
    setW({ screen: true, sleepFromPhone: true });
    if (access !== 'granted') {
      toast({ title: 'Find Nüdge and turn it on', body: 'Settings will open on "Usage access". Then come back to Nüdge.' });
      setTimeout(() => openUsageAccess(), 600);
    }
  };

  return (
    <div className="page">
      <header className="page-head">
        <div><div className="eyebrow">Sleep & screen</div><h1>Sleep and phone use</h1></div>
        {access === 'granted' && <button className="icon-btn filled" aria-label="Refresh" onClick={() => { window.dispatchEvent(new Event('nudge:well')); toast({ title: 'Updating…' }); }}><RefreshCw size={17} /></button>}
      </header>

      <div className="cols">
        <div>
          <section className="card">
            <div className="card-head"><h3><Moon size={16} style={{ color: 'var(--c-sleep)' }} /> Last night</h3><span className="sub">goal {g.sleepH} h</span></div>
            {day.sleepH ? (
              <div className="sleep-big">
                <b className="num">{fmtH(day.sleepH)}</b>
                <span className="small muted">{day.sleepBed && day.sleepWake ? `${fmt12(day.sleepBed)} → ${fmt12(day.sleepWake)}` : ''}{day.sleepSource ? ` · ${SRC[day.sleepSource]}` : ''}</span>
              </div>
            ) : <p className="small muted">Not logged yet.{access === 'granted' && w.sleepFromPhone ? ' The phone estimate shows up once you have slept with the screen off for 3+ hours.' : ''}</p>}
            <div className="sleep-manual mt-12">
              <label>Went to bed<input type="time" className="input time-input" value={bed} onChange={e => e.target.value && setBed(e.target.value)} /></label>
              <label>Woke up<input type="time" className="input time-input" value={wake} onChange={e => e.target.value && setWake(e.target.value)} /></label>
              <Button onClick={saveManual}>{day.sleepSource === 'manual' ? 'Update' : 'Save'} · {fmtH(manualH)}</Button>
            </div>
            {day.sleepSource && day.sleepSource !== 'manual' && <p className="tiny faint mt-6">Typing it in replaces the estimate for today.</p>}
          </section>

          <section className="card">
            <div className="card-head"><h3>Last 7 nights</h3><span className="sub">{avgSleep ? `avg ${fmtH(avgSleep)}` : ''}</span></div>
            <BarChart color="var(--c-sleep)" goal={g.sleepH} goalLabel={`${g.sleepH} h`} data={days.map(d => ({ key: d.date, label: fmtDate(d.date, { weekday: 'narrow' }), value: d.sleepH ?? 0, today: d.date === t, tip: d.sleepH ? fmtH(d.sleepH) : '–' }))} />
            <div className="grid-3 mt-12 stat-mini">
              <div><b className="num">{nights.length ? fmtH(debt) : '–'}</b><span>short this week</span></div>
              <div><b className="num">{clsN.length ? fmtH(avg(clsN)!) : '–'}</b><span>before class days</span></div>
              <div><b className="num">{offN.length ? fmtH(avg(offN)!) : '–'}</b><span>on off days</span></div>
            </div>
          </section>
        </div>

        <div>
          <section className="card">
            <div className="card-head"><h3><Smartphone size={16} className="accent-ic" /> Screen time</h3>{w.screen && access === 'granted' && <span className="sub">goal {fmtMin(w.screenGoalMin)}</span>}</div>
            {!screenSupported || access === 'unsupported' ? (
              <p className="small muted">Screen time works in the Nüdge phone app on Android 9 or newer.</p>
            ) : !w.screen || access !== 'granted' ? (
              <>
                <p className="small muted">See how long you're on your phone, which apps take the most time, and how much is after 11 PM. Nüdge also uses it to estimate when you slept.</p>
                <p className="tiny faint mt-6"><ShieldCheck size={12} style={{ verticalAlign: -2 }} /> Read on your phone only. Nüdge sees app names and minutes, never what you do in them.</p>
                <div className="row mt-12"><Button variant="primary" onClick={turnOnScreen}>{access === 'needs_access' && w.screen ? 'Open Usage access settings' : 'Turn on screen time'}</Button></div>
                {access === 'needs_access' && w.screen && <div className="mt-12"><Notice tone="info">In Settings, tap <b>Nüdge</b> and turn on <b>Permit usage access</b>, then come back.</Notice></div>}
              </>
            ) : (
              <>
                <div className="screen-today">
                  <b className="num">{today ? fmtMin(today.min) : '–'}</b>
                  <span className="small muted">today{today ? ` · ${today.unlocks} unlocks${today.late ? ` · ${fmtMin(today.late)} late at night` : ''}` : ''}</span>
                </div>
                {today && <div className="bar-track mt-6"><div className="bar-fill" style={{ width: `${Math.min(100, (today.min / w.screenGoalMin) * 100)}%`, background: today.min > w.screenGoalMin ? 'var(--bad)' : 'var(--accent)' }} /></div>}
                {today && today.top.length > 0 && (
                  <div className="app-list mt-12">{today.top.map(([n, m]) => (
                    <div key={n} className="row between small"><span className="ellipsis">{n}</span><b className="num">{fmtMin(m)}</b></div>
                  ))}</div>
                )}
                <h4 className="small bold mt-12">Last 7 days</h4>
                <BarChart color="var(--accent)" goal={w.screenGoalMin} limit data={days.map(d => ({ key: d.date, label: fmtDate(d.date, { weekday: 'narrow' }), value: d.screen?.min ?? 0, today: d.date === t, tip: d.screen ? fmtMin(d.screen.min) : '–' }))} />
                {sd.length >= 2 && <p className="tiny faint mt-6">Average {fmtMin(Math.round(avg(sd.map(d => d.screen!.min))!))} a day · {fmtMin(Math.round(avg(sd.map(d => d.screen!.late))!))} after 11 PM.</p>}
                <div className="rem-row mt-6"><span>Daily goal</span><Stepper value={w.screenGoalMin} step={30} min={30} max={720} format={fmtMin} onChange={n => setW({ screenGoalMin: n })} /></div>
                <div className="rem-row"><span>Turn off screen time</span><Switch checked={w.screen} onChange={b => setW({ screen: b })} /></div>
              </>
            )}
          </section>

          <section className="card">
            <div className="card-head"><h3>Where sleep comes from</h3></div>
            <div className="rem-row"><span>Estimate from phone use<small className="tiny faint" style={{ display: 'block' }}>Longest time the screen stayed off overnight. Needs usage access.</small></span><Switch checked={w.sleepFromPhone} onChange={b => { setW({ sleepFromPhone: b }); if (b && access === 'needs_access') openUsageAccess(); }} /></div>
            {healthSupported && (
              <div className="rem-row"><span>Read from Health Connect<small className="tiny faint" style={{ display: 'block' }}>If Vivo Health or a watch records your sleep. Used before the phone estimate.</small></span>
                <Switch checked={w.sleepFromHealth && hcSleep} onChange={async b => {
                  if (!b) return setW({ sleepFromHealth: false });
                  const ok = await connectSleep().catch(() => false);
                  setHcSleep(ok);
                  setW({ sleepFromHealth: ok });
                  if (ok) window.dispatchEvent(new Event('nudge:well'));
                  else toast({ tone: 'warn', title: 'Sleep not allowed', body: 'Allow Sleep for Nüdge in Health Connect to use this.' });
                }} /></div>
            )}
            <p className="tiny faint mt-6">Typing your times in always wins. Average bedtime this week: {(() => { const b = days.map(d => d.sleepBed).filter(Boolean) as string[]; return b.length ? fmt12(fromMin(Math.round(avg(b.map(x => { const m = toMin(x); return m < 720 ? m + 1440 : m; }))!) % 1440)) + '' : 'not enough data yet'; })()}.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
