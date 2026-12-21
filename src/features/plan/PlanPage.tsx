import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Footprints, Utensils, ShieldAlert, AlertTriangle, CheckCircle2, ChevronDown, Users, Pencil, Target } from 'lucide-react';
import { usePlan } from '../../state/store';
import { useSheets } from '../Shell';
import { useToast } from '../../state/toast';
import { Button, Notice } from '../../components/ui';
import { ProgramCard } from '../../components/ProgramCard';
import { burnPlan, energy, mealTarget, suggestMeals } from '../../domain/plan';
import { userConditions } from '../../domain/goals';
import { PLANNED_MEALS as MEALS, mealLabel } from '../../domain/nutrition';
import { CONDITION } from '../../data/conditions';
import { ACTIVITY, kcalPerMin } from '../../data/activities';
import { cx, int, todayKey } from '../../lib/util';
import type { FoodTag, MealId } from '../../types';

const TAG_LABEL: Partial<Record<FoodTag, string>> = {
  sweet: 'Sugary foods & drinks', fried: 'Fried foods', salty: 'Salty foods', spicy: 'Spicy foods', oily: 'Oily / rich dishes',
  refined_carb: 'White rice, flour & bread', red_meat: 'Beef & mutton', caffeine: 'Tea & coffee', processed: 'Packaged & fast food',
  purine: 'Red meat & prawns', high_fiber: 'High-fiber foods', high_protein: 'Protein foods', whole_grain: 'Whole grains',
  vegetable: 'Vegetables & shak', fruit: 'Fresh fruit', dairy: 'Milk & doi',
};

export function PlanPage() {
  const store = usePlan();
  const sheets = useSheets();
  const toast = useToast();
  const { profile, goals: g, rec } = store;
  const t = todayKey();
  const day = store.getDay(t);
  const e = energy(profile, g, day, store.plannedMin(day.date));
  const conds = userConditions(profile);
  const plan = burnPlan(profile, e, !!rec.effects.lowImpact);
  const pm = store.plannedMin(t);
  const goalWord = store.data.settings.program ? `today's ${pm}-minute session` : `your daily ${g.activeMin}-minute goal`;
  const [openTip, setOpenTip] = useState<string | null>(conds[0]?.id ?? 'general');

  const h = new Date().getHours();
  const logged = new Set(day.food.map(f => f.meal));
  const upcoming = MEALS.filter(m => !logged.has(m.id) && !day.skipped.includes(m.id) && h <= m.by + 1);
  const remaining = Math.max(0, e.remaining);
  const mealPlans = useMemo(() => upcoming.map(m => {
    const target = mealTarget(m.id, day, remaining, !!rec.effects.extraSnacks);
    return { meal: m.id, target, options: suggestMeals(m.id, target, g.protein - e.eaten.protein, conds, store.foods, 3) };
  }), [upcoming.map(m => m.id).join(), day, remaining, g.protein, e.eaten.protein, conds, store.foods, rec.effects.extraSnacks]); // eslint-disable-line react-hooks/exhaustive-deps

  const guidance = useMemo(() => {
    const avoid = new Set(conds.flatMap(c => c.avoid));
    const limit = new Set(conds.flatMap(c => c.limit).filter(x => !avoid.has(x)));
    const prefer = new Set(conds.flatMap(c => c.prefer).filter(x => !avoid.has(x) && !limit.has(x)));
    const examples = (tag: FoodTag) => store.foodList.filter(f => f.tags.includes(tag)).slice(0, 5).map(f => f.name.split(' (')[0]).join(', ');
    return { avoid: [...avoid], limit: [...limit], prefer: [...(prefer.size ? prefer : new Set<FoodTag>(['vegetable', 'high_fiber', 'high_protein']))], examples };
  }, [conds, store.foodList]);

  const logMeal = (meal: MealId, s: ReturnType<typeof suggestMeals>[number]) => {
    const ids = s.items.map(i => store.addFood(t, meal, i.food, i.portionId, i.qty).id);
    toast({ title: `${mealLabel(meal)} logged: ${s.name}`, body: `${Math.round(s.n.kcal)} kcal. Your plan has been updated.`, action: { label: 'Undo', run: () => ids.forEach(id => store.removeFood(t, id)) } });
  };

  return (
    <div className="page">
      <header className="page-head">
        <div><div className="eyebrow">Plan</div><h1>Your plan for today</h1></div>
        <Link to="/goals" className="btn sm"><Target size={15} /> Goals</Link>
      </header>

      {(conds.some(c => c.warning) || rec.notes.length > 0) && (
        <details className="card safety" open={!localStorage.getItem('nudge.safetySeen')} onToggle={e => !(e.target as HTMLDetailsElement).open && localStorage.setItem('nudge.safetySeen', '1')}>
          <summary><ShieldAlert size={16} /> <b>Safety notes</b> <span className="tiny faint">{conds.filter(c => c.warning).length + rec.notes.length}</span></summary>
          <ul className="safety-list">
            {conds.filter(c => c.warning).map(c => <li key={c.id} className="bad"><b>{c.name.split(' (')[0]}:</b> {c.warning}</li>)}
            {rec.notes.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        </details>
      )}

      <div className="cols">
        <div>
          <ProgramCard />
          {/* Burn plan */}
          <section className="card">
            <div className="card-head"><h3><Flame size={16} style={{ color: 'var(--c-kcal)' }} /> Burn plan</h3><span className="tag accent">Live</span></div>
            <div className="balance">
              <div><span>Budget</span><b className="num">{int(e.budget)}</b></div>
              <div className="op">−</div>
              <div><span>Eaten</span><b className="num">{int(e.eaten.kcal)}</b></div>
              <div className="op">=</div>
              <div className={cx(e.remaining < 0 && 'neg')}><span>{e.remaining < 0 ? 'Over' : 'Left'}</span><b className="num">{int(Math.abs(e.remaining))}</b></div>
            </div>
            <div className="divider" />
            {plan.status === 'done' ? (
              <Notice tone="ok">Activity goal done and food within budget. Anything extra you do today is a bonus.</Notice>
            ) : (
              <div className="stack">
                {plan.plannedLeftMin > 0 && (
                  <div className="row-top"><Footprints size={18} style={{ color: 'var(--c-move)', marginTop: 2 }} />
                    <div><b>{plan.plannedLeftMin} min of activity left</b><div className="small muted">Part of {goalWord} (already counted in your calorie budget). You've done {e.activeMin} min.</div></div></div>
                )}
                {plan.extraKcal > 0 && (
                  <>
                    <div className="row-top"><Utensils size={18} style={{ color: 'var(--c-kcal)', marginTop: 2 }} />
                      <div><b>{plan.extraKcal} kcal over budget</b><div className="small muted">To balance today, add one of these on top of your planned activity:</div></div></div>
                    <div className="burn-table">
                      {plan.options.map(o => (
                        <button key={o.id} className="burn-opt" onClick={() => sheets.openActivity(t)}>
                          <span>{o.name}</span><b className="num">{o.minutes} min</b>
                        </button>
                      ))}
                      <div className="burn-opt static"><span>or extra steps</span><b className="num">{plan.steps.toLocaleString()}</b></div>
                    </div>
                    <p className="tiny faint">Or eat about {plan.extraKcal} kcal less over the next 1–2 days. Don't skip meals to make up for it.</p>
                  </>
                )}
              </div>
            )}
            {rec.effects.lowImpact && <p className="tiny faint mt-12">Only low-impact activities are shown, because of your {conds.filter(c => c.effects.lowImpact).map(c => c.name.split(' (')[0].toLowerCase()).join(', ')}.</p>}
            {e.bonus > 0 && <p className="small mt-12" style={{ color: 'var(--ok)' }}>You did extra activity, so {Math.round(e.bonus)} kcal was added to your food budget.</p>}
            <div className="row mt-12"><Button size="sm" onClick={() => sheets.openActivity(t)}>Log activity</Button></div>
          </section>

          {/* Eating plan */}
          <section className="card">
            <div className="card-head"><h3><Utensils size={16} style={{ color: 'var(--c-kcal)' }} /> Rest of today</h3><span className="sub num">{int(remaining)} kcal · {Math.max(0, Math.round(g.protein - e.eaten.protein))} g protein to go</span></div>
            {!mealPlans.length ? <p className="small muted">No more meals planned for today. Logged something you forgot? Add it in the diary.</p> : (
              <div className="stack-lg">
                {mealPlans.map(mp => (
                  <div key={mp.meal} className="stack-sm">
                    <div className="row between"><b>{mealLabel(mp.meal)}</b><span className="tiny faint num">aim ~{mp.target} kcal</span></div>
                    {mp.options.map(s => (
                      <div key={s.id} className="suggest">
                        <div className="grow">
                          <div className="bold small">{s.name}</div>
                          <div className="tiny muted">{s.items.map(it => `${it.qty} ${it.food.portions.find(p => p.id === it.portionId)?.label ?? ''} ${it.food.name.toLowerCase()}`).join(' · ')}</div>
                          <div className="suggest-macros num"><b>{Math.round(s.n.kcal)} kcal</b><span>P {Math.round(s.n.protein)}</span><span>C {Math.round(s.n.carbs)}</span><span>F {Math.round(s.n.fat)}</span><span>Fiber {Math.round(s.n.fiber)}</span>{s.flags > 0 && <span className="warn-text"><AlertTriangle size={12} /> {s.flags} to limit</span>}</div>
                        </div>
                        <Button size="sm" onClick={() => logMeal(mp.meal, s)}>I ate this</Button>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div>
          {/* Food guidance */}
          <section className="card">
            <div className="card-head"><h3>Food guide</h3><span className="sub">{conds.length ? 'based on your health' : 'general'}</span></div>
            <div className="stack">
              {guidance.avoid.length > 0 && <GuideGroup icon={<ShieldAlert size={16} />} tone="bad" title="Avoid" tags={guidance.avoid} examples={guidance.examples} />}
              {guidance.limit.length > 0 && <GuideGroup icon={<AlertTriangle size={16} />} tone="warn" title="Limit" tags={guidance.limit} examples={guidance.examples} />}
              <GuideGroup icon={<CheckCircle2 size={16} />} tone="ok" title="Choose more" tags={guidance.prefer} examples={guidance.examples} />
            </div>
          </section>

          {/* Tips */}
          <section className="card">
            <div className="card-head"><h3>Tips for you</h3><Link to="/me#health" className="link-btn"><Pencil size={13} /> Edit health</Link></div>
            <div className="accordion">
              {[...conds.map(c => ({ id: c.id, title: c.name, tips: c.tips })), { id: 'general', title: 'Everyday basics', tips: [
                `Spread your ${(g.waterMl / 1000).toFixed(1)} L of water through the day: a glass after waking and one with each meal.`,
                `Aim for ${g.protein} g of protein: eggs, dal, fish, chicken and doi add up fast.`,
                'Fill half your plate with sabji, shak or salad before adding rice.',
                `Sleep ${g.sleepH} hours. Poor sleep makes you hungrier the next day.`,
              ] }].map(x => (
                <div key={x.id} className={cx('acc-item', openTip === x.id && 'open')}>
                  <button className="acc-head" onClick={() => setOpenTip(openTip === x.id ? null : x.id)}><span>{x.title}</span><ChevronDown size={16} /></button>
                  {openTip === x.id && <ul className="tips">{x.tips.map((tip, i) => <li key={i}>{tip}</li>)}</ul>}
                </div>
              ))}
            </div>
          </section>

          {profile.familyHistory.length > 0 && (
            <section className="card">
              <div className="card-head"><h3><Users size={16} /> Family history</h3></div>
              <p className="small muted">You mentioned {profile.familyHistory.map(id => CONDITION[id]?.name.split(' (')[0].toLowerCase()).join(', ')} in your family. That raises your own risk, so an annual check-up (blood sugar, BP, cholesterol) is a good idea, even if you feel fine.</p>
            </section>
          )}

          <section className="card">
            <div className="card-head"><h3>How your burn is counted</h3></div>
            <p className="small muted">Your calorie budget already includes {store.data.settings.program ? `your program session (${pm} min today)` : `your daily ${g.activeMin} active minutes`}. Activity beyond that adds to your budget. Food beyond your budget shows up here as extra minutes. Calories come from MET values for your weight ({profile.weightKg} kg): for example, a brisk walk burns about {Math.round(kcalPerMin(ACTIVITY.walk_brisk.met, profile.weightKg) * 30)} kcal in 30 minutes.</p>
          </section>
        </div>
      </div>
    </div>
  );
}

function GuideGroup({ icon, tone, title, tags, examples }: { icon: React.ReactNode; tone: 'bad' | 'warn' | 'ok'; title: string; tags: FoodTag[]; examples: (t: FoodTag) => string }) {
  return (
    <div className={cx('guide', tone)}>
      <div className="guide-title">{icon}{title}</div>
      {tags.map(t => (
        <div key={t} className="guide-row"><b>{TAG_LABEL[t] ?? t}</b><span className="tiny faint">{examples(t)}</span></div>
      ))}
    </div>
  );
}
