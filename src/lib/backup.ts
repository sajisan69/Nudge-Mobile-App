/*
 * Saving a backup file. In the browser it downloads; in the phone app it writes the file
 * and opens the share sheet (save to Files or Drive, or send it on WhatsApp).
 */
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isNative } from './native';

export async function saveBackup(data: unknown, filename: string): Promise<'shared' | 'downloaded'> {
  const json = JSON.stringify(data, null, 2);
  if (isNative) {
    // Cache: private to the app and cleared by the system; the share sheet copies it where the user picks.
    const { uri } = await Filesystem.writeFile({ path: filename, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: 'Nüdge backup', text: 'My Nüdge backup. Keep it private: it has your health and money logs.', files: [uri], dialogTitle: 'Save your Nüdge backup' });
    return 'shared';
  }
  const blob = new Blob([json], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return 'downloaded';
}

/** The signed-in user's data straight from storage, for the crash screen (when the app itself can't run). */
export function rawUserData(): unknown | null {
  try {
    const db = JSON.parse(localStorage.getItem('nudge.db.v2') || 'null');
    const id = db?.sessions?.[localStorage.getItem('nudge.token') || ''];
    return id ? db.data?.[id] ?? null : null;
  } catch {
    return null;
  }
}
