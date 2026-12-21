import { useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { School, Coffee, Briefcase, ChevronRight, Lightbulb, BookOpen, Footprints, Utensils, Moon, Sparkles, Home, CalendarDays } from 'lucide-react';
import { usePlan } from '../state/store';
import { useToast } from '../state/toast';
import { Button } from './ui';
import { campusWindow, classesOn, dayKind, hasRoutine } from '../domain/routine';
import { classDayTips, fmt12, offDayPlan, pressure, type Block, type Tip, type TipInput } from '../domain/tips';
import { fmtMin } from '../domain/study';
import { cx, todayKey, toMin } from '../lib/util';
import type { DayLog } from '../types';

export function useTipInput(): TipInput {
  const store = usePlan();
  const t = todayKey();
  return useMemo(() => ({
    profile: store.profile, goals: store.goals, settings: store.data.settings, getDay: store.getDay, foods: store.foods,
    plannedMin: store.plannedMin, today: t, payments: store.data.payments, loans: store.data.loans,
  }), [store.data, store.profile, store.goals, store.foods, t]); // eslint-disable-line react-hooks/exhaustive-deps
}

export const BLOCK_ICON: Record<Block['kind'], typeof BookOpen> = { study: BookOpen, move: Footprints, meal: Utensils, salah: Moon, rest: Coffee, chore: Sparkles, sleep: Moon };

export function TipItem({ tip, compact }: { tip: Tip; compact?: boolean }) {
  const body = (
    <>
      <span className={cx('tip-dot', tip.tone)} />
      <span className="grow">
        <b>{tip.title}</b>
        {!compact && <small>{tip.why}</small>}
        {tip.try && <small className="tip-try">Try: {tip.try}</small>}
      </span>
      {tip.url && <ChevronRight size={16} className="faint" />}
    </>
  );
  return tip.url ? <Link to={tip.url} className={cx('tip', tip.tone)}>{body}</Link> : <div className={cx('tip', tip.tone)}>{body}</div>;
}

/** Top of Today: what kind of day it is, and what that means. */
export function DayCard({ noTips }: { noTips?: boolean } = {}) {
  const store = usePlan();
  const toast = useToast();
  const s = store.data.settings;
  const t = todayKey();
  const day = store.getDay(t);
  const x = useTipInput();
  const kind = dayKind(s, day);
  const [params, setParams] = useSearchParams();
  const set = (patch: Partial<DayLog>) => store.updateDay(t, d => ({ ...d, ...patch }));
  const setType = (dayType: DayLog['dayType']) => set({ dayType, campus: dayType === 'class' ? day.campus : dayType ? 'off' : undefined });

  // Tapping the morning "Going to varsity?" notification means yes.
  useEffect(() => {
    if (!params.get('campus')) return;
    params.delete('campus');
    setParams(params, { replace: true });
    if (day.campus == null) {
      set({ campus: 'on', dayType: 'class' });
      toast({ title: 'Varsity mode on', body: 'Water and smoke reminders while you\'re on campus.', action: { label: 'Undo', run: () => set({ campus: undefined, dayType: undefined }) } });
    }
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  if (kind === 'unknown' || (day.dayType == null && kind === 'off')) {
    const noRoutine = !hasRoutine(s) && !s.varsity.on;
    return (
      <section className="card day-card ask">
        <div className="day-q">
          <CalendarDays size={18} className="accent-ic" />
          <div className="grow"><b>{noRoutine ? 'What kind of day is today?' : 'No classes today. Is it your off day?'}</b>
            <small>{noRoutine ? 'Nüdge plans your day around it.' : 'Say yes and Nüdge plans it: study blocks, a walk and an early night.'}</small></div>
        </div>
        <div className="day-choices">
          <button onClick={() => setType('off')}><Home size={18} /> {noRoutine ? 'Off day' : 'Yes, off day'}</button>
          <button onClick={() => setType('class')}><School size={18} /> {noRoutine ? 'Class day' : 'I have classes'}</button>
          <button onClick={() => setType('busy')}><Briefcase size={18} /> Busy with other work</button>
        </div>
        {noRoutine && <Link to="/routine" className="link-btn mt-6">Add your class routine so Nüdge knows your class days <ChevronRight size={14} /></Link>}
      </section>
    );
  }

  if (kind === 'class') {
    const cls = classesOn(s, now.getDay());
    const w = campusWindow(s, day);
    const p = pressure(x);
    const tips = classDayTips(x).slice(0, 2);
    return (
      <section className={cx('card day-card class', day.campus === 'on' && 'on')}>
        <div className="row between">
          <h3 className="day-title"><School size={17} /> Class day</h3>
          <span className={cx('tag', p.level === 'Heavy' ? 'bad' : p.level === 'Moderate' ? 'warn' : 'ok')} title={p.reasons.join(', ')}>{p.level} day</span>
        </div>
        {cls.length > 0 && (
          <div className="class-list">{cls.map(c => {
            const live = nowMin >= toMin(c.start) && nowMin < toMin(c.end), done = nowMin >= toMin(c.end);
            return <div key={c.id} className={cx('class-row', live && 'live', done && 'done')}><span className="num">{fmt12(c.start)}</span><b>{c.subject}</b>{c.room && <small>{c.room}</small>}</div>;
          })}</div>
        )}
        {day.campus == null ? (
          <div className="row between wrap mt-6">
            <span className="small">Going to varsity today?</span>
            <span className="row"><Button size="sm" variant="ghost" onClick={() => set({ campus: 'off' })}>Not today</Button><Button size="sm" variant="primary" onClick={() => set({ campus: 'on' })}>Yes</Button></span>
          </div>
        ) : day.campus === 'on' ? (
          <div className="row between wrap mt-6">
            <span className="small"><b>At varsity</b>{w ? ` until ${fmt12(w.end)}` : ''}<span className="tiny faint" style={{ display: 'block' }}>Water every {s.varsity.waterEvery} min{s.smoke.on && s.varsity.smokeEvery ? ` · smoke check every ${s.varsity.smokeEvery} min` : ''}</span></span>
            <Button size="sm" variant="ghost" onClick={() => set({ campus: 'off' })}>I'm home</Button>
          </div>
        ) : (
          <div className="row between wrap mt-6"><span className="small muted">Not going to varsity today</span>
            <span className="row"><button className="link-btn" onClick={() => setType('off')}>Make it an off day</button><button className="link-btn" onClick={() => set({ campus: undefined })}>Change</button></span></div>
        )}
        {!noTips && tips.length > 0 && <div className="tip-list mt-12">{tips.map(tp => <TipItem key={tp.id} tip={tp} compact />)}</div>}
        <div className="row between mt-6">
          {noTips ? <span /> : <Link to="/tips" className="link-btn"><Lightbulb size={14} /> Tips for today</Link>}
          {day.dayType !== 'off' && <button className="link-btn faint" onClick={() => setType('off')}>No classes today?</button>}
        </div>
      </section>
    );
  }

  if (kind === 'off') {
    const plan = offDayPlan(x);
    const next = plan.blocks.filter(b => (b.end ?? b.at + 30) > nowMin && b.kind !== 'salah').slice(0, 3);
    return (
      <section className="card day-card off">
        <div className="row between">
          <h3 className="day-title"><Home size={17} /> Off day</h3>
          <span className="tag">Study {fmtMin(plan.studyMin)}</span>
        </div>
        <div className="block-list">{next.map((b, i) => {
          const I = BLOCK_ICON[b.kind];
          return <div key={i} className={cx('block-row', b.kind)}><span className="num">{fmt12(b.at)}</span><I size={15} /><span className="grow"><b>{b.title}</b>{b.sub && <small>{b.sub}</small>}</span></div>;
        })}</div>
        <div className="row between mt-6">
          <Link to="/tips" className="link-btn">Full plan for today <ChevronRight size={14} /></Link>
          <button className="link-btn faint" onClick={() => setType(undefined)}>Change</button>
        </div>
      </section>
    );
  }

  return (
    <section className="card day-card busy">
      <div className="row between">
        <h3 className="day-title"><Briefcase size={17} /> Busy day</h3>
        <button className="link-btn faint" onClick={() => setType(undefined)}>Change</button>
      </div>
      <p className="small muted">Keep the basics: meals on time, water with you, and 25 minutes of study if you get a gap. Nüdge won't push the rest today.</p>
    </section>
  );
}
