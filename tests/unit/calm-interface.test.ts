/**
 * Calm mode, the shared interface (calm batch):
 * - settings v4 adds `calm: { lowStim, fewerSurprises }`, both off; saves from before (v3, 837e866) load unchanged;
 * - "Dim the screen" is for this session: the saved settings keep the person's own theme and low stimulation;
 * - the moment gate: with fewer surprises a moment waits (and is listed), "Show me" gives one moment its turn, and
 *   nothing opens the next one by itself.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

/** A settings save exactly as 837e866 wrote it (version 3, no `calm`). */
const V3_SAVE = {
  state: {
    theme: 'light',
    highContrast: false,
    textScale: 1.15,
    motion: 'reduced',
    haptics: false,
    experience: 'simplified',
    graphics: 'auto',
    sound: { muted: false, master: 0.6, categories: { ui: 0.8, pet: 0.9, reward: 0.9, ambient: 0.45, voice: 1, toddler: 0.6, notification: 0.8 }, ambient: true, voice: false },
    notifications: {
      enabled: false,
      habitReminders: true,
      dailyCheckin: true,
      focusReminders: false,
      quietStart: '21:30',
      quietEnd: '08:00',
      maxPerDay: 3,
      reminderTime: '09:00',
      calendarNudgeDays: ['2026-11-29'],
    },
    timeZone: null,
    timeZoneInherited: false,
    dayStartHour: 0,
    bedtimeHour: 22,
    wakeHour: 7,
  },
  version: 3,
};

const saved = () => JSON.parse(localStorage.getItem('tc.settings.v1') ?? 'null') as { state: Record<string, unknown>; version: number } | null;

describe('settings v4: Calm mode', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.resetModules();
  });

  it('a v3 save (837e866) loads with Calm mode off and everything else as it was', async () => {
    const { migrateSettings, normalizeSettings, SETTINGS_PERSIST } = await import('@/stores/settingsStore');
    expect(SETTINGS_PERSIST.version).toBe(4);
    const migrated = migrateSettings(V3_SAVE.state, 3);
    expect(migrated.calm).toEqual({ lowStim: false, fewerSurprises: false });
    expect(migrated).toEqual({ ...V3_SAVE.state, calm: { lowStim: false, fewerSurprises: false } });
    // a damaged value never turns a switch on
    expect(normalizeSettings({ calm: { lowStim: 'yes', fewerSurprises: 1 } }).calm).toEqual({ lowStim: false, fewerSurprises: false });
    expect(normalizeSettings({ calm: null }).calm).toEqual({ lowStim: false, fewerSurprises: false });
    expect(normalizeSettings({ calm: { lowStim: true, fewerSurprises: true } }).calm).toEqual({ lowStim: true, fewerSurprises: true });
  });

  it('the store reads a v3 save, and the next write saves v4 with the switches', async () => {
    localStorage.setItem('tc.settings.v1', JSON.stringify(V3_SAVE));
    const { useSettings } = await import('@/stores/settingsStore');
    const { calmSettings } = await import('@/features/calm/calm');
    expect(useSettings.getState()).toMatchObject({ theme: 'light', textScale: 1.15, experience: 'simplified', calm: { lowStim: false, fewerSurprises: false } });
    expect(calmSettings()).toEqual({ lowStim: false, fewerSurprises: false });
    useSettings.getState().setCalm({ fewerSurprises: true });
    expect(saved()).toMatchObject({ version: 4, state: { theme: 'light', calm: { lowStim: false, fewerSurprises: true } } });
    expect(calmSettings()).toEqual({ lowStim: false, fewerSurprises: true });
  });

  it('useCalm follows the switches live', async () => {
    const { useSettings } = await import('@/stores/settingsStore');
    const { useCalm } = await import('@/features/calm/calm');
    const { result } = renderHook(() => useCalm());
    expect(result.current).toEqual({ lowStim: false, fewerSurprises: false });
    act(() => useSettings.getState().setCalm({ lowStim: true }));
    expect(result.current).toEqual({ lowStim: true, fewerSurprises: false });
  });

  it('"Dim the screen" is for this session only: the saved theme and low stimulation stay the person’s own', async () => {
    localStorage.setItem('tc.settings.v1', JSON.stringify(V3_SAVE));
    const { useSettings } = await import('@/stores/settingsStore');
    useSettings.getState().dimForSession();
    expect(useSettings.getState()).toMatchObject({ theme: 'dark', calm: { lowStim: true }, sessionDim: { theme: 'light', lowStim: false } });
    expect(sessionStorage.getItem('tc.calm.dim')).toBe('1');
    // any other write saves the person's own values, never the dim
    useSettings.getState().set({ haptics: true });
    expect(saved()!.state).toMatchObject({ theme: 'light', haptics: true, calm: { lowStim: false } });
    // a reload in this tab keeps it dim
    vi.resetModules();
    const again = (await import('@/stores/settingsStore')).useSettings;
    expect(again.getState()).toMatchObject({ theme: 'dark', calm: { lowStim: true }, sessionDim: { theme: 'light', lowStim: false } });
    // Undo puts it back
    again.getState().undoDim();
    expect(again.getState()).toMatchObject({ theme: 'light', calm: { lowStim: false }, sessionDim: null });
    expect(sessionStorage.getItem('tc.calm.dim')).toBeNull();
  });

  it('setting the theme or low stimulation yourself ends the dim (your choice is saved); fewer surprises doesn’t', async () => {
    const { useSettings } = await import('@/stores/settingsStore');
    useSettings.getState().dimForSession();
    useSettings.getState().setCalm({ fewerSurprises: true });
    expect(useSettings.getState().sessionDim).toEqual({ theme: 'system', lowStim: false });
    expect(saved()!.state).toMatchObject({ theme: 'system', calm: { lowStim: false, fewerSurprises: true } });
    useSettings.getState().set({ theme: 'dark' });
    expect(useSettings.getState()).toMatchObject({ sessionDim: null, theme: 'dark', calm: { lowStim: false, fewerSurprises: true } });
    expect(saved()!.state).toMatchObject({ theme: 'dark', calm: { lowStim: false } });
    expect(sessionStorage.getItem('tc.calm.dim')).toBeNull();
    // and low stimulation picked in Settings while dimmed is kept as the person's own
    useSettings.getState().dimForSession();
    useSettings.getState().setCalm({ lowStim: true });
    expect(useSettings.getState()).toMatchObject({ sessionDim: null, theme: 'dark', calm: { lowStim: true } });
    expect(saved()!.state).toMatchObject({ theme: 'dark', calm: { lowStim: true } });
  });

  it('another tab’s write is read back under this tab’s dim', async () => {
    const { useSettings } = await import('@/stores/settingsStore');
    useSettings.getState().dimForSession();
    localStorage.setItem('tc.settings.v1', JSON.stringify({ ...V3_SAVE, state: { ...V3_SAVE.state, theme: 'system', textScale: 1.3 }, version: 4 }));
    await useSettings.persist.rehydrate();
    expect(useSettings.getState()).toMatchObject({ theme: 'dark', textScale: 1.3, calm: { lowStim: true }, sessionDim: { theme: 'system', lowStim: false } });
    useSettings.getState().undoDim();
    expect(useSettings.getState().theme).toBe('system');
  });
});

describe('the moment gate (fewer surprises)', () => {
  type Gate = typeof import('@/features/calm/momentGate');
  let gate: Gate;
  let settings: typeof import('@/stores/settingsStore').useSettings;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
    localStorage.clear();
    sessionStorage.clear();
    vi.resetModules();
    settings = (await import('@/stores/settingsStore')).useSettings;
    gate = await import('@/features/calm/momentGate');
  });
  afterEach(() => {
    gate.__resetMomentGate();
    vi.useRealTimers();
  });

  /** A moment system polling the gate every 250 ms while due (as useWhenCalm does). */
  function poll(id: string, due: () => boolean, onShow: () => void) {
    const t = window.setInterval(() => {
      if (!due()) return;
      if (gate.canSurprise(id)) onShow();
    }, 250);
    return () => window.clearInterval(t);
  }

  it('off: every moment may appear by itself, and nothing is listed', () => {
    expect(gate.canSurprise('find')).toBe(true);
    expect(gate.canSurprise()).toBe(true);
    expect(gate.useMomentGate.getState().waiting).toEqual([]);
  });

  it('on: moments wait and are listed; "Show me" opens one at a time, never the next by itself', () => {
    settings.getState().setCalm({ fewerSurprises: true });
    let findDue = true;
    let seasonDue = true;
    const shown: string[] = [];
    const stopFind = poll('find', () => findDue, () => {
      findDue = false; // it shows, and isn't due any more
      shown.push('find');
    });
    const stopSeason = poll('season:arrival', () => seasonDue, () => {
      seasonDue = false;
      shown.push('season');
    });
    vi.advanceTimersByTime(1000);
    expect(gate.useMomentGate.getState().waiting).toEqual(['find', 'season:arrival']);
    expect(shown).toEqual([]);
    vi.advanceTimersByTime(30_000);
    expect(shown).toEqual([]); // nothing pops up by itself, however long it's been

    expect(gate.showNext()).toBe('find');
    vi.advanceTimersByTime(300);
    expect(shown).toEqual(['find']);
    // its turn ends once it has stopped asking; the season moment is still waiting, for another tap
    vi.advanceTimersByTime(gate.WAIT_TTL_MS + 500);
    expect(gate.useMomentGate.getState()).toMatchObject({ turn: null, waiting: ['season:arrival'] });
    vi.advanceTimersByTime(20_000);
    expect(shown).toEqual(['find']);

    expect(gate.showNext()).toBe('season:arrival');
    vi.advanceTimersByTime(300);
    expect(shown).toEqual(['find', 'season']);
    vi.advanceTimersByTime(gate.WAIT_TTL_MS + 500);
    expect(gate.useMomentGate.getState()).toMatchObject({ turn: null, waiting: [] });
    stopFind();
    stopSeason();
  });

  it('only the moment with the turn may show; an unnamed caller counts as one moment', () => {
    settings.getState().setCalm({ fewerSurprises: true });
    expect(gate.canSurprise('islet')).toBe(false);
    expect(gate.canSurprise()).toBe(false);
    expect(gate.useMomentGate.getState().waiting).toEqual(['islet', 'moment']);
    gate.showNext();
    expect(gate.canSurprise('islet')).toBe(true);
    expect(gate.canSurprise()).toBe(false);
    expect(gate.showingWaiting()).toBe(true);
  });

  it('"Show me" skips what can’t show now (Mallow asleep) and passes the turn on when a moment can’t show', () => {
    settings.getState().setCalm({ fewerSurprises: true });
    const keepAsking = window.setInterval(() => {
      gate.canSurprise('visitor');
      gate.canSurprise('anniversary');
      gate.canSurprise('rooted');
    }, 250);
    vi.advanceTimersByTime(300);
    const asleep = (id: string) => !gate.needsCompanion(id);
    expect(gate.showNext(asleep)).toBe('anniversary');
    // the anniversary keeps asking without showing (say a dialog opened elsewhere): the turn moves on after a while
    vi.advanceTimersByTime(gate.TURN_MS + 500);
    expect(gate.useMomentGate.getState().turn).toBe('rooted');
    vi.advanceTimersByTime(gate.TURN_MS + 500);
    expect(gate.useMomentGate.getState().turn).toBeNull(); // every one was tried: the note comes back
    window.clearInterval(keepAsking);
  });

  it('"Later" rests the note until the next visit; turning fewer surprises off lets moments through', () => {
    settings.getState().setCalm({ fewerSurprises: true });
    gate.canSurprise('find');
    gate.restUntilNextVisit(3);
    expect(gate.useMomentGate.getState().restingAt).toBe(3);
    settings.getState().setCalm({ fewerSurprises: false });
    expect(gate.canSurprise('find')).toBe(true);
    expect(gate.showingWaiting()).toBe(false);
  });

  it('an evolution waits for "Watch now", and waits again if it was left part-way', async () => {
    const { useStage } = await import('@/game/scene/stageStore');
    const { result } = renderHook(() => gate.useEvolutionHeld());
    expect(result.current).toBe(false);
    act(() => settings.getState().setCalm({ fewerSurprises: true }));
    expect(result.current).toBe(true);
    act(() => gate.watchEvolution());
    expect(result.current).toBe(false);
    act(() => useStage.getState().startCinematic('evolve', 2, 3));
    act(() => useStage.getState().endCinematic());
    expect(result.current).toBe(true);
  });
});
