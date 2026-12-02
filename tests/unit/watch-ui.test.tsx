/**
 * Watch mode's button and layer (flavor pass, watch track), in a memory router: entering (the app behind goes inert,
 * focus on Done, the announcement), every way back (Escape, a tap, Done, Back, a cinematic, Home going away), a drag
 * that only shows the pill, history left as it was, and focus back on the Watch button.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate, type Location } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { __resetLayers } from '@/design-system/layers';
import { useStage } from '@/game/scene/stageStore';
import { usePet } from '@/stores/petStore';
import { useSettings } from '@/stores/settingsStore';
import { WatchButton } from '@/features/watch/WatchButton';
import { isWatching, setWatching, WATCH_BUTTON_ID } from '@/features/watch/watchStore';
import { WATCH_ANNOUNCEMENT } from '@/features/watch/watchRules';

let where: Location | null = null;
let go: ((n: number) => void) | null = null;
function Probe() {
  where = useLocation();
  const navigate = useNavigate();
  go = (n) => void navigate(n);
  return null;
}

let rootEl: HTMLElement;
function mount() {
  rootEl = document.createElement('div');
  rootEl.id = 'root';
  document.body.appendChild(rootEl);
  return render(
    <MemoryRouter initialEntries={['/habits', '/']} initialIndex={1}>
      <Routes>
        <Route
          path="/"
          element={
            <>
              <WatchButton />
              <Probe />
            </>
          }
        />
        <Route path="/habits" element={<Probe />} />
      </Routes>
    </MemoryRouter>,
    { container: rootEl },
  );
}

const layer = () => screen.queryByRole('dialog', { name: 'Watch mode' });
const marked = () => !!(where?.state as Record<string, unknown> | null)?.tcWatch;

async function enter() {
  fireEvent.click(screen.getByRole('button', { name: 'Watch the island' }));
  // (the Watch layer is a lazy chunk: a cold module transform can take a moment)
  await waitFor(() => expect(layer()).toBeInTheDocument(), { timeout: 8000 });
  await waitFor(() => expect(marked()).toBe(true));
}

describe('Watch mode, in the app', () => {
  // the layer's chunk, warmed once (the app prefetches it while Home settles)
  beforeAll(async () => {
    await import('@/features/watch/WatchLayer');
  });
  beforeEach(async () => {
    (await import('@/features/watch/WatchLayer')).__resetWatchMoves();
    __resetLayers();
    setWatching(false);
    useStage.setState({ view: 'home', cinematic: null, splashUp: false, renderedHour: 15 });
    usePet.setState({ asleep: false, wokeAt: 0 });
    useSettings.setState({ motion: 'full', timeZone: 'UTC', dayStartHour: 0, bedtimeHour: 22, wakeHour: 7, calm: { lowStim: false, fewerSurprises: false } } as never);
  });
  afterEach(() => {
    cleanup();
    setWatching(false);
    __resetLayers();
    rootEl?.remove();
  });

  it('the button has its name and tooltip; pressing it hides the app behind a labelled layer', async () => {
    mount();
    const button = screen.getByRole('button', { name: 'Watch the island' });
    expect(button).toHaveAttribute('title', 'Watch the island');
    // shell's day-2 introduction spotlight finds the button by this id
    expect(button.id).toBe(WATCH_BUTTON_ID);
    expect(button.id).toBe('tc-watch-button');
    await enter();
    expect(isWatching()).toBe(true);
    // the hidden interface can't take taps or focus
    expect(rootEl).toHaveAttribute('inert');
    expect(layer()).toHaveAttribute('aria-modal', 'true');
    // Done is the first focus target, and screen readers hear what to do
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Done' })));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(WATCH_ANNOUNCEMENT));
    expect(screen.getByText('Tap anywhere to come back.')).toBeInTheDocument();
  });

  it('Escape comes back: the app is live again, focus is on the Watch button, history as it was', async () => {
    mount();
    await enter();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(isWatching()).toBe(false);
    await waitFor(() => expect(layer()).toBeNull());
    expect(rootEl).not.toHaveAttribute('inert');
    await waitFor(() => expect(marked()).toBe(false));
    expect(where?.pathname).toBe('/');
    expect(document.activeElement?.id).toBe(WATCH_BUTTON_ID);
    // the entry Watch mode added is gone: one Back reaches the page before Home
    act(() => go!(-1));
    await waitFor(() => expect(where?.pathname).toBe('/habits'));
  });

  it('a tap anywhere comes back; a drag only shows the pill', async () => {
    mount();
    await enter();
    const l = layer()!;
    // a drag across the island: still watching, the pill showing
    fireEvent.pointerDown(l, { clientX: 40, clientY: 300, pointerType: 'touch' });
    fireEvent.pointerMove(l, { clientX: 140, clientY: 320, pointerType: 'touch' });
    fireEvent.pointerUp(l, { clientX: 140, clientY: 320, pointerType: 'touch' });
    fireEvent.click(l, { clientX: 140, clientY: 320 });
    expect(isWatching()).toBe(true);
    expect(screen.getByTestId('watch-pill')).toHaveAttribute('data-shown', 'true');
    // a tap
    fireEvent.pointerDown(l, { clientX: 200, clientY: 300, pointerType: 'touch' });
    fireEvent.pointerUp(l, { clientX: 201, clientY: 301, pointerType: 'touch' });
    fireEvent.click(l, { clientX: 201, clientY: 301 });
    expect(isWatching()).toBe(false);
    await waitFor(() => expect(marked()).toBe(false));
  });

  it('the pill’s own controls never count as a tap on the island; Done comes back', async () => {
    mount();
    await enter();
    const pill = screen.getByTestId('watch-pill');
    fireEvent.pointerDown(pill, { clientX: 200, clientY: 600 });
    fireEvent.pointerUp(pill, { clientX: 200, clientY: 600 });
    fireEvent.click(pill, { clientX: 200, clientY: 600 });
    expect(isWatching()).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(isWatching()).toBe(false);
    await waitFor(() => expect(document.activeElement?.id).toBe(WATCH_BUTTON_ID));
  });

  it('Back leaves Watch mode, not Home; Forward comes back to it', async () => {
    mount();
    await enter();
    act(() => go!(-1));
    await waitFor(() => expect(isWatching()).toBe(false));
    expect(where?.pathname).toBe('/');
    expect(rootEl).not.toHaveAttribute('inert');
    act(() => go!(1));
    await waitFor(() => expect(isWatching()).toBe(true));
    act(() => go!(-1));
    await waitFor(() => expect(isWatching()).toBe(false));
    act(() => go!(-1));
    await waitFor(() => expect(where?.pathname).toBe('/habits'));
  });

  it('leaving before Watch mode’s history entry has landed never re-opens it, and history stays as it was', async () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Watch the island' }));
    await waitFor(() => expect(layer()).toBeInTheDocument(), { timeout: 8000 });
    // straight back out, whether or not the router has caught up with the entry yet
    act(() => setWatching(false));
    await new Promise((r) => setTimeout(r, 300));
    expect(isWatching()).toBe(false);
    await waitFor(() => expect(marked()).toBe(false));
    expect(where?.pathname).toBe('/');
    act(() => go!(-1));
    await waitFor(() => expect(where?.pathname).toBe('/habits'));
  });

  it('a cinematic, or Home going away, ends Watch mode', async () => {
    const view = mount();
    await enter();
    act(() => useStage.setState({ cinematic: { kind: 'evolve', from: 2, to: 3, startedAt: 0, phase: 'charging' } }));
    expect(isWatching()).toBe(false);
    act(() => useStage.setState({ cinematic: null }));
    await enter();
    view.unmount();
    await waitFor(() => expect(isWatching()).toBe(false));
  });

  it('the screen extras appear only where they work (no wake lock or full screen here: nothing shown, nothing said)', async () => {
    mount();
    await enter();
    expect(screen.queryByRole('switch', { name: 'Keep the screen on' })).toBeNull();
    expect(screen.queryByRole('switch', { name: 'Full screen' })).toBeNull();
  });
});
