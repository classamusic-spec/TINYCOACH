import { beforeEach, describe, expect, it } from 'vitest';
import { useMood } from '@/stores/moodStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { gameEvents } from '@/game/core/events';
import { deleteMoodEntry, exportMoodJson, logMood } from '@/game/services/moodService';
import { MOOD_CHECKIN_DEW, MOOD_CHECKIN_XP, SUNBEAM_DEW } from '@/game/rules/economy';

const SECRET = 'private note: rough meeting with Sam';

beforeEach(() => {
  localStorage.clear();
  gameEvents.clear();
  useProgress.getState().reset();
  useMood.getState().clear();
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
});

describe('mood check-ins', () => {
  it('awards XP once per local day but always saves the entry', () => {
    const now = new Date('2026-06-01T09:00:00Z');
    const first = logMood({ mood: 'calm', now });
    expect(first.awarded).toBe(true);
    expect(first.xp).toBe(MOOD_CHECKIN_XP);
    const second = logMood({ mood: 'tired', now: new Date('2026-06-01T20:00:00Z') });
    expect(second.awarded).toBe(false);
    expect(useMood.getState().entries).toHaveLength(2);
    expect(useProgress.getState().xpTotal).toBe(MOOD_CHECKIN_XP);
    // Nothing else was planned today, so this one gentle step also filled the Sunbeam (QW1).
    expect(useProgress.getState().dew).toBe(MOOD_CHECKIN_DEW + SUNBEAM_DEW);
    const nextDay = logMood({ mood: 'happy', now: new Date('2026-06-02T09:00:00Z') });
    expect(nextDay.awarded).toBe(true);
  });

  it('keeps the private note out of the ledger, events, and history', () => {
    const emitted: unknown[] = [];
    gameEvents.on('mood:logged', (p) => emitted.push(p));
    logMood({ mood: 'overwhelmed', note: SECRET, intensity: 4 });
    expect(useMood.getState().entries[0]!.note).toBe(SECRET);
    expect(JSON.stringify(useProgress.getState().history)).not.toContain('Sam');
    expect(JSON.stringify(useProgress.getState().awards)).not.toContain('Sam');
    expect(JSON.stringify(emitted)).not.toContain('Sam');
    expect(emitted).toEqual([{ mood: 'overwhelmed' }]);
  });

  it('clamps intensity and supports deletion + export', () => {
    const { entry } = logMood({ mood: 'great', intensity: 9 });
    expect(entry.intensity).toBe(5);
    const json = JSON.parse(exportMoodJson());
    expect(json.entries).toHaveLength(1);
    deleteMoodEntry(entry.id);
    expect(useMood.getState().entries).toHaveLength(0);
  });
});

describe('suggestions after a check-in', () => {
  // D-192: the demo coach is gone; feeling overwhelmed leads to the brain dump (write it all down, then pick one)
  it('never points to a chat: overwhelmed opens the brain dump', async () => {
    const { MOODS } = await import('@/features/mood/moods');
    expect(MOODS.overwhelmed.suggestion.action).toBe('dump');
    for (const m of Object.values(MOODS)) expect(m.suggestion.body).not.toMatch(/coach/i);
  });
});
