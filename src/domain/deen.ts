/* Salah, tasbih and daan (sadaqah) records over a week or a month. */
import type { DayLog, PrayerId } from '../types';
import { keyOf, parseKey, shiftKey, todayKey } from '../lib/util';

export const PRAYER_IDS: PrayerId[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export interface TasbihDef { id: string; label: string; ar: string; target: number }
export const TASBIH: TasbihDef[] = [
  { id: 'subhanallah', label: 'SubhanAllah', ar: 'سُبْحَانَ ٱللَّٰهِ', target: 33 },
  { id: 'alhamdulillah', label: 'Alhamdulillah', ar: 'ٱلْحَمْدُ لِلَّٰهِ', target: 33 },
  { id: 'allahuakbar', label: 'Allahu Akbar', ar: 'ٱللَّٰهُ أَكْبَرُ', target: 34 },
  { id: 'astaghfirullah', label: 'Astaghfirullah', ar: 'أَسْتَغْفِرُ ٱللَّٰهَ', target: 100 },
  { id: 'kalima', label: 'La ilaha illallah', ar: 'لَا إِلَٰهَ إِلَّا ٱللَّٰهُ', target: 100 },
  { id: 'durood', label: 'Durood', ar: 'ٱللَّٰهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ', target: 100 },
];

export const DAAN_KINDS = ['Sadaqah', 'Zakat', 'Masjid / madrasa', 'Helped someone', 'Other'];

export type Span = 'week' | 'month';

/** Days of a week (Saturday to Friday, as in Bangladesh) or a calendar month; `offset` steps back. */
export function spanDays(span: Span, offset = 0, today = todayKey()): { keys: string[]; label: string } {
  if (span === 'week') {
    const t = parseKey(today);
    const back = (t.getDay() + 1) % 7; // days since Saturday
    const start = shiftKey(today, -back - offset * 7);
    const keys = Array.from({ length: 7 }, (_, i) => shiftKey(start, i));
    const f = (k: string) => parseKey(k).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    return { keys, label: offset === 0 ? 'This week' : offset === 1 ? 'Last week' : `${f(keys[0])} – ${f(keys[6])}` };
  }
  const t = parseKey(today);
  const first = new Date(t.getFullYear(), t.getMonth() - offset, 1);
  const n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const keys = Array.from({ length: n }, (_, i) => keyOf(new Date(first.getFullYear(), first.getMonth(), i + 1)));
  return { keys, label: offset === 0 ? 'This month' : first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) };
}

/** `from`: first day the user ticked any prayer; earlier days don't count against them. */
export function salahStats(days: DayLog[], today = todayKey(), from = today) {
  const past = days.filter(d => d.date <= today && d.date >= from);
  const per = Object.fromEntries(PRAYER_IDS.map(p => [p, past.filter(d => d.prayers?.includes(p)).length])) as Record<PrayerId, number>;
  const prayed = past.reduce((n, d) => n + (d.prayers?.length ?? 0), 0);
  return { per, prayed, possible: past.length * 5, fullDays: past.filter(d => (d.prayers?.length ?? 0) >= 5).length, days: past.length };
}

export function tasbihTotals(days: DayLog[]) {
  const out: Record<string, number> = {};
  for (const d of days) for (const [k, n] of Object.entries(d.dhikr ?? {})) out[k] = (out[k] ?? 0) + n;
  return out;
}

export function daanList(days: DayLog[]) {
  return days.flatMap(d => (d.daan ?? []).map(x => ({ ...x, date: d.date }))).sort((a, b) => b.at - a.at);
}
