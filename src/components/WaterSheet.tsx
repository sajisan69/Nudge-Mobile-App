import { useState } from 'react';
import { Droplets, Minus } from 'lucide-react';
import { Sheet, Button, Stepper, Bar } from './ui';
import { usePlan } from '../state/store';
import { litres } from '../lib/util';

/** How much water: a few sips up to a 1 L bottle, or any amount. */
export function WaterSheet({ date, onClose, onAdd }: { date: string; onClose: () => void; onAdd: (ml: number) => void }) {
  const store = usePlan();
  const glass = store.data.settings.glassMl;
  const day = store.getDay(date);
  const goal = store.goals.waterMl;
  const [custom, setCustom] = useState(glass);
  const opts: { label: string; sub: string; ml: number; fill: number }[] = [
    { label: 'A few sips', sub: '≈ 50 ml', ml: 50, fill: 0.15 },
    { label: '½ glass', sub: `${Math.round(glass / 2)} ml`, ml: Math.round(glass / 2), fill: 0.5 },
    { label: '1 glass', sub: `${glass} ml`, ml: glass, fill: 1 },
    { label: '2 glasses', sub: `${glass * 2} ml`, ml: glass * 2, fill: 1 },
    { label: 'Small bottle', sub: '500 ml', ml: 500, fill: 1 },
    { label: '1 L bottle', sub: '1,000 ml', ml: 1000, fill: 1 },
  ];
  const add = (ml: number) => { onAdd(ml); onClose(); };
  return (
    <Sheet title="How much water?" onClose={onClose}>
      <div>
        <div className="row between small"><b className="num">{litres(day.waterMl)} L</b><span className="faint num">goal {litres(goal)} L</span></div>
        <div className="mt-8"><Bar value={day.waterMl / goal} color="var(--c-water)" height={8} /></div>
      </div>
      <div className="water-grid">
        {opts.map(o => (
          <button key={o.label} className="water-opt" onClick={() => add(o.ml)}>
            <span className="wglass" style={{ ['--fill' as string]: o.fill }} />
            <b>{o.label}</b><small className="num">{o.sub}</small>
          </button>
        ))}
      </div>
      <div className="row between wrap">
        <Stepper value={custom} onChange={setCustom} step={50} min={50} max={3000} unit=" ml" />
        <Button variant="primary" onClick={() => add(custom)}><Droplets size={16} /> Add {custom} ml</Button>
      </div>
      {day.waterMl > 0 && (
        <Button variant="ghost" size="sm" onClick={() => add(-Math.min(day.waterMl, glass))}><Minus size={15} /> Remove 1 glass (logged by mistake)</Button>
      )}
    </Sheet>
  );
}
