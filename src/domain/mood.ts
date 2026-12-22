/*
 * "How are you right now?": pick a mood and what's behind it, and get a few things that help,
 * chosen from the rest of the day (sleep, water, food, exams, time of day).
 */
import type { DayLog, Goals, Settings } from '../types';
import { upcoming } from './study';
import { todayKey } from '../lib/util';

export const MOOD_FACES = [
  { label: 'Awful', emoji: '😣' },
  { label: 'Low', emoji: '😔' },
  { label: 'Okay', emoji: '😐' },
  { label: 'Good', emoji: '🙂' },
  { label: 'Great', emoji: '😄' },
];

/** What's behind the mood. Shown after picking a face; the first group fits low moods, the second good ones. */
export const FEELINGS_LOW = ['Stressed', 'Anxious', 'Tired', 'Sad', 'Lonely', 'Angry', 'Bored', 'Sick', 'Overthinking', 'Exam pressure', 'Money worry', 'Family issue'];
export const FEELINGS_GOOD = ['Calm', 'Happy', 'Motivated', 'Grateful', 'Productive', 'Excited', 'Tired'];

export type HelpAction = 'breathe' | 'water' | 'food' | 'activity' | 'meds' | 'note' | 'deen' | 'study' | 'sleep';
export interface Help { id: string; emoji: string; title: string; body: string; action?: HelpAction; cta?: string }

export interface MoodCtx { day: DayLog; goals: Goals; settings: Settings; now?: Date; recentLow: number }

export function suggestionsFor(mood: number, tags: string[], c: MoodCtx): { help: Help[]; support: boolean } {
  const now = c.now ?? new Date();
  const h = now.getHours() + now.getMinutes() / 60;
  const t = new Set(tags.map(x => x.toLowerCase()));
  const low = mood <= 1;
  const d = c.day;
  const out: (Help & { w: number })[] = [];
  const add = (w: number, x: Help) => { if (!out.some(o => o.id === x.id)) out.push({ ...x, w }); };

  const stressed = t.has('stressed') || t.has('anxious') || t.has('overthinking') || t.has('exam pressure');
  const tired = t.has('tired');
  const lastFood = Math.max(0, ...d.food.map(f => f.at));
  const hoursSinceFood = lastFood ? (now.getTime() - lastFood) / 36e5 : h - 7;
  const waterDue = c.goals.waterMl * Math.min(1, Math.max(0, (h - 7) / 15));
  const exams = upcoming(c.settings.study, todayKey()).filter(e => e.days <= 3);
  const deen = c.settings.salah.on;

  if (stressed || t.has('angry') || mood === 0)
    add(10, { id: 'breathe', emoji: '🫁', title: 'Breathe with me for one minute', body: 'Breathe in 4 seconds, hold 4, out 6. Slow breathing calms the heart and the mind in about a minute.', action: 'breathe', cta: 'Start' });
  if (t.has('angry'))
    add(9, { id: 'anger', emoji: '🧊', title: 'Step away before you reply', body: 'Leave the room, splash cold water on your face, and answer the message later. Anger fades in 20 minutes.' });
  if (d.waterMl < waterDue - 400 && h >= 9)
    add(low ? 8 : 6, { id: 'water', emoji: '💧', title: 'Drink a glass of water', body: `Only ${(d.waterMl / 1000).toFixed(1)} L so far. Even mild dehydration makes you tired, foggy and grumpy.`, action: 'water', cta: '+1 glass' });
  if (hoursSinceFood >= 4 && h >= 9 && h < 23)
    add(low || tired ? 8 : 5, { id: 'food', emoji: '🍌', title: 'Eat something small', body: `Nothing logged for ${Math.floor(hoursSinceFood)} hours. Low blood sugar feels like a bad mood: a banana with peanuts or a boiled egg helps fast.`, action: 'food', cta: 'Log food' });
  if (tired && (d.sleepH ?? 8) < 6 && h >= 12 && h < 16)
    add(9, { id: 'nap', emoji: '😴', title: 'Take a 20-minute nap', body: `You slept ${d.sleepH} h. Set an alarm for 20 minutes: longer naps make you groggy and hurt tonight's sleep.` });
  if ((tired || low) && h >= 22.5)
    add(9, { id: 'sleep', emoji: '🌙', title: 'Go to bed now', body: 'Everything feels heavier when you are tired. Phone on the other side of the room, lights off. Tomorrow will look better.', action: 'sleep' });
  if ((tired || low || t.has('bored') || t.has('sad')) && h >= 7 && h < 19.5)
    add(7, { id: 'walk', emoji: '🚶', title: '10-minute walk outside', body: 'Daylight and movement lift mood within minutes. Walk around the block or the campus, no phone.', action: 'activity', cta: 'Log walk' });
  if (t.has('lonely') || t.has('sad') || t.has('family issue') || mood === 0)
    add(8, { id: 'talk', emoji: '📞', title: 'Talk to someone for 5 minutes', body: 'Call Ammu, Abbu, a sibling or a close friend. You don’t have to explain everything: just hearing a familiar voice helps.' });
  if (deen && (stressed || low || t.has('sad')))
    add(7, { id: 'deen', emoji: '🤲', title: 'Wudu and two rakat, or a short dhikr', body: '“Verily, in the remembrance of Allah do hearts find rest.” (13:28). Even 33 × SubhanAllah slows the mind down.', action: 'deen', cta: 'Open Deen' });
  if (t.has('exam pressure') || (exams.length && (stressed || low)))
    add(8, { id: 'exam', emoji: '📚', title: exams.length ? `${exams[0].subject}: one small step` : 'One small study step', body: 'Don’t look at the whole syllabus. Pick one topic, study 25 minutes, then a 5-minute break. Starting is the hardest part.', action: 'study', cta: 'Start 25 min' });
  if (t.has('overthinking'))
    add(7, { id: 'write', emoji: '✍️', title: 'Write it down', body: 'Put the worry on paper (or in today’s note): what is it, and what is one thing you can do about it? Thoughts shrink once written.', action: 'note', cta: 'Write note' });
  if (t.has('money worry'))
    add(7, { id: 'money', emoji: '💳', title: 'Look at the actual numbers', body: 'Worry is bigger than numbers. Open Money, see what is due and when, and plan one payment at a time.' });
  if (t.has('sick'))
    add(9, { id: 'sick', emoji: '🤒', title: 'Rest and look after yourself', body: 'Drink water, eat something light, and log any medicine you take so you can show a doctor if it continues.', action: 'meds', cta: 'Log medicine' });
  if (t.has('bored'))
    add(5, { id: 'bored', emoji: '🎯', title: 'Do one 10-minute task', body: 'Clean your desk, reply to that message, or read 5 pages. A small finish beats an hour of scrolling.' });
  if (c.settings.smoke.on && stressed)
    add(6, { id: 'smoke', emoji: '🚭', title: 'Stress craving? Wait 10 minutes', body: 'A cigarette feels like it calms stress, but the craving itself passes in 5–10 minutes. Breathe or walk through it.' });
  if (d.screen && d.screen.min >= 300 && (tired || low))
    add(6, { id: 'screen', emoji: '📵', title: 'Phone break', body: `${Math.floor(d.screen.min / 60)} h on the phone today. Put it face down for 30 minutes; scrolling makes low moods lower.` });

  if (mood >= 3) {
    if (t.has('motivated') || t.has('productive') || t.has('excited'))
      add(8, { id: 'hard', emoji: '🚀', title: 'Use it on your hardest task', body: exams.length ? `Good energy: put it into ${exams[0].subject} now.` : 'Good energy is rare: start the thing you have been putting off.', action: exams.length ? 'study' : undefined, cta: exams.length ? 'Start 25 min' : undefined });
    add(6, { id: 'note-good', emoji: '🌟', title: 'Note what made today good', body: 'Write one line about it. On a bad day, reading it back helps more than you think.', action: 'note', cta: 'Write note' });
    if (t.has('grateful') || deen) add(4, { id: 'shukr', emoji: '🤲', title: 'Say Alhamdulillah', body: 'Gratitude makes good moods last longer.' });
    if (h >= 7 && h < 19) add(3, { id: 'move-good', emoji: '🏃', title: 'Good time for a walk or sport', body: 'Energy is high: a 30-minute walk or game adds to it.', action: 'activity', cta: 'Log activity' });
  }
  if (mood === 2 && !out.length)
    add(3, { id: 'okay', emoji: '☕', title: 'A small reset', body: 'Stand up, stretch, drink a glass of water, and look outside for a minute.', action: 'water', cta: '+1 glass' });

  const help = out.sort((a, b) => b.w - a.w).slice(0, 4).map(({ w: _w, ...x }) => x);
  return { help, support: mood === 0 || (low && c.recentLow >= 3) };
}

/** Low check-ins (or low daily moods) over the last few days, to notice a rough patch. */
export function recentLowCount(days: DayLog[]) {
  return days.reduce((n, d) => n + ((d.checkins?.length ? d.checkins.filter(c => c.mood <= 1).length : d.mood != null && d.mood <= 1 ? 1 : 0)), 0);
}
