/**
 * Flavor pass, shell — calm by design on screen: the tab bar (Home · Habits · Island · Settings, the Island tab from the
 * second day, no Coach tab), the quiet introductions (one note, Show me / OK, the "what moved" note), the tour (day one
 * is two tips; "Show me" walks the new parts), the short-phone lane (one thing at a time), the HUD's details, the gates
 * on Today, Settings → Help and the "Talk it through" screen.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetLayers, useToasts, useToastSlot } from '@/design-system';
import { AppShell } from '@/app/AppShell';
import { IntroNotes } from '@/features/disclosure/IntroNotes';
import { INTRO_COPY, introMarks } from '@/features/disclosure/copy';
import { showSpotlight, useSpotlight } from '@/features/disclosure/spotlight';
import { __resetDisclosure, useDisclosure } from '@/features/disclosure/unlocks';
import { QUIET } from '@/features/disclosure/rules';
import { qaRecord } from '@/features/disclosure/intro';
import { setHost } from '@/features/home/moments/host';
import { MOMENTS_HOST } from '@/features/home/momentsHost';
import { CoachMarks } from '@/features/home/CoachMarks';
import { CareDock } from '@/features/home/CareDock';
import { HomeHud } from '@/features/home/HomeHud';
import { usePet } from '@/stores/petStore';
import { hudDetailRows } from '@/features/home/HudDetails';
import { ThoughtBubble, usePetLineStore } from '@/features/home/ThoughtBubble';
import { TodayPanel } from '@/features/home/TodayPanel';
import { SunbeamTrail, RewardChips } from '@/features/home/TodayBits';
import SettingsScreen from '@/features/settings/SettingsScreen';
import CoachScreen from '@/features/coach/CoachScreen';
import { CRISIS_TEXT } from '@/game/services/coachService';
import { useStage } from '@/game/scene/stageStore';
import { useHabits } from '@/stores/habitStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';

// The notes wait for a calm Home: calmNow() reads what Home lends the moments chunk, so it is stood in for here.
const calm = vi.hoisted(() => ({ now: true }));
vi.mock('@/features/home/moments/calm', () => ({ calmNow: () => calm.now }));
vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return { ...actual, AnimatePresence: ({ children }: { children?: ReactNode }) => children };
});

const TODAY = '2026-12-04';
const setViewport = (w: number, h: number) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: w });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: h });
};
const day = (spec: string) => useDisclosure.setState(qaRecord(spec, TODAY)!);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date(`${TODAY}T15:00:00Z`));
  __resetLayers();
  __resetDisclosure();
  localStorage.clear();
  calm.now = true;
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
  useProfile.getState().reset();
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
  useProgress.getState().reset();
  useProgress.setState({ hatched: true, stage: 1 });
  useHabits.getState().reset();
  useToasts.getState().clear();
  useToastSlot.setState({ slot: null, stackBottom: null });
  usePetLineStore.setState({ text: null, ambient: false, waiting: false });
  useStage.setState({ view: 'home', cinematic: null, petScreen: { x: 0.5, y: 0.45, visible: true }, band: { top: 0.2, bottom: 0.6, left: 0, right: 1 } });
  showSpotlight(null);
  setHost(MOMENTS_HOST); // (HomeMoments lends the notes what Home's first load has)
  Element.prototype.scrollIntoView ??= () => undefined;
  Element.prototype.scrollTo ??= () => undefined;
  setViewport(390, 844);
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
  vi.useRealTimers();
});

describe('the tab bar', () => {
  const shell = (path: string) =>
    render(
      createElement(
        MemoryRouter,
        { initialEntries: [path] },
        createElement(Routes, null, createElement(Route, { path: '*', element: createElement(AppShell) })),
      ),
    );
  const tabs = () => within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link').map((a) => a.textContent);

  it('day one: Home · Habits · Settings; the demo coach is not a tab', () => {
    day('day:1');
    shell('/');
    expect(tabs()).toEqual(['Home', 'Habits', 'Settings']);
    expect(screen.queryByRole('link', { name: /Coach/ })).toBeNull();
  });

  it('from the second day: Home · Habits · Island · Settings; Island lights on /island and on /garden', () => {
    day('day:2');
    shell('/garden?tab=keepsakes');
    expect(tabs()).toEqual(['Home', 'Habits', 'Island', 'Settings']);
    const island = screen.getByRole('link', { name: 'Island' });
    expect(island).toHaveAttribute('href', '/island');
    expect(island).toHaveAttribute('aria-current', 'page');
    expect(island.id).toBe('tc-nav-island');
  });
});

describe('quiet introductions', () => {
  function today() {
    const slot = document.createElement('div');
    slot.id = 'tc-today-notice';
    document.body.appendChild(slot);
    return render(createElement(MemoryRouter, null, createElement(IntroNotes)));
  }

  it('one note for the parts that appeared together, once Home is calm; OK answers it', () => {
    day('day:2');
    calm.now = false;
    today();
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.queryByTestId('intro-note')).toBeNull(); // never over a story, a dialog, the tour…
    calm.now = true;
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByTestId('intro-note')).toBeNull(); // it settles first
    act(() => vi.advanceTimersByTime(1000));
    const note = screen.getByTestId('intro-note');
    expect(note).toHaveTextContent('New: the Island tab, exploring and Watch.');
    // it stays once it has appeared, even when Home is busy again
    calm.now = false;
    act(() => vi.advanceTimersByTime(2000));
    fireEvent.click(within(screen.getByTestId('intro-note')).getByRole('button', { name: 'OK' }));
    expect(useDisclosure.getState().introduced).toMatchObject({ island: TODAY, trips: TODAY, watch: TODAY });
    expect(screen.queryByTestId('intro-note')).toBeNull();
  });

  it('Show me asks the tour for a spotlight on each new part, top to bottom; its end answers the note', () => {
    day('day:3');
    today();
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByTestId('intro-note')).toHaveTextContent('New: Week in bloom, bonus quests and the wardrobe.');
    fireEvent.click(screen.getByRole('button', { name: 'Show me' }));
    const req = useSpotlight.getState().request!;
    expect(req.marks.map((m) => m.title)).toEqual(['Week in bloom', 'Bonus quests', 'The wardrobe']);
    act(() => req.done());
    expect(useDisclosure.getState().introduced.quests).toBe(TODAY);
  });

  it('a garden from before this version: the "what moved" note, once, with OK', () => {
    day('kept');
    today();
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByTestId('moved-note')).toHaveTextContent('The Garden is now the Island. The demo coach is in Settings → Help.');
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(useDisclosure.getState().moved).toBe('seen');
    expect(screen.queryByTestId('moved-note')).toBeNull();
  });

  it('with fewer surprises it waits behind the Calm note: listed as waiting, shown on its turn, then it stays', async () => {
    const gate = await import('@/features/calm/momentGate');
    gate.__resetMomentGate();
    useSettings.setState({ calm: { lowStim: false, fewerSurprises: true } } as never);
    day('day:2');
    today();
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.queryByTestId('intro-note')).toBeNull();
    expect(gate.useMomentGate.getState().waiting).toContain('introductions');
    act(() => {
      gate.showNext(); // the Calm note's "Show me"
    });
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByTestId('intro-note')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(10_000)); // its turn ends (it stopped asking); the note stays until answered
    expect(screen.getByTestId('intro-note')).toBeInTheDocument();
    expect(gate.useMomentGate.getState().turn).toBeNull();
    gate.__resetMomentGate();
    useSettings.setState({ calm: { lowStim: false, fewerSurprises: false } } as never);
  });

  it('the override (and an answered garden) shows no notes; no other line or toast is cut into', () => {
    day('all');
    today();
    act(() => vi.advanceTimersByTime(4000));
    expect(screen.queryByRole('status')).toBeNull();
    cleanup();
    day('day:2');
    act(() => usePetLineStore.getState().say('Hello.'));
    today();
    act(() => vi.advanceTimersByTime(2500));
    expect(screen.queryByTestId('intro-note')).toBeNull();
    act(() => vi.advanceTimersByTime(4500));
    expect(screen.getByTestId('intro-note')).toBeInTheDocument();
  });

  it('every part has literal copy, and the trips spotlight is the Sunbeam (the tour’s old trip tip)', () => {
    const marks = introMarks(['island', 'trips', 'watch', 'week', 'quests', 'wardrobe'], 'Mallow');
    expect(marks.map((m) => m.target)).toEqual(['tc-watch-button', '[data-testid="week-strip"]', 'tc-sunbeam', 'tc-bonus-quests', 'tc-nav-island', 'tc-nav-island']);
    expect(marks.find((m) => m.target === 'tc-sunbeam')!.body).toBe('Mallow can explore the island now. Your first step of the day packs its bag.');
    for (const m of marks) expect(m.body).not.toMatch(/!|streak|missed|don’t forget|hurry/i);
    expect(INTRO_COPY.newThings(['quests'])).toBe('New: bonus quests.');
  });
});

describe('the tour', () => {
  const targets = (...ids: string[]) => {
    for (const id of ids) {
      const el = document.createElement('div');
      el.id = id;
      el.appendChild(document.createElement('span'));
      document.body.appendChild(el);
    }
  };
  const start = () => {
    render(createElement(CoachMarks));
    act(() => vi.advanceTimersByTime(4600));
    return screen.getByRole('dialog');
  };

  it('day one: the next step and care only — no Sunbeam tip, no night tip', () => {
    vi.setSystemTime(new Date(`${TODAY}T21:00:00Z`)); // evening: the night tip would come if trips were shown
    day('day:1');
    useProfile.setState({ tutorialDone: false });
    targets('tc-next-step', 'tc-care-dock', 'tc-sunbeam');
    const tour = start();
    expect(tour).toHaveTextContent('Quick tour · 1 of 2');
    fireEvent.click(within(tour).getByRole('button', { name: 'Next' }));
    expect(tour).toHaveTextContent('Care, whenever you like');
    fireEvent.click(within(tour).getByRole('button', { name: 'Got it' }));
    expect(useProfile.getState().tutorialDone).toBe(true);
  });

  it('once trips are shown (a demo, a garden from before) the Sunbeam tip is back', () => {
    day('day:2');
    useProfile.setState({ tutorialDone: false });
    targets('tc-next-step', 'tc-care-dock', 'tc-sunbeam');
    expect(start()).toHaveTextContent('Quick tour · 1 of 3');
  });

  it('"Show me": a spotlight on the parts that are on screen, never the first-run tour; Close answers it', () => {
    targets('tc-sunbeam', 'tc-nav-island');
    const done = vi.fn();
    render(createElement(CoachMarks));
    act(() => showSpotlight({ marks: introMarks(['island', 'trips', 'watch'], 'Mallow'), done }));
    const spot = screen.getByRole('dialog');
    // (no Watch button on this page: two of three)
    expect(spot).toHaveTextContent('New · 1 of 2');
    expect(spot).toHaveTextContent('Exploring');
    fireEvent.click(within(spot).getByRole('button', { name: 'Next' }));
    expect(spot).toHaveTextContent('The Island tab');
    fireEvent.click(within(spot).getByRole('button', { name: 'Close' }));
    expect(done).toHaveBeenCalledTimes(1);
    expect(useSpotlight.getState().request).toBeNull();
    expect(useProfile.getState().tutorialDone).toBe(true);
  });

  it('nothing to show (no targets on screen): the request ends at once', () => {
    const done = vi.fn();
    render(createElement(CoachMarks));
    act(() => showSpotlight({ marks: introMarks(['watch'], 'Mallow'), done }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(done).toHaveBeenCalledTimes(1);
  });
});

describe('the short-phone lane: one thing at a time', () => {
  beforeEach(() => {
    const hud = document.createElement('div');
    hud.id = 'tc-hud';
    document.body.appendChild(hud);
  });
  const chip = () => document.querySelector('[data-chip]')?.textContent ?? null;
  // Home's toast lane under the HUD, and a toast in it (or gone)
  const toastIn = () => {
    useToastSlot.setState({ slot: { edge: 'top', offset: 100, left: 16, right: 100, single: true } });
    useToasts.setState({ toasts: [{ id: 1, title: 'Winter on the island' }] });
  };
  const toastGone = () => useToasts.setState({ toasts: [] });

  it('while a toast is in the lane, Mallow’s line waits (screen readers hear it at once), then gets its full time', () => {
    setViewport(390, 664);
    render(createElement(ThoughtBubble, { hour: 10, asleep: false }));
    act(() => toastIn()); // a toast under the HUD
    act(() => usePetLineStore.getState().say('Snow. The island went quiet.', 5200));
    expect(chip()).toBeNull();
    expect(screen.getByText('Snow. The island went quiet.', { selector: 'p.sr-only' })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(6000)); // longer than the line's own time: it waited, untouched
    expect(usePetLineStore.getState().text).toBe('Snow. The island went quiet.');
    act(() => toastGone()); // the toast is gone
    expect(chip()).toBe('Snow. The island went quiet.');
    act(() => vi.advanceTimersByTime(5000));
    expect(chip()).toBe('Snow. The island went quiet.');
    act(() => vi.advanceTimersByTime(300));
    expect(usePetLineStore.getState().text).toBeNull();
  });

  // (b4/home, one message lane: taller phones used to show the bubble beside a toast; now every phone takes turns)
  it('idle chatter skips its turn while a toast is there; taller phones wait for the toast too, then show the bubble', () => {
    setViewport(390, 664);
    const { unmount } = render(createElement(ThoughtBubble, { hour: 10, asleep: false }));
    act(() => toastIn());
    act(() => usePetLineStore.getState().say('The pond is flat today.', undefined, true));
    expect(chip()).toBeNull();
    expect(usePetLineStore.getState().waiting).toBe(false);
    unmount();
    setViewport(390, 844);
    render(createElement(ThoughtBubble, { hour: 10, asleep: false }));
    act(() => usePetLineStore.getState().say('Hello.')); // (the toast is still there: the line waits its turn)
    expect(screen.getAllByText('Hello.')).toHaveLength(1); // only the screen-reader line
    expect(usePetLineStore.getState().waiting).toBe(true);
    act(() => toastGone());
    expect(screen.getAllByText('Hello.').length).toBeGreaterThan(1); // the bubble, in the lane, and the screen-reader line
    expect(document.querySelector('[data-lane-item]')).not.toBeNull();
    expect(chip()).toBeNull(); // a bubble, not the short phones' chip
  });

  it('a line still waiting when Home closes is not said later', () => {
    setViewport(390, 664);
    const { unmount } = render(createElement(ThoughtBubble, { hour: 10, asleep: false }));
    act(() => toastIn());
    act(() => usePetLineStore.getState().say('Done. I will tell the reeds.'));
    unmount();
    expect(usePetLineStore.getState().text).toBeNull();
  });
});

describe('the care dock and the HUD: no badges, no Dewdrop target on Home', () => {
  it('care just given shows a soft ring in its own colour, not a pink corner heart', () => {
    usePet.getState().reset();
    render(createElement(MemoryRouter, null, createElement(CareDock)));
    const water = screen.getByRole('button', { name: /^Water / });
    expect(water.querySelector('[data-fresh]')).toBeNull();
    fireEvent.click(water);
    expect(screen.getByRole('button', { name: /^Water / }).querySelector('[data-fresh]')).not.toBeNull();
    expect(document.querySelector('[class*="ff8fb0"]')).toBeNull();
  });

  it('Home’s HUD has no Dewdrops target (a step’s Dewdrop orb is skipped there), whatever is shown', () => {
    day('all');
    render(createElement(MemoryRouter, null, createElement(HomeHud, { hour: 10 })));
    expect(document.getElementById('tc-dew-target')).toBeNull();
    expect(document.getElementById('tc-xp-target')).not.toBeNull();
  });
});

describe('the HUD’s details', () => {
  it('days showed up, the next form after N more days, the level; Dewdrops once the wardrobe is shown', () => {
    // (arc batch: Budling 3 · Blossom 30; the next islet shows from the start)
    const rows = hudDetailRows({ stage: 1, showedUpDays: ['2026-12-03'], today: TODAY, xp: 60, dew: null });
    expect(rows).toEqual([
      { label: 'Days showed up', value: '1' },
      { label: 'Next form', value: 'Budling, after 2 more days showed up' },
      { label: 'Next islet', value: 'After 59 more days showed up' },
      { label: 'Level', value: '2' },
    ]);
    const later = hudDetailRows({ stage: 2, showedUpDays: ['2026-11-30', '2026-12-01', '2026-12-02'], today: TODAY, xp: 0, dew: 42 });
    expect(later).toContainEqual({ label: 'Next form', value: 'Blossom, after 27 more days showed up' });
    expect(later).toContainEqual({ label: 'Dewdrops', value: '42' });
    const due = hudDetailRows({ stage: 1, showedUpDays: ['2026-12-01', '2026-12-02', '2026-12-03'], today: TODAY, xp: 0, dew: null });
    expect(due).toContainEqual({ label: 'Next form', value: 'Budling, ready now' });
    const prism = hudDetailRows({ stage: 5, showedUpDays: Array.from({ length: 50 }, (_, i) => `2026-0${1 + Math.floor(i / 28)}-${String(1 + (i % 28)).padStart(2, '0')}`), today: TODAY, xp: 0, dew: null });
    expect(prism).toContainEqual({ label: 'Form', value: 'Prism Guardian, fully grown' });
    expect(prism.find((r) => r.label === 'Next islet')?.value).toMatch(/^After \d+ more days showed up$/);
  });
});

describe('Today on day one', () => {
  const panel = () => render(createElement(MemoryRouter, null, createElement(TodayPanel)));

  // (b4/home, fewer numbers on Home rows: the rewards are no longer on Today at rest; a row's options say them, with
  // Dewdrops once the wardrobe is shown)
  it('no week strip and no bonus quests until the third day; no count pills; no Dewdrops chip before the wardrobe', () => {
    day('day:1');
    for (const title of ['Drink water', 'Stretch']) {
      useHabits.getState().addHabit({ title, emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' } });
    }
    panel();
    expect(screen.queryByTestId('week-strip')).toBeNull();
    expect(document.getElementById('tc-bonus-quests')).toBeNull();
    expect(screen.queryByText(/^\d+\/\d+$/)).toBeNull();
    expect(screen.getByText('0 of 2 done', { selector: '.sr-only' })).toBeInTheDocument();
    expect(screen.queryByText(/Dewdrop/)).toBeNull();
    expect(screen.queryByText(/XP/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Stretch — show options/ }));
    expect(screen.getByText(/When it’s done/)).toHaveTextContent('+5 XP');
    expect(screen.queryByText(/Dewdrop/)).toBeNull();
    cleanup();
    day('day:3');
    panel();
    expect(screen.getByTestId('week-strip')).toBeInTheDocument();
    expect(document.getElementById('tc-bonus-quests')).not.toBeNull();
    expect(screen.queryByText(/XP/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Stretch — show options/ }));
    expect(screen.getAllByText(/Dewdrop/).length).toBeGreaterThan(0);
  });

  it('the Sunbeam says no countdown; screen readers keep the count', () => {
    render(createElement(SunbeamTrail, { count: 1, goal: 4, petName: 'Mallow' }));
    expect(screen.getByText('A ray for each tiny step')).toBeInTheDocument();
    expect(screen.queryByText(/more tiny step/)).toBeNull();
    expect(screen.getByRole('progressbar', { name: /Sunbeam/ })).toHaveAttribute('aria-valuetext', '1 of 4 tiny steps');
    cleanup();
    day('day:1');
    render(createElement(RewardChips, { xp: 5, dew: 1 }));
    expect(screen.getByText(/\+5 XP/)).toBeInTheDocument();
    expect(screen.queryByText(/\+1/)).toBeNull();
  });
});

describe('Settings → Help and "Talk it through"', () => {
  it('Help has the demo coach first; the Bonus quests switch waits for the quests', () => {
    day('day:1');
    render(createElement(MemoryRouter, null, createElement(SettingsScreen)));
    const help = screen.getByRole('region', { name: 'Help' });
    const coach = within(help).getByRole('link', { name: /Talk it through \(demo, offline\)/ });
    expect(coach).toHaveAttribute('href', '/coach');
    expect(screen.queryByRole('switch', { name: /Bonus quests/ })).toBeNull();
    cleanup();
    day('day:3');
    render(createElement(MemoryRouter, null, createElement(SettingsScreen)));
    expect(screen.getByRole('switch', { name: /Bonus quests/ })).toBeInTheDocument();
  });

  it('the screen is "Talk it through", Mallow speaks, the demo label and the crisis words are unchanged', () => {
    render(createElement(MemoryRouter, null, createElement(CoachScreen)));
    expect(screen.getByRole('heading', { level: 1, name: 'Talk it through' })).toBeInTheDocument();
    expect(screen.getByText('Demo coach · offline, no AI')).toBeInTheDocument();
    expect(screen.getByLabelText('Message Mallow')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument();
    expect(CRISIS_TEXT).toBe(
      'I’m really glad you told me. You deserve support from a real person right now. If you might act on these thoughts or are in danger, please call your local emergency number. In the US you can call or text 988 (Suicide & Crisis Lifeline) any time, and findahelpline.com lists free helplines in other countries. I’m a small app coach — I can’t monitor emergencies or contact anyone for you — but you don’t have to go through this alone.',
    );
  });
});

describe('introduced values stay literal', () => {
  it('quiet parts are never queued', () => {
    useDisclosure.setState({ ...qaRecord('day:2', TODAY)!, introduced: { island: QUIET, trips: QUIET, watch: QUIET } });
    const slot = document.createElement('div');
    slot.id = 'tc-today-notice';
    document.body.appendChild(slot);
    render(createElement(MemoryRouter, null, createElement(IntroNotes)));
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.queryByTestId('intro-note')).toBeNull();
  });
});
