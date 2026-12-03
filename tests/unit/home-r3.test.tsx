/**
 * b4 r3 (home): the open Today sheet makes way on phones (features/home/sheetRest.ts: a tap's check rests it at its
 * peek for the tiny step's moment, a Home card over it rests it, it comes back as it was), the snack tray's place on
 * wide screens (care/SnackTray.tsx placeTray: clear of Mallow's crown), the sequencer's "next in line"
 * (moments/sequence.ts celebrationNextIn), and toasts as stickers (design-system/feedback.tsx).
 * (b4 r4: the controller's tests updated for round 4 — the keyboard makes way too, the moment waits for the sheet to
 * rest (`rested`), and it stays down while the queue moves: tests/unit/home-r4.test.tsx has the new rules.)
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CARD_TURNS, FADE_MS, HOLD_MAX_MS, LATE_MS, QUEUE_GAP_MS, QUEUE_MAX_MS, QUEUE_TURNS, SETTLE_MS, STEP_OVER_MS } from '@/features/home/sheetRest';
import { TRAY_REM, placeTray } from '@/features/care/SnackTray';
import { ASK_TTL_MS, celebrationNextIn, celebrationWaiting } from '@/features/home/moments/sequence';
import { ToastViewport, toast, useToasts } from '@/design-system';
import { STEP_MS, rig } from './sheetRestRig';

/* ------------------------------------------------------------------ the open sheet makes way */

describe('sheetRest: the open sheet makes way for the tiny step’s moment', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-09T15:00:00Z') }));
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('a tap’s check shows its own mark first, then rests the sheet at its peek; it comes back once the moment is over', () => {
    const r = rig();
    r.tapCheck();
    vi.advanceTimersByTime(SETTLE_MS - 100);
    expect(r.calls).toEqual([]); // (nothing moves under the finger mid-tap)
    vi.advanceTimersByTime(200);
    expect(r.calls).toEqual([{ rest: 'peek', fade: false }]);
    r.ctl.rested(); // (Home: its move has ended; b4 r4: the moment starts now)
    expect(r.ctl.info().resting).toBe(true);
    vi.advanceTimersByTime(STEP_MS - 100);
    expect(r.calls).toHaveLength(1); // the moment plays in full view
    // (b4 r4: a celebration may still ask to join the queue for QUEUE_GAP_MS after it)
    vi.advanceTimersByTime(QUEUE_GAP_MS + 300);
    expect(r.last()).toBe(null);
    expect(r.ctl.info().resting).toBe(false);
    r.ctl.stop();
  });

  it('another check before the sheet moves starts the wait again; a finger or a scroll on the sheet waits too', () => {
    const r = rig();
    r.tapCheck();
    vi.advanceTimersByTime(300);
    r.tapCheck('other'); // (a second row's check)
    vi.advanceTimersByTime(300);
    expect(r.calls).toEqual([]);
    vi.advanceTimersByTime(200);
    expect(r.calls).toEqual([{ rest: 'peek', fade: false }]);
    r.ctl.stop();

    // a finger held on the sheet (a scroll by hand) holds the move until it lifts and a pause follows
    const s = rig();
    s.tapCheck();
    s.finger();
    vi.advanceTimersByTime(700);
    expect(s.calls).toEqual([]);
    s.lift();
    vi.advanceTimersByTime(SETTLE_MS + 100);
    expect(s.calls).toEqual([{ rest: 'peek', fade: false }]);
    s.ctl.stop();
  });

  it('b4 r4: a finger held past HOLD_MAX_MS lets the moment start; then too late in it to be worth it, the sheet stays open', () => {
    const r = rig();
    r.tapCheck();
    r.finger();
    vi.advanceTimersByTime(HOLD_MAX_MS + 100);
    expect(r.holds).toEqual([true, false]); // (the moment never waits longer for the sheet)
    vi.advanceTimersByTime(STEP_MS - LATE_MS - 100); // (the finger still down…)
    r.lift();
    vi.advanceTimersByTime(3000);
    expect(r.calls).toEqual([]);
    r.ctl.stop();
  });

  it('b4 r4 (was: "the keyboard never moves it"): a check with Space or Enter (detail 0), or with the last input a key, makes way too', () => {
    const r = rig();
    r.keyCheck();
    expect(r.holds).toEqual([true]);
    vi.advanceTimersByTime(SETTLE_MS + 100);
    expect(r.calls).toEqual([{ rest: 'way', fade: false }]);
    r.ctl.stop();
    // a tap's click, but the keyboard came in before the sheet moved: it makes way rather than rest at the peek
    const s = rig();
    s.tapCheck();
    s.state.input = 'keyboard';
    vi.advanceTimersByTime(SETTLE_MS + 100);
    expect(s.calls).toEqual([{ rest: 'way', fade: false }]);
    s.ctl.stop();
  });

  it('a closed sheet (the peek) is never moved by a check, and holds nothing; the person moving it ends the rest at once', () => {
    const closed = rig({ open: false });
    closed.tapCheck();
    vi.advanceTimersByTime(4000);
    expect(closed.calls).toEqual([]);
    expect(closed.holds).toEqual([]);
    closed.ctl.stop();

    const r = rig();
    r.tapCheck();
    vi.advanceTimersByTime(SETTLE_MS + 100);
    r.ctl.rested();
    expect(r.ctl.info().resting).toBe(true);
    r.ctl.cancel(true); // (a tap on the handle or the peek: Home opens it itself)
    vi.advanceTimersByTime(8000);
    expect(r.calls).toEqual([{ rest: 'peek', fade: false }]);
    expect(r.ctl.info()).toMatchObject({ resting: false, planned: false });
    r.ctl.stop();
  });

  it('it comes back only once the moment itself is over (it may run past the step beat), STEP_OVER_MS at most', () => {
    const r = rig();
    r.tapCheck();
    r.state.stepping = true; // (the moment playing: the stage store's flag)
    vi.advanceTimersByTime(SETTLE_MS + 100);
    expect(r.calls).toEqual([{ rest: 'peek', fade: false }]);
    r.ctl.rested();
    vi.advanceTimersByTime(STEP_MS + 300); // (past the beat: the moment still plays)
    expect(r.calls).toHaveLength(1);
    r.state.stepping = false; // (its own end)
    vi.advanceTimersByTime(QUEUE_GAP_MS + 200);
    expect(r.last()).toBe(null);
    r.ctl.stop();

    // a flag that never comes down (the world stopped drawing) never keeps it down for good
    const s = rig();
    s.tapCheck();
    s.state.stepping = true;
    vi.advanceTimersByTime(SETTLE_MS + 100);
    s.ctl.rested();
    vi.advanceTimersByTime(STEP_MS + STEP_OVER_MS + QUEUE_GAP_MS + 300);
    expect(s.last()).toBe(null);
    s.ctl.stop();
  });

  it('a check in the peek while it rests keeps it resting until that moment ends too (and holds nothing: it has made way)', () => {
    const r = rig();
    r.tapCheck();
    vi.advanceTimersByTime(SETTLE_MS + 100);
    r.ctl.rested();
    vi.advanceTimersByTime(1500);
    r.tapCheck(); // (the peek's own check, during the rest)
    expect(r.holds).toEqual([true, false]);
    vi.advanceTimersByTime(STEP_MS - 200);
    expect(r.calls).toHaveLength(1);
    vi.advanceTimersByTime(QUEUE_GAP_MS + 400);
    expect(r.last()).toBe(null);
    r.ctl.stop();
  });

  it('reduced motion: it fades out where it is, then moves and fades in (no slide); the moment waits for the fade in', () => {
    const r = rig({ reduce: true });
    r.tapCheck();
    vi.advanceTimersByTime(SETTLE_MS + 100);
    expect(r.calls).toEqual([{ rest: null, fade: true }]);
    r.ctl.rested(); // (the fade out ending: not where it was sent yet)
    expect(r.holds).toEqual([true]);
    vi.advanceTimersByTime(FADE_MS);
    expect(r.calls).toEqual([
      { rest: null, fade: true },
      { rest: 'peek', fade: false },
    ]);
    r.ctl.rested();
    expect(r.holds).toEqual([true, false]);
    vi.advanceTimersByTime(STEP_MS + QUEUE_GAP_MS + FADE_MS + 300);
    expect(r.calls.slice(2)).toEqual([
      { rest: 'peek', fade: true },
      { rest: null, fade: false },
    ]);
    r.ctl.stop();
  });

  it('a Home card over the open sheet rests it at once, and it comes back after the last card has gone', () => {
    const r = rig();
    r.state.card = true;
    r.state.modal = true;
    r.ctl.card(true);
    expect(r.calls).toEqual([{ rest: 'peek', fade: false }]);
    r.ctl.rested();
    vi.advanceTimersByTime(5000);
    expect(r.calls).toHaveLength(1); // (as long as the card is up)
    r.state.card = false;
    r.state.modal = false;
    r.ctl.card(false);
    vi.advanceTimersByTime(QUEUE_GAP_MS - 200);
    expect(r.calls).toHaveLength(1); // (a card next in line gets a moment to say so)
    vi.advanceTimersByTime(400);
    expect(r.last()).toBe(null);
    r.ctl.stop();
  });

  it('a card next in line keeps it resting after the moment (no rise and fall between them), QUEUE_MAX_MS with nothing showing at most', () => {
    const r = rig();
    r.tapCheck();
    vi.advanceTimersByTime(SETTLE_MS + 100);
    r.ctl.rested();
    r.state.next = true; // (the day's bag is waiting for its turn)
    vi.advanceTimersByTime(STEP_MS + 3000);
    expect(r.calls).toHaveLength(1);
    // its card comes and goes
    r.state.card = true;
    r.ctl.card(true);
    r.state.next = false;
    vi.advanceTimersByTime(2000);
    r.state.card = false;
    r.ctl.card(false);
    vi.advanceTimersByTime(QUEUE_GAP_MS + 200);
    expect(r.last()).toBe(null);
    expect(r.calls).toHaveLength(2);
    r.ctl.stop();

    // a stale "next in line" never holds it for good
    const s = rig();
    s.tapCheck();
    vi.advanceTimersByTime(SETTLE_MS + 100);
    s.ctl.rested();
    s.state.next = true;
    vi.advanceTimersByTime(QUEUE_MAX_MS + 300);
    expect(s.last()).toBe(null);
    s.ctl.stop();
  });

  it('b4 r4 (was: "keyboard focus inside keeps it closed"): with keyboard focus inside, it comes back open and focus stays put', () => {
    const r = rig();
    r.tapCheck();
    vi.advanceTimersByTime(SETTLE_MS + 100);
    r.ctl.rested();
    const b = document.getElementById('other')!;
    b.focus();
    vi.advanceTimersByTime(STEP_MS + QUEUE_GAP_MS + 300);
    expect(r.last()).toBe(null); // (Home keeps the focused row in view as it comes back)
    expect(document.activeElement).toBe(b);
    r.ctl.stop();
  });

  it('the cards it waits for are the ones that come as cards (not a toast or a line); b4 r4: the queue counts the toasts between them', () => {
    expect(CARD_TURNS).toEqual(expect.arrayContaining(['trip', 'rooted', 'islet', 'find', 'week', 'evolution']));
    expect(CARD_TURNS).not.toContain('level');
    expect(CARD_TURNS).not.toContain('season');
    expect(CARD_TURNS).not.toContain('tomorrow');
    expect(QUEUE_TURNS).toEqual(expect.arrayContaining([...CARD_TURNS, 'level', 'place']));
    for (const line of ['season', 'visitor', 'tomorrow', 'intro', 'install', 'reminder'] as const) expect(QUEUE_TURNS).not.toContain(line);
  });
});

/* ------------------------------------------------------------------ the sequencer: what's next in line */

describe('celebrationNextIn: the next celebration in line', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-09T15:00:00Z') }));
  afterEach(() => vi.useRealTimers());

  it('is the first in ORDER of those that asked lately; a stale ask doesn’t count', () => {
    expect(celebrationNextIn(['trip'])).toBe(false);
    celebrationWaiting('trip');
    expect(celebrationNextIn(['trip'])).toBe(true);
    celebrationWaiting('level'); // (the level-up toast goes before the bag)
    expect(celebrationNextIn(['trip'])).toBe(false);
    expect(celebrationNextIn(['level'])).toBe(true);
    vi.advanceTimersByTime(ASK_TTL_MS + 100);
    expect(celebrationNextIn(['trip', 'level'])).toBe(false);
  });
});

/* ------------------------------------------------------------------ the snack tray on wide screens */

describe('placeTray: the snack tray clear of Mallow on wide screens', () => {
  const HUD = { right: 380, bottom: 140 };
  it('1280×800: above the dock column, right-aligned with it, in the sky right of the crown', () => {
    const dock = { left: 746, right: 794, top: 240, bottom: 504 };
    const p = placeTray(dock, 'column', 1280, 800, 16, HUD);
    expect(p.top).toBeUndefined();
    expect(p.bottom).toBe(800 - (240 - 8));
    expect(p.right).toBe(1280 - 794);
    expect(p.width).toBe(312);
    expect(p.origin).toBe('bottom right');
    // its box: x 482–794, ending 8 px above the dock; Mallow's top sits at 0.41 of the height (329 px)
    const top = 240 - 8 - TRAY_REM * 16;
    expect(top).toBeGreaterThanOrEqual(16);
    expect(240 - 8).toBeLessThan(329);
    expect(1280 - 794 - 312).toBeLessThan(1280 - 380 - 8); // (clear of the HUD: its left edge right of the HUD's)
  });

  it('a narrow wide screen (1024: the HUD in the way) or larger text: on the dock’s other side, over the Today panel', () => {
    const dock = { left: 490, right: 538, top: 230, bottom: 494 };
    const p = placeTray(dock, 'column', 1024, 768, 16, HUD);
    expect(p.top).toBe(230);
    expect(p.origin).toBe('top left');
    expect(1024 - p.right - p.width).toBe(538 + 8); // its left edge just right of the dock
    const big = placeTray({ left: 746, right: 794, top: 216, bottom: 480 }, 'column', 1280, 720, 20.8, HUD);
    expect(big.top).toBe(216); // (1.3× text: no room above the dock on a 720 px screen)
  });

  it('phones keep the fan’s tray above the nav; a row dock keeps the tray below it', () => {
    const fan = placeTray({ left: 318, right: 374, top: 400, bottom: 456 }, 'fan', 390, 844);
    expect(fan.bottom).toContain('var(--nav-h)');
    const row = placeTray({ left: 100, right: 380, top: 80, bottom: 130 }, 'row', 390, 844);
    expect(row.top).toBe(138);
  });
});

/* ------------------------------------------------------------------ toasts as stickers */

describe('toasts as stickers', () => {
  afterEach(() => {
    cleanup();
    useToasts.getState().clear();
  });

  it('a toast is a sticker card (paper, ink line), its icon seated, its action a 44 px pill; the level-up wears its star', () => {
    render(<ToastViewport />);
    act(() => {
      toast({ title: '+5 XP', body: 'Drink a glass of water', icon: <svg data-testid="icon" />, actionLabel: 'Undo', onAction: () => undefined });
    });
    const card = document.querySelector('[data-toast]')!;
    expect(card.className).toContain('tc-toast');
    expect(card.className).not.toContain('bg-forest');
    expect(screen.getByTestId('icon').parentElement!.className).toContain('tc-toast-art');
    const undo = screen.getByRole('button', { name: 'Undo' });
    expect(undo.className).toContain('tc-toast-act');
    expect(undo.className).toContain('min-h-11');
    act(() => {
      toast({ level: 8, title: 'Level 8!', body: '+10 Dewdrops for growing together' });
    });
    const badge = document.querySelector('.tc-level')!;
    expect(badge).not.toBeNull();
    expect(badge.getAttribute('aria-hidden')).toBe('true');
    expect(badge.hasAttribute('data-fade-only')).toBe(true); // (reduced motion: it only fades in)
    expect(badge.textContent).toBe('8');
    expect(screen.getByText('Level 8!')).toBeInTheDocument();
  });
});
