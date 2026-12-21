import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, Info, AlertTriangle, Bell, X } from 'lucide-react';

type Tone = 'ok' | 'info' | 'warn' | 'bell';
interface Toast { id: number; title: string; body?: string; tone: Tone; action?: { label: string; run: () => void } }
type Push = (t: Omit<Toast, 'id' | 'tone'> & { tone?: Tone }) => void;

const Ctx = createContext<Push>(() => {});
export const useToast = () => useContext(Ctx);

const ICON = { ok: CheckCircle2, info: Info, warn: AlertTriangle, bell: Bell };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const n = useRef(0);
  const dismiss = useCallback((id: number) => setList(l => l.filter(t => t.id !== id)), []);
  const push = useCallback<Push>(t => {
    const id = ++n.current;
    setList(l => [...l.slice(-2), { tone: 'ok', ...t, id }]);
    setTimeout(() => dismiss(id), t.action ? 7000 : 4500);
  }, [dismiss]);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {list.map(t => {
          const Icon = ICON[t.tone];
          return (
            <div key={t.id} className={`toast toast-${t.tone}`} role="status">
              <Icon size={18} className="toast-icon" />
              <div className="toast-text"><b>{t.title}</b>{t.body && <span>{t.body}</span>}</div>
              {t.action && <button className="toast-action" onClick={() => { t.action!.run(); dismiss(t.id); }}>{t.action.label}</button>}
              <button className="toast-x" aria-label="Dismiss" onClick={() => dismiss(t.id)}><X size={14} /></button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}
