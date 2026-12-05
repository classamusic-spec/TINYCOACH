/**
 * b11, the Supporter pack's rules (game/rules/supporter.ts, rules/looks.ts, stores/supporterStore.ts, pet v4):
 * - the lock is off until the pack can be bought: everyone has the extras;
 * - with the lock on, pack items need the pack, but whatever a person owns stays theirs, and free items stay free;
 * - a device keeps the worlds of the forms it reached before the lock (once);
 * - the look the rig wears: classic without the pack, the season when following the seasons, night when asked;
 * - pet v4 and tc.supporter.v1 load older and damaged saves.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { CATALOG } from '@/features/garden/catalog';
import { hasSupporter, itemOwned, lockedBySupporter, realmsToKeep, SUPPORTER_GATE } from '@/game/rules/supporter';
import { lookNow, NIGHT_LOOK_AT } from '@/game/rules/looks';
import { normalizePet, migratePet } from '@/stores/petStore';
import { normalizeSupporter, selectHasSupporter, useSupporter } from '@/stores/supporterStore';
import { knownStoreKeys } from '@/stores/persistRegistry';

const realms = CATALOG.filter((i) => i.kind === 'environment' && i.minStage !== undefined);

describe('the Supporter pack', () => {
  beforeEach(() => useSupporter.getState().reset());

  it('stays unlocked for everyone while the lock is off (until the App Store purchase exists)', () => {
    expect(SUPPORTER_GATE).toBe(false);
    expect(hasSupporter({ unlocked: false, gate: false })).toBe(true);
    expect(selectHasSupporter(useSupporter.getState())).toBe(true);
    useSupporter.setState({ gateQa: true });
    expect(selectHasSupporter(useSupporter.getState())).toBe(false);
    useSupporter.getState().setUnlocked(true, new Date('2026-12-05T12:00:00Z'));
    expect(selectHasSupporter(useSupporter.getState())).toBe(true);
    expect(useSupporter.getState().unlockedAt).toBe('2026-12-05T12:00:00.000Z');
  });

  it('never takes away what a person owns; pack items need the pack; free items stay free; Dewdrop items as before', () => {
    const pack = { id: 'hat-x', price: 0, supporter: true };
    expect(itemOwned(pack, [], false)).toBe(false);
    expect(lockedBySupporter(pack, [], false)).toBe(true);
    expect(itemOwned(pack, [], true)).toBe(true);
    expect(itemOwned(pack, ['hat-x'], false)).toBe(true);
    expect(lockedBySupporter(pack, ['hat-x'], false)).toBe(false);
    expect(itemOwned({ id: 'env-meadow', price: 0 }, [], false)).toBe(true);
    expect(itemOwned({ id: 'hat-bow', price: 25 }, [], true)).toBe(false);
    expect(lockedBySupporter({ id: 'hat-bow', price: 25 }, [], false)).toBe(false);
  });

  it('the three later forms’ worlds are pack items, and the forms themselves are not catalog items at all', () => {
    expect(realms.map((r) => [r.id, r.minStage, r.supporter])).toEqual([
      ['env-blossom', 3, true],
      ['env-starbloom', 4, true],
      ['env-prism', 5, true],
    ]);
  });

  it('keeps the worlds of the forms a device already reached (before the lock), and nothing more', () => {
    expect(realmsToKeep(2, realms, [])).toEqual([]);
    expect(realmsToKeep(3, realms, [])).toEqual(['env-blossom']);
    expect(realmsToKeep(5, realms, ['env-blossom'])).toEqual(['env-starbloom', 'env-prism']);
  });
});

describe('looks', () => {
  const base = { choice: 'classic' as const, nightLook: false, season: 'autumn' as const, night: 0, supporter: true };
  it('wears classic without the pack, the island’s season when following it, one season all year, night when asked', () => {
    expect(lookNow({ ...base, choice: 'seasons', supporter: false })).toBe('classic');
    expect(lookNow({ ...base, choice: 'seasons' })).toBe('autumn');
    expect(lookNow({ ...base, choice: 'seasons', season: null })).toBe('classic');
    expect(lookNow({ ...base, choice: 'winter' })).toBe('winter');
    expect(lookNow({ ...base, nightLook: true, night: NIGHT_LOOK_AT - 0.01 })).toBe('classic');
    expect(lookNow({ ...base, nightLook: true, night: NIGHT_LOOK_AT })).toBe('night');
    expect(lookNow({ ...base, nightLook: true, night: 1, supporter: false })).toBe('classic');
  });
});

describe('saved shapes (pet v4, tc.supporter.v1)', () => {
  it('older pet saves load with the classic look, no night look and the classic room; damaged values fall back', () => {
    const v3 = { joy: 3, owned: ['env-meadow'], environment: 'env-meadow', decor: [] };
    expect(migratePet(v3, 3)).toMatchObject({ look: 'classic', nightLook: false, room: 'room-classic' });
    expect(normalizePet({ ...v3, look: 'neon', nightLook: 'yes', room: 42 })).toMatchObject({ look: 'classic', nightLook: false, room: 'room-classic' });
    expect(normalizePet({ ...v3, look: 'seasons', nightLook: true, room: 'room-starry' })).toMatchObject({ look: 'seasons', nightLook: true, room: 'room-starry' });
  });

  it('the supporter record loads damaged saves safely and is a known store', () => {
    expect(normalizeSupporter(null)).toEqual({ unlocked: false, unlockedAt: '', kept: false });
    expect(normalizeSupporter({ unlocked: 'yes', unlockedAt: 5, kept: 1 })).toEqual({ unlocked: false, unlockedAt: '', kept: false });
    expect(normalizeSupporter({ unlocked: true, unlockedAt: '2026-12-05T12:00:00.000Z', kept: true })).toEqual({ unlocked: true, unlockedAt: '2026-12-05T12:00:00.000Z', kept: true });
    expect(knownStoreKeys()).toContain('tc.supporter.v1');
  });
});
