import { useState } from 'react';
import { Scale } from 'lucide-react';
import { usePlan } from '../state/store';
import { Segmented } from './ui';
import { energy } from '../domain/plan';
import { cx, fmtDate, int, lastNDays, todayKey } from '../lib/util';

/** kcal stored or lost as about 1 kg of body weight (mostly fat). */
const KCAL_PER_KG = 7700;

/**
 * Eaten vs burned, and what it means for the body: "about +0.1 kg".
 * Burned = what your body uses on a normal day (BMR × activity level) plus activity beyond the plan
 * (or minus planned activity you didn't do). Only days with food logged count.
 */
export function useBalance() {
  const store = usePlan();
  const { profile, goals: g, rec } = store;
  return (k: string) => {
    const d = store.getDay(k);
    const e = energy(profile, g, d, store.plannedMin(k));
    const extra = e.burned - e.plannedBurn;
    const out = Math.max(rec.bmr * 1.1, rec.tdee + extra);
    return { date: k, logged: d.food.length > 0, eaten: e.eaten.kcal, base: rec.tdee, extra, out, net: e.eaten.kcal - out };
  };
}

const kg = (kcal: number) => kcal / KCAL_PER_KG;
/** "+40 g", "−0.35 kg", "+1.2 kg" */
const fmtKg = (v: number) => {
  const a = Math.abs(v), sign = v > 0 ? '+' : v < 0 ? '−' : '';
  return a < 0.1 ? `${sign}${Math.round(a * 1000)} g` : `${sign}${a < 1 ? a.toFixed(2) : a.toFixed(1)} kg`;
};

export function BalanceCard() {
  const balance = useBalance();
  const [span, setSpan] = useState<'day' | 'week'>('day');
  const t = todayKey();
  const today = balance(t);
  const week = lastNDays(7).map(balance);
  const logged = week.filter(x => x.logged);
  const sum = (f: (x: typeof today) => number) => logged.reduce((a, x) => a + f(x), 0);
  const v = span === 'day'
    ? { eaten: today.eaten, base: today.base, extra: today.extra, net: today.net, days: today.logged ? 1 : 0 }
    : { eaten: sum(x => x.eaten), base: sum(x => x.base), extra: sum(x => x.extra), net: sum(x => x.net), days: logged.length };
  const body = kg(v.net);
  const tone = Math.abs(v.net) < 100 * Math.max(1, v.days) ? 'even' : v.net > 0 ? 'gain' : 'loss';
  const perMonth = logged.length >= 3 ? kg(sum(x => x.net) / logged.length * 30) : null;
  const max = Math.max(300, ...week.map(x => Math.abs(x.net)));

  return (
    <section className="card balance-card">
      <div className="card-head">
        <h3><Scale size={16} style={{ color: 'var(--c-sleep)' }} /> Eaten vs burned</h3>
        <Segmented size="sm" value={span} onChange={setSpan} options={[{ value: 'day', label: 'Today' }, { value: 'week', label: '7 days' }]} />
      </div>
      {v.days === 0 ? (
        <p className="small muted">{span === 'day' ? 'Log what you eat today to see the effect on your body.' : 'Log meals on a few days to see your week.'}</p>
      ) : (
        <>
          <div className="bal-rows num">
            <div><span>Eaten</span><b>{int(v.eaten)} kcal</b></div>
            <div><span>Body uses{span === 'week' ? ` (${v.days} ${v.days === 1 ? 'day' : 'days'})` : ''}</span><b>− {int(v.base)} kcal</b></div>
            <div><span>{v.extra >= 0 ? 'Extra activity' : span === 'day' ? 'Planned activity not done yet' : 'Planned activity skipped'}</span><b className={cx(v.extra < 0 && 'warn-text')}>{v.extra >= 0 ? '−' : '+'} {int(Math.abs(v.extra))} kcal</b></div>
            <div className="bal-total"><span>{v.net > 0 ? 'Surplus' : 'Deficit'}</span><b>{v.net > 0 ? '+' : '−'}{int(Math.abs(v.net))} kcal</b></div>
          </div>
          <div className={cx('bal-body', tone)}>
            <b className="num">{fmtKg(body)}</b>
            <span>{tone === 'even' ? 'About even: no real change on your body' : tone === 'gain' ? `could be gained on your body${span === 'day' ? ' from today' : ' this week'}` : `could come off your body${span === 'day' ? ' from today' : ' this week'}`}</span>
          </div>
          {span === 'day' && <p className="tiny faint mt-6">So far today. It changes as you log more food or activity.</p>}
        </>
      )}
      {span === 'week' && logged.length > 0 && (
        <>
          <div className="bal-bars">
            {week.map(x => (
              <div key={x.date} className={cx('bal-bar', !x.logged && 'none')} title={x.logged ? `${fmtDate(x.date)}: ${x.net > 0 ? '+' : ''}${Math.round(x.net)} kcal` : 'Not logged'}>
                <div className="bb-track">{x.logged && <i className={x.net > 0 ? 'pos' : 'neg'} style={{ height: `${(Math.abs(x.net) / max) * 50}%` }} />}</div>
                <span>{fmtDate(x.date, { weekday: 'narrow' })}</span>
              </div>
            ))}
          </div>
          {perMonth != null && <p className="small muted mt-6">At this pace: <b style={{ color: 'var(--text)' }}>{fmtKg(perMonth)}</b> a month.</p>}
          {logged.length < 7 && <p className="tiny faint">{7 - logged.length} of the last 7 days had no food logged and aren't counted.</p>}
        </>
      )}
      <p className="tiny faint mt-6">About 7,700 kcal = 1 kg of body fat. Day to day, the scale also moves with water and salt, so judge by the weekly trend.</p>
    </section>
  );
}
