/**
 * Regression tests for the 2026-11-29 correctness audit: several tabs sharing one garden, a dream coming home
 * the same evening, dialogs stacking (one Escape closing two, Tab escaping a story), the evolution starting over
 * an open dialog, the riding postcard leaking, the Today date ignoring "My day starts at", and haptics before
 * any tap.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createElement, useState } from 'react';
import { MemoryRouter } from 'react-router';
import { installCrossTabSync, syncedStoreKeys } from '@/stores/crossTab';
// Stores register when their module loads (in the app, lazily with their feature); load the ones checked here.
import '@/stores/bondStore';
import '@/stores/memoryStore';
import '@/stores/habitStore';
import '@/stores/petStore';
import { useProgress } from '@/stores/progressStore';
import { emptyExpeditions } from '@/stores/expeditionStore';
import { isDueHome, startDream, type Clock } from '@/game/services/expeditions';
import { Dialog, __resetLayers, haptic, modalLayerOpen, useLayer } from '@/design-system';
import { withoutRiding } from '@/game/rules/postcards';
import { prettyDayKey } from '@/utils/time';
import { useStage } from '@/game/scene/stageStore';
import { CelebrationLayer } from '@/features/home/CelebrationLayer';
// moment batch: one celebration at a time
import { GAP_MS } from '@/features/home/moments/sequence';

afterEach(() => {
  cleanup();
  __resetLayers();
  vi.useRealTimers();
});

describe('several tabs, one garden', () => {
  let reload: ReturnType<typeof vi.fn<() => void>>;
  let seal: ReturnType<typeof vi.fn<() => void>>;
  let off: () => void;
  beforeEach(() => {
    localStorage.clear();
    reload = vi.fn<() => void>();
    seal = vi.fn<() => void>();
    off = installCrossTabSync({ reload, seal });
  });
  afterEach(() => off());

  const otherTabWrites = (key: string, value: string | null) => {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    window.dispatchEvent(new StorageEvent('storage', { key, newValue: value, storageArea: localStorage }));
  };

  it('registers every saved store', () => {
    const keys = syncedStoreKeys();
    for (const k of ['tc.progress.v1', 'tc.habits.v1', 'tc.profile.v1', 'tc.pet.v1', 'tc.bond.v1', 'tc.memories.v1', 'tc.expeditions.v1']) {
      expect(keys).toContain(k);
    }
    expect(keys).not.toContain('tc.littleSprouts.v1'); // retired (D-098): no store owns it
  });

  it("reads another tab's newer steps back instead of writing stale data over them", async () => {
    useProgress.setState({ xpTotal: 100 });
    const theirs = JSON.parse(localStorage.getItem('tc.progress.v1')!);
    theirs.state.xpTotal = 190;
    await act(async () => otherTabWrites('tc.progress.v1', JSON.stringify(theirs)));
    expect(useProgress.getState().xpTotal).toBe(190);
    expect(reload).not.toHaveBeenCalled();
  });

  it('an erase (or a restore, which clears first) in another tab seals this one and reloads it', () => {
    otherTabWrites('tc.progress.v1', null);
    expect(seal).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledTimes(1);
    otherTabWrites('tc.habits.v1', null); // only once
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('the retired Little Sprouts data written or removed in another tab changes nothing here (D-098)', () => {
    const session = { active: true, startedAt: 1, elapsedMs: 0, limitMin: 10 };
    otherTabWrites('tc.littleSprouts.v1', JSON.stringify({ state: { parent: null, progress: null, session }, version: 1 }));
    otherTabWrites('tc.littleSprouts.v1', null);
    expect(seal).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it('ignores keys that are not ours', () => {
    otherTabWrites('someone-else', null);
    expect(reload).not.toHaveBeenCalled();
  });
});

describe('dreams wait for the morning after', () => {
  const clock = (today: string, hour: number, bed = 23, wake = 7): Clock => ({
    now: new Date(`${today}T${String(hour).padStart(2, '0')}:00:00`).getTime(),
    today,
    hour,
    sleep: { bedtimeHour: bed, wakeHour: wake },
  });

  it('an evening tuck-in with a late bedtime does not come home the same evening', () => {
    const d = startDream(emptyExpeditions(), 'env-meadow', clock('2026-11-29', 18));
    expect(d.current?.wakeDay).toBe('2026-11-30');
    expect(isDueHome(d.current!, clock('2026-11-29', 22))).toBe(false); // was "Good morning!" at 22:45
    expect(isDueHome(d.current!, clock('2026-11-29', 23))).toBe(false);
    expect(isDueHome(d.current!, clock('2026-11-30', 6))).toBe(false); // still bedtime (23 → 7)
    expect(isDueHome(d.current!, clock('2026-11-30', 7))).toBe(true);
  });

  it('a tuck-in in the small hours wakes this morning', () => {
    const d = startDream(emptyExpeditions(), 'env-meadow', clock('2026-11-30', 1, 22, 5));
    expect(d.current?.wakeDay).toBe('2026-11-30');
    expect(isDueHome(d.current!, clock('2026-11-30', 6, 22, 5))).toBe(true);
  });

  it('an older saved dream without a wake day waits for the next day', () => {
    const d = startDream(emptyExpeditions(), 'env-meadow', clock('2026-11-29', 20));
    const old = { ...d.current!, wakeDay: undefined };
    expect(isDueHome(old, clock('2026-11-29', 23, 0, 0))).toBe(false);
    expect(isDueHome(old, clock('2026-11-30', 8))).toBe(true);
  });
});

describe('one layer at a time', () => {
  function Layer({ name, onEscape }: { name: string; onEscape: () => void }) {
    useLayer(true, { onEscape });
    return createElement('p', null, name);
  }

  it('Escape closes only the topmost layer, and the app behind is inert while one is open', () => {
    const root = document.createElement('div');
    root.id = 'root';
    document.body.appendChild(root);
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(createElement('div', null, createElement(Layer, { name: 'a', onEscape: first }), createElement(Layer, { name: 'b', onEscape: second })));
    expect(root.hasAttribute('inert')).toBe(true);
    expect(modalLayerOpen()).toBe(true);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    rerender(createElement('div'));
    expect(root.hasAttribute('inert')).toBe(false);
    root.remove();
  });

  it('two stacked design-system dialogs: one Escape closes one', () => {
    function Two() {
      const [a, setA] = useState(true);
      const [b, setB] = useState(true);
      return createElement(
        'div',
        null,
        createElement(Dialog, { open: a, onClose: () => setA(false), title: 'Week in bloom', children: 'week' }),
        createElement(Dialog, { open: b, onClose: () => setB(false), title: 'Packed', children: 'bag' }),
      );
    }
    render(createElement(Two));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByText('Week in bloom')).not.toBeNull();
  });
});

describe('the evolution waits for an open dialog', () => {
  it('does not start over welcome back (or any dialog) and starts once it closes', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    useStage.setState({ view: 'home', cinematic: null });
    useProgress.setState({ hatched: true, stage: 1, pendingEvolution: 2 });
    function Scene() {
      const [open, setOpen] = useState(true);
      return createElement(
        MemoryRouter,
        null,
        createElement(CelebrationLayer),
        createElement(Dialog, { open, onClose: () => setOpen(false), title: 'A fresh start?', children: 'welcome back' }),
      );
    }
    render(createElement(Scene));
    act(() => vi.advanceTimersByTime(5000));
    expect(useStage.getState().cinematic).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    // moment batch: one celebration at a time — a calm gap after the dialog, then the evolution
    act(() => vi.advanceTimersByTime(400));
    expect(useStage.getState().cinematic).toBeNull();
    act(() => vi.advanceTimersByTime(GAP_MS));
    expect(useStage.getState().cinematic?.kind).toBe('evolve');
    useStage.setState({ cinematic: null });
    useProgress.setState({ pendingEvolution: null });
  });
});

describe('small fixes', () => {
  it('only the newest copy of the riding postcard is held back', () => {
    const cards = [{ id: 'a' }, { id: 'b' }, { id: 'a' }];
    expect(withoutRiding(cards, null)).toBe(cards);
    expect(withoutRiding(cards, 'a').map((c) => c.id)).toEqual(['a', 'b']);
    expect(withoutRiding(cards, 'zzz')).toBe(cards);
  });

  it('the Today date formats the logical day key as-is', () => {
    expect(prettyDayKey('2026-11-30')).toMatch(/Monday/);
    expect(prettyDayKey('2026-11-29')).toMatch(/Sunday/);
  });

  it('no vibration before the person has tapped anything', () => {
    const vibrate = vi.fn();
    const nav = navigator as Navigator & { userActivation?: { hasBeenActive: boolean } };
    const had = Object.getOwnPropertyDescriptor(nav, 'vibrate');
    Object.defineProperty(nav, 'vibrate', { value: vibrate, configurable: true });
    Object.defineProperty(nav, 'userActivation', { value: { hasBeenActive: false }, configurable: true });
    haptic('success');
    expect(vibrate).not.toHaveBeenCalled();
    Object.defineProperty(nav, 'userActivation', { value: { hasBeenActive: true }, configurable: true });
    haptic('success');
    expect(vibrate).toHaveBeenCalledTimes(1);
    if (had) Object.defineProperty(nav, 'vibrate', had);
    else delete (nav as unknown as Record<string, unknown>).vibrate;
    delete (nav as unknown as Record<string, unknown>).userActivation;
  });
});
