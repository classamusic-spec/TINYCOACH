/**
 * App-flow and resilience fixes (bug audit of 400cd95):
 * - Replay welcome is a read-only look back: it never un-onboards, never writes, never hatches twice, and an old
 *   save stuck in onboarding with a hatched companion finishes with everything intact;
 * - "Explore the demo" is only offered when there's no garden to lose;
 * - changing the first habits after Back replaces what onboarding planted;
 * - Back during an evolution ends it cleanly and it plays again on Home; the reveal is a real modal;
 * - celebrations never cover the mood screen; the Habits tab follows midnight;
 * - a failed art chunk retries once and falls back to an empty box; other failed chunks reload once (guarded);
 * - per-layer boundaries, the world's static sky and cinematic fallback, and the recovery card;
 * - OS Reduce motion applies live; Back on the fresh-start card keeps its gift and choice; two stacked layers
 *   close one at a time.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router';
import OnboardingFlow from '@/features/onboarding/OnboardingFlow';
import SettingsScreen from '@/features/settings/SettingsScreen';
import HabitsScreen from '@/features/habits/HabitsScreen';
import { toggleHabitToday } from '@/features/habits/habitActions';
import { CelebrationLayer } from '@/features/home/CelebrationLayer';
import { WelcomeBack } from '@/features/home/WelcomeBack';
import { SettingsSync } from '@/app/SettingsSync';
import { ErrorBoundary, QuietBoundary, RecoveryCard, type RecoveryActions } from '@/app/ErrorBoundary';
import { WorldSky } from '@/app/WorldSky';
import { SplashScreen } from '@/app/SplashScreen';
import { FALLBACK_REVEAL_MS, SLOW_WORLD_MS, useCinematicFallback, useWorldStatus } from '@/app/worldStatus';
import { CHUNK_RELOAD_KEY, chunkErrorHandled, installChunkReload, markChunkErrorHandled } from '@/app/chunkErrors';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { Dialog, Sheet, __resetLayers } from '@/design-system';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { completionKey, useHabits } from '@/stores/habitStore';
import { useSettings } from '@/stores/settingsStore';
import { useExpeditions } from '@/stores/expeditionStore';
import { useStage } from '@/game/scene/stageStore';
import { gameEvents } from '@/game/core/events';
import { todayKey } from '@/game/services/progression';
import { POSTCARDS } from '@/game/rules/postcards';
import { addDays } from '@/utils/time';
// moment batch: one celebration at a time
import { __resetSequence, GAP_MS } from '@/features/home/moments/sequence';

/** Fake timers and Date (the evolution start and the Habits day both read the clock). */
const fakeClock = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });

beforeAll(() => {
  (Element.prototype as unknown as { scrollTo: () => void }).scrollTo = () => {};
  (Element.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {};
  window.scrollTo = (() => {}) as typeof window.scrollTo;
});

let root: HTMLDivElement;
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  gameEvents.clear();
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0, motion: 'system', experience: 'standard' });
  useProfile.getState().reset();
  useProgress.getState().reset();
  useHabits.getState().reset();
  useExpeditions.getState().reset();
  useStage.setState({ view: 'hidden', cinematic: null, ready: false, hatchProgress: 0, hatchArmed: false, override: null });
  useWorldStatus.setState({ failed: false });
  root = document.createElement('div');
  root.id = 'root';
  document.body.appendChild(root);
});
afterEach(() => {
  cleanup();
  __resetLayers();
  root.remove();
  vi.useRealTimers();
});

function Where() {
  const loc = useLocation();
  return <div data-testid="where">{loc.pathname + loc.search}</div>;
}
let go: (to: string) => void = () => {};
function Nav() {
  const navigate = useNavigate();
  go = (to) => void navigate(to);
  return null;
}

const consent = () => {
  useProfile.getState().recordConsent('terms', true);
  useProfile.getState().recordConsent('privacy', true);
};

/** Someone with a real garden: onboarded, a Blossom, a custom habit, a week of history. */
function seedGarden() {
  consent();
  useProfile.setState({ onboarded: true, tutorialDone: true, displayName: 'Sam', petName: 'Mochi', goals: ['selfcare'], wantsLittleSprouts: false });
  useProgress.getState().hatch();
  useProgress.setState({ stage: 3, xpTotal: 140, dew: 64, showedUpDays: ['2026-11-20', '2026-11-21', '2026-11-22'], pendingEvolution: null });
  useHabits.getState().addHabit({ title: 'My own precious habit', emoji: '🌱', category: 'other', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' } });
}

/** Everything a replay must leave alone. */
function snapshot() {
  const { onboarded, displayName, petName, goals, wantsLittleSprouts, consents, demo } = useProfile.getState();
  const { hatched, stage, xpTotal, dew, awards, showedUpDays } = useProgress.getState();
  return JSON.stringify({
    profile: { onboarded, displayName, petName, goals, wantsLittleSprouts, consents, demo },
    progress: { hatched, stage, xpTotal, dew, awards, showedUpDays },
    habits: useHabits.getState().habits,
    experience: useSettings.getState().experience,
  });
}

const renderFlow = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/welcome/*" element={<OnboardingFlow />} />
        <Route path="/" element={<p>Home</p>} />
      </Routes>
      <Where />
    </MemoryRouter>,
  );

describe('Replay welcome never traps or changes a garden', () => {
  it('Settings opens a replay and keeps you onboarded', async () => {
    seedGarden();
    render(
      <MemoryRouter initialEntries={['/settings']}>
        <Routes>
          <Route path="/settings" element={<SettingsScreen />} />
          <Route path="/welcome" element={<p>welcome</p>} />
        </Routes>
        <Where />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Replay welcome/ }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Replay the welcome?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Replay welcome' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/welcome?replay=1');
    expect(useProfile.getState().onboarded).toBe(true);
  });

  it('every step of the replay moves on without saving anything, and the hatch step goes back home', async () => {
    seedGarden();
    const before = snapshot();
    const user = userEvent.setup();

    renderFlow('/welcome?replay=1&step=welcome');
    expect(screen.getByText(/nothing here changes your garden/)).toBeInTheDocument();
    expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByRole('button', { name: 'Explore the demo' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Begin' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/welcome?replay=1&step=you');
    cleanup();

    renderFlow('/welcome?replay=1&step=you');
    await user.clear(screen.getByLabelText('Your name'));
    await user.type(screen.getByLabelText('Your name'), 'Robin{Enter}');
    expect(screen.getByTestId('where')).toHaveTextContent('step=goals');
    cleanup();

    renderFlow('/welcome?replay=1&step=goals');
    fireEvent.click(screen.getByRole('button', { name: /Improve focus/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByTestId('where')).toHaveTextContent('step=helps');
    cleanup();

    // calm batch: the "What helps you?" step — picks in a replay stay on the card
    renderFlow('/welcome?replay=1&step=helps');
    fireEvent.click(screen.getByRole('button', { name: /Fewer surprises/ }));
    fireEvent.click(screen.getByRole('button', { name: /One thing at a time/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByTestId('where')).toHaveTextContent('step=experience');
    cleanup();

    renderFlow('/welcome?replay=1&step=experience');
    fireEvent.click(screen.getByRole('radio', { name: /Simplified/ }));
    expect(screen.getByRole('radio', { name: /Simplified/ })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    cleanup();

    renderFlow('/welcome?replay=1&step=habits');
    expect(screen.queryByRole('button', { name: /^Plant/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByTestId('where')).toHaveTextContent('step=name');
    cleanup();

    renderFlow('/welcome?replay=1&step=name');
    await user.clear(screen.getByLabelText('Companion name'));
    await user.type(screen.getByLabelText('Companion name'), 'Pip{Enter}');
    expect(screen.getByTestId('where')).toHaveTextContent('step=hatch');
    cleanup();

    renderFlow('/welcome?replay=1&step=hatch');
    expect(screen.queryByRole('button', { name: 'Hold to breathe in' })).toBeNull();
    expect(useStage.getState().hatchArmed).toBe(false);
    expect(screen.getByRole('heading', { name: 'Mochi is waiting for you' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to my garden' }));
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/);
    expect(snapshot()).toBe(before);
    // Nothing was written for a later onboarding either.
    expect(sessionStorage.getItem('tc.onboarding.draft')).toBeNull();
  });

  it('a reload mid-replay stays in the replay, and the tour can be closed from any step', () => {
    seedGarden();
    renderFlow('/welcome?replay=1&step=goals');
    expect(screen.getByRole('heading', { name: 'What would feel good to grow?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close the welcome tour' }));
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/);
    expect(useProfile.getState().onboarded).toBe(true);
  });

  it('without the replay flag, someone onboarded is sent home (Back after finishing)', () => {
    seedGarden();
    renderFlow('/welcome?step=goals');
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/);
  });

  it('an older save stuck in onboarding with a hatched companion finishes without hatching again', () => {
    seedGarden();
    useProfile.setState({ onboarded: false });
    const progress = JSON.stringify(useProgress.getState().awards) + useProgress.getState().xpTotal + useProgress.getState().stage;
    renderFlow('/welcome?step=hatch');
    expect(screen.queryByRole('button', { name: 'Hold to breathe in' })).toBeNull();
    expect(useStage.getState().hatchArmed).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back to my garden' }));
    expect(useProfile.getState().onboarded).toBe(true);
    expect(JSON.stringify(useProgress.getState().awards) + useProgress.getState().xpTotal + useProgress.getState().stage).toBe(progress);
    expect(useHabits.getState().habits.map((h) => h.title)).toEqual(['My own precious habit']);
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/);
  });
});

describe('"Explore the demo" is only offered when there is no garden to lose', () => {
  it('a fresh device sees it', () => {
    renderFlow('/welcome?step=welcome');
    expect(screen.getByRole('button', { name: 'Explore the demo' })).toBeInTheDocument();
  });

  it('a hatched companion or existing habits hide it', () => {
    useProgress.getState().hatch();
    renderFlow('/welcome?step=welcome');
    expect(screen.queryByRole('button', { name: 'Explore the demo' })).toBeNull();
    cleanup();
    useProgress.getState().reset();
    useHabits.getState().addHabit({ title: 'Feed the cat', emoji: '🐈', category: 'other', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' } });
    renderFlow('/welcome?step=welcome');
    expect(screen.queryByRole('button', { name: 'Explore the demo' })).toBeNull();
  });
});

describe('first habits after Back', () => {
  it('changing the picks replaces what onboarding planted, and never touches other habits', async () => {
    consent();
    useProfile.setState({ goals: ['selfcare'] });
    useHabits.getState().addHabit({ title: 'Feed the cat', emoji: '🐈', category: 'other', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' } });
    renderFlow('/welcome?step=habits');
    fireEvent.click(screen.getByRole('button', { name: 'Plant 1 habit' }));
    expect(useHabits.getState().habits.map((h) => h.title)).toEqual(['Feed the cat', 'Drink a glass of water']);
    expect(screen.getByTestId('where')).toHaveTextContent('step=name');
    // Back (the draft remembers what was planted, across a reload too) and pick differently.
    cleanup();
    renderFlow('/welcome?step=habits');
    fireEvent.click(screen.getByRole('button', { name: /Drink a glass of water/ }));
    fireEvent.click(screen.getByRole('button', { name: /Stretch for 2 minutes/ }));
    fireEvent.click(screen.getByRole('button', { name: /Step outside/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Plant 2 habits' }));
    expect(useHabits.getState().habits.map((h) => h.title).sort()).toEqual(['Feed the cat', 'Step outside', 'Stretch for 2 minutes']);
  });
});

describe('the evolution cinematic', () => {
  const start = () => {
    useStage.setState({ view: 'home', cinematic: null, ready: true });
    useProgress.getState().hatch();
    useProgress.setState({ stage: 1, pendingEvolution: 2 });
  };

  it('Back mid-evolution ends it cleanly, keeps it pending, and it plays again on Home', () => {
    fakeClock();
    start();
    render(
      <MemoryRouter initialEntries={['/']}>
        <CelebrationLayer />
        <Nav />
      </MemoryRouter>,
      { container: root },
    );
    act(() => vi.advanceTimersByTime(2000));
    expect(useStage.getState().cinematic?.kind).toBe('evolve');
    expect(screen.getByText(/is growing…/)).toBeInTheDocument();
    act(() => {
      useStage.setState({ view: 'hidden' });
      go('/habits');
    });
    expect(useStage.getState().cinematic).toBeNull();
    expect(useProgress.getState().pendingEvolution).toBe(2);
    expect(useProgress.getState().stage).toBe(1);
    expect(screen.queryByText(/is growing…/)).toBeNull();
    expect(root.hasAttribute('inert')).toBe(false);
    act(() => go('/'));
    act(() => useStage.setState({ view: 'home' }));
    act(() => vi.advanceTimersByTime(2000));
    expect(useStage.getState().cinematic?.kind).toBe('evolve');
  });

  it('a Studio preview ends when you leave the Studio, and its "Wonderful!" never changes progress', () => {
    fakeClock();
    useProgress.getState().hatch();
    useProgress.setState({ stage: 1, pendingEvolution: 2 });
    useStage.setState({ view: 'studio', ready: true });
    render(
      <MemoryRouter initialEntries={['/studio']}>
        <CelebrationLayer />
        <Nav />
      </MemoryRouter>,
      { container: root },
    );
    act(() => useStage.getState().startCinematic('evolve', 3, 4));
    act(() => useStage.getState().setCinematicPhase('reveal'));
    fireEvent.click(screen.getByRole('button', { name: 'Wonderful!' }));
    expect(useStage.getState().cinematic).toBeNull();
    expect(useProgress.getState().stage).toBe(1);
    expect(useProgress.getState().pendingEvolution).toBe(2);
    act(() => useStage.getState().startCinematic('evolve', 3, 4));
    act(() => go('/settings'));
    expect(useStage.getState().cinematic).toBeNull();
  });

  it('is one modal: the app behind is inert, the reveal takes focus, Escape accepts it, focus comes back', () => {
    fakeClock();
    start();
    render(
      <MemoryRouter initialEntries={['/']}>
        <CelebrationLayer />
        <button type="button">Complete Tidy the desk</button>
      </MemoryRouter>,
      { container: root },
    );
    const step = screen.getByRole('button', { name: 'Complete Tidy the desk' });
    step.focus();
    act(() => vi.advanceTimersByTime(2000));
    expect(useStage.getState().cinematic?.phase).toBe('charging');
    // Nothing hidden under the charge can be reached (the Today sheet fades out, it isn't removed).
    expect(root.hasAttribute('inert')).toBe(true);
    act(() => useStage.getState().setCinematicPhase('reveal'));
    const reveal = screen.getByRole('dialog', { name: /evolved into/ });
    expect(root.contains(reveal)).toBe(false);
    act(() => vi.advanceTimersByTime(350));
    expect(document.activeElement).toBe(within(reveal).getByRole('button', { name: 'Wonderful!' }));
    act(() => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });
    expect(useStage.getState().cinematic).toBeNull();
    expect(useProgress.getState().stage).toBe(2);
    expect(root.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(step);
  });

  it('without a 3D world the reveal still comes', () => {
    fakeClock();
    function Probe() {
      useCinematicFallback('evolve');
      return null;
    }
    render(<Probe />);
    useWorldStatus.getState().markFailed();
    act(() => useStage.getState().startCinematic('evolve', 1, 2));
    act(() => vi.advanceTimersByTime(FALLBACK_REVEAL_MS.evolve + 50));
    expect(useStage.getState().cinematic?.phase).toBe('reveal');
    // A world that is merely slow gets SLOW_WORLD_MS before the same thing happens.
    useWorldStatus.setState({ failed: false });
    act(() => useStage.getState().startCinematic('evolve', 1, 2));
    act(() => vi.advanceTimersByTime(FALLBACK_REVEAL_MS.evolve + 50));
    expect(useStage.getState().cinematic?.phase).toBe('charging');
    act(() => vi.advanceTimersByTime(SLOW_WORLD_MS));
    expect(useStage.getState().cinematic?.phase).toBe('reveal');
    // A running world steps its own phases.
    act(() => useStage.setState({ ready: true }));
    act(() => useStage.getState().startCinematic('evolve', 1, 2));
    act(() => vi.advanceTimersByTime(SLOW_WORLD_MS * 2));
    expect(useStage.getState().cinematic?.phase).toBe('charging');
  });
});

describe('the mood screen is never covered', () => {
  it('a postcard or level-up that arrives on /mood waits (the postcard until Home)', async () => {
    fakeClock();
    render(
      <MemoryRouter initialEntries={['/mood']}>
        <CelebrationLayer />
        <Nav />
      </MemoryRouter>,
      { container: root },
    );
    act(() => {
      gameEvents.emit('sunbeam:full', { dateKey: todayKey(), postcardId: POSTCARDS[0]!.id });
      gameEvents.emit('level:up', { level: 3, dew: 10 });
    });
    act(() => vi.advanceTimersByTime(4000));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText(/Level 3!/)).toBeNull();
    act(() => go('/habits'));
    act(() => vi.advanceTimersByTime(1500));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => go('/'));
    // (the trip cards ride in their own small chunk: let it land)
    await act(async () => {
      await vi.dynamicImportSettled();
    });
    // moment batch: one celebration at a time — the level-up (it showed off the mood screen) first, then a calm gap
    act(() => vi.advanceTimersByTime(500));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => vi.advanceTimersByTime(4000 + GAP_MS));
    expect(screen.getByRole('dialog', { name: POSTCARDS[0]!.title })).toBeInTheDocument();
  });
});

describe('the Habits tab follows midnight', () => {
  const water = () => useHabits.getState().habits[0]!;
  const renderHabits = () =>
    render(
      <MemoryRouter initialEntries={['/habits']}>
        <HabitsScreen />
      </MemoryRouter>,
      { container: root },
    );

  it('rolls over to the new day with the tick and when the app comes back into view', () => {
    fakeClock();
    vi.setSystemTime(new Date('2026-12-01T23:59:40Z'));
    useProfile.setState({ onboarded: true });
    useHabits.getState().addHabit({ title: 'Water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' } });
    const key = completionKey(water().id, '2026-12-01');
    useHabits.getState().setCompletion(key, { key, habitId: water().id, dateKey: '2026-12-01', at: new Date().toISOString(), xp: 5, lowEnergy: false });
    renderHabits();
    expect(screen.getByText(/Tuesday, Dec 1/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Uncheck Water' })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(31_000));
    expect(screen.getByText(/Wednesday, Dec 2/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Complete Water' })).toBeInTheDocument();
    // A phone asleep through the next midnight: the list is right the moment it's visible again.
    vi.setSystemTime(new Date('2026-12-03T07:00:00Z'));
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByText(/Thursday, Dec 3/)).toBeInTheDocument();
  });

  it('unchecking undoes the day the row shows, even just after midnight', () => {
    fakeClock();
    vi.setSystemTime(new Date('2026-12-02T00:00:20Z'));
    useHabits.getState().addHabit({ title: 'Water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' } });
    const key = completionKey(water().id, '2026-12-01');
    useHabits.getState().setCompletion(key, { key, habitId: water().id, dateKey: '2026-12-01', at: new Date().toISOString(), xp: 5, lowEnergy: false });
    toggleHabitToday(water(), true, { day: '2026-12-01' });
    expect(useHabits.getState().completions[key]).toBeUndefined();
  });
});

describe('failed chunks', () => {
  it('lazy art retries once, then gives up quietly (an empty box) and marks the failures handled', async () => {
    const first = new Error('Failed to fetch dynamically imported module');
    const second = new Error('Failed to fetch dynamically imported module');
    const importer = vi.fn<() => Promise<{ Art: () => React.ReactElement }>>().mockRejectedValueOnce(first).mockRejectedValueOnce(second);
    const art = lazyModule(importer);
    function Box() {
      const m = art.use();
      return m ? <m.Art /> : <span data-testid="box" />;
    }
    render(<Box />);
    expect(screen.getByTestId('box')).toBeInTheDocument();
    expect(await art.load()).toBeNull();
    expect(importer).toHaveBeenCalledTimes(2);
    expect(chunkErrorHandled(first) && chunkErrorHandled(second)).toBe(true);
    expect(screen.getByTestId('box')).toBeInTheDocument();
  });

  it('a retry that lands draws the art', async () => {
    const importer = vi
      .fn<() => Promise<{ Art: () => React.ReactElement }>>()
      .mockRejectedValueOnce(new Error('flaky'))
      .mockResolvedValueOnce({ Art: () => <svg data-testid="art" /> });
    const art = lazyModule(importer);
    function Box() {
      const m = art.use();
      return m ? <m.Art /> : <span data-testid="box" />;
    }
    render(<Box />);
    expect(await screen.findByTestId('art')).toBeInTheDocument();
    expect(importer).toHaveBeenCalledTimes(2);
  });

  const fire = (payload: unknown) => {
    const e = new Event('vite:preloadError', { cancelable: true }) as Event & { payload?: unknown };
    e.payload = payload;
    window.dispatchEvent(e);
  };

  it('any other failed chunk reloads the page once; never twice in a row, never offline, never for handled art', () => {
    fakeClock();
    const reload = vi.fn();
    let online = true;
    const off = installChunkReload({ reload, online: () => online });
    const art = new Error('art');
    markChunkErrorHandled(art);
    fire(art);
    vi.runOnlyPendingTimers();
    online = false;
    fire(new Error('screen'));
    vi.runOnlyPendingTimers();
    expect(reload).not.toHaveBeenCalled();
    online = true;
    fire(new Error('screen'));
    fire(new Error('three'));
    vi.runOnlyPendingTimers();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(CHUNK_RELOAD_KEY)).not.toBeNull();
    off();
    // The reloaded page fails again straight away: no loop.
    const again = vi.fn();
    const off2 = installChunkReload({ reload: again });
    fire(new Error('screen'));
    vi.runOnlyPendingTimers();
    expect(again).not.toHaveBeenCalled();
    off2();
  });

  it('art that recovers by itself is marked before the reload decision', async () => {
    const reload = vi.fn();
    const off = installChunkReload({ reload });
    // What Vite's preload helper does: announce the failure, then reject with the same error.
    const failing = () => {
      const err = new Error('Failed to fetch dynamically imported module');
      fire(err);
      return Promise.reject(err);
    };
    await lazyModule(failing).load();
    await new Promise((r) => setTimeout(r, 10));
    expect(reload).not.toHaveBeenCalled();
    off();
  });
});

describe('boundaries', () => {
  function Boom(): React.ReactElement {
    throw new Error('boom');
  }
  const quiet = () => vi.spyOn(console, 'error').mockImplementation(() => {});

  it('a failing layer renders its fallback and the rest of the app stays', () => {
    quiet();
    const onError = vi.fn();
    render(
      <div>
        <QuietBoundary name="toast" onError={onError}>
          <Boom />
        </QuietBoundary>
        <p>Home still here</p>
      </div>,
    );
    expect(onError).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Home still here')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a world that throws (no WebGL) is marked failed and the static sky stands in', () => {
    quiet();
    useStage.setState({ view: 'home', ready: false });
    render(
      <>
        <WorldSky />
        <QuietBoundary name="world" onError={() => useWorldStatus.getState().markFailed()}>
          <Boom />
        </QuietBoundary>
      </>,
    );
    expect(useWorldStatus.getState().failed).toBe(true);
    expect(screen.getByTestId('world-sky')).toHaveAttribute('data-world', 'failed');
  });

  it('the splash lifts as soon as the screen exists when the world can’t run (not at its 4.5 s cap)', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'] });
    localStorage.setItem('tc.profile.v1', JSON.stringify({ state: { onboarded: true }, version: 1 })); // returning
    root.appendChild(document.createElement('main'));
    useStage.setState({ view: 'home', ready: false, splashUp: false });
    useWorldStatus.getState().markFailed();
    render(<SplashScreen />);
    expect(useStage.getState().splashUp).toBe(true);
    act(() => vi.advanceTimersByTime(900));
    expect(useStage.getState().splashUp).toBe(false);
  });

  it('the sky steps aside once a working world has faded in, and never shows on screens without one', () => {
    fakeClock();
    useStage.setState({ view: 'hidden', ready: false });
    render(<WorldSky />);
    expect(screen.queryByTestId('world-sky')).toBeNull();
    act(() => useStage.setState({ view: 'home' }));
    expect(screen.getByTestId('world-sky')).toHaveAttribute('data-world', 'loading');
    act(() => useStage.setState({ ready: true }));
    expect(screen.getByTestId('world-sky')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByTestId('world-sky')).toBeNull();
  });

  it('a screen that throws shows the recovery card; another route tries again', () => {
    quiet();
    function Screen({ broken }: { broken: boolean }) {
      if (broken) throw new Error('bad save');
      return <p>Garden</p>;
    }
    const { rerender } = render(
      <ErrorBoundary resetKey="/garden">
        <Screen broken />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('heading', { name: 'Something got tangled' })).toBeInTheDocument();
    rerender(
      <ErrorBoundary resetKey="/habits">
        <Screen broken={false} />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Garden')).toBeInTheDocument();
  });

  it('the recovery card offers a backup, Settings, and starting over only behind a confirm', async () => {
    const actions: RecoveryActions = { reload: vi.fn(), openSettings: vi.fn(), saveBackup: vi.fn(async () => ({})), startOver: vi.fn() };
    render(<RecoveryCard child={false} actions={actions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Save a backup of my data' }));
    expect(await screen.findByText(/Backup saved/)).toBeInTheDocument();
    expect(actions.saveBackup).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Open Settings' }));
    expect(actions.openSettings).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Erase and start over' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Start over…' }));
    expect(screen.getByRole('heading', { name: 'Start over?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep my data' }));
    expect(actions.startOver).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Start over…' }));
    fireEvent.click(screen.getByRole('button', { name: 'Erase and start over' }));
    expect(actions.startOver).toHaveBeenCalledTimes(1);
  });

  it('a child only ever sees "Start again"', () => {
    const actions: RecoveryActions = { reload: vi.fn(), openSettings: vi.fn(), saveBackup: vi.fn(async () => null), startOver: vi.fn() };
    render(<RecoveryCard child actions={actions} />);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Start again']);
  });
});

describe('small flow fixes', () => {
  it('with Motion on Auto, an OS Reduce motion change applies without a reload', () => {
    const lists = new Map<string, { matches: boolean; fns: Set<() => void> }>();
    const list = (q: string) => {
      if (!lists.has(q)) lists.set(q, { matches: false, fns: new Set() });
      return lists.get(q)!;
    };
    const had = window.matchMedia;
    window.matchMedia = ((q: string) => {
      const l = list(q);
      return {
        get matches() {
          return l.matches;
        },
        media: q,
        addEventListener: (_: string, fn: () => void) => l.fns.add(fn),
        removeEventListener: (_: string, fn: () => void) => l.fns.delete(fn),
      } as unknown as MediaQueryList;
    }) as typeof window.matchMedia;
    try {
      render(<SettingsSync />);
      expect(document.documentElement.dataset.motion).toBe('full');
      act(() => {
        const l = list('(prefers-reduced-motion: reduce)');
        l.matches = true;
        l.fns.forEach((f) => f());
      });
      expect(document.documentElement.dataset.motion).toBe('reduced');
    } finally {
      window.matchMedia = had;
    }
  });

  it('Back on the fresh-start card keeps its gift and choice for next time', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const today = todayKey();
    useProgress.getState().hatch();
    useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mochi', lastActiveDay: addDays(today, -20), welcomedOn: null, freshStartOn: null });
    const show = () =>
      render(
        <MemoryRouter>
          <WelcomeBack />
        </MemoryRouter>,
      );
    show();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    cleanup(); // Back: Home goes away without an answer
    expect(useProfile.getState().lastActiveDay).toBe(addDays(today, -20));
    __resetSequence(); // (moment batch: the next visit, after the first one's calm gap)
    show();
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Start gentle this week' }));
    });
    expect(useProfile.getState().gentleUntil).toBe(addDays(today, 6));
    expect(useProfile.getState().lastActiveDay).toBe(today);
    expect(useProfile.getState().pressedFlowers.map((f) => f.day)).toEqual([today]);
  });

  it('a sheet with a confirm on top: one Escape closes only the confirm, the next one the sheet', () => {
    const closeSheet = vi.fn();
    const closeConfirm = vi.fn();
    function Stack() {
      const [confirm, setConfirm] = useState(true);
      return (
        <>
          <Sheet open onClose={closeSheet} title="Restore from a backup">
            code
          </Sheet>
          <Dialog
            open={confirm}
            onClose={() => {
              closeConfirm();
              setConfirm(false);
            }}
            title="Restore this backup?"
          >
            sure?
          </Dialog>
        </>
      );
    }
    render(<Stack />, { container: root });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(closeConfirm).toHaveBeenCalledTimes(1);
    expect(closeSheet).not.toHaveBeenCalled();
    expect(root.hasAttribute('inert')).toBe(true); // the sheet is still up
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(closeSheet).toHaveBeenCalledTimes(1);
    expect(closeConfirm).toHaveBeenCalledTimes(1);
  });
});
