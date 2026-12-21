import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Receipt, Landmark, Trash2, Check, Repeat, Pencil } from 'lucide-react';
import { usePlan } from '../../state/store';
import { useToast } from '../../state/toast';
import { Button, Field, Segmented, Sheet, TextInput, Empty, Switch, Bar } from '../../components/ui';
import { PAY_CATS, catLabel, markPaymentPaid, monthSummary, payInstalment } from '../../domain/finance';
import type { Loan, Payment } from '../../types';
import { cx, daysBetween, fmtDate, isDateKey, money, num, parseKey, relDays, todayKey, uid } from '../../lib/util';

export function Money() {
  const store = usePlan();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const adding = params.get('add');
  const [editPay, setEditPay] = useState<Payment | null>(null);
  const [editLoan, setEditLoan] = useState<Loan | null>(null);
  const [partLoan, setPartLoan] = useState<Loan | null>(null);
  const t = todayKey();
  const { payments, loans } = store.data;
  const sum = monthSummary(payments, loans);
  const active = payments.filter(p => !p.paidAt).sort((a, b) => a.due.localeCompare(b.due));
  const done = payments.filter(p => p.paidAt).slice(-5).reverse();
  const closeForm = () => { setParams({}, { replace: true }); setEditPay(null); setEditLoan(null); };

  return (
    <div className="page">
      <header className="page-head">
        <div><div className="eyebrow">Money</div><h1>{parseKey(t).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h1></div>
        <div className="row">
          <Button size="sm" onClick={() => setParams({ add: 'loan' })}><Landmark size={15} /> Loan</Button>
          <Button size="sm" variant="primary" onClick={() => setParams({ add: 'payment' })}><Plus size={15} /> Payment</Button>
        </div>
      </header>

      <section className="card money-summary">
        <div className="stat"><span className="k">Due this month</span><span className="v">{money(sum.dueAmount)}</span><span className="s">{sum.dueCount} payment{sum.dueCount === 1 ? '' : 's'} left{sum.overdue.length ? ` · ${sum.overdue.length} overdue` : ''}</span></div>
        <div className="stat"><span className="k">Paid this month</span><span className="v">{money(sum.paidAmount)}</span></div>
        <div className="stat"><span className="k">Loans remaining</span><span className="v">{money(sum.loanLeft)}</span></div>
        <div className="stat"><span className="k">Fixed every month</span><span className="v">{money(sum.monthlyFixed)}</span><span className="s">bills + instalments</span></div>
      </section>

      <div className="cols">
        <div>
          <section className="card">
            <div className="card-head"><h3><Receipt size={16} /> Upcoming payments</h3></div>
            {active.length ? (
              <div className="list">
                {active.map(p => {
                  const days = daysBetween(t, p.due);
                  return (
                    <div key={p.id} className="pay-row">
                      <div className={cx('due-badge', days < 0 ? 'bad' : days <= 3 && 'warn')}><b className="num">{Math.abs(days) > 99 ? '99+' : Math.abs(days)}</b><span>{days < 0 ? 'late' : days === 0 ? 'today' : days === 1 ? 'day' : 'days'}</span></div>
                      <div className="grow">
                        <div className="bold ellipsis">{p.name}</div>
                        <div className="tiny faint">{catLabel(p.cat)} · {fmtDate(p.due)}{p.repeat === 'monthly' && <> · <Repeat size={11} style={{ verticalAlign: -1 }} /> monthly</>}</div>
                      </div>
                      <div className="pay-right">
                        <b className="num">{money(p.amount)}</b>
                        <div className="row" style={{ gap: 4 }}>
                          <button className="icon-btn" aria-label="Edit" onClick={() => setEditPay(p)}><Pencil size={15} /></button>
                          <Button size="sm" onClick={() => {
                            const next = markPaymentPaid(p);
                            store.savePayment(next);
                            toast({ title: `${p.name} paid`, body: next.paidAt ? 'Moved to paid.' : `Next due ${fmtDate(next.due)}`, action: { label: 'Undo', run: () => store.savePayment(p) } });
                          }}><Check size={15} /> Paid</Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : <Empty icon={<Receipt size={28} />}>No upcoming payments. Add rent, electricity, internet, mess bill or subscriptions to get reminders before they're due.</Empty>}
          </section>

          {done.length > 0 && (
            <section className="card">
              <div className="card-head"><h3>Recently paid</h3></div>
              <div className="list">
                {done.map(p => (
                  <div key={p.id} className="pay-row muted">
                    <Check size={16} style={{ color: 'var(--ok)' }} />
                    <div className="grow"><div className="bold">{p.name}</div><div className="tiny faint">Paid {fmtDate(p.paidAt!)}</div></div>
                    <span className="num">{money(p.amount)}</span>
                    <button className="icon-btn" aria-label="Delete" onClick={() => store.deletePayment(p.id)}><Trash2 size={15} /></button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <div>
          <section className="card">
            <div className="card-head"><h3><Landmark size={16} /> Loans</h3></div>
            {loans.length ? (
              <div className="stack-lg">
                {loans.map(l => {
                  const left = Math.max(0, l.total - l.paid), pct = l.total ? l.paid / l.total : 0, finished = left <= 0;
                  const days = daysBetween(t, l.nextDue);
                  return (
                    <div key={l.id} className="loan">
                      <div className="row between">
                        <div><div className="bold">{l.name}</div><div className="tiny faint num">{money(l.paid)} of {money(l.total)} repaid</div></div>
                        {finished ? <span className="tag ok">Paid off</span> : <span className={cx('tag', days < 0 ? 'bad' : days <= 3 ? 'warn' : '')}>{relDays(days)}</span>}
                      </div>
                      <div className="mt-12"><Bar value={pct} color="var(--c-money)" height={10} /></div>
                      {l.mode === 'once' ? (
                        <div className="loan-stats num">
                          <div><b>{money(left)}</b><span>left</span></div>
                          <div><b>One time</b><span>repay in full</span></div>
                          <div><b>{finished ? '—' : fmtDate(l.nextDue, { day: 'numeric', month: 'short' })}</b><span>repay by</span></div>
                        </div>
                      ) : (
                        <div className="loan-stats num">
                          <div><b>{money(left)}</b><span>left</span></div>
                          <div><b>{money(l.instalment)}</b><span>per month</span></div>
                          <div><b>{finished ? 0 : Math.ceil(left / l.instalment)}</b><span>months left</span></div>
                          <div><b>{finished ? '—' : fmtDate(l.nextDue, { day: 'numeric', month: 'short' })}</b><span>next due</span></div>
                        </div>
                      )}
                      <div className="row">
                        <button className="icon-btn" aria-label="Edit" onClick={() => setEditLoan(l)}><Pencil size={15} /></button>
                        {!finished && <Button size="sm" block onClick={() => {
                          const next = payInstalment(l);
                          store.saveLoan(next);
                          toast({ title: `${l.mode === 'once' ? 'Repaid' : 'Instalment paid'}: ${money(next.paid - l.paid)}`, body: next.paid >= next.total ? `${l.name} is fully paid off!` : `${money(next.total - next.paid)} left`, action: { label: 'Undo', run: () => store.saveLoan(l) } });
                        }}>{l.mode === 'once' ? `Repaid in full · ${money(left)}` : `Pay instalment · ${money(Math.min(l.instalment, left))}`}</Button>}
                        {!finished && l.mode === 'once' && <Button size="sm" variant="ghost" onClick={() => setPartLoan(l)}>Paid part</Button>}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : <Empty icon={<Landmark size={28} />}>No loans tracked. Add a student, family, bank or mobile-wallet loan to see your progress.</Empty>}
          </section>
        </div>
      </div>

      {(adding === 'payment' || editPay) && <PaymentForm initial={editPay} onClose={closeForm} />}
      {(adding === 'loan' || editLoan) && <LoanForm initial={editLoan} onClose={closeForm} />}
      {partLoan && <PartPay loan={partLoan} onClose={() => setPartLoan(null)} />}
    </div>
  );
}

function PaymentForm({ initial, onClose }: { initial: Payment | null; onClose: () => void }) {
  const store = usePlan();
  const toast = useToast();
  const [cat, setCat] = useState(initial?.cat ?? 'rent');
  const [name, setName] = useState(initial?.name ?? '');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [due, setDue] = useState(initial?.due ?? todayKey());
  const [monthly, setMonthly] = useState(initial ? initial.repeat === 'monthly' : true);
  const [err, setErr] = useState('');
  const save = () => {
    if (!(num(amount) > 0)) return setErr('Enter an amount.');
    if (num(amount) > 100_000_000) return setErr('That amount is too large.');
    if (!isDateKey(due)) return setErr('Choose a due date.');
    const p: Payment = {
      id: initial?.id ?? uid(), name: name.trim() || catLabel(cat), cat, amount: num(amount), due, day: parseKey(due).getDate(),
      repeat: monthly ? 'monthly' : 'once', paidAt: initial?.paidAt ?? null, history: initial?.history ?? [],
    };
    store.savePayment(p);
    toast({ title: initial ? 'Payment updated' : 'Payment added', body: `${p.name} · ${money(p.amount)} · ${fmtDate(p.due)}` });
    onClose();
  };
  return (
    <Sheet title={initial ? 'Edit payment' : 'New payment'} onClose={onClose} footer={<>
      {initial && <Button variant="danger" onClick={() => { store.deletePayment(initial.id); onClose(); }}><Trash2 size={16} /></Button>}
      <Button variant="primary" size="lg" block onClick={save}>{initial ? 'Save' : 'Add payment'}</Button>
    </>}>
      <div className="chips">{PAY_CATS.map(c => <button key={c.id} className={cx('chip', cat === c.id && 'on')} onClick={() => setCat(c.id)}>{c.label}</button>)}</div>
      <Field label="Name" hint="optional"><TextInput value={name} onChange={e => setName(e.target.value)} placeholder={catLabel(cat)} maxLength={60} /></Field>
      <div className="grid-2">
        <Field label="Amount"><TextInput type="number" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} suffix="৳" /></Field>
        <Field label="Due date"><TextInput type="date" value={due} onChange={e => setDue(e.target.value)} /></Field>
      </div>
      <div className="row between card flat tight">
        <div><b className="small">Repeats every month</b><div className="tiny faint">Moves to next month when you mark it paid</div></div>
        <Switch checked={monthly} onChange={setMonthly} label="Repeats monthly" />
      </div>
      {err && <div className="field-err">{err}</div>}
    </Sheet>
  );
}

function LoanForm({ initial, onClose }: { initial: Loan | null; onClose: () => void }) {
  const store = usePlan();
  const toast = useToast();
  const [mode, setMode] = useState<'once' | 'monthly'>(initial?.mode ?? 'monthly');
  const [f, setF] = useState({ name: initial?.name ?? '', total: initial ? String(initial.total) : '', instalment: initial ? String(initial.instalment) : '', paid: initial ? String(initial.paid) : '0', nextDue: initial?.nextDue ?? todayKey() });
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const save = () => {
    const total = num(f.total), inst = mode === 'once' ? total : num(f.instalment);
    if (!(total > 0) || !(inst > 0)) return setErr(mode === 'once' ? 'Enter the loan amount.' : 'Enter the total amount and the monthly instalment.');
    if (total > 1_000_000_000 || inst > total) return setErr(inst > total ? 'The instalment can\'t be more than the total.' : 'That amount is too large.');
    if (num(f.paid) < 0) return setErr('"Already paid" can\'t be negative.');
    if (num(f.paid) > total) return setErr('"Already paid" can\'t be more than the total.');
    if (!isDateKey(f.nextDue)) return setErr('Choose the next due date.');
    const l: Loan = { id: initial?.id ?? uid(), name: f.name.trim() || 'Loan', total, instalment: inst, paid: Math.max(0, Math.min(total, num(f.paid))), nextDue: f.nextDue, day: parseKey(f.nextDue).getDate(), history: initial?.history ?? [], ...(mode === 'once' ? { mode } : {}) };
    store.saveLoan(l);
    toast({ title: initial ? 'Loan updated' : 'Loan added', body: mode === 'once' ? `Repay ${money(l.total - l.paid)} by ${fmtDate(l.nextDue, { day: 'numeric', month: 'short' })}` : `${Math.ceil((l.total - l.paid) / l.instalment)} instalments to go` });
    onClose();
  };
  return (
    <Sheet title={initial ? 'Edit loan' : 'New loan'} onClose={onClose} footer={<>
      {initial && <Button variant="danger" onClick={() => { store.deleteLoan(initial.id); onClose(); }}><Trash2 size={16} /></Button>}
      <Button variant="primary" size="lg" block onClick={save}>{initial ? 'Save' : 'Add loan'}</Button>
    </>}>
      <Field label="Name"><TextInput value={f.name} onChange={set('name')} placeholder="e.g. Laptop loan, bKash, family" maxLength={60} /></Field>
      <Field label="How will you pay it back?">
        <Segmented value={mode} onChange={setMode} options={[{ value: 'once', label: 'One time' }, { value: 'monthly', label: 'Monthly instalments' }]} />
      </Field>
      <div className="grid-2">
        <Field label={mode === 'once' ? 'Loan amount' : 'Total loan'}><TextInput type="number" inputMode="decimal" value={f.total} onChange={set('total')} suffix="৳" /></Field>
        {mode === 'monthly' && <Field label="Monthly instalment"><TextInput type="number" inputMode="decimal" value={f.instalment} onChange={set('instalment')} suffix="৳" /></Field>}
        <Field label="Already paid"><TextInput type="number" inputMode="decimal" value={f.paid} onChange={set('paid')} suffix="৳" /></Field>
        <Field label={mode === 'once' ? 'Repay by' : 'Next due date'}><TextInput type="date" value={f.nextDue} onChange={set('nextDue')} /></Field>
      </div>
      {mode === 'once' && <p className="tiny faint">Borrowed from a friend or family and paying it all back at once. Nüdge reminds you before the date.</p>}
      {err && <div className="field-err">{err}</div>}
    </Sheet>
  );
}

function PartPay({ loan, onClose }: { loan: Loan; onClose: () => void }) {
  const store = usePlan();
  const toast = useToast();
  const left = Math.max(0, loan.total - loan.paid);
  const [v, setV] = useState('');
  const amount = num(v);
  const ok = amount > 0 && amount <= left;
  const pay = () => {
    const next = payInstalment(loan, todayKey(), amount);
    store.saveLoan(next);
    toast({ title: `Paid ${money(amount)} of ${loan.name}`, body: next.paid >= next.total ? 'Fully paid off!' : `${money(next.total - next.paid)} left`, action: { label: 'Undo', run: () => store.saveLoan(loan) } });
    onClose();
  };
  return (
    <Sheet title={`Paid part of ${loan.name}`} onClose={onClose} footer={<Button variant="primary" size="lg" block disabled={!ok} onClick={pay}>Save · {money(amount || 0)}</Button>}>
      <Field label="Amount paid back" hint={`${money(left)} left`}><TextInput type="number" inputMode="decimal" value={v} onChange={e => setV(e.target.value)} suffix="৳" autoFocus /></Field>
    </Sheet>
  );
}
