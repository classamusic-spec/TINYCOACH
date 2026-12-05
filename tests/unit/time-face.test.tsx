/**
 * b9 time, "Time you can see": the sun face and "Show time as".
 * - the face's rules: the sun's place by the share of time left, the band ahead of it and the trail behind, the halfway
 *   mark, the warm last part (the heads-up minute, or the last fifth of a short timer), plain steps under reduced
 *   motion, the end, and the sky's colours (a sunset's lavender halfway to gold, never grey);
 * - the preference (`tc.focus.v1` `showTimeAs`): its shape, old saves without it, a damaged value, backups;
 * - every surface showing or hiding the minutes by the choice (the quick timer's sheet, its HUD pill, the Focus screen,
 *   "Do it together"'s sheet and pill, Settings), while screen readers always get the minutes;
 * - the face drawn in every theme: day, dusk (dark), and high contrast's clear outlines.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { TodayPanel } from '@/features/home/TodayPanel';
import { TimerPillSlot, TodayToolsHost } from '@/features/focus/TodaySlots';
import { openTool, todayExtras, todayTools, useTodayTools } from '@/features/focus/todayTools';
import { startTogether } from '@/features/focus/toolActions';
import { HEADS_UP_MS } from '@/features/focus/quickTimer';
import {
  FACE,
  MINI,
  STEPS,
  WARM_MAX_MS,
  bandPath,
  drawnShare,
  facePalette,
  facePhase,
  halfwayMark,
  minutesLabel,
  mix,
  shareLeft,
  showsMinutes,
  showsPicture,
  skyAt,
  sunAt,
  trailPath,
  warmMs,
  warmthAt,
  wholeMinutes,
  SHOW_TIME_OPTIONS,
} from '@/features/focus/faceRules';
import { ShowTimeChoice, SunFace, TimeShow } from '@/features/focus/TimeFace';
import FocusScreen from '@/features/focus/FocusScreen';
import { CalmSettings } from '@/features/calm/CalmSettings';
import { FOCUS_PERSIST, normalizeFocus, showTimeAsOf, useFocus, type ShowTimeAs } from '@/stores/focusStore';
import { persistSpecFor } from '@/stores/persistRegistry';
import { useHabits, type HabitInput } from '@/stores/habitStore';
import { useProgress } from '@/stores/progressStore';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { useTogether } from '@/stores/togetherStore';
import { usePet } from '@/stores/petStore';
import { useStage } from '@/game/scene/stageStore';
import { gameEvents } from '@/game/core/events';
import { startFocus, pauseFocus } from '@/game/services/focusService';
import { useToasts, __resetLayers } from '@/design-system';
import { __resetTogether } from '@/features/together/actions';

const DAY = '2026-12-03';
const T0 = Date.parse(`${DAY}T10:00:00Z`);
const MIN = 60_000;

/* ================================================================== the rules */

describe('the sun face’s rules', () => {
  it('puts the sun on the left horizon at the start, at the top halfway, on the right horizon at the end', () => {
    const start = sunAt(1);
    expect(start.x).toBeCloseTo(FACE.cx - FACE.r, 9);
    expect(start.y).toBeCloseTo(FACE.cy, 9);
    const half = sunAt(0.5);
    expect(half.x).toBeCloseTo(FACE.cx, 6);
    expect(half.y).toBeCloseTo(FACE.cy - FACE.r, 6);
    const end = sunAt(0);
    expect(end.x).toBeCloseTo(FACE.cx + FACE.r, 6);
    expect(end.y).toBeCloseTo(FACE.cy, 6);
    // a quarter of the time gone: a quarter of the way along the arc (45° up from the left horizon)
    const q = sunAt(0.75);
    expect(q.x).toBeCloseTo(FACE.cx - FACE.r * Math.SQRT1_2, 6);
    expect(q.y).toBeCloseTo(FACE.cy - FACE.r * Math.SQRT1_2, 6);
    // the sun only ever moves one way: further along as less is left
    const xs = [1, 0.8, 0.6, 0.4, 0.2, 0].map((f) => sunAt(f).x);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    // out-of-range shares are held at the ends
    expect(sunAt(1.4)).toEqual(sunAt(1));
    expect(sunAt(-2)).toEqual(sunAt(0));
  });

  it('draws the time left as the arc ahead of the sun, and the time passed as the trail behind it', () => {
    expect(bandPath(1)).toBe(`M ${FACE.cx - FACE.r} ${FACE.cy} A ${FACE.r} ${FACE.r} 0 0 1 ${FACE.cx + FACE.r} ${FACE.cy}`);
    expect(bandPath(0.5)).toBe(`M ${FACE.cx} ${FACE.cy - FACE.r} A ${FACE.r} ${FACE.r} 0 0 1 ${FACE.cx + FACE.r} ${FACE.cy}`);
    expect(bandPath(0)).toBe('');
    expect(trailPath(1)).toBe('');
    expect(trailPath(0.5)).toBe(`M ${FACE.cx - FACE.r} ${FACE.cy} A ${FACE.r} ${FACE.r} 0 0 1 ${FACE.cx} ${FACE.cy - FACE.r}`);
    expect(trailPath(0)).toBe(`M ${FACE.cx - FACE.r} ${FACE.cy} A ${FACE.r} ${FACE.r} 0 0 1 ${FACE.cx + FACE.r} ${FACE.cy}`);
    // the band starts where the sun is, and the trail ends there
    const s = sunAt(0.3);
    expect(bandPath(0.3)).toMatch(new RegExp(`^M ${s.x.toFixed(2).replace(/\.?0+$/, '')} ${s.y.toFixed(2).replace(/\.?0+$/, '')} `));
    expect(trailPath(0.3).endsWith(`${Number(s.x.toFixed(2))} ${Number(s.y.toFixed(2))}`)).toBe(true);
    // the small face uses its own arc
    expect(bandPath(1, MINI)).toBe(`M ${MINI.cx - MINI.r} ${MINI.cy} A ${MINI.r} ${MINI.r} 0 0 1 ${MINI.cx + MINI.r} ${MINI.cy}`);
  });

  it('marks halfway with a short tick across the top of the arc', () => {
    const m = halfwayMark();
    expect(m.x).toBe(FACE.cx);
    expect(m.y1).toBeLessThan(FACE.cy - FACE.r);
    expect(m.y2).toBeGreaterThan(FACE.cy - FACE.r);
    expect(sunAt(0.5).x).toBeCloseTo(m.x, 6); // the sun is on the mark at halfway
  });

  it('warms the sky in the last part: the heads-up minute, or the last fifth of a timer under five minutes', () => {
    expect(WARM_MAX_MS).toBe(HEADS_UP_MS);
    expect(warmMs(2 * MIN)).toBe(24_000);
    expect(warmMs(5 * MIN)).toBe(MIN);
    expect(warmMs(10 * MIN)).toBe(MIN);
    expect(warmMs(25 * MIN)).toBe(MIN);
    expect(warmMs(30_000)).toBe(6_000);
    // a 10-minute timer: cool until its last minute, then warmer, gold at the end
    expect(warmthAt(5 * MIN, 10 * MIN)).toBe(0);
    expect(warmthAt(MIN, 10 * MIN)).toBe(0);
    expect(warmthAt(45_000, 10 * MIN)).toBeCloseTo(0.25, 6);
    expect(warmthAt(30_000, 10 * MIN)).toBeCloseTo(0.5, 6);
    expect(warmthAt(0, 10 * MIN)).toBe(1);
    // a 2-minute timer: its last 24 seconds (the heads-up minute would be half of it)
    expect(warmthAt(30_000, 2 * MIN)).toBe(0);
    expect(warmthAt(12_000, 2 * MIN)).toBeCloseTo(0.5, 6);
    // plain steps (reduced motion, low stimulation): thirds
    expect(warmthAt(59_000, 10 * MIN, true)).toBeCloseTo(1 / 3, 6);
    expect(warmthAt(30_000, 10 * MIN, true)).toBeCloseTo(2 / 3, 6);
    expect(warmthAt(10_000, 10 * MIN, true)).toBe(1);
    expect(warmthAt(MIN, 10 * MIN, true)).toBe(0);
  });

  it('names the phase: running, warm, paused (the sun stays) and the end', () => {
    expect(facePhase({ leftMs: 5 * MIN, plannedMs: 10 * MIN })).toBe('running');
    expect(facePhase({ leftMs: 30_000, plannedMs: 10 * MIN })).toBe('warm');
    expect(facePhase({ leftMs: 30_000, plannedMs: 10 * MIN, paused: true })).toBe('paused');
    expect(facePhase({ leftMs: 0, plannedMs: 10 * MIN })).toBe('end');
    expect(facePhase({ leftMs: 4 * MIN, plannedMs: 10 * MIN, ended: true })).toBe('end');
  });

  it('moves in plain steps under reduced motion: a step only once its time has passed, never ahead of the time', () => {
    const planned = 2 * MIN; // STEPS steps of 5 s
    expect(STEPS).toBe(24);
    const at = (passedMs: number, stepped: boolean) => drawnShare(shareLeft(planned - passedMs, planned), stepped);
    expect(at(0, true)).toBe(1);
    expect(at(4_000, true)).toBe(1);
    expect(at(5_000, true)).toBeCloseTo(23 / 24, 9);
    expect(at(9_999, true)).toBeCloseTo(23 / 24, 9);
    expect(at(60_000, true)).toBeCloseTo(0.5, 9);
    expect(at(planned, true)).toBe(0);
    for (let t = 0; t <= planned; t += 1_700) expect(at(t, true)).toBeGreaterThanOrEqual(at(t, false) - 1e-9);
    // without steps it is exact
    expect(at(4_000, false)).toBeCloseTo(1 - 4 / 120, 9);
  });

  it('says the minutes as the timers do (whole minutes, rounded up), for screen readers whatever the choice', () => {
    expect(wholeMinutes(2 * MIN)).toBe(2);
    expect(wholeMinutes(MIN + 1)).toBe(2);
    expect(wholeMinutes(MIN)).toBe(1);
    expect(wholeMinutes(1)).toBe(1);
    expect(wholeMinutes(0)).toBe(0);
    expect(minutesLabel(2 * MIN)).toBe('2 minutes left');
    expect(minutesLabel(59_000)).toBe('1 minute left');
    expect(showsPicture('both') && showsMinutes('both')).toBe(true);
    expect([showsPicture('picture'), showsMinutes('picture')]).toEqual([true, false]);
    expect([showsPicture('minutes'), showsMinutes('minutes')]).toEqual([false, true]);
    expect(SHOW_TIME_OPTIONS.map((o) => o.label)).toEqual(['Picture and minutes', 'Picture only', 'Minutes only']);
  });

  it('warms through a sunset’s lavender and peach, never a grey mix of blue and gold', () => {
    const p = facePalette({ dark: false, hc: false });
    expect(skyAt(p, 0)).toEqual({ top: p.skyTop, bottom: p.skyBottom });
    expect(skyAt(p, 0.5)).toEqual({ top: p.midTop, bottom: p.midBottom });
    expect(skyAt(p, 1)).toEqual({ top: p.warmTop, bottom: p.warmBottom });
    // halfway to gold is not the straight (grey) mix
    expect(skyAt(p, 0.5).top).not.toBe(mix(p.skyTop, p.warmTop, 0.5));
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mix('#102030', '#102030', 0.7)).toBe('#102030');
    // dusk in dark mode; high contrast draws the sky's edge and thicker ink
    expect(facePalette({ dark: true, hc: false }).name).toBe('dusk');
    expect(facePalette({ dark: false, hc: false }).outline).toBeNull();
    expect(facePalette({ dark: false, hc: true }).outline).toBe('#0b140f');
    expect(facePalette({ dark: true, hc: true }).outline).toBe('#ffffff');
    expect(facePalette({ dark: true, hc: true }).ink).toBeGreaterThan(facePalette({ dark: true, hc: false }).ink);
  });
});

/* ================================================================== the preference */

describe('"Show time as": the saved preference', () => {
  const old = { active: null, sessions: [], lastMinutes: 10, breakMinutes: 5, offerBreak: true };

  it('is absent in saves from before b9 (Picture and minutes), and kept when chosen', () => {
    expect(normalizeFocus(old)).toEqual(old);
    expect('showTimeAs' in normalizeFocus(old)).toBe(false);
    expect(showTimeAsOf(normalizeFocus(old))).toBe('both');
    for (const v of ['both', 'picture', 'minutes'] as const) expect(normalizeFocus({ ...old, showTimeAs: v })).toEqual({ ...old, showTimeAs: v });
    expect(FOCUS_PERSIST.normalize({ ...old, headsUp: false, showTimeAs: 'picture' })).toEqual({ ...old, headsUp: false, showTimeAs: 'picture' });
  });

  it('drops a damaged value (and keeps the rest)', () => {
    expect(normalizeFocus({ ...old, showTimeAs: 'sun' })).toEqual(old);
    expect(normalizeFocus({ ...old, showTimeAs: 2 })).toEqual(old);
    expect(normalizeFocus({ ...old, showTimeAs: null, headsUp: true })).toEqual({ ...old, headsUp: true });
  });

  it('is saved at once, and backups carry it', () => {
    useFocus.setState({ active: null, sessions: [], showTimeAs: undefined });
    useFocus.getState().setPrefs({ showTimeAs: 'minutes' });
    expect(JSON.parse(localStorage.getItem('tc.focus.v1')!).state.showTimeAs).toBe('minutes');
    expect(persistSpecFor('tc.focus.v1')!.normalize({ ...old, showTimeAs: 'picture' })).toMatchObject({ showTimeAs: 'picture' });
    useFocus.setState({ showTimeAs: undefined });
  });
});

/* ================================================================== on screen */

beforeAll(() => {
  (Element.prototype as unknown as { scrollTo: () => void }).scrollTo = () => {};
  (Element.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {};
  (Element.prototype as unknown as { animate: () => unknown }).animate = () => ({ onfinish: null, cancel: () => {}, finished: Promise.resolve() });
  // (jsdom has no ResizeObserver: the Focus screen measures its panel for the camera)
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

function reset(show?: ShowTimeAs) {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(T0);
  localStorage.clear();
  gameEvents.clear();
  __resetLayers();
  __resetTogether();
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0, motion: 'reduced', experience: 'standard', theme: 'light', highContrast: false });
  useSettings.setState({ calm: undefined } as never);
  useProgress.getState().reset();
  useProgress.getState().hatch();
  useHabits.getState().reset();
  useProfile.getState().reset();
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
  usePet.setState({ asleep: false, wokeAt: 0 });
  useFocus.setState({ active: null, sessions: [], quick: undefined, headsUp: undefined, showTimeAs: show });
  useTogether.setState({ session: null });
  useTodayTools.setState({ open: null, pick: null, picked: null, front: null, editing: null });
  useToasts.getState().clear();
  useStage.setState({ view: 'home', cinematic: null });
  document.documentElement.dataset.motion = 'reduced';
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const add = (title: string, extra: Partial<HabitInput> = {}) =>
  useHabits.getState().addHabit({ title, emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' }, ...extra });

const home = () =>
  render(
    <MemoryRouter>
      <TimerPillSlot />
      <TodayPanel />
      <TodayToolsHost where="home" />
    </MemoryRouter>,
  );

/** The visible words of an element (what a sighted person reads), without its accessible name. */
const shown = (el: Element) => el.textContent ?? '';

async function quickTimer(show: ShowTimeAs) {
  reset(show);
  await todayExtras.load();
  await todayTools.load();
  const water = add('Drink water');
  add('Make the bed');
  home();
  act(() => openTool({ kind: 'timer', habitId: water.id }));
  const sheet = await screen.findByRole('dialog', { name: 'Timer for Drink water' });
  fireEvent.click(within(sheet).getByRole('button', { name: 'Start a 2-minute timer' }));
  return within(sheet).findByRole('timer', { name: '2 minutes left' }).then((timer) => ({ sheet, timer }));
}

describe('the quick timer’s sheet follows the choice; screen readers always get the minutes', () => {
  it('Picture and minutes (the default): the sun face, with the minutes on its sky', async () => {
    const { sheet, timer } = await quickTimer(undefined as unknown as ShowTimeAs);
    const face = timer.querySelector('svg[data-time-face]')!;
    expect(face).not.toBeNull();
    expect(face.getAttribute('aria-hidden')).toBe('true');
    expect(face.getAttribute('data-phase')).toBe('running');
    expect(timer.querySelector('[data-minutes]')).toHaveTextContent('2minutes left');
    expect(timer).toHaveAttribute('aria-live', 'off');
    expect(within(sheet).getByRole('radio', { name: 'Picture and minutes' })).toHaveAttribute('aria-checked', 'true');
  });

  it('Picture only: the face and no digits; the timer’s name has the minutes', async () => {
    const { sheet, timer } = await quickTimer('picture');
    expect(timer.querySelector('svg[data-time-face]')).not.toBeNull();
    expect(timer.querySelector('[data-minutes]')).toBeNull();
    expect(shown(timer)).not.toMatch(/\d/);
    expect(timer).toHaveAccessibleName('2 minutes left');
    // a minute later: the heads-up note, and the face warms only in the last fifth of a 2-minute timer
    await act(async () => void vi.advanceTimersByTime(61_000));
    expect(within(sheet).getByRole('timer')).toHaveAccessibleName('1 minute left');
    expect(sheet).toHaveTextContent('One minute left.');
    expect(sheet.querySelector('svg[data-time-face]')!.getAttribute('data-phase')).toBe('running');
    await act(async () => void vi.advanceTimersByTime(40_000));
    expect(sheet.querySelector('svg[data-time-face]')!.getAttribute('data-phase')).toBe('warm');
    expect(shown(within(sheet).getByRole('timer'))).not.toMatch(/\d/);
  });

  it('Minutes only: the digits and no sun', async () => {
    const { timer } = await quickTimer('minutes');
    expect(timer.querySelector('svg[data-time-face]')).toBeNull();
    expect(shown(timer)).toBe('2minutes left');
    expect(timer).toHaveAccessibleName('2 minutes left');
  });

  it('changes at once from the sheet’s own choice (saved), and the arrow keys move it', async () => {
    const { sheet } = await quickTimer('both');
    const group = within(sheet).getByRole('radiogroup', { name: 'Show time as' });
    fireEvent.click(within(group).getByRole('radio', { name: 'Minutes only' }));
    expect(useFocus.getState().showTimeAs).toBe('minutes');
    expect(sheet.querySelector('svg[data-time-face]')).toBeNull();
    expect(within(sheet).getByRole('timer')).toHaveAccessibleName('2 minutes left');
    // one Tab stop; the arrows wrap round
    const radios = within(group).getAllByRole('radio');
    expect(radios.map((r) => r.tabIndex)).toEqual([-1, -1, 0]);
    fireEvent.keyDown(radios[2]!, { key: 'ArrowRight' });
    expect(useFocus.getState().showTimeAs).toBe('both');
    fireEvent.keyDown(radios[0]!, { key: 'End' });
    expect(useFocus.getState().showTimeAs).toBe('minutes');
    fireEvent.keyDown(radios[2]!, { key: 'ArrowLeft' });
    expect(useFocus.getState().showTimeAs).toBe('picture');
    expect(sheet.querySelector('svg[data-time-face]')).not.toBeNull();
  });

  it('at the end the sun rests on the horizon under a gold sky, with a check (Minutes only: just the check)', async () => {
    const { sheet } = await quickTimer('picture');
    await act(async () => void vi.advanceTimersByTime(125_000));
    expect(sheet).toHaveTextContent('Your 2 minutes are done.');
    const face = sheet.querySelector('svg[data-time-face]')!;
    expect(face.getAttribute('data-phase')).toBe('end');
    expect(face.getAttribute('data-left')).toBe('0.000');
    expect(face.getAttribute('data-warmth')).toBe('1.00');
    expect(face.querySelector('[data-check]')).not.toBeNull();
    expect(within(sheet).queryByRole('timer')).toBeNull();
    act(() => useFocus.getState().setPrefs({ showTimeAs: 'minutes' }));
    expect(sheet.querySelector('svg[data-time-face]')).toBeNull();
    expect(sheet.querySelector('[data-minutes-only]')).not.toBeNull();
  });
});

describe('the HUD pill follows the choice', () => {
  it('shows the disc and the minutes, the disc only ("Timer"), or the minutes only; its name always has the minutes', async () => {
    await quickTimer('both');
    const pill = () => screen.getByRole('button', { name: /^Timer: 2 minutes left for Drink water/ });
    expect(shown(pill())).toBe('2 min leftDrink water');
    expect(pill().querySelector('[data-time-disc]')).not.toBeNull();
    act(() => useFocus.getState().setPrefs({ showTimeAs: 'picture' }));
    expect(shown(pill())).toBe('TimerDrink water');
    expect(pill().querySelector('[data-time-disc]')).not.toBeNull();
    act(() => useFocus.getState().setPrefs({ showTimeAs: 'minutes' }));
    expect(shown(pill())).toBe('2 min leftDrink water');
    expect(pill().querySelector('[data-time-disc]')).toBeNull(); // no disc: a plain timer sign
    expect(pill().querySelector('svg.lucide-timer')).not.toBeNull();
  });
});

describe('the Focus screen follows the choice', () => {
  const focus = (show: ShowTimeAs) => {
    reset(show);
    useStage.setState({ view: 'focus' });
    act(() => void startFocus('Write the letter', 10, T0, { remember: false }));
    return render(
      <MemoryRouter>
        <FocusScreen />
      </MemoryRouter>,
    );
  };

  it('Picture and minutes: the sun face around its clock', () => {
    focus('both');
    const timer = screen.getByRole('timer');
    expect(timer).toHaveAccessibleName('10 minutes left');
    expect(timer.querySelector('svg[data-time-face]')).not.toBeNull();
    expect(timer.querySelector('[data-minutes]')).toHaveTextContent('10:00remaining');
  });

  it('Picture only: the face, no clock; paused, the sun stays and the face says “Paused”', async () => {
    focus('picture');
    const timer = screen.getByRole('timer');
    expect(shown(timer)).not.toMatch(/\d/);
    expect(timer).toHaveAccessibleName('10 minutes left');
    await act(async () => void vi.advanceTimersByTime(3 * MIN));
    const before = screen.getByRole('timer').querySelector('svg[data-time-face]')!.getAttribute('data-left');
    act(() => pauseFocus());
    await act(async () => void vi.advanceTimersByTime(2 * MIN));
    const face = screen.getByRole('timer').querySelector('svg[data-time-face]')!;
    expect(face.getAttribute('data-phase')).toBe('paused');
    expect(face.getAttribute('data-left')).toBe(before);
    expect(face.querySelector('[data-paused]')).toHaveTextContent('Paused');
    expect(screen.getByRole('timer')).toHaveAccessibleName('7 minutes left. Paused');
  });

  it('Minutes only: the clock and no sun', () => {
    focus('minutes');
    const timer = screen.getByRole('timer');
    expect(timer.querySelector('svg[data-time-face]')).toBeNull();
    expect(shown(timer)).toBe('10:00remaining');
  });
});

describe('“Do it together”: the small timer and the pill follow the choice', () => {
  async function together(show: ShowTimeAs) {
    reset(show);
    useSettings.getState().set({ motion: 'full' });
    document.documentElement.dataset.motion = 'full';
    await todayExtras.load();
    await todayTools.load();
    const bed = add('Make the bed', { category: 'household', size: 'small' });
    add('Drink water');
    home();
    act(() => startTogether(bed.id));
    const sheet = await screen.findByRole('dialog', { name: 'Doing Make the bed together' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'A 5-minute timer' }));
    return { sheet, timer: within(sheet).getByRole('timer') };
  }

  it('Picture and minutes: the small sun face and the words', async () => {
    const { timer } = await together('both');
    expect(timer).toHaveAccessibleName('5 minutes left');
    expect(timer.querySelector('svg[data-time-face="mini"]')).not.toBeNull();
    expect(shown(timer)).toBe('5 minutes left');
  });

  it('Picture only: the small face and “The timer is on.”; the pill shows a little disc instead of the minutes', async () => {
    const { sheet, timer } = await together('picture');
    expect(timer).toHaveAccessibleName('5 minutes left');
    expect(timer.querySelector('svg[data-time-face="mini"]')).not.toBeNull();
    expect(shown(timer)).toBe('The timer is on.');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close. Mallow keeps you company' }));
    const pill = await screen.findByRole('button', { name: /^Doing Make the bed together with Mallow: 5 minutes left/ });
    expect(shown(pill)).not.toMatch(/\d/);
    expect(pill.querySelector('[data-time-disc]')).not.toBeNull();
  });

  it('Minutes only: the words and no picture; the pill as before', async () => {
    const { sheet, timer } = await together('minutes');
    expect(timer.querySelector('svg[data-time-face]')).toBeNull();
    expect(shown(timer)).toBe('5 minutes left');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close. Mallow keeps you company' }));
    const pill = await screen.findByRole('button', { name: /^Doing Make the bed together with Mallow: 5 minutes left/ });
    expect(shown(pill)).toContain('Together · 5 min');
    expect(pill.querySelector('[data-time-disc]')).toBeNull();
  });
});

describe('Settings: “Show time as” in What helps you', () => {
  it('lists the three choices with a picture and a line each, and saves the one chosen', () => {
    reset(undefined as unknown as ShowTimeAs);
    useSettings.setState({ calm: { lowStim: false, fewerSurprises: false } } as never);
    render(
      <MemoryRouter>
        <CalmSettings />
      </MemoryRouter>,
    );
    const group = screen.getByRole('radiogroup', { name: 'Show time as' });
    const radios = within(group).getAllByRole('radio');
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false']);
    expect(radios[1]).toHaveTextContent('Picture onlyThe sun on its arc. No numbers.');
    expect(radios.every((r) => r.querySelector('svg'))).toBe(true);
    fireEvent.click(radios[2]!);
    expect(useFocus.getState().showTimeAs).toBe('minutes');
    expect(within(group).getByRole('radio', { name: /^Minutes only/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('How the timers show the time left. Screen readers always say the minutes.')).toBeInTheDocument();
  });
});

/* ================================================================== every theme */

describe('the face in every theme', () => {
  const draw = (props: Partial<Parameters<typeof SunFace>[0]> = {}) => {
    const { container } = render(<SunFace leftMs={5 * MIN} plannedMs={10 * MIN} {...props} />);
    return container.querySelector('svg[data-time-face]')!;
  };

  for (const [theme, hc] of [
    ['light', false],
    ['dark', false],
    ['light', true],
    ['dark', true],
  ] as const) {
    it(`${theme}${hc ? ', high contrast' : ''}: the sky, the band, the halfway mark, the island and the sun`, () => {
      reset('both');
      useSettings.getState().set({ theme, highContrast: hc });
      const p = facePalette({ dark: theme === 'dark', hc });
      const svg = draw({ center: { big: '5', small: 'minutes left' } });
      expect(svg.getAttribute('data-palette')).toBe(theme === 'dark' ? 'dusk' : 'day');
      expect(svg.getAttribute('data-contrast')).toBe(hc ? 'high' : 'normal');
      expect(svg.querySelector('[data-sky]')!.getAttribute('data-top')).toBe(p.skyTop);
      expect(svg.querySelector('[data-band] path')).not.toBeNull();
      expect(svg.querySelector('[data-halfway]')).not.toBeNull();
      expect(svg.querySelector('[data-sun]')).not.toBeNull();
      expect(svg.querySelector('[data-minutes]')).toHaveTextContent('5minutes left');
      // high contrast: the sky's edge drawn clearly
      const outline = facePalette({ dark: theme === 'dark', hc: true }).outline;
      const edge = [...svg.querySelectorAll('path')].filter((x) => x.getAttribute('stroke') === outline);
      expect(edge.length > 0).toBe(hc);
    });
  }

  it('the warm part and the end: gold in day and in dusk', () => {
    for (const theme of ['light', 'dark'] as const) {
      reset('both');
      useSettings.getState().set({ theme });
      const p = facePalette({ dark: theme === 'dark', hc: false });
      const warm = draw({ leftMs: 30_000 });
      expect(warm.getAttribute('data-phase')).toBe('warm');
      expect(warm.querySelector('[data-sky]')!.getAttribute('data-top')).toBe(p.midTop);
      cleanup();
      const end = draw({ leftMs: 0 });
      expect(end.getAttribute('data-phase')).toBe('end');
      expect(end.querySelector('[data-sky]')!.getAttribute('data-top')).toBe(p.warmTop);
      expect(end.querySelector('[data-band] path')!.getAttribute('d')).toBe('');
      cleanup();
    }
  });

  it('plain steps: the drawn share holds still between steps', () => {
    reset('both');
    const at = (leftMs: number) => {
      const svg = draw({ leftMs, plannedMs: 2 * MIN, stepped: true });
      const v = svg.getAttribute('data-left');
      cleanup();
      return v;
    };
    expect(at(2 * MIN - 1_000)).toBe('1.000');
    expect(at(2 * MIN - 4_900)).toBe('1.000');
    expect(at(2 * MIN - 5_000)).toBe((23 / 24).toFixed(3));
  });

  it('TimeShow keeps the timer’s role and label whatever it shows', () => {
    reset('both');
    for (const as of ['both', 'picture', 'minutes'] as const) {
      render(<TimeShow as={as} leftMs={3 * MIN} plannedMs={5 * MIN} label="3 minutes left" big="3" small="minutes left" faceClassName="w-48" />);
      const t = screen.getByRole('timer');
      expect(t).toHaveAccessibleName('3 minutes left');
      expect(t).toHaveAttribute('aria-live', 'off');
      expect(!!t.querySelector('svg[data-time-face]')).toBe(as !== 'minutes');
      expect(/\d/.test(shown(t))).toBe(as !== 'picture');
      cleanup();
    }
    render(<ShowTimeChoice />);
    expect(screen.getAllByRole('radio')).toHaveLength(3);
  });
});
