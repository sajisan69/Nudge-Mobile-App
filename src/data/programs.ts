/*
 * Exercise programs that start on a day the user picks. Each week is 7 days counted from the start day,
 * so "rest" days fall wherever the user's own week makes them fall.
 * Sessions build up slowly (about +10% a week), which is the usual safe progression for beginners.
 */

export interface ProgramDay { act: string; min: number; note?: string }
export interface Program {
  id: string;
  name: string;
  weeks: number;
  lowImpact: boolean;
  /** Who it suits, shown on the card. */
  forWho: string;
  desc: string;
  plan: (ProgramDay | null)[][]; // [week][day], null = rest
}

type D = number | [string, number, string?] | 0;
const week = (defaultAct: string, days: D[], note?: string): (ProgramDay | null)[] =>
  days.map(d => (d === 0 ? null : typeof d === 'number' ? { act: defaultAct, min: d, note } : { act: d[0], min: d[1], note: d[2] ?? note }));

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export const PROGRAMS: Program[] = [
  {
    id: 'walk_start', name: 'Start walking', weeks: 4, lowImpact: true,
    forWho: 'Beginners, after a long break, or if you sit most of the day.',
    desc: 'Brisk walks five days a week, from 20 to 45 minutes.',
    plan: [
      week('walk_brisk', [20, 20, 0, 20, 20, 25, 0], 'Walk fast enough that talking is a little hard.'),
      week('walk_brisk', [25, 25, 0, 25, 30, 30, 0]),
      week('walk_brisk', [30, 30, 0, 30, 35, 35, 0]),
      week('walk_brisk', [35, 35, 0, 40, 40, 45, 0]),
    ],
  },
  {
    id: 'fat_loss', name: 'Fat loss: walk + home workout', weeks: 6, lowImpact: false,
    forWho: 'If you want to lose weight and keep muscle.',
    desc: 'Brisk walks plus short bodyweight workouts at home (squats, push-ups, plank). No equipment.',
    plan: range(6).map(w => week('walk_brisk', [
      30 + 5 * w,
      ['home_workout', 15 + 3 * w, 'Squats, wall or knee push-ups, lunges, plank. 3 rounds, rest 1 min between.'],
      30 + 5 * w,
      0,
      ['home_workout', 15 + 3 * w, 'Same workout. Add 2 reps to each move if last time felt easy.'],
      40 + 5 * w,
      ['walk_slow', 20, 'Easy walk, or rest if you feel sore.'],
    ])),
  },
  {
    id: 'joint_friendly', name: 'Joint & back friendly', weeks: 4, lowImpact: true,
    forWho: 'Knee, back or joint pain, or a lot of extra weight.',
    desc: 'Gentle walks, cycling and stretching. Nothing that jumps or pounds the joints.',
    plan: range(4).map(w => week('walk', [
      20 + 5 * w,
      ['yoga', 15, 'Gentle stretches for back, hips and legs. Stop if anything hurts sharply.'],
      20 + 5 * w,
      0,
      ['cycle', 15 + 5 * w, 'Cycling or a static bike at an easy pace.'],
      ['yoga', 15],
      0,
    ], 'Flat ground, good shoes. Slow down if your joints ache.')),
  },
  {
    id: 'sugar_control', name: 'Blood sugar control', weeks: 4, lowImpact: true,
    forWho: 'Diabetes, prediabetes or a family history of diabetes.',
    desc: 'Short walks after meals every day. Walking after eating lowers the blood sugar rise from that meal.',
    plan: range(4).map(w => week('walk', [30, 30, 30, ['yoga', 20, 'Stretching, plus a 10-minute walk after dinner.'], 30, 35, 30].map(d => (typeof d === 'number' ? d + 5 * w : d)) as D[],
      `${15 + Math.round(2.5 * w)} min after lunch + ${15 + Math.round(2.5 * w)} min after dinner. Start within 30 minutes of eating.`)),
  },
  {
    id: 'walk_to_jog', name: 'Walk to jog', weeks: 8, lowImpact: false,
    forWho: 'If you already walk and want to jog 25 minutes non-stop.',
    desc: 'Three sessions a week mixing jogging and walking, until you can jog without stopping.',
    plan: [
      ['Jog 1 min, walk 2 min. Repeat 8 times.', 24],
      ['Jog 2 min, walk 2 min. Repeat 7 times.', 28],
      ['Jog 3 min, walk 2 min. Repeat 6 times.', 30],
      ['Jog 5 min, walk 2 min. Repeat 4 times.', 28],
      ['Jog 8 min, walk 2 min. Repeat 3 times.', 30],
      ['Jog 10 min, walk 2 min, twice. Then jog 5 min.', 29],
      ['Jog 20 min, then walk 5 min.', 25],
      ['Jog 25–30 min without stopping.', 30],
    ].map(([note, min], w) => week(w >= 6 ? 'run' : 'walk_brisk', [min as number, 0, min as number, 0, min as number, ['walk', 20, 'Easy walk to recover.'], 0], note as string)),
  },
  {
    id: 'ramadan', name: 'Ramadan light activity', weeks: 4, lowImpact: true,
    forWho: 'While fasting. Keeps you moving without getting dehydrated.',
    desc: 'Easy walks after Iftar or after Taraweeh, never while fasting in the heat.',
    plan: range(4).map(() => week('walk', [20, 20, 25, 20, 25, ['yoga', 15, 'Light stretching after Taraweeh.'], 0],
      'Walk 1–2 hours after Iftar, when you have had water. Not before Iftar.')),
  },
];
export const PROGRAM = Object.fromEntries(PROGRAMS.map(p => [p.id, p])) as Record<string, Program>;
