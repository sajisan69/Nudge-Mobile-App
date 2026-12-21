import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Lock, Delete, ShieldCheck } from 'lucide-react';
import { usePlan } from '../state/store';
import { useToast } from '../state/toast';
import { Button, Segmented } from './ui';
import { pbkdf2Sha256, randomId, safeEqual } from '../lib/crypto';

const ROUNDS = 100_000;
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
export const hashPin = async (pin: string, salt: string) => 'pin:' + b64(await pbkdf2Sha256(pin, salt, ROUNDS));

const AWAY_KEY = 'nudge.awayAt';
const FAILS_KEY = 'nudge.pinFails';

/** Covers the app with a PIN pad when a lock is set: on start, and after being away for `afterMin`. */
export function AppLock({ children }: { children: ReactNode }) {
  const store = usePlan();
  const lock = store.data.settings.lock;
  const [locked, setLocked] = useState(() => !!lock);
  const lockRef = useRef(lock);
  lockRef.current = lock;

  useEffect(() => {
    const onVis = () => {
      const l = lockRef.current;
      if (!l) return;
      if (document.visibilityState === 'hidden') sessionStorage.setItem(AWAY_KEY, String(Date.now()));
      else {
        const away = Number(sessionStorage.getItem(AWAY_KEY) || 0);
        if (away && Date.now() - away >= l.afterMin * 60_000) setLocked(true);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  if (!lock || !locked) return <>{children}</>;
  return <PinPad title="Enter your PIN" onDone={async pin => {
    const ok = safeEqual(await hashPin(pin, lock.salt), lock.hash);
    if (ok) { localStorage.removeItem(FAILS_KEY); setLocked(false); }
    else localStorage.setItem(FAILS_KEY, String(Number(localStorage.getItem(FAILS_KEY) || 0) + 1));
    return ok;
  }} footer={<button className="link-btn" onClick={() => { if (confirm('Log out? You can log back in with your email and password, and your PIN stays the same.')) store.logout(); }}>Forgot PIN? Log out</button>} />;
}

function PinPad({ title, onDone, footer }: { title: string; onDone: (pin: string) => Promise<boolean>; footer?: ReactNode }) {
  const [pin, setPin] = useState('');
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  // After 5 wrong tries, wait 30 s between tries (doubling), so a PIN can't be guessed quickly.
  const fails = Number(localStorage.getItem(FAILS_KEY) || 0);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(w => w - 1), 1000); return () => clearTimeout(t); }, [wait]);

  const submit = useCallback(async (p: string) => {
    setBusy(true);
    const ok = await onDone(p);
    setBusy(false);
    if (!ok) {
      setBad(true); setPin('');
      const f = Number(localStorage.getItem(FAILS_KEY) || 0);
      if (f >= 5) setWait(Math.min(600, 30 * 2 ** (f - 5)));
    }
  }, [onDone]);
  const press = (d: string) => {
    if (busy || wait > 0) return;
    setBad(false);
    const p = (pin + d).slice(0, 6);
    setPin(p);
    if (p.length >= 4 && p.length === 6) submit(p);
  };

  return (
    <div className="lock-screen" role="dialog" aria-modal="true" aria-label={title}>
      <Lock size={28} className="accent-ic" />
      <h2>{title}</h2>
      <div className={`pin-dots${bad ? ' bad' : ''}`}>{Array.from({ length: 6 }, (_, i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}</div>
      <div className="tiny faint" style={{ minHeight: 18 }}>{wait > 0 ? `Too many tries. Wait ${wait} s.` : bad ? 'Wrong PIN' : fails ? '' : '4 to 6 digits'}</div>
      <div className="pin-pad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => <button key={d} onClick={() => press(d)} disabled={wait > 0}>{d}</button>)}
        <button onClick={() => setPin(p => p.slice(0, -1))} aria-label="Delete"><Delete size={20} /></button>
        <button onClick={() => press('0')} disabled={wait > 0}>0</button>
        <button className="ok" onClick={() => pin.length >= 4 && submit(pin)} disabled={pin.length < 4 || busy || wait > 0} aria-label="Unlock">OK</button>
      </div>
      {footer}
    </div>
  );
}

/** Me page: set, change or remove the PIN. */
export function AppLockSettings() {
  const store = usePlan();
  const toast = useToast();
  const lock = store.data.settings.lock;
  const [step, setStep] = useState<null | { first?: string }>(null);
  const setAfter = (afterMin: number) => store.updateSettings(s => ({ ...s, lock: s.lock ? { ...s.lock, afterMin } : null }));

  return (
    <section className="card">
      <div className="card-head"><h3><ShieldCheck size={16} className="accent-ic" /> App lock</h3><span className="sub">{lock ? 'PIN on' : 'off'}</span></div>
      <p className="small muted">A PIN keeps your health, money and prayer logs private if someone picks up your unlocked phone.</p>
      {lock && (
        <div className="rem-row"><span>Lock after leaving the app</span>
          <Segmented size="sm" value={lock.afterMin} onChange={setAfter} options={[{ value: 0, label: 'At once' }, { value: 1, label: '1 min' }, { value: 5, label: '5 min' }]} />
        </div>
      )}
      <div className="row mt-6">
        <Button size="sm" variant={lock ? undefined : 'primary'} onClick={() => setStep({})}>{lock ? 'Change PIN' : 'Set a PIN'}</Button>
        {lock && <Button size="sm" variant="ghost" onClick={() => { store.updateSettings(s => ({ ...s, lock: null })); toast({ title: 'App lock removed' }); }}>Remove</Button>}
      </div>
      {step && (
        <div className="lock-overlay">
          <PinPad key={step.first ? 'confirm' : 'choose'} title={step.first ? 'Enter it again' : 'Choose a 4–6 digit PIN'} onDone={async pin => {
            if (!step.first) { setStep({ first: pin }); return true; }
            if (pin !== step.first) { toast({ tone: 'warn', title: 'PINs didn\'t match', body: 'Try again.' }); setStep({}); return true; }
            const salt = randomId(16);
            const hash = await hashPin(pin, salt);
            store.updateSettings(s => ({ ...s, lock: { hash, salt, afterMin: s.lock?.afterMin ?? 1 } }));
            setStep(null);
            toast({ title: 'App lock on', body: 'Nüdge will ask for your PIN when you come back.' });
            return true;
          }} footer={<button className="link-btn" onClick={() => setStep(null)}>Cancel</button>} />
        </div>
      )}
    </section>
  );
}
