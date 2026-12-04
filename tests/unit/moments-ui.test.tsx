/**
 * Moments on screen: the speech chip on short phones, the Today reminder card's three days (Simplified too), a weekly
 * rhythm's return on a Monday and on a Wednesday, and Home's lazy moments (morning wake, a visitor's first arrival, a
 * set complete, an anniversary) through the host Home lends them. (b7 audit) The monthly time-lapse is quiet: no idle
 * thoughts and no lines while it is open, nothing left over after.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThoughtBubble, usePetLineStore } from '@/features/home/ThoughtBubble';
import { ReminderNudge } from '@/features/home/ReminderNudge';
import { SimplifiedToday } from '@/features/home/SimplifiedToday';
import { WelcomeBack } from '@/features/home/WelcomeBack';
import { WeekCard } from '@/features/home/WeekCard';
import { HomeMoments } from '@/features/home/moments/HomeMoments';
import { MOMENTS_HOST } from '@/features/home/momentsHost';
import { MORNING_LINES, TOMORROW_LINE } from '@/features/home/lines/moments';
import { useDisclosure } from '@/features/disclosure/unlocks';
import { emptyDisclosure } from '@/features/disclosure/rules';
import { useToasts } from '@/design-system';
import { gameEvents } from '@/game/core/events';
import { POSTCARDS } from '@/game/rules/postcards';
import { useStage } from '@/game/scene/stageStore';
import { todayKey } from '@/game/services/progression';
import { useExpeditions } from '@/stores/expeditionStore';
import { useHabits } from '@/stores/habitStore';
import { useMemories } from '@/stores/memoryStore';
import { useMoments } from '@/stores/momentsStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { useVisitors } from '@/stores/visitorStore';
import { addDays } from '@/utils/time';
// moment batch: one celebration at a time
import { __resetSequence, GAP_MS } from '@/features/home/moments/sequence';
// b7 audit: the monthly time-lapse is quiet
import { endTimelapse, startTimelapse } from '@/features/marks/timelapseStore';

const home = (...children: ReactNode[]) => render(createElement(MemoryRouter, null, ...children));
const setViewport = (w: number, h: number) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: w });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: h });
};

function resetAll() {
  localStorage.clear();
  gameEvents.clear();
  useSettings.getState().reset();
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
  useProgress.getState().reset();
  useHabits.getState().reset();
  useProfile.getState().reset();
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
  usePet.getState().reset();
  useMemories.getState().reset();
  useMoments.getState().reset();
  useVisitors.getState().reset();
  useExpeditions.getState().reset();
  useToasts.getState().clear();
  usePetLineStore.setState({ text: null, ambient: false });
  useStage.setState({ view: 'home', ready: true, splashUp: false, cinematic: null, petScreen: { x: 0.5, y: 0.4, visible: true }, band: null });
  document.documentElement.dataset.motion = 'reduced';
}

/** Hatched `daysAgo` days before today (12:00 UTC). */
function hatch(daysAgo: number) {
  const at = new Date(Date.now() - daysAgo * 86_400_000);
  at.setUTCHours(12, 0, 0, 0);
  useProgress.setState({ hatched: true, stage: 2, evolutionHistory: [{ stage: 1, at: at.toISOString(), xp: 0 }], showedUpDays: [addDays(todayKey(), -daysAgo)] });
  // (b7 morning: these tests are about other moments: today's morning reveal has already shown)
  useMoments.setState({ morningOn: todayKey() });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date('2026-12-09T15:00:00Z'));
  resetAll();
  setViewport(1024, 768);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  setViewport(1024, 768);
});

describe('the speech chip on short phones', () => {
  beforeEach(() => {
    const hud = document.createElement('div');
    hud.id = 'tc-hud';
    document.body.appendChild(hud);
  });
  afterEach(() => document.getElementById('tc-hud')?.remove());

  it('shows the same lines under the HUD at 390×664, where the bubble had nothing', () => {
    setViewport(390, 664);
    render(<ThoughtBubble hour={15} asleep={false} />);
    act(() => usePetLineStore.getState().say('There you are! I kept the garden cozy.'));
    const chip = document.querySelector('[data-chip]');
    expect(chip?.textContent).toBe('There you are! I kept the garden cozy.');
    act(() => vi.advanceTimersByTime(4300)); // the bubble's own timing (the chip then fades out)
    expect(usePetLineStore.getState().text).toBeNull();
  });

  it('a landscape phone gets the chip too; asleep, a cinematic or the open sheet show no line', () => {
    setViewport(844, 390);
    const chips = () => [...document.querySelectorAll('[data-chip]')].map((c) => c.textContent);
    const { rerender } = render(<ThoughtBubble hour={15} asleep={false} />);
    act(() => usePetLineStore.getState().say('Hello!'));
    expect(chips()).toEqual(['Hello!']);
    rerender(<ThoughtBubble hour={15} asleep />);
    act(() => usePetLineStore.getState().say('Asleep line'));
    expect(chips()).not.toContain('Asleep line');
    rerender(<ThoughtBubble hour={15} asleep={false} hidden />);
    act(() => usePetLineStore.getState().say('Sheet line'));
    expect(chips()).not.toContain('Sheet line');
    rerender(<ThoughtBubble hour={15} asleep={false} />);
    act(() => useStage.setState({ cinematic: { kind: 'evolve', from: 2, to: 3, startedAt: 0, phase: 'charging' } }));
    act(() => usePetLineStore.getState().say('Cinematic line'));
    expect(chips()).not.toContain('Cinematic line');
  });

  it('a tall phone keeps the bubble; idle chatter never cuts off a reply', () => {
    setViewport(390, 844);
    render(<ThoughtBubble hour={15} asleep={false} />);
    act(() => usePetLineStore.getState().say('Good morning! I slept like a seed.'));
    expect(document.querySelector('[data-chip]')).toBeNull();
    expect(screen.getAllByText('Good morning! I slept like a seed.').length).toBeGreaterThan(0);
    act(() => usePetLineStore.getState().say('The meadow smells like rain.', undefined, true));
    expect(usePetLineStore.getState().text).toBe('Good morning! I slept like a seed.');
  });
});

describe('the monthly time-lapse is quiet, like a cinematic or Watch mode (b7 audit)', () => {
  const chips = () => [...document.querySelectorAll('[data-chip]')].map((c) => c.textContent);
  beforeEach(() => {
    setViewport(844, 390); // (a landscape phone: Mallow's lines show as the chip, easy to read here)
    const hud = document.createElement('div');
    hud.id = 'tc-hud';
    document.body.appendChild(hud);
  });
  afterEach(() => {
    act(() => endTimelapse());
    document.getElementById('tc-hud')?.remove();
  });

  /** Every idle thought said from now on. */
  const idleSaid = () => {
    const said: string[] = [];
    const off = usePetLineStore.subscribe((st, prev) => {
      if (st.id !== prev.id && st.text && st.ambient) said.push(st.text);
    });
    return { said, off };
  };

  it('no idle thoughts while it plays (the first one, or the half-minute ones), and they come back after', () => {
    const rec = idleSaid();
    render(<ThoughtBubble hour={15} asleep={false} />);
    act(() => startTimelapse('2026-11', 'recap'));
    act(() => vi.advanceTimersByTime(70_000));
    expect(rec.said).toEqual([]);
    expect(chips()).toEqual([]);
    act(() => endTimelapse());
    act(() => vi.advanceTimersByTime(33_000));
    expect(rec.said).toHaveLength(1);
    rec.off();
  });

  it('a line said while it is open never shows over it and is let go, so it doesn’t turn up afterwards', () => {
    render(<ThoughtBubble hour={15} asleep={false} />);
    act(() => usePetLineStore.getState().say('The snail moved four pebbles.'));
    expect(chips()).toEqual(['The snail moved four pebbles.']);
    // opening it: the line showing goes at once
    act(() => startTimelapse('2026-11', 'recap'));
    expect(usePetLineStore.getState().text).toBeNull();
    // something says a line meanwhile (a timer's, a session's): not shown, and let go
    act(() => usePetLineStore.getState().say('The timer is done.'));
    expect(chips()).not.toContain('The timer is done.');
    expect(usePetLineStore.getState().text).toBeNull();
    act(() => vi.advanceTimersByTime(1500));
    act(() => endTimelapse());
    expect(usePetLineStore.getState().text).toBeNull();
    expect(chips()).not.toContain('The timer is done.');
    // closed: lines as usual (screen readers hear it at once; the chip follows once the old one has stepped out)
    act(() => usePetLineStore.getState().say('Hello.'));
    expect(usePetLineStore.getState().text).toBe('Hello.');
    expect(document.querySelector('p.sr-only[aria-live="polite"]')?.textContent).toBe('Hello.');
  });
});

describe('the Today reminder card', () => {
  const setup = (shownDays: number[]) => {
    const today = todayKey();
    useProgress.setState({ showedUpDays: [addDays(today, -1), today], sunbeam: { [today]: { keys: [`habit:h1:${today}`], claimed: false, goal: 3 } } });
    if (shownDays.length) useSettings.getState().setNotifications({ calendarNudgeDays: shownDays.map((d) => addDays(today, -d)).sort() });
  };

  it('shows on at most three different days, then lives only in Settings', () => {
    const shown = vi.fn();
    gameEvents.on('moment:shown', ({ kind }) => kind === 'reminder-card' && shown());
    setup([5, 3]);
    render(<ReminderNudge />);
    expect(screen.getByTestId('reminder-nudge')).toBeTruthy();
    expect(useSettings.getState().notifications.calendarNudgeDays).toEqual([addDays(todayKey(), -5), addDays(todayKey(), -3), todayKey()]);
    expect(shown).toHaveBeenCalledTimes(1);
    cleanup();
    // later today: still one of its three days
    render(<ReminderNudge />);
    expect(screen.getByTestId('reminder-nudge')).toBeTruthy();
    cleanup();
    // a fourth day: gone from Today
    vi.setSystemTime(new Date('2026-12-10T15:00:00Z'));
    setup([1, 4, 6]);
    useSettings.getState().setNotifications({ calendarNudgeDays: [addDays(todayKey(), -6), addDays(todayKey(), -4), addDays(todayKey(), -1)] });
    render(<ReminderNudge />);
    expect(screen.queryByTestId('reminder-nudge')).toBeNull();
  });

  it('keeps its gating and its "Not now" for good', () => {
    setup([]);
    useProgress.setState({ showedUpDays: [todayKey()] }); // only one day so far: a hello tomorrow (audit 2026-12-02)
    const { unmount } = render(<ReminderNudge />);
    expect(screen.getByTestId('reminder-nudge').textContent).toMatch(/Want a hello tomorrow\?/);
    unmount();
    useSettings.getState().reset();
    __resetSequence(); // (moment batch: a fresh start: the first showing's calm gap is over)
    setup([]);
    render(<ReminderNudge />);
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByTestId('reminder-nudge')).toBeNull();
    expect(useSettings.getState().notifications.calendarNudgeDismissed).toBe(true);
  });

  it('appears in Simplified mode too', () => {
    useSettings.getState().set({ experience: 'simplified' });
    useHabits.getState().addHabit({ title: 'Water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'anytime', schedule: { kind: 'daily' } });
    setup([]);
    home(createElement(SimplifiedToday));
    expect(screen.getByTestId('reminder-nudge')).toBeTruthy();
  });
});

describe('a weekly rhythm is welcomed, never "lapsed"', () => {
  for (const [day, label] of [
    ['2026-12-07T14:30:00Z', 'a Monday'],
    ['2026-12-09T14:30:00Z', 'a Wednesday'],
  ] as const) {
    it(`9 days away on ${label}: the hello, the gift and Week in bloom; no fresh start`, () => {
      vi.setSystemTime(new Date(day));
      resetAll();
      hatch(30);
      const today = todayKey();
      useProfile.setState({ lastActiveDay: addDays(today, -9) });
      useProgress.setState({ showedUpDays: [addDays(today, -30), addDays(today, -10), addDays(today, -9)] });
      home(createElement(WelcomeBack), createElement(WeekCard));
      act(() => vi.advanceTimersByTime(1000));
      expect(screen.getByRole('button', { name: 'Open' })).toBeTruthy(); // the gift
      expect(usePetLineStore.getState().text).toMatch(/Welcome back|There you are|Hello again|You’re here/);
      // moment batch: one celebration at a time — Week in bloom once the hello's wave and line are over, after a gap
      act(() => vi.advanceTimersByTime(3000));
      expect(screen.queryByRole('alertdialog', { name: 'Week in bloom' })).toBeNull();
      act(() => vi.advanceTimersByTime(3000 + GAP_MS));
      expect(screen.getByRole('alertdialog', { name: 'Week in bloom' })).toBeTruthy();
      expect(screen.queryByRole('alertdialog', { name: /fresh start/ })).toBeNull();
    });
  }

  it('20 days away: "A fresh start?" once; another long break within 30 days takes the gentle path', () => {
    hatch(60);
    const today = todayKey();
    useProfile.setState({ lastActiveDay: addDays(today, -20) });
    home(createElement(WelcomeBack), createElement(WeekCard));
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByRole('alertdialog', { name: /fresh start/ })).toBeTruthy();
    expect(screen.queryByRole('alertdialog', { name: 'Week in bloom' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Keep my plan' }));
    expect(useProfile.getState().freshStartOn).toBe(today);
    cleanup();
    // 16 days later, after another 15-day break
    vi.setSystemTime(new Date(Date.now() + 16 * 86_400_000));
    useProfile.setState({ lastActiveDay: addDays(todayKey(), -15) });
    useMemories.setState({ weekCardWeek: null });
    home(createElement(WelcomeBack), createElement(WeekCard));
    // (moment batch: Week in bloom after the hello's wave and line, and a calm gap)
    act(() => vi.advanceTimersByTime(5000 + GAP_MS + 1000));
    expect(screen.queryByRole('alertdialog', { name: /fresh start/ })).toBeNull();
    expect(screen.getByRole('alertdialog', { name: 'Week in bloom' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open' })).toBeTruthy();
  });
});

describe('Home’s quiet milestones', () => {
  const moments = () => home(createElement(HomeMoments, { host: MOMENTS_HOST }));

  it('the morning wake: tucked in last night, Home at 08:30 — it wakes up and says good morning', () => {
    vi.setSystemTime(new Date('2026-12-09T08:30:00Z'));
    hatch(10);
    usePet.setState({ asleep: true, lastCare: { tuck: Date.parse('2026-12-08T22:30:00Z') } });
    moments();
    act(() => vi.advanceTimersByTime(400));
    expect(usePet.getState().asleep).toBe(false);
    act(() => vi.advanceTimersByTime(1600));
    expect(MORNING_LINES).toContain(usePetLineStore.getState().text);
  });

  it('never inside the bedtime window, and never a nap the same afternoon', () => {
    vi.setSystemTime(new Date('2026-12-09T05:30:00Z'));
    hatch(10);
    usePet.setState({ asleep: true, lastCare: { tuck: Date.parse('2026-12-08T22:30:00Z') } });
    moments();
    act(() => vi.advanceTimersByTime(2000));
    expect(usePet.getState().asleep).toBe(true);
    cleanup();
    vi.setSystemTime(new Date('2026-12-09T17:00:00Z'));
    usePet.setState({ asleep: true, lastCare: { tuck: Date.parse('2026-12-09T14:00:00Z') } });
    moments();
    act(() => vi.advanceTimersByTime(2000));
    expect(usePet.getState().asleep).toBe(true);
  });

  it('a visitor’s first arrival: a line and a toast with its sticker, once; later arrivals stay quiet', () => {
    hatch(10);
    const water = useHabits.getState().addHabit({ title: 'Water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'anytime', schedule: { kind: 'daily' } });
    for (const d of [0, 1]) {
      const day = addDays(todayKey(), -d);
      useHabits.getState().setCompletion(`habit:${water.id}:${day}`, { key: `habit:${water.id}:${day}`, habitId: water.id, dateKey: day, at: `${day}T10:00:00.000Z`, xp: 5, lowEnergy: false });
    }
    useVisitors.setState({ firstVisits: { frog: todayKey() }, greeted: [] });
    const firsts = vi.fn();
    gameEvents.on('moment:shown', ({ kind }) => kind === 'first-time' && firsts());
    moments();
    act(() => vi.advanceTimersByTime(4000));
    expect(useToasts.getState().toasts).toHaveLength(0); // waits a moment first
    act(() => vi.advanceTimersByTime(3000));
    const t = useToasts.getState().toasts.at(-1);
    expect(t).toMatchObject({ title: 'A frog came by', actionLabel: 'Say hi', iconOnNarrow: true });
    expect(usePetLineStore.getState().text).toBe('A frog! It sits by the pond on your water days.');
    expect(useVisitors.getState().greeted).toEqual(['frog']);
    expect(firsts).toHaveBeenCalledTimes(1);
    cleanup();
    useToasts.getState().clear();
    moments();
    act(() => vi.advanceTimersByTime(10_000));
    expect(useToasts.getState().toasts).toHaveLength(0);
  });

  it('day one: the visitor toast doesn’t point at the Island journal before the Island tab is shown', () => {
    hatch(10);
    useDisclosure.setState({ ...emptyDisclosure(), origin: 'new' }); // a new garden's first day: no Island tab yet
    const water = useHabits.getState().addHabit({ title: 'Water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'anytime', schedule: { kind: 'daily' } });
    for (const d of [0, 1]) {
      const day = addDays(todayKey(), -d);
      useHabits.getState().setCompletion(`habit:${water.id}:${day}`, { key: `habit:${water.id}:${day}`, habitId: water.id, dateKey: day, at: `${day}T10:00:00.000Z`, xp: 5, lowEnergy: false });
    }
    useVisitors.setState({ firstVisits: { frog: todayKey() }, greeted: [] });
    moments();
    act(() => vi.advanceTimersByTime(7000));
    const t = useToasts.getState().toasts.at(-1);
    expect(t?.title).toBe('A frog came by');
    expect(t?.actionLabel).toBeUndefined();
    expect(t?.body).toBeUndefined();
    useDisclosure.setState({ ...emptyDisclosure() });
  });

  it('day one: after the first tiny step, Mallow mentions tomorrow once (not before a step, never again)', () => {
    hatch(0);
    useDisclosure.setState({ ...emptyDisclosure(), origin: 'new' }); // trips aren't shown yet
    const today = todayKey();
    moments();
    act(() => vi.advanceTimersByTime(15_000));
    expect(usePetLineStore.getState().text).not.toBe(TOMORROW_LINE); // no step yet
    act(() => useProgress.setState({ sunbeam: { [today]: { keys: [`habit:h1:${today}`], claimed: false, goal: 3 } } }));
    act(() => vi.advanceTimersByTime(5000));
    expect(usePetLineStore.getState().text).not.toBe(TOMORROW_LINE); // the step's own moment first
    act(() => vi.advanceTimersByTime(5000));
    expect(usePetLineStore.getState().text).toBe(TOMORROW_LINE);
    expect(useMoments.getState().tomorrowSaid).toBe(true);
    cleanup();
    usePetLineStore.setState({ text: null, ambient: false });
    moments();
    act(() => vi.advanceTimersByTime(15_000));
    expect(usePetLineStore.getState().text).toBeNull();
    useDisclosure.setState({ ...emptyDisclosure() });
  });

  it('later days, or a garden where trips are already shown, get no tomorrow line', () => {
    hatch(3);
    useDisclosure.setState({ ...emptyDisclosure(), origin: 'new' });
    const today = todayKey();
    useProgress.setState({ showedUpDays: [addDays(today, -3), today], sunbeam: { [today]: { keys: [`habit:h1:${today}`], claimed: false, goal: 3 } } });
    moments();
    act(() => vi.advanceTimersByTime(15_000));
    expect(usePetLineStore.getState().text).not.toBe(TOMORROW_LINE);
    cleanup();
    hatch(0);
    useDisclosure.setState({ ...emptyDisclosure(), origin: 'new', unlocked: { trips: today } });
    useProgress.setState({ sunbeam: { [today]: { keys: [`habit:h1:${today}`], claimed: false, goal: 3 } } });
    moments();
    act(() => vi.advanceTimersByTime(15_000));
    expect(usePetLineStore.getState().text).not.toBe(TOMORROW_LINE);
    expect(useMoments.getState().tomorrowSaid).toBe(false);
    useDisclosure.setState({ ...emptyDisclosure() });
  });

  it('a first visitor that already left passes quietly', () => {
    hatch(10);
    useVisitors.setState({ firstVisits: { owl: addDays(todayKey(), -3) }, greeted: [] });
    moments();
    act(() => vi.advanceTimersByTime(100));
    expect(useVisitors.getState().greeted).toEqual(['owl']);
    act(() => vi.advanceTimersByTime(10_000));
    expect(useToasts.getState().toasts).toHaveLength(0);
  });

  it('a set complete: a small card once, remembered; a riding postcard only counts once it is revealed', () => {
    hatch(10);
    const pond = POSTCARDS.filter((p) => p.set === 'pond');
    useProgress.setState({ postcards: pond.map((p, i) => ({ id: p.id, at: `2026-12-0${(i % 8) + 1}T12:00:00Z`, dateKey: `2026-12-0${(i % 8) + 1}` })) });
    // the last card rides in a packed trip: not yet
    const last = pond.at(-1)!.id;
    useExpeditions.setState({ current: { id: 'trip-x', kind: 'trip', world: 'env-meadow', storyId: 'x', postcardId: last, keepsakeId: null, tripNumber: 1, dateKey: todayKey(), packedAt: 0, departedAt: null, departedDay: null, returnedAt: null, toldAt: null } });
    moments();
    act(() => vi.advanceTimersByTime(6000));
    expect(screen.queryByRole('alertdialog', { name: 'Pond friends complete!' })).toBeNull();
    act(() => useExpeditions.setState({ current: null }));
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByRole('alertdialog', { name: 'Pond friends complete!' })).toBeTruthy();
    expect(useMoments.getState().celebrated).toEqual(['pond']);
    fireEvent.click(screen.getByRole('button', { name: 'Lovely' }));
    cleanup();
    moments();
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('an anniversary: 50 days together, once, with its line said once', () => {
    hatch(49);
    moments();
    act(() => vi.advanceTimersByTime(4000));
    expect(screen.getByRole('alertdialog', { name: '50 days together' })).toBeTruthy();
    expect(useMoments.getState().anniversaries).toEqual([50]);
    expect(usePetLineStore.getState().text).toBe('Day 50 together. Fifty is a good number.');
    fireEvent.click(screen.getByRole('button', { name: 'Thank you, Mallow' }));
    cleanup();
    moments();
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('waits its turn: never during the first-run tour', () => {
    hatch(49);
    useProfile.setState({ tutorialDone: false });
    moments();
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(useMoments.getState().anniversaries).toEqual([]);
  });
});

describe('in Garden and Memories', () => {
  beforeEach(() => {
    (Element.prototype as unknown as { scrollTo: () => void }).scrollTo = () => {};
  });

  // (journal track: the Island journal's page template gives the page its title; the body is the flowers)
  it('Pressed flowers: only the flowers you have (no empty slots), each with its day and note', async () => {
    const { PressedFlowers } = await import('@/features/garden/PressedFlowers');
    const { container } = render(<PressedFlowers />);
    expect(container.textContent).toBe(''); // nothing until the first one
    cleanup();
    useProfile.setState({ pressedFlowers: [{ id: 'forget-me-not', day: '2026-11-20' }, { id: 'daisy', day: '2026-12-03' }] });
    render(<PressedFlowers />);
    expect(within(screen.getByRole('list', { name: 'Pressed flowers' })).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByText(/of 16|\?/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Meadow daisy, pressed/ }));
    expect(screen.getByRole('alertdialog', { name: 'Meadow daisy' }).textContent).toMatch(/sunny middle/);
  });

  // (journal track: the album is the Island journal's Postcards page; only sets you have cards from show)
  it('the journal keeps a "complete" rosette on a finished set', async () => {
    const { PostcardAlbum } = await import('@/features/garden/PostcardAlbum');
    hatch(10);
    useProgress.setState({ postcards: POSTCARDS.filter((p) => p.set === 'sky').map((p) => ({ id: p.id, at: '2026-12-01T12:00:00Z', dateKey: '2026-12-01' })) });
    render(<PostcardAlbum />);
    expect(screen.getByRole('heading', { name: /Sky notes\s+Complete/ })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /Pond friends/ })).toBeNull();
  });

  it('Our year: "Our first weeks", the months you showed up, the first paper', async () => {
    const { YearPage } = await import('@/features/memories/YearPage');
    hatch(20);
    const today = todayKey();
    useProgress.setState((s) => ({ ...s, showedUpDays: [addDays(today, -20), addDays(today, -12), addDays(today, -2)] }));
    useMemories.setState({ notes: [{ id: 'n1', day: addDays(today, -12), text: 'A slow walk by the pond.', at: '' }] });
    home(createElement(YearPage));
    expect(screen.getByRole('heading', { name: 'Our first weeks' })).toBeTruthy();
    expect(screen.getByText(/You showed up on 3 days/)).toBeTruthy();
    expect(screen.getByText('A slow walk by the pond.')).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Days you showed up, by month' }).textContent).not.toMatch(/\b0 days\b/);
  });

  it('Our year after a year: "Our first year", dated by that year and counting only its days', async () => {
    const { YearPage } = await import('@/features/memories/YearPage');
    hatch(400);
    const today = todayKey();
    useProgress.setState((s) => ({ ...s, showedUpDays: [addDays(today, -400), addDays(today, -200), addDays(today, -10)] }));
    home(createElement(YearPage));
    expect(screen.getByRole('heading', { name: 'Our first year' })).toBeTruthy();
    expect(screen.getByText('November 4, 2025 – November 3, 2026')).toBeTruthy();
    expect(screen.queryByText(/days together/)).toBeNull();
    expect(screen.getByText(/You showed up on 2 days/)).toBeTruthy();
  });
});
