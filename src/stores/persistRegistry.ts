/**
 * Every saved store's description (key, version, migration, shape check), for code that handles saved data without
 * going through the live stores: a backup is trial-loaded key by key before anything on the device is replaced
 * (features/safety/backup.ts `trialLoadBackup`), exactly the way each store would load it. Loaded on demand: it
 * imports stores that lazy screens own (support).
 */
import { BOND_PERSIST } from './bondStore';
import { BRAINDUMP_PERSIST } from './brainDumpStore';
import { EXPEDITIONS_PERSIST } from './expeditionStore';
import { FINDS_PERSIST } from './findsStore';
import { FOCUS_PERSIST } from './focusStore';
import { HABITS_PERSIST } from './habitStore';
import { ISLANDS_PERSIST } from './islandStore';
import { MEMORIES_PERSIST } from './memoryStore';
import { METRICS_PERSIST } from './metricsStore';
import { MOMENTS_PERSIST } from './momentsStore';
import { MOOD_PERSIST } from './moodStore';
import { PET_PERSIST } from './petStore';
import { PREFS_PERSIST } from './prefsStore';
import { PROFILE_PERSIST } from './profileStore';
import { PROGRESS_PERSIST } from './progressStore';
import { QUESTS_PERSIST } from './questStore';
import { SEASONS_PERSIST } from './seasonStore';
import { SETTINGS_PERSIST } from './settingsStore';
// care: the Snack book
import { SNACKS_PERSIST } from './snackStore';
import { SUPPORT_PERSIST } from './supportStore';
// touch: the trick book (ways to play found)
import { TRICKS_PERSIST } from './trickStore';
import { VISITORS_PERSIST } from './visitorStore';
// flavor pass (shell): what's shown yet and what was introduced (features/disclosure)
import { DISCLOSURE_PERSIST } from '@/features/disclosure/record';
// b7 together: the "Do it together" session running now
import { TOGETHER_PERSIST } from './togetherStore';
// b7 energy: the day's energy (low, okay or good)
import { ENERGY_PERSIST } from './energyStore';
// b8 stories: the person's notes for each plant
import { PLANT_NOTES_PERSIST } from './plantNotesStore';
import { SUPPORTER_PERSIST } from './supporterStore';
import { isRecord, type PersistSpec } from './shape';

const SPECS: ReadonlyMap<string, PersistSpec<unknown>> = new Map(
  (
    [
      PROFILE_PERSIST,
      PROGRESS_PERSIST,
      HABITS_PERSIST,
      SETTINGS_PERSIST,
      PET_PERSIST,
      FOCUS_PERSIST,
      MOOD_PERSIST,
      MEMORIES_PERSIST,
      VISITORS_PERSIST,
      SUPPORT_PERSIST,
      BOND_PERSIST,
      EXPEDITIONS_PERSIST,
      ISLANDS_PERSIST,
      FINDS_PERSIST,
      METRICS_PERSIST,
      MOMENTS_PERSIST,
      SEASONS_PERSIST,
      QUESTS_PERSIST,
      PREFS_PERSIST,
      SNACKS_PERSIST,
      TRICKS_PERSIST,
      BRAINDUMP_PERSIST,
      // flavor pass (shell)
      DISCLOSURE_PERSIST,
      // b7 together
      TOGETHER_PERSIST,
      // b7 energy
      ENERGY_PERSIST,
      // b8 stories
      PLANT_NOTES_PERSIST,
      // b11 the Supporter pack
      SUPPORTER_PERSIST,
    ] as PersistSpec<unknown>[]
  ).map((spec) => [spec.name, spec]),
);

export function persistSpecFor(key: string): PersistSpec<unknown> | null {
  return SPECS.get(key) ?? null;
}

export function knownStoreKeys(): string[] {
  return [...SPECS.keys()];
}

export type TrialProblem = 'damaged' | 'too-new';

export class TrialLoadError extends Error {
  readonly problem: TrialProblem;
  readonly key: string;
  constructor(key: string, problem: TrialProblem) {
    super(`${key}: ${problem}`);
    this.name = 'TrialLoadError';
    this.key = key;
    this.problem = problem;
  }
}

/**
 * Load a saved store's text the way the store will after a restore (read, migrate, shape-check), without touching
 * the live stores. Unknown keys pass untouched. Throws `TrialLoadError` when the store couldn't use it: not a saved
 * store, or saved by a newer version. Returns the state the store would start with.
 */
export function trialLoad(key: string, raw: string): unknown {
  const spec = SPECS.get(key);
  if (!spec) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new TrialLoadError(key, 'damaged');
  }
  if (!isRecord(parsed) || !isRecord(parsed.state)) throw new TrialLoadError(key, 'damaged');
  const version = parsed.version === undefined ? spec.version : parsed.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 0) throw new TrialLoadError(key, 'damaged');
  if (version > spec.version) throw new TrialLoadError(key, 'too-new');
  try {
    return version === spec.version ? spec.normalize(parsed.state) : spec.migrate(parsed.state, version);
  } catch {
    throw new TrialLoadError(key, 'damaged');
  }
}
