/**
 * Little Sprouts was retired (D-098):
 * - its old addresses (/little-sprouts…, /parent…) go Home; the first time ever a literal note says so, in the Today
 *   sheet's notice slot when Home shows it, or as a toast otherwise; it waits for the splash and dialogs, leaves with
 *   Home, and never shows twice (the profile's `sproutsRetiredNoteSeen`, no version bump);
 * - its saved data is never deleted by itself: Settings → Your data shows a remove row only while it exists, with a
 *   confirm; Delete all data clears it by name; the guard `littleSproutsActive` is always false.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router';
import { __resetSproutsNote, isRetiredSproutsPath, NOTE_SLOT_WAIT_MS, NOTE_TOAST_MS, RetiredSprouts, SPROUTS_RETIRED_NOTE } from '@/app/SproutsRetired';
import { __resetLayers, Dialog, useToasts, useToastSlot } from '@/design-system';
import { LegacySproutsRow } from '@/features/settings/LegacySproutsRow';
import SettingsScreen from '@/features/settings/SettingsScreen';
import { deleteAllLocalData, LEGACY_KEYS, LITTLE_SPROUTS_LEGACY_KEY } from '@/features/settings/dataTools';
import { useStage } from '@/game/scene/stageStore';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import { normalizeProfile, useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';

const LEGACY = JSON.stringify({
  state: { parent: { sessionLimitMin: 10, pinHash: null, pinSalt: null }, progress: { stars: 4, stickers: ['st-watering-can'] }, session: { active: false } },
  version: 1,
});

beforeAll(() => {
  (Element.prototype as unknown as { scrollTo: () => void }).scrollTo = () => {};
  window.scrollTo = (() => {}) as typeof window.scrollTo;
});
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  __resetSproutsNote();
  useToasts.getState().clear();
  useToastSlot.setState({ slot: null, stackBottom: null });
  useProfile.getState().reset();
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
  useSettings.getState().set({ experience: 'standard' });
  useStage.setState({ splashUp: false, cinematic: null });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});
afterEach(() => {
  cleanup();
  __resetLayers();
  vi.useRealTimers();
});

let go: (to: string) => void = () => {};
function Where() {
  const loc = useLocation();
  go = useNavigate();
  return <div data-testid="where">{loc.pathname}</div>;
}

/** Home with the Today sheet's notice slot (as TodayPanel / SimplifiedToday render it), or without one. */
function renderApp(at: string, { slot = true }: { slot?: boolean } = {}) {
  return render(
    <MemoryRouter initialEntries={[at]}>
      <RetiredSprouts>
        <Routes>
          <Route path="/" element={<main>{slot ? <div id="tc-today-notice" data-testid="slot" /> : <p>Home without a Today sheet</p>}</main>} />
          <Route path="/habits" element={<main>Habits</main>} />
          <Route path="*" element={<main>Elsewhere</main>} />
        </Routes>
      </RetiredSprouts>
      <Where />
    </MemoryRouter>,
  );
}

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const note = () => screen.queryByTestId('sprouts-retired-note');

describe('the old addresses', () => {
  it('are /little-sprouts and the parent area, with anything after them, and nothing else', () => {
    for (const p of ['/little-sprouts', '/little-sprouts/', '/little-sprouts/play/water', '/parent', '/parent/settings']) {
      expect(isRetiredSproutsPath(p)).toBe(true);
    }
    for (const p of ['/', '/parents', '/little-sprout', '/settings', '/garden/little-sprouts', '/welcome']) expect(isRetiredSproutsPath(p)).toBe(false);
  });

  it('go Home, where the note sits in the Today sheet once, word for word, until Close', () => {
    renderApp('/little-sprouts/play/water');
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/);
    wait(300);
    const card = within(screen.getByTestId('slot')).getByTestId('sprouts-retired-note');
    expect(card).toHaveTextContent(SPROUTS_RETIRED_NOTE);
    expect(SPROUTS_RETIRED_NOTE).toBe('Little Sprouts has been retired. Everything else works as before.');
    expect(card).toHaveAttribute('role', 'status');
    expect(useProfile.getState().sproutsRetiredNoteSeen).toBe(true);
    expect(JSON.parse(localStorage.getItem('tc.profile.v1')!).state.sproutsRetiredNoteSeen).toBe(true);
    expect(useToasts.getState().toasts).toEqual([]);
    fireEvent.click(within(card).getByRole('button', { name: 'Close this note' }));
    expect(note()).toBeNull();
  });

  it('never show the note twice: the parent area later just goes Home', () => {
    renderApp('/parent');
    wait(300);
    expect(note()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close this note' }));
    act(() => go('/parent/settings'));
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/);
    wait(NOTE_SLOT_WAIT_MS + 600);
    expect(note()).toBeNull();
    expect(useToasts.getState().toasts).toEqual([]);
  });

  it('a note seen in an earlier visit stays seen (the profile remembers it)', () => {
    useProfile.getState().set({ sproutsRetiredNoteSeen: true });
    renderApp('/little-sprouts');
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/);
    wait(NOTE_SLOT_WAIT_MS + 600);
    expect(note()).toBeNull();
    expect(useToasts.getState().toasts).toEqual([]);
  });

  it('without the Today sheet the note is a toast instead, once', () => {
    renderApp('/little-sprouts', { slot: false });
    wait(NOTE_SLOT_WAIT_MS - 300);
    expect(useToasts.getState().toasts).toEqual([]); // still looking for the Today sheet
    wait(600);
    expect(useToasts.getState().toasts).toHaveLength(1);
    expect(useToasts.getState().toasts[0]).toMatchObject({ title: 'Little Sprouts has been retired', body: 'Everything else works as before.' });
    expect(useProfile.getState().sproutsRetiredNoteSeen).toBe(true);
    expect(note()).toBeNull();
    wait(NOTE_SLOT_WAIT_MS * 2);
    expect(useToasts.getState().toasts.length).toBeLessThanOrEqual(1);
  });

  it('on a phone the toast shows high, under the top buttons, and gives the place back afterwards', () => {
    const width = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    try {
      renderApp('/little-sprouts', { slot: false });
      wait(NOTE_SLOT_WAIT_MS + 300);
      expect(useToasts.getState().toasts).toHaveLength(1);
      expect(useToastSlot.getState().slot).toMatchObject({ edge: 'top', left: 16, right: 16 });
      expect(useToastSlot.getState().slot!.offset).toBeGreaterThanOrEqual(72);
      wait(NOTE_TOAST_MS + 700);
      expect(useToasts.getState().toasts).toEqual([]);
      expect(useToastSlot.getState().slot).toBeNull();
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
    }
  });

  it('a screen that placed its toasts keeps its place (and wide screens keep the usual one)', () => {
    const width = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    const theirs = { edge: 'bottom' as const, offset: 120, left: 16, right: 16 };
    useToastSlot.getState().setSlot(theirs);
    try {
      renderApp('/little-sprouts', { slot: false });
      wait(NOTE_SLOT_WAIT_MS + 300);
      expect(useToasts.getState().toasts).toHaveLength(1);
      expect(useToastSlot.getState().slot).toBe(theirs);
      wait(NOTE_TOAST_MS + 700);
      expect(useToastSlot.getState().slot).toBe(theirs);
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
    }
    cleanup();
    __resetSproutsNote();
    useProfile.getState().set({ sproutsRetiredNoteSeen: false });
    useToastSlot.setState({ slot: null });
    renderApp('/parent', { slot: false });
    wait(NOTE_SLOT_WAIT_MS + 300);
    expect(useToastSlot.getState().slot).toBeNull(); // 1024 wide here: the usual place
  });

  it('waits for the splash and for an open dialog before it shows', () => {
    useStage.setState({ splashUp: true });
    renderApp('/little-sprouts');
    wait(4000);
    expect(note()).toBeNull();
    expect(useProfile.getState().sproutsRetiredNoteSeen).toBe(false);
    const { unmount } = render(
      <Dialog open onClose={() => {}} title="Something else first">
        A dialog
      </Dialog>,
    );
    act(() => useStage.setState({ splashUp: false }));
    wait(4000);
    expect(note()).toBeNull();
    unmount();
    wait(300);
    expect(note()).not.toBeNull();
  });

  it('waits for the first-run tour on Home', () => {
    useProfile.setState({ tutorialDone: false });
    renderApp('/parent');
    wait(4000);
    expect(note()).toBeNull();
    act(() => useProfile.setState({ tutorialDone: true }));
    wait(300);
    expect(note()).not.toBeNull();
  });

  it('leaves with Home: it was seen, so it does not come back', () => {
    renderApp('/little-sprouts');
    wait(300);
    expect(note()).not.toBeNull();
    act(() => go('/habits'));
    act(() => go('/'));
    wait(NOTE_SLOT_WAIT_MS + 600);
    expect(note()).toBeNull();
  });

  it('a device that never set up Mallow Days gets the toast (there is no Home yet)', () => {
    useProfile.setState({ onboarded: false, tutorialDone: false });
    renderApp('/little-sprouts', { slot: false });
    wait(NOTE_SLOT_WAIT_MS + 300);
    expect(useToasts.getState().toasts[0]?.title).toBe('Little Sprouts has been retired');
  });
});

describe('the profile flag', () => {
  it('reads false from saves made before it existed, and survives a round trip (no version bump)', () => {
    expect(normalizeProfile({ onboarded: true, petName: 'Mochi', wantsLittleSprouts: true }).sproutsRetiredNoteSeen).toBe(false);
    expect(normalizeProfile({ sproutsRetiredNoteSeen: true }).sproutsRetiredNoteSeen).toBe(true);
    expect(normalizeProfile({ sproutsRetiredNoteSeen: 'yes' }).sproutsRetiredNoteSeen).toBe(false);
    // The retired field stays in the saved shape, as saved.
    expect(normalizeProfile({ wantsLittleSprouts: true }).wantsLittleSprouts).toBe(true);
  });
});

describe('Little Sprouts saved data', () => {
  it('is never deleted by itself, and Delete all data clears it (by name too)', () => {
    localStorage.setItem(LITTLE_SPROUTS_LEGACY_KEY, LEGACY);
    renderApp('/little-sprouts');
    wait(NOTE_SLOT_WAIT_MS + 600);
    cleanup();
    render(
      <MemoryRouter>
        <SettingsScreen />
      </MemoryRouter>,
    );
    expect(localStorage.getItem(LITTLE_SPROUTS_LEGACY_KEY)).toBe(LEGACY);
    expect(LEGACY_KEYS).toContain(LITTLE_SPROUTS_LEGACY_KEY);
    deleteAllLocalData();
    expect(localStorage.getItem(LITTLE_SPROUTS_LEGACY_KEY)).toBeNull();
  });

  it('Settings shows no Little Sprouts at all without it', () => {
    render(
      <MemoryRouter>
        <SettingsScreen />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Your data' })).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/Little Sprouts|Parent area|parent guide/i);
    expect(document.querySelector('a[href^="/parent"], a[href^="/little-sprouts"]')).toBeNull();
  });

  it('Settings → Your data: a remove row while it is here; Cancel keeps it, Remove asks first and removes only it', async () => {
    vi.useRealTimers(); // the dialog's exit animation runs on real frames
    localStorage.setItem(LITTLE_SPROUTS_LEGACY_KEY, LEGACY);
    localStorage.setItem('tc.habits.v1', '{"state":{"habits":[]},"version":1}');
    render(
      <MemoryRouter>
        <SettingsScreen />
      </MemoryRouter>,
    );
    const data = screen.getByRole('region', { name: 'Your data' });
    const row = within(data).getByRole('button', { name: /Little Sprouts saved data/ });
    expect(row).toHaveTextContent('Remove from this device');
    fireEvent.click(row);
    let dialog = screen.getByRole('alertdialog', { name: 'Remove Little Sprouts saved data?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(localStorage.getItem(LITTLE_SPROUTS_LEGACY_KEY)).toBe(LEGACY);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

    fireEvent.click(within(data).getByRole('button', { name: /Little Sprouts saved data/ }));
    dialog = screen.getByRole('alertdialog', { name: 'Remove Little Sprouts saved data?' });
    expect(dialog).toHaveTextContent('This can’t be undone.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove from this device' }));
    expect(localStorage.getItem(LITTLE_SPROUTS_LEGACY_KEY)).toBeNull();
    expect(localStorage.getItem('tc.habits.v1')).not.toBeNull();
    expect(within(data).queryByRole('button', { name: /Little Sprouts saved data/ })).toBeNull();
    expect(useToasts.getState().toasts.at(-1)?.title).toBe('Little Sprouts data removed');
  });

  it('the row goes when another tab removes the data', () => {
    localStorage.setItem(LITTLE_SPROUTS_LEGACY_KEY, LEGACY);
    render(<LegacySproutsRow />);
    expect(screen.getByRole('button', { name: /Little Sprouts saved data/ })).toBeInTheDocument();
    localStorage.removeItem(LITTLE_SPROUTS_LEGACY_KEY);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: LITTLE_SPROUTS_LEGACY_KEY, newValue: null, storageArea: localStorage }));
    });
    expect(screen.queryByRole('button', { name: /Little Sprouts saved data/ })).toBeNull();
  });

  it('the child-mode guard other code still calls is always false', () => {
    for (const p of ['/', '/little-sprouts', '/little-sprouts/garden', '/parent']) expect(littleSproutsActive(p)).toBe(false);
  });
});
