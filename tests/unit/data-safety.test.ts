/**
 * Data audit 2026-11-30 — saving never breaks the app:
 * - blocked site storage: every store still works (in memory) and the status says so (bug 1);
 * - full storage: actions finish, a habit check and its XP are saved together or not at all, and pending writes
 *   go out once there's room (bug 2);
 * - unreadable progress is kept aside before anything writes over it, and an onboarded companion hatches (bug 8).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const NOW = new Date('2026-12-01T15:00:00Z');

/** Make `localStorage` (and sessionStorage) throw like "block all site data". Returns an undo. */
function blockSiteStorage(): () => void {
  const saved: [object, string, PropertyDescriptor | undefined][] = [];
  for (const target of [globalThis, window] as object[]) {
    for (const name of ['localStorage', 'sessionStorage']) {
      saved.push([target, name, Object.getOwnPropertyDescriptor(target, name)]);
      Object.defineProperty(target, name, {
        configurable: true,
        get() {
          throw new DOMException(`Failed to read the '${name}' property from 'Window': Access is denied.`, 'SecurityError');
        },
      });
    }
  }
  return () => {
    for (const [target, name, desc] of saved.reverse()) {
      if (desc) Object.defineProperty(target, name, desc);
      else delete (target as Record<string, unknown>)[name];
    }
  };
}

/** Every `tc.*` write throws like a full disk while `full` is true. */
function fillStorage() {
  const original = Storage.prototype.setItem;
  const state = { full: true, refused: 0 };
  Storage.prototype.setItem = function setItem(this: Storage, key: string, value: string) {
    if (state.full && String(key).startsWith('tc.')) {
      state.refused += 1;
      throw new DOMException(`Setting the value of '${key}' exceeded the quota.`, 'QuotaExceededError');
    }
    return original.call(this, key, value);
  };
  return { state, restore: () => (Storage.prototype.setItem = original) };
}

const saved = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null') as { state: Record<string, unknown>; version: number } | null;

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});

describe('blocked site storage (bug 1)', () => {
  it('every store loads with persistence attached, saves in memory, and the status is "memory"', async () => {
    const unblock = blockSiteStorage();
    try {
      const safe = await import('@/stores/safeStorage');
      const { syncedStoreKeys } = await import('@/stores/crossTab');
      // Importing these used to throw at module load (`store.persist` was undefined), leaving #root empty.
      const { useSettings } = await import('@/stores/settingsStore');
      const { useProfile } = await import('@/stores/profileStore');
      const { useProgress } = await import('@/stores/progressStore');
      const { useHabits } = await import('@/stores/habitStore');
      await import('@/stores/petStore');
      await import('@/stores/focusStore');
      await import('@/stores/moodStore');
      await import('@/stores/coachStore');
      await import('@/stores/memoryStore');
      await import('@/stores/visitorStore');
      await import('@/stores/supportStore');
      await import('@/stores/bondStore');
      await import('@/stores/expeditionStore');
      await import('@/stores/metricsStore');
      await import('@/features/safety/safetyStore');
      await import('@/game/toddler/local-storage/toddlerStore');
      expect(useSettings.persist).toBeDefined();
      expect(syncedStoreKeys()).toEqual(expect.arrayContaining(['tc.settings.v1', 'tc.profile.v1', 'tc.progress.v1', 'tc.safety.v1']));
      expect(safe.getStorageStatus()).toBe('memory');

      useProfile.getState().set({ displayName: 'Sam' });
      useHabits.getState().addHabit({ title: 'Water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' } });
      useProgress.getState().hatch();
      // The garden lives in memory for this visit, and a backup file can still be saved from it.
      const { buildExportPayload } = await import('@/features/settings/dataTools');
      const data = buildExportPayload().data as Record<string, { state: Record<string, unknown> }>;
      expect(data['tc.profile.v1']!.state.displayName).toBe('Sam');
      expect((data['tc.habits.v1']!.state.habits as unknown[]).length).toBe(1);
      // A restore can't survive the reload it needs, so it is refused kindly instead of "working" and vanishing.
      const { replaceAllLocalData } = await import('@/features/settings/dataTools');
      const { backupErrorMessage } = await import('@/features/safety/backup');
      let err: unknown = null;
      try {
        replaceAllLocalData({ 'tc.profile.v1': '{"state":{},"version":1}' });
      } catch (e) {
        err = e;
      }
      expect(backupErrorMessage(err)).toMatch(/isn’t letting Tiny Coach save/);
    } finally {
      unblock();
    }
  });

  it('cross-tab sync installs and ignores storage events when storage is blocked', async () => {
    const unblock = blockSiteStorage();
    try {
      const { installCrossTabSync } = await import('@/stores/crossTab');
      await import('@/stores/progressStore');
      const reload = vi.fn();
      const off = installCrossTabSync({ reload, seal: vi.fn() });
      expect(() => window.dispatchEvent(new StorageEvent('storage', { key: 'tc.progress.v1', newValue: null }))).not.toThrow();
      off();
    } finally {
      unblock();
    }
  });
});

describe('full storage (bug 2)', () => {
  async function setup() {
    const safe = await import('@/stores/safeStorage');
    const { useSettings } = await import('@/stores/settingsStore');
    const { useHabits } = await import('@/stores/habitStore');
    const { useProgress } = await import('@/stores/progressStore');
    const { useProfile } = await import('@/stores/profileStore');
    const habitService = await import('@/game/services/habitService');
    const { gameEvents } = await import('@/game/core/events');
    useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
    useProfile.setState({ onboarded: true, tutorialDone: true });
    useProgress.getState().hatch();
    const habit = useHabits.getState().addHabit({ title: 'Water', emoji: '💧', category: 'hydration', size: 'small', timeOfDay: 'morning', schedule: { kind: 'daily' } });
    useHabits.getState().addHabit({ title: 'Stretch', emoji: '🙆', category: 'movement', size: 'small', timeOfDay: 'evening', schedule: { kind: 'daily' } });
    return { safe, useHabits, useProgress, habitService, gameEvents, habit };
  }

  afterEach(async () => (await import('@/stores/safeStorage')).__resetSafeStorage());

  it('completing a habit never throws: the check, its XP, the Sunbeam step and the event all happen', async () => {
    const { safe, useHabits, useProgress, habitService, gameEvents, habit } = await setup();
    const completed = vi.fn();
    gameEvents.on('habit:completed', completed);
    const habitsBefore = localStorage.getItem('tc.habits.v1');
    const progressBefore = localStorage.getItem('tc.progress.v1');
    const disk = fillStorage();
    let res: ReturnType<typeof habitService.completeHabit> | undefined;
    try {
      expect(() => (res = habitService.completeHabit(habit.id, { now: NOW }))).not.toThrow();
    } finally {
      disk.restore();
    }
    expect(res).toMatchObject({ status: 'completed', awarded: true });
    expect(completed).toHaveBeenCalledTimes(1);
    expect(Object.keys(useHabits.getState().completions)).toHaveLength(1);
    expect(useProgress.getState().xpTotal).toBeGreaterThan(0);
    expect(useProgress.getState().sunbeam['2026-12-01']?.keys).toContain(`habit:${habit.id}:2026-12-01`);
    // Nothing half-saved: neither the check nor the XP reached storage.
    expect(localStorage.getItem('tc.habits.v1')).toBe(habitsBefore);
    expect(localStorage.getItem('tc.progress.v1')).toBe(progressBefore);
    expect(safe.getStorageStatus()).toBe('full');
    expect(safe.pendingWriteKeys()).toEqual(expect.arrayContaining(['tc.habits.v1', 'tc.progress.v1']));
  });

  it('a check and its XP reach storage together once there is room again', async () => {
    const { safe, useProgress, habitService, habit } = await setup();
    const disk = fillStorage();
    habitService.completeHabit(habit.id, { now: NOW });
    disk.restore();
    expect(safe.retryPendingWrites()).toBe(true);
    expect(safe.getStorageStatus()).toBe('ok');
    expect(Object.keys(saved('tc.habits.v1')!.state.completions as object)).toEqual([`habit:${habit.id}:2026-12-01`]);
    expect(saved('tc.progress.v1')!.state.xpTotal).toBe(useProgress.getState().xpTotal);
  });

  it('storage that refuses the second of two writes keeps neither (never a check without its XP)', async () => {
    const { safe, habitService, habit } = await setup();
    const original = Storage.prototype.setItem;
    const habitsBefore = localStorage.getItem('tc.habits.v1');
    const progressBefore = localStorage.getItem('tc.progress.v1');
    // Room for the habits store, not for the progress store.
    Storage.prototype.setItem = function setItem(this: Storage, key: string, value: string) {
      if (key === 'tc.progress.v1') throw new DOMException('full', 'QuotaExceededError');
      return original.call(this, key, value);
    };
    try {
      habitService.completeHabit(habit.id, { now: NOW });
    } finally {
      Storage.prototype.setItem = original;
    }
    expect(localStorage.getItem('tc.habits.v1')).toBe(habitsBefore);
    expect(localStorage.getItem('tc.progress.v1')).toBe(progressBefore);
    expect(safe.getStorageStatus()).toBe('full');
  });

  it('the next save after space frees up carries the pending writes with it', async () => {
    const { safe, useHabits, habitService, habit } = await setup();
    const disk = fillStorage();
    habitService.completeHabit(habit.id, { now: NOW });
    disk.state.full = false;
    useHabits.getState().toggleRestDay('2026-12-02'); // any later save
    disk.restore();
    expect(safe.getStorageStatus()).toBe('ok');
    expect(saved('tc.habits.v1')!.state.restDays).toEqual(['2026-12-02']);
    expect(Object.keys(saved('tc.habits.v1')!.state.completions as object)).toHaveLength(1);
    expect((saved('tc.progress.v1')!.state.xpTotal as number) > 0).toBe(true);
  });

  it('writes that always fail (old private modes) still let every action and onboarding step finish', async () => {
    const { useProfile } = await import('@/stores/profileStore');
    const disk = fillStorage();
    try {
      expect(() => {
        useProfile.getState().recordConsent('terms', true);
        useProfile.getState().recordConsent('privacy', true);
        useProfile.getState().set({ displayName: 'Sam' });
      }).not.toThrow();
    } finally {
      disk.restore();
    }
    expect(useProfile.getState().consents.map((c) => c.key)).toEqual(['terms', 'privacy']);
    expect(disk.state.refused).toBeGreaterThan(0);
  });

  it('leaving the page (or hiding it) tries the pending writes once more', async () => {
    const { safe, habitService, habit } = await setup();
    const { installLifecycle } = await import('@/game/services/lifecycle');
    const disk = fillStorage();
    habitService.completeHabit(habit.id, { now: NOW });
    const off = installLifecycle({ pathname: () => '/', visible: () => false, now: () => NOW });
    disk.restore(); // space was freed meanwhile
    window.dispatchEvent(new Event('pagehide'));
    off();
    expect(safe.getStorageStatus()).toBe('ok');
    expect(Object.keys(saved('tc.habits.v1')!.state.completions as object)).toHaveLength(1);
  });

  it('another tab saving a pending key wins: our stale copy is never written over it later', async () => {
    const { safe, useHabits, habitService, habit } = await setup();
    const { installCrossTabSync } = await import('@/stores/crossTab');
    const off = installCrossTabSync({ reload: vi.fn(), seal: vi.fn() });
    const disk = fillStorage();
    habitService.completeHabit(habit.id, { now: NOW });
    disk.restore();
    const theirs = JSON.stringify({ state: { ...saved('tc.habits.v1')!.state, restDays: ['2026-12-05'] }, version: 1 });
    localStorage.setItem('tc.habits.v1', theirs);
    window.dispatchEvent(new StorageEvent('storage', { key: 'tc.habits.v1', newValue: theirs, storageArea: localStorage }));
    await Promise.resolve();
    expect(useHabits.getState().restDays).toEqual(['2026-12-05']);
    expect(safe.pendingWriteKeys()).not.toContain('tc.habits.v1');
    safe.retryPendingWrites();
    expect(saved('tc.habits.v1')!.state.restDays).toEqual(['2026-12-05']);
    off();
  });
});

describe('unreadable saved progress (bug 8)', () => {
  afterEach(async () => (await import('@/stores/safeStorage')).__resetSafeStorage());
  const TRUNCATED = '{"state":{"hatched":true,"stage":4,"xpTotal":900,"dew":321';

  it('keeps the unreadable text aside before the next save can write over it', async () => {
    localStorage.setItem('tc.progress.v1', TRUNCATED);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { useProgress } = await import('@/stores/progressStore');
    expect(localStorage.getItem('tc.progress.v1.unreadable')).toBe(TRUNCATED);
    expect(useProgress.getState().hatched).toBe(false);
    useProgress.getState().award('habit:x:2026-12-01', { amount: 5, dew: 1, reason: 'habit', dateKey: '2026-12-01' });
    expect(saved('tc.progress.v1')!.state.xpTotal).toBe(5);
    expect(localStorage.getItem('tc.progress.v1.unreadable')).toBe(TRUNCATED);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('when even the copy does not fit, the unreadable text is never written over', async () => {
    localStorage.setItem('tc.progress.v1', TRUNCATED);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const disk = fillStorage();
    const { useProgress } = await import('@/stores/progressStore');
    const safe = await import('@/stores/safeStorage');
    useProgress.getState().award('habit:x:2026-12-01', { amount: 5, dew: 1, reason: 'habit', dateKey: '2026-12-01' });
    expect(localStorage.getItem('tc.progress.v1')).toBe(TRUNCATED);
    expect(safe.getStorageStatus()).toBe('full');
    disk.restore();
    expect(safe.retryPendingWrites()).toBe(true);
    expect(localStorage.getItem('tc.progress.v1.unreadable')).toBe(TRUNCATED);
    expect(saved('tc.progress.v1')!.state.xpTotal).toBe(5);
    warn.mockRestore();
  });

  it('an onboarded companion whose progress was lost hatches instead of staying a seed', async () => {
    localStorage.setItem('tc.profile.v1', JSON.stringify({ state: { onboarded: true, tutorialDone: true, petName: 'Mochi' }, version: 1 }));
    localStorage.setItem('tc.progress.v1', TRUNCATED);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { useProgress } = await import('@/stores/progressStore');
    const { hatchIfOnboarded } = await import('@/game/services/lifecycle');
    expect(useProgress.getState().hatched).toBe(false);
    expect(hatchIfOnboarded()).toBe(true);
    expect(useProgress.getState()).toMatchObject({ hatched: true, stage: 1 });
    expect(saved('tc.progress.v1')!.state.hatched).toBe(true);
    expect(localStorage.getItem('tc.progress.v1.unreadable')).toBe(TRUNCATED);
    expect(hatchIfOnboarded()).toBe(false); // once
    warn.mockRestore();
  });

  it('a missing progress store hatches too; someone still onboarding is left alone', async () => {
    localStorage.setItem('tc.profile.v1', JSON.stringify({ state: { onboarded: false }, version: 1 }));
    const { useProgress } = await import('@/stores/progressStore');
    const { useProfile } = await import('@/stores/profileStore');
    const { hatchIfOnboarded } = await import('@/game/services/lifecycle');
    expect(hatchIfOnboarded()).toBe(false);
    expect(useProgress.getState().hatched).toBe(false);
    useProfile.setState({ onboarded: true });
    expect(hatchIfOnboarded()).toBe(true);
  });
});
