import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, LogOut } from 'lucide-react';
import { useStore } from '../../state/store';
import { Button, Field, Wordmark, Notice, Option, Segmented, TextInput } from '../../components/ui';
import { HealthInput, type HealthValue } from '../../components/HealthInput';
import { ACTIVITY_LEVELS, bmiInfo, recommend, suggestedGoalType, GOAL_META } from '../../domain/goals';
import { CONDITION } from '../../data/conditions';
import type { ActivityLevel, GoalKey, Profile, Sex, WeightGoalType } from '../../types';
import { num } from '../../lib/util';

const STEPS = ['About you', 'Body', 'Activity', 'Health', 'Goal', 'Your plan'];

export function Onboarding() {
  const { user, saveProfile, logout } = useStore();
  const [step, setStep] = useState(0);
  const [err, setErr] = useState('');
  const [name, setName] = useState(user?.name ?? '');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<Sex | ''>('');
  const [unit, setUnit] = useState<'ft' | 'cm'>('ft');
  const [ft, setFt] = useState(''), [inch, setInch] = useState(''), [cm, setCm] = useState('');
  const [weight, setWeight] = useState('');
  const [activity, setActivity] = useState<ActivityLevel>('light');
  const [health, setHealth] = useState<HealthValue>({ conditions: [], familyHistory: [], healthNotes: '', bodyAreas: [] });
  const [goalType, setGoalType] = useState<WeightGoalType | null>(null);
  const [pace, setPace] = useState(0.5);
  const [target, setTarget] = useState('');

  const heightCm = unit === 'cm' ? num(cm) : Math.round(num(ft) * 30.48 + num(inch) * 2.54);
  const weightKg = num(weight);
  const bodyOk = heightCm >= 120 && heightCm <= 230 && weightKg >= 25 && weightKg <= 250;
  const bmi = bodyOk ? bmiInfo({ heightCm, weightKg }) : null;
  const suggested = bodyOk ? suggestedGoalType({ heightCm, weightKg }) : 'maintain';
  const gType = goalType ?? suggested;

  const profile: Profile | null = useMemo(() => {
    if (!bodyOk || !sex || !num(age)) return null;
    return {
      name: name.trim(), age: Math.round(num(age)), sex, heightCm, weightKg, activity,
      goal: { type: gType, pace, targetKg: num(target) || undefined },
      conditions: health.conditions, familyHistory: health.familyHistory, healthNotes: health.healthNotes, bodyAreas: health.bodyAreas,
      updatedAt: new Date().toISOString(),
    };
  }, [bodyOk, sex, age, name, heightCm, weightKg, activity, gType, pace, target, health]);
  const rec = profile ? recommend(profile) : null;

  const validate = () => {
    if (step === 0) {
      if (!name.trim()) return 'Please enter your name.';
      if (!(num(age) >= 13 && num(age) <= 100)) return 'Please enter an age between 13 and 100.';
      if (!sex) return 'Please choose one. It is needed to calculate your calorie needs.';
    }
    if (step === 1 && !bodyOk) return 'Please enter a height (4–7½ ft) and weight (25–250 kg).';
    if (step === 4 && target) {
      const t = num(target);
      if (gType === 'lose' && t >= weightKg) return 'Your target should be lower than your current weight.';
      if (gType === 'gain' && t <= weightKg) return 'Your target should be higher than your current weight.';
    }
    return '';
  };
  const next = () => {
    const e = validate();
    setErr(e);
    if (e) return;
    if (step < STEPS.length - 1) { setStep(step + 1); window.scrollTo({ top: 0 }); }
    else if (profile) saveProfile(profile);
  };

  return (
    <div className="onb">
      <header className="onb-top">
        <div className="brand"><Wordmark size={34} /></div>
        <button className="btn ghost sm" onClick={() => logout()}><LogOut size={15} /> Log out</button>
      </header>
      <div className="onb-progress">
        {STEPS.map((s, i) => <div key={s} className={i <= step ? 'on' : ''}><i /><span>{s}</span></div>)}
      </div>

      <main className="onb-body" key={step}>
        {step === 0 && (
          <section className="stack-lg">
            <Head title={`Hi${name ? ' ' + name.split(' ')[0] : ''}, let's set up your plan`} sub="A few questions about you. Your answers stay private and you can change them any time." />
            <Field label="Your name"><TextInput value={name} onChange={e => setName(e.target.value)} autoComplete="name" /></Field>
            <Field label="Age"><TextInput type="number" inputMode="numeric" value={age} onChange={e => setAge(e.target.value)} suffix="years" placeholder="e.g. 22" /></Field>
            <Field label="Sex" hint="used for the calorie formula">
              <Segmented value={sex} onChange={setSex} options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }, { value: 'other', label: 'Prefer not to say' }]} />
            </Field>
          </section>
        )}

        {step === 1 && (
          <section className="stack-lg">
            <Head title="Your body" sub="This lets us work out your BMI, calorie needs and water goal." />
            <Field label={<span className="row between grow">Height <Segmented size="sm" value={unit} onChange={u => {
              if (u === 'cm' && heightCm) setCm(String(heightCm));
              if (u === 'ft' && num(cm)) { setFt(String(Math.floor(num(cm) / 30.48))); setInch(String(Math.round((num(cm) / 2.54) % 12))); }
              setUnit(u);
            }} options={[{ value: 'ft', label: 'ft / in' }, { value: 'cm', label: 'cm' }]} /></span>}>
              {unit === 'ft' ? (
                <div className="grid-2">
                  <TextInput type="number" inputMode="numeric" value={ft} onChange={e => setFt(e.target.value)} suffix="ft" placeholder="5" />
                  <TextInput type="number" inputMode="numeric" value={inch} onChange={e => setInch(e.target.value)} suffix="in" placeholder="6" />
                </div>
              ) : <TextInput type="number" inputMode="decimal" value={cm} onChange={e => setCm(e.target.value)} suffix="cm" placeholder="168" />}
            </Field>
            <Field label="Weight"><TextInput type="number" inputMode="decimal" step="0.1" value={weight} onChange={e => setWeight(e.target.value)} suffix="kg" placeholder="65" /></Field>
            {bmi && (
              <div className="card flat bmi-preview">
                <div className="stat"><span className="k">BMI</span><span className="v">{bmi.bmi.toFixed(1)}</span></div>
                <div className="grow">
                  <span className={`tag ${bmi.tone}`}>{bmi.cat}</span>
                  <div className="small muted mt-4">Healthy range for your height: <b>{bmi.min}–{bmi.max} kg</b></div>
                </div>
              </div>
            )}
          </section>
        )}

        {step === 2 && (
          <section className="stack-lg">
            <Head title="How active is a normal day?" sub="Think of a typical week, not your best one." />
            <div className="stack-sm">
              {ACTIVITY_LEVELS.map(a => <Option key={a.id} on={activity === a.id} onClick={() => setActivity(a.id)} title={a.label} sub={a.sub} />)}
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="stack-lg">
            <Head title="Any health problems?" sub="Nüdge adjusts your food limits, activity and reminders around them. Skip this if you're healthy." />
            <HealthInput value={health} onChange={setHealth} />
          </section>
        )}

        {step === 4 && (
          <section className="stack-lg">
            <Head title="What's your goal?" sub={bmi ? `Based on your BMI of ${bmi.bmi.toFixed(1)}, we suggest "${{ lose: 'lose weight', maintain: 'stay healthy', gain: 'gain weight' }[suggested]}". You decide.` : ''} />
            <div className="stack-sm">
              {([['lose', 'Lose weight', 'Eat a little less and move more, safely'], ['maintain', 'Stay healthy', 'Keep your weight and build better habits'], ['gain', 'Gain weight', 'Eat a little more and build strength']] as const).map(([id, t, s]) => (
                <Option key={id} on={gType === id} onClick={() => setGoalType(id)} title={t} sub={s} right={suggested === id ? <span className="tag accent">Suggested</span> : undefined} />
              ))}
            </div>
            {gType !== 'maintain' && (
              <>
                <Field label="Pace">
                  <Segmented value={pace} onChange={setPace} options={[{ value: 0.25, label: '0.25 kg/wk' }, { value: 0.5, label: '0.5 kg/wk' }, { value: 0.75, label: '0.75 kg/wk' }]} />
                </Field>
                <Field label="Target weight" hint="optional"><TextInput type="number" inputMode="decimal" value={target} onChange={e => setTarget(e.target.value)} suffix="kg" placeholder={bmi ? String(gType === 'lose' ? bmi.max : bmi.min) : ''} /></Field>
              </>
            )}
            {rec && (
              <div className="card flat goal-preview">
                <div className="stat"><span className="k">Daily calories</span><span className="v">{rec.goals.kcal.toLocaleString()}<small>kcal</small></span></div>
                <div className="small muted">{rec.reasons.kcal}{rec.weeksToTarget ? ` You'd reach ${target} kg in about ${rec.weeksToTarget} weeks.` : ''}</div>
              </div>
            )}
          </section>
        )}

        {step === 5 && rec && profile && (
          <section className="stack-lg">
            <Head title="Your daily plan is ready" sub="Recommended from your body, activity and health. You can change any goal later in Goals." />
            {rec.notes.map((n, i) => <Notice key={i} tone="warn">{n}</Notice>)}
            {profile.conditions.map(c => CONDITION[c.id]?.warning).filter(Boolean).map((w, i) => <Notice key={'w' + i} tone="bad">{w}</Notice>)}
            <div className="plan-grid">
              {(['kcal', 'protein', 'carbs', 'fat', 'fiber', 'waterMl', 'steps', 'activeMin', 'sugarMax', 'sodiumMax', 'sleepH'] as GoalKey[]).map(k => (
                <div key={k} className="plan-cell">
                  <div className="k">{GOAL_META[k].label}{GOAL_META[k].kind === 'limit' ? ' (max)' : ''}</div>
                  <div className="v num">{k === 'waterMl' ? (rec.goals[k] / 1000).toFixed(1) : rec.goals[k].toLocaleString()}<small>{k === 'waterMl' ? 'L' : GOAL_META[k].unit}</small></div>
                  <div className="r">{rec.reasons[k]}</div>
                </div>
              ))}
            </div>
            <p className="tiny faint">Nüdge gives general wellness guidance, not medical advice. If you have a medical condition, your doctor's advice comes first.</p>
          </section>
        )}

        {err && <Notice tone="warn">{err}</Notice>}
      </main>

      <footer className="onb-foot">
        {step > 0 ? <Button variant="ghost" onClick={() => { setErr(''); setStep(step - 1); }}><ArrowLeft size={17} /> Back</Button> : <span />}
        <Button variant="primary" size="lg" onClick={next}>
          {step === STEPS.length - 1 ? <><Check size={17} /> Start using Nüdge</> : step === 3 && !health.conditions.length ? <>Skip <ArrowRight size={17} /></> : <>Continue <ArrowRight size={17} /></>}
        </Button>
      </footer>
    </div>
  );
}

function Head({ title, sub }: { title: string; sub?: string }) {
  return <div><h1>{title}</h1>{sub && <p className="muted mt-6">{sub}</p>}</div>;
}
