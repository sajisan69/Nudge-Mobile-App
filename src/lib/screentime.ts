/*
 * Screen time from Android's usage data (needs "Usage access" turned on for Nüdge in Settings),
 * and a sleep estimate: the longest time the screen stayed off overnight. Phone app only.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { ScreenDay } from '../types';

interface RawDay { date: string; min: number; hours: number[]; unlocks: number; top: { name: string; min: number }[]; sleepStart?: number; sleepEnd?: number }
interface ScreenTimePlugin {
  status(): Promise<{ supported: boolean; granted: boolean }>;
  openSettings(): Promise<void>;
  read(o: { days: number }): Promise<{ days: RawDay[] }>;
}
const ScreenTime = registerPlugin<ScreenTimePlugin>('ScreenTime');

export const screenSupported = Capacitor.getPlatform() === 'android';

export async function screenAccess(): Promise<'unsupported' | 'granted' | 'needs_access'> {
  if (!screenSupported) return 'unsupported';
  try {
    const s = await ScreenTime.status();
    if (!s.supported) return 'unsupported';
    return s.granted ? 'granted' : 'needs_access';
  } catch { return 'unsupported'; }
}

export const openUsageAccess = () => ScreenTime.openSettings().catch(() => {});

export interface ScreenRead { date: string; screen: ScreenDay; sleep?: { start: number; end: number } }

export async function readScreen(days = 7): Promise<ScreenRead[]> {
  const { days: list } = await ScreenTime.read({ days });
  return list.map(d => {
    const hours = Array.from({ length: 24 }, (_, i) => Math.max(0, Math.min(60, Math.round(d.hours?.[i] ?? 0))));
    const late = hours[23] + hours[0] + hours[1] + hours[2] + hours[3] + hours[4];
    return {
      date: d.date,
      screen: { min: Math.max(0, Math.round(d.min)), late, unlocks: d.unlocks ?? 0, top: (d.top ?? []).map(t => [String(t.name).slice(0, 60), Math.round(t.min)] as [string, number]), hours },
      ...(d.sleepStart && d.sleepEnd ? { sleep: { start: d.sleepStart, end: d.sleepEnd } } : {}),
    };
  });
}
