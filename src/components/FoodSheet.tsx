import { useMemo, useState } from 'react';
import { Search, ChevronLeft, ChevronRight, Plus, Trash2, Flame, Footprints, Info, ShieldAlert, AlertTriangle, CheckCircle2, Clock, PenLine, X, Sparkles, Moon } from 'lucide-react';
import { Sheet, Segmented, Stepper, Button, Field, TextInput, Bar } from './ui';
import { usePlan } from '../state/store';
import { useToast } from '../state/toast';
import { FOOD_CATEGORIES, SOURCE_LABEL } from '../data/foods';
import { MEALS, entryGrams, scale, searchFoods, mealLabel, dayTotals } from '../domain/nutrition';
import { energy, foodFlags, walkMinutesFor } from '../domain/plan';
import { afterMealTip } from '../domain/tips';
import { looksLikeMeal, parseMeal, type QuickItem } from '../domain/quicklog';
import { userConditions } from '../domain/goals';
import { pairsFor } from '../domain/pairing';
import type { Food, FoodCategory, FoodEntry, MealId, Nutrients } from '../types';
import { cx, fmtQty, g1, lastNDays, num, todayKey, uid } from '../lib/util';

type Carry = { portionId: string; qty: number };
type View = { kind: 'list' } | { kind: 'detail'; food: Food; entry?: FoodEntry; carry?: Carry } | { kind: 'custom' };

export function FoodSheet({ date, meal: initialMeal, onClose, editEntry }: { date: string; meal: MealId; onClose: () => void; editEntry?: FoodEntry }) {
  const store = usePlan();
  const [meal, setMeal] = useState<MealId>(editEntry?.meal ?? initialMeal);
  const [view, setView] = useState<View>(() => (editEntry && store.foods[editEntry.foodId] ? { kind: 'detail', food: store.foods[editEntry.foodId], entry: editEntry } : { kind: 'list' }));

  const title = view.kind === 'detail' ? (view.entry ? 'Edit food' : view.food.name) : view.kind === 'custom' ? 'Create a food' : `Add to ${mealLabel(meal)}`;
  return (
    <Sheet
      title={title}
      onClose={onClose}
      icon={view.kind !== 'list' && !editEntry ? <button className="icon-btn" aria-label="Back" onClick={() => setView({ kind: 'list' })}><ChevronLeft size={18} /></button> : undefined}
      footer={view.kind === 'list' ? <MealFooter date={date} meal={meal} onClose={onClose} /> : undefined}
    >
      {view.kind === 'list' && <FoodList date={date} meal={meal} setMeal={setMeal} onPick={food => setView({ kind: 'detail', food })} onCustom={() => setView({ kind: 'custom' })} />}
      {view.kind === 'detail' && <FoodDetail key={view.food.id} date={date} meal={meal} setMeal={setMeal} food={view.food} entry={view.entry} carry={view.carry}
        onStyle={(food, carry) => setView({ kind: 'detail', food, carry })}
        onDone={editEntry ? onClose : () => setView({ kind: 'list' })} />}
      {view.kind === 'custom' && <CustomFoodForm onSaved={food => setView({ kind: 'detail', food })} />}
    </Sheet>
  );
}

function MealFooter({ date, meal, onClose }: { date: string; meal: MealId; onClose: () => void }) {
  const store = usePlan();
  const items = store.getDay(date).food.filter(e => e.meal === meal);
  const kcal = items.reduce((a, e) => a + e.n.kcal, 0);
  return (
    <>
      <div className="grow small"><b>{mealLabel(meal)}</b><div className="faint tiny num">{items.length ? `${items.length} item${items.length > 1 ? 's' : ''} · ${Math.round(kcal)} kcal` : 'Nothing added yet'}</div></div>
      <Button variant="primary" onClick={onClose}>Done</Button>
    </>
  );
}

/** Foods cooked several ways (rui jhol, rui bhaja…) show as one row; the style is picked on the next screen. */
function oneRowPerGroup(list: Food[]) {
  const seen = new Set<string>();
  return list.filter(f => !f.group || (!seen.has(f.group) && !!seen.add(f.group)));
}

function FoodList({ date, meal, setMeal, onPick, onCustom }: { date: string; meal: MealId; setMeal: (m: MealId) => void; onPick: (f: Food) => void; onCustom: () => void }) {
  const { foodList, foods, data } = usePlan();
  const styleCount = useMemo(() => {
    const c: Record<string, number> = {};
    for (const f of foodList) if (f.group) c[f.group] = (c[f.group] ?? 0) + 1;
    return c;
  }, [foodList]);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<FoodCategory | 'Recent'>('Recent');

  const recent = useMemo(() => {
    const count: Record<string, number> = {};
    for (const k of lastNDays(21)) for (const e of data.days[k]?.food ?? []) count[e.foodId] = (count[e.foodId] ?? 0) + 1;
    return Object.entries(count).sort((a, b) => b[1] - a[1]).map(([id]) => foods[id]).filter(Boolean).slice(0, 12);
  }, [data.days, foods]);

  const cats: (FoodCategory | 'Recent')[] = ['Recent', ...(data.customFoods.length ? ['My foods' as FoodCategory] : []), ...FOOD_CATEGORIES];
  const shown = oneRowPerGroup(q.trim() ? searchFoods(q, foodList) : cat === 'Recent' ? (recent.length ? recent : foodList.slice(0, 12)) : foodList.filter(f => f.cat === cat));
  const quick = useMemo(() => (looksLikeMeal(q) ? parseMeal(q, foodList) : []), [q, foodList]);

  return (
    <>
      <div className="meal-chips">{MEALS.map(m => <button key={m.id} className={cx('chip', meal === m.id && 'on')} onClick={() => setMeal(m.id)}>{m.id === 'late' && <Moon size={13} />}{m.label}</button>)}</div>
      <TextInput autoFocus icon={<Search size={17} />} placeholder="Search, or type a meal: 2 ruti, dim bhaji, cha" value={q} onChange={e => setQ(e.target.value)} />
      {quick.length > 0 && <QuickLog date={date} meal={meal} items={quick} onDone={() => setQ('')} />}
      {!q && (
        <div className="cat-scroll">
          {cats.map(c => <button key={c} className={cx('chip', cat === c && 'on')} onClick={() => setCat(c)}>{c === 'Recent' && <Clock size={13} />}{c}</button>)}
        </div>
      )}
      <div className="food-list">
        {shown.map(f => {
          const p = f.portions[0];
          const kcal = Math.round((f.per100.kcal * p.grams) / 100);
          return (
            <button key={f.id} className="food-row" onClick={() => onPick(f)}>
              <div className="grow">
                <div className="food-name">{f.name} <span className="bn">{f.bn}</span></div>
                <div className="tiny faint">1 {p.label} ({p.grams} {f.cat === 'Drinks' ? 'ml' : 'g'}) · Protein {Math.round(f.per100.protein * p.grams / 100)} g{f.group && styleCount[f.group] > 1 ? <span className="style-count"> · {styleCount[f.group]} styles</span> : null}</div>
              </div>
              <span className="food-kcal num">{kcal}<small> kcal</small></span>
              <ChevronRight size={16} className="faint" />
            </button>
          );
        })}
        {!shown.length && <div className="empty">No match for “{q}”. Create it as your own food below.</div>}
      </div>
      <button className="food-row custom" onClick={onCustom}><PenLine size={16} /><span className="grow">Create a custom food</span><ChevronRight size={16} /></button>
      {cat === 'Recent' && !q && !recent.length && <p className="tiny faint center">Foods you log often will show up here.</p>}
    </>
  );
}

type Extra = { food: Food; portionId: string; qty: number };

function FoodDetail({ date, meal, setMeal, food, entry, carry, onStyle, onDone }: {
  date: string; meal: MealId; setMeal: (m: MealId) => void; food: Food; entry?: FoodEntry; carry?: Carry;
  onStyle: (f: Food, carry: Carry) => void; onDone: () => void;
}) {
  const store = usePlan();
  const toast = useToast();
  const carried = carry && food.portions.some(p => p.id === carry.portionId) ? carry : undefined;
  const [portionId, setPortionId] = useState(entry?.portionId ?? carried?.portionId ?? food.portions[0].id);
  const [qty, setQty] = useState(entry?.qty ?? carried?.qty ?? (food.portions[0].id === 'g' ? 100 : 1));
  const styles = useMemo(() => (food.group && !entry ? store.foodList.filter(f => f.group === food.group) : []), [food.group, entry, store.foodList]);
  // "Ate with this": tap the foods that were on the same plate and add them in one go.
  const pairs = useMemo(() => (entry ? [] : pairsFor(food, store.foods, lastNDays(30, date).map(store.getDay))), [food, entry, store.foods, store.getDay, date]);
  const [extras, setExtras] = useState<Extra[]>([]);
  const toggleExtra = (f: Food) => setExtras(xs => xs.some(x => x.food.id === f.id) ? xs.filter(x => x.food.id !== f.id)
    : [...xs, { food: f, portionId: f.portions[0].id, qty: f.portions[0].id === 'spoon' ? 2 : 1 }]);
  const setExtra = (id: string, patch: Partial<Extra>) => setExtras(xs => xs.map(x => (x.food.id === id ? { ...x, ...patch } : x)));
  const extraN = extras.map(x => scale(x.food.per100, entryGrams(x.food, x.portionId, x.qty)));
  const extraKcal = extraN.reduce((a, v) => a + v.kcal, 0);
  const isGrams = portionId === 'g';
  const grams = entryGrams(food, portionId, qty);
  const n = scale(food.per100, grams);
  const g = store.goals;
  const day = store.getDay(date);
  const conds = userConditions(store.profile);

  // Today's numbers without this entry (when editing), to show the impact honestly.
  const dayWithout = entry ? { ...day, food: day.food.filter(e => e.id !== entry.id) } : day;
  const eaten = dayTotals(dayWithout);
  const before = energy(store.profile, g, dayWithout, store.plannedMin(date));
  const afterRemaining = before.remaining - n.kcal;
  const flags = foodFlags(food, n, conds, g, eaten);
  const extraBefore = Math.max(0, -before.remaining), extraAfter = Math.max(0, -afterRemaining);
  const addWalk = walkMinutesFor(extraAfter, store.profile.weightKg) - walkMinutesFor(extraBefore, store.profile.weightKg);

  const changePortion = (id: string) => {
    if (id === portionId) return;
    if (id === 'g') setQty(Math.round(grams / 10) * 10 || 100);
    else if (portionId === 'g') setQty(Math.max(0.5, Math.round((grams / (food.portions.find(p => p.id === id)!.grams)) * 2) / 2));
    setPortionId(id);
  };

  const save = () => {
    if (entry) {
      store.updateFood(date, entry.id, portionId, qty);
      toast({ title: 'Entry updated', body: `${food.name} · ${Math.round(n.kcal)} kcal` });
    } else {
      const e = store.addFood(date, meal, food, portionId, qty);
      const more = extras.map(x => store.addFood(date, meal, x.food, x.portionId, x.qty));
      const all = [e, ...more];
      const undo = { label: 'Undo', run: () => all.forEach(x => store.removeFood(date, x.id)) };
      const what = more.length ? `${food.name} + ${more.length} more` : food.name;
      const kcal = Math.round(n.kcal + extraKcal);
      if (date === todayKey()) {
        // A tip for right now: the time of day, the size of this meal and the day so far.
        const tip = afterMealTip({ profile: store.profile, goals: g, settings: store.data.settings, day: { ...day, food: [...day.food, ...all] }, meal, plannedMin: store.plannedMin(date) });
        toast({ title: `${what} added · ${kcal} kcal`, body: `${tip.title}. ${tip.body}`, tone: tip.tone === 'warn' ? 'warn' : tip.tone === 'ok' ? 'ok' : 'info', action: undo });
        onDone();
        return;
      }
      if (more.length) { toast({ title: `Added to ${mealLabel(meal)}: ${what}`, body: `${kcal} kcal logged.`, action: undo }); onDone(); return; }
      toast({
        title: `Added to ${mealLabel(meal)}: ${food.name}`,
        body: addWalk > 0 ? `Burn plan updated: +${addWalk} min brisk walk to balance today.` : afterRemaining >= 0 ? `${Math.round(afterRemaining)} kcal left for today.` : `${Math.round(n.kcal)} kcal logged.`,
        tone: addWalk > 0 ? 'info' : 'ok',
        action: { label: 'Undo', run: () => store.removeFood(date, e.id) },
      });
    }
    onDone();
  };
  const remove = () => {
    if (!entry) return;
    const e = store.removeFood(date, entry.id);
    toast({ title: `Removed ${food.name}`, action: e ? { label: 'Undo', run: () => store.restoreFood(date, e) } : undefined });
    onDone();
  };

  const pct = (v: number, goal: number) => Math.round((v / goal) * 100);
  const FlagIcon = { avoid: ShieldAlert, limit: AlertTriangle, good: CheckCircle2, info: Info };

  return (
    <>
      <div>
        <div className="row between">
          <div>
            <div className="bold">{food.name}</div>
            <div className="small muted">{food.bn} · {food.cat}</div>
          </div>
          {!entry && <select className="input meal-select" value={meal} onChange={e => setMeal(e.target.value as MealId)} aria-label="Meal">{MEALS.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select>}
        </div>
      </div>

      {styles.length > 1 && (
        <div>
          <div className="tiny faint bold mb-6">HOW IT WAS COOKED</div>
          <div className="chip-row">
            {styles.map(f => (
              <button key={f.id} className={cx('chip', f.id === food.id && 'on')} onClick={() => f.id !== food.id && onStyle(f, { portionId, qty })}>
                {f.style} <span className="faint num">{Math.round((f.per100.kcal * (f.portions.find(p => p.id === portionId)?.grams ?? f.portions[0].grams)) / 100)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="portion-box">
        <Segmented size="sm" value={portionId} onChange={changePortion} options={food.portions.map(p => ({ value: p.id, label: p.label }))} />
        <div className="row between">
          <Stepper value={qty} onChange={setQty} step={isGrams ? 10 : 0.5} min={isGrams ? 10 : 0.5} max={isGrams ? 2000 : 20} format={v => (isGrams ? String(v) : fmtQty(v))} unit={isGrams ? 'g' : ''} />
          <div className="faint small num">{Math.round(grams)} {food.cat === 'Drinks' ? 'ml' : 'g'}</div>
        </div>
        {portionId === 'spoon' && (
          <>
            <div className="chips">{[1, 2, 3, 4, 5].map(k => <button key={k} className={cx('chip', qty === k && 'on')} onClick={() => setQty(k)}>{k} spoon{k > 1 ? 's' : ''}</button>)}</div>
            <div className="tiny faint">Serving spoon: the big spoon used to serve dal and torkari, not a soup spoon. About {food.portions.find(x => x.id === 'spoon')!.grams} g each.</div>
          </>
        )}
        {food.portions.some(x => x.id === 'quarter_plate') && ['plate', 'half_plate', 'half plate', 'quarter_plate'].includes(portionId) && (
          <div className="chips">{(['quarter_plate', food.portions.some(x => x.id === 'half_plate') ? 'half_plate' : 'half plate', 'plate'] as const).map(id => {
            const pp = food.portions.find(x => x.id === id);
            return pp && <button key={id} className={cx('chip', portionId === id && qty === 1 && 'on')} onClick={() => { setPortionId(id); setQty(1); }}>{pp.label}</button>;
          })}</div>
        )}
      </div>

      {pairs.length > 0 && (
        <div className="ate-with">
          <div className="tiny faint bold mb-6">ATE WITH THIS? TAP TO ADD</div>
          <div className="chip-row">
            {pairs.map(f => {
              const on = extras.some(x => x.food.id === f.id);
              return (
                <button key={f.id} className={cx('chip', on && 'on')} onClick={() => toggleExtra(f)}>
                  {on ? <CheckCircle2 size={13} /> : <Plus size={13} />}{f.name.split(' (')[0]}
                </button>
              );
            })}
          </div>
          {extras.map((x, i) => (
            <div key={x.food.id} className="extra-row">
              <div className="grow ellipsis small bold">{x.food.name}</div>
              <select className="input sm" value={x.portionId} aria-label={`${x.food.name} portion`}
                onChange={ev => { const id = ev.target.value; setExtra(x.food.id, { portionId: id, qty: id === 'g' ? 100 : id === 'spoon' ? 2 : 1 }); }}>
                {x.food.portions.map(pp => <option key={pp.id} value={pp.id}>{pp.label}</option>)}
              </select>
              <Stepper value={x.qty} onChange={v => setExtra(x.food.id, { qty: v })} step={x.portionId === 'g' ? 10 : 0.5} min={x.portionId === 'g' ? 10 : 0.5} max={x.portionId === 'g' ? 2000 : 20} format={v => (x.portionId === 'g' ? String(v) : fmtQty(v))} />
              <span className="num small bold">{Math.round(extraN[i].kcal)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="nutri">
        <div className="nutri-kcal">
          <div><span className="big num">{Math.round(n.kcal)}</span> <span className="muted">kcal</span></div>
          <span className="tag">{pct(n.kcal, g.kcal)}% of daily</span>
        </div>
        <div className="nutri-macros">
          <MacroCell label="Protein" v={n.protein} goal={g.protein} color="var(--c-protein)" />
          <MacroCell label="Carbs" v={n.carbs} goal={g.carbs} color="var(--c-carbs)" />
          <MacroCell label="Fat" v={n.fat} goal={g.fat} color="var(--c-fat)" />
        </div>
        <div className="nutri-rows">
          <NutRow label="Fiber" v={`${g1(n.fiber)} g`} p={pct(n.fiber, g.fiber)} />
          <NutRow label="Sugar" v={`${g1(n.sugar)} g`} p={pct(n.sugar, g.sugarMax)} limit />
          <NutRow label="Sodium" v={`${Math.round(n.sodium)} mg`} p={pct(n.sodium, g.sodiumMax)} limit />
        </div>
        <div className="tiny faint">Source: {SOURCE_LABEL[food.source]}{food.source === 'Recipe' ? '. Actual values vary with oil and portion.' : ''}</div>
      </div>

      {flags.length > 0 && (
        <div className="stack-sm">
          {flags.map((f, i) => { const I = FlagIcon[f.level]; return <div key={i} className={cx('flag', f.level)}><I size={15} /><span>{f.text}</span></div>; })}
        </div>
      )}

      <div className={cx('impact', afterRemaining < 0 && 'over')}>
        {afterRemaining >= 0 ? (
          <><Flame size={16} /><div><b className="num">{Math.round(afterRemaining)} kcal</b> left today after this.<div className="tiny faint">Budget {Math.round(before.budget)} kcal{before.bonus > 0 ? ` (incl. +${Math.round(before.bonus)} from extra activity)` : ''}</div></div></>
        ) : (
          <><Footprints size={16} /><div>This puts you <b className="num">{Math.round(-afterRemaining)} kcal</b> over today.{addWalk > 0 && <> Your burn plan will add <b>{addWalk} min</b> of brisk walking.</>}</div></>
        )}
      </div>

      <div className="row">
        {entry && <Button variant="danger" onClick={remove}><Trash2 size={16} /> Remove</Button>}
        <Button variant="primary" size="lg" block onClick={save}>{entry ? 'Save changes' : <><Plus size={17} /> Add{extras.length ? ` ${extras.length + 1} foods` : ''} · {Math.round(n.kcal + extraKcal)} kcal</>}</Button>
      </div>
    </>
  );
}

/** Preview of a typed meal ("2 ruti, dim bhaji, cha"): check, remove a line, then add everything at once. */
function QuickLog({ date, meal, items, onDone }: { date: string; meal: MealId; items: QuickItem[]; onDone: () => void }) {
  const store = usePlan();
  const toast = useToast();
  const [removed, setRemoved] = useState<Set<number>>(new Set());
  const keep = items.map((it, i) => ({ it, i })).filter(({ it, i }) => it.food && !removed.has(i));
  const total = keep.reduce((a, { it }) => a + (it.n?.kcal ?? 0), 0);
  const protein = keep.reduce((a, { it }) => a + (it.n?.protein ?? 0), 0);
  const addAll = () => {
    const before = store.getDay(date);
    const added = keep.map(({ it }) => store.addFood(date, meal, it.food!, it.portionId, it.qty));
    const tip = date === todayKey() ? afterMealTip({ profile: store.profile, goals: store.goals, settings: store.data.settings, day: { ...before, food: [...before.food, ...added] }, meal, plannedMin: store.plannedMin(date) }) : null;
    toast({
      title: `Added ${added.length} item${added.length > 1 ? 's' : ''} to ${mealLabel(meal)} · ${Math.round(total)} kcal`,
      body: tip ? `${tip.title}. ${tip.body}` : `${Math.round(total)} kcal · ${Math.round(protein)} g protein`,
      tone: tip?.tone === 'warn' ? 'warn' : undefined,
      action: { label: 'Undo', run: () => added.forEach(e => store.removeFood(date, e.id)) },
    });
    onDone();
  };
  return (
    <div className="quick-log">
      <div className="quick-head"><Sparkles size={15} /> Your meal, item by item</div>
      {items.map((it, i) => removed.has(i) ? null : (
        <div key={i} className={cx('quick-row', !it.food && 'miss')}>
          <div className="grow">
            {it.food ? (
              <><div className="bold small">{it.food.name}</div><div className="tiny faint num">{fmtQty(it.qty)} {it.portionId === 'g' ? 'g' : it.food.portions.find(p => p.id === it.portionId)?.label} · “{it.text}”</div></>
            ) : (
              <><div className="bold small">Not found: “{it.text}”</div><div className="tiny faint">Search it on its own, or create it as your own food.</div></>
            )}
          </div>
          {it.n && <span className="num small bold">{Math.round(it.n.kcal)}<small className="faint"> kcal</small></span>}
          <button className="icon-btn sm" aria-label="Remove" onClick={() => setRemoved(new Set(removed).add(i))}><X size={15} /></button>
        </div>
      ))}
      <Button variant="primary" block disabled={!keep.length} onClick={addAll}>
        <Plus size={16} /> Add {keep.length} to {mealLabel(meal)} · {Math.round(total)} kcal
      </Button>
    </div>
  );
}

function MacroCell({ label, v, goal, color }: { label: string; v: number; goal: number; color: string }) {
  return (
    <div className="macro-cell">
      <div className="small muted">{label}</div>
      <div className="bold num">{g1(v)} g</div>
      <Bar value={v / goal} color={color} height={4} />
      <div className="tiny faint num">{Math.round((v / goal) * 100)}% of goal</div>
    </div>
  );
}
function NutRow({ label, v, p, limit }: { label: string; v: string; p: number; limit?: boolean }) {
  return (
    <div className="nut-row">
      <span className="muted">{label}</span>
      <span className="num">{v} <span className={cx('tiny', limit && p >= 40 ? 'warn-text' : 'faint')}>{p}%{limit ? ' of limit' : ''}</span></span>
    </div>
  );
}

function CustomFoodForm({ onSaved }: { onSaved: (f: Food) => void }) {
  const store = usePlan();
  const [f, setF] = useState({ name: '', portion: 'serving', grams: '100', kcal: '', protein: '', carbs: '', fat: '', fiber: '', sugar: '', sodium: '' });
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const grams = num(f.grams);
    if (!f.name.trim()) return setErr('Give the food a name.');
    if (!(grams >= 1) || grams > 5000) return setErr('Portion weight should be between 1 and 5000 g.');
    if (!(num(f.kcal) > 0)) return setErr('Enter the calories for one portion.');
    const vals = [f.kcal, f.protein, f.carbs, f.fat, f.fiber, f.sugar, f.sodium].map(num);
    if (vals.some(v => v < 0)) return setErr('Values can\'t be negative.');
    if (num(f.kcal) / grams > 9.5) return setErr('That\'s more calories than pure oil (9 kcal per gram). Check the numbers.');
    if ((num(f.protein) + num(f.carbs) + num(f.fat) + num(f.fiber)) > grams * 1.05) return setErr('Protein, carbs, fat and fiber add up to more than the portion weight.');
    if (num(f.sodium) > grams * 400) return setErr('Sodium looks too high. It\'s in milligrams (mg).');
    const per = (v: string) => (num(v) * 100) / grams;
    const per100: Nutrients = { kcal: per(f.kcal), protein: per(f.protein), carbs: per(f.carbs), fat: per(f.fat), fiber: per(f.fiber), sugar: per(f.sugar), sodium: per(f.sodium) };
    const food: Food = {
      id: 'c_' + uid(), name: f.name.trim().slice(0, 50), bn: '', aliases: [], cat: 'My foods', per100,
      portions: [{ id: f.portion.trim() || 'serving', label: f.portion.trim() || 'serving', grams }, { id: 'g', label: 'grams', grams: 1 }],
      tags: [], source: 'Recipe', custom: true,
    };
    store.saveCustomFood(food);
    onSaved(food);
  };

  return (
    <form className="stack" onSubmit={submit}>
      <p className="small muted">Copy the numbers from a food label, or estimate them. You can reuse this food any time.</p>
      <Field label="Food name"><TextInput value={f.name} onChange={set('name')} placeholder="e.g. Mess chicken khichuri" autoFocus maxLength={50} /></Field>
      <div className="grid-2">
        <Field label="Portion name"><TextInput value={f.portion} onChange={set('portion')} placeholder="plate" maxLength={24} /></Field>
        <Field label="Portion weight"><TextInput type="number" inputMode="decimal" value={f.grams} onChange={set('grams')} suffix="g" /></Field>
      </div>
      <div className="tiny faint bold">PER PORTION</div>
      <div className="grid-2">
        <Field label="Calories"><TextInput type="number" inputMode="decimal" value={f.kcal} onChange={set('kcal')} suffix="kcal" /></Field>
        <Field label="Protein"><TextInput type="number" inputMode="decimal" value={f.protein} onChange={set('protein')} suffix="g" /></Field>
        <Field label="Carbs"><TextInput type="number" inputMode="decimal" value={f.carbs} onChange={set('carbs')} suffix="g" /></Field>
        <Field label="Fat"><TextInput type="number" inputMode="decimal" value={f.fat} onChange={set('fat')} suffix="g" /></Field>
        <Field label="Fiber"><TextInput type="number" inputMode="decimal" value={f.fiber} onChange={set('fiber')} suffix="g" /></Field>
        <Field label="Sugar"><TextInput type="number" inputMode="decimal" value={f.sugar} onChange={set('sugar')} suffix="g" /></Field>
        <Field label="Sodium"><TextInput type="number" inputMode="decimal" value={f.sodium} onChange={set('sodium')} suffix="mg" /></Field>
      </div>
      {err && <div className="field-err">{err}</div>}
      <Button variant="primary" size="lg" block type="submit">Save food</Button>
    </form>
  );
}
