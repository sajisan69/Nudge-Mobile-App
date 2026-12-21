import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lightbulb, ChevronRight, ThumbsUp, Gauge, CalendarDays, ListChecks } from 'lucide-react';
import { usePlan } from '../../state/store';
import { DayCard, TipItem, useTipInput, BLOCK_ICON } from '../../components/DayCard';
import { classDayTips, fmt12, moneyTips, offDayPlan, patternTips, pressure } from '../../domain/tips';
import { dayKind, hasRoutine } from '../../domain/routine';
import { fmtMin } from '../../domain/study';
import { cx, lastNDays, todayKey } from '../../lib/util';

export function TipsPage() {
  const store = usePlan();
  const x = useTipInput();
  const s = store.data.settings;
  const t = todayKey();
  const day = store.getDay(t);
  const kind = dayKind(s, day);
  // Today's tips are shown with today's plan; don't repeat them below.
  const todayTitles = useMemo(() => new Set(kind === 'class' ? classDayTips(x).map(a => a.title) : kind === 'off' ? offDayPlan(x).tips.map(a => a.title) : []), [x, kind]);
  const all = useMemo(() => [...patternTips(x), ...moneyTips(store.data.payments, store.data.loans, t)].filter(a => !todayTitles.has(a.title)).sort((a, b) => b.weight - a.weight), [x, store.data.payments, store.data.loans, t, todayTitles]);
  const fix = all.filter(a => a.tone !== 'good'), good = all.filter(a => a.tone === 'good');
  const [more, setMore] = useState(false);
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();

  // What to log so tips get better.
  const past = lastNDays(14, t).map(store.getDay);
  const need: { text: string; to: string }[] = [];
  if (!hasRoutine(s)) need.push({ text: 'Add your class routine: tips compare class days with off days', to: '/routine' });
  if (past.filter(d => d.sleepH != null).length < 3) need.push({ text: 'Log sleep (or let the phone estimate it)', to: '/sleep' });
  if (!s.well.screen) need.push({ text: 'Turn on screen time', to: '/sleep' });
  if (past.filter(d => d.food.length).length < 3) need.push({ text: 'Log meals on at least 3 days', to: '/diary' });

  return (
    <div className="page">
      <header className="page-head">
        <div><div className="eyebrow">Tips</div><h1>Tips for you</h1></div>
      </header>
      <p className="small muted page-lead">Worked out from your own logs over the last two weeks. Each tip says what it's based on.</p>

      <div className="cols">
        <div>
          {kind === 'class' && <ClassDay />}
          {kind === 'off' && day.dayType === 'off' && <OffDay nowMin={nowMin} />}
          {(kind === 'unknown' || kind === 'busy' || (kind === 'off' && day.dayType !== 'off')) && <DayCard />}
        </div>
        <div>
          <section className="card">
            <div className="card-head"><h3><Lightbulb size={16} className="accent-ic" /> What your logs show</h3><span className="sub">{fix.length}</span></div>
            {fix.length ? <div className="tip-list">{(more ? fix : fix.slice(0, 6)).map(tp => <TipItem key={tp.id} tip={tp} />)}
              {fix.length > 6 && <button className="link-btn mt-6" onClick={() => setMore(m => !m)}>{more ? 'Show fewer' : `Show ${fix.length - 6} more`}</button>}</div>
              : <p className="small muted">Nothing to fix right now{past.filter(d => d.food.length).length < 3 ? ', but there isn\'t much to go on yet' : ''}.</p>}
          </section>
          {good.length > 0 && (
            <section className="card">
              <div className="card-head"><h3><ThumbsUp size={16} style={{ color: 'var(--ok)' }} /> Going well</h3></div>
              <div className="tip-list">{good.map(tp => <TipItem key={tp.id} tip={tp} />)}</div>
            </section>
          )}
          {need.length > 0 && (
            <section className="card">
              <div className="card-head"><h3><ListChecks size={16} className="accent-ic" /> Get better tips</h3></div>
              <div className="todo-list">{need.map(n => <Link key={n.to + n.text} to={n.to} className="todo"><span className="grow"><b>{n.text}</b></span><ChevronRight size={16} className="faint" /></Link>)}</div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function ClassDay() {
  const x = useTipInput();
  const p = pressure(x);
  const tips = classDayTips(x);
  return (
    <>
      <DayCard noTips />
      <section className="card">
        <div className="card-head"><h3><Gauge size={16} className="accent-ic" /> How heavy is today</h3><span className={cx('tag', p.level === 'Heavy' ? 'bad' : p.level === 'Moderate' ? 'warn' : 'ok')}>{p.level}</span></div>
        <div className="pressure"><i style={{ width: `${p.score}%` }} className={p.level.toLowerCase()} /></div>
        <p className="small muted mt-6">{p.reasons.length ? p.reasons.join(' · ') : 'An easy day. Use it to get ahead.'}</p>
      </section>
      <section className="card">
        <div className="card-head"><h3><CalendarDays size={16} className="accent-ic" /> For today</h3></div>
        {tips.length ? <div className="tip-list">{tips.map(tp => <TipItem key={tp.id} tip={tp} />)}</div> : <p className="small muted">Nothing special today. Drink water, eat on time, and review today's lectures tonight.</p>}
      </section>
    </>
  );
}

function OffDay({ nowMin }: { nowMin: number }) {
  const x = useTipInput();
  const plan = offDayPlan(x);
  return (
    <>
      <section className="card">
        <div className="card-head"><h3><CalendarDays size={16} className="accent-ic" /> Your off-day plan</h3><span className="sub">study {fmtMin(plan.studyMin)}</span></div>
        <div className="timeline">{plan.blocks.map((b, i) => {
          const I = BLOCK_ICON[b.kind];
          const past = (b.end ?? b.at + 30) <= nowMin;
          return (
            <div key={i} className={cx('tl-row', b.kind, past && 'past')}>
              <span className="tl-time num">{fmt12(b.at)}</span>
              <span className="tl-ic"><I size={15} /></span>
              <span className="grow"><b>{b.title}</b>{b.sub && <small>{b.sub}</small>}</span>
            </div>
          );
        })}</div>
        <p className="tiny faint mt-6">A guide, not a timetable. Started late? Shift everything and keep the walk and bedtime.</p>
      </section>
      {plan.tips.length > 0 && <section className="card"><div className="tip-list">{plan.tips.map(tp => <TipItem key={tp.id} tip={tp} />)}</div></section>}
    </>
  );
}
