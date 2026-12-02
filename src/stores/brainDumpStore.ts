/**
 * The brain dump (`tc.braindump.v1`, focus batch): thoughts written down to clear your head, sorted later. Each one
 * can become a task, be kept, or be let go. Private: it stays on this device, is never sent anywhere, never logged
 * and never brings a reminder. Erased with everything else (every `tc.*` key), shared across tabs, backed up and
 * restored like the other stores (stores/persistRegistry.ts).
 *
 * Saves from before the focus batch have no key: they load an empty pad.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { bool, id, isRecord, list, rec, simpleSpec, str, time } from '@/stores/shape';
import { uid } from '@/utils/id';

export const BRAINDUMP_STORE_KEY = 'tc.braindump.v1';

/** The most thoughts kept, and the longest one. */
export const DUMP_MAX_ITEMS = 300;
export const DUMP_MAX_LEN = 280;

export interface DumpItem {
  id: string;
  text: string;
  /** When it was written down. */
  at: string;
  /** "Keep": sorted, and kept as a note. */
  kept: boolean;
  /** "Make it a task" was tapped: once a task with this text exists, the thought has become it and leaves the pad. */
  task: boolean;
}

export interface BrainDumpData {
  items: DumpItem[];
}

export interface BrainDumpState extends BrainDumpData {
  /** Write thoughts down (one per line). Returns the new items. */
  add: (text: string, now?: Date) => DumpItem[];
  keep: (id: string) => void;
  markTask: (id: string) => void;
  /** Let a thought go; returns it with its place, for Undo. */
  remove: (id: string) => { item: DumpItem; index: number } | null;
  restore: (item: DumpItem, index: number) => void;
  /** Thoughts that became tasks (a habit with the same name now exists) leave the pad. */
  settle: (taskTitles: readonly string[]) => void;
  reset: () => void;
}

/** One thought per line: trimmed, empty lines dropped, each cut to the longest kept. */
export function splitThoughts(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim().slice(0, DUMP_MAX_LEN))
    .filter(Boolean);
}

/** A task's name matches a thought (habit names are saved up to 80 characters). */
const sameText = (title: string, thought: string) => title.trim().toLowerCase() === thought.trim().slice(0, 80).trim().toLowerCase();

function toItem(v: unknown, i: number): DumpItem | null {
  if (!isRecord(v)) return null;
  const text = str(v.text, '', DUMP_MAX_LEN).trim();
  if (!text) return null;
  return { id: id(v.id) ?? `dump_saved_${i}`, text, at: time(v.at, ''), kept: bool(v.kept, false), task: bool(v.task, false) };
}

/** Any saved pad → a well-formed one (damaged entries dropped, one id each, at most DUMP_MAX_ITEMS). */
export function normalizeBrainDump(raw: unknown): BrainDumpData {
  const seen = new Set<string>();
  const items = list(rec(raw).items, toItem).filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true)));
  return { items: items.slice(-DUMP_MAX_ITEMS) };
}

export const BRAINDUMP_PERSIST = simpleSpec(BRAINDUMP_STORE_KEY, 1, normalizeBrainDump);

export const useBrainDump = create<BrainDumpState>()(
  persist(
    (set, get) => ({
      items: [],
      add: (text, now = new Date()) => {
        const added = splitThoughts(text).map((t) => ({ id: uid('dump'), text: t, at: now.toISOString(), kept: false, task: false }));
        if (added.length) set({ items: [...get().items, ...added].slice(-DUMP_MAX_ITEMS) });
        return added;
      },
      keep: (itemId) => set({ items: get().items.map((x) => (x.id === itemId ? { ...x, kept: true } : x)) }),
      markTask: (itemId) => set({ items: get().items.map((x) => (x.id === itemId ? { ...x, task: true } : x)) }),
      remove: (itemId) => {
        const index = get().items.findIndex((x) => x.id === itemId);
        if (index < 0) return null;
        const item = get().items[index]!;
        set({ items: get().items.filter((x) => x.id !== itemId) });
        return { item, index };
      },
      restore: (item, index) => {
        if (get().items.some((x) => x.id === item.id)) return;
        const items = [...get().items];
        items.splice(Math.min(index, items.length), 0, item);
        set({ items: items.slice(-DUMP_MAX_ITEMS) });
      },
      settle: (taskTitles) => {
        const left = get().items.filter((x) => !(x.task && taskTitles.some((t) => sameText(t, x.text))));
        if (left.length !== get().items.length) set({ items: left });
      },
      reset: () => set({ items: [] }),
    }),
    {
      name: BRAINDUMP_STORE_KEY,
      version: 1,
      storage: safeJSONStorage(),
      partialize: (s) => ({ items: s.items }),
      migrate: (persisted, version) => BRAINDUMP_PERSIST.migrate(persisted, version),
      merge: (persisted, current) => ({ ...current, ...normalizeBrainDump(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useBrainDump);
