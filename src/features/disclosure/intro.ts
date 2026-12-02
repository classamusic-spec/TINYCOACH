/**
 * The introductions' queue (flavor pass, shell): which parts wait for their quiet note, one note at a time, and the QA
 * records. Loaded with the notes (IntroNotes.tsx, in Home's moments chunk) and by the QA hook, never with the app.
 */
import type { DateKey } from '@/utils/time';
import { emptyDisclosure, keptRecord, QUIET, UNLOCK_DAY, UNLOCK_KEYS, type DisclosureData } from './rules';
import type { UnlockKey } from './unlocks';

/**
 * Parts shown but not yet introduced, grouped by the day they appeared (oldest first): one quiet note per group,
 * one note at a time.
 */
export function pendingGroups(d: DisclosureData): UnlockKey[][] {
  if (d.all) return [];
  const byDay = new Map<string, UnlockKey[]>();
  for (const key of UNLOCK_KEYS) {
    const day = d.unlocked[key];
    if (!day || d.introduced[key]) continue;
    byDay.set(day, [...(byDay.get(day) ?? []), key]);
  }
  return [...byDay.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, keys]) => keys);
}

/** The note that is due now: the "what moved" note first, then the oldest group of new parts, or nothing. */
export function dueNote(d: DisclosureData): { kind: 'moved' } | { kind: 'new'; keys: UnlockKey[] } | null {
  if (d.all) return null;
  if (d.moved === 'due') return { kind: 'moved' };
  const first = pendingGroups(d)[0];
  return first ? { kind: 'new', keys: first } : null;
}

/** These parts' introduction was answered today. */
export function introduce(d: DisclosureData, keys: readonly UnlockKey[], today: DateKey): DisclosureData {
  const introduced = { ...d.introduced };
  for (const key of keys) if (d.unlocked[key] && !introduced[key]) introduced[key] = today;
  return { ...d, introduced };
}

/**
 * QA (`window.__TC_DISCLOSURE__.set(…)`): `all` (everything, no notes), `none` (a brand-new garden's day one),
 * `day:<n>` (as if today were the n-th day showed up: earlier days' parts already introduced, today's waiting for
 * their note), `kept` (a garden from before this version, with its "what moved" note). Null for anything else.
 */
export function qaRecord(spec: string, today: DateKey): DisclosureData | null {
  const v = spec.trim().replace(/^unlock\s*=\s*/, '');
  if (v === 'all') return { ...emptyDisclosure(), all: true, origin: 'new' };
  if (v === 'none') return { ...emptyDisclosure(), origin: 'new' };
  if (v === 'kept') return keptRecord({ ...emptyDisclosure(), moved: 'due' }, today);
  const m = /^day:(\d+)$/.exec(v);
  if (!m) return null;
  const n = Number(m[1]);
  const unlocked: DisclosureData['unlocked'] = {};
  const introduced: DisclosureData['introduced'] = {};
  for (const key of UNLOCK_KEYS) {
    if (n < UNLOCK_DAY[key]) continue;
    unlocked[key] = today;
    if (UNLOCK_DAY[key] < n) introduced[key] = QUIET;
  }
  return { ...emptyDisclosure(), origin: 'new', unlocked, introduced };
}
