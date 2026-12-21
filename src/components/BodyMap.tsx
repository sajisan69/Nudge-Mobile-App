import { useState } from 'react';
import type { BodyArea } from '../types';
import { AREA_LABEL } from '../data/conditions';
import { Segmented } from './ui';
import { cx } from '../lib/util';

type Spot = { area: BodyArea; shape: 'c' | 'e'; x: number; y: number; r: number; ry?: number };

const SHARED: Spot[] = [
  { area: 'head', shape: 'c', x: 100, y: 40, r: 17 },
  { area: 'neck', shape: 'e', x: 100, y: 70, r: 10, ry: 7 },
  { area: 'shoulder', shape: 'c', x: 58, y: 88, r: 11 },
  { area: 'shoulder', shape: 'c', x: 142, y: 88, r: 11 },
  { area: 'arm', shape: 'c', x: 40, y: 140, r: 10 },
  { area: 'arm', shape: 'c', x: 160, y: 140, r: 10 },
  { area: 'wrist', shape: 'c', x: 28, y: 200, r: 10 },
  { area: 'wrist', shape: 'c', x: 172, y: 200, r: 10 },
  { area: 'hip', shape: 'e', x: 100, y: 212, r: 34, ry: 11 },
  { area: 'knee', shape: 'c', x: 81, y: 290, r: 11 },
  { area: 'knee', shape: 'c', x: 119, y: 290, r: 11 },
  { area: 'ankle', shape: 'c', x: 80, y: 362, r: 10 },
  { area: 'ankle', shape: 'c', x: 120, y: 362, r: 10 },
];
const FRONT: Spot[] = [...SHARED, { area: 'chest', shape: 'e', x: 100, y: 112, r: 28, ry: 17 }, { area: 'stomach', shape: 'e', x: 100, y: 165, r: 26, ry: 20 }];
const BACK: Spot[] = [...SHARED, { area: 'upper_back', shape: 'e', x: 100, y: 118, r: 30, ry: 22 }, { area: 'lower_back', shape: 'e', x: 100, y: 175, r: 26, ry: 17 }];

export function BodyMap({ value, onChange }: { value: BodyArea[]; onChange: (v: BodyArea[]) => void }) {
  const [side, setSide] = useState<'front' | 'back'>(value.some(a => a === 'upper_back' || a === 'lower_back') ? 'back' : 'front');
  const toggle = (a: BodyArea) => onChange(value.includes(a) ? value.filter(x => x !== a) : [...value, a]);
  const spots = side === 'front' ? FRONT : BACK;
  return (
    <div className="bodymap">
      <div className="bodymap-fig">
        <svg viewBox="0 0 200 390" role="group" aria-label={`Body, ${side} view`}>
          {/* silhouette */}
          <g className="silhouette">
            <circle cx="100" cy="40" r="24" />
            <rect x="91" y="60" width="18" height="18" rx="6" />
            <path d="M58 80 Q100 70 142 80 Q152 84 150 104 L142 196 Q100 214 58 196 L50 104 Q48 84 58 80 Z" />
            <rect x="31" y="82" width="18" height="118" rx="9" transform="rotate(9 40 82)" />
            <rect x="151" y="82" width="18" height="118" rx="9" transform="rotate(-9 160 82)" />
            <path d="M62 200 Q100 214 138 200 L134 360 Q122 372 108 362 L102 226 L98 226 L92 362 Q78 372 66 360 Z" />
          </g>
          {spots.map((s, i) => {
            const on = value.includes(s.area);
            const common = { className: cx('spot', on && 'on'), onClick: () => toggle(s.area), role: 'button', 'aria-pressed': on, 'aria-label': AREA_LABEL[s.area], tabIndex: 0, onKeyDown: (e: React.KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), toggle(s.area)) };
            return s.shape === 'c'
              ? <circle key={i} cx={s.x} cy={s.y} r={s.r} {...common} />
              : <ellipse key={i} cx={s.x} cy={s.y} rx={s.r} ry={s.ry} {...common} />;
          })}
        </svg>
        <div className="bodymap-side"><Segmented size="sm" value={side} onChange={setSide} options={[{ value: 'front', label: 'Front' }, { value: 'back', label: 'Back' }]} /></div>
      </div>
      <div className="bodymap-list">
        <div className="small muted">Tap where it hurts</div>
        <div className="chips">
          {value.length ? value.map(a => (
            <button key={a} type="button" className="chip on" onClick={() => toggle(a)}>{AREA_LABEL[a]} <span className="x">×</span></button>
          )) : <span className="small faint">Nothing selected</span>}
        </div>
      </div>
    </div>
  );
}
