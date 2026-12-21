import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { School, ChevronRight, Bell, BellOff, Plus, Trash2, Utensils, Droplets, Footprints, Moon, Scale, Receipt, Cookie, Send, Sparkles } from 'lucide-react';
import { usePlan } from '../../state/store';
import { useToast } from '../../state/toast';
import { Button, Notice, Segmented, Switch, TextInput } from '../../components/ui';
import type { ReminderSettings, SalahSettings } from '../../types';
import { CITIES, PRAYERS, prayerTimes } from '../../domain/salah';
import { cx, fmtTime, fromMin, uid } from '../../lib/util';
import { isNative, notifyPermission, requestNotifyPermission, showNow, type Perm } from '../../lib/native';

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function RemindersPage() {
  const store = usePlan();
  const toast = useToast();
  const r = store.data.settings.reminders;
  const [perm, setPerm] = useState<Perm>(isNative ? 'default' : typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
  useEffect(() => { notifyPermission().then(setPerm).catch(() => {}); }, []);
  const [newTitle, setNewTitle] = useState('');
  const [newTime, setNewTime] = useState('08:00');

  const set = (fn: (r: ReminderSettings) => ReminderSettings) => store.updateSettings(s => ({ ...s, reminders: fn(s.reminders) }));
  const sl = store.data.settings.salah;
  const setS = (patch: Partial<SalahSettings>) => store.updateSettings(s => ({ ...s, salah: { ...s.salah, ...patch } }));
  const times = prayerTimes(new Date(), sl.city, sl.asr);
  useEffect(() => { if (location.hash === '#salah') document.getElementById('salah')?.scrollIntoView({ block: 'start' }); }, []);
  const has = (id: string) => store.profile.conditions.some(c => c.id === id);

  const enable = async () => {
    const p = await requestNotifyPermission();
    setPerm(p);
    if (p === 'granted') toast({ title: 'Notifications are on', body: isNative ? 'Nüdge will remind you even when the app is closed.' : 'Nüdge will remind you even when the tab is in the background.' });
  };
  const test = async () => {
    if (perm === 'granted') {
      await showNow({ key: `test:${Date.now()}`, title: 'Time for a glass of water', body: 'This is how your reminders will look.', url: '/diary' });
    } else toast({ tone: 'bell', title: 'Time for a glass of water', body: 'This is how reminders look inside the app.' });
  };

  return (
    <div className="page">
      <header className="page-head">
        <div><div className="eyebrow">Reminders</div><h1>Notifications</h1></div>
        <Switch checked={r.enabled} onChange={v => set(x => ({ ...x, enabled: v }))} label="All reminders" />
      </header>

      <section className="card">
        <div className="row between wrap">
          <div className="row">
            <span className="icon-tile">{perm === 'granted' ? <Bell size={18} /> : <BellOff size={18} />}</span>
            <div>
              <b>{perm === 'granted' ? 'Phone notifications are on' : perm === 'denied' ? 'Notifications are blocked' : perm === 'unsupported' ? 'In-app reminders only' : 'Get reminders as notifications'}</b>
              <div className="tiny faint">{perm === 'denied' ? (isNative ? 'Allow notifications for Nüdge in your phone settings.' : 'Allow notifications for this site in your browser settings.') : perm === 'granted' ? (isNative ? 'Delivered by your phone, even when Nüdge is closed.' : 'Shown when Nüdge is in the background. In-app banners when it is open.') : 'Otherwise reminders appear as banners while Nüdge is open.'}</div>
            </div>
          </div>
          <div className="row">
            {perm === 'default' && <Button size="sm" variant="primary" onClick={enable}>Turn on</Button>}
            <Button size="sm" onClick={test}><Send size={14} /> Test</Button>
          </div>
        </div>
        {!isNative && !window.isSecureContext && <div className="mt-12"><Notice tone="warn">Phone notifications need HTTPS (or localhost). Reminders will show inside the app.</Notice></div>}
      </section>

      <div className={cx('cols', !r.enabled && 'disabled-block')}>
        <div>
      <Link to="/routine" className="card link row between">
        <span className="row"><School size={16} style={{ color: 'var(--accent)' }} /><span><b className="small">Class days & routine</b><small className="tiny faint" style={{ display: 'block' }}>"Going to varsity?", class, water and bedtime reminders</small></span></span>
        <ChevronRight size={16} className="faint" />
      </Link>

      <div id="salah">
        <Group icon={<Moon size={16} style={{ color: 'var(--c-sleep)' }} />} title="Salah" sub="Prayer times worked out on your phone for your city. No location needed." on={sl.on} onToggle={v => setS({ on: v })}>
          <div className="rem-row"><span>City</span>
            <select className="input sm-input" value={sl.city} onChange={e => setS({ city: e.target.value })}>{[...CITIES].sort((a, b) => a.name.localeCompare(b.name)).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          </div>
          <div className="rem-row"><span>Asr time</span>
            <Segmented size="sm" value={sl.asr} onChange={v => setS({ asr: v })} options={[{ value: 'hanafi', label: 'Hanafi' }, { value: 'standard', label: 'Shafi\'i' }]} />
          </div>
          <div className="salah-times tiny num">{PRAYERS.map(p => <span key={p.id}><b>{p.name}</b> {fmtTime(fromMin(times[p.id]))}</span>)}</div>
          <div className="rem-row"><span>Prayer reminders</span><Switch checked={sl.remind} onChange={v => setS({ remind: v })} /></div>
          {sl.remind && <>
            <div className="rem-row"><span>Remind</span>
              <Segmented size="sm" value={sl.remindBefore} onChange={v => setS({ remindBefore: v })} options={[{ value: 0, label: 'At time' }, { value: 10, label: '10 min before' }, { value: 20, label: '20 min' }]} />
            </div>
            <div className="rem-row"><span>For</span>
              <div className="chips">{PRAYERS.map(p => (
                <button key={p.id} className={cx('chip', sl.prayers.includes(p.id) && 'on')} onClick={() => setS({ prayers: sl.prayers.includes(p.id) ? sl.prayers.filter(x => x !== p.id) : PRAYERS.map(q => q.id).filter(q => q === p.id || sl.prayers.includes(q)) })}>{p.name}</button>
              ))}</div>
            </div>
            <p className="tiny faint">Skipped if you've already marked that prayer. Prayer reminders still come during quiet hours.</p>
          </>}
          <div className="rem-row"><span>Tick off prayers on Today</span><Switch checked={sl.track} onChange={v => setS({ track: v })} /></div>
          <div className="rem-row"><span>Water after each prayer<small className="tiny faint" style={{ display: 'block' }}>Instead of every few hours</small></span><Switch checked={sl.anchorWater} onChange={v => setS({ anchorWater: v })} /></div>
          <div className="rem-row"><span>Walk after Asr<small className="tiny faint" style={{ display: 'block' }}>Activity reminder 20 min after Asr</small></span><Switch checked={sl.anchorWalk} onChange={v => setS({ anchorWalk: v })} /></div>
          <div className="rem-row"><span><Sparkles size={13} /> Ramadan mode<small className="tiny faint" style={{ display: 'block' }}>Sehri ({fmtTime(fromMin(times.fajr - 45))}) and Iftar reminders, water from Iftar to bedtime, no daytime meal reminders</small></span><Switch checked={sl.ramadan} onChange={v => setS({ ramadan: v })} /></div>
        </Group>
      </div>

          <Group icon={<Utensils size={16} style={{ color: 'var(--c-kcal)' }} />} title="Meals" sub={has('gastric') ? 'Times are set earlier for gastric problems' : 'Only if the meal isn\'t logged yet'} on={r.meals.on} onToggle={v => set(x => ({ ...x, meals: { ...x.meals, on: v } }))}>
              {(['breakfast', 'lunch', 'dinner'] as const).map(m => (
                <TimeRow key={m} label={m[0].toUpperCase() + m.slice(1)} value={r.meals[m]} onChange={v => set(x => ({ ...x, meals: { ...x.meals, [m]: v } }))} />
              ))}
          </Group>

          <Group icon={<Droplets size={16} style={{ color: 'var(--c-water)' }} />} title="Water" sub="Spread through the day" on={r.water.on} onToggle={v => set(x => ({ ...x, water: { ...x.water, on: v } }))}>
              <TimeRow label="From" value={r.water.start} onChange={v => set(x => ({ ...x, water: { ...x.water, start: v } }))} />
              <TimeRow label="Until" value={r.water.end} onChange={v => set(x => ({ ...x, water: { ...x.water, end: v } }))} />
              <div className="rem-row"><span>Every</span>
                <Segmented size="sm" value={r.water.everyMin} onChange={v => set(x => ({ ...x, water: { ...x.water, everyMin: v } }))} options={[{ value: 60, label: '1 h' }, { value: 90, label: '1½ h' }, { value: 120, label: '2 h' }, { value: 180, label: '3 h' }]} />
              </div>
              <div className="rem-row"><span>Only when I'm behind</span><Switch checked={r.water.onlyIfBehind} onChange={v => set(x => ({ ...x, water: { ...x.water, onlyIfBehind: v } }))} /></div>
          </Group>

          <Group icon={<Footprints size={16} style={{ color: 'var(--c-move)' }} />} title="Activity" sub="If you haven't reached your active minutes" on={r.activity.on} onToggle={v => set(x => ({ ...x, activity: { ...x.activity, on: v } }))}>
              <TimeRow label="Check at" value={r.activity.time} onChange={v => set(x => ({ ...x, activity: { ...x.activity, time: v } }))} />
          </Group>

          <Group icon={<Footprints size={16} style={{ color: 'var(--c-move)' }} />} title="Walk after meals" sub={has('diabetes') || has('prediabetes') ? 'Recommended for blood sugar control' : 'After lunch and dinner'} on={r.postMealWalk.on} onToggle={v => set(x => ({ ...x, postMealWalk: { ...x.postMealWalk, on: v } }))}>
              <div className="rem-row"><span>Remind me after</span>
                <Segmented size="sm" value={r.postMealWalk.delayMin} onChange={v => set(x => ({ ...x, postMealWalk: { ...x.postMealWalk, delayMin: v } }))} options={[{ value: 10, label: '10 min' }, { value: 20, label: '20 min' }, { value: 30, label: '30 min' }]} />
              </div>
          </Group>

          <Group icon={<Cookie size={16} style={{ color: 'var(--c-carbs)' }} />} title="Snack breaks" sub={has('gastric') ? 'Small, frequent meals help with acidity' : 'If you haven\'t eaten for 3 hours'} on={r.snacks.on} onToggle={v => set(x => ({ ...x, snacks: { ...x.snacks, on: v } }))}>
              {r.snacks.times.map((tm, i) => <TimeRow key={i} label={`Snack ${i + 1}`} value={tm} onChange={v => set(x => ({ ...x, snacks: { ...x.snacks, times: x.snacks.times.map((y, j) => (j === i ? v : y)) } }))} />)}
          </Group>
        </div>

        <div>
          <Group icon={<Receipt size={16} style={{ color: 'var(--c-money)' }} />} title="Payments & loans" sub="Bills, rent and instalments" on={r.payments.on} onToggle={v => set(x => ({ ...x, payments: { ...x.payments, on: v } }))}>
              <TimeRow label="Remind at" value={r.payments.time} onChange={v => set(x => ({ ...x, payments: { ...x.payments, time: v } }))} />
              <div className="rem-row"><span>Days before</span>
                <div className="chips">{[7, 3, 1, 0].map(d => (
                  <button key={d} className={cx('chip', r.payments.daysBefore.includes(d) && 'on')} onClick={() => set(x => ({ ...x, payments: { ...x.payments, daysBefore: x.payments.daysBefore.includes(d) ? x.payments.daysBefore.filter(y => y !== d) : [...x.payments.daysBefore, d] } }))}>{d === 0 ? 'On the day' : `${d}d`}</button>
                ))}</div>
              </div>
              <p className="tiny faint">Overdue items remind you every day until paid.</p>
          </Group>

          <Group icon={<Moon size={16} style={{ color: 'var(--c-sleep)' }} />} title="Bedtime" sub="30 minutes before, to wind down" on={r.sleep.on} onToggle={v => set(x => ({ ...x, sleep: { ...x.sleep, on: v } }))}>
              <TimeRow label="Bedtime" value={r.sleep.bedtime} onChange={v => set(x => ({ ...x, sleep: { ...x.sleep, bedtime: v } }))} />
          </Group>

          <Group icon={<Scale size={16} style={{ color: 'var(--c-sleep)' }} />} title="Weekly weigh-in" sub="Keeps your goals accurate" on={r.weighIn.on} onToggle={v => set(x => ({ ...x, weighIn: { ...x.weighIn, on: v } }))}>
              <div className="rem-row"><span>Day</span>
                <select className="input sm-input" value={r.weighIn.day} onChange={e => set(x => ({ ...x, weighIn: { ...x.weighIn, day: +e.target.value } }))}>{DAY_NAMES.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
              </div>
              <TimeRow label="Time" value={r.weighIn.time} onChange={v => set(x => ({ ...x, weighIn: { ...x.weighIn, time: v } }))} />
          </Group>

          <section className="card">
            <div className="card-head"><h3><Bell size={16} /> Quiet hours</h3><span className="sub">no reminders</span></div>
            <TimeRow label="From" value={r.quietStart} onChange={v => set(x => ({ ...x, quietStart: v }))} />
            <TimeRow label="Until" value={r.quietEnd} onChange={v => set(x => ({ ...x, quietEnd: v }))} />
          </section>

          <section className="card">
            <div className="card-head"><h3>Your own reminders</h3><span className="sub">medicine, study…</span></div>
            <div className="list">
              {r.custom.map(c => (
                <div key={c.id} className="custom-rem">
                  <div className="row between">
                    <b className="grow ellipsis">{c.title}</b>
                    <input type="time" className="input time-input" value={c.time} onChange={e => set(x => ({ ...x, custom: x.custom.map(y => (y.id === c.id ? { ...y, time: e.target.value } : y)) }))} />
                    <Switch checked={c.on} onChange={v => set(x => ({ ...x, custom: x.custom.map(y => (y.id === c.id ? { ...y, on: v } : y)) }))} />
                    <button className="icon-btn" aria-label="Delete" onClick={() => set(x => ({ ...x, custom: x.custom.filter(y => y.id !== c.id) }))}><Trash2 size={15} /></button>
                  </div>
                  <div className="days">{DAYS.map((d, i) => (
                    <button key={i} aria-label={DAY_NAMES[i]} className={cx(c.days.includes(i) && 'on')} onClick={() => set(x => ({ ...x, custom: x.custom.map(y => (y.id === c.id ? { ...y, days: y.days.includes(i) ? y.days.filter(z => z !== i) : [...y.days, i] } : y)) }))}>{d}</button>
                  ))}</div>
                </div>
              ))}
            </div>
            <form className="row mt-12" onSubmit={e => {
              e.preventDefault();
              if (!newTitle.trim()) return;
              set(x => ({ ...x, custom: [...x.custom, { id: uid(), title: newTitle.trim().slice(0, 60), time: newTime, days: [0, 1, 2, 3, 4, 5, 6], on: true }] }));
              setNewTitle('');
            }}>
              <TextInput value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="e.g. Take BP medicine" />
              <input type="time" className="input time-input" value={newTime} onChange={e => setNewTime(e.target.value)} aria-label="Time" />
              <Button type="submit" aria-label="Add reminder"><Plus size={16} /></Button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}

function Group({ icon, title, sub, on, onToggle, children }: { icon: ReactNode; title: string; sub: string; on: boolean; onToggle: (v: boolean) => void; children: ReactNode }) {
  return (
    <section className="card">
      <div className="card-head" style={{ marginBottom: on ? 10 : 0 }}>
        <div><h3>{icon} {title}</h3><div className="sub">{sub}</div></div>
        <Switch checked={on} onChange={onToggle} label={title} />
      </div>
      {on && <div className="rem-body">{children}</div>}
    </section>
  );
}

function TimeRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="rem-row">
      <span>{label}</span>
      <input type="time" className="input time-input" value={value} onChange={e => e.target.value && onChange(e.target.value)} />
    </div>
  );
}
