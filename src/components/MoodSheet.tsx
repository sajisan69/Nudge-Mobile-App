import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HeartHandshake, ChevronRight } from 'lucide-react';
import { Sheet, Button, Switch } from './ui';
import { usePlan } from '../state/store';
import { useToast } from '../state/toast';
import { FEELINGS_GOOD, FEELINGS_LOW, MOOD_FACES, recentLowCount, suggestionsFor, type Help } from '../domain/mood';
import { cx, lastNDays } from '../lib/util';

interface Props {
  date: string; initial?: number; onClose: () => void;
  onWater: () => void; onFood: () => void; onActivity: () => void; onMeds: () => void;
}

/** "How are you right now?": a face, what's behind it, then a few things that help. */
export function MoodSheet({ date, initial, onClose, onWater, onFood, onActivity, onMeds }: Props) {
  const store = usePlan();
  const toast = useToast();
  const navigate = useNavigate();
  const [mood, setMood] = useState<number | null>(initial ?? null);
  const [tags, setTags] = useState<string[]>([]);
  const [step, setStep] = useState<'pick' | 'help'>('pick');
  const [breathing, setBreathing] = useState(false);
  const day = store.getDay(date);
  const mc = store.data.settings.moodCheck;
  const recentLow = useMemo(() => recentLowCount(lastNDays(4, date).map(store.getDay)), [store, date]);
  const result = mood == null ? null : suggestionsFor(mood, tags, { day, goals: store.goals, settings: store.data.settings, recentLow });
  const feelings = mood == null ? [] : mood <= 2 ? FEELINGS_LOW : FEELINGS_GOOD;

  const save = () => {
    if (mood == null) return;
    const c = { at: Date.now(), mood, ...(tags.length ? { tags } : {}) };
    store.updateDay(date, d => ({ ...d, mood, checkins: [...(d.checkins ?? []), c].slice(-30) }));
    setStep('help');
  };
  const run = (h: Help) => {
    switch (h.action) {
      case 'breathe': return setBreathing(true);
      case 'water': return onWater();
      case 'food': return onFood();
      case 'activity': return onActivity();
      case 'meds': return onMeds();
      case 'note': onClose(); return navigate('/diary');
      case 'deen': onClose(); return navigate('/deen');
      case 'study': onClose(); return navigate('/study');
      default: return undefined;
    }
  };

  return (
    <Sheet title={step === 'pick' ? 'How are you right now?' : `Feeling ${MOOD_FACES[mood ?? 2].label.toLowerCase()}`} onClose={onClose}
      footer={step === 'pick'
        ? <Button variant="primary" size="lg" block disabled={mood == null} onClick={save}>{mood != null && mood <= 1 ? 'Show what helps' : 'Save'}</Button>
        : <Button variant="primary" block onClick={onClose}>Done</Button>}>
      {step === 'pick' && (
        <>
          <div className="mood-faces">
            {MOOD_FACES.map((f, i) => (
              <button key={f.label} className={cx('mood-face', mood === i && 'on')} onClick={() => { setMood(i); setTags([]); }} aria-pressed={mood === i}>
                <span className="emo" aria-hidden>{f.emoji}</span>{f.label}
              </button>
            ))}
          </div>
          {mood != null && (
            <div>
              <div className="tiny faint bold mb-6">{mood <= 2 ? 'WHAT’S GOING ON? (OPTIONAL)' : 'ANYTHING ELSE? (OPTIONAL)'}</div>
              <div className="chip-row">
                {feelings.map(f => <button key={f} className={cx('chip', tags.includes(f) && 'on')} onClick={() => setTags(t => (t.includes(f) ? t.filter(x => x !== f) : [...t, f]))}>{f}</button>)}
              </div>
            </div>
          )}
          {(day.checkins?.length ?? 0) > 0 && (
            <p className="tiny faint">Earlier today: {day.checkins!.map(c => `${MOOD_FACES[c.mood].emoji} ${new Date(c.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`).join('  ·  ')}</p>
          )}
          <div className="row between">
            <div><b className="small">Ask me during the day</b><div className="tiny faint">{mc.times.map(t => { const [h, m] = t.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }).join(' and ')}</div></div>
            <Switch checked={mc.remind} onChange={remind => store.updateSettings(s => ({ ...s, moodCheck: { ...s.moodCheck, remind } }))} label="Mood check reminders" />
          </div>
        </>
      )}

      {step === 'help' && result && (
        <>
          {breathing && <Breathe onDone={done => { setBreathing(false); if (done) toast({ title: 'Well done', body: 'One minute of slow breathing. Notice how you feel now.', tone: 'ok' }); }} />}
          {result.support && (
            <div className="support-card">
              <HeartHandshake size={18} />
              <div>
                <b>You don’t have to carry this alone.</b>
                <p className="small">It has been a hard few days. Tell someone you trust how you feel today: a friend, family, or your varsity counselling centre. Kaan Pete Roi offers free, confidential emotional support in Bangladesh. If you ever feel unsafe, call <b>999</b>.</p>
              </div>
            </div>
          )}
          <div className="stack-sm">
            {result.help.map(h => (
              <div key={h.id} className="help-item">
                <span className="emo" aria-hidden>{h.emoji}</span>
                <div className="grow"><b className="small">{h.title}</b><p className="tiny muted">{h.body}</p></div>
                {h.action && h.cta && <Button size="sm" onClick={() => run(h)}>{h.cta} <ChevronRight size={14} /></Button>}
              </div>
            ))}
          </div>
          {mood != null && mood >= 3 && <p className="small muted">Glad to hear it. Nüdge will remember good days too, so you can see what helps.</p>}
        </>
      )}
    </Sheet>
  );
}

const PHASES = [{ label: 'Breathe in', s: 4 }, { label: 'Hold', s: 4 }, { label: 'Breathe out', s: 6 }];

/** One minute of slow breathing: in 4, hold 4, out 6, four rounds. */
function Breathe({ onDone }: { onDone: (completed: boolean) => void }) {
  const [tick, setTick] = useState(0);
  const cycle = PHASES.reduce((a, p) => a + p.s, 0);
  const total = cycle * 4;
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => { if (tick >= total) onDone(true); }, [tick, total, onDone]);
  let r = tick % cycle, i = 0;
  while (r >= PHASES[i].s) { r -= PHASES[i].s; i++; }
  const phase = PHASES[i];
  return (
    <div className="breathe">
      <div className={cx('breathe-circle', i === 0 && 'in', i === 1 && 'hold', i === 2 && 'out')} style={{ ['--dur' as string]: `${phase.s}s` }}>
        <b>{phase.label}</b><span className="num">{phase.s - r}</span>
      </div>
      <div className="tiny faint num">Round {Math.min(4, Math.floor(tick / cycle) + 1)} of 4</div>
      <Button size="sm" variant="ghost" onClick={() => onDone(false)}>Stop</Button>
    </div>
  );
}
