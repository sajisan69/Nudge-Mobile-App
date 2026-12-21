import { useMemo, useState } from 'react';
import { Pill, Trash2, RotateCcw, Info } from 'lucide-react';
import { Sheet, Button, Field, TextInput } from './ui';
import { usePlan } from '../state/store';
import { useToast } from '../state/toast';
import { cx, lastNDays, uid } from '../lib/util';
import type { MedEntry, MedKind } from '../types';

export const MED_KIND: Record<MedKind, string> = {
  tablet: 'Tablet', capsule: 'Capsule', syrup: 'Syrup', nasal: 'Nasal drop / spray', drops: 'Eye / ear drops',
  inhaler: 'Inhaler', cream: 'Cream / ointment', injection: 'Injection', other: 'Other',
};
const DOSE_HINT: Record<MedKind, string> = {
  tablet: '1 tablet', capsule: '1 capsule', syrup: '2 tsp', nasal: '2 drops each side', drops: '1 drop each eye',
  inhaler: '2 puffs', cream: 'thin layer', injection: '1 dose', other: '',
};
const REASONS = ['Fever', 'Headache', 'Cold / blocked nose', 'Cough', 'Gastric / acidity', 'Allergy', 'Body pain', 'Vitamin / supplement', 'Regular medicine'];

const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const toHHMM = (ms: number) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/** Medicines in the last 30 days: the newest copy of each name, for one-tap "again". */
function useRecentMeds(date: string) {
  const store = usePlan();
  return useMemo(() => {
    const seen = new Map<string, MedEntry>();
    for (const k of lastNDays(30, date).reverse()) for (const m of [...(store.getDay(k).meds ?? [])].reverse()) {
      const key = m.name.toLowerCase();
      if (!seen.has(key)) seen.set(key, m);
    }
    return [...seen.values()].slice(0, 6);
  }, [store, date]);
}

/** Days in a row (ending on `date`) with a nasal drop logged. Decongestant drops cause rebound blockage after ~3 days. */
export function nasalStreak(getDay: (k: string) => { meds?: MedEntry[] }, date: string) {
  let n = 0;
  for (const k of lastNDays(14, date).reverse()) {
    if ((getDay(k).meds ?? []).some(m => m.kind === 'nasal')) n++;
    else break;
  }
  return n;
}

export function MedSheet({ date, onClose }: { date: string; onClose: () => void }) {
  const store = usePlan();
  const toast = useToast();
  const recent = useRecentMeds(date);
  const [kind, setKind] = useState<MedKind>('tablet');
  const [name, setName] = useState('');
  const [reason, setReason] = useState('');
  const [dose, setDose] = useState('');
  const [at, setAt] = useState(toHHMM(Date.now()));
  const today = store.getDay(date).meds ?? [];
  const streak = nasalStreak(store.getDay, date);

  const stamp = () => {
    const [h, m] = at.split(':').map(Number);
    const d = new Date(`${date}T00:00:00`);
    d.setHours(h || 0, m || 0, 0, 0);
    return d.getTime();
  };
  const add = (e: Omit<MedEntry, 'id' | 'at'>) => {
    const entry: MedEntry = { ...e, id: uid(), at: stamp() };
    store.updateDay(date, d => ({ ...d, meds: [...(d.meds ?? []), entry].sort((a, b) => a.at - b.at) }));
    const warn = entry.kind === 'nasal' && streak >= 2;
    toast({
      title: `${entry.name} logged`, tone: warn ? 'warn' : 'ok',
      body: warn ? `Nasal drop ${streak + 1} days in a row. Decongestant drops (oxymetazoline, xylometazoline) should not be used more than 3 days: the nose gets blocked again when you stop.` : [entry.dose, entry.reason].filter(Boolean).join(' · ') || undefined,
      action: { label: 'Undo', run: () => store.updateDay(date, d => ({ ...d, meds: (d.meds ?? []).filter(x => x.id !== entry.id) })) },
    });
    setName(''); setReason(''); setDose('');
  };
  const remove = (id: string) => store.updateDay(date, d => ({ ...d, meds: (d.meds ?? []).filter(x => x.id !== id) }));
  const ok = name.trim().length > 0;

  return (
    <Sheet title="Medicine" onClose={onClose} footer={<><div className="grow tiny faint">Only for your own record. Follow your doctor's advice for doses.</div><Button variant="primary" onClick={onClose}>Done</Button></>}>
      {today.length > 0 && (
        <div className="list entry-list">
          {today.map(m => (
            <div key={m.id} className="entry">
              <Pill size={16} className="faint" />
              <div className="grow">
                <div className="bold ellipsis">{m.name}</div>
                <div className="tiny faint">{time(m.at)} · {MED_KIND[m.kind]}{m.dose ? ` · ${m.dose}` : ''}{m.reason ? ` · ${m.reason}` : ''}</div>
              </div>
              <button className="icon-btn sm" aria-label={`Remove ${m.name}`} onClick={() => remove(m.id)}><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
      )}

      {recent.length > 0 && (
        <div>
          <div className="tiny faint bold mb-6">TAKE AGAIN</div>
          <div className="chip-row">
            {recent.map(m => <button key={m.id} className="chip" onClick={() => add({ name: m.name, kind: m.kind, reason: m.reason, dose: m.dose })}><RotateCcw size={13} /> {m.name}</button>)}
          </div>
        </div>
      )}

      <div>
        <div className="tiny faint bold mb-6">TYPE</div>
        <div className="chip-row">
          {(Object.keys(MED_KIND) as MedKind[]).map(k => <button key={k} className={cx('chip', kind === k && 'on')} onClick={() => setKind(k)}>{MED_KIND[k]}</button>)}
        </div>
      </div>
      {kind === 'nasal' && (
        <div className={cx('flag', streak >= 2 ? 'limit' : 'info')}><Info size={15} /><span>
          {streak ? `Used ${streak} day${streak > 1 ? 's' : ''} in a row. ` : ''}Decongestant nasal drops (oxymetazoline, xylometazoline) work fast but should not be used more than 3 days in a row. Saline drops are safe to use longer.
        </span></div>
      )}
      <Field label="Medicine name"><TextInput value={name} onChange={e => setName(e.target.value)} placeholder={kind === 'nasal' ? 'e.g. saline nasal drop' : 'e.g. paracetamol 500'} maxLength={60} /></Field>
      <Field label="Reason">
        <TextInput value={reason} onChange={e => setReason(e.target.value)} placeholder="Why you took it" maxLength={80} />
      </Field>
      <div className="chip-row">{REASONS.map(r => <button key={r} className={cx('chip', reason === r && 'on')} onClick={() => setReason(reason === r ? '' : r)}>{r}</button>)}</div>
      <div className="row">
        <Field label="Dose"><TextInput value={dose} onChange={e => setDose(e.target.value)} placeholder={DOSE_HINT[kind]} maxLength={40} /></Field>
        <Field label="Time"><TextInput type="time" value={at} onChange={e => setAt(e.target.value)} /></Field>
      </div>
      <Button variant="primary" size="lg" block disabled={!ok} onClick={() => add({ name: name.trim(), kind, reason: reason.trim() || undefined, dose: dose.trim() || undefined })}><Pill size={17} /> Log medicine</Button>
    </Sheet>
  );
}
