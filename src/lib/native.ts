/**
 * Everything that differs between the browser and the Android/iOS app (Capacitor).
 * Web behaviour is unchanged; on a phone, reminders become real scheduled
 * notifications that fire even when the app is closed.
 */
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';

export const isNative = Capacitor.isNativePlatform();
export const platform = Capacitor.getPlatform(); // 'web' | 'android' | 'ios'

/** Notification channel. Lock-screen visibility is private (details hidden). */
const CHANNEL = 'reminders_private';

export type Perm = 'granted' | 'denied' | 'default' | 'unsupported';

/** Stable 31-bit id for a reminder key (native notifications need numeric ids). */
export function idFor(key: string) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (Math.imul(31, h) + key.charCodeAt(i)) | 0;
  return Math.abs(h) % 2_000_000_000 + 1;
}

export async function notifyPermission(): Promise<Perm> {
  if (isNative) {
    const { display } = await LocalNotifications.checkPermissions();
    return display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'default';
  }
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
}

export async function requestNotifyPermission(): Promise<Perm> {
  if (isNative) {
    const { display } = await LocalNotifications.requestPermissions();
    return display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'default';
  }
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.requestPermission();
}

export interface Note { key: string; title: string; body: string; url: string }

/** Show a notification now (system notification on web and native). */
export async function showNow(n: Note) {
  if (isNative) {
    await LocalNotifications.schedule({ notifications: [{ id: idFor(n.key), title: n.title, body: n.body, channelId: CHANNEL, isExactNotification: false, extra: { url: n.url } }] });
    return;
  }
  const reg = await navigator.serviceWorker?.getRegistration();
  const opts = { body: n.body, icon: '/icon-192.png', badge: '/icon-192.png', tag: n.key, data: { url: n.url } };
  if (reg) reg.showNotification(n.title, opts);
  else new Notification(n.title, { body: n.body, icon: '/icon-192.png' });
}

/** Native only: replace all pending reminders with this list (each with a time). */
export async function replaceScheduled(list: (Note & { at: Date })[]) {
  if (!isNative) return;
  const { notifications } = await LocalNotifications.getPending();
  if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map(n => ({ id: n.id })) });
  if (!list.length) return;
  await LocalNotifications.schedule({
    notifications: list.map(n => ({
      id: idFor(n.key), title: n.title, body: n.body, channelId: CHANNEL, isExactNotification: false,
      extra: { url: n.url, key: n.key },
      schedule: { at: n.at, allowWhileIdle: true },
    })),
  });
}

/** Native only: open the right page when a notification is tapped. */
export function onNotificationTap(go: (url: string) => void) {
  if (!isNative) return () => {};
  const h = LocalNotifications.addListener('localNotificationActionPerformed', e => {
    const url = e.notification.extra?.url;
    if (typeof url === 'string') go(url);
  });
  return () => { h.then(x => x.remove()); };
}

/** One-time native setup: status bar, Android back button, notification channel, splash. */
export async function initNative() {
  if (!isNative) return;

  // Status bar follows the app theme.
  const syncBar = () => {
    const light = document.documentElement.dataset.theme === 'light';
    StatusBar.setStyle({ style: light ? Style.Light : Style.Dark }).catch(() => {});
    if (platform === 'android') StatusBar.setBackgroundColor({ color: light ? '#f5f5f2' : '#0b0c0e' }).catch(() => {});
  };
  syncBar();
  new MutationObserver(syncBar).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // Android back: close an open sheet first, then go back, then leave the app.
  CapApp.addListener('backButton', ({ canGoBack }) => {
    if (document.querySelector('.sheet-root')) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    } else if (canGoBack && location.pathname !== '/' && location.pathname !== '/login') {
      history.back();
    } else {
      CapApp.exitApp();
    }
  });

  if (platform === 'android') {
    // Private: the lock screen shows only "Nüdge · Contents hidden". Android can't change an existing
    // channel's lock-screen setting, so the old public channel is deleted and a new one is used.
    LocalNotifications.deleteChannel({ id: 'reminders' }).catch(() => {});
    LocalNotifications.createChannel({ id: CHANNEL, name: 'Reminders', description: 'Meals, water, prayer, study and payments. Details are hidden on the lock screen.', importance: 4, visibility: 0, lights: true, lightColor: '#7a5cf5', vibration: true }).catch(() => {});
  }
}

export function hideSplash() {
  if (isNative) SplashScreen.hide({ fadeOutDuration: 250 }).catch(() => {});
}

/** Cancels every scheduled and shown reminder (log out, delete account). */
export async function clearAllReminders(userId?: string) {
  if (userId) { localStorage.removeItem(`nudge.fired.${userId}`); localStorage.removeItem(`nudge.scheduled.${userId}`); }
  if (!isNative) {
    const reg = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
    (await reg?.getNotifications().catch(() => []))?.forEach(n => n.close());
    return;
  }
  const { notifications } = await LocalNotifications.getPending();
  if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map(n => ({ id: n.id })) });
  await LocalNotifications.removeAllDeliveredNotifications();
}
