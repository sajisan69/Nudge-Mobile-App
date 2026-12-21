import { useEffect, useId, useState, type ReactNode, type InputHTMLAttributes, type ButtonHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { Minus, Plus, X, AlertTriangle, Info, CheckCircle2, OctagonAlert } from 'lucide-react';
import { clamp, cx } from '../lib/util';

/* ---------- Brand ---------- */
/** The Nüdge mark: same geometry as public/icon.svg. */
export function Logo({ size = 30 }: { size?: number }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 512 512" aria-hidden>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#22F0D5" />
          <stop offset="1" stopColor="#A033FF" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="118" fill={`url(#${id}g)`} />
      <g fill="none" stroke="#fff" strokeLinecap="round">
        <path d="M172.5 355.5V303.5a83 83 0 0 1 166 0V355.5" strokeWidth="79" />
        <g strokeWidth="18.5" strokeOpacity=".8">
          <path d="M382.3 174.7A48 48 0 0 1 422 220.3" />
          <path d="M400 142.1A84 84 0 0 1 456.7 207.4" />
        </g>
      </g>
      <circle cx="211" cy="139" r="29.5" fill="#fff" />
      <circle cx="300" cy="139" r="29.5" fill="#fff" />
    </svg>
  );
}

/** Icon + "Nüdge" in Nunito ExtraBold. */
export function Wordmark({ size = 30, className }: { size?: number; className?: string }) {
  return (
    <span className={cx('wordmark', className)} style={{ fontSize: size * 0.72 }}>
      <Logo size={size} />
      <span className="wordmark-text">Nüdge</span>
    </span>
  );
}

/** Shared gradient for SVG strokes (e.g. score ring): use stroke="url(#brand-grad)". */
export function BrandDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <defs>
        <linearGradient id="brand-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#22F0D5" />
          <stop offset="1" stopColor="#A033FF" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/* ---------- Buttons ---------- */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger'; size?: 'sm' | 'lg'; block?: boolean; loading?: boolean };
export function Button({ variant, size, block, loading, className, children, disabled, ...rest }: BtnProps) {
  return (
    <button className={cx('btn', variant, size, block && 'block', className)} disabled={disabled || loading} {...rest}>
      {loading && <span className="spinner" />}
      {children}
    </button>
  );
}

/* ---------- Progress ring (animates from 0 on mount) ---------- */
export function Ring({ value, size = 120, stroke = 10, color, children, over }: { value: number; size?: number; stroke?: number; color: string; children?: ReactNode; over?: boolean }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(clamp(value, 0, 1)));
    return () => cancelAnimationFrame(id);
  }, [value]);
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`}>
        <circle className="track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} />
        <circle className="bar" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} stroke={over ? 'var(--bad)' : color}
          strokeDasharray={c} strokeDashoffset={c * (1 - shown)} />
      </svg>
      {children && <div className="ring-center">{children}</div>}
    </div>
  );
}

export function Bar({ value, color, over, height = 6, marker }: { value: number; color: string; over?: boolean; height?: number; marker?: number }) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setW(clamp(value, 0, 1)));
    return () => cancelAnimationFrame(id);
  }, [value]);
  return (
    <div className={cx('bar-track', over && 'over')} style={{ height }}>
      <div className="bar-fill" style={{ width: `${w * 100}%`, background: color }} />
      {marker != null && <div className="marker" style={{ left: `${clamp(marker, 0, 1) * 100}%` }} />}
    </div>
  );
}

/** A labelled progress bar. For limits (sodium, sugar) the bar turns red when over. */
export function Metric({ name, color, value, goal, unit, limit }: { name: string; color: string; value: number; goal: number; unit: string; limit?: boolean }) {
  const over = limit ? value > goal : value > goal * 1.15;
  return (
    <div className="metric">
      <div className="metric-top">
        <span className="name"><span className="dot" style={{ background: color }} />{name}</span>
        <span className="val">{Math.round(value).toLocaleString()} <small>/ {Math.round(goal).toLocaleString()} {unit}{limit ? ' max' : ''}</small></span>
      </div>
      <Bar value={value / (goal || 1)} color={color} over={over} />
    </div>
  );
}

/* ---------- Sheet (bottom sheet on phones, dialog on larger screens) ---------- */
export function Sheet({ title, onClose, children, footer, icon }: { title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; icon?: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return createPortal(
    <div className="sheet-root">
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="sheet-head">
          {icon}
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Form controls ---------- */
export function Field({ label, hint, error, children }: { label?: ReactNode; hint?: ReactNode; error?: string; children: ReactNode }) {
  return (
    <label className="field">
      {label && <span className="label">{label}{hint && <span className="hint">{hint}</span>}</span>}
      {children}
      {error && <span className="field-err">{error}</span>}
    </label>
  );
}

export function TextInput({ suffix, icon, error, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { suffix?: string; icon?: ReactNode; error?: boolean }) {
  if (!suffix && !icon) return <input className={cx('input', error && 'err', className)} {...rest} />;
  return (
    <div className="input-wrap">
      {icon && <span className="prefix-icon">{icon}</span>}
      <input className={cx('input', error && 'err', className)} {...rest} />
      {suffix && <span className="suffix">{suffix}</span>}
    </div>
  );
}

export function Segmented<T extends string | number>({ value, options, onChange, size }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; size?: 'sm' }) {
  return (
    <div className={cx('segmented', size)} role="tablist">
      {options.map(o => (
        <button key={String(o.value)} type="button" role="tab" aria-selected={o.value === value} className={cx(o.value === value && 'on')} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <span className="switch">
      <input type="checkbox" checked={checked} aria-label={label} onChange={e => onChange(e.target.checked)} />
      <span />
    </span>
  );
}

export function Stepper({ value, onChange, step = 1, min = 0, max = 9999, format, unit }: { value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; format?: (v: number) => string; unit?: string }) {
  const set = (v: number) => onChange(clamp(Math.round(v / step) * step, min, max));
  return (
    <div className="stepper">
      <button type="button" aria-label="Decrease" disabled={value <= min} onClick={() => set(value - step)}><Minus size={16} /></button>
      <span className="val">{format ? format(value) : value}{unit && <small>{unit}</small>}</span>
      <button type="button" aria-label="Increase" disabled={value >= max} onClick={() => set(value + step)}><Plus size={16} /></button>
    </div>
  );
}

export function Option({ on, onClick, title, sub, right }: { on: boolean; onClick: () => void; title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <button type="button" className={cx('option', on && 'on')} onClick={onClick} aria-pressed={on}>
      <span className="radio" />
      <span className="grow"><b>{title}</b>{sub && <small>{sub}</small>}</span>
      {right}
    </button>
  );
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'bad' | 'ok'; children: ReactNode }) {
  const Icon = tone === 'warn' ? AlertTriangle : tone === 'bad' ? OctagonAlert : tone === 'ok' ? CheckCircle2 : Info;
  return <div className={cx('notice', tone)}><Icon size={16} /><div>{children}</div></div>;
}

export function Empty({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return <div className="empty">{icon}<div>{children}</div></div>;
}

/* ---------- Charts ---------- */
export interface BarDatum { key: string; label: string; value: number; today?: boolean; tip?: string }
export function BarChart({ data, goal, color, goalLabel, onPick, limit }: { data: BarDatum[]; goal?: number; color: string; goalLabel?: string; onPick?: (key: string) => void; limit?: boolean }) {
  const max = Math.max(goal ? goal * 1.2 : 0, ...data.map(d => d.value)) || 1;
  const cols = { gridTemplateColumns: `repeat(${data.length}, 1fr)` };
  const dense = data.length > 14;
  return (
    <div className="chart">
      <div className="chart-plot" style={cols}>
        {goal != null && <div className="chart-goal" style={{ bottom: `${(goal / max) * 100}%` }}>{goalLabel && <span>{goalLabel}</span>}</div>}
        {data.map((d, i) => {
          const bad = limit ? d.value > (goal ?? Infinity) : false;
          return (
            <div key={d.key} className="chart-col" onClick={() => onPick?.(d.key)}>
              <div className="b" style={{ height: `${(d.value / max) * 100}%`, background: d.value ? (bad ? 'var(--bad)' : color) : 'var(--track)', animationDelay: `${i * (dense ? 12 : 40)}ms`, width: dense ? '62%' : undefined }} />
              <span className="tip">{d.tip ?? Math.round(d.value)}</span>
            </div>
          );
        })}
      </div>
      <div className="chart-x" style={cols}>
        {data.map((d, i) => <span key={d.key} className={cx(d.today && 'today')}>{dense ? (i % 5 === 0 || d.today ? d.label : '') : d.label}</span>)}
      </div>
    </div>
  );
}

export function LineChart({ points, color, unit }: { points: { label: string; value: number }[]; color: string; unit: string }) {
  const gid = useId().replace(/:/g, '');
  if (points.length < 2) return null;
  const vals = points.map(p => p.value);
  const lo = Math.min(...vals) - 1, hi = Math.max(...vals) + 1;
  const W = 300, H = 120;
  const xy = points.map((p, i) => [(i / (points.length - 1)) * W, H - ((p.value - lo) / (hi - lo)) * H] as const);
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return (
    <div className="line-chart">
      <svg viewBox={`0 -10 ${W} ${H + 30}`} preserveAspectRatio="none">
        <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".25" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
        <path d={`${d} L${W},${H} L0,${H} Z`} fill={`url(#${gid})`} />
        <path d={d} fill="none" stroke={color} strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {xy.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" fill={color} vectorEffect="non-scaling-stroke" />)}
        <text x="0" y={H + 22} fontSize="11" fill="var(--text-3)">{points[0].label}</text>
        <text x={W} y={H + 22} fontSize="11" fill="var(--text-3)" textAnchor="end">{points.at(-1)!.label} · {points.at(-1)!.value} {unit}</text>
      </svg>
    </div>
  );
}
