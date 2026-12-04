/**
 * Notes for a plant (`tc.plantNotes.v1`, batch b8, stories track): the person's own short lines about one habit's plant,
 * kept on its days and shown in the plant's story (features/plants/story). One note per plant per day: a second note on
 * the same day replaces the first. Notes can be removed. Every note is optional.
 *
 * A plant keeps its notes when its habit is archived or deleted (its plant rests, or stays on the island under the
 * habit's last name: rules/rooted.ts). A plant that was never done goes with its habit when the habit is deleted, so
 * its notes go too: they are let go once the habit and both of its plant records are gone (on load, and whenever the
 * plants are placed again), never stranded.
 *
 * Private: notes stay on this device. They are never emitted on the event bus, logged or sent anywhere; they leave the
 * device only inside the full local export (Settings → Your data), like every `tc.*` key. Erased with everything else,
 * shared across tabs, backed up, trial-loaded and restored like the other stores (stores/persistRegistry.ts).
 *
 * Loaded lazily, with the story sheet (and the backup's store list), never with the first screen.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { uid } from '@/utils/id';
import type { DateKey } from '@/utils/time';
import { syncAcrossTabs } from '@/stores/crossTab';
import { useHabits } from '@/stores/habitStore';
import { useIslands } from '@/stores/islandStore';
import { cleanNote } from '@/stores/memoryStore';
import { safeJSONStorage } from '@/stores/safeStorage';
import { dayKey, id, isRecord, list, rec, simpleSpec, time } from '@/stores/shape';

export const PLANT_NOTES_STORE_KEY = 'tc.plantNotes.v1';

/** One note: the plant's habit, the (logical) day it's about, the person's words, and when it was written. */
export interface PlantNote {
  id: string;
  habitId: string;
  day: DateKey;
  text: string;
  at: string;
}

export interface PlantNotesData {
  /** Oldest day first; at most one per plant per day. */
  notes: PlantNote[];
}

export interface PlantNotesState extends PlantNotesData {
  /** Keep a note for a plant on `day` (a second one that day replaces the first). Empty text keeps nothing. */
  addNote: (habitId: string, day: DateKey, text: string, now?: Date) => PlantNote | null;
  removeNote: (id: string) => void;
  /** Let these plants' notes go (their plants are gone: `strandedPlants`). */
  forget: (habitIds: readonly string[]) => void;
  reset: () => void;
}

const byDay = (a: PlantNote, b: PlantNote) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.at < b.at ? -1 : a.at > b.at ? 1 : 0);

export const emptyPlantNotes = (): PlantNotesData => ({ notes: [] });

/**
 * Whatever is in storage (or a restored backup) → well-formed notes: a plant, a real day and words (cleaned like the
 * Memory Jar's lines, `cleanNote`), ids unique, one per plant per day (the later one in the list wins, as a second
 * note replaces the first), oldest day first.
 */
export function normalizePlantNotes(raw: unknown): PlantNotesData {
  const seenIds = new Set<string>();
  const byPlantDay = new Map<string, PlantNote>();
  const saved = list(rec(raw).notes, (n, i) => {
    if (!isRecord(n)) return null;
    const habitId = id(n.habitId);
    const day = dayKey(n.day);
    const text = typeof n.text === 'string' ? cleanNote(n.text) : '';
    if (!habitId || !day || !text) return null;
    let noteId = id(n.id) ?? `pnote_saved_${i}`;
    if (seenIds.has(noteId)) noteId = `pnote_saved_${i}`;
    seenIds.add(noteId);
    return { id: noteId, habitId, day, text, at: time(n.at, '') };
  });
  for (const n of saved) byPlantDay.set(`${n.habitId}|${n.day}`, n);
  return { notes: [...byPlantDay.values()].sort(byDay) };
}

export const PLANT_NOTES_PERSIST = simpleSpec(PLANT_NOTES_STORE_KEY, 1, normalizePlantNotes);

/** A plant's notes, oldest day first. */
export function notesFor(notes: readonly PlantNote[], habitId: string): PlantNote[] {
  return notes.filter((n) => n.habitId === habitId);
}

/**
 * The plants whose notes are stranded: their habit is gone and so are both of its plant records (a habit deleted before
 * it was ever done: its young plant went with it). Archived and deleted-after-done habits keep a plant, so they keep
 * their notes.
 */
export function strandedPlants(
  notes: readonly Pick<PlantNote, 'habitId'>[],
  habits: readonly { id: string }[],
  rooted: readonly { habitId: string }[],
  young: readonly { habitId: string }[],
): string[] {
  if (!notes.length) return [];
  const alive = new Set<string>([...habits.map((h) => h.id), ...rooted.map((p) => p.habitId), ...young.map((y) => y.habitId)]);
  return [...new Set(notes.map((n) => n.habitId))].filter((h) => !alive.has(h));
}

export const usePlantNotes = create<PlantNotesState>()(
  persist(
    (set, get) => ({
      ...emptyPlantNotes(),
      addNote: (habitId, day, text, now = new Date()) => {
        const clean = cleanNote(text);
        if (!clean || !id(habitId) || !dayKey(day)) return null;
        const note: PlantNote = { id: uid('pnote'), habitId, day, text: clean, at: now.toISOString() };
        set({ notes: [...get().notes.filter((n) => !(n.habitId === habitId && n.day === day)), note].sort(byDay) });
        return note;
      },
      removeNote: (noteId) => {
        const notes = get().notes.filter((n) => n.id !== noteId);
        if (notes.length !== get().notes.length) set({ notes });
      },
      forget: (habitIds) => {
        const gone = new Set(habitIds);
        const notes = get().notes.filter((n) => !gone.has(n.habitId));
        if (notes.length !== get().notes.length) set({ notes });
      },
      reset: () => set(emptyPlantNotes()),
    }),
    {
      name: PLANT_NOTES_PERSIST.name,
      version: PLANT_NOTES_PERSIST.version,
      storage: safeJSONStorage(),
      partialize: (s): PlantNotesData => ({ notes: s.notes }),
      migrate: (persisted, version) => PLANT_NOTES_PERSIST.migrate(persisted, version) as PlantNotesState,
      merge: (persisted, current) => ({ ...current, ...normalizePlantNotes(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(usePlantNotes);

/** Let stranded notes go (see `strandedPlants`): the plants are placed again whenever the habit list changes. */
export function releaseStrandedNotes(): void {
  const s = usePlantNotes.getState();
  if (!s.notes.length) return;
  const islands = useIslands.getState();
  const gone = strandedPlants(s.notes, useHabits.getState().habits, islands.plants, islands.young);
  if (gone.length) s.forget(gone);
}
useIslands.subscribe((s, prev) => {
  if (s.plants !== prev.plants || s.young !== prev.young) releaseStrandedNotes();
});
releaseStrandedNotes();
