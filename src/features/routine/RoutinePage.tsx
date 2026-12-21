import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, Plus, Trash2, Upload, School, Home, ChevronRight, FileText, Camera } from 'lucide-react';
import { usePlan } from '../../state/store';
import { useToast } from '../../state/toast';
import { Button, Segmented, Sheet, Switch, TextInput, Empty, Notice } from '../../components/ui';
import { DAY_LONG, DAY_SHORT, WEEK_ORDER, busyMinutes, classesToText, examKindIn, parseExams, parseGrid, parseRoutine, rowsToText, sectionsIn, toRows } from '../../domain/routine';
import { ocrSupported, readPhoto } from '../../lib/ocr';
import { EXAM_KINDS, EXAM_LABEL, fmtMin } from '../../domain/study';
import { fmt12 } from '../../domain/tips';
import { cx, fmtDate, uid } from '../../lib/util';
import type { ClassSlot, Exam, RoutineSettings, VarsitySettings } from '../../types';

export function RoutinePage() {
  const store = usePlan();
  const toast = useToast();
  const s = store.data.settings;
  const r = s.routine, v = s.varsity;
  const setR = (patch: Partial<RoutineSettings>) => store.updateSettings(x => ({ ...x, routine: { ...x.routine, ...patch } }));
  const setV = (patch: Partial<VarsitySettings>) => store.updateSettings(x => ({ ...x, varsity: { ...x.varsity, ...patch } }));
  const [dayIdx, setDayIdx] = useState(() => { const d = new Date().getDay(); return d; });
  const [importing, setImporting] = useState<null | 'class' | 'exam'>(null);
  const list = r.classes.filter(c => c.day === dayIdx).sort((a, b) => a.start.localeCompare(b.start));
  const weekMin = [0, 1, 2, 3, 4, 5, 6].reduce((a, d) => a + busyMinutes(r.classes.filter(c => c.day === d)), 0);
  // Study page and notifications open the exam import directly.
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    const m = params.get('import');
    if (m === 'exam' || m === 'class') { setImporting(m); params.delete('import'); setParams(params, { replace: true }); }
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps
  const clearAll = () => {
    const old = r.classes;
    setR({ classes: [] });
    toast({ title: 'Routine cleared', body: `${old.length} classes removed.`, action: { label: 'Undo', run: () => setR({ classes: old }) } });
  };

  const addClasses = (cls: ClassSlot[], replace = false) => {
    store.updateSettings(x => ({
      ...x,
      routine: { ...x.routine, classes: [...(replace ? [] : x.routine.classes), ...cls].slice(0, 100) },
      study: { ...x.study, subjects: [...new Set([...x.study.subjects, ...cls.map(c => c.subject)])].slice(-20) },
    }));
  };
  const remove = (id: string) => {
    const c = r.classes.find(x => x.id === id);
    setR({ classes: r.classes.filter(x => x.id !== id) });
    if (c) toast({ title: `${c.subject} removed`, action: { label: 'Undo', run: () => addClasses([c]) } });
  };

  return (
    <div className="page">
      <header className="page-head">
        <div><div className="eyebrow">Routine</div><h1>Class routine</h1></div>
        <span className="row">
          <Button size="sm" onClick={() => setImporting('class')}><Camera size={15} /> Class routine</Button>
          <Button size="sm" onClick={() => setImporting('exam')}><Camera size={15} /> Exam routine</Button>
        </span>
      </header>
      <p className="small muted page-lead">Nüdge uses your routine to know your class days: it asks "Going to varsity?" before your first class, reminds you before each class, and plans your off days.</p>

      <div className="cols">
        <div>
          <section className="card">
            <div className="card-head"><h3><CalendarDays size={16} className="accent-ic" /> Week</h3><span className="sub">{r.classes.length ? `${r.classes.length} classes · ${fmtMin(weekMin)}` : 'empty'}</span></div>
            <div className="week-tabs">{WEEK_ORDER.map(d => {
              const n = r.classes.filter(c => c.day === d).length;
              return <button key={d} className={cx(d === dayIdx && 'on', n > 0 && 'has')} onClick={() => setDayIdx(d)}>{DAY_SHORT[d]}<small>{n || '–'}</small></button>;
            })}</div>
            <h4 className="small bold mt-12">{DAY_LONG[dayIdx]}</h4>
            {list.length ? (
              <div className="stack-sm mt-6">{list.map(c => (
                <div key={c.id} className="class-edit">
                  <span className="num tiny">{fmt12(c.start)}<br />{fmt12(c.end)}</span>
                  <span className="grow"><b>{c.subject}</b>{c.room && <small className="faint"> · {c.room}</small>}</span>
                  <button className="icon-btn sm" aria-label={`Delete ${c.subject}`} onClick={() => remove(c.id)}><Trash2 size={14} /></button>
                </div>
              ))}</div>
            ) : <p className="small muted mt-6">No classes on {DAY_LONG[dayIdx]}. {r.classes.length ? 'That makes it an off day.' : ''}</p>}
            {r.classes.length > 0 && <div className="row between mt-12"><span className="tiny faint">Wrong classes after a photo? Clear and import again.</span><button className="link-btn" onClick={clearAll}>Clear routine</button></div>}
            <ClassForm day={dayIdx} subjects={s.study.subjects} onAdd={c => { addClasses([c]); toast({ title: `${c.subject} added`, body: `${DAY_LONG[c.day]} ${fmt12(c.start)}–${fmt12(c.end)}` }); }} />
          </section>

          {!r.classes.length && (
            <section className="card">
              <div className="card-head"><h3><FileText size={16} className="accent-ic" /> Have your routine as a photo or text?</h3></div>
              <p className="small muted">Take a photo of the printed or posted routine, or copy it from your varsity portal or a message and paste it. Lines like <b>Sun 9:00-10:30 CSE101 Room 302</b> work, and so do Bangla day names.</p>
              <div className="row mt-6"><Button variant="primary" onClick={() => setImporting('class')}><Camera size={15} /> Photo, paste or upload routine</Button></div>
            </section>
          )}
        </div>

        <div>
          <section className="card">
            <div className="card-head"><h3><School size={16} className="accent-ic" /> Class days</h3></div>
            <div className="rem-row"><span>Remind me before each class</span><Segmented size="sm" value={r.remindBefore} onChange={n => setR({ remindBefore: n })} options={[{ value: 0, label: 'Off' }, { value: 10, label: '10m' }, { value: 15, label: '15m' }, { value: 30, label: '30m' }]} /></div>
            <div className="rem-row"><span>Water reminders on campus</span><Segmented size="sm" value={v.waterEvery} onChange={n => setV({ waterEvery: n })} options={[{ value: 0, label: 'Off' }, { value: 45, label: '45m' }, { value: 60, label: '1h' }, { value: 90, label: '1½h' }]} /></div>
            <div className="rem-row"><span>Smoke check on campus<small className="tiny faint" style={{ display: 'block' }}>{s.smoke.on ? 'Shows your count against your limit' : 'Turn on the cigarette tracker first'}</small></span><Segmented size="sm" value={v.smokeEvery} onChange={n => setV({ smokeEvery: n })} options={[{ value: 0, label: 'Off' }, { value: 30, label: '30m' }, { value: 60, label: '1h' }]} /></div>
            <div className="rem-row"><span>Bedtime reminder before class days<small className="tiny faint" style={{ display: 'block' }}>"First class at 8 tomorrow: bed by 11:30"</small></span><Switch checked={r.bedNudge} onChange={b => setR({ bedNudge: b })} /></div>
            {r.classes.length > 0
              ? <p className="tiny faint mt-6">"Going to varsity today?" comes about 75 minutes before your first class.</p>
              : (
                <>
                  <div className="rem-row"><span>No routine yet? Pick class days</span><Switch checked={v.on} onChange={b => setV({ on: b })} /></div>
                  {v.on && (
                    <>
                      <div className="days mt-6">{[0, 1, 2, 3, 4, 5, 6].map(i => <button key={i} aria-label={DAY_LONG[i]} className={cx(v.days.includes(i) && 'on')} onClick={() => setV({ days: v.days.includes(i) ? v.days.filter(x => x !== i) : [...v.days, i].sort() })}>{DAY_SHORT[i][0]}</button>)}</div>
                      <div className="rem-row"><span>Ask "Going to varsity?" at</span><input type="time" className="input time-input" value={v.askTime} onChange={e => e.target.value && setV({ askTime: e.target.value })} /></div>
                      <div className="rem-row"><span>On campus</span><span className="row"><input type="time" className="input time-input" value={v.start} onChange={e => e.target.value && setV({ start: e.target.value })} aria-label="From" /><input type="time" className="input time-input" value={v.end} onChange={e => e.target.value && setV({ end: e.target.value })} aria-label="Until" /></span></div>
                    </>
                  )}
                </>
              )}
          </section>

          <section className="card">
            <div className="card-head"><h3><Home size={16} className="accent-ic" /> Off days</h3></div>
            <div className="rem-row"><span>Ask "Is today your off day?"<small className="tiny faint" style={{ display: 'block' }}>On days without classes. Say yes and Nüdge plans the day.</small></span><Switch checked={r.askOff} onChange={b => setR({ askOff: b })} /></div>
            {r.askOff && <div className="rem-row"><span>Ask at</span><input type="time" className="input time-input" value={r.askOffTime} onChange={e => e.target.value && setR({ askOffTime: e.target.value })} /></div>}
          </section>

          <section className="card">
            <div className="card-head"><h3><CalendarDays size={16} className="accent-ic" /> Mid-term & final routine</h3><span className="sub">{s.study.exams.filter(e => !e.done).length} coming</span></div>
            <p className="small muted">Take a photo of your mid-term or final exam routine (or CTs) and Nüdge adds every exam with reminders 3 days before, the day before and on the morning.</p>
            <div className="row mt-6">
              <Button variant="primary" onClick={() => setImporting('exam')}><Camera size={15} /> Photo or paste exams</Button>
              <Link to="/study" className="link-btn">See exams <ChevronRight size={14} /></Link>
            </div>
          </section>
        </div>
      </div>

      {importing && <ImportSheet mode={importing} onClose={() => setImporting(null)}
        hasRoutine={r.classes.length > 0}
        onClasses={(cls, replace) => { addClasses(cls, replace); toast({ title: `${cls.length} class${cls.length > 1 ? 'es' : ''} added`, body: 'Your class days and reminders are set.' }); setImporting(null); }}
        onExams={ex => {
          store.updateSettings(x => ({ ...x, study: { ...x.study, exams: [...x.study.exams, ...ex].slice(0, 300), subjects: [...new Set([...x.study.subjects, ...ex.map(e => e.subject)])].slice(-20) } }));
          toast({ title: `${ex.length} exam${ex.length > 1 ? 's' : ''} added`, body: s.study.remind ? 'You\'ll get reminders before each one.' : 'Turn on study reminders on the Study page.' });
          setImporting(null);
        }} />}
    </div>
  );
}

function ClassForm({ day, subjects, onAdd }: { day: number; subjects: string[]; onAdd: (c: ClassSlot) => void }) {
  const [subject, setSubject] = useState('');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:20');
  const [room, setRoom] = useState('');
  const ok = subject.trim() && start < end;
  return (
    <form className="stack-sm mt-12 class-form" onSubmit={e => {
      e.preventDefault();
      if (!ok) return;
      onAdd({ id: uid(), day, start, end, subject: subject.trim().slice(0, 40), ...(room.trim() ? { room: room.trim().slice(0, 30) } : {}) });
      setSubject(''); setRoom('');
      // Next class usually starts after this one.
      setStart(end);
      const [h, m] = end.split(':').map(Number);
      const n = h * 60 + m + 80;
      if (n < 23 * 60) setEnd(`${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`);
    }}>
      <div className="row">
        <TextInput list="routine-subjects" placeholder="Subject, e.g. CSE101" value={subject} onChange={e => setSubject(e.target.value)} maxLength={40} />
        <datalist id="routine-subjects">{subjects.map(x => <option key={x} value={x} />)}</datalist>
        <TextInput placeholder="Room" value={room} onChange={e => setRoom(e.target.value)} maxLength={30} style={{ maxWidth: 90 }} />
      </div>
      <div className="row">
        <input type="time" className="input" value={start} onChange={e => e.target.value && setStart(e.target.value)} aria-label="Starts" />
        <span className="faint">to</span>
        <input type="time" className="input" value={end} onChange={e => e.target.value && setEnd(e.target.value)} aria-label="Ends" />
        <Button type="submit" variant="primary" disabled={!ok}><Plus size={16} /> Add</Button>
      </div>
      {start >= end && <span className="tiny warn-text">The class must end after it starts.</span>}
    </form>
  );
}

function ImportSheet({ mode, onClose, onClasses, onExams, hasRoutine }: { mode: 'class' | 'exam'; onClose: () => void; onClasses: (c: ClassSlot[], replace: boolean) => void; onExams: (e: Exam[]) => void; hasRoutine: boolean }) {
  const [replace, setReplace] = useState(hasRoutine);
  const [section, setSection] = useState<string | null>(null);
  const toast = useToast();
  const [text, setText] = useState('');
  const [kind, setKind] = useState<Exam['kind']>('Mid');
  const [off, setOff] = useState<Set<string>>(new Set());
  const file = useRef<HTMLInputElement>(null);
  const photo = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);

  const readImage = async (f: File) => {
    if (f.size > 25_000_000) return toast({ tone: 'warn', title: 'That photo is too big' });
    setReading(true);
    try {
      const boxes = await readPhoto(f);
      if (!boxes.length) { toast({ tone: 'warn', title: 'No text found', body: 'Take the photo straight on, in good light, with the routine filling the screen.' }); return; }
      // A timetable grid becomes one line per class; anything else keeps the photo's rows.
      const grid = mode === 'class' ? parseGrid(boxes) : null;
      const rowsText = rowsToText(toRows(boxes));
      const fromRows = mode === 'class' ? parseRoutine(rowsText).classes.length : 0;
      const out = grid && grid.length >= fromRows ? classesToText(grid) : rowsText;
      setText(out.slice(0, 20000));
      setOff(new Set());
      if (mode === 'exam') { const k = examKindIn(rowsText); if (k) setKind(k); }
      toast({ title: 'Photo read', body: 'Check the list below. Fix any mistakes in the text, or untick lines you don\'t want.' });
    } catch {
      toast({ tone: 'warn', title: 'Couldn\'t read that photo', body: 'Try again with a clearer photo, or paste the text instead.' });
    } finally { setReading(false); }
  };
  const cls = mode === 'class' ? parseRoutine(text) : null;
  const ex = mode === 'exam' ? parseExams(text, kind) : null;
  const items = cls ? cls.classes : ex!.exams;
  const skipped = (cls ?? ex)!.skipped;
  // Parsing makes new ids on every keystroke; key the checkboxes by content instead.
  const sig = (i: ClassSlot | Exam) => ('day' in i ? `${i.day}${i.start}${i.subject}` : `${i.date}${i.subject}${i.kind}`);
  const toggle = (i: ClassSlot | Exam) => setOff(o => { const n = new Set(o); const k = sig(i); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  // Section filter: classes tagged with another section (B1/B2) are left out.
  const sections = mode === 'class' ? sectionsIn((items as ClassSlot[]).map(c => c.subject)) : [];
  const otherSection = (i: ClassSlot | Exam) => {
    if (!section) return false;
    const tags = /\b([A-Z]\d{1,2}(?:\/[A-Z]\d{1,2})*)$/.exec(i.subject)?.[1]?.split('/') ?? [];
    return tags.length > 0 && !tags.includes(section);
  };
  const picked = items.filter(i => !off.has(sig(i)) && !otherSection(i));

  const readFile = async (f: File) => {
    if (f.size > 1_000_000) return toast({ tone: 'warn', title: 'That file is too big', body: 'Use a text or CSV file under 1 MB.' });
    if (!/text|csv|plain/.test(f.type) && !/\.(txt|csv|tsv)$/i.test(f.name)) return toast({ tone: 'warn', title: 'Nüdge can read text files only', body: 'For a PDF or photo: open it, copy the text, and paste it here.' });
    setText(await f.text());
  };

  const example = mode === 'class'
    ? 'Sunday\n9:00-10:20 CSE101 Room 302\n10:30-11:50 MAT201\nMon 2:30-4:00 PHY102 Lab\nমঙ্গলবার ১০:০০-১১:২০ ENG101'
    : '12/01/2027 CSE101 10:00 AM\n15 Jan MAT201\n2027-01-18 PHY102 Lab';

  return (
    <Sheet title={mode === 'class' ? 'Import class routine' : 'Import exam routine'} onClose={onClose} footer={
      <Button variant="primary" size="lg" block disabled={!picked.length} onClick={() => (mode === 'class' ? onClasses(picked as ClassSlot[], replace) : onExams(picked as Exam[]))}>
        {picked.length ? `Add ${picked.length} ${mode === 'class' ? (picked.length > 1 ? 'classes' : 'class') : (picked.length > 1 ? 'exams' : 'exam')}` : 'Paste your routine above'}
      </Button>
    }>
      {mode === 'exam' && (
        <div className="chips">{EXAM_KINDS.map(k => <button key={k} className={cx('chip', kind === k && 'on')} onClick={() => setKind(k)}>{EXAM_LABEL[k]}</button>)}</div>
      )}
      <textarea className="input import-text" rows={7} value={text} onChange={e => setText(e.target.value.slice(0, 20000))} placeholder={example} aria-label="Routine text" />
      <div className="row between wrap">
        <span className="tiny faint">{mode === 'class' ? 'Take a photo of the routine, or paste it: one class per line. A day name on its own line applies to the lines under it.' : 'Take a photo of the exam routine, or paste it: one exam per line with date, subject and time. Day before month.'}</span>
        <span className="row">
          <Button size="sm" variant="primary" loading={reading} onClick={() => (ocrSupported ? photo.current?.click() : toast({ title: 'Photo reading works in the phone app', body: 'Here, paste the text or use a text file.' }))}><Camera size={14} /> Photo</Button>
          <Button size="sm" onClick={() => file.current?.click()}><Upload size={14} /> Text file</Button>
        </span>
        <input ref={photo} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; if (f) readImage(f); e.target.value = ''; }} />
        <input ref={file} type="file" accept=".txt,.csv,.tsv,text/plain,text/csv" hidden onChange={e => { const f = e.target.files?.[0]; if (f) readFile(f); e.target.value = ''; }} />
      </div>
      {mode === 'exam' && <p className="tiny faint">Exams without a type in the text are added as {EXAM_LABEL[kind].toLowerCase()}s.</p>}

      {text.trim() && (
        <>
          {sections.length > 1 && (
            <div className="row between wrap"><span className="small bold">Your section</span>
              <div className="chips">{[null, ...sections].map(x => <button key={x ?? 'all'} className={cx('chip', section === x && 'on')} onClick={() => setSection(x)}>{x ?? 'All'}</button>)}</div></div>
          )}
          {mode === 'class' && hasRoutine && <label className="import-row"><input type="checkbox" checked={replace} onChange={e => setReplace(e.target.checked)} /><span className="grow small">Replace my current routine<small className="faint" style={{ display: 'block' }}>Off: add these to the classes you already have</small></span></label>}
          <h4 className="small bold">Found {items.length}{picked.length !== items.length ? ` · adding ${picked.length}` : ''}</h4>
          {items.length ? (
            <div className="stack-sm">{items.map(i => (
              <label key={sig(i)} className={cx('import-row', (off.has(sig(i)) || otherSection(i)) && 'off')}>
                <input type="checkbox" checked={!off.has(sig(i)) && !otherSection(i)} disabled={otherSection(i)} onChange={() => toggle(i)} />
                {'day' in i
                  ? <span className="grow"><b>{i.subject}</b> <small className="faint">{DAY_SHORT[i.day]} {fmt12(i.start)}–{fmt12(i.end)}{i.room ? ` · ${i.room}` : ''}</small></span>
                  : <span className="grow"><b>{i.subject}</b> <small className="faint">{EXAM_LABEL[i.kind]} · {fmtDate(i.date)}{i.time ? ` · ${fmt12(i.time)}` : ''}</small></span>}
              </label>
            ))}</div>
          ) : <Empty icon={<FileText size={26} />}>Nothing recognised yet. Check the example format above.</Empty>}
          {skipped.length > 0 && <Notice tone="warn">Couldn't read {skipped.length} line{skipped.length > 1 ? 's' : ''}: “{skipped.slice(0, 2).join('”, “')}”{skipped.length > 2 ? '…' : ''}</Notice>}
        </>
      )}
    </Sheet>
  );
}
