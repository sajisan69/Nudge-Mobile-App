import { useEffect, useState } from 'react';
import { Footprints, Settings2 } from 'lucide-react';
import { usePlan } from '../state/store';
import { useToast } from '../state/toast';
import { Button, Switch } from './ui';
import { connectHealth, healthState, healthSupported, openHealthSettings, type HealthState } from '../lib/health';
import { todayKey } from '../lib/util';

/** Turn automatic steps from Health Connect on or off. `prompt` = the short version shown on Today. */
export function StepsConnect({ prompt }: { prompt?: boolean }) {
  const store = usePlan();
  const toast = useToast();
  const on = store.data.settings.health.steps;
  const [state, setState] = useState<HealthState | null>(null);
  const [dismissed, setDismissed] = useState(() => !!localStorage.getItem('nudge.stepsAsked'));
  useEffect(() => { healthState().then(setState); }, [on]);
  const setOn = (v: boolean) => store.updateSettings(s => ({ ...s, health: { ...s.health, steps: v } }));

  const connect = async () => {
    localStorage.setItem('nudge.stepsAsked', '1');
    const st = await healthState();
    if (st === 'not_installed') {
      toast({ title: 'Health Connect is needed', body: 'Install "Health Connect by Android" from the Play Store, then try again.' });
      setState(st);
      return;
    }
    const ok = st === 'connected' || await connectHealth().catch(() => false);
    setState(ok ? 'connected' : 'needs_permission');
    if (!ok) { toast({ title: 'Steps not allowed', body: 'Allow "Steps" for Nüdge in Health Connect to count them automatically.' }); return; }
    setOn(true);
    window.dispatchEvent(new Event('nudge:steps'));
    setTimeout(() => {
      const n = store.getDay(todayKey()).steps;
      toast({ title: 'Steps connected', body: n ? `${n.toLocaleString()} steps so far today.` : 'Steps will appear as your phone counts them. In Vivo Health, turn on syncing to Health Connect if they stay at 0.' });
    }, 1500);
  };

  if (!healthSupported) {
    if (prompt) return null;
    return (
      <section className="card">
        <div className="card-head"><h3><Footprints size={16} style={{ color: 'var(--c-move)' }} /> Step tracking</h3></div>
        <p className="small muted">Automatic steps work in the Android app. Here, type your steps in the Diary.</p>
      </section>
    );
  }

  if (prompt) {
    if (on || dismissed) return null;
    return (
      <section className="card tight row between wrap">
        <span className="small"><Footprints size={15} style={{ color: 'var(--c-move)', verticalAlign: -2 }} /> Count your steps automatically?</span>
        <span className="row">
          <Button size="sm" variant="ghost" onClick={() => { localStorage.setItem('nudge.stepsAsked', '1'); setDismissed(true); }}>Not now</Button>
          <Button size="sm" variant="primary" onClick={connect}>Connect</Button>
        </span>
      </section>
    );
  }

  return (
    <section className="card">
      <div className="card-head">
        <div><h3><Footprints size={16} style={{ color: 'var(--c-move)' }} /> Step tracking</h3><div className="sub">From Health Connect: Vivo Health, Google Fit, Samsung Health or your watch</div></div>
        <Switch checked={on && state === 'connected'} onChange={v => (v ? connect() : setOn(false))} label="Automatic steps" />
      </div>
      {on && state === 'connected' && <p className="small muted">Today: <b>{store.getDay(todayKey()).steps.toLocaleString()}</b> steps. They update when you open Nüdge and every few minutes while it's open.</p>}
      {on && state === 'needs_permission' && <p className="small warn-text">Nüdge no longer has permission to read steps. Turn it off and on again, or allow it in Health Connect.</p>}
      {state === 'not_installed' && <p className="small muted">Install <b>Health Connect by Android</b> from the Play Store first (built in on Android 14 and newer).</p>}
      <p className="tiny faint">Steps stay 0? Open Vivo Health → Me → Settings and turn on syncing with Health Connect. Or install Google Fit, which counts steps with the phone's own sensor. Nüdge only reads steps, nothing else.</p>
      <Button size="sm" className="mt-6" onClick={openHealthSettings}><Settings2 size={14} /> Health Connect settings</Button>
    </section>
  );
}
