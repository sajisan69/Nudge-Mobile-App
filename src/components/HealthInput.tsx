import { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, X, Plus, Check, Users, Ban, ChevronDown } from 'lucide-react';
import { CONDITION, CONDITIONS, COMMON_CONDITIONS } from '../data/conditions';
import { recognize } from '../domain/recognize';
import type { BodyArea, ConditionEntry } from '../types';
import { BodyMap } from './BodyMap';
import { cx } from '../lib/util';

export interface HealthValue {
  conditions: ConditionEntry[];
  familyHistory: string[];
  healthNotes: string;
  bodyAreas: BodyArea[];
}

const shortName = (id: string) => CONDITION[id]?.name ?? id;

export function HealthInput({ value, onChange }: { value: HealthValue; onChange: (v: HealthValue) => void }) {
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);
  const rec = useMemo(() => recognize(value.healthNotes), [value.healthNotes]);
  const prevRec = useRef<string>('');

  // Keep recognized conditions, family history and body areas in sync with the text.
  useEffect(() => {
    const sig = JSON.stringify([rec.conditions.map(h => h.id + h.matched), rec.family.map(h => h.id), rec.areas.map(a => a.area), dismissed]);
    if (sig === prevRec.current) return;
    const first = prevRec.current === '';
    prevRec.current = sig;
    if (first) return; // only react to edits, so saved choices aren't overwritten when the form opens

    const picked = value.conditions.filter(c => c.source === 'picked');
    const pickedIds = new Set(picked.map(c => c.id));
    const recognized: ConditionEntry[] = rec.conditions
      .filter(h => !pickedIds.has(h.id) && !dismissed.includes(h.id))
      .map(h => ({ id: h.id, source: 'recognized', matched: h.matched }));
    const conditions = [...picked, ...recognized];

    const prevIds = new Set(value.conditions.map(c => c.id));
    const newAreas = [
      ...rec.areas.map(a => a.area),
      ...recognized.filter(c => !prevIds.has(c.id)).flatMap(c => CONDITION[c.id]?.areas ?? []),
    ];
    const bodyAreas = [...new Set([...value.bodyAreas, ...newAreas])];
    onChange({ ...value, conditions, bodyAreas, familyHistory: rec.family.map(h => h.id) });
  }, [rec, dismissed]); // eslint-disable-line react-hooks/exhaustive-deps

  const ids = new Set(value.conditions.map(c => c.id));
  const toggle = (id: string) => {
    if (ids.has(id)) {
      const entry = value.conditions.find(c => c.id === id);
      if (entry?.source === 'recognized') setDismissed(d => [...d, id]);
      onChange({ ...value, conditions: value.conditions.filter(c => c.id !== id) });
    } else {
      setDismissed(d => d.filter(x => x !== id));
      const areas = CONDITION[id]?.areas ?? [];
      onChange({ ...value, conditions: [...value.conditions, { id, source: 'picked' }], bodyAreas: [...new Set([...value.bodyAreas, ...areas])] });
    }
  };

  const groups = useMemo(() => {
    const g: Record<string, typeof CONDITIONS> = {};
    for (const c of CONDITIONS) (g[c.group] ||= []).push(c);
    return Object.entries(g);
  }, []);

  return (
    <div className="stack-lg">
      <div className="field">
        <span className="label">Describe your health in your own words <span className="hint">English, Banglish or বাংলা</span></span>
        <textarea
          className="input"
          rows={3}
          value={value.healthNotes}
          onChange={e => onChange({ ...value, healthNotes: e.target.value })}
          placeholder="e.g. I have sugar and high BP, komor betha for a year. Abba has heart disease. No gastric."
        />
      </div>

      {(value.conditions.length > 0 || rec.negated.length > 0 || rec.family.length > 0) && (
        <div className="recog">
          <div className="recog-head"><Sparkles size={15} /> Nüdge understood</div>
          {value.conditions.map(c => {
            const hit = rec.conditions.find(h => h.id === c.id);
            return (
              <div key={c.id} className="recog-row">
                <Check size={15} className="ok-ic" />
                <div className="grow">
                  <b>{shortName(c.id)}</b>
                  <div className="tiny faint">
                    {c.source === 'recognized' && c.matched ? <>from “{c.matched}”{hit?.fuzzy && ' (spelling corrected)'}</> : 'picked by you'}
                  </div>
                </div>
                <button type="button" className="icon-btn" aria-label={`Remove ${shortName(c.id)}`} onClick={() => toggle(c.id)}><X size={15} /></button>
              </div>
            );
          })}
          {rec.family.map(h => (
            <div key={'f' + h.id} className="recog-row family">
              <Users size={15} />
              <div className="grow"><b>Family history: {shortName(h.id)}</b><div className="tiny faint">Noted as a risk, not as your condition</div></div>
            </div>
          ))}
          {rec.negated.map(h => (
            <div key={'n' + h.id} className="recog-row negated">
              <Ban size={15} />
              <div className="grow"><b>{shortName(h.id)}</b><div className="tiny faint">Ignored. You said you don't have it (“{h.matched}”).</div></div>
            </div>
          ))}
        </div>
      )}

      <div className="field">
        <span className="label">Or tap to add <button type="button" className="link-btn" onClick={() => setShowAll(s => !s)}>{showAll ? 'Fewer' : 'All conditions'} <ChevronDown size={14} style={{ transform: showAll ? 'rotate(180deg)' : undefined }} /></button></span>
        {!showAll ? (
          <div className="chips">
            {COMMON_CONDITIONS.map(id => (
              <button key={id} type="button" className={cx('chip', ids.has(id) && 'on')} onClick={() => toggle(id)}>
                {ids.has(id) ? <Check size={14} /> : <Plus size={14} />}{CONDITION[id].name.split(' (')[0]}
              </button>
            ))}
          </div>
        ) : (
          <div className="stack">
            {groups.map(([group, list]) => (
              <div key={group} className="stack-sm">
                <div className="tiny faint bold">{group.toUpperCase()}</div>
                <div className="chips">
                  {list.map(c => (
                    <button key={c.id} type="button" className={cx('chip', ids.has(c.id) && 'on')} onClick={() => toggle(c.id)}>
                      {ids.has(c.id) ? <Check size={14} /> : <Plus size={14} />}{c.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="field">
        <span className="label">Where is the problem? <span className="hint">optional</span></span>
        <BodyMap value={value.bodyAreas} onChange={bodyAreas => onChange({ ...value, bodyAreas })} />
      </div>
    </div>
  );
}
