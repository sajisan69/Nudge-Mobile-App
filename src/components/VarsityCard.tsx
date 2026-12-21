import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { School, GraduationCap, ChevronRight } from 'lucide-react';
import { usePlan } from '../state/store';
import { useToast } from '../state/toast';
import { Button } from './ui';
import { countdown, EXAM_LABEL, fmtMin, goalFor, isClassDay, studiedMin, upcoming } from '../domain/study';
import { cx, fmtTime, todayKey } from '../lib/util';

/** "Going to varsity today?" on class days; on-campus mode turns on water and smoke nudges. */
export function VarsityCard() {
  const store = usePlan();
  const toast = useToast();
  const v = store.data.settings.varsity;
  const t = todayKey();
  const day = store.getDay(t);
  const [params, setParams] = useSearchParams();
  const setCampus = (c: 'on' | 'off' | undefined) => store.updateDay(t, d => ({ ...d, campus: c }));

  // Tapping the morning notification means "yes".
  useEffect(() => {
    if (!params.get('campus')) return;
    params.delete('campus');
    setParams(params, { replace: true });
    if (v.on && day.campus == null) {
      setCampus('on');
      toast({ title: 'Varsity mode on', body: 'Water and smoke reminders until ' + fmtTime(v.end) + '.', action: { label: 'Undo', run: () => setCampus(undefined) } });
    }
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!v.on || !isClassDay(v, new Date())) return null;
  const smoke = store.data.settings.smoke.on && v.smokeEvery > 0;
  return (
    <section className={cx('card tight varsity-card', day.campus === 'on' && 'on')}>
      {day.campus == null ? (
        <div className="row between wrap">
          <span className="small"><School size={15} style={{ verticalAlign: -2 }} /> Going to varsity today?</span>
          <span className="row"><Button size="sm" variant="ghost" onClick={() => setCampus('off')}>Not today</Button><Button size="sm" variant="primary" onClick={() => setCampus('on')}>Yes</Button></span>
        </div>
      ) : day.campus === 'on' ? (
        <div className="row between wrap">
          <span className="small"><School size={15} style={{ verticalAlign: -2 }} /> <b>At varsity</b> · {fmtTime(v.start)}–{fmtTime(v.end)}<span className="tiny faint" style={{ display: 'block' }}>Water every {v.waterEvery} min{smoke ? ` · smoke check every ${v.smokeEvery} min` : ''}</span></span>
          <Button size="sm" variant="ghost" onClick={() => setCampus('off')}>I'm home</Button>
        </div>
      ) : (
        <div className="row between"><span className="small muted"><School size={15} style={{ verticalAlign: -2 }} /> No varsity today</span><button className="link-btn" onClick={() => setCampus(undefined)}>Change</button></div>
      )}
    </section>
  );
}

/** Study today and the next exam. */
export function StudyCard() {
  const store = usePlan();
  const st = store.data.settings.study;
  const t = todayKey();
  const next = upcoming(st, t)[0];
  const done = studiedMin(store.getDay(t));
  const goal = goalFor(st, t);
  if (!next && !done && !st.exams.length) return null;
  return (
    <Link to="/study" className="card link study-card">
      <div className="row between">
        <b className="small"><GraduationCap size={15} style={{ verticalAlign: -2 }} /> Study {fmtMin(done)} / {fmtMin(goal)}</b>
        <ChevronRight size={16} className="faint" />
      </div>
      <div className="bar-track mt-6"><div className="bar-fill" style={{ width: `${Math.min(100, (done / goal) * 100)}%`, background: 'var(--accent)' }} /></div>
      {next && <div className={cx('small mt-6', next.days <= 2 ? 'warn-text' : 'muted')}>{next.subject} {EXAM_LABEL[next.kind].toLowerCase()} {countdown(next.days)}</div>}
    </Link>
  );
}
