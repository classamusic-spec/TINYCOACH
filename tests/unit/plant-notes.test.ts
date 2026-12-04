/**
 * b8 stories: the notes for a plant (`tc.plantNotes.v1`) — the saved shape and its migration, one note per plant per
 * day (a second one replaces the first), removing one; a plant keeps its notes when its habit is archived or deleted,
 * and a never-done plant that went with its habit leaves none stranded; nothing goes on the event bus or the console;
 * backups trial-load it, tabs share it, and Settings → Your data exports, restores and erases it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  emptyPlantNotes,
  normalizePlantNotes,
  notesFor,
  PLANT_NOTES_PERSIST,
  PLANT_NOTES_STORE_KEY,
  releaseStrandedNotes,
  strandedPlants,
  usePlantNotes,
} from '@/stores/plantNotesStore';
import { NOTE_MAX } from '@/stores/memoryStore';
import { useHabits, type Habit, type HabitInput } from '@/stores/habitStore';
import { useIslands } from '@/stores/islandStore';
import { knownStoreKeys, persistSpecFor, trialLoad, TrialLoadError } from '@/stores/persistRegistry';
import { syncedStoreKeys } from '@/stores/crossTab';
import { buildExportPayload, deleteAllLocalData } from '@/features/settings/dataTools';
import { trialLoadBackup, validateBackupPayload } from '@/features/safety/backup';
import { gameEvents } from '@/game/core/events';

const DAY = '2026-12-03';
const input = (title: string, over: Partial<HabitInput> = {}): HabitInput => ({ title, emoji: '🚶', category: 'movement', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' }, ...over });
const done = (h: Habit, day: string) => useHabits.getState().setCompletion(`habit:${h.id}:${day}`, { key: `habit:${h.id}:${day}`, habitId: h.id, dateKey: day, at: '', xp: 5, lowEnergy: false });

beforeEach(() => {
  localStorage.clear();
  useHabits.setState({ habits: [], completions: {}, stepChecks: {}, restDays: [] });
  useIslands.setState({ islets: [], plants: [], young: [] });
  usePlantNotes.getState().reset();
});
afterEach(() => vi.restoreAllMocks());

describe('the notes for a plant (tc.plantNotes.v1)', () => {
  it('keeps one note per plant per day: a second note that day replaces the first; other plants and days are kept', () => {
    const s = () => usePlantNotes.getState();
    const a = s().addNote('h-walk', DAY, '  It was hard,\n and I did it.  ', new Date('2026-12-03T09:00:00Z'))!;
    expect(a).toMatchObject({ habitId: 'h-walk', day: DAY, text: 'It was hard, and I did it.', at: '2026-12-03T09:00:00.000Z' });
    s().addNote('h-water', DAY, 'A glass by the window.');
    s().addNote('h-walk', '2026-12-01', 'It felt good.');
    const b = s().addNote('h-walk', DAY, 'Walked to the bakery and back')!;
    expect(notesFor(s().notes, 'h-walk').map((n) => [n.day, n.text])).toEqual([
      ['2026-12-01', 'It felt good.'],
      [DAY, 'Walked to the bakery and back'],
    ]);
    expect(notesFor(s().notes, 'h-water')).toHaveLength(1);
    // oldest day first, across plants
    expect(s().notes.map((n) => n.day)).toEqual(['2026-12-01', DAY, DAY]);
    s().removeNote(b.id);
    expect(notesFor(s().notes, 'h-walk').map((n) => n.text)).toEqual(['It felt good.']);
    // nothing to keep: empty words, or no plant or day
    expect(s().addNote('h-walk', DAY, '   \n ')).toBeNull();
    expect(s().addNote('', DAY, 'Hello')).toBeNull();
    expect(s().addNote('h-walk', 'yesterday', 'Hello')).toBeNull();
    // one line, as long as the Memory Jar's
    expect(s().addNote('h-walk', DAY, 'x'.repeat(400))!.text).toHaveLength(NOTE_MAX);
    s().forget(['h-walk']);
    expect(s().notes.map((n) => n.habitId)).toEqual(['h-water']);
  });

  it('turns any saved shape into well-formed notes (real days, words, unique ids, one per plant per day), and is stable', () => {
    expect(normalizePlantNotes(null)).toEqual(emptyPlantNotes());
    expect(normalizePlantNotes('x')).toEqual(emptyPlantNotes());
    expect(normalizePlantNotes({ notes: 'oops' })).toEqual(emptyPlantNotes());
    const raw = {
      notes: [
        { id: 'n1', habitId: 'h-walk', day: '2026-12-02', text: 'First', at: '2026-12-02T08:00:00.000Z' },
        { id: 'n2', habitId: 'h-walk', day: '2026-12-02', text: 'Second, the same day', at: '2026-12-02T09:00:00.000Z' },
        { id: 'n1', habitId: 'h-water', day: '2026-12-01', text: '  spaced\tout  ', at: 'not a time' },
        { habitId: 'h-water', day: '2026-02-30', text: 'No such day' },
        { habitId: 'h-water', day: '2026-12-01T10:00', text: 'Not a day key' },
        { habitId: '', day: '2026-12-01', text: 'No plant' },
        { habitId: 'h-read', day: '2026-11-30', text: '   ' },
        { habitId: 'h-read', day: '2026-11-30', text: 7 },
        null,
        'note',
      ],
      extra: true,
    };
    const once = normalizePlantNotes(raw);
    expect(once.notes).toEqual([
      { id: 'pnote_saved_2', habitId: 'h-water', day: '2026-12-01', text: 'spaced out', at: '' },
      { id: 'n2', habitId: 'h-walk', day: '2026-12-02', text: 'Second, the same day', at: '2026-12-02T09:00:00.000Z' },
    ]);
    expect(Object.keys(once)).toEqual(['notes']);
    expect(normalizePlantNotes(JSON.parse(JSON.stringify(once)))).toEqual(once);
    // the saved shape never changed: migrating is normalizing
    expect(PLANT_NOTES_PERSIST.migrate(raw, 0)).toEqual(once);
  });

  it('a plant keeps its notes when its habit is archived or deleted after it was done; a never-done one leaves none behind', () => {
    const notes = usePlantNotes.getState();
    const walk = useHabits.getState().addHabit(input('Morning walk'));
    const read = useHabits.getState().addHabit(input('Read', { emoji: '📖', category: 'learning' }));
    const nap = useHabits.getState().addHabit(input('Nap', { emoji: '😴', category: 'rest' }));
    done(walk, '2026-12-02');
    for (const h of [walk, read, nap]) notes.addNote(h.id, DAY, `A note for ${h.title}`);
    // archived: its plant rests, with its notes
    useHabits.getState().archiveHabit(nap.id);
    // deleted after it was done: its plant rests under its last name, with its notes
    useHabits.getState().deleteHabit(walk.id);
    expect(usePlantNotes.getState().notes.map((n) => n.habitId).sort()).toEqual([nap.id, read.id, walk.id].sort());
    // deleted before it was ever done: its plant goes with it, and so do its notes
    useHabits.getState().deleteHabit(read.id);
    expect(usePlantNotes.getState().notes.map((n) => n.habitId).sort()).toEqual([nap.id, walk.id].sort());
    // (the rule on its own)
    expect(strandedPlants([{ habitId: 'a' }, { habitId: 'b' }, { habitId: 'c' }, { habitId: 'd' }], [{ id: 'a' }], [{ habitId: 'b' }], [{ habitId: 'c' }])).toEqual(['d']);
    expect(strandedPlants([], [], [], [])).toEqual([]);
  });

  it('on load, notes whose plant is gone are let go; a rooted plant whose habit was deleted keeps them', () => {
    useIslands.setState({ plants: [{ habitId: 'h-old', name: 'Old walk', species: 'birch', spot: 0, rootedOn: '2026-11-01', bloomedOn: null }], young: [] });
    usePlantNotes.setState({
      notes: [
        { id: 'a', habitId: 'h-old', day: '2026-11-02', text: 'Kept', at: '' },
        { id: 'b', habitId: 'h-gone', day: '2026-11-02', text: 'Its plant went with its habit', at: '' },
      ],
    });
    releaseStrandedNotes();
    expect(usePlantNotes.getState().notes.map((n) => n.id)).toEqual(['a']);
  });

  it('stays private: keeping a note says nothing on the event bus or the console', () => {
    const emit = vi.spyOn(gameEvents, 'emit');
    const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((k) => vi.spyOn(console, k).mockImplementation(() => {}));
    usePlantNotes.getState().addNote('h-walk', DAY, 'Something only I should read');
    usePlantNotes.getState().removeNote(usePlantNotes.getState().notes[0]!.id);
    expect(emit).not.toHaveBeenCalled();
    for (const l of logs) expect(l).not.toHaveBeenCalled();
  });

  it('is registered: backups trial-load it, a newer one is refused, a damaged one is reported, and tabs share it', () => {
    expect(knownStoreKeys()).toContain(PLANT_NOTES_STORE_KEY);
    expect(persistSpecFor(PLANT_NOTES_STORE_KEY)).toBe(PLANT_NOTES_PERSIST);
    expect(syncedStoreKeys()).toContain(PLANT_NOTES_STORE_KEY);
    const state = { notes: [{ id: 'n1', habitId: 'h-walk', day: DAY, text: 'It felt good.', at: '2026-12-03T09:00:00.000Z' }] };
    expect(trialLoad(PLANT_NOTES_STORE_KEY, JSON.stringify({ state, version: 1 }))).toEqual(state);
    expect(trialLoad(PLANT_NOTES_STORE_KEY, JSON.stringify({ state: { notes: 'nope' }, version: 1 }))).toEqual(emptyPlantNotes());
    const problem = (raw: string) => {
      try {
        trialLoad(PLANT_NOTES_STORE_KEY, raw);
        return null;
      } catch (e) {
        return e instanceof TrialLoadError ? e.problem : 'other';
      }
    };
    expect(problem(JSON.stringify({ state, version: 2 }))).toBe('too-new');
    expect(problem('{"state":')).toBe('damaged');
    expect(problem(JSON.stringify({ state: 'x', version: 1 }))).toBe('damaged');
  });

  it('goes with every export and backup, restores, and is erased with everything else (Settings → Your data)', async () => {
    usePlantNotes.getState().addNote('h-walk', DAY, 'It felt good.', new Date('2026-12-03T09:00:00Z'));
    localStorage.setItem('tc.profile.v1', JSON.stringify({ state: { onboarded: true, petName: 'Mallow' }, version: 2 }));
    localStorage.setItem('tc.progress.v1', JSON.stringify({ state: { hatched: true, stage: 2 }, version: 3 }));
    const payload = buildExportPayload(localStorage);
    expect(payload.data[PLANT_NOTES_STORE_KEY]).toEqual({ state: { notes: [expect.objectContaining({ habitId: 'h-walk', day: DAY, text: 'It felt good.' })] }, version: 1 });
    const backup = await trialLoadBackup(validateBackupPayload(JSON.parse(JSON.stringify(payload))));
    expect(JSON.parse(backup.entries[PLANT_NOTES_STORE_KEY]!).state.notes[0].text).toBe('It felt good.');
    // a backup holding notes from a newer app is refused before anything is replaced
    const bad = JSON.parse(JSON.stringify(payload));
    bad.data[PLANT_NOTES_STORE_KEY] = { state: { notes: [] }, version: 9 };
    await expect(trialLoadBackup(validateBackupPayload(bad))).rejects.toMatchObject({ problem: 'too-new' });
    deleteAllLocalData(localStorage, null);
    expect(localStorage.getItem(PLANT_NOTES_STORE_KEY)).toBeNull();
  });
});
