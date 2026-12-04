/**
 * The app plugin's stand-in for a browser that pretends to be the iPhone app (Capacitor's custom platform: the e2e
 * specs and local QA). It keeps the "App Group" in this tab's sessionStorage and shows it, with a pretend widget
 * button, on `window.__TC_WIDGET_WEB__`. Never loaded by the web build (the plugin is native-chunk only), and never
 * used inside the real app, where the native plugin answers.
 */
import { WebPlugin } from '@capacitor/core';
import type { PendingCheck, ShareFileResult, TinyCoachNativePlugin } from './tinyCoachPlugin';

const KEY = 'tcWidgetWeb';

interface Group {
  snapshot: string | null;
  pending: PendingCheck[];
  writes: number;
  shares: { fileName: string; mimeType: string; bytes: number; text?: string }[];
}

function load(): Group {
  try {
    const g = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Group | null;
    if (g && Array.isArray(g.pending)) return { snapshot: g.snapshot ?? null, pending: g.pending, writes: g.writes ?? 0, shares: g.shares ?? [] };
  } catch {
    /* a fresh group */
  }
  return { snapshot: null, pending: [], writes: 0, shares: [] };
}

function save(g: Group): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(g));
  } catch {
    /* QA only */
  }
}

let seq = 0;

/** What a test can see and do: the snapshot as the widget would read it, and the widget's check button. */
const qa = {
  snapshot: (): unknown => {
    const json = load().snapshot;
    return json ? JSON.parse(json) : null;
  },
  pending: (): PendingCheck[] => load().pending,
  writes: (): number => load().writes,
  shares: () => load().shares,
  /** The widget's check button (CheckStepIntent): one pending check-in for the step it shows. */
  check: (habitId: string, day: string, tiny = false): PendingCheck => {
    const g = load();
    seq += 1;
    const c: PendingCheck = { id: `web-${Date.now()}-${seq}`, habitId, day, tiny, at: Date.now() };
    g.pending.push(c);
    save(g);
    return c;
  },
};

if (typeof window !== 'undefined') (window as unknown as Record<string, unknown>).__TC_WIDGET_WEB__ = qa;

export class TinyCoachNativeWeb extends WebPlugin implements TinyCoachNativePlugin {
  async writeSnapshot({ json }: { json: string | null }): Promise<{ written: boolean }> {
    const g = load();
    g.snapshot = json;
    g.writes += 1;
    save(g);
    return { written: true };
  }

  async readSnapshot(): Promise<{ json: string | null }> {
    return { json: load().snapshot };
  }

  async readPending(): Promise<{ checks: PendingCheck[] }> {
    return { checks: load().pending };
  }

  async clearPending({ ids }: { ids: string[] }): Promise<void> {
    const g = load();
    g.pending = g.pending.filter((c) => !ids.includes(c.id));
    save(g);
  }

  async eraseWidget(): Promise<void> {
    const g = load();
    save({ ...g, snapshot: null, pending: [] });
  }

  /** A browser has no share sheet here: the file is downloaded, as the web path does. */
  async shareFile({ data, fileName, mimeType, text }: { data: string; fileName: string; mimeType: string; text?: string }): Promise<{ result: ShareFileResult }> {
    try {
      const bytes = Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      const g = load();
      g.shares.push({ fileName, mimeType, bytes: bytes.length, ...(text ? { text } : {}) });
      save(g);
      return { result: 'saved' };
    } catch {
      return { result: 'failed' };
    }
  }
}
