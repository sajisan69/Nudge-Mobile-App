import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, Droplets, Footprints, Moon, Scale, Trash2, Ban, Undo2, Pill } from 'lucide-react';
import { usePlan } from '../../state/store';
import { useSheets } from '../Shell';
import { Button, Metric, Stepper, TextInput, Bar } from '../../components/ui';
import { MED_KIND } from '../../components/MedSheet';
import { MEALS, EXTRA_MEALS, mealEntries, mealTotals, MAIN_MEALS } from '../../domain/nutrition';
import { energy } from '../../domain/plan';
import { ACTIVITY } from '../../data/activities';
import { cx, fmtDate, fmtQty, int, lastNDays, litres, num, parseKey, shiftKey, todayKey } from '../../lib/util';
import { hasAnyLog } from '../../domain/stats';
import { FeelCard } from '../../components/FeelCard';
import { SalahCard } from '../../components/SalahCard';

const MOODS = ['Awful', 'Low', 'Okay', 'Good', 'Great'];

export function Diary() {
  const store = usePlan();
  const sheets = useSheets();
  const [params, setParams] = useSearchParams();
  const t = todayKey();
  const date = params.get('date') && params.get('date')! <= t ? params.get('date')! : t;
  const setDate = (k: string) => setParams(k === t ? {} : { date: k }, { replace: true });
  const day = store.getDay(date);
  const g = store.goals;
  const e = energy(store.profile, g, day, store.plannedMin(date));
  const glass = store.data.settings.glassMl;
  const week = lastNDays(7, date < shiftKey(t, -3) ? shiftKey(date, 3) : t);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <div className="eyebrow">Diary</div>
          <h1>{date === t ? 'Today' : date === shiftKey(t, -1) ? 'Yesterday' : fmtDate(date, { weekday: 'long' })}</h1>
        </div>
        <div className="row">
          <button className="icon-btn filled" aria-label="Previous day" onClick={() => setDate(shiftKey(date, -1))}><ChevronLeft size={18} /></button>
          <label className="icon-btn filled date-pick" aria-label="Pick a date">
            <span className="tiny bold">{parseKey(date).getDate()}</span>
            <input type="date" value={date} max={t} onChange={ev => ev.target.value && setDate(ev.target.value)} />
          </label>
          <button className="icon-btn filled" aria-label="Next day" disabled={date >= t} onClick={() => setDate(shiftKey(date, 1))}><ChevronRight size={18} /></button>
        </div>
      </header>

      <div className="week-strip">
        {week.map(k => (
          <button key={k} className={cx('week-day', k === date && 'on', k > t && 'future')} onClick={() => setDate(k)}>
            {fmtDate(k, { weekday: 'narrow' })}<b>{parseKey(k).getDate()}</b>
            {hasAnyLog(store.getDay(k)) && <span className="mini" />}
          </button>
        ))}
      </div>

      <div className="cols">
        <div>
          <section className="card">
            <div className="row between">
              <div className="stat"><span className="k">Eaten</span><span className="v">{int(e.eaten.kcal)}<small>/ {int(e.budget)} kcal</small></span></div>
              <span className={cx('tag', e.remaining < 0 ? 'bad' : 'ok')}>{e.remaining < 0 ? `${int(-e.remaining)} over` : `${int(e.remaining)} left`}</span>
            </div>
            <div className="mt-12"><Bar value={e.eaten.kcal / e.budget} color="var(--c-kcal)" over={e.remaining < 0} height={8} /></div>
            <div className="macro-row num mt-12">
              <span><i className="dot" style={{ background: 'var(--c-protein)' }} /> P {Math.round(e.eaten.protein)}/{g.protein} g</span>
              <span><i className="dot" style={{ background: 'var(--c-carbs)' }} /> C {Math.round(e.eaten.carbs)}/{g.carbs} g</span>
              <span><i className="dot" style={{ background: 'var(--c-fat)' }} /> F {Math.round(e.eaten.fat)}/{g.fat} g</span>
            </div>
          </section>

          {MEALS.filter(m => !EXTRA_MEALS.includes(m.id) || mealEntries(day, m.id).length > 0).map(m => {
            const entries = mealEntries(day, m.id);
            const tot = mealTotals(day, m.id);
            const skipped = day.skipped.includes(m.id);
            return (
              <section key={m.id} className="card meal-card">
                <div className="card-head">
                  <h3>{m.label}</h3>
                  <span className="sub num">{entries.length ? `${int(tot.kcal)} kcal · P ${Math.round(tot.protein)} · C ${Math.round(tot.carbs)} · F ${Math.round(tot.fat)}` : skipped ? 'Skipped' : ''}</span>
                </div>
                {entries.length > 0 && (
                  <div className="list entry-list">
                    {entries.map(en => {
                      const f = store.foods[en.foodId];
                      const portion = f?.portions.find(p => p.id === en.portionId);
                      return (
                        <button key={en.id} className="entry" onClick={() => sheets.openFood(date, m.id, en)}>
                          <div className="grow">
                            <div className="bold ellipsis">{f?.name ?? 'Deleted food'}</div>
                            <div className="tiny faint">{en.portionId === 'g' ? `${en.qty} g` : `${fmtQty(en.qty)} ${portion?.label ?? ''}`} · P {Math.round(en.n.protein)} · C {Math.round(en.n.carbs)} · F {Math.round(en.n.fat)}</div>
                          </div>
                          <span className="num bold">{Math.round(en.n.kcal)}<small className="faint"> kcal</small></span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {skipped && !entries.length && <p className="small muted">{store.profile.conditions.some(c => c.id === 'gastric') ? 'Marked as skipped. Try not to skip meals with gastric problems.' : 'Marked as skipped.'}</p>}
                <div className="row mt-12">
                  <Button size="sm" onClick={() => sheets.openFood(date, m.id)}><Plus size={15} /> Add food</Button>
                  {MAIN_MEALS.includes(m.id) && !entries.length && (
                    <Button size="sm" variant="ghost" onClick={() => store.updateDay(date, d => ({ ...d, skipped: skipped ? d.skipped.filter(x => x !== m.id) : [...d.skipped, m.id] }))}>
                      {skipped ? <><Undo2 size={15} /> Undo skip</> : <><Ban size={15} /> I skipped it</>}
                    </Button>
                  )}
                </div>
              </section>
            );
          })}
          {EXTRA_MEALS.some(id => !mealEntries(day, id).length) && (
            <section className="card extra-meals">
              <p className="small muted">Ate something outside your meals?</p>
              <div className="row wrap mt-12">
                {!mealEntries(day, 'late').length && <Button size="sm" onClick={() => sheets.openFood(date, 'late')}><Moon size={15} /> Midnight craving</Button>}
                {!mealEntries(day, 'other').length && <Button size="sm" variant="ghost" onClick={() => sheets.openFood(date, 'other')}><Plus size={15} /> Other</Button>}
              </div>
            </section>
          )}
        </div>

        <div>
          <FeelCard key={date} date={date} />
          <section className="card">
            <div className="card-head"><h3><Pill size={16} style={{ color: 'var(--c-protein)' }} /> Medicine</h3><span className="sub">{(day.meds ?? []).length ? `${day.meds!.length} taken` : ''}</span></div>
            {(day.meds ?? []).length > 0 && (
              <div className="list entry-list">
                {day.meds!.map(m => (
                  <div key={m.id} className="entry">
                    <div className="grow"><div className="bold ellipsis">{m.name}</div><div className="tiny faint">{new Date(m.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · {MED_KIND[m.kind]}{m.dose ? ` · ${m.dose}` : ''}{m.reason ? ` · ${m.reason}` : ''}</div></div>
                  </div>
                ))}
              </div>
            )}
            <div className="row mt-12"><Button size="sm" onClick={() => sheets.openMeds(date)}><Plus size={15} /> {(day.meds ?? []).length ? 'Add or edit' : 'Log medicine'}</Button></div>
          </section>
          {store.data.settings.salah.on && store.data.settings.salah.track && <SalahCard key={`s${date}`} date={date} />}
          <section className="card">
            <div className="card-head"><h3><Droplets size={16} style={{ color: 'var(--c-water)' }} /> Water</h3><span className="sub num">{litres(day.waterMl)} / {litres(g.waterMl)} L</span></div>
            <div className="glasses">
              {Array.from({ length: Math.max(Math.ceil(g.waterMl / glass), Math.ceil(day.waterMl / glass)) }, (_, i) => {
                const fill = Math.min(1, Math.max(0, day.waterMl / glass - i));
                return <button key={i} className="glass" style={{ ['--fill' as string]: fill }} aria-label={`Set to ${(i + 1) * glass} ml`}
                  onClick={() => store.updateDay(date, d => ({ ...d, waterMl: d.waterMl === (i + 1) * glass ? i * glass : (i + 1) * glass }))} />;
              })}
            </div>
            <div className="row between">
              <Stepper value={day.waterMl} onChange={v => store.updateDay(date, d => ({ ...d, waterMl: v }))} step={glass} max={8000} format={v => String(Math.round((v / glass) * 10) / 10)} unit=" glasses" />
              <Button size="sm" onClick={() => sheets.openWater(date)}><Plus size={15} /> Sips, glass, bottle</Button>
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3><Footprints size={16} style={{ color: 'var(--c-move)' }} /> Activity</h3><span className="sub num">{e.activeMin} / {g.activeMin} min</span></div>
            {day.activities.length > 0 && (
              <div className="list entry-list">
                {day.activities.map(a => (
                  <div key={a.id} className="entry">
                    <div className="grow"><div className="bold">{ACTIVITY[a.type]?.name ?? a.type}</div><div className="tiny faint">{a.minutes} min · {a.kcal} kcal</div></div>
                    <button className="icon-btn" aria-label="Remove" onClick={() => store.removeActivity(date, a.id)}><Trash2 size={16} /></button>
                  </div>
                ))}
              </div>
            )}
            <div className="field mt-12">
              <span className="label">Steps <span className="hint">{day.stepsSource === 'health' ? 'from Health Connect' : 'from your phone or watch'} · goal {g.steps.toLocaleString()}</span></span>
              <TextInput type="number" inputMode="numeric" placeholder="0" defaultValue={day.steps || ''} key={date + 'steps' + day.steps}
                onBlur={ev => { const v = Math.min(150_000, Math.max(0, Math.round(num(ev.target.value)))); if (v !== day.steps) store.updateDay(date, d => ({ ...d, steps: v, stepsSource: undefined })); }} suffix="steps" />
            </div>
            <Button size="sm" className="mt-12" onClick={() => sheets.openActivity(date)}><Plus size={15} /> Log activity</Button>
          </section>

          <section className="card">
            <div className="card-head"><h3><Moon size={16} style={{ color: 'var(--c-sleep)' }} /> Sleep & mood</h3><span className="sub">goal {g.sleepH} h</span></div>
            <div className="row between">
              <span className="small muted">Hours slept</span>
              <Stepper value={day.sleepH ?? 0} onChange={v => store.updateDay(date, d => ({ ...d, sleepH: v || null, sleepSource: 'manual' }))} step={0.5} max={16} format={v => (v ? String(v) : '–')} unit=" h" />
            </div>
            <div className="mood-row mt-12">
              {MOODS.map((m, i) => (
                <button key={m} className={cx('mood', day.mood === i && 'on')} onClick={() => store.updateDay(date, d => ({ ...d, mood: d.mood === i ? null : i }))}>
                  <span className="mood-dot" data-i={i} />{m}
                </button>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3><Scale size={16} style={{ color: 'var(--c-sleep)' }} /> Weight</h3>
              <Button size="sm" onClick={() => sheets.openWeight(date)}>{day.weightKg ? 'Edit' : 'Log'}</Button></div>
            <p className="small muted">{day.weightKg ? <>Logged <b className="num" style={{ color: 'var(--text)' }}>{day.weightKg} kg</b> on this day.</> : `Current: ${store.profile.weightKg} kg. Weigh yourself once a week.`}</p>
          </section>

          <section className="card">
            <div className="card-head"><h3>Nutrients</h3></div>
            <div className="stack">
              <Metric name="Fiber" color="var(--c-fiber)" value={e.eaten.fiber} goal={g.fiber} unit="g" />
              <Metric name="Sugar" color="var(--c-carbs)" value={e.eaten.sugar} goal={g.sugarMax} unit="g" limit />
              <Metric name="Sodium" color="var(--text-3)" value={e.eaten.sodium} goal={g.sodiumMax} unit="mg" limit />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
