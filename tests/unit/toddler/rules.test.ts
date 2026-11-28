import { beforeEach, describe, expect, it } from 'vitest';
import { seededRandom } from '@/utils/id';
import { ACTIVITIES, ACTIVITY_IDS } from '@/game/toddler/engine/activities';
import { WORLDS } from '@/game/toddler/worlds/worlds';
import {
  applyReward,
  isWorldUnlocked,
  rewardForCompletion,
  STICKERS,
  totalCompletions,
  type RewardProgress,
} from '@/game/toddler/rewards/rewards';
import { extendedLimit, limitReached, mustRestNow, remainingMs, SESSION_GRACE_MS } from '@/game/toddler/engine/session';
import { hashPin, isValidPin, makeGateChallenge, makeSalt, NUMBER_WORDS, verifyPin } from '@/game/toddler/engine/gate';
import {
  clearLittleSproutsStorage,
  littleSproutsStorage,
  LITTLE_SPROUTS_STORE_KEY,
  NamespaceError,
} from '@/game/toddler/local-storage/storage';
import { useLittleSprouts } from '@/game/toddler/local-storage/toddlerStore';

describe('activity + world registry', () => {
  it('has all 12 mini-games across 5 worlds, each in exactly one world', () => {
    expect(ACTIVITIES).toHaveLength(12);
    expect(WORLDS).toHaveLength(5);
    const placed = WORLDS.flatMap((w) => w.activities);
    expect([...placed].sort()).toEqual([...ACTIVITY_IDS].sort());
    for (const w of WORLDS) {
      expect(w.activities.length).toBeGreaterThanOrEqual(2);
      expect(w.activities.length).toBeLessThanOrEqual(3);
    }
  });

  it('has a unique sticker for every activity slot and world', () => {
    const ids = STICKERS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(12 * 2 + 5);
  });
});

describe('rewards (predictable, deterministic)', () => {
  const empty = (): RewardProgress => ({ stars: 0, stickers: [], completions: {} });

  it('gives a star every time and the activity stickers in order', () => {
    let p = empty();
    const r1 = rewardForCompletion(p, 'bubbles');
    expect(r1.stars).toBe(1);
    expect(r1.sticker).toBe('st-bubble');
    p = applyReward(p, 'bubbles', r1);
    const r2 = rewardForCompletion(p, 'bubbles');
    expect(r2.sticker).toBe('st-butterfly');
    p = applyReward(p, 'bubbles', r2);
    const r3 = rewardForCompletion(p, 'bubbles');
    expect(r3.sticker).toBeNull();
    p = applyReward(p, 'bubbles', r3);
    expect(p.stars).toBe(3);
    expect(p.completions.bubbles).toBe(3);
  });

  it('opens worlds through participation, not speed or streaks', () => {
    let p = empty();
    expect(isWorldUnlocked('sunny-garden', totalCompletions(p))).toBe(true);
    expect(isWorldUnlocked('rainbow-meadow', totalCompletions(p))).toBe(false);
    const r1 = rewardForCompletion(p, 'water');
    p = applyReward(p, 'water', r1);
    const r2 = rewardForCompletion(p, 'water');
    expect(r2.newlyUnlocked).toEqual(['rainbow-meadow']);
    p = applyReward(p, 'water', r2);
    expect(isWorldUnlocked('rainbow-meadow', totalCompletions(p))).toBe(true);
    expect(isWorldUnlocked('moon-garden', 0, true)).toBe(true); // parent "all worlds open"
  });

  it('awards the world sticker once every activity in that world was played', () => {
    let p = empty();
    for (const a of ['water', 'sunshine'] as const) p = applyReward(p, a, rewardForCompletion(p, a));
    const last = rewardForCompletion(p, 'counting');
    expect(last.worldSticker).toBe('st-world-sunny');
    p = applyReward(p, 'counting', last);
    expect(rewardForCompletion(p, 'water').worldSticker).toBeNull();
  });
});

describe('session limit', () => {
  it('is off when the limit is 0', () => {
    expect(limitReached(10 * 3_600_000, 0)).toBe(false);
    expect(remainingMs(1000, 0)).toBeNull();
  });

  it('lets the current activity finish, then rests (with a grace cap)', () => {
    const limit = 10;
    const at = limit * 60_000;
    expect(mustRestNow(at - 1, limit, false)).toBe(false);
    expect(mustRestNow(at, limit, false)).toBe(true);
    expect(mustRestNow(at, limit, true)).toBe(false);
    expect(mustRestNow(at + SESSION_GRACE_MS, limit, true)).toBe(true);
  });

  it('extends from now rather than resetting the session', () => {
    expect(extendedLimit(10 * 60_000, 5)).toBe(15);
    expect(extendedLimit(10 * 60_000 + 1, 5)).toBe(16);
  });
});

describe('parental gate', () => {
  it('asks arithmetic in words only, with the answer among 4 options', () => {
    for (let seed = 1; seed < 50; seed += 1) {
      const c = makeGateChallenge(seededRandom(seed));
      expect(c.question).not.toMatch(/\d/);
      expect(c.options).toHaveLength(4);
      expect(new Set(c.options).size).toBe(4);
      expect(c.options).toContain(c.answer);
      const [, a, b] = c.question.match(/What is (\w+) plus (\w+)\?/) ?? [];
      expect(NUMBER_WORDS.indexOf(a as never) + NUMBER_WORDS.indexOf(b as never)).toBe(c.answer);
    }
  });

  it('stores only a salted hash of the PIN and verifies it', async () => {
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin('12a4')).toBe(false);
    expect(isValidPin('123')).toBe(false);
    const salt = makeSalt();
    const hash = await hashPin('2468', salt);
    expect(hash).not.toContain('2468');
    expect(await verifyPin('2468', salt, hash)).toBe(true);
    expect(await verifyPin('2469', salt, hash)).toBe(false);
    expect(await hashPin('2468', makeSalt())).not.toBe(hash);
  });
});

describe('storage namespace isolation', () => {
  beforeEach(() => {
    localStorage.clear();
    useLittleSprouts.getState().deleteAll();
  });

  it('refuses to read or write adult keys', () => {
    expect(() => littleSproutsStorage.getItem('tc.moods.v1')).toThrow(NamespaceError);
    expect(() => littleSproutsStorage.setItem('tc.habits.v1', '{}')).toThrow(NamespaceError);
  });

  it('persists child progress only under tc.littleSprouts.v1', () => {
    localStorage.setItem('tc.habits.v1', '{"adult":true}');
    useLittleSprouts.getState().startSession();
    useLittleSprouts.getState().recordPlay('water');
    useLittleSprouts.getState().completeActivity('water');
    const keys = Object.keys(localStorage);
    expect(keys).toContain(LITTLE_SPROUTS_STORE_KEY);
    const saved = JSON.parse(localStorage.getItem(LITTLE_SPROUTS_STORE_KEY)!);
    expect(saved.state.progress.stars).toBe(1);
    expect(JSON.stringify(saved)).not.toMatch(/mood|name|email/i);
  });

  it('deleting child data never touches adult data', () => {
    localStorage.setItem('tc.habits.v1', '{"adult":true}');
    localStorage.setItem('tc.littleSprouts.extra', 'x');
    useLittleSprouts.getState().completeActivity('water');
    clearLittleSproutsStorage();
    expect(localStorage.getItem('tc.habits.v1')).toBe('{"adult":true}');
    expect(localStorage.getItem('tc.littleSprouts.extra')).toBeNull();
  });

  it('tracks play time only during an active session and resets progress on request', () => {
    const s = useLittleSprouts.getState();
    s.tick(5000);
    expect(useLittleSprouts.getState().progress.secondsPlayed).toBe(0);
    s.startSession();
    useLittleSprouts.getState().tick(5000);
    expect(useLittleSprouts.getState().progress.secondsPlayed).toBe(5);
    useLittleSprouts.getState().setParent({ countingMax: 5 });
    useLittleSprouts.getState().resetProgress();
    expect(useLittleSprouts.getState().progress.stars).toBe(0);
    expect(useLittleSprouts.getState().parent.countingMax).toBe(5); // settings survive a progress reset
    expect(useLittleSprouts.getState().session.active).toBe(false);
  });

  it('defaults keep spoken instructions off until a grown-up enables them', () => {
    expect(useLittleSprouts.getState().parent.voice).toBe(false);
    expect(useLittleSprouts.getState().parent.enabledActivities).toHaveLength(12);
  });
});
