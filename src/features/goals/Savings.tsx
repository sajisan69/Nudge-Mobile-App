import { useState } from 'react';
import { PiggyBank, Plus, ShoppingBag, HandHeart, Gift, ShieldCheck, Plane, GraduationCap, CircleDot, Check, Trash2, Minus, Flame } from 'lucide-react';
import { usePlan } from '../../state/store';
import { useToast } from '../../state/toast';
import { Bar, Button, Field, Sheet, Switch, TextInput } from '../../components/ui';
import { SAVING_KIND, SAVING_PLACE, FREQ_LABEL, deadlineFor, savingStatus } from '../../domain/savings';
import type { SavingFreq, SavingGoal, SavingKind, SavingPlace } from '../../types';
import { cx, daysBetween, money, num, parseKey, todayKey, uid } from '../../lib/util';

const KIND_ICON: Record<SavingKind, typeof Gift> = {
  buy: ShoppingBag, donate: HandHeart, gift: Gift, emergency: ShieldCheck, trip: Plane, study: GraduationCap, other: CircleDot,
};
const PERIODS: [string, number][] = [['1 month', 1], ['3 months', 3], ['6 months', 6], ['1 year', 12]];
const fmtDate = (k: string) => parseKey(k).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export function SavingsCard() {
  const store = usePlan();
  const toast = useToast();
  const goals = store.data.settings.savings;
  const [edit, setEdit] = useState<SavingGoal | 'new' | null>(null);
  const [adding, setAdding] = useState<SavingGoal | null>(null);
  const active = goals.filter(g => !g.done);
  const done = goals.filter(g => g.done);

  const save = (g: SavingGoal) => store.updateSettings(s => ({ ...s, savings: s.savings.some(x => x.id === g.id) ? s.savings.map(x => (x.id === g.id ? g : x)) : [...s.savings, g] }));
  const quickSave = (g: SavingGoal, amount: number) => {
    const dep = { id: uid(), date: todayKey(), amount };
    const next = { ...g, deposits: [...g.deposits, dep] };
    save(next);
    const st = savingStatus(next);
    toast({
      title: st.reached ? `${g.title}: target reached!` : `${money(amount)} saved for ${g.title}`,
      body: st.reached ? `You saved ${money(st.saved)}. Mark it done when you've used it.` : `${money(st.saved)} of ${money(g.target)} saved · ${money(st.left)} to go.`,
      tone: 'ok',
      action: { label: 'Undo', run: () => store.updateSettings(s => ({ ...s, savings: s.savings.map(x => (x.id === g.id ? { ...x, deposits: x.deposits.filter(d => d.id !== dep.id) } : x)) })) },
    });
  };

  return (
    <section className="card">
      <div className="card-head">
        <h3><PiggyBank size={16} style={{ color: 'var(--c-money)' }} /> Savings goals</h3>
        <Button size="sm" onClick={() => setEdit('new')}><Plus size={15} /> New</Button>
      </div>
      {!goals.length && (
        <div className="stack-sm">
          <p className="small muted">Save for something: a new phone, a gift for Ammu, sadaqah, a trip. Pick a time period and Nüdge tells you how much to save each day and reminds you.</p>
          <div className="chip-row">
            {(['buy', 'donate', 'gift', 'emergency'] as SavingKind[]).map(k => { const I = KIND_ICON[k]; return <button key={k} className="chip" onClick={() => setEdit(blank(k))}><I size={13} /> {SAVING_KIND[k].label}</button>; })}
          </div>
        </div>
      )}
      <div className="stack-sm">
        {active.map(g => {
          const st = savingStatus(g);
          const I = KIND_ICON[g.kind];
          const now = g.freq === 'daily' ? 'today' : `this ${FREQ_LABEL[g.freq].per}`;
          return (
            <div key={g.id} className="saving">
              <button className="saving-top" onClick={() => setEdit(g)}>
                <span className="saving-ic"><I size={18} /></span>
                <div className="grow">
                  <div className="bold ellipsis">{g.title}</div>
                  <div className="tiny faint">{SAVING_KIND[g.kind].label} · {SAVING_PLACE[g.place]}{g.placeNote ? ` (${g.placeNote})` : ''}</div>
                </div>
                <div className="num right"><b>{money(st.saved)}</b><div className="tiny faint">of {money(g.target)}</div></div>
              </button>
              <Bar value={st.pct} color="var(--c-money)" height={8} />
              <div className="row between tiny">
                <span className={cx(st.overdue ? 'warn-text' : 'faint')}>
                  {st.reached ? 'Target reached' : st.overdue ? `Deadline passed (${fmtDate(g.deadline)})` : `${st.daysLeft} day${st.daysLeft > 1 ? 's' : ''} left · by ${fmtDate(g.deadline)}`}
                </span>
                {st.streak > 1 && <span className="faint"><Flame size={12} /> {st.streak} {FREQ_LABEL[g.freq].per}s in a row</span>}
              </div>
              {st.reached ? (
                <Button size="sm" variant="primary" onClick={() => { save({ ...g, done: true }); toast({ title: `${g.title} done`, tone: 'ok' }); }}><Check size={15} /> Mark as done</Button>
              ) : (
                <div className="row between saving-plan">
                  <div className="small">
                    {FREQ_LABEL[g.freq].every} saving <b className="num">{money(st.per)}</b>
                    <div className="tiny faint">{st.doneNow ? `Done for ${now}` : st.thisPeriod > 0 ? `${money(st.thisPeriod)} so far ${now}` : `Not yet ${now}`}</div>
                  </div>
                  <div className="row">
                    <Button size="sm" variant="ghost" onClick={() => setAdding(g)}>Other amount</Button>
                    {!st.doneNow && <Button size="sm" variant="primary" onClick={() => quickSave(g, Math.max(5, st.per - Math.max(0, st.thisPeriod)))}><Plus size={15} /> {money(Math.max(5, st.per - Math.max(0, st.thisPeriod)))}</Button>}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {done.length > 0 && <p className="tiny faint mt-12">Completed: {done.map(g => g.title).join(', ')}</p>}

      {edit && <SavingSheet goal={edit === 'new' ? blank('buy') : edit} isNew={edit === 'new' || !goals.some(g => g.id === (edit as SavingGoal).id)} onClose={() => setEdit(null)}
        onSave={g => { save(g); setEdit(null); toast({ title: `Saved: ${g.title}`, body: `${FREQ_LABEL[g.freq].every} saving ${money(savingStatus(g).per)} until ${fmtDate(g.deadline)}.`, tone: 'ok' }); }}
        onDelete={id => { const old = goals.find(x => x.id === id); store.updateSettings(s => ({ ...s, savings: s.savings.filter(x => x.id !== id) })); setEdit(null); if (old) toast({ title: `Deleted ${old.title}`, action: { label: 'Undo', run: () => save(old) } }); }} />}
      {adding && <AddSavingSheet goal={adding} onClose={() => setAdding(null)} onAdd={a => { quickSave(adding, a); setAdding(null); }} />}
    </section>
  );
}

function blank(kind: SavingKind): SavingGoal {
  const t = todayKey();
  return { id: uid(), kind, title: '', target: 0, start: t, deadline: deadlineFor(t, 3), place: 'cash', freq: 'daily', remind: true, remindTime: '21:00', deposits: [] };
}

function SavingSheet({ goal, isNew, onClose, onSave, onDelete }: { goal: SavingGoal; isNew: boolean; onClose: () => void; onSave: (g: SavingGoal) => void; onDelete: (id: string) => void }) {
  const toast = useToast();
  const [g, setG] = useState(goal);
  const [target, setTarget] = useState(goal.target ? String(goal.target) : '');
  const set = (p: Partial<SavingGoal>) => setG(x => ({ ...x, ...p }));
  const months = PERIODS.find(([, m]) => deadlineFor(g.start, m) === g.deadline)?.[1];
  const preview = Number(target) > 0 && g.deadline >= todayKey() ? savingStatus({ ...g, target: Number(target) }) : null;

  const submit = () => {
    const amount = Math.round(num(target));
    if (!(amount >= 10 && amount <= 1e9)) return toast({ tone: 'warn', title: 'Enter the amount', body: 'How much do you need? At least ৳10.' });
    if (g.deadline < todayKey()) return toast({ tone: 'warn', title: 'Pick a date in the future' });
    onSave({ ...g, title: g.title.trim() || SAVING_KIND[g.kind].label, target: amount });
  };

  return (
    <Sheet title={isNew ? 'New savings goal' : 'Edit savings goal'} onClose={onClose}
      footer={<>{!isNew && <Button variant="danger" onClick={() => onDelete(g.id)}><Trash2 size={16} /></Button>}<div className="grow" /><Button variant="primary" onClick={submit}>{isNew ? 'Start saving' : 'Save'}</Button></>}>
      <div>
        <div className="tiny faint bold mb-6">WHAT FOR</div>
        <div className="kind-grid">
          {(Object.keys(SAVING_KIND) as SavingKind[]).map(k => {
            const I = KIND_ICON[k];
            return <button key={k} className={cx('kind', g.kind === k && 'on')} onClick={() => set({ kind: k })}><I size={18} /><b>{SAVING_KIND[k].label}</b><small>{SAVING_KIND[k].hint}</small></button>;
          })}
        </div>
      </div>
      <Field label="Name"><TextInput value={g.title} onChange={e => set({ title: e.target.value })} placeholder={g.kind === 'buy' ? 'e.g. New phone' : g.kind === 'gift' ? 'e.g. Eid gift for Ammu' : g.kind === 'donate' ? 'e.g. Sadaqah for the mosque' : SAVING_KIND[g.kind].label} maxLength={50} /></Field>
      <Field label="Amount needed"><TextInput type="number" inputMode="numeric" value={target} onChange={e => setTarget(e.target.value)} suffix="৳" placeholder="e.g. 15000" /></Field>

      <div>
        <div className="tiny faint bold mb-6">TIME PERIOD</div>
        <div className="chip-row">
          {PERIODS.map(([l, m]) => <button key={m} className={cx('chip', months === m && 'on')} onClick={() => set({ deadline: deadlineFor(g.start, m) })}>{l}</button>)}
        </div>
        <div className="mt-8"><Field label="Or pick the date"><TextInput type="date" value={g.deadline} min={todayKey()} onChange={e => e.target.value && set({ deadline: e.target.value })} /></Field></div>
      </div>

      <div>
        <div className="tiny faint bold mb-6">WHERE YOU KEEP THE MONEY</div>
        <div className="chip-row">
          {(Object.keys(SAVING_PLACE) as SavingPlace[]).map(p => <button key={p} className={cx('chip', g.place === p && 'on')} onClick={() => set({ place: p })}>{SAVING_PLACE[p]}</button>)}
        </div>
        {(g.place === 'other' || g.place === 'bank' || g.place === 'dps') && <div className="mt-8"><TextInput value={g.placeNote ?? ''} onChange={e => set({ placeNote: e.target.value })} placeholder={g.place === 'other' ? 'Where? e.g. matir bank, Ammu' : 'Bank name (optional)'} maxLength={40} /></div>}
      </div>

      <div>
        <div className="tiny faint bold mb-6">SAVING PLAN</div>
        <div className="chip-row">
          {(['daily', 'weekly', 'monthly'] as SavingFreq[]).map(f => <button key={f} className={cx('chip', g.freq === f && 'on')} onClick={() => set({ freq: f })}>{FREQ_LABEL[f].every}</button>)}
        </div>
        {preview && (
          <div className="saving-preview mt-8">
            <b className="num">{money(preview.per)}</b> every {FREQ_LABEL[g.freq].per} for {preview.periodsLeft} {FREQ_LABEL[g.freq].per}{preview.periodsLeft > 1 ? 's' : ''}
            <div className="tiny faint">{daysBetween(todayKey(), g.deadline) + 1} days, until {fmtDate(g.deadline)}{g.freq !== 'daily' ? ` · about ${money(Math.ceil(preview.left / Math.max(1, preview.daysLeft)))} a day` : ''}</div>
          </div>
        )}
      </div>
      <div className="row between">
        <div><b className="small">Remind me to save</b><div className="tiny faint">{g.freq === 'daily' ? 'Every day' : g.freq === 'weekly' ? 'On the last day of each week' : 'In the last 3 days of each month'}, if not done yet</div></div>
        <Switch checked={g.remind} onChange={remind => set({ remind })} label="Remind me" />
      </div>
      {g.remind && <Field label="Reminder time"><TextInput type="time" value={g.remindTime} onChange={e => e.target.value && set({ remindTime: e.target.value })} /></Field>}
    </Sheet>
  );
}

function AddSavingSheet({ goal, onClose, onAdd }: { goal: SavingGoal; onClose: () => void; onAdd: (amount: number) => void }) {
  const st = savingStatus(goal);
  const [v, setV] = useState(String(st.per || 50));
  const [out, setOut] = useState(false);
  const amount = Math.round(num(v));
  const ok = amount > 0 && amount <= 1e9 && (!out || amount <= st.saved);
  return (
    <Sheet title={goal.title} onClose={onClose} footer={<Button variant="primary" block disabled={!ok} onClick={() => onAdd(out ? -amount : amount)}>{out ? <><Minus size={16} /> Take out {money(amount)}</> : <><Plus size={16} /> Save {money(amount)}</>}</Button>}>
      <div className="chip-row">
        <button className={cx('chip', !out && 'on')} onClick={() => setOut(false)}>Put in</button>
        <button className={cx('chip', out && 'on')} onClick={() => setOut(true)} disabled={st.saved <= 0}>Took some out</button>
      </div>
      <Field label="Amount"><TextInput type="number" inputMode="numeric" value={v} onChange={e => setV(e.target.value)} suffix="৳" autoFocus /></Field>
      <div className="chip-row">{[st.per, 20, 50, 100, 500].filter((x, i, a) => x > 0 && a.indexOf(x) === i).map(x => <button key={x} className="chip" onClick={() => setV(String(x))}>{money(x)}</button>)}</div>
      <p className="tiny faint">Saved so far {money(st.saved)} of {money(goal.target)} in {SAVING_PLACE[goal.place]}.</p>
    </Sheet>
  );
}
