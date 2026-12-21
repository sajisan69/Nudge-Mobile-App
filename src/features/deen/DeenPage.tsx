import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Moon, HandCoins, RotateCcw, Minus, Trash2, Settings2, Check } from 'lucide-react';
import { usePlan } from '../../state/store';
import { useToast } from '../../state/toast';
import { Button, Segmented, TextInput, Stepper } from '../../components/ui';
import { PRAYERS } from '../../domain/salah';
import { PRAYER_IDS, TASBIH, DAAN_KINDS, spanDays, salahStats, tasbihTotals, daanList, type Span } from '../../domain/deen';
import { cx, fmtDate, money, num, parseKey, todayKey, uid } from '../../lib/util';
import type { PrayerId } from '../../types';

export function DeenPage() {
  const store = usePlan();
  const [span, setSpan] = useState<Span>('week');
  const [offset, setOffset] = useState(0);
  const { keys, label } = spanDays(span, offset);
  const days = keys.map(store.getDay);

  return (
    <div className="page">
      <header className="page-head">
        <div><div className="eyebrow">Deen</div><h1>Salah, tasbih & daan</h1></div>
        <Segmented size="sm" value={span} onChange={v => { setSpan(v); setOffset(0); }} options={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />
      </header>
      <div className="row between deen-range">
        <button className="icon-btn filled" aria-label="Earlier" onClick={() => setOffset(o => o + 1)}><ChevronLeft size={18} /></button>
        <b>{label}</b>
        <button className="icon-btn filled" aria-label="Later" disabled={offset === 0} onClick={() => setOffset(o => Math.max(0, o - 1))}><ChevronRight size={18} /></button>
      </div>

      <div className="cols">
        <div>
          <SalahSection keys={keys} span={span} />
          <DaanSection keys={keys} days={days} />
        </div>
        <div>
          <TasbihSection keys={keys} />
        </div>
      </div>
    </div>
  );
}

function SalahSection({ keys, span }: { keys: string[]; span: Span }) {
  const store = usePlan();
  const t = todayKey();
  const days = keys.map(store.getDay);
  const from = Object.values(store.data.days).filter(d => d.prayers?.length).map(d => d.date).sort()[0] ?? t;
  const st = salahStats(days, t, from);
  const pct = st.possible ? Math.round((st.prayed / st.possible) * 100) : 0;
  const toggle = (k: string, p: PrayerId) => store.updateDay(k, d => {
    const s = new Set(d.prayers ?? []);
    if (s.has(p)) s.delete(p); else s.add(p);
    return { ...d, prayers: PRAYER_IDS.filter(x => s.has(x)) };
  });

  return (
    <section className="card">
      <div className="card-head"><h3><Moon size={16} style={{ color: 'var(--c-sleep)' }} /> Salah</h3><Link to="/reminders#salah" className="link-btn">Times & reminders <ChevronRight size={14} /></Link></div>
      <div className="deen-stats">
        <div><b className="num">{st.prayed}</b><span>of {st.possible} prayers</span></div>
        <div><b className="num">{pct}%</b><span>prayed</span></div>
        <div><b className="num">{st.fullDays}</b><span>days all 5</span></div>
      </div>
      <div className="stack-sm mt-12">
        {PRAYERS.map(p => (
          <div key={p.id} className="metric">
            <div className="metric-top"><span className="name">{p.name} <span className="faint tiny">{p.bn}</span></span><span className="val num">{st.per[p.id]} / {st.days}</span></div>
            <div className="bar-track"><div className="bar-fill" style={{ width: `${st.days ? (st.per[p.id] / st.days) * 100 : 0}%`, background: 'var(--c-sleep)' }} /></div>
          </div>
        ))}
      </div>

      {span === 'week' ? (
        <div className="salah-grid mt-12">
          <span />{PRAYERS.map(p => <span key={p.id} className="tiny faint">{p.name.slice(0, 3)}</span>)}
          {keys.map(k => (
            <div key={k} className="contents">
              <span className={cx('tiny', k === t ? 'bold' : 'faint')}>{fmtDate(k, { weekday: 'short' })}</span>
              {PRAYER_IDS.map(p => {
                const on = store.getDay(k).prayers?.includes(p);
                return <button key={p} className={cx('sg-dot', on && 'on')} disabled={k > t} aria-label={`${p} ${k}`} aria-pressed={!!on} onClick={() => toggle(k, p)}>{on && <Check size={12} />}</button>;
              })}
            </div>
          ))}
        </div>
      ) : (
        <div className="salah-month mt-12">
          {['Sa', 'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr'].map(d => <span key={d} className="tiny faint sm-head">{d}</span>)}
          {Array.from({ length: (parseKey(keys[0]).getDay() + 1) % 7 }, (_, i) => <span key={`b${i}`} />)}
          {keys.map(k => {
            const n = store.getDay(k).prayers?.length ?? 0;
            return <Link key={k} to={`/diary?date=${k}`} className={cx('sm-cell', k > t && 'future', k === t && 'today')} style={{ '--lv': n / 5 } as React.CSSProperties} title={`${fmtDate(k)}: ${n} of 5`}><span>{+k.slice(8)}</span></Link>;
          })}
        </div>
      )}
      <p className="tiny faint mt-6">{span === 'week' ? 'Tap a dot to mark a prayer you missed ticking.' : 'Darker = more prayers that day. Tap a day to open it.'}{from > keys[0] && from <= t ? ` Counted from ${fmtDate(from, { day: 'numeric', month: 'short' })}, when you started.` : ''}</p>
    </section>
  );
}

function TasbihSection({ keys }: { keys: string[] }) {
  const store = usePlan();
  const toast = useToast();
  const t = todayKey();
  const cur = TASBIH.find(x => x.id === store.data.settings.deen.tasbih) ?? TASBIH[0];
  const today = store.getDay(t).dhikr?.[cur.id] ?? 0;
  const round = today % cur.target;
  const rounds = Math.floor(today / cur.target);
  const totals = tasbihTotals(keys.map(store.getDay));
  const totalAll = Object.values(totals).reduce((a, b) => a + b, 0);
  const pick = (id: string) => store.updateSettings(s => ({ ...s, deen: { ...s.deen, tasbih: id } }));
  const add = (n: number) => {
    store.updateDay(t, d => ({ ...d, dhikr: { ...d.dhikr, [cur.id]: Math.max(0, (d.dhikr?.[cur.id] ?? 0) + n) } }));
    if (n > 0) {
      if ((today + 1) % cur.target === 0) { navigator.vibrate?.([80, 60, 80]); toast({ title: `${cur.label} × ${cur.target}`, body: 'Round complete. MashaAllah.' }); }
      else navigator.vibrate?.(12);
    }
  };
  const resetRound = () => round > 0 && store.updateDay(t, d => ({ ...d, dhikr: { ...d.dhikr, [cur.id]: (d.dhikr?.[cur.id] ?? 0) - round } }));

  return (
    <section className="card">
      <div className="card-head"><h3>Tasbih</h3><span className="sub">today: {today} · {rounds} {rounds === 1 ? 'round' : 'rounds'}</span></div>
      <div className="chips">{TASBIH.map(x => <button key={x.id} className={cx('chip', x.id === cur.id && 'on')} onClick={() => pick(x.id)}>{x.label}</button>)}</div>
      <button className="tasbih-btn" onClick={() => add(1)} aria-label={`Count ${cur.label}`}>
        <svg viewBox="0 0 100 100" className="tasbih-ring" aria-hidden="true">
          <circle cx="50" cy="50" r="45" className="trk" />
          <circle cx="50" cy="50" r="45" className="fill" style={{ strokeDasharray: `${(round / cur.target) * 282.7} 282.7` }} />
        </svg>
        <span className="tasbih-ar" lang="ar" dir="rtl">{cur.ar}</span>
        <b className="num">{round}</b>
        <small>of {cur.target} · tap anywhere here</small>
      </button>
      <div className="row between">
        <Button size="sm" variant="ghost" onClick={() => add(-1)} disabled={today === 0}><Minus size={14} /> Undo one</Button>
        <Button size="sm" variant="ghost" onClick={resetRound} disabled={round === 0}><RotateCcw size={14} /> Restart round</Button>
      </div>
      <div className="divider" />
      <div className="row between"><b className="small">This {keys.length > 7 ? 'month' : 'week'}</b><span className="small num">{totalAll.toLocaleString()} in total</span></div>
      {totalAll > 0 ? (
        <div className="stack-sm mt-6">{TASBIH.filter(x => totals[x.id]).map(x => <div key={x.id} className="row between small"><span>{x.label}</span><span className="num muted">{totals[x.id].toLocaleString()}</span></div>)}</div>
      ) : <p className="tiny faint mt-6">Counts are saved per day, so you can see your week and month.</p>}
    </section>
  );
}

function DaanSection({ keys, days }: { keys: string[]; days: ReturnType<ReturnType<typeof usePlan>['getDay']>[] }) {
  const store = usePlan();
  const toast = useToast();
  const t = todayKey();
  const [amount, setAmount] = useState('');
  const [kind, setKind] = useState(DAAN_KINDS[0]);
  const [note, setNote] = useState('');
  const [goalEdit, setGoalEdit] = useState(false);
  const list = daanList(days);
  const total = list.reduce((a, x) => a + x.amount, 0);
  const goal = store.data.settings.deen.daanGoal;
  const monthTotal = daanList(spanDays('month').keys.map(store.getDay)).reduce((a, x) => a + x.amount, 0);
  const byKind = DAAN_KINDS.map(k => ({ k, v: list.filter(x => x.kind === k).reduce((a, x) => a + x.amount, 0) })).filter(x => x.v > 0);

  const addDaan = () => {
    const a = Math.round(num(amount));
    if (a <= 0) return;
    const e = { id: uid(), amount: a, kind, note: note.trim().slice(0, 80), at: Date.now() };
    store.updateDay(t, d => ({ ...d, daan: [...(d.daan ?? []), e] }));
    setAmount(''); setNote('');
    toast({ title: `${money(a)} ${kind.toLowerCase()} noted`, body: 'May Allah accept it.', action: { label: 'Undo', run: () => store.updateDay(t, d => ({ ...d, daan: (d.daan ?? []).filter(x => x.id !== e.id) })) } });
  };
  const remove = (date: string, id: string) => store.updateDay(date, d => ({ ...d, daan: (d.daan ?? []).filter(x => x.id !== id) }));

  return (
    <section className="card">
      <div className="card-head"><h3><HandCoins size={16} style={{ color: 'var(--c-money)' }} /> Daan</h3><button className="icon-btn sm" aria-label="Monthly goal" onClick={() => setGoalEdit(v => !v)}><Settings2 size={15} /></button></div>
      <div className="deen-stats">
        <div><b className="num">{money(total)}</b><span>{keys.length > 7 ? 'this month' : 'this week'}</span></div>
        <div><b className="num">{list.length}</b><span>{list.length === 1 ? 'time' : 'times'}</span></div>
        {goal > 0 && <div><b className="num">{Math.min(100, Math.round((monthTotal / goal) * 100))}%</b><span>of {money(goal)} a month</span></div>}
      </div>
      {goalEdit && (
        <div className="rem-row mt-6"><span>Monthly goal</span><Stepper value={goal} step={100} max={1_000_000} format={v => (v ? money(v) : 'None')} onChange={v => store.updateSettings(s => ({ ...s, deen: { ...s.deen, daanGoal: v } }))} /></div>
      )}
      {goal > 0 && <div className="bar-track mt-6"><div className="bar-fill" style={{ width: `${Math.min(100, (monthTotal / goal) * 100)}%`, background: 'var(--c-money)' }} /></div>}

      <form className="stack-sm mt-12" onSubmit={e => { e.preventDefault(); addDaan(); }}>
        <div className="chips">{DAAN_KINDS.map(k => <button type="button" key={k} className={cx('chip', kind === k && 'on')} onClick={() => setKind(k)}>{k}</button>)}</div>
        <div className="row">
          <TextInput type="number" inputMode="numeric" min={1} placeholder="Amount" value={amount} onChange={e => setAmount(e.target.value)} suffix="৳" />
          <Button type="submit" variant="primary" disabled={!(num(amount) > 0)}>Add</Button>
        </div>
        <TextInput placeholder="Note (optional): masjid, a neighbour…" value={note} onChange={e => setNote(e.target.value)} maxLength={80} />
      </form>

      {byKind.length > 1 && <div className="chips mt-12">{byKind.map(x => <span key={x.k} className="chip static">{x.k} · {money(x.v)}</span>)}</div>}
      {list.length > 0 && (
        <div className="list mt-12">
          {list.slice(0, 20).map(x => (
            <div key={x.id} className="row between daan-row">
              <div className="grow"><b className="small">{money(x.amount)}</b> <span className="tiny muted">{x.kind}{x.note ? ` · ${x.note}` : ''}</span><div className="tiny faint">{fmtDate(x.date)}</div></div>
              <button className="icon-btn sm" aria-label="Delete" onClick={() => remove(x.date, x.id)}><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
      )}
      <p className="tiny faint mt-12">Private, on your phone only. Not counted in your Money budget.</p>
    </section>
  );
}
