import { headsUp } from './smoke';
import { CAMPUS_SMOKE, countdown, EXAM_LABEL, fmtMin, goalFor, studiedMin, upcoming } from './study';
import { campusWindow, firstClassTomorrow, hasRoutine, scheduledClassDay } from './routine';
import type { DayLog, Goals, Loan, MealId, Payment, Profile, ProgramSettings, ReminderSettings, SalahSettings, Settings, StudySettings, VarsitySettings } from '../types';
import { daysBetween, fmtDate, keyOf, money, toMin, litres } from '../lib/util';
import { SAVING_PLACE, savingStatus } from './savings';
const daysInMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
import { dueList } from './finance';
import { energy } from './plan';
import { minToHHMM, PRAYER_NAME, prayerTimes } from './salah';
import { programOn } from './program';
import { ACTIVITY, kcalPerMin } from '../data/activities';
import { stepsFor } from './plan';

export function defaultReminders(p?: Profile | null): ReminderSettings {
  const has = (id: string) => !!p?.conditions.some(c => c.id === id);
  const gastric = has('gastric'), diabetic = has('diabetes') || has('prediabetes');
  return {
    enabled: true,
    quietStart: '23:30',
    quietEnd: '07:00',
    meals: { on: true, breakfast: gastric ? '09:00' : '09:30', lunch: gastric ? '13:30' : '14:00', dinner: gastric ? '21:00' : '21:30' },
    water: { on: true, start: '09:00', end: '21:00', everyMin: 120, onlyIfBehind: true },
    activity: { on: true, time: '18:00' },
    postMealWalk: { on: diabetic, delayMin: 20 },
    snacks: { on: gastric || diabetic, times: ['11:30', '17:00'] },
    sleep: { on: false, bedtime: '23:00' },
    weighIn: { on: true, day: 5, time: '08:30' },
    payments: { on: true, time: '10:00', daysBefore: [3, 1, 0] },
    custom: [],
  };
}

export interface Notice { key: string; title: string; body: string; url: string }

interface Ctx {
  profile: Profile; goals: Goals; day: DayLog; payments: Payment[]; loans: Loan[]; glassMl: number;
  salah: SalahSettings; program: ProgramSettings | null; plannedMin: number;
  /** Cigarettes: today's limit and the user's usual smoking times (minutes after midnight). */
  smoke?: { on: boolean; remind: boolean; limit: number; usual: number[] };
  varsity?: VarsitySettings;
  study?: StudySettings;
  /** A ready meal idea per meal, e.g. "1 plate rice + rui jhol + shak (~550 kcal)". */
  mealIdeas?: Partial<Record<MealId, string>>;
  /** All settings: the class routine decides class days, campus hours and class reminders. */
  settings?: Settings;
}

const inWindow = (now: number, t: number, len = 60) => now >= t && now < t + len;
const fmt12 = (m: number) => { const [h, mm] = minToHHMM(m).split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
function inQuiet(now: number, s: string, e: string) {
  const a = toMin(s), b = toMin(e);
  return a < b ? now >= a && now < b : now >= a || now < b;
}

/** Returns reminders that should fire right now. The caller remembers which keys already fired. */
export function dueNotices(r: ReminderSettings, ctx: Ctx, date = new Date()): Notice[] {
  if (!r.enabled) return [];
  const now = date.getHours() * 60 + date.getMinutes();
  const k = keyOf(date), d = ctx.day, g = ctx.goals, out: Notice[] = [];
  const s = ctx.salah;
  const t = s.on ? prayerTimes(date, s.city, s.asr) : null;
  const ramadan = !!t && s.ramadan;

  // Salah, Sehri and Iftar come first: they ignore quiet hours (Fajr and Sehri are early).
  if (t && s.remind) {
    for (const id of s.prayers) {
      const at = t[id] - s.remindBefore;
      if (!inWindow(now, at, 20) || d.prayers?.includes(id)) continue;
      out.push({
        key: `${k}:salah:${id}`,
        title: s.remindBefore ? `${PRAYER_NAME[id]} in ${s.remindBefore} min` : `Time for ${PRAYER_NAME[id]}`,
        body: `${PRAYER_NAME[id]} at ${fmt12(t[id])}.${id === 'fajr' ? ' Drink a glass of water after Salah to start the day.' : ''}`,
        url: '/',
      });
    }
  }
  if (ramadan) {
    if (inWindow(now, t.fajr - 45, 40))
      out.push({ key: `${k}:sehri`, title: `Sehri ends at ${fmt12(t.fajr)}`, body: 'Eat something with protein (egg, dal, doi) and drink 2 glasses of water. Avoid very salty or fried food: it makes the fast harder.', url: '/diary' });
    if (inWindow(now, t.maghrib - 10, 20))
      out.push({ key: `${k}:iftar`, title: `Iftar at ${fmt12(t.maghrib)}`, body: 'Break your fast with water and dates, then eat slowly. Keep fried items like beguni and piyaju small.', url: '/diary' });
  }

  // The night before a class day: when to be in bed to get enough sleep.
  const S = ctx.settings;
  if (S?.routine.bedNudge) {
    const f = firstClassTomorrow(S, k);
    if (f) {
      const wake = toMin(f.start) - 60;
      const bed = wake - Math.round(g.sleepH * 60); // may be negative: after midnight
      const at = Math.min((bed < 0 ? bed + 1440 : bed) - 30, 23 * 60 + 30);
      if (at >= 19 * 60 && inWindow(now, at, 30))
        out.push({ key: `${k}:bed`, title: `First class at ${fmt12(toMin(f.start))} tomorrow`, body: `Be in bed by ${fmt12((bed + 1440) % 1440)} for ${g.sleepH} h of sleep. Put the phone on charge away from the bed.`, url: '/sleep' });
    }
  }

  if (inQuiet(now, r.quietStart, r.quietEnd)) return out;

  // Cigarettes: check in when a "wait it out" pause ends, and warn before usual smoking times once the limit is used.
  const sm = ctx.smoke;
  if (sm?.on) {
    if (d.urgeAt && date.getTime() >= d.urgeAt && date.getTime() < d.urgeAt + 20 * 60000)
      out.push({ key: `${k}:urge:${d.urgeAt}`, title: 'Craving gone?', body: 'You waited it out. Tap to mark it beaten, or open Nüdge if it\'s still strong.', url: '/?smoke=1' });
    const n = d.cigs?.length ?? 0;
    if (sm.remind && n >= sm.limit) {
      for (const u of sm.usual) {
        if (!inWindow(now, u - 10, 15)) continue;
        const h = headsUp(sm.limit, n);
        out.push({ key: `${k}:smoke:${u}`, title: h.title, body: h.body, url: '/?smoke=1' });
      }
    }
  }

  const gastric = ctx.profile.conditions.some(c => c.id === 'gastric');
  const logged = new Set(d.food.map(f => f.meal));

  if (r.meals.on && !ramadan) {
    for (const meal of ['breakfast', 'lunch', 'dinner'] as const) {
      if (!inWindow(now, toMin(r.meals[meal]), 90) || logged.has(meal) || d.skipped.includes(meal)) continue;
      const idea = ctx.mealIdeas?.[meal];
      out.push({ key: `${k}:meal:${meal}`, title: `Have you had ${meal}?`, body: `${idea ? `Try: ${idea}. ` : ''}${gastric ? 'An empty stomach sets off acidity.' : 'Log it to keep your plan accurate.'}`, url: '/diary' });
    }
  }

  if (r.water.on && d.waterMl < g.waterMl) {
    // In Ramadan water only counts between Iftar and bedtime.
    const ws = ramadan ? t.maghrib : toMin(r.water.start), we = ramadan ? Math.max(t.maghrib + 60, toMin(r.quietStart) - 15) : toMin(r.water.end);
    const expected = g.waterMl * Math.min(1, Math.max(0, now - ws) / Math.max(1, we - ws));
    const behind = d.waterMl < expected - ctx.glassMl / 2;
    const title = `You've had ${litres(d.waterMl)} L of water`;
    if (t && s.anchorWater) {
      // Just after each prayer: wudu and Salah are an easy moment to remember a glass.
      for (const id of ramadan ? (['maghrib', 'isha'] as const) : (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const)) {
        if (inWindow(now, t[id] + 15, 45) && (!r.water.onlyIfBehind || behind))
          out.push({ key: `${k}:water:after:${id}`, title, body: `A glass of water after ${PRAYER_NAME[id]}. Today's goal is ${litres(g.waterMl)} L.`, url: '/diary' });
      }
    } else if (now >= ws && now <= we) {
      // One reminder per time slot (e.g. every 2 h from the start time).
      const every = Math.max(30, r.water.everyMin);
      const slot = ws + Math.floor((now - ws) / every) * every;
      if (!r.water.onlyIfBehind || behind)
        out.push({ key: `${k}:water:${slot}`, title, body: `Drink a glass now. Today's goal is ${litres(g.waterMl)} L.`, url: '/diary' });
    }
  }

  const en = energy(ctx.profile, g, d, ctx.plannedMin);
  const prog = programOn(ctx.program, k);
  const session = prog?.state === 'active' ? prog.session : null;
  const walkAt = t && s.anchorWalk ? t.asr + 20 : toMin(r.activity.time);
  if (session && ctx.program?.remind) {
    // A program replaces the general "move more" reminder.
    const at = t && s.anchorWalk ? walkAt : toMin(ctx.program.time);
    if (inWindow(now, at) && en.activeMin < session.min)
      out.push({ key: `${k}:program`, title: `Today: ${session.min} min ${ACTIVITY[session.act]?.name.toLowerCase() ?? 'activity'}`, body: `Week ${prog!.week}, day ${prog!.day} of ${prog!.program.name}.${session.note ? ' ' + session.note : ''}`, url: '/plan/food' });
  } else if (!prog || prog.state !== 'active') {
    if (r.activity.on && inWindow(now, walkAt) && en.plannedLeftMin > 0)
      out.push({ key: `${k}:move`, title: en.activeMin ? `${en.plannedLeftMin} active minutes left` : 'You haven\'t moved much today', body: `A ${Math.min(en.plannedLeftMin, 30)}-minute walk ${t && s.anchorWalk ? 'after Asr ' : ''}now gets you close to your goal.`, url: '/plan/food' });
  }
  // Right after a meal that puts the day over budget: how to balance it, and a lighter next meal.
  const kg = ctx.profile.weightKg;
  const walkMinFor = (kcal: number) => Math.round(kcal / kcalPerMin(ACTIVITY.walk_brisk.met, kg) / 5) * 5;
  if (en.remaining < -100) {
    const meals = ['breakfast', 'lunch', 'snacks', 'dinner'] as const;
    const lastMeal = meals.filter(m => d.food.some(f => f.meal === m)).sort((a, b) => Math.max(...d.food.filter(f => f.meal === b).map(f => f.at)) - Math.max(...d.food.filter(f => f.meal === a).map(f => f.at)))[0];
    const lastAt = Math.max(...d.food.map(f => f.at));
    const mins = (date.getTime() - lastAt) / 60000;
    if (lastMeal && mins >= 5 && mins < 45) {
      const over = Math.round(-en.remaining);
      const nextMeal = (['breakfast', 'lunch', 'dinner'] as const).find(m => !logged.has(m) && !d.skipped.includes(m) && meals.indexOf(m) > meals.indexOf(lastMeal));
      const idea = nextMeal && ctx.mealIdeas?.[nextMeal];
      out.push({
        key: `${k}:over:${lastMeal}`,
        title: `${lastMeal[0].toUpperCase() + lastMeal.slice(1)} put you ${over} kcal over`,
        body: walkMinFor(over) <= 60
          ? `Balance it with a ${walkMinFor(over)}-min brisk walk (about ${stepsFor(over, kg).toLocaleString()} steps).${idea ? ` Keep ${nextMeal} light: ${idea}.` : ''}`
          : `A 45-min brisk walk (about ${stepsFor(kcalPerMin(ACTIVITY.walk_brisk.met, kg) * 45, kg).toLocaleString()} steps) burns ~${Math.round(kcalPerMin(ACTIVITY.walk_brisk.met, kg) * 45)} kcal; eat lighter for the rest of the day${idea ? `: ${nextMeal}, ${idea}` : ''}. Don't skip meals.`,
        url: '/plan/food',
      });
    }
  }

  if (r.postMealWalk.on) {
    for (const meal of ramadan ? (['dinner'] as const) : (['lunch', 'dinner'] as const)) {
      const times = d.food.filter(f => f.meal === meal).map(f => f.at);
      if (!times.length) continue;
      const mins = (date.getTime() - Math.max(...times)) / 60000;
      if (mins >= r.postMealWalk.delayMin && mins < r.postMealWalk.delayMin + 40)
        out.push({ key: `${k}:pmw:${meal}`, title: 'Time for a short walk', body: en.remaining < -100 ? `You're ${Math.round(-en.remaining)} kcal over: a ${Math.min(60, walkMinFor(-en.remaining))}-minute walk now is the easiest fix.` : 'A 10–15 minute walk after eating helps keep blood sugar steady.', url: '/plan/food' });
    }
  }

  // Varsity: ask before the first class, remind before each class, water and fewer cigarettes on campus.
  if (S) {
    const v = S.varsity;
    const w = campusWindow(S, d, date);
    const soon = (subject: string) => upcoming(S.study, k).find(e => e.days <= 3 && e.subject.toLowerCase() === subject.toLowerCase());
    if (w && d.campus == null && inWindow(now, toMin(w.ask), 90)) {
      const first = w.classes[0];
      const ex = upcoming(S.study, k).filter(e => e.days <= 1)[0];
      out.push({ key: `${k}:campus:ask`, title: 'Going to varsity today?',
        body: `${first ? `${w.classes.length} class${w.classes.length > 1 ? 'es' : ''}, first ${first.subject} at ${fmt12(toMin(first.start))}. ` : ''}${ex ? `${ex.subject} ${EXAM_LABEL[ex.kind].toLowerCase()} ${countdown(ex.days)}. ` : ''}Tap for yes: water and smoke reminders on campus.`, url: '/?campus=1' });
    }
    if (w && S.routine.remindBefore > 0 && d.campus !== 'off') {
      for (const c of w.classes) {
        if (!inWindow(now, toMin(c.start) - S.routine.remindBefore, 15)) continue;
        const ex = soon(c.subject);
        out.push({ key: `${k}:class:${c.id}`, title: `${c.subject} at ${fmt12(toMin(c.start))}${c.room ? ` · ${c.room}` : ''}`,
          body: ex ? `${EXAM_LABEL[ex.kind]} ${countdown(ex.days)}: ask about anything you're stuck on.` : d.waterMl < g.waterMl / 2 ? 'Drink a glass of water before you go in.' : 'Phone on silent.', url: '/' });
      }
    }
    if (w && d.campus === 'on' && now >= toMin(w.start) && now < toMin(w.end)) {
      const since = now - toMin(w.start);
      if (v.waterEvery > 0 && since >= v.waterEvery / 2 && d.waterMl < g.waterMl) {
        const slot = Math.floor(since / v.waterEvery);
        out.push({ key: `${k}:campus:water:${slot}`, title: 'Water break', body: `Classes make you forget: drink a glass. ${litres(d.waterMl)} of ${litres(g.waterMl)} L so far.`, url: '/' });
      }
      if (v.smokeEvery > 0 && ctx.smoke?.on && since >= v.smokeEvery) {
        const slot = Math.floor(since / v.smokeEvery);
        out.push({ key: `${k}:campus:smoke:${slot}`, title: `${d.cigs?.length ?? 0} of ${ctx.smoke.limit} cigarettes today`, body: CAMPUS_SMOKE[slot % CAMPUS_SMOKE.length], url: '/?smoke=1' });
      }
    }
    // Days without classes: ask if it's an off day, so the day gets a plan.
    if (!w && S.routine.askOff && d.dayType == null && (hasRoutine(S) || v.on) && !scheduledClassDay(S, date) && inWindow(now, toMin(S.routine.askOffTime), 120))
      out.push({ key: `${k}:offday`, title: 'No classes today. Is it your off day?', body: 'Tap and Nüdge plans it: study blocks, a walk and an early night.', url: '/' });
  }

  // Savings: the saving reminder, only while this period's saving isn't done.
  for (const sg of ctx.settings?.savings ?? []) {
    if (sg.done || !sg.remind || k < sg.start || k > sg.deadline || !inWindow(now, toMin(sg.remindTime))) continue;
    const due = sg.freq === 'daily' || (sg.freq === 'weekly' ? daysBetween(sg.start, k) % 7 === 6 || k === sg.deadline : daysInMonth(date) - date.getDate() < 3 || k === sg.deadline);
    const st = savingStatus(sg, k);
    if (due && !st.doneNow && st.per > 0)
      out.push({ key: `${k}:saving:${sg.id}`, title: `Save ${money(st.per - Math.max(0, st.thisPeriod))} for ${sg.title}`,
        body: `${money(st.saved)} of ${money(sg.target)} saved, ${st.daysLeft} day${st.daysLeft > 1 ? 's' : ''} left. Put it aside now${sg.place === 'cash' ? '' : ` (${SAVING_PLACE[sg.place]})`}.`, url: '/goals' });
  }

  // Mood check-in: at the chosen times, unless the user checked in during the last 2 hours.
  const mcs = ctx.settings?.moodCheck;
  if (mcs?.remind) {
    const lastAt = Math.max(0, ...(d.checkins ?? []).map(c => c.at));
    for (const t of mcs.times) if (inWindow(now, toMin(t)) && date.getTime() - lastAt > 2 * 36e5)
      out.push({ key: `${k}:mood:${t}`, title: 'How are you feeling right now?', body: 'One tap. Nüdge suggests something small that helps.', url: '/?mood=1' });
  }

  // Study: exams 3 days and 1 day before (at the study reminder time) and on the morning; daily goal check.
  const st = ctx.study;
  if (st?.remind) {
    const rt = toMin(st.remindTime);
    for (const e of upcoming(st, k)) {
      if ((e.days === 3 || e.days === 1) && inWindow(now, rt))
        out.push({ key: `${k}:exam:${e.id}:${e.days}`, title: `${e.subject} ${EXAM_LABEL[e.kind].toLowerCase()} ${countdown(e.days)}`, body: `${fmtDate(e.date, { weekday: 'long', day: 'numeric', month: 'short' })}${e.note ? ` · ${e.note}` : ''}. Revise tonight; sleep well the night before.`, url: '/study' });
      if (e.days === 0 && inWindow(now, Math.min(toMin('07:30'), e.time ? toMin(e.time) - 90 : 24 * 60), 60))
        out.push({ key: `${k}:exam:${e.id}:0`, title: `${e.subject} ${EXAM_LABEL[e.kind].toLowerCase()} today${e.time ? ` at ${fmt12(toMin(e.time))}` : ''}`, body: 'Eat a proper breakfast and take water. You\'ve got this.', url: '/study' });
    }
    const goal = goalFor(st, k), done = studiedMin(d);
    if (done < goal && inWindow(now, rt + 30)) {
      const nx = upcoming(st, k).find(e => e.days > 0 || (e.time != null && toMin(e.time) > now));
      out.push({ key: `${k}:study`, title: `${fmtMin(goal - done)} of study left today`, body: nx ? `Next: ${nx.subject} ${EXAM_LABEL[nx.kind].toLowerCase()} ${countdown(nx.days)}.` : 'Even 25 focused minutes counts.', url: '/study' });
    }
  }

  if (r.snacks.on && !ramadan) {
    const last = Math.max(0, ...d.food.map(f => f.at));
    for (const t of r.snacks.times) {
      if (inWindow(now, toMin(t)) && date.getTime() - last > 3 * 3600e3)
        out.push({ key: `${k}:snack:${t}`, title: 'Time for a light snack', body: 'Muri, a banana or plain biscuits keep your stomach settled.', url: '/diary' });
    }
  }

  if (r.sleep.on && inWindow(now, toMin(r.sleep.bedtime) - 30, 30))
    out.push({ key: `${k}:sleep`, title: 'Wind down for bed', body: `Put the phone away soon. You're aiming for ${g.sleepH} hours tonight.`, url: '/' });

  if (r.weighIn.on && date.getDay() === r.weighIn.day && inWindow(now, toMin(r.weighIn.time), 180) && d.weightKg == null)
    out.push({ key: `${k}:weigh`, title: 'Weekly weigh-in', body: 'Log your weight so your goals stay accurate.', url: '/diary' });

  if (r.payments.on && now >= toMin(r.payments.time)) {
    for (const x of dueList(ctx.payments, ctx.loans, k)) {
      if (x.days >= 0 && !r.payments.daysBefore.includes(x.days)) continue;
      out.push({
        key: `${k}:pay:${x.id}:${x.due}`,
        title: x.days < 0 ? `Overdue: ${x.name}` : x.days === 0 ? `${x.name} is due today` : `${x.name} is due in ${x.days} day${x.days > 1 ? 's' : ''}`,
        body: `${money(x.amount)} · ${fmtDate(x.due)}`, url: '/money',
      });
    }
  }

  for (const c of r.custom) {
    if (c.on && c.days.includes(date.getDay()) && inWindow(now, toMin(c.time), 30))
      out.push({ key: `${k}:custom:${c.id}`, title: c.title, body: 'Your reminder from Nüdge', url: '/' });
  }
  return out;
}
