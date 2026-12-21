import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePlan } from '../../state/store';
import { BarChart, LineChart, Segmented, Empty } from '../../components/ui';
import { dayTotals, macroSplit } from '../../domain/nutrition';
import { energy } from '../../domain/plan';
import { hasAnyLog } from '../../domain/stats';
import { fmtDate, lastNDays, todayKey, cx } from '../../lib/util';
import { LineChart as LineIcon, Lightbulb, ThumbsUp, ThumbsDown, CheckCircle2, AlertTriangle, XCircle, Moon, HeartPulse } from 'lucide-react';
import { analyze, linkText, FACTOR_LABEL } from '../../domain/analysis';
import { limitOn } from '../../domain/smoke';
import { BalanceCard } from '../../components/BalanceCard';
import { SYMPTOM } from '../../data/symptoms';
import { Notice } from '../../components/ui';

type Metric = 'kcal' | 'protein' | 'water' | 'active' | 'sugar' | 'sodium' | 'cigs';
const METRICS: { id: Metric; label: string; color: string; unit: string; limit?: boolean }[] = [
  { id: 'kcal', label: 'Calories', color: 'var(--c-kcal)', unit: 'kcal' },
  { id: 'protein', label: 'Protein', color: 'var(--c-protein)', unit: 'g' },
  { id: 'water', label: 'Water', color: 'var(--c-water)', unit: 'L' },
  { id: 'active', label: 'Active', color: 'var(--c-move)', unit: 'min' },
  { id: 'sugar', label: 'Sugar', color: 'var(--c-carbs)', unit: 'g', limit: true },
  { id: 'sodium', label: 'Sodium', color: 'var(--text-3)', unit: 'mg', limit: true },
  { id: 'cigs', label: 'Cigarettes', color: 'var(--bad)', unit: '', limit: true },
];

export function Insights() {
  const store = usePlan();
  const navigate = useNavigate();
  const { profile, goals: g } = store;
  const [range, setRange] = useState<7 | 30>(7);
  const [metric, setMetric] = useState<Metric>('kcal');
  const t = todayKey();
  const keys = lastNDays(range);
  const days = keys.map(k => store.getDay(k));
  const logged = days.filter(hasAnyLog);

  const value = (m: Metric, k: string) => {
    const d = store.getDay(k);
    const n = dayTotals(d);
    return m === 'kcal' ? n.kcal : m === 'protein' ? n.protein : m === 'water' ? d.waterMl / 1000 : m === 'active' ? energy(profile, g, d, store.plannedMin(k)).activeMin : m === 'sugar' ? n.sugar : m === 'cigs' ? (d.cigs?.length ?? 0) : n.sodium;
  };
  const goalOf = (m: Metric) => (m === 'kcal' ? g.kcal : m === 'protein' ? g.protein : m === 'water' ? g.waterMl / 1000 : m === 'active' ? g.activeMin : m === 'sugar' ? g.sugarMax : m === 'cigs' ? limitOn(store.data.settings.smoke, t) : g.sodiumMax);
  const meta = METRICS.find(x => x.id === metric)!;
  const vals = keys.map(k => value(metric, k));
  const loggedVals = keys.filter(k => hasAnyLog(store.getDay(k))).map(k => value(metric, k));
  const avg = loggedVals.length ? loggedVals.reduce((a, b) => a + b, 0) / loggedVals.length : 0;
  const fmtV = (v: number) => (metric === 'water' ? v.toFixed(1) : Math.round(v).toLocaleString());

  const hit = (pred: (k: string) => boolean) => (logged.length ? Math.round((keys.filter(k => hasAnyLog(store.getDay(k)) && pred(k)).length / logged.length) * 100) : 0);
  const rates = [
    { l: 'Calories in range', v: hit(k => { const x = value('kcal', k); return x >= g.kcal * 0.85 && x <= g.kcal * 1.1; }), c: 'var(--c-kcal)' },
    { l: 'Protein goal', v: hit(k => value('protein', k) >= g.protein), c: 'var(--c-protein)' },
    { l: 'Water goal', v: hit(k => value('water', k) * 1000 >= g.waterMl), c: 'var(--c-water)' },
    { l: 'Active goal', v: hit(k => value('active', k) >= g.activeMin), c: 'var(--c-move)' },
    { l: 'Sodium under limit', v: hit(k => value('sodium', k) <= g.sodiumMax), c: 'var(--text-3)' },
  ];

  const total = logged.reduce((acc, d) => { const n = dayTotals(d); return { p: acc.p + n.protein, c: acc.c + n.carbs, f: acc.f + n.fat }; }, { p: 0, c: 0, f: 0 });
  const split = macroSplit({ kcal: 0, protein: total.p, carbs: total.c, fat: total.f, fiber: 0, sugar: 0, sodium: 0 });

  const weights = Object.values(store.data.days).filter(d => d.weightKg != null).sort((a, b) => a.date.localeCompare(b.date)).slice(-12)
    .map(d => ({ label: fmtDate(d.date, { day: 'numeric', month: 'short' }), value: d.weightKg! }));

  return (
    <div className="page">
      <header className="page-head">
        <div><div className="eyebrow">Insights</div><h1>Your trends</h1></div>
        <Segmented size="sm" value={range} onChange={setRange} options={[{ value: 7, label: '7 days' }, { value: 30, label: '30 days' }]} />
      </header>

      <BalanceCard />
      <Analysis />

      {!logged.length ? (
        <section className="card"><Empty icon={<LineIcon size={30} />}>Log a few days of meals, water and activity to see your trends here.</Empty></section>
      ) : (
        <div className="cols">
          <div>
            <section className="card">
              <div className="metric-tabs">
                {METRICS.filter(m => m.id !== 'cigs' || store.data.settings.smoke.on).map(m => <button key={m.id} className={cx('chip', metric === m.id && 'on')} onClick={() => setMetric(m.id)}>{m.label}</button>)}
              </div>
              <div className="row between mt-12">
                <div className="stat"><span className="k">Average on logged days</span><span className="v">{fmtV(avg)}<small>{meta.unit}</small></span></div>
                <div className="stat" style={{ textAlign: 'right' }}><span className="k">{meta.limit ? 'Limit' : 'Goal'}</span><span className="v">{fmtV(goalOf(metric))}<small>{meta.unit}</small></span></div>
              </div>
              <div className="mt-12">
                <BarChart
                  color={meta.color} limit={meta.limit} goal={goalOf(metric)} goalLabel={meta.limit ? 'limit' : 'goal'}
                  data={keys.map((k, i) => ({ key: k, label: range === 7 ? fmtDate(k, { weekday: 'short' }) : String(+k.slice(8)), value: vals[i], today: k === t, tip: `${fmtDate(k, { day: 'numeric', month: 'short' })}: ${fmtV(vals[i])} ${meta.unit}` }))}
                  onPick={k => navigate(`/diary?date=${k}`)}
                />
              </div>
            </section>

            <section className="card">
              <div className="card-head"><h3>Weight</h3><span className="sub">{weights.length ? `${weights.at(-1)!.value} kg now` : ''}</span></div>
              {weights.length >= 2 ? <LineChart points={weights} color="var(--c-sleep)" unit="kg" /> : <p className="small muted">Log your weight weekly (tap + then Weight) to see the trend.</p>}
            </section>
          </div>

          <div>
            <section className="card">
              <div className="card-head"><h3>Goal hit rate</h3><span className="sub">{logged.length} of {range} days logged</span></div>
              <div className="stack">
                {rates.map(r => (
                  <div key={r.l} className="metric">
                    <div className="metric-top"><span className="name">{r.l}</span><span className="val">{r.v}%</span></div>
                    <div className="bar-track"><div className="bar-fill" style={{ width: `${r.v}%`, background: r.c }} /></div>
                  </div>
                ))}
              </div>
            </section>

            <section className="card">
              <div className="card-head"><h3>Where your calories come from</h3></div>
              <div className="split-bar">
                <i style={{ flex: split.protein, background: 'var(--c-protein)' }} />
                <i style={{ flex: split.carbs, background: 'var(--c-carbs)' }} />
                <i style={{ flex: split.fat, background: 'var(--c-fat)' }} />
              </div>
              <div className="split-legend num">
                <span><i className="dot" style={{ background: 'var(--c-protein)' }} /> Protein {Math.round(split.protein * 100)}%</span>
                <span><i className="dot" style={{ background: 'var(--c-carbs)' }} /> Carbs {Math.round(split.carbs * 100)}%</span>
                <span><i className="dot" style={{ background: 'var(--c-fat)' }} /> Fat {Math.round(split.fat * 100)}%</span>
              </div>
              <p className="tiny faint mt-12">Your plan targets about {Math.round((g.protein * 4 / g.kcal) * 100)}% protein, {Math.round((g.carbs * 4 / g.kcal) * 100)}% carbs and {Math.round((g.fat * 9 / g.kcal) * 100)}% fat.</p>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

function Analysis() {
  const store = usePlan();
  const a = useMemo(() => analyze(store.profile, store.goals!, store.getDay, store.foods, 60, undefined, store.data.settings.smoke), [store]);
  useEffect(() => { if (location.hash === '#analysis') document.getElementById('analysis')?.scrollIntoView({ block: 'start' }); }, []);
  const salah = store.data.settings.salah;
  const last = lastNDays(30).map(store.getDay);
  const prayed = last.reduce((n, d) => n + (d.prayers?.length ?? 0), 0);
  const prayDays = last.filter(d => d.prayers?.length).length;
  const good = a.foods.filter(f => f.verdict === 'good'), bad = a.foods.filter(f => f.verdict === 'limit');
  const ToneIc = ({ t }: { t: 'ok' | 'warn' | 'bad' }) => t === 'ok' ? <CheckCircle2 size={16} style={{ color: 'var(--ok)' }} /> : t === 'warn' ? <AlertTriangle size={16} style={{ color: 'var(--warn)' }} /> : <XCircle size={16} style={{ color: 'var(--bad)' }} />;

  return (
    <section className="card analysis" id="analysis">
      <div className="card-head"><h3><Lightbulb size={16} className="accent-ic" /> What's good and bad for you</h3><span className="sub">last 60 days · worked out on your phone</span></div>
      {a.needMore && <Notice>{a.needMore} Use <b>How do you feel?</b> on Today.</Notice>}

      {a.counts.length > 0 && (
        <div className="chips mt-12">{a.counts.map(c => <span key={c.id} className="chip static"><HeartPulse size={12} /> {SYMPTOM[c.id]?.name} · {c.days} {c.days === 1 ? 'day' : 'days'}</span>)}{a.fineDays > 0 && <span className="chip static ok-chip">Felt fine · {a.fineDays} days</span>}</div>
      )}

      <div className="cols mt-12">
        <div>
          <h4 className="an-h">Patterns in your logs</h4>
          {a.links.length ? (
            <ul className="an-list">
              {a.links.slice(0, 6).map((l, i) => (
                <li key={i}>
                  <span className={`tag ${l.strength === 'likely' ? 'warn' : ''}`}>{l.strength === 'likely' ? 'Likely' : 'Possible'}</span>
                  <div><b>{FACTOR_LABEL[l.factor].short} → {SYMPTOM[l.symptom].name.toLowerCase()}</b><div className="tiny muted">{linkText(l)}</div></div>
                </li>
              ))}
            </ul>
          ) : <p className="small muted">{a.counts.some(c => c.days >= 3) ? 'No clear pattern yet. Keep noting good and bad days.' : 'Once a problem shows up on 3 or more days, Nüdge checks what those days have in common.'}</p>}
          {a.cleared.length > 0 && (
            <div className="tiny faint mt-6">Not linked so far: {a.cleared.slice(0, 4).map(c => `${FACTOR_LABEL[c.factor].short.toLowerCase()} and ${SYMPTOM[c.symptom].name.toLowerCase()}`).join('; ')}.</div>
          )}

          <h4 className="an-h mt-12">Your habits</h4>
          {a.trends.length ? (
            <ul className="an-list">
              {a.trends.map(t => <li key={t.id}><ToneIc t={t.tone} /><div><b>{t.title}</b><div className="tiny muted">{t.body}</div></div></li>)}
              {salah.on && salah.track && prayDays > 0 && <li><Moon size={16} style={{ color: 'var(--c-sleep)' }} /><div><b>Salah: {Math.round((prayed / (30 * 5)) * 100)}% of prayers marked</b><div className="tiny muted">{prayed} prayers on {prayDays} of the last 30 days.</div></div></li>}
            </ul>
          ) : <p className="small muted">Log meals on at least 3 days to see how your eating compares with your goals.</p>}
        </div>
        <div>
          <h4 className="an-h">Foods: good for you</h4>
          {good.length ? <ul className="an-list">{good.map(f => <li key={f.food.id}><ThumbsUp size={15} style={{ color: 'var(--ok)' }} /><div><b>{f.name ?? f.food.name}</b><div className="tiny muted">{f.why}</div></div></li>)}</ul> : <p className="small muted">Foods you eat on 3+ days show up here.</p>}
          <h4 className="an-h mt-12">Foods: have less</h4>
          {bad.length ? <ul className="an-list">{bad.map(f => <li key={f.food.id}><ThumbsDown size={15} style={{ color: 'var(--bad)' }} /><div><b>{f.name ?? f.food.name}</b><div className="tiny muted">{f.why}</div></div></li>)}</ul> : <p className="small muted">Nothing flagged.</p>}
        </div>
      </div>
      <p className="tiny faint mt-12">These are patterns in what you logged, not a diagnosis. Two things showing up together doesn't always mean one causes the other. See a doctor for anything severe or that keeps coming back.</p>
    </section>
  );
}
