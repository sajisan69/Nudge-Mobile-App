import { useState } from 'react';
import { CalendarDays, Play, Square, Check, Coffee, Bell } from 'lucide-react';
import { usePlan } from '../state/store';
import { useSheets } from '../features/Shell';
import { useToast } from '../state/toast';
import { Button, Sheet, Field, Switch, Notice } from './ui';
import { PROGRAMS, PROGRAM } from '../data/programs';
import { ACTIVITY } from '../data/activities';
import { programOn, programProgress } from '../domain/program';
import { energy } from '../domain/plan';
import { cx, fmtDate, fmtTime, shiftKey, todayKey } from '../lib/util';

/** The running exercise program: today's session, the week ahead and progress. Or a prompt to start one. */
export function ProgramCard({ compact }: { compact?: boolean }) {
  const store = usePlan();
  const sheets = useSheets();
  const toast = useToast();
  const [picking, setPicking] = useState(false);
  const ps = store.data.settings.program;
  const t = todayKey();
  const now = programOn(ps, t);
  const activeMin = (k: string) => energy(store.profile, store.goals!, store.getDay(k), store.plannedMin(k)).activeMin;

  if (!ps || !now) {
    if (compact) return null;
    return (
      <section className="card program-card">
        <div className="card-head"><h3><CalendarDays size={16} style={{ color: 'var(--c-move)' }} /> Exercise program</h3></div>
        <p className="small muted">Pick a plan and a start day. Nüdge sets each day's session, reminds you, and fits it into your calorie budget.</p>
        <Button size="sm" variant="primary" className="mt-12" onClick={() => setPicking(true)}><Play size={15} /> Choose a program</Button>
        {picking && <ProgramPicker onClose={() => setPicking(false)} />}
      </section>
    );
  }

  const prog = programProgress(ps, t, activeMin);
  const s = now.session;
  const doneToday = s ? activeMin(t) >= s.min * 0.9 : false;
  const stop = () => {
    const old = ps;
    store.updateSettings(x => ({ ...x, program: null }));
    toast({ title: 'Program stopped', action: { label: 'Undo', run: () => store.updateSettings(x => ({ ...x, program: old })) } });
  };
  const weekStart = now.state === 'active' ? shiftKey(ps.start, (now.week - 1) * 7) : ps.start;
  const wk = now.state === 'finished' ? [] : now.program.plan[now.state === 'active' ? now.week - 1 : 0];

  return (
    <section className="card program-card">
      <div className="card-head">
        <h3><CalendarDays size={16} style={{ color: 'var(--c-move)' }} /> {now.program.name}</h3>
        <span className="sub">{now.state === 'active' ? `Week ${now.week} of ${now.program.weeks} · day ${now.day}` : now.state === 'upcoming' ? `Starts ${now.startsInDays === 1 ? 'tomorrow' : fmtDate(ps.start)}` : 'Finished'}</span>
      </div>

      {now.state === 'finished' ? (
        <Notice tone="ok">You finished it: {prog.done} of {prog.total} sessions done. Start the next level or repeat the last week.</Notice>
      ) : now.state === 'active' && (
        s ? (
          <div className={cx('prog-today', doneToday && 'done')}>
            <span className="prog-ic">{doneToday ? <Check size={18} /> : <Play size={18} />}</span>
            <div className="grow">
              <b>Today: {s.min} min {ACTIVITY[s.act]?.name.toLowerCase() ?? s.act}</b>
              <div className="tiny muted">{doneToday ? 'Done. Great job.' : s.note ?? `${activeMin(t)} of ${s.min} min so far`}</div>
            </div>
            {!doneToday && <Button size="sm" variant="primary" onClick={() => sheets.openActivity(t)}>Log</Button>}
          </div>
        ) : (
          <div className="prog-today rest"><span className="prog-ic"><Coffee size={18} /></span><div className="grow"><b>Rest day</b><div className="tiny muted">Easy walking is fine. Your calorie budget assumes no workout today.</div></div></div>
        )
      )}

      {!compact && wk.length > 0 && (
        <div className="prog-week">
          {wk.map((d, i) => {
            const k = shiftKey(weekStart, i);
            const done = d ? activeMin(k) >= d.min * 0.9 : false;
            return (
              <div key={i} className={cx('prog-day', k === t && 'today', !d && 'rest', done && 'done', k < t && d && !done && 'missed')} title={d ? `${d.min} min ${ACTIVITY[d.act]?.name ?? ''}` : 'Rest'}>
                <span>{fmtDate(k, { weekday: 'narrow' })}</span>
                <b className="num">{d ? d.min : '–'}</b>
              </div>
            );
          })}
        </div>
      )}

      {!compact && now.state !== 'upcoming' && prog.total > 0 && (
        <div className="metric mt-12">
          <div className="metric-top"><span className="name">Sessions done</span><span className="val num">{prog.done} / {prog.total}</span></div>
          <div className="bar-track"><div className="bar-fill" style={{ width: `${(prog.done / prog.total) * 100}%`, background: 'var(--c-move)' }} /></div>
          {prog.due > prog.done && <div className="tiny faint mt-6">{prog.due - prog.done} missed so far. Just carry on; don't double up.</div>}
        </div>
      )}

      {!compact && (
        <div className="row between mt-12 wrap">
          <span className="tiny faint row"><Bell size={13} /> {ps.remind ? (store.data.settings.salah.on && store.data.settings.salah.anchorWalk ? 'Reminder after Asr' : `Reminder at ${fmtTime(ps.time)}`) : 'No reminder'}</span>
          <div className="row">
            <Button size="sm" onClick={() => setPicking(true)}>Change</Button>
            <Button size="sm" variant="ghost" onClick={stop}><Square size={13} /> Stop</Button>
          </div>
        </div>
      )}
      {picking && <ProgramPicker onClose={() => setPicking(false)} />}
    </section>
  );
}

function ProgramPicker({ onClose }: { onClose: () => void }) {
  const store = usePlan();
  const toast = useToast();
  const cur = store.data.settings.program;
  const low = !!store.rec?.effects.lowImpact;
  const ramadan = store.data.settings.salah.ramadan;
  const list = [...PROGRAMS].sort((a, b) => Number(b.id === 'ramadan' && ramadan) - Number(a.id === 'ramadan' && ramadan) || Number(low && b.lowImpact) - Number(low && a.lowImpact));
  const [id, setId] = useState(cur?.id ?? list[0].id);
  const [start, setStart] = useState(cur?.start ?? todayKey());
  const [time, setTime] = useState(cur?.time ?? '17:30');
  const [remind, setRemind] = useState(cur?.remind ?? true);
  const p = PROGRAM[id];

  const go = () => {
    store.updateSettings(x => ({ ...x, program: { id, start, time, remind } }));
    toast({ title: `${p.name} ${start <= todayKey() ? 'started' : 'scheduled'}`, body: start === todayKey() ? 'Today\'s session is on your plan.' : `Starts ${fmtDate(start)}.` });
    onClose();
  };

  return (
    <Sheet title="Choose a program" onClose={onClose} icon={<CalendarDays size={18} />}
      footer={<Button variant="primary" block onClick={go}>{cur ? 'Save' : 'Start'} {p.name}</Button>}>
      <div className="stack-sm">
        {list.map(x => (
          <button key={x.id} className={cx('prog-opt', id === x.id && 'on')} onClick={() => setId(x.id)}>
            <div className="row between"><b>{x.name}</b><span className="tiny faint">{x.weeks} weeks</span></div>
            <div className="tiny muted">{x.desc}</div>
            <div className="tiny faint">{x.forWho}</div>
            <div className="chips mt-6">
              {x.lowImpact && <span className="tag ok">Low impact</span>}
              {low && !x.lowImpact && <span className="tag warn">Not ideal for your joints/back</span>}
              <span className="tag">{x.plan[0].filter(Boolean).length} days/week</span>
            </div>
          </button>
        ))}
      </div>
      <div className="grid-2 mt-12">
        <Field label="Start on"><input type="date" className="input" value={start} min={shiftKey(todayKey(), -28)} onChange={e => e.target.value && setStart(e.target.value)} /></Field>
        <Field label="Remind me at"><input type="time" className="input" value={time} onChange={e => e.target.value && setTime(e.target.value)} disabled={!remind} /></Field>
      </div>
      <div className="row between mt-12"><span className="small">Daily reminder</span><Switch checked={remind} onChange={setRemind} label="Daily reminder" /></div>
      <p className="tiny faint mt-12">Each week counts from your start day. Sessions get about 10% longer each week. On session days your calorie budget counts that session; on rest days it doesn't.</p>
    </Sheet>
  );
}
