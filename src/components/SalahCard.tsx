import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Moon, Check, ChevronRight } from 'lucide-react';
import { usePlan } from '../state/store';
import { PRAYERS, CITY, prayerTimes, nextPrayer, currentPrayer, type PrayerTimes } from '../domain/salah';
import { streak } from '../domain/stats';
import { cx, fmtTime, fromMin, parseKey, todayKey } from '../lib/util';
import type { PrayerId } from '../types';

const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

/** Today's five prayers with their times. Tap one to mark it prayed. */
export function SalahCard({ date }: { date: string }) {
  const store = usePlan();
  const s = store.data.settings.salah;
  const day = store.getDay(date);
  const [clock, setClock] = useState(nowMin);
  useEffect(() => { const id = setInterval(() => setClock(nowMin()), 60_000); return () => clearInterval(id); }, []);
  const tk = todayKey();
  const now = date === tk ? clock : date < tk ? 24 * 60 : -1; // a past day: every prayer is due
  const times: PrayerTimes = useMemo(() => prayerTimes(parseKey(date), s.city, s.asr), [date, s.city, s.asr]);
  const done = new Set(day.prayers ?? []);
  const next = nextPrayer(times, now);
  const cur = date === tk ? currentPrayer(times, now) : null;
  const st = streak(store.getDay, d => (d.prayers?.length ?? 0) >= 5);

  const toggle = (id: PrayerId) => store.updateDay(date, d => {
    const p = new Set(d.prayers ?? []);
    if (p.has(id)) p.delete(id); else p.add(id);
    return { ...d, prayers: PRAYERS.map(x => x.id).filter(x => p.has(x)) };
  });

  const left = next ? next.at - now : 0;
  return (
    <section className="card salah-card">
      <div className="card-head">
        <h3><Moon size={16} style={{ color: 'var(--c-sleep)' }} /> Salah</h3>
        <span className="sub">{s.ramadan && <>Sehri until {fmtTime(fromMin(times.fajr))} · Iftar {fmtTime(fromMin(times.maghrib))} · </>}{CITY[s.city]?.name}</span>
      </div>
      {next && (
        <div className="small muted mb-6">Next: <b style={{ color: 'var(--text)' }}>{PRAYERS.find(p => p.id === next.id)!.name}</b> at {fmtTime(fromMin(next.at))} · in {left >= 60 ? `${Math.floor(left / 60)} h ${left % 60} min` : `${left} min`}</div>
      )}
      {s.track && (
        <div className="salah-row">
          {PRAYERS.map(p => {
            const due = times[p.id] <= now;
            return (
              <button key={p.id} className={cx('salah-p', done.has(p.id) && 'on', cur === p.id && 'now', !due && 'later')} onClick={() => toggle(p.id)} aria-pressed={done.has(p.id)} aria-label={`${p.name} ${done.has(p.id) ? 'prayed' : 'not marked'}`}>
                <span className="salah-dot">{done.has(p.id) ? <Check size={14} /> : null}</span>
                <b>{p.name}</b>
                <small className="num">{fmtTime(fromMin(times[p.id]))}</small>
              </button>
            );
          })}
        </div>
      )}
      <div className="row between mt-6">
        <span className="tiny faint">{s.track ? `${done.size} of 5 today${st > 0 ? ` · all five for ${st} day${st === 1 ? '' : 's'}` : ''}` : `Sunrise ${fmtTime(fromMin(times.sunrise))}`}</span>
        <span className="row"><Link to="/reminders#salah" className="link-btn">Settings</Link><Link to="/deen" className="link-btn">Week & month <ChevronRight size={14} /></Link></span>
      </div>
    </section>
  );
}
