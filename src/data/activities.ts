/*
 * MET values from the 2011 Compendium of Physical Activities (Ainsworth et al.).
 * Net calories burned above resting = (MET − 1) × body weight (kg) × hours.
 * We use net calories so the daily calorie target (which already includes resting burn) isn't double counted.
 */
export interface Activity {
  id: string;
  name: string;
  met: number;
  lowImpact: boolean;
  /** Steps per minute, for activities that count as walking. */
  stepsPerMin?: number;
}

export const ACTIVITIES: Activity[] = [
  { id: 'walk_slow', name: 'Easy walk', met: 2.8, lowImpact: true, stepsPerMin: 85 },
  { id: 'walk', name: 'Walking', met: 3.5, lowImpact: true, stepsPerMin: 100 },
  { id: 'walk_brisk', name: 'Brisk walk', met: 4.3, lowImpact: true, stepsPerMin: 115 },
  { id: 'run', name: 'Jogging / running', met: 8.3, lowImpact: false, stepsPerMin: 160 },
  { id: 'cycle', name: 'Cycling', met: 6.8, lowImpact: true },
  { id: 'stairs', name: 'Climbing stairs', met: 8.0, lowImpact: false },
  { id: 'skipping', name: 'Skipping rope', met: 11.0, lowImpact: false },
  { id: 'football', name: 'Football', met: 7.0, lowImpact: false },
  { id: 'cricket', name: 'Cricket', met: 4.8, lowImpact: false },
  { id: 'badminton', name: 'Badminton', met: 5.5, lowImpact: false },
  { id: 'swim', name: 'Swimming', met: 6.0, lowImpact: true },
  { id: 'gym', name: 'Gym / weights', met: 5.0, lowImpact: false },
  { id: 'home_workout', name: 'Home workout (bodyweight)', met: 3.8, lowImpact: false },
  { id: 'yoga', name: 'Yoga / stretching', met: 2.5, lowImpact: true },
  { id: 'dance', name: 'Dancing', met: 5.0, lowImpact: false },
  { id: 'housework', name: 'Housework (cleaning, washing)', met: 3.3, lowImpact: true },
];
export const ACTIVITY = Object.fromEntries(ACTIVITIES.map(a => [a.id, a])) as Record<string, Activity>;

/** Net kcal per minute for an activity at a body weight. */
export const kcalPerMin = (met: number, kg: number) => ((met - 1) * kg) / 60;
/** Net kcal per step (≈ walking at 100 steps/min, 3.5 MET). */
export const kcalPerStep = (kg: number) => kcalPerMin(3.5, kg) / 100;

/** Activities offered in the burn plan. */
export const BURN_OPTIONS = ['walk_brisk', 'cycle', 'stairs', 'skipping', 'badminton', 'housework'];
