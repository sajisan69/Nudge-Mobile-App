import { useEffect, useState } from 'react';
import { Footprints, Settings2, Smartphone, AlertTriangle } from 'lucide-react';
import { usePlan } from '../state/store';
import { useToast } from '../state/toast';
import { Button, Switch } from './ui';
import { connectHealth, healthState, healthSupported, openHealthSettings, type HealthState } from '../lib/health';
import { disablePhoneSteps, enablePhoneSteps, phoneStepStatus, phoneStepsSupported } from '../lib/stepsensor';
import { todayKey } from '../lib/util';

/** Health Connect is on but has had no steps today: Vivo Health (or another app) isn't sharing them. */
function hcEmpty() {
  return Number(localStorage.getItem('nudge.hcToday') ?? '-1') === 0 && new Date().getHours() >= 9;
}

/**
 * Automatic steps: the phone's own step sensor (works on every phone, no other app needed)
 * and/or Health Connect (Vivo Health, Google Fit, watches). `prompt` = the short card on Today.
 */
export function StepsConnect({ prompt }: { prompt?: boolean }) {
  const store = usePlan();
  const toast = useToast();
  const h = store.data.settings.health;
  const hcOn = h.steps, phoneOn = !!h.phone;
  const [state, setState] = useState<HealthState | null>(null);
  const [sensor, setSensor] = useState<{ sensor: boolean; permission: boolean } | null>(null);
  const [dismissed, setDismissed] = useState(() => !!localStorage.getItem('nudge.stepsAsked'));
  useEffect(() => { healthState().then(setState); phoneStepStatus().then(setSensor).catch(() => setSensor(null)); }, [hcOn, phoneOn]);
  const set = (patch: Partial<typeof h>) => store.updateSettings(s => ({ ...s, health: { ...s.health, ...patch } }));
  const today = store.getDay(todayKey()).steps;

  const usePhone = async () => {
    localStorage.setItem('nudge.stepsAsked', '1');
    try {
      const days = await enablePhoneSteps();
      set({ phone: true });
      window.dispatchEvent(new Event('nudge:steps'));
      const n = days[todayKey()] ?? 0;
      toast({ title: 'Phone step counter on', tone: 'ok', body: n ? `${n.toLocaleString()} steps counted today so far.` : 'Steps count from now on, even when Nüdge is closed. Today’s steps before this may be missing.' });
    } catch (e) {
      const msg = String((e as Error)?.message ?? e);
      toast({ tone: 'warn', title: msg.includes('no step sensor') ? 'No step sensor on this phone' : 'Physical activity not allowed',
        body: msg.includes('no step sensor') ? 'Use Health Connect with Google Fit or a watch instead.' : 'Allow "Physical activity" for Nüdge in phone Settings → Apps → Nüdge → Permissions.' });
    }
  };
  const phoneOff = () => { disablePhoneSteps(); set({ phone: false }); };

  const connectHc = async () => {
    localStorage.setItem('nudge.stepsAsked', '1');
    const st = await healthState();
    if (st === 'not_installed') { toast({ title: 'Health Connect is needed', body: 'Install "Health Connect by Android" from the Play Store, then try again.' }); setState(st); return; }
    const ok = st === 'connected' || await connectHealth().catch(() => false);
    setState(ok ? 'connected' : 'needs_permission');
    if (!ok) { toast({ title: 'Steps not allowed', body: 'Allow "Steps" for Nüdge in Health Connect.' }); return; }
    set({ steps: true });
    window.dispatchEvent(new Event('nudge:steps'));
  };

  if (!healthSupported && !phoneStepsSupported) {
    if (prompt) return null;
    return (
      <section className="card">
        <div className="card-head"><h3><Footprints size={16} style={{ color: 'var(--c-move)' }} /> Step tracking</h3></div>
        <p className="small muted">Automatic steps work in the Android app. Here, type your steps in the Diary.</p>
      </section>
    );
  }

  if (prompt) {
    // Health Connect is on but empty (Vivo Health not sharing): offer the phone's own counter.
    if (hcOn && !phoneOn && hcEmpty() && sensor?.sensor) {
      return (
        <section className="card tight steps-fix">
          <div className="small"><AlertTriangle size={15} style={{ color: 'var(--warn)', verticalAlign: -2 }} /> <b>Steps showing 0?</b> Vivo Health isn’t sharing steps with Health Connect. Count them with your phone’s own step sensor instead.</div>
          <Button size="sm" variant="primary" className="mt-8" onClick={usePhone}><Smartphone size={15} /> Use phone step counter</Button>
        </section>
      );
    }
    if (hcOn || phoneOn || dismissed) return null;
    return (
      <section className="card tight row between wrap">
        <span className="small"><Footprints size={15} style={{ color: 'var(--c-move)', verticalAlign: -2 }} /> Count your steps automatically?</span>
        <span className="row">
          <Button size="sm" variant="ghost" onClick={() => { localStorage.setItem('nudge.stepsAsked', '1'); setDismissed(true); }}>Not now</Button>
          <Button size="sm" variant="primary" onClick={usePhone}>Turn on</Button>
        </span>
      </section>
    );
  }

  return (
    <section className="card">
      <div className="card-head"><h3><Footprints size={16} style={{ color: 'var(--c-move)' }} /> Step tracking</h3>{(hcOn || phoneOn) && <span className="sub num">Today {today.toLocaleString()}</span>}</div>
      <div className="stack-sm">
        {phoneStepsSupported && sensor?.sensor !== false && (
          <div className="row between steps-src">
            <div className="grow"><b className="small">Phone’s step counter</b> <span className="tag accent">Best for Vivo</span>
              <div className="tiny faint">Counts steps itself with the phone’s sensor, even when Nüdge is closed. No other app needed.</div></div>
            <Switch checked={phoneOn} onChange={v => (v ? usePhone() : phoneOff())} label="Phone step counter" />
          </div>
        )}
        {healthSupported && (
          <div className="row between steps-src">
            <div className="grow"><b className="small">Health Connect</b>
              <div className="tiny faint">Steps from Vivo Health, Google Fit, Samsung Health or a watch, if they share them.</div></div>
            <Switch checked={hcOn && state === 'connected'} onChange={v => (v ? connectHc() : set({ steps: false }))} label="Health Connect steps" />
          </div>
        )}
      </div>
      {hcOn && state === 'connected' && hcEmpty() && (
        <p className="small warn-text mt-8">Health Connect has no steps today, so Vivo Health isn’t sharing them.{phoneOn ? ' Your phone’s step counter is covering it.' : ' Turn on the phone’s step counter above.'}</p>
      )}
      {hcOn && state === 'needs_permission' && <p className="small warn-text mt-8">Nüdge can’t read Health Connect steps any more. Turn it off and on again.</p>}
      {phoneOn && sensor && !sensor.permission && <p className="small warn-text mt-8">“Physical activity” permission was removed. Turn the phone step counter off and on again.</p>}
      {phoneOn && <p className="tiny faint mt-8">On Vivo: Settings → Battery → Background power consumption → Nüdge → allow, so steps keep counting in the background.</p>}
      {healthSupported && <Button size="sm" className="mt-8" onClick={openHealthSettings}><Settings2 size={14} /> Health Connect settings</Button>}
    </section>
  );
}
