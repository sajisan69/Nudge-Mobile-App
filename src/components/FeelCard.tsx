import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { HeartPulse, Check, X, ChevronRight, ShieldAlert, Lightbulb } from 'lucide-react';
import { usePlan } from '../state/store';
import { Button } from './ui';
import { SYMPTOM } from '../data/symptoms';
import { analyze, linkText, readNote } from '../domain/analysis';

const QUICK = ['acidity', 'headache', 'tired', 'bloating', 'poor_sleep', 'stress'];

/**
 * "How do you feel?": the user writes in their own words (English, Banglish or Bangla).
 * Symptoms are recognized on the phone, saved with the day, and answered with tips and
 * anything their own history shows.
 */
export function FeelCard({ date }: { date: string }) {
  const store = usePlan();
  const day = store.getDay(date);
  const saved = day.note != null || (day.symptoms?.length ?? 0) > 0;
  const [editing, setEditing] = useState(!saved);
  const [text, setText] = useState(day.note ?? '');
  const live = useMemo(() => readNote(text), [text]);
  const [picked, setPicked] = useState<string[]>(day.symptoms ?? []);
  const shown = [...new Set([...live.symptoms, ...picked])].filter(id => !live.negated.includes(id) || picked.includes(id));

  const save = (note: string, symptoms: string[]) => {
    store.updateDay(date, d => ({ ...d, note: note.trim().slice(0, 500), symptoms }));
    setEditing(false);
  };

  const a = useMemo(() => (saved && !editing && store.goals ? analyze(store.profile, store.goals, store.getDay, store.foods, 60, date, store.data.settings.smoke) : null), [saved, editing, store, date]);
  const mine = day.symptoms ?? [];

  if (!editing) {
    return (
      <section className="card feel-card">
        <div className="card-head">
          <h3><HeartPulse size={16} style={{ color: 'var(--bad)' }} /> How you feel</h3>
          <button className="link-btn" onClick={() => { setText(day.note ?? ''); setPicked(day.symptoms ?? []); setEditing(true); }}>Edit</button>
        </div>
        {day.note && <p className="small feel-note">“{day.note}”</p>}
        {!mine.length ? (
          <div className="row small" style={{ color: 'var(--ok)' }}><Check size={16} /> Feeling fine. Good days help the analysis too.</div>
        ) : (
          <div className="stack-sm">
            {mine.map(id => {
              const s = SYMPTOM[id];
              if (!s) return null;
              const links = a?.links.filter(l => l.symptom === id) ?? [];
              return (
                <div key={id} className="feel-sym">
                  <b>{s.name} <span className="faint tiny">{s.bn}</span></b>
                  {links.length > 0 && (
                    <div className="feel-mine"><Lightbulb size={14} /><div>{links.slice(0, 2).map((l, i) => <div key={i} className="tiny">{l.strength === 'likely' ? 'Your logs show: ' : 'Possibly: '}{linkText(l)}</div>)}</div></div>
                  )}
                  <ul className="tips">{s.tips.slice(0, 2).map((t, i) => <li key={i}>{t}</li>)}</ul>
                  {s.warning && <div className="tiny warn-text feel-warn"><ShieldAlert size={13} /> {s.warning}</div>}
                </div>
              );
            })}
          </div>
        )}
        <Link to="/insights#analysis" className="link-btn mt-12">What's good and bad for you <ChevronRight size={14} /></Link>
      </section>
    );
  }

  return (
    <section className="card feel-card">
      <div className="card-head"><h3><HeartPulse size={16} style={{ color: 'var(--bad)' }} /> How do you feel today?</h3>{saved && <button className="icon-btn sm" aria-label="Cancel" onClick={() => setEditing(false)}><X size={15} /></button>}</div>
      <textarea className="input feel-input" rows={2} value={text} onChange={e => setText(e.target.value)} maxLength={500}
        placeholder="In your own words: “acidity after dinner”, “matha betha, ghum kom hoise”, “মন খারাপ”" />
      <div className="chips mt-6">
        {shown.map(id => (
          <button key={id} className="chip on" onClick={() => setPicked(p => p.filter(x => x !== id))} disabled={live.symptoms.includes(id)} title={live.symptoms.includes(id) ? 'Recognized from what you wrote' : 'Tap to remove'}>
            {SYMPTOM[id]?.name} {picked.includes(id) && !live.symptoms.includes(id) && <X size={12} />}
          </button>
        ))}
        {QUICK.filter(id => !shown.includes(id)).map(id => (
          <button key={id} className="chip" onClick={() => setPicked(p => [...p, id])}>+ {SYMPTOM[id].name.split(' /')[0]}</button>
        ))}
      </div>
      {live.negated.length > 0 && <div className="tiny faint mt-6">Not counted (you said no): {live.negated.map(id => SYMPTOM[id]?.name.toLowerCase()).join(', ')}</div>}
      <div className="row mt-12">
        {!shown.length && <Button size="sm" onClick={() => save(text || 'Felt fine', [])}><Check size={15} /> Felt fine</Button>}
        <Button size="sm" variant="primary" disabled={!text.trim() && !shown.length} onClick={() => save(text || shown.map(id => SYMPTOM[id].name).join(', '), shown)}>Save</Button>
      </div>
    </section>
  );
}
