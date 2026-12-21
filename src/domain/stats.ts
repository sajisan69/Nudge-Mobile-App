import type { DayLog } from '../types';
import { shiftKey, todayKey } from '../lib/util';

/** Days in a row a condition held, counting back from today (or yesterday, if today isn't done yet). */
export function streak(getDay: (k: string) => DayLog, pred: (d: DayLog) => boolean) {
  let k = todayKey(), n = 0;
  if (!pred(getDay(k))) k = shiftKey(k, -1);
  while (n < 3650 && pred(getDay(k))) { n++; k = shiftKey(k, -1); }
  return n;
}

export const hasAnyLog = (d: DayLog) => d.food.length > 0 || d.waterMl > 0 || d.activities.length > 0 || d.steps > 0;
