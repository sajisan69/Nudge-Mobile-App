// Small shared helpers: dates as local YYYY-MM-DD keys, number formatting, ids.

const pad = (n: number) => String(n).padStart(2, '0');
export const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const todayKey = () => keyOf(new Date());
export const shiftKey = (k: string, n: number) => {
  const d = parseKey(k);
  d.setDate(d.getDate() + n);
  return keyOf(d);
};
export const daysBetween = (a: string, b: string) => Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 864e5);
export const lastNDays = (n: number, end = todayKey()) => Array.from({ length: n }, (_, i) => shiftKey(end, i - n + 1));

export function addMonths(k: string, n: number, day?: number) {
  const d = parseKey(k);
  const y = d.getFullYear(), m = d.getMonth() + n;
  const last = new Date(y, m + 1, 0).getDate();
  return keyOf(new Date(y, m, Math.min(day || d.getDate(), last)));
}

export const fmtDate = (k: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  parseKey(k).toLocaleDateString('en-GB', opts);

export function relDays(days: number) {
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return '1 day overdue';
  return days > 0 ? `in ${days} days` : `${-days} days overdue`;
}

export const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
export const fromMin = (m: number) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
export const fmtTime = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
};

/** A real YYYY-MM-DD date. */
export const isDateKey = (k: unknown): k is string => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && !Number.isNaN(Date.parse(k));

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const round = (v: number, step = 1) => Math.round(v / step) * step;
export const num = (v: unknown) => {
  const n = parseFloat(String(v));
  return Number.isFinite(n) ? n : 0;
};

export const money = (n: number) => '৳' + Math.round(n).toLocaleString('en-IN');
export const litres = (ml: number) => String(+(ml / 1000).toFixed(2));
export const int = (n: number) => Math.round(n).toLocaleString('en-US');
export const g1 = (n: number) => (n >= 10 ? Math.round(n) : +n.toFixed(1)).toString();
export const fmtQty = (q: number) => {
  const whole = Math.floor(q), frac = +(q - whole).toFixed(2);
  const f = frac === 0.5 ? '½' : frac === 0.25 ? '¼' : frac === 0.75 ? '¾' : frac ? String(frac).slice(1) : '';
  return whole ? `${whole}${f}` : f || '0';
};

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export const greeting = (h = new Date().getHours()) =>
  h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
