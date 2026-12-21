/*
 * Reads text from a photo on the phone (Google ML Kit, bundled with the app: works offline and
 * nothing is uploaded). Phone app only.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';

export interface OcrLine { text: string; x: number; y: number; w: number; h: number }
const Ocr = registerPlugin<{ recognize(o: { base64: string }): Promise<{ width: number; height: number; lines: OcrLine[] }> }>('Ocr');

export const ocrSupported = Capacitor.getPlatform() === 'android';

/** Shrinks big photos (keeps small text readable) and returns the lines found, with positions. */
export async function readPhoto(file: File): Promise<OcrLine[]> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const base64 = c.toDataURL('image/jpeg', 0.92);
  const r = await Ocr.recognize({ base64 });
  return r.lines.filter(l => l.text.trim());
}
