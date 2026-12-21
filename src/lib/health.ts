/*
 * Steps from Android Health Connect. Any app that writes steps there fills them in:
 * Vivo Health, Google Fit, Samsung Health, Mi Fitness, most watches. Nüdge only reads steps.
 * Not available in the browser version.
 */
import { Capacitor } from '@capacitor/core';
import { Health } from '@capgo/capacitor-health';
import { keyOf } from './util';

export const healthSupported = Capacitor.getPlatform() === 'android';

export type HealthState = 'unsupported' | 'not_installed' | 'needs_permission' | 'connected';

export async function healthState(): Promise<HealthState> {
  if (!healthSupported) return 'unsupported';
  try {
    const a = await Health.isAvailable();
    if (!a.available) return 'not_installed';
    const s = await Health.checkAuthorization({ read: ['steps'] });
    return s.readAuthorized.includes('steps') ? 'connected' : 'needs_permission';
  } catch {
    return 'not_installed';
  }
}

/** Shows the Health Connect permission sheet. Returns true if steps can be read. */
export async function connectHealth(): Promise<boolean> {
  if (!healthSupported) return false;
  const s = await Health.requestAuthorization({ read: ['steps'] });
  return s.readAuthorized.includes('steps');
}

export const openHealthSettings = () => Health.openHealthConnectSettings().catch(() => {});

/** Daily step totals for the last `days` days (today included), keyed YYYY-MM-DD. */
export async function readSteps(days = 7): Promise<Record<string, number>> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  const { samples } = await Health.queryAggregated({
    dataType: 'steps', bucket: 'day', aggregation: 'sum',
    startDate: start.toISOString(), endDate: new Date().toISOString(),
  });
  const out: Record<string, number> = {};
  for (const s of samples) {
    // Buckets start at local midnight; take the middle of the bucket to be safe with time zones.
    const mid = (new Date(s.startDate).getTime() + new Date(s.endDate).getTime()) / 2;
    const k = keyOf(new Date(Math.min(mid, Date.now())));
    out[k] = (out[k] ?? 0) + Math.round(s.value || 0);
  }
  return out;
}

/** Can Nüdge read sleep from Health Connect? */
export async function sleepAuthorized() {
  if (!healthSupported) return false;
  try { const s = await Health.checkAuthorization({ read: ['sleep'] }); return s.readAuthorized.includes('sleep'); } catch { return false; }
}

export async function connectSleep() {
  if (!healthSupported) return false;
  const s = await Health.requestAuthorization({ read: ['sleep'] });
  return s.readAuthorized.includes('sleep');
}

/** Nights from Health Connect for the last `days` days: keyed by the day you woke up. */
export async function readSleep(days = 7): Promise<Record<string, { start: number; end: number; hours: number }>> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - days);
  start.setHours(18);
  const { samples } = await Health.readSamples({ dataType: 'sleep', startDate: start.toISOString(), endDate: new Date().toISOString(), limit: 200, ascending: true });
  const out: Record<string, { start: number; end: number; hours: number }> = {};
  for (const s of samples) {
    const a = new Date(s.startDate).getTime(), b = new Date(s.endDate).getTime();
    if (!(b > a)) continue;
    // Time actually asleep: the session minus "awake" stages when stages are given.
    const awake = (s.stages ?? []).filter(x => x.stage === 'awake').reduce((m, x) => m + x.durationMinutes, 0);
    const h = Math.max(0, (b - a) / 3.6e6 - awake / 60);
    if (h < 2) continue; // naps
    const k = keyOf(new Date(b));
    const prev = out[k];
    out[k] = prev ? { start: Math.min(prev.start, a), end: Math.max(prev.end, b), hours: prev.hours + h } : { start: a, end: b, hours: h };
  }
  return out;
}
