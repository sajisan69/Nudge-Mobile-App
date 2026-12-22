import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Droplets, Footprints, Plus, ChevronRight, Utensils, Flame, CalendarClock, Sparkles, CheckCircle2, Moon, AlertTriangle, MoreHorizontal } from 'lucide-react';
import { usePlan } from '../../state/store';
import { useSheets } from '../Shell';
import { useToast } from '../../state/toast';
import { Ring, Metric, Button, Notice } from '../../components/ui';
import { burnPlan, dayScore, energy, mealTarget, nextMeal, suggestMeals } from '../../domain/plan';
import { userConditions } from '../../domain/goals';
import { mealLabel, MAIN_MEALS, MEALS } from '../../domain/nutrition';
import { dueList } from '../../domain/finance';
import { streak } from '../../domain/stats';
import { fmtDate, greeting, int, litres, money, relDays, todayKey, cx } from '../../lib/util';
import { CONDITION } from '../../data/conditions';
import { SalahCard } from '../../components/SalahCard';
import { FeelCard } from '../../components/FeelCard';
import { ProgramCard } from '../../components/ProgramCard';
import { StepsConnect } from '../../components/StepsConnect';
import { SmokeCard } from '../../components/SmokeCard';
import { BalanceCard } from '../../components/BalanceCard';
import { StudyCard } from '../../components/VarsityCard';
import { DayCard, TipItem, useTipInput } from '../../components/DayCard';
import { patternTips } from '../../domain/tips';
import { MOOD_FACES } from '../../domain/mood';

export function Today() {
  const store = usePlan();
  const sheets = useSheets();
  const toast = useToast();
  const navigate = useNavigate();
  const { profile, goals: g, rec } = store;
  const t = todayKey();
  const day = store.getDay(t);
  const e = energy(profile, g, day, store.plannedMin(day.date));
  const dues = dueList(store.data.payments, store.data.loans);
  const score = dayScore(g, day, e, dues.filter(d => d.days < 0).length);
  const plan = burnPlan(profile, e, !!rec.effects.lowImpact);
  const conds = userConditions(profile);

  const nm = nextMeal(day);
  const suggestions = useMemo(() => {
    if (!nm) return [];
    const target = mealTarget(nm, day, Math.max(0, e.remaining), !!rec.effects.extraSnacks);
    return suggestMeals(nm, target, g.protein - e.eaten.protein, conds, store.foods, 2).map(s => ({ ...s, target }));
  }, [nm, day, e.remaining, e.eaten.protein, g.protein, conds, store.foods, rec.effects.extraSnacks]);

  const over = e.remaining < 0;
  const pm = store.plannedMin(t);
  const salah = store.data.settings.salah;
  const [askSalah, setAskSalah] = useState(() => !salah.on && !localStorage.getItem('nudge.salahAsked'));
  const salahAnswer = (on: boolean) => {
    localStorage.setItem('nudge.salahAsked', '1');
    setAskSalah(false);
    if (on) store.updateSettings(x => ({ ...x, salah: { ...x.salah, on: true } }));
  };
  const glasses = Math.round(day.waterMl / store.data.settings.glassMl);
  const glassGoal = Math.ceil(g.waterMl / store.data.settings.glassMl);
  const h = new Date().getHours();

  const todos = [
    ...MEALS.filter(m => MAIN_MEALS.includes(m.id) && h >= m.by - 2 && !day.food.some(f => f.meal === m.id) && !day.skipped.includes(m.id))
      .map(m => ({ icon: <Utensils size={17} />, color: 'var(--c-kcal)', text: h >= m.by ? `${m.label} not logged yet` : `${m.label} time soon`, sub: conds.some(c => c.id === 'gastric') ? 'Don\'t skip it. Acidity gets worse on an empty stomach.' : 'Log it to keep your plan accurate', run: () => sheets.openFood(t, m.id) })),
    ...(day.waterMl < g.waterMl ? [{ icon: <Droplets size={17} />, color: 'var(--c-water)', text: `${litres(g.waterMl - day.waterMl)} L of water to go`, sub: `${glassGoal - glasses} more glasses. Tap to add one.`, run: () => sheets.addWater() }] : []),
    ...(plan.totalWalkMin > 0 ? [{ icon: <Footprints size={17} />, color: 'var(--c-move)', text: `${plan.totalWalkMin} min of walking left`, sub: plan.extraWalkMin ? `${plan.plannedLeftMin} min planned + ${plan.extraWalkMin} min to balance extra food` : 'From your daily activity goal', run: () => navigate('/plan/food') }] : []),
    ...(day.sleepH == null && h >= 7 && h < 14 ? [{ icon: <Moon size={17} />, color: 'var(--c-sleep)', text: 'How did you sleep?', sub: 'Log last night\'s sleep', run: () => navigate('/diary') }] : []),
    ...dues.filter(d => d.days <= 3).map(d => ({ icon: <CalendarClock size={17} />, color: d.days < 0 ? 'var(--bad)' : 'var(--c-money)', text: `${d.name} · ${money(d.amount)}`, sub: d.days < 0 ? relDays(d.days) : `Due ${relDays(d.days).toLowerCase()}`, run: () => navigate('/money') })),
  ];

  const tipInput = useTipInput();
  const topTips = useMemo(() => patternTips(tipInput).filter(x => x.tone !== 'good').slice(0, 2), [tipInput]);

  const sW = streak(store.getDay, d => d.waterMl >= g.waterMl);
  const sM = streak(store.getDay, d => new Set(d.food.map(f => f.meal).filter(m => m === 'breakfast' || m === 'lunch' || m === 'dinner')).size === 3);
  const sK = streak(store.getDay, d => { const pm = store.plannedMin(d.date); return energy(profile, g, d, pm).activeMin >= Math.max(1, pm) || d.steps >= g.steps; });

  const logSuggestion = (s: (typeof suggestions)[number]) => {
    if (!nm) return;
    const ids = s.items.map(i => store.addFood(t, nm, i.food, i.portionId, i.qty).id);
    toast({ title: `${mealLabel(nm)} logged: ${s.name}`, body: `${Math.round(s.n.kcal)} kcal · ${Math.round(s.n.protein)} g protein`, action: { label: 'Undo', run: () => ids.forEach(id => store.removeFood(t, id)) } });
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">{fmtDate(t, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          <h1>{greeting()}, {(profile.name || 'there').split(' ')[0]}</h1>
        </div>
        <Link to="/insights" className="score-pill" aria-label={`Nüdge Score ${score.total} of 100`}>
          <Ring value={score.total / 100} size={46} stroke={5} color="url(#brand-grad)"><b className="num" style={{ fontSize: 14 }}>{score.total}</b></Ring>
          <span className="tiny faint">Nüdge<br />Score</span>
        </Link>
      </header>

      {rec.notes.length > 0 && day.food.length === 0 && <Notice tone="warn">{rec.notes[0]}</Notice>}

      <DayCard />
      <MoodNow />

      <div className="cols">
        <div>
          {/* Energy */}
          <section className="card energy">
            <div className="energy-top">
              <Ring value={e.eaten.kcal / e.budget} size={150} stroke={12} color="var(--c-kcal)" over={over}>
                <span className="faint tiny">{over ? 'Over by' : 'Remaining'}</span>
                <b className="num energy-big">{int(Math.abs(e.remaining))}</b>
                <span className="faint tiny">kcal</span>
              </Ring>
              <div className="energy-stats">
                <div className="stat"><span className="k">Eaten</span><span className="v">{int(e.eaten.kcal)}<small>kcal</small></span></div>
                <div className="stat"><span className="k">Burned (activity)</span><span className="v">{int(e.burned)}<small>kcal</small></span></div>
                <div className="stat"><span className="k">Budget</span><span className="v">{int(e.budget)}<small>kcal</small></span>{e.bonus > 0 && <span className="s">+{Math.round(e.bonus)} earned from extra activity</span>}</div>
              </div>
            </div>
            <div className="macro-grid">
              <Metric name="Protein" color="var(--c-protein)" value={e.eaten.protein} goal={g.protein} unit="g" />
              <Metric name="Carbs" color="var(--c-carbs)" value={e.eaten.carbs} goal={g.carbs} unit="g" />
              <Metric name="Fat" color="var(--c-fat)" value={e.eaten.fat} goal={g.fat} unit="g" />
              <Metric name="Fiber" color="var(--c-fiber)" value={e.eaten.fiber} goal={g.fiber} unit="g" />
              <Metric name="Sugar" color="var(--c-carbs)" value={e.eaten.sugar} goal={g.sugarMax} unit="g" limit />
              <Metric name="Sodium" color="var(--text-3)" value={e.eaten.sodium} goal={g.sodiumMax} unit="mg" limit />
            </div>
            <div className="row mt-12">
              <Button variant="primary" block onClick={() => sheets.openFood(t)}><Plus size={17} /> Log food</Button>
              <Button onClick={() => navigate('/diary')}>Diary</Button>
            </div>
          </section>

          {/* To do */}
          <section className="card">
            <div className="card-head"><h3>Still to do</h3><span className="sub">{todos.length ? `${todos.length} left` : 'all done'}</span></div>
            {todos.length ? (
              <div className="todo-list">
                {todos.map((x, i) => (
                  <button key={i} className="todo" onClick={x.run}>
                    <span className="todo-ic" style={{ color: x.color }}>{x.icon}</span>
                    <span className="grow"><b>{x.text}</b><small>{x.sub}</small></span>
                    <ChevronRight size={16} className="faint" />
                  </button>
                ))}
              </div>
            ) : <div className="row small muted"><CheckCircle2 size={18} style={{ color: 'var(--ok)' }} /> You've done everything for today.</div>}
          </section>

          <BalanceCard />

          {/* Next meal */}
          {nm && suggestions.length > 0 && (
            <section className="card">
              <div className="card-head">
                <h3><Sparkles size={16} className="accent-ic" /> Next: {mealLabel(nm)}</h3>
                <span className="sub">aim for ~{suggestions[0].target} kcal</span>
              </div>
              <div className="stack-sm">
                {suggestions.map((s, i) => (
                  <div key={s.id} className={cx('suggest', i === 0 && 'top')}>
                    <div className="grow">
                      <div className="bold">{s.name}</div>
                      <div className="tiny muted">{s.items.map(it => `${it.qty} ${it.food.portions.find(p => p.id === it.portionId)?.label ?? ''} ${it.food.name.toLowerCase()}`).join(' · ')}</div>
                      <div className="suggest-macros num"><b>{Math.round(s.n.kcal)} kcal</b><span>P {Math.round(s.n.protein)} g</span><span>C {Math.round(s.n.carbs)} g</span><span>F {Math.round(s.n.fat)} g</span>{s.flags > 0 && <span className="warn-text"><AlertTriangle size={12} /> {s.flags} to limit</span>}</div>
                    </div>
                    <Button size="sm" variant={i === 0 ? 'primary' : undefined} onClick={() => logSuggestion(s)}>I ate this</Button>
                  </div>
                ))}
              </div>
              <Link to="/plan/food" className="link-btn mt-12">More options and why <ChevronRight size={14} /></Link>
            </section>
          )}

          {/* Burn plan */}
          <section className={cx('card burn', plan.status)}>
            <div className="card-head">
              <h3><Flame size={16} style={{ color: 'var(--c-kcal)' }} /> Burn plan</h3>
              <span className={cx('tag', plan.status === 'done' ? 'ok' : plan.status === 'over' ? 'warn' : '')}>{plan.status === 'done' ? 'Done for today' : plan.status === 'over' ? 'Adjusted' : 'On track'}</span>
            </div>
            {plan.status === 'done' && <p className="small muted">{pm ? `You hit your ${pm}-minute activity goal` : 'Rest day'} and your food is within budget. Nice work.</p>}
            {plan.status !== 'done' && (
              <div className="burn-row">
                <div className="burn-big"><b className="num">{plan.totalWalkMin}</b><span>min brisk walk</span></div>
                <div className="small muted grow">
                  {plan.plannedLeftMin > 0 && <div>{plan.plannedLeftMin} min left of today's {pm}-min {store.data.settings.program ? 'session' : 'goal'}</div>}
                  {plan.extraKcal > 0 && <div><b style={{ color: 'var(--text)' }}>+{plan.extraWalkMin} min</b> to burn the {plan.extraKcal} kcal you ate over budget</div>}
                  {plan.steps > 0 && <div className="faint">or about {plan.steps.toLocaleString()} extra steps</div>}
                </div>
              </div>
            )}
            <div className="row mt-12">
              <Button size="sm" onClick={() => sheets.openActivity(t)}><Plus size={15} /> Log activity</Button>
              <Link to="/plan/food" className="link-btn">See options <ChevronRight size={14} /></Link>
            </div>
          </section>

          <ProgramCard compact />
          <FeelCard date={t} />
        </div>

        <div>
          {salah.on && <SalahCard date={t} />}
          {askSalah && (
            <section className="card tight row between wrap">
              <span className="small"><Moon size={15} style={{ color: 'var(--c-sleep)', verticalAlign: -2 }} /> Want prayer times and Salah reminders?</span>
              <span className="row"><Button size="sm" variant="ghost" onClick={() => salahAnswer(false)}>No thanks</Button><Button size="sm" variant="primary" onClick={() => salahAnswer(true)}>Turn on</Button></span>
            </section>
          )}

          {/* Water & move */}
          <div className="grid-2">
            <section className="card tight mini-card">
              <div className="row between"><span className="mini-label"><Droplets size={15} style={{ color: 'var(--c-water)' }} /> Water</span><span className="tiny faint num">{litres(g.waterMl)} L</span></div>
              <div className="mini-val num">{litres(day.waterMl)}<small> L</small></div>
              <div className="glass-dots">{Array.from({ length: Math.min(glassGoal, 16) }, (_, i) => <i key={i} className={i < glasses ? 'on' : ''} />)}</div>
              <div className="row water-btns">
                <Button size="sm" block onClick={() => sheets.addWater()}><Plus size={15} /> {store.data.settings.glassMl} ml</Button>
                <button className="icon-btn filled" aria-label="Other amounts: sips, bottle" onClick={() => sheets.openWater(t)}><MoreHorizontal size={17} /></button>
              </div>
            </section>
            <section className="card tight mini-card">
              <div className="row between"><span className="mini-label"><Footprints size={15} style={{ color: 'var(--c-move)' }} /> Active</span><span className="tiny faint num">{pm} min</span></div>
              <div className="mini-val num">{e.activeMin}<small> min</small></div>
              <div className="tiny faint num" style={{ margin: '4px 0 10px' }}>{day.steps ? `${day.steps.toLocaleString()} / ${g.steps.toLocaleString()} steps` : `${int(e.burned)} kcal burned`}</div>
              <Button size="sm" block onClick={() => sheets.openActivity(t)}><Plus size={15} /> Activity</Button>
            </section>
          </div>

          <StepsConnect prompt />
          <SmokeCard />
          <StudyCard />

          {topTips.length > 0 && (
            <section className="card">
              <div className="card-head"><h3>Tips from your logs</h3><Link to="/tips" className="link-btn">All tips <ChevronRight size={14} /></Link></div>
              <div className="tip-list">{topTips.map(tp => <TipItem key={tp.id} tip={tp} compact />)}</div>
            </section>
          )}

          {/* Score */}
          <section className="card">
            <div className="card-head"><h3>Nüdge Score</h3><span className="sub num">{score.total} / 100</span></div>
            <div className="score-bars">
              {([['Food', score.parts.food, 20, 'var(--c-kcal)'], ['Protein', score.parts.protein, 10, 'var(--c-protein)'], ['Water', score.parts.water, 20, 'var(--c-water)'], ['Activity', score.parts.move, 20, 'var(--c-move)'], ['Meals', score.parts.meals, 15, 'var(--c-carbs)'], ['Sleep', score.parts.sleep, 5, 'var(--c-sleep)'], ['Bills', score.parts.money, 10, 'var(--c-money)']] as const).map(([l, v, m, c]) => (
                <div key={l} className="score-bar" title={`${l}: ${v}/${m}`}>
                  <div className="sb-track"><div style={{ height: `${(v / m) * 100}%`, background: c }} /></div>
                  <span>{l}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Streaks */}
          <section className="card">
            <div className="card-head"><h3>Streaks</h3><Link to="/insights" className="link-btn">Insights <ChevronRight size={14} /></Link></div>
            <div className="grid-3">
              {([['Water', sW], ['Meals', sM], ['Active', sK]] as const).map(([l, n]) => (
                <div key={l} className={cx('streak', n >= 3 && 'hot')}><b className="num">{n}</b><span>{l}</span><small>{n === 1 ? 'day' : 'days'}</small></div>
              ))}
            </div>
          </section>

          {profile.conditions.length > 0 && (
            <Link to="/plan/food" className="card link cond-card">
              <div className="tiny faint bold">YOUR PLAN ACCOUNTS FOR</div>
              <div className="chips mt-6">{profile.conditions.map(c => <span key={c.id} className="chip">{CONDITION[c.id]?.name.split(' (')[0]}</span>)}</div>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

/** "How are you right now?": one tap on a face opens the check-in with suggestions. */
function MoodNow() {
  const store = usePlan();
  const sheets = useSheets();
  const t = todayKey();
  const last = store.getDay(t).checkins?.slice(-1)[0];
  const recent = last && Date.now() - last.at < 3 * 36e5 ? last : undefined;
  if (recent) {
    const f = MOOD_FACES[recent.mood];
    return (
      <section className="card tight row between wrap mood-now">
        <span className="small"><span className="emo" aria-hidden>{f.emoji}</span> Feeling <b>{f.label.toLowerCase()}</b> at {new Date(recent.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}{recent.tags?.length ? ` · ${recent.tags.join(', ').toLowerCase()}` : ''}</span>
        <Button size="sm" variant="ghost" onClick={() => sheets.openMood(t)}>{recent.mood <= 1 ? 'What helps' : 'Check again'}</Button>
      </section>
    );
  }
  return (
    <section className="card tight mood-now">
      <div className="small bold">How are you right now?</div>
      <div className="mood-faces compact mt-8">
        {MOOD_FACES.map((f, i) => <button key={f.label} className="mood-face" onClick={() => sheets.openMood(t, i)}><span className="emo" aria-hidden>{f.emoji}</span>{f.label}</button>)}
      </div>
    </section>
  );
}
