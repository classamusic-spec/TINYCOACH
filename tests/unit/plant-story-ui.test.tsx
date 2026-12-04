/**
 * b8 stories on screen: the story sheet (the same sections in the same order, the current stage marked, no text field
 * taking focus by itself, one-tap notes and a line in your own words, removing a note asks first, Show me and Open its
 * habit, a resting or deleted habit's plant says plainly where it is) and its ways in (each row of the journal's
 * Plants page, the habit page's "Its story").
 */
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { __resetLayers } from '@/design-system';
import { PlantStorySheet, NOTE_CHOICES_ANY, NOTE_CHOICES_DONE } from '@/features/plants/story/PlantStorySheet';
import { usePlantStory } from '@/features/plants/story/storyStore';
import { RootedHabits } from '@/features/garden/RootedHabits';
import { PlantHeader } from '@/features/plants/PlantHeader';
import { useIslandFocus } from '@/game/scene/islandFocus';
import { useStage } from '@/game/scene/stageStore';
import { useHabits, type Habit, type HabitInput } from '@/stores/habitStore';
import { useIslands } from '@/stores/islandStore';
import { usePlantNotes } from '@/stores/plantNotesStore';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { addDays } from '@/utils/time';

// motion runs exit animations on jsdom's own frames; a closed sheet simply leaves the DOM here.
vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return { ...actual, AnimatePresence: ({ children }: { children?: ReactNode }) => children };
});

const TODAY = '2026-12-03';
const input = (title: string, over: Partial<HabitInput> = {}): HabitInput => ({ title, emoji: '🚶', category: 'movement', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' }, ...over });
function doneDays(h: Habit, n: number, last = TODAY) {
  for (let i = 0; i < n; i += 1) {
    const d = addDays(last, -i);
    useHabits.getState().setCompletion(`habit:${h.id}:${d}`, { key: `habit:${h.id}:${d}`, habitId: h.id, dateKey: d, at: '', xp: 5, lowEnergy: false });
  }
}

function app(path: string, page: ReactNode = <p>Page</p>) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<p>Home</p>} />
        <Route path="/habits/:id" element={<p>Habit page</p>} />
        <Route path="*" element={page} />
      </Routes>
      <PlantStorySheet />
    </MemoryRouter>,
  );
}
const openStory = async (id: string, name: string) => {
  act(() => usePlantStory.getState().open(id));
  return screen.findByRole('dialog', { name });
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${TODAY}T10:00:00Z`));
  __resetLayers();
  localStorage.clear();
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Pip' });
  useStage.setState({ view: 'garden', cinematic: null });
  useHabits.setState({ habits: [], completions: {}, stepChecks: {}, restDays: [] });
  useIslands.setState({ islets: [], plants: [], young: [] });
  usePlantNotes.getState().reset();
  usePlantStory.setState({ habitId: null, n: 0 });
  useIslandFocus.setState({ focus: null, n: 0, at: 0 });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the story sheet', () => {
  it('shows the same sections in the same order, marks the current stage, and starts on Close (no keyboard pops up)', async () => {
    const walk = useHabits.getState().addHabit(input('Morning walk'));
    doneDays(walk, 10);
    app('/island/journal/plants');
    const sheet = await openStory(walk.id, 'Morning walk');
    expect(within(sheet).getAllByRole('heading', { level: 3 }).map((h) => h.textContent?.trim())).toEqual(['Today and next', 'Stages', 'What it has now', 'Its story', 'A note for this plant']);
    expect(sheet).toHaveTextContent('young birch · leafy');
    expect(sheet).toHaveTextContent('10 days done');
    expect(sheet).toHaveTextContent('Today it grew a new leaf.');
    expect(sheet).toHaveTextContent('Next time you do it: a new leaf.');
    expect(sheet).toHaveTextContent('In bud at 14 days: 4 more.');
    expect(sheet.querySelector('[aria-current="step"]')).toHaveTextContent('Leafy');
    // the companion's line, said with its name for screen readers (the line itself never says it)
    expect(within(sheet).getByTestId('plant-story-line')).toHaveTextContent('Pip says: “Morning walk” has a new leaf today. I counted it.');
    // what it has, counted as the island draws it
    expect(within(sheet).getByRole('heading', { name: 'What it has now' }).nextElementSibling).toHaveTextContent('8 leaves');
    await waitFor(() => expect(within(sheet).getByRole('button', { name: 'Close' })).toHaveFocus());
    expect(within(sheet).getByRole('textbox', { name: 'In your own words' })).not.toHaveFocus();
    expect(sheet).not.toHaveTextContent(/missed|streak|haven’t/i);
  });

  it('a note: one tap keeps it for today, a line in your own words replaces it, removing asks first; it says notes stay here', async () => {
    const walk = useHabits.getState().addHabit(input('Morning walk'));
    doneDays(walk, 3);
    app('/island/journal/plants');
    const sheet = await openStory(walk.id, 'Morning walk');
    expect(sheet).toHaveTextContent('Optional. Notes stay on this device.');
    // done today: the one-tap notes are about today
    for (const c of NOTE_CHOICES_DONE) expect(within(sheet).getByRole('button', { name: c })).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: 'It was easy today' }));
    expect(usePlantNotes.getState().notes).toEqual([expect.objectContaining({ habitId: walk.id, day: TODAY, text: 'It was easy today.' })]);
    expect(within(sheet).getByTestId('plant-story-today-note')).toHaveTextContent('Today’s note: “It was easy today.” A new note today takes its place.');
    expect(within(sheet).getByRole('status')).toHaveTextContent('Kept for today: “It was easy today.”');
    // in its story, on its day
    const notes = () => sheet.querySelectorAll('[data-event="note"]');
    expect(notes()).toHaveLength(1);
    // a line in your own words: the same day, so it takes the first one's place
    const field = within(sheet).getByRole('textbox', { name: 'In your own words' });
    expect(within(sheet).getByRole('button', { name: 'Keep it' })).toBeDisabled();
    fireEvent.change(field, { target: { value: '  Walked to the   bakery  ' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Keep it' }));
    expect(usePlantNotes.getState().notes.map((n) => n.text)).toEqual(['Walked to the bakery']);
    expect(field).toHaveValue('');
    expect(notes()).toHaveLength(1);
    expect(notes()[0]).toHaveTextContent('“Walked to the bakery”');
    // removing asks first, in place; "Keep it" keeps it
    const note = notes()[0] as HTMLElement;
    fireEvent.click(within(note).getByRole('button', { name: /^Remove your note from / }));
    expect(note).toHaveTextContent('Remove this note?');
    await waitFor(() => expect(within(note).getByRole('button', { name: 'Keep it' })).toHaveFocus());
    fireEvent.click(within(note).getByRole('button', { name: 'Keep it' }));
    expect(usePlantNotes.getState().notes).toHaveLength(1);
    fireEvent.click(within(note).getByRole('button', { name: /^Remove your note from / }));
    fireEvent.click(within(note).getByRole('button', { name: 'Remove' }));
    expect(usePlantNotes.getState().notes).toHaveLength(0);
    expect(notes()).toHaveLength(0);
    expect(within(sheet).queryByTestId('plant-story-today-note')).toBeNull();
    expect(within(sheet).getByRole('status')).toHaveTextContent(/^Your note from .+ is removed\.$/);
  });

  it('not done today: the one-tap notes are about the plant; Show me frames it and closes the story; Open its habit opens it', async () => {
    const water = useHabits.getState().addHabit(input('Drink water', { emoji: '💧', category: 'hydration' }));
    doneDays(water, 4, addDays(TODAY, -1));
    app('/island/journal/plants');
    let sheet = await openStory(water.id, 'Drink water');
    for (const c of NOTE_CHOICES_ANY) expect(within(sheet).getByRole('button', { name: c })).toBeInTheDocument();
    expect(within(sheet).queryByRole('button', { name: NOTE_CHOICES_DONE[0]! })).toBeNull();
    expect(sheet).not.toHaveTextContent('Today it');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Show me on the island' }));
    expect(useIslandFocus.getState().focus).toEqual({ kind: 'plant', id: water.id });
    expect(usePlantStory.getState().habitId).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    sheet = await openStory(water.id, 'Drink water');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Open its habit' }));
    expect(await screen.findByText('Habit page')).toBeInTheDocument();
    expect(usePlantStory.getState().habitId).toBeNull();
  });

  it('a resting plant (its habit archived) and a deleted habit’s plant still have a story, with one plain line about where they are', async () => {
    const nap = useHabits.getState().addHabit(input('Nap', { emoji: '😴', category: 'rest' }));
    const old = useHabits.getState().addHabit(input('Old walk'));
    doneDays(nap, 2, addDays(TODAY, -3));
    doneDays(old, 5, addDays(TODAY, -3));
    useHabits.getState().archiveHabit(nap.id);
    useHabits.getState().deleteHabit(old.id);
    app('/island/journal/plants');
    let sheet = await openStory(nap.id, 'Nap');
    expect(within(sheet).getByTestId('plant-story-where')).toHaveTextContent('It rests off the island while its habit is archived. Restoring the habit plants it again.');
    expect(within(sheet).queryByRole('button', { name: 'Show me on the island' })).toBeNull();
    expect(within(sheet).getByRole('button', { name: 'Open its habit' })).toBeInTheDocument();
    expect(within(sheet).getByTestId('plant-story-line')).toHaveTextContent('“Nap” is resting. I said hello to it.');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    sheet = await openStory(old.id, 'Old walk');
    expect(within(sheet).getByTestId('plant-story-where')).toHaveTextContent('Its habit was deleted. The plant rests off the island, with its story.');
    expect(within(sheet).queryByRole('button', { name: 'Open its habit' })).toBeNull();
    expect(sheet).toHaveTextContent('Its habit was deleted, so it keeps the look it has now.');
  });

  it('a plant that is gone has no story: the request is let go', async () => {
    app('/island/journal/plants');
    act(() => usePlantStory.getState().open('no-such-habit'));
    await waitFor(() => expect(usePlantStory.getState().habitId).toBeNull());
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('the ways in', () => {
  it('each row of the journal’s Plants page opens its plant’s story; Show me stays beside it', async () => {
    const walk = useHabits.getState().addHabit(input('Morning walk'));
    useHabits.getState().addHabit(input('Drink water', { emoji: '💧', category: 'hydration' }));
    doneDays(walk, 9, addDays(TODAY, -1));
    app('/island/journal/plants', <RootedHabits heading={false} />);
    expect(screen.getByText(/Every day you do it, its plant grows one new thing\./)).toBeInTheDocument();
    const row = screen.getByRole('button', { name: 'The story of “Morning walk”' });
    // (each part keeps its words together with no-break spaces: \s matches them)
    expect(row).toHaveAccessibleDescription(/^young\sbirch\s·\sleafy\s·\s9\sdays\sdone$/);
    expect(screen.getByRole('button', { name: 'Show me “Morning walk” on the island' })).toBeInTheDocument();
    fireEvent.click(row);
    expect(await screen.findByRole('dialog', { name: 'Morning walk' })).toBeInTheDocument();
    expect(usePlantStory.getState().habitId).toBe(walk.id);
  });

  it('the habit page’s plant header has “Its story”', async () => {
    const walk = useHabits.getState().addHabit(input('Morning walk'));
    app(`/habits/${walk.id}/edit`, <PlantHeader habit={useHabits.getState().habits[0]!} />);
    fireEvent.click(screen.getByRole('button', { name: 'Its story' }));
    const sheet = await screen.findByRole('dialog', { name: 'Morning walk' });
    expect(sheet).toHaveTextContent(/Planted /);
  });
});
