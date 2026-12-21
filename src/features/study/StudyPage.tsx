import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Camera, Plus, Trash2, Check, CalendarClock, Settings2, GraduationCap } from 'lucide-react';
import { usePlan } from '../../state/store';
import { useToast } from '../../state/toast';
import { Button, Segmented, Stepper, TextInput, Switch, Empty } from '../../components/ui';
import { EXAM_KINDS, EXAM_LABEL, bySubject, countdown, fmtMin, goalFor, studiedMin, studyWeek, upcoming } from '../../domain/study';
import { cx, fmtDate, fmtTime, lastNDays, todayKey, uid } from '../../lib/util';
import type { Exam, StudySettings } from '../../types';

export function StudyPage() {
  const store = usePlan();
  const toast = useToast();
  const st = store.data.settings.study;
  const t = todayKey();
  const day = store.getDay(t);
  const done = studiedMin(day);
  const goal = goalFor(st, t);
  const set = (fn: (s: StudySettings) => StudySettings) => store.updateSettings(s => ({ ...s, study: fn(s.study) }));
  const [subject, setSubject] = useState(st.subjects[0] ?? '');
  const [mins, setMins] = useState(45);
  const [edit, setEdit] = useState(false);
  const week = studyWeek(store.getDay, t);
  const wkMax = Math.max(goal, ...week.map(w => w.min), 1);
  const next = upcoming(st, t);
  const past = st.exams.filter(e => e.done || e.date < t).sort((a, b) => b.date.localeCompare(a.date));
  const subjMonth = bySubject(lastNDays(30).map(store.getDay));

  const logStudy = (m = mins) => {
    const e = { id: uid(), subject: subject.trim() || 'General', min: m, at: Date.now() };
    store.updateDay(t, d => ({ ...d, study: [...(d.study ?? []), e] }));
    if (subject.trim() && !st.subjects.includes(subject.trim())) set(s => ({ ...s, subjects: [...s.subjects, subject.trim()].slice(-20) }));
    const after = done + m;
    toast({ title: `${fmtMin(m)} of ${e.subject}`, body: after >= goal ? 'Daily study goal reached. Well done.' : `${fmtMin(goal - after)} to go today.`, action: { label: 'Undo', run: () => store.updateDay(t, d => ({ ...d, study: (d.study ?? []).filter(x => x.id !== e.id) })) } });
  };

  return (
    <div className="page">
      <header className="page-head">
        <div><div className="eyebrow">Study</div><h1>Study tracker</h1></div>
        <span className="row">
          <Link to="/routine?import=exam" className="btn sm"><Camera size={15} /> Exam routine</Link>
          <button className="icon-btn filled" aria-label="Study settings" onClick={() => setEdit(v => !v)}><Settings2 size={18} /></button>
        </span>
      </header>

      {edit && (
        <section className="card">
          <div className="card-head"><h3>Settings</h3></div>
          <div className="rem-row"><span>Daily study goal</span><Stepper value={st.goalMin} step={15} min={15} max={720} format={fmtMin} onChange={v => set(s => ({ ...s, goalMin: v }))} /></div>
          <div className="rem-row"><span>Exam & study reminders</span><Switch checked={st.remind} onChange={v => set(s => ({ ...s, remind: v }))} /></div>
          {st.remind && <div className="rem-row"><span>Remind me at</span><input type="time" className="input time-input" value={st.remindTime} onChange={e => e.target.value && set(s => ({ ...s, remindTime: e.target.value }))} /></div>}
          <p className="tiny faint">Exams remind you 3 days before, the day before (at this time) and on the morning. If you haven't hit your goal, you get a nudge at this time too. The goal goes up by half in the week before a mid or final.</p>
        </section>
      )}

      <div className="cols">
        <div>
          <section className="card">
            <div className="card-head"><h3><BookOpen size={16} className="accent-ic" /> Today</h3><span className="sub num">{fmtMin(done)} / {fmtMin(goal)}</span></div>
            <div className="bar-track"><div className="bar-fill" style={{ width: `${Math.min(100, (done / goal) * 100)}%`, background: 'var(--accent)' }} /></div>
            {goal > st.goalMin && <div className="tiny faint mt-6">Goal raised: a big exam is within a week.</div>}
            <div className="stack-sm mt-12">
              <TextInput list="subjects" placeholder="Subject, e.g. Physics" value={subject} onChange={e => setSubject(e.target.value)} maxLength={40} />
              <datalist id="subjects">{st.subjects.map(s => <option key={s} value={s} />)}</datalist>
              {st.subjects.length > 0 && <div className="chips">{st.subjects.slice(-8).map(s => <button key={s} className={cx('chip', s === subject && 'on')} onClick={() => setSubject(s)}>{s}</button>)}</div>}
              <div className="row between wrap">
                <Segmented size="sm" value={mins} onChange={setMins} options={[{ value: 25, label: '25m' }, { value: 45, label: '45m' }, { value: 60, label: '1h' }, { value: 90, label: '1½h' }, { value: 120, label: '2h' }]} />
                <Button variant="primary" onClick={() => logStudy()}><Plus size={16} /> Log</Button>
              </div>
            </div>
            {(day.study?.length ?? 0) > 0 && (
              <div className="list mt-12">{day.study!.map(s => (
                <div key={s.id} className="row between daan-row"><span className="small"><b>{s.subject}</b> · {fmtMin(s.min)}</span>
                  <button className="icon-btn sm" aria-label="Delete" onClick={() => store.updateDay(t, d => ({ ...d, study: (d.study ?? []).filter(x => x.id !== s.id) }))}><Trash2 size={14} /></button></div>
              ))}</div>
            )}
          </section>

          <section className="card">
            <div className="card-head"><h3>Last 7 days</h3><span className="sub num">{fmtMin(week.reduce((a, w) => a + w.min, 0))}</span></div>
            <div className="study-bars">
              {week.map(w => (
                <div key={w.date} className={cx('study-bar', w.date === t && 'today')} title={`${fmtDate(w.date)}: ${fmtMin(w.min)}`}>
                  <div className="sb2-track"><i style={{ height: `${(w.min / wkMax) * 100}%` }} className={cx(w.min >= st.goalMin && 'met')} /></div>
                  <span>{fmtDate(w.date, { weekday: 'narrow' })}</span>
                </div>
              ))}
            </div>
            {subjMonth.length > 0 && <div className="chips mt-12">{subjMonth.slice(0, 6).map(([s, m]) => <span key={s} className="chip static">{s} · {fmtMin(m)}</span>)}</div>}
          </section>
        </div>

        <div>
          <ExamForm subjects={st.subjects} onAdd={e => { set(s => ({ ...s, exams: [...s.exams, e], subjects: s.subjects.includes(e.subject) ? s.subjects : [...s.subjects, e.subject].slice(-20) })); toast({ title: `${EXAM_LABEL[e.kind]} added`, body: `${e.subject} · ${fmtDate(e.date)}${st.remind ? '. You\'ll get reminders.' : ''}` }); }} />

          <section className="card">
            <div className="card-head"><h3><CalendarClock size={16} className="accent-ic" /> Coming up</h3><span className="sub">{next.length}</span></div>
            {next.length ? (
              <div className="stack-sm">{next.map(e => (
                <div key={e.id} className={cx('exam-row', e.days <= 2 && 'soon')}>
                  <div className="exam-days num"><b>{e.days}</b><span>{e.days === 1 ? 'day' : 'days'}</span></div>
                  <div className="grow">
                    <b>{e.subject} · {EXAM_LABEL[e.kind]}</b>
                    <div className="tiny muted">{fmtDate(e.date, { weekday: 'short', day: 'numeric', month: 'short' })}{e.time ? ` · ${fmtTime(e.time)}` : ''} · {countdown(e.days)}{e.note ? ` · ${e.note}` : ''}</div>
                  </div>
                  <button className="icon-btn sm" aria-label="Mark done" onClick={() => set(s => ({ ...s, exams: s.exams.map(x => (x.id === e.id ? { ...x, done: true } : x)) }))}><Check size={15} /></button>
                  <button className="icon-btn sm" aria-label="Delete" onClick={() => set(s => ({ ...s, exams: s.exams.filter(x => x.id !== e.id) }))}><Trash2 size={14} /></button>
                </div>
              ))}</div>
            ) : <Empty icon={<GraduationCap size={28} />}>No exams coming up. Add your CTs, mids and finals to get countdowns and reminders.</Empty>}
          </section>

          {past.length > 0 && (
            <section className="card">
              <div className="card-head"><h3>Done</h3></div>
              <div className="stack-sm">{past.slice(0, 10).map(e => (
                <div key={e.id} className="row between small">
                  <span><b>{e.subject}</b> · {EXAM_LABEL[e.kind]} <span className="faint tiny">{fmtDate(e.date)}</span></span>
                  <span className="row">
                    <input className="input marks-input num" inputMode="decimal" placeholder="marks" defaultValue={e.marks ?? ''} aria-label="Marks"
                      onBlur={ev => set(s => ({ ...s, exams: s.exams.map(x => (x.id === e.id ? { ...x, marks: ev.target.value.trim().slice(0, 12) || undefined, done: true } : x)) }))} />
                    <button className="icon-btn sm" aria-label="Delete" onClick={() => set(s => ({ ...s, exams: s.exams.filter(x => x.id !== e.id) }))}><Trash2 size={14} /></button>
                  </span>
                </div>
              ))}</div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function ExamForm({ subjects, onAdd }: { subjects: string[]; onAdd: (e: Exam) => void }) {
  const [kind, setKind] = useState<Exam['kind']>('CT');
  const [subject, setSubject] = useState('');
  const [date, setDate] = useState(todayKey());
  const [time, setTime] = useState('');
  const [note, setNote] = useState('');
  return (
    <section className="card">
      <div className="card-head"><h3>Add CT, mid, final…</h3></div>
      <form className="stack-sm" onSubmit={ev => {
        ev.preventDefault();
        if (!subject.trim()) return;
        onAdd({ id: uid(), kind, subject: subject.trim().slice(0, 40), date, time: time || undefined, note: note.trim().slice(0, 80) || undefined });
        setSubject(''); setNote(''); setTime('');
      }}>
        <div className="chips">{EXAM_KINDS.map(k => <button type="button" key={k} className={cx('chip', kind === k && 'on')} onClick={() => setKind(k)}>{EXAM_LABEL[k]}</button>)}</div>
        <TextInput list="subjects-exam" placeholder="Subject" value={subject} onChange={e => setSubject(e.target.value)} maxLength={40} />
        <datalist id="subjects-exam">{subjects.map(s => <option key={s} value={s} />)}</datalist>
        <div className="row">
          <input type="date" className="input" value={date} min={todayKey()} onChange={e => e.target.value && setDate(e.target.value)} aria-label="Date" />
          <input type="time" className="input time-input" value={time} onChange={e => setTime(e.target.value)} aria-label="Time (optional)" />
        </div>
        <TextInput placeholder="Syllabus / room (optional)" value={note} onChange={e => setNote(e.target.value)} maxLength={80} />
        <Button type="submit" variant="primary" disabled={!subject.trim()}><Plus size={16} /> Add</Button>
      </form>
    </section>
  );
}
