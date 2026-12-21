import type { Loan, Payment } from '../types';
import { addMonths, daysBetween, todayKey } from '../lib/util';

export const PAY_CATS = [
  { id: 'rent', label: 'Rent' },
  { id: 'electricity', label: 'Electricity' },
  { id: 'internet', label: 'Internet' },
  { id: 'mobile', label: 'Mobile' },
  { id: 'mess', label: 'Mess bill' },
  { id: 'gas', label: 'Gas / water' },
  { id: 'subscription', label: 'Subscription' },
  { id: 'tuition', label: 'Tuition / fees' },
  { id: 'other', label: 'Other' },
];
export const catLabel = (id: string) => PAY_CATS.find(c => c.id === id)?.label ?? 'Other';

export interface Due { kind: 'payment' | 'loan'; id: string; name: string; cat: string; amount: number; due: string; days: number }

export function dueList(payments: Payment[], loans: Loan[], today = todayKey()): Due[] {
  const out: Due[] = [];
  for (const p of payments) if (!p.paidAt) out.push({ kind: 'payment', id: p.id, name: p.name, cat: p.cat, amount: p.amount, due: p.due, days: daysBetween(today, p.due) });
  for (const l of loans) if (l.paid < l.total) out.push({ kind: 'loan', id: l.id, name: l.mode === 'once' ? `${l.name} repayment` : `${l.name} instalment`, cat: 'loan', amount: Math.min(l.instalment, l.total - l.paid), due: l.nextDue, days: daysBetween(today, l.nextDue) });
  return out.sort((a, b) => a.days - b.days);
}

export function markPaymentPaid(p: Payment, today = todayKey()): Payment {
  const history = [...p.history, { due: p.due, paidOn: today, amount: p.amount }];
  return p.repeat === 'monthly' ? { ...p, history, due: addMonths(p.due, 1, p.day) } : { ...p, history, paidAt: today };
}

export function payInstalment(l: Loan, today = todayKey(), part?: number): Loan {
  const amount = Math.min(part ?? (l.mode === 'once' ? l.total : l.instalment), l.total - l.paid);
  const paid = l.paid + amount;
  return { ...l, paid, history: [...l.history, { due: l.nextDue, paidOn: today, amount }], nextDue: paid < l.total && l.mode !== 'once' ? addMonths(l.nextDue, 1, l.day) : l.nextDue };
}

export function monthSummary(payments: Payment[], loans: Loan[], today = todayKey()) {
  const ym = today.slice(0, 7);
  const dues = dueList(payments, loans, today);
  const thisMonth = dues.filter(d => d.due.slice(0, 7) <= ym);
  const paid = [...payments.flatMap(p => p.history), ...loans.flatMap(l => l.history)].filter(h => h.paidOn.startsWith(ym));
  return {
    dueAmount: thisMonth.reduce((s, d) => s + d.amount, 0),
    dueCount: thisMonth.length,
    overdue: dues.filter(d => d.days < 0),
    paidAmount: paid.reduce((s, h) => s + h.amount, 0),
    loanLeft: loans.reduce((s, l) => s + Math.max(0, l.total - l.paid), 0),
    monthlyFixed: payments.filter(p => p.repeat === 'monthly' && !p.paidAt).reduce((s, p) => s + p.amount, 0) +
      loans.filter(l => l.paid < l.total && l.mode !== 'once').reduce((s, l) => s + l.instalment, 0),
  };
}
