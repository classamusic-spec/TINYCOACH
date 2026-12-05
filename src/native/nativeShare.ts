/**
 * shareImage's native path in the iPhone app (b7 native): the system share sheet (UIActivityViewController) through
 * the app's own plugin (ios/App/App/TinyCoachNativePlugin.swift). nativeBoot.ts registers it with `setNativeShare`, so
 * every caller of src/native/shareImage.ts gets it inside the app. The image goes only where the person sends it: the
 * plugin hands the sheet a temporary file and deletes it when the sheet closes.
 */
import type { ShareResult } from './shareImage';
import { TinyCoachNative } from './tinyCoachPlugin';

const EXT: Readonly<Record<string, string>> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

/** A file name the share sheet shows as is: no folders or control characters, at most 80 characters, the type's extension. */
export function shareFileName(name: string, type: string): string {
  const own = /\.([a-z0-9]{1,5})$/i.exec(name)?.[1]?.toLowerCase();
  const ext = EXT[type] ?? own ?? 'png';
  const base =
    name
      .replace(/\.[a-z0-9]{1,5}$/i, '')
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80) || 'Mallow Days';
  return `${base}.${ext}`;
}

/** The blob's bytes as base64 (the bridge carries strings). */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result ?? '');
      resolve(url.slice(url.indexOf(',') + 1));
    };
    reader.onerror = () => reject(reader.error ?? new Error('read failed'));
    reader.readAsDataURL(blob);
  });
}

/** Open the share sheet for an image: 'shared', 'saved' (Save Image), 'cancelled', or 'failed'. */
export async function shareWithSheet(blob: Blob, fileName: string, text?: string): Promise<ShareResult> {
  try {
    const mimeType = blob.type || 'image/png';
    const data = await blobToBase64(blob);
    const { result } = await TinyCoachNative.shareFile({ data, fileName: shareFileName(fileName, mimeType), mimeType, ...(text ? { text } : {}) });
    return result === 'shared' || result === 'saved' || result === 'cancelled' ? result : 'failed';
  } catch {
    return 'failed';
  }
}
