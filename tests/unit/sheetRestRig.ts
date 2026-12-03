/**
 * b4 r3/r4 (home): a stand-in Today sheet for features/home/sheetRest.ts — one list with two check buttons — and fakes
 * for what the controller reads from the app and tells Home. Shared by home-r3.test.tsx and home-r4.test.tsx.
 */
import { watchSheetRest, type RestKind, type SheetGeo, type SheetRestDeps } from '@/features/home/sheetRest';

/** The sequencer's step beat the fakes hand over (ms). */
export const STEP_MS = 2600;

/** A 390×664 phone: the open sheet's top, its peek's, the nav and the lane (px). */
export const GEO: SheetGeo = { vh: 664, navTop: 588, laneBottom: 134, openTop: 72, restTop: 477 };

export function rig(o: { reduce?: boolean; open?: boolean } = {}) {
  document.body.innerHTML =
    '<section id="sheet"><div id="tc-today-scroll"><ul><li><button id="check">Complete</button></li><li><button id="other">Other</button></li></ul></div></section>';
  const sheet = document.getElementById('sheet')!;
  const checks = new Set<() => void>();
  const state = {
    open: o.open ?? true,
    card: false,
    modal: false,
    next: false,
    stepping: false,
    toast: false,
    input: 'pointer' as 'pointer' | 'keyboard' | 'none',
    reduce: !!o.reduce,
  };
  /** What Home was told: rests (`set`), the "make way" top (`way`) and the moment's hold. */
  const calls: { rest: RestKind | null; fade: boolean }[] = [];
  const ways: (number | null)[] = [];
  const holds: boolean[] = [];
  const deps: SheetRestDeps = {
    now: () => Date.now(),
    input: () => state.input,
    modal: () => state.modal,
    next: (ids) => state.next && ids.includes('trip'),
    stepMs: STEP_MS,
    stepping: () => state.stepping,
    hold: (on) => void holds.push(on),
    toast: () => state.toast,
    events: { on: ((_type: string, fn: () => void) => (checks.add(fn), () => checks.delete(fn))) as unknown as SheetRestDeps['events']['on'] },
  };
  const ctl = watchSheetRest(
    {
      sheet,
      open: () => state.open,
      card: () => state.card,
      reduce: () => state.reduce,
      set: (rest, fade) => void calls.push({ rest, fade }),
      way: (top) => void ways.push(top),
      geo: () => GEO,
    },
    deps,
  );
  /** A tap's check: a pointer press, then the click (detail 1) whose handler checks the habit. */
  const tapCheck = (id = 'check') => {
    const el = document.getElementById(id)!;
    el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    el.addEventListener('click', () => checks.forEach((f) => f()), { once: true });
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
  };
  /** A keyboard's (or a screen reader's) check: Space on the button, a click with detail 0. */
  const keyCheck = (id = 'check') => {
    const el = document.getElementById(id)!;
    state.input = 'keyboard';
    el.addEventListener('click', () => checks.forEach((f) => f()), { once: true });
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
  };
  /** A finger on the sheet, and lifting it. */
  const finger = () => sheet.dispatchEvent(new Event('touchstart', { bubbles: true }));
  const lift = () => {
    const end = new Event('touchend', { bubbles: true }) as Event & { touches: unknown[] };
    Object.defineProperty(end, 'touches', { value: [] });
    window.dispatchEvent(end);
  };
  /** The last rest Home was told (null: open). */
  const last = () => calls.at(-1)?.rest;
  return { ctl, state, calls, ways, holds, tapCheck, keyCheck, finger, lift, last, sheet };
}
