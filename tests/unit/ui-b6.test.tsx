/**
 * b6 (ui): the four interface overlaps the independent review's round 4 listed, pinned where a unit can reach them
 * (tests/e2e/home-b6.spec.ts measures them on the real page):
 * 1. a toast never covers the row keyboard focus is on (`toastShift`, the toast stack's own avoidance), and under
 *    reduced motion the open sheet's list lands where "make way" planned it (sheetRest.ts `frame`);
 * 2. on a phone's Home the brain dump is one of Home's cards (the open Today sheet rests under it);
 * 4. under reduced motion the Today sheet moves in one step, with no fade (homeLayout.ts `sheetMove`).
 * (3, the docked sheets against the care dock, is CSS: e2e only.)
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ToastViewport, TOAST_AVOID_GAP, toast, toastShift, useDialogPlace, useToasts, useToastSlot, __resetLayers } from '@/design-system';
import { sheetMove } from '@/features/home/homeLayout';
import { TodayToolsHost } from '@/features/focus/TodaySlots';
import { openTool, todayTools, useTodayTools } from '@/features/focus/todayTools';
import { GEO, rig } from './sheetRestRig';
import { SETTLE_MS } from '@/features/home/sheetRest';

const box = (top: number, bottom: number, left = 16, right = 374) => ({ top, bottom, left, right });
const rect = (b: { top: number; bottom: number; left: number; right: number }) =>
  ({ ...b, x: b.left, y: b.top, width: b.right - b.left, height: b.bottom - b.top, toJSON: () => b }) as DOMRect;

describe('toastShift: the least move that keeps the stack off the focused row', () => {
  it('stays put when it doesn’t cover the row (or there is none)', () => {
    expect(toastShift(box(600, 668), null, 8, 760)).toBe(0);
    expect(toastShift(box(600, 668), box(500, 580), 8, 760)).toBe(0);
    // (beside it, not over it: a toast in the world area and the care dock's column)
    expect(toastShift(box(600, 668, 16, 300), box(590, 640, 320, 380), 8, 760)).toBe(0);
  });

  it('a toast resting over the open list’s focused row moves just above it when the nav leaves no room below', () => {
    // 390×844: the stack above the nav (687–755), the focused row 675–747, the nav at 767
    const dy = toastShift(box(687, 755), box(675, 747), TOAST_AVOID_GAP, 767 - TOAST_AVOID_GAP);
    expect(dy).toBe(675 - TOAST_AVOID_GAP - 755);
    expect(755 + dy).toBeLessThanOrEqual(675 - TOAST_AVOID_GAP);
  });

  it('moves the shorter way when both fit, and below the row when the top of the screen is too close', () => {
    // a stack over the top part of a row: down is shorter (38 px) than up (96 px)
    expect(toastShift(box(200, 268), box(180, 230), 8, 760)).toBe(230 + 8 - 200);
    // …and over its lower part, up is
    expect(toastShift(box(200, 268), box(250, 330), 8, 760)).toBe(250 - 8 - 268);
    // up would leave the screen
    expect(toastShift(box(20, 88), box(30, 100), 8, 760)).toBe(100 + 8 - 20);
  });

  it('when neither fits whole, it goes as far as it can the way that leaves less of the row covered', () => {
    // a short screen: room for neither; above leaves 10 px over the row, below leaves 30
    const dy = toastShift(box(100, 200), box(90, 160), 0, 210);
    expect(dy).toBe(-100);
  });
});

describe('the toast stack keeps clear of the row keyboard focus is on', () => {
  const frames = async (n = 3) => {
    for (let i = 0; i < n; i += 1) await act(() => new Promise<void>((r) => requestAnimationFrame(() => r())));
  };
  let matches: typeof Element.prototype.matches;
  let ring = true;
  beforeEach(() => {
    useToasts.getState().clear();
    useToastSlot.getState().setSlot({ edge: 'bottom', offset: 89, left: 16, right: 16, single: true });
    matches = Element.prototype.matches;
    // (jsdom has no :focus-visible: the ring is what the test says it is)
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, sel: string) {
      return sel === ':focus-visible' ? ring && this === document.activeElement : matches.call(this, sel);
    });
    document.body.insertAdjacentHTML(
      'beforeend',
      '<nav aria-label="Main"><div id="nav"></div></nav><ul id="list"><li id="row"><button id="check">Uncheck Water</button></li></ul>',
    );
    vi.spyOn(document.getElementById('nav')!, 'getBoundingClientRect').mockReturnValue(rect(box(767, 844, 0, 390)));
    vi.spyOn(document.getElementById('row')!, 'getBoundingClientRect').mockReturnValue(rect(box(675, 747)));
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
    useToastSlot.getState().setSlot(null);
    useToasts.getState().clear();
  });
  const show = async () => {
    render(<ToastViewport />);
    const stack = document.querySelector<HTMLElement>('[role=status][aria-live=polite]')!;
    vi.spyOn(stack, 'getBoundingClientRect').mockImplementation(() => {
      const dy = Number(/translateY\((-?[\d.]+)px\)/.exec(stack.style.transform)?.[1] ?? 0);
      return rect(box(687 + dy, 755 + dy));
    });
    act(() => void toast({ title: '+5 XP · +1 Dewdrop', body: 'Water', actionLabel: 'Undo', onAction: () => {} }));
    for (const t of stack.querySelectorAll<HTMLElement>('[data-toast]')) vi.spyOn(t, 'getBoundingClientRect').mockReturnValue(rect(box(687, 755)));
    return stack;
  };

  it('keyboard focus on a row under the toast: the stack moves just above the row, and back once focus leaves', async () => {
    ring = true;
    document.getElementById('check')!.focus();
    const stack = await show();
    await frames();
    expect(stack.style.transform).toBe(`translateY(${675 - TOAST_AVOID_GAP - 755}px)`);
    act(() => document.getElementById('check')!.blur());
    await frames();
    expect(stack.style.transform).toBe('');
  });

  it('a tap’s focus (no ring) never moves it: its Undo stays where it appeared, under the finger', async () => {
    ring = false;
    document.getElementById('check')!.focus();
    const stack = await show();
    await frames();
    expect(stack.style.transform).toBe('');
  });
});

describe('reduced motion: the Today sheet moves in one step, with no fade (homeLayout.ts sheetMove)', () => {
  it('every move under reduced motion, Home’s own too, takes no time, so the open list is never drawn half-faded over Mallow', () => {
    for (const auto of [true, false]) for (const calm of [true, false]) expect(sheetMove({ reduce: true, auto, calm })).toEqual({ duration: 0 });
  });
  it('otherwise as before: Home’s moves ease (gentler in Calm mode), the person’s own keep the spring', () => {
    expect(sheetMove({ reduce: false, auto: true, calm: false })).toMatchObject({ duration: 0.5 });
    expect(sheetMove({ reduce: false, auto: true, calm: true })).toMatchObject({ duration: 0.8 });
    expect(sheetMove({ reduce: false, auto: false, calm: false })).toMatchObject({ type: 'spring' });
  });
});

describe('the list lands where "make way" planned it, even when the sheet moves in one step (sheetRest.ts frame)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  it('the sheet takes each frame’s top before the list scrolls, so its new height is laid out first', () => {
    const r = rig();
    const list = document.getElementById('tc-today-scroll')!;
    const seen: { scroll: number; top: string }[] = [];
    let s = 0;
    Object.defineProperty(list, 'scrollTop', {
      configurable: true,
      get: () => s,
      set: (v: number) => {
        s = v;
        seen.push({ scroll: v, top: r.sheet.style.top });
      },
    });
    r.tapCheck();
    vi.advanceTimersByTime(SETTLE_MS + 100);
    expect(r.last()).toBe('peek');
    // (one step: Home's motion reports the resting top once, before drawing it)
    r.ctl.frame(GEO.restTop);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.at(-1)!.top).toBe(`${GEO.restTop}px`);
    r.ctl.stop();
  });
});

describe('on a phone’s Home the brain dump is one of Home’s cards (the open Today sheet rests under it)', () => {
  beforeEach(() => {
    __resetLayers();
    useTodayTools.setState({ open: null, pick: null, picked: null, editing: null });
  });
  afterEach(() => {
    act(() => useTodayTools.setState({ open: null }));
    cleanup();
    useDialogPlace.getState().setPlace(null);
  });
  const open = async (place: 'phone' | 'wide' | null) => {
    useDialogPlace.getState().setPlace(place);
    await todayTools.load();
    render(
      <MemoryRouter>
        <TodayToolsHost where="home" />
      </MemoryRouter>,
    );
    act(() => openTool({ kind: 'dump' }));
    return screen.findByRole('dialog', { name: 'Brain dump' });
  };
  it('phones: marked as a Home card (sheetRest.ts rests the open sheet under it; the camera frames Mallow above it)', async () => {
    const pad = await open('phone');
    expect(pad.hasAttribute('data-home-card')).toBe(true);
  });
  it('wide screens: docked in the right-hand column, as before', async () => {
    const pad = await open('wide');
    expect(pad.hasAttribute('data-home-card')).toBe(true);
    expect(pad.closest('.sheet-dock')).not.toBeNull();
  });
  it('away from Home (Focus): a plain sheet, as before', async () => {
    const pad = await open(null);
    expect(pad.hasAttribute('data-home-card')).toBe(false);
  });
});
