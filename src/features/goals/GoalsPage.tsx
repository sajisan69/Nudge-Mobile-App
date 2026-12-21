import { RotateCcw, Flame, Droplets, Footprints, Moon, Beef, Wheat, Droplet, Leaf, Candy, CircleDot } from 'lucide-react';
import { usePlan } from '../../state/store';
import { useToast } from '../../state/toast';
import { Button, Option, Segmented, Stepper, TextInput, Field, Notice } from '../../components/ui';
import { GOAL_META, bmiInfo, suggestedGoalType } from '../../domain/goals';
import type { GoalKey, WeightGoalType } from '../../types';
import { num } from '../../lib/util';
import { SavingsCard } from './Savings';

const GROUPS: { title: string; keys: GoalKey[] }[] = [
  { title: 'Energy & macros', keys: ['kcal', 'protein', 'carbs', 'fat', 'fiber'] },
  { title: 'Limits', keys: ['sugarMax', 'sodiumMax'] },
  { title: 'Daily habits', keys: ['waterMl', 'steps', 'activeMin', 'sleepH'] },
];
const ICON: Record<GoalKey, React.ReactNode> = {
  kcal: <Flame size={16} style={{ color: 'var(--c-kcal)' }} />, protein: <Beef size={16} style={{ color: 'var(--c-protein)' }} />,
  carbs: <Wheat size={16} style={{ color: 'var(--c-carbs)' }} />, fat: <Droplet size={16} style={{ color: 'var(--c-fat)' }} />,
  fiber: <Leaf size={16} style={{ color: 'var(--c-fiber)' }} />, sugarMax: <Candy size={16} style={{ color: 'var(--c-carbs)' }} />,
  sodiumMax: <CircleDot size={16} style={{ color: 'var(--text-3)' }} />, waterMl: <Droplets size={16} style={{ color: 'var(--c-water)' }} />,
  steps: <Footprints size={16} style={{ color: 'var(--c-move)' }} />, activeMin: <Footprints size={16} style={{ color: 'var(--c-move)' }} />,
  sleepH: <Moon size={16} style={{ color: 'var(--c-sleep)' }} />,
};

export function GoalsPage() {
  const store = usePlan();
  const toast = useToast();
  const { profile, rec, goals } = store;
  const overrides = store.data.settings.goalOverrides;
  const bmi = bmiInfo(profile);
  const suggested = suggestedGoalType(profile);

  const setOverride = (k: GoalKey, v: number | undefined) =>
    store.updateSettings(s => {
      const o = { ...s.goalOverrides };
      if (v === undefined || v === rec.goals[k]) delete o[k]; else o[k] = v;
      return { ...s, goalOverrides: o };
    });
  const setGoal = (patch: Partial<typeof profile.goal>) => store.saveProfile({ ...profile, goal: { ...profile.goal, ...patch }, updatedAt: new Date().toISOString() });
  const customCount = Object.keys(overrides).length;

  return (
    <div className="page">
      <header className="page-head">
        <div><div className="eyebrow">Goals</div><h1>Your targets</h1></div>
        {customCount > 0 && <Button size="sm" onClick={() => { store.updateSettings(s => ({ ...s, goalOverrides: {} })); toast({ title: 'All goals reset to recommended' }); }}><RotateCcw size={15} /> Reset all</Button>}
      </header>

      <SavingsCard />

      <div className="cols">
        <div>
          {GROUPS.map(gr => (
            <section key={gr.title} className="card">
              <div className="card-head"><h3>{gr.title}</h3></div>
              <div className="list">
                {gr.keys.map(k => {
                  const m = GOAL_META[k];
                  const custom = overrides[k] !== undefined;
                  const fmt = (v: number) => (k === 'waterMl' ? (v / 1000).toFixed(2).replace(/0$/, '') : v.toLocaleString());
                  return (
                    <div key={k} className="goal-row">
                      <div className="goal-main">
                        <div className="row">
                          {ICON[k]}
                          <b>{m.label}</b>
                          {m.kind === 'limit' && <span className="tag">max</span>}
                          {custom ? <span className="tag accent">Custom</span> : <span className="tag">Recommended</span>}
                        </div>
                        <p className="tiny faint">{custom ? `Recommended: ${fmt(rec.goals[k])} ${k === 'waterMl' ? 'L' : m.unit}. ` : ''}{rec.reasons[k]}</p>
                      </div>
                      <div className="goal-ctrl">
                        <Stepper value={goals[k]} onChange={v => setOverride(k, v)} step={m.step} min={m.min} max={m.max} format={fmt} unit={k === 'waterMl' ? ' L' : ` ${m.unit === 'steps' ? '' : m.unit}`} />
                        {custom && <button className="link-btn" onClick={() => setOverride(k, undefined)}><RotateCcw size={12} /> Use recommended</button>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <div>
          <section className="card">
            <div className="card-head"><h3>Weight goal</h3><span className="sub">BMI {bmi.bmi.toFixed(1)} · {bmi.cat}</span></div>
            <div className="stack-sm">
              {([['lose', 'Lose weight'], ['maintain', 'Stay healthy'], ['gain', 'Gain weight']] as [WeightGoalType, string][]).map(([id, l]) => (
                <Option key={id} on={profile.goal.type === id} onClick={() => setGoal({ type: id })} title={l} right={suggested === id ? <span className="tag accent">Suggested</span> : undefined} />
              ))}
            </div>
            {profile.goal.type !== 'maintain' && (
              <div className="stack mt-12">
                <Field label="Pace"><Segmented value={profile.goal.pace} onChange={pace => setGoal({ pace })} options={[{ value: 0.25, label: '0.25 kg/wk' }, { value: 0.5, label: '0.5 kg/wk' }, { value: 0.75, label: '0.75 kg/wk' }]} /></Field>
                <Field label="Target weight" hint={`healthy: ${bmi.min}–${bmi.max} kg`}>
                  <TextInput type="number" inputMode="decimal" defaultValue={profile.goal.targetKg ?? ''} suffix="kg" onBlur={e => {
                    const v = Math.round(num(e.target.value) * 10) / 10;
                    if (!e.target.value.trim()) return setGoal({ targetKg: undefined });
                    if (v < 25 || v > 250) { toast({ tone: 'warn', title: 'Check the target weight', body: 'Enter a weight between 25 and 250 kg.' }); e.target.value = String(profile.goal.targetKg ?? ''); return; }
                    if ((profile.goal.type === 'lose' && v >= profile.weightKg) || (profile.goal.type === 'gain' && v <= profile.weightKg)) { toast({ tone: 'warn', title: 'Check the target weight', body: `To ${profile.goal.type}, the target should be ${profile.goal.type === 'lose' ? 'below' : 'above'} your current ${profile.weightKg} kg.` }); return; }
                    setGoal({ targetKg: v });
                  }} />
                </Field>
              </div>
            )}
            <div className="divider" />
            <div className="stat"><span className="k">Daily calories from this goal</span><span className="v">{rec.goals.kcal.toLocaleString()}<small>kcal</small></span>
              <span className="s">Maintenance {rec.tdee.toLocaleString()} kcal {rec.dailyChange ? `${rec.dailyChange > 0 ? '+' : '−'} ${Math.abs(rec.dailyChange)}` : ''}{rec.weeksToTarget ? ` · about ${rec.weeksToTarget} weeks to ${profile.goal.targetKg} kg` : ''}</span></div>
            {rec.notes.map((n, i) => <div key={i} className="mt-12"><Notice tone="warn">{n}</Notice></div>)}
          </section>

          <section className="card">
            <div className="card-head"><h3>How we calculate</h3></div>
            <ul className="tips">
              <li>Calories: Mifflin-St Jeor BMR ({rec.bmr.toLocaleString()} kcal) × your activity level, then adjusted for your weight goal (7,700 kcal ≈ 1 kg).</li>
              <li>BMI uses Asian cut-offs (healthy 18.5–22.9), recommended for South Asian adults.</li>
              <li>Sugar and sodium limits follow WHO guidance, stricter for diabetes, BP, heart and kidney conditions.</li>
              <li>Change any number to suit you or your doctor's advice. Custom goals are kept when your weight changes; recommended ones update automatically.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
