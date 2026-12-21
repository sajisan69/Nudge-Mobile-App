import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, LogOut, Download, Upload, Trash2, Sun, Moon, ChevronRight, Target, Bell, LineChart, Wallet, Save, Cloud, HardDrive, PenLine } from 'lucide-react';
import { usePlan } from '../../state/store';
import { useToast } from '../../state/toast';
import { Button, Field, Option, Segmented, Sheet, TextInput, Notice } from '../../components/ui';
import { HealthInput, type HealthValue } from '../../components/HealthInput';
import { StepsConnect } from '../../components/StepsConnect';
import { parseBackup, BackupError } from '../../state/validate';
import { saveBackup } from '../../lib/backup';
import { AppLockSettings } from '../../components/AppLock';
import { ACTIVITY_LEVELS, bmiInfo } from '../../domain/goals';
import { CONDITION, AREA_LABEL } from '../../data/conditions';
import type { ActivityLevel, Sex } from '../../types';
import { num, todayKey } from '../../lib/util';

export function ProfilePage() {
  const store = usePlan();
  const toast = useToast();
  const { profile } = store;
  const bmi = bmiInfo(profile);
  const fileRef = useRef<HTMLInputElement>(null);

  const [body, setBody] = useState({ name: profile.name, age: String(profile.age), sex: profile.sex, height: String(profile.heightCm), weight: String(profile.weightKg), activity: profile.activity });
  const [health, setHealth] = useState<HealthValue>({ conditions: profile.conditions, familyHistory: profile.familyHistory, healthNotes: profile.healthNotes, bodyAreas: profile.bodyAreas });
  const [healthDirty, setHealthDirty] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => { if (location.hash === '#health') document.getElementById('health')?.scrollIntoView({ behavior: 'smooth' }); }, []);

  const saveBody = () => {
    const age = Math.round(num(body.age)), h = num(body.height), w = Math.round(num(body.weight) * 10) / 10;
    if (!body.name.trim()) return toast({ tone: 'warn', title: 'Add your name', body: 'Your name can\'t be empty.' });
    if (age < 13 || age > 100 || h < 120 || h > 230 || w < 25 || w > 250) return toast({ tone: 'warn', title: 'Check your details', body: 'Age 13–100, height 120–230 cm, weight 25–250 kg.' });
    store.saveProfile({ ...profile, name: body.name.trim(), age, sex: body.sex, heightCm: h, weightKg: w, activity: body.activity, updatedAt: new Date().toISOString() });
    toast({ title: 'Profile updated', body: w !== profile.weightKg || body.activity !== profile.activity ? 'Your calorie and activity goals were recalculated.' : 'Your goals are up to date.' });
    setEditing(false);
  };
  const saveHealth = () => {
    store.saveProfile({ ...profile, ...health, updatedAt: new Date().toISOString() });
    setHealthDirty(false);
    toast({ title: 'Health updated', body: 'Your goals, food guide and reminders were adjusted.' });
  };

  const exportData = async () => {
    try {
      const how = await saveBackup(store.data, `nudge-backup-${todayKey()}.json`);
      if (how === 'downloaded') toast({ title: 'Backup downloaded', body: 'Keep it private: it has your health and money logs.' });
    } catch (e) {
      // Closing the share sheet without picking is not an error worth showing.
      if (!/cancel/i.test(String((e as Error)?.message))) toast({ tone: 'warn', title: 'Could not save the backup', body: 'Please try again.' });
    }
  };
  const importData = async (file: File) => {
    try {
      const d = parseBackup(await file.text());
      const n = Object.keys(d.days).length;
      if (!confirm(`Replace your current data with this backup (${n} ${n === 1 ? 'day' : 'days'} of logs)?`)) return;
      store.importData(d);
      toast({ title: 'Backup restored', body: `${n} days of logs.` });
    } catch (e) { toast({ tone: 'warn', title: 'Could not import', body: e instanceof BackupError ? e.message : 'That file is not a Nüdge backup.' }); }
  };

  return (
    <div className="page">
      <header className="page-head">
        <div className="row">
          <span className="avatar" style={{ width: 52, height: 52, fontSize: 20, borderRadius: 16 }}>{(profile.name || '?')[0].toUpperCase()}</span>
          <div><h1>{profile.name}</h1><div className="small muted">{store.user?.email}</div></div>
        </div>
      </header>

      <div className="me-links">
        {[{ to: '/goals', icon: Target, l: 'Goals' }, { to: '/reminders', icon: Bell, l: 'Reminders' }, { to: '/insights', icon: LineChart, l: 'Insights' }, { to: '/money', icon: Wallet, l: 'Money' }, { to: '/deen', icon: Moon, l: 'Deen' }, { to: '/study', icon: GraduationCap, l: 'Study' }].map(x => (
          <Link key={x.to} to={x.to} className="me-link"><x.icon size={18} />{x.l}<ChevronRight size={15} className="faint" /></Link>
        ))}
      </div>

      <div className="cols">
        <div>
          <section className="card">
            <div className="card-head"><h3>Your profile</h3><span className="sub">BMI {bmi.bmi.toFixed(1)} · {bmi.cat}</span></div>
            <div className="profile-grid">
              <div><span>Age</span><b>{profile.age} yrs</b></div>
              <div><span>Sex</span><b>{profile.sex === 'male' ? 'Male' : profile.sex === 'female' ? 'Female' : '–'}</b></div>
              <div><span>Height</span><b>{profile.heightCm} cm</b></div>
              <div><span>Weight</span><b>{profile.weightKg} kg</b></div>
              <div className="wide"><span>Activity level</span><b>{ACTIVITY_LEVELS.find(x => x.id === profile.activity)?.label ?? profile.activity}</b></div>
              <div className="wide"><span>Goal</span><b>{profile.goal.type === 'lose' ? 'Lose weight' : profile.goal.type === 'gain' ? 'Gain weight' : 'Stay the same'}{profile.goal.targetKg ? ` · target ${profile.goal.targetKg} kg` : ''}</b></div>
            </div>
            <div className="row mt-12">
              <Button variant="primary" onClick={() => { setBody({ name: profile.name, age: String(profile.age), sex: profile.sex, height: String(profile.heightCm), weight: String(profile.weightKg), activity: profile.activity }); setEditing(true); }}><PenLine size={16} /> Update profile</Button>
              <Link to="/goals" className="link-btn">Change goal <ChevronRight size={14} /></Link>
            </div>
          </section>

          <section className="card" id="health">
            <div className="card-head"><h3>Health</h3>{healthDirty && <Button size="sm" variant="primary" onClick={saveHealth}><Save size={15} /> Save changes</Button>}</div>
            <HealthInput value={health} onChange={v => { setHealth(v); setHealthDirty(true); }} />
            {healthDirty && <div className="mt-12"><Button variant="primary" block onClick={saveHealth}><Save size={16} /> Save health changes</Button></div>}
          </section>
        </div>

        <div>
          <section className="card">
            <div className="card-head"><h3>Summary</h3></div>
            <div className="stack-sm small">
              <div className="row between"><span className="muted">Conditions</span><span className="bold" style={{ textAlign: 'right' }}>{profile.conditions.length ? profile.conditions.map(c => CONDITION[c.id]?.name.split(' (')[0]).join(', ') : 'None'}</span></div>
              <div className="row between"><span className="muted">Problem areas</span><span className="bold" style={{ textAlign: 'right' }}>{profile.bodyAreas.length ? profile.bodyAreas.map(a => AREA_LABEL[a]).join(', ') : 'None'}</span></div>
              <div className="row between"><span className="muted">Goal</span><span className="bold">{{ lose: 'Lose weight', maintain: 'Stay healthy', gain: 'Gain weight' }[profile.goal.type]}{profile.goal.type !== 'maintain' ? ` · ${profile.goal.pace} kg/wk` : ''}</span></div>
            </div>
          </section>

          <StepsConnect />
          <AppLockSettings />

          <section className="card">
            <div className="card-head"><h3>Appearance</h3></div>
            <div className="stack">
              <Segmented value={store.data.settings.theme} onChange={theme => store.updateSettings(s => ({ ...s, theme }))} options={[{ value: 'dark', label: <span className="row" style={{ gap: 6, justifyContent: 'center' }}><Moon size={14} /> Dark</span> }, { value: 'light', label: <span className="row" style={{ gap: 6, justifyContent: 'center' }}><Sun size={14} /> Light</span> }]} />
              <Field label="Glass size" hint="for quick water logging">
                <Segmented value={store.data.settings.glassMl} onChange={glassMl => store.updateSettings(s => ({ ...s, glassMl }))} options={[200, 250, 300, 500].map(v => ({ value: v, label: `${v} ml` }))} />
              </Field>
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3>Your data</h3><span className="tag">{store.apiMode === 'local' ? <><HardDrive size={12} /> On this device</> : <><Cloud size={12} /> Synced</>}</span></div>
            {store.apiMode === 'local' && <div className="mb-12"><Notice>Your data is saved in this browser. Once the Nüdge server is connected, it will sync across your devices. Export a backup to be safe.</Notice></div>}
            <div className="grid-2">
              <Button onClick={exportData}><Download size={16} /> Export</Button>
              <Button onClick={() => fileRef.current?.click()}><Upload size={16} /> Import</Button>
              <input ref={fileRef} type="file" accept="application/json" hidden onChange={e => e.target.files?.[0] && importData(e.target.files[0])} />
            </div>
          </section>

          <section className="card">
            <div className="stack-sm">
              <Button block onClick={() => store.logout()}><LogOut size={16} /> Log out</Button>
              <Button block variant="danger" onClick={async () => {
                if (!confirm('Delete your account and all your data? This cannot be undone.')) return;
                await store.deleteAccount();
              }}><Trash2 size={16} /> Delete account</Button>
            </div>
          </section>
          <p className="tiny faint center">Nüdge gives general wellness guidance, not medical advice.</p>
        </div>
      </div>
      {editing && (
        <Sheet title="Update profile" onClose={() => setEditing(false)} footer={<Button variant="primary" size="lg" block onClick={saveBody}><Save size={16} /> Save</Button>}>
          <Field label="Name"><TextInput value={body.name} onChange={e => setBody({ ...body, name: e.target.value })} maxLength={60} /></Field>
          <div className="grid-2">
            <Field label="Age"><TextInput type="number" value={body.age} onChange={e => setBody({ ...body, age: e.target.value })} suffix="yrs" /></Field>
            <Field label="Sex"><select className="input" value={body.sex} onChange={e => setBody({ ...body, sex: e.target.value as Sex })}><option value="male">Male</option><option value="female">Female</option><option value="other">Prefer not to say</option></select></Field>
            <Field label="Height"><TextInput type="number" value={body.height} onChange={e => setBody({ ...body, height: e.target.value })} suffix="cm" /></Field>
            <Field label="Weight"><TextInput type="number" step="0.1" value={body.weight} onChange={e => setBody({ ...body, weight: e.target.value })} suffix="kg" /></Field>
          </div>
          <div className="stack-sm">
            <span className="label">Activity level</span>
            <span className="tiny faint">How active your normal day is, not counting workouts you log. Class days with lots of walking count as lightly active.</span>
            {ACTIVITY_LEVELS.map(a => <Option key={a.id} on={body.activity === a.id} onClick={() => setBody({ ...body, activity: a.id as ActivityLevel })} title={a.label} sub={a.sub} />)}
          </div>
        </Sheet>
      )}
    </div>
  );
}
