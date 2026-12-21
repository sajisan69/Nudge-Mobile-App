import { Link } from 'react-router-dom';
import { Utensils, CalendarDays, GraduationCap, Moon, Wallet, Target, LineChart, Bell, NotebookPen, Lightbulb, Sparkles, ChevronRight, Smartphone } from 'lucide-react';
import { usePlan } from '../../state/store';
import { energy } from '../../domain/plan';
import { classesOn, hasRoutine } from '../../domain/routine';
import { fmtMin, goalFor, studiedMin, upcoming, countdown, EXAM_LABEL } from '../../domain/study';
import { dueList } from '../../domain/finance';
import { fmtH } from '../../domain/tips';
import { int, todayKey } from '../../lib/util';

/** Plan: one place for everything that isn't today's quick logging. */
export function PlanHub() {
  const store = usePlan();
  const s = store.data.settings;
  const t = todayKey();
  const day = store.getDay(t);
  const e = energy(store.profile, store.goals, day, store.plannedMin(t));
  const cls = classesOn(s, new Date().getDay());
  const exam = upcoming(s.study, t)[0];
  const dues = dueList(store.data.payments, store.data.loans).filter(d => d.days <= 7);
  const prayed = day.prayers?.length ?? 0;
  const p = store.profile;
  const target = p.goal.targetKg;

  const tiles = [
    { to: '/plan/food', icon: Utensils, color: 'var(--c-kcal)', title: 'Meals & burn', sub: e.remaining >= 0 ? `${int(e.remaining)} kcal left today` : `${int(-e.remaining)} kcal over: see how to balance` },
    { to: '/routine', icon: CalendarDays, color: 'var(--accent)', title: 'Class routine', sub: hasRoutine(s) ? (cls.length ? `${cls.length} class${cls.length > 1 ? 'es' : ''} today, first ${cls[0].subject}` : 'No classes today') : 'Add your routine and exam dates' },
    { to: '/study', icon: GraduationCap, color: 'var(--accent)', title: 'Study', sub: `${fmtMin(studiedMin(day))} of ${fmtMin(goalFor(s.study, t))}${exam ? ` · ${exam.subject} ${EXAM_LABEL[exam.kind].toLowerCase()} ${countdown(exam.days)}` : ''}` },
    { to: '/sleep', icon: Smartphone, color: 'var(--c-sleep)', title: 'Sleep & screen', sub: `${day.sleepH ? `Slept ${fmtH(day.sleepH)}` : 'Sleep not logged'}${day.screen ? ` · ${fmtMin(day.screen.min)} on phone` : ''}` },
    { to: '/deen', icon: Moon, color: 'var(--c-sleep)', title: 'Deen', sub: s.salah.on ? `${prayed} of 5 prayers today` : 'Salah, tasbih and daan' },
    { to: '/money', icon: Wallet, color: 'var(--c-money)', title: 'Money', sub: dues.length ? `${dues.length} due this week` : 'Bills and loans' },
    { to: '/goals', icon: Target, color: 'var(--c-protein)', title: 'Goals', sub: (store.data.settings.savings.some(g => !g.done) ? `${store.data.settings.savings.filter(g => !g.done).length} saving · ` : '') + (target ? `${p.weightKg} → ${target} kg` : `${int(store.goals.kcal)} kcal a day`) },
    { to: '/insights', icon: LineChart, color: 'var(--c-move)', title: 'Insights', sub: 'Trends, body changes and patterns' },
    { to: '/diary', icon: NotebookPen, color: 'var(--text-2)', title: 'Diary', sub: 'Any day, past or today' },
    { to: '/reminders', icon: Bell, color: 'var(--c-water)', title: 'Reminders', sub: s.reminders.enabled ? 'On' : 'Off' },
  ];

  return (
    <div className="page">
      <header className="page-head">
        <div><div className="eyebrow">Plan</div><h1>Your plan</h1></div>
      </header>

      {!hasRoutine(s) && (
        <Link to="/routine" className="card link hub-hint">
          <Sparkles size={18} className="accent-ic" />
          <span className="grow small"><b>Start here:</b> add your class routine. Nüdge then knows your class and off days and plans each one.</span>
          <ChevronRight size={16} className="faint" />
        </Link>
      )}

      <Link to="/tips" className="card link hub-tips">
        <span className="hub-ic" style={{ color: 'var(--warn)' }}><Lightbulb size={22} /></span>
        <span className="grow"><b>Tips for you</b><small>From your own logs: sleep, screen, food, smoking, study</small></span>
        <ChevronRight size={18} className="faint" />
      </Link>

      <div className="hub-grid">
        {tiles.map(x => (
          <Link key={x.to} to={x.to} className="hub-tile">
            <span className="hub-ic" style={{ color: x.color }}><x.icon size={21} /></span>
            <b>{x.title}</b>
            <small>{x.sub}</small>
          </Link>
        ))}
      </div>

    </div>
  );
}
