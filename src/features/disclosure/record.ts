/**
 * The disclosure record's saved shape (`tc.disclosure.v1`): any saved value → a well-formed record, for the store and
 * for a backup's trial load (stores/persistRegistry.ts).
 */
import { bool, dayKey, isRecord, oneOf, rec, simpleSpec } from '@/stores/shape';
import { QUIET, UNLOCK_KEYS, type DisclosureData } from './rules';
import type { UnlockKey } from './unlocks';

export const DISCLOSURE_STORE_KEY = 'tc.disclosure.v1';

/** Any saved record → a well-formed one (unknown parts dropped; the override's `{ all: true }` alone is enough). */
export function normalizeDisclosure(raw: unknown): DisclosureData {
  const s = rec(raw);
  const days = (v: unknown, quiet: boolean) => {
    const out: Partial<Record<UnlockKey, string>> = {};
    if (!isRecord(v)) return out;
    for (const key of UNLOCK_KEYS) {
      const x = v[key];
      const day = quiet && x === QUIET ? QUIET : dayKey(x);
      if (day) out[key] = day;
    }
    return out;
  };
  const origin = s.origin === 'new' || s.origin === 'kept' ? s.origin : null;
  return {
    all: bool(s.all, false),
    origin,
    unlocked: days(s.unlocked, false),
    introduced: days(s.introduced, true),
    moved: s.moved === null || s.moved === undefined ? null : oneOf(s.moved, ['due', 'seen'] as const, 'seen'),
  };
}

export const DISCLOSURE_PERSIST = simpleSpec(DISCLOSURE_STORE_KEY, 1, normalizeDisclosure);
