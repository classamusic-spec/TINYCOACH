/**
 * Share an image the person made (batch b7, shared contract): the monthly postcard and anything like it. Nothing
 * leaves the device unless the person chooses to share it.
 *
 * - Web: the browser's share sheet when it can share files (`navigator.canShare({ files })`), otherwise a download.
 * - iOS app: the system share sheet through the app's own plugin (the native track fills in `nativeShare`).
 */
export type ShareResult = 'shared' | 'saved' | 'cancelled' | 'failed';

/** Set by the native layer when the app runs on a phone (src/native). */
let nativeShare: ((blob: Blob, fileName: string, text?: string) => Promise<ShareResult>) | null = null;

export function setNativeShare(fn: typeof nativeShare): void {
  nativeShare = fn;
}

export async function shareImage(blob: Blob, fileName: string, text?: string): Promise<ShareResult> {
  if (nativeShare) return nativeShare(blob, fileName, text);
  try {
    const file = new File([blob], fileName, { type: blob.type || 'image/png' });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], ...(text ? { text } : {}) });
        return 'shared';
      } catch (e) {
        if ((e as DOMException)?.name === 'AbortError') return 'cancelled';
        // fall through to a download
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return 'saved';
  } catch {
    return 'failed';
  }
}
