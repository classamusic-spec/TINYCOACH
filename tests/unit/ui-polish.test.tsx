/**
 * UI polish + bug audit (2026-11-30, D-067): the Today sheet, toasts that keep out of the way, quiet focus for cards
 * that open by themselves, one name for the tiny version, the coach's ideas, keyboard radio groups.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { TodayPanel } from '@/features/home/TodayPanel';
import { HabitRow } from '@/features/home/HabitRow';
import { completionKey, useHabits } from '@/stores/habitStore';
import { useProgress } from '@/stores/progressStore';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { useCoach } from '@/stores/coachStore';
import { useFocus } from '@/stores/focusStore';
import { gameEvents } from '@/game/core/events';
import { todayKey } from '@/game/services/progression';
import { COACH_SUGGESTIONS } from '@/game/services/coachService';
import { weekdayOfKey } from '@/utils/time';
import { Dialog, Segmented, ToastViewport, focusQuietly, toast, useToastSlot, useToasts } from '@/design-system';
import { addSuggestedHabit, existingHabit, freshSuggestion } from '@/features/coach/coachActions';
import CoachScreen from '@/features/coach/CoachScreen';

beforeAll(() => {
  (Element.prototype as unknown as { scrollTo: () => void }).scrollTo = () => {};
  (Element.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {};
});
beforeEach(() => {
  localStorage.clear();
  gameEvents.clear();
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
  useProgress.getState().reset();
  useProgress.getState().hatch();
  useHabits.getState().reset();
  useProfile.getState().reset();
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
  useToasts.getState().clear();
  useToastSlot.getState().setSlot(null);
  document.documentElement.dataset.motion = 'reduced';
});
afterEach(cleanup);

const panel = () =>
  render(
    <MemoryRouter>
      <TodayPanel />
    </MemoryRouter>,
  );
const addHabit = (title: string, extra: Partial<Parameters<ReturnType<typeof useHabits.getState>['addHabit']>[0]> = {}) =>
  useHabits.getState().addHabit({ title, emoji: '🌱', category: 'other', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' }, ...extra });

describe('Today sheet', () => {
  it('a day with nothing due says so, instead of asking for a first habit', () => {
    const other = (weekdayOfKey(todayKey()) + 3) % 7;
    addHabit('Stretch', { schedule: { kind: 'days', days: [other] } });
    panel();
    expect(screen.getByText('Nothing due today')).toBeInTheDocument();
    expect(screen.queryByText('Plant your first tiny habit')).toBeNull();
  });

  it('with no habits at all it offers the first one, as one link (no button inside a link)', () => {
    panel();
    expect(screen.getByText('Plant your first tiny habit')).toBeInTheDocument();
    for (const link of screen.getAllByRole('link', { name: /Add a tiny habit/ })) expect(link.querySelector('button')).toBeNull();
  });

  it('a quick second tap on the suggestion never completes the next habit', () => {
    addHabit('Drink water', { lowEnergy: 'Take one sip' });
    addHabit('Make the bed');
    panel();
    const card = screen.getByRole('region', { name: 'Your next tiny step' });
    fireEvent.click(card.querySelector('button[aria-label^="Complete"]')!);
    fireEvent.click(screen.getByRole('region', { name: 'Your next tiny step' }).querySelector('button[aria-label^="Complete"]')!);
    expect(Object.keys(useHabits.getState().completions)).toHaveLength(1);
  });

  it('names the low-energy option "tiny version" everywhere', () => {
    addHabit('Drink water', { lowEnergy: 'Take one sip' });
    panel();
    expect(screen.getByRole('region', { name: 'Your next tiny step' })).toHaveTextContent('Low energy? Tiny version: Take one sip');
  });

  // (b4/home: the row shows ticked steps as dots, the count is for screen readers; it still can't say "3 of 2")
  it('only current steps count: an edit that dropped steps can no longer read "3/2"', () => {
    const h = addHabit('Tidy', { steps: ['Clear the desk', 'Bin the trash'] });
    const day = todayKey();
    const [a, b] = useHabits.getState().habits[0]!.steps;
    useHabits.setState((s) => ({ stepChecks: { ...s.stepChecks, [`${h.id}:${day}`]: ['gone-1', 'gone-2', a!.id] } }));
    render(
      <MemoryRouter>
        <ul>
          <HabitRow habit={useHabits.getState().habits[0]!} done={false} day={day} />
        </ul>
      </MemoryRouter>,
    );
    expect(screen.getByRole('img', { name: '1 of 2 steps done' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Tidy — show options/ }));
    fireEvent.click(screen.getByRole('button', { name: new RegExp(b!.title) }));
    expect(useHabits.getState().completions[completionKey(h.id, day)]).toBeTruthy();
  });
});

describe('toasts', () => {
  it('a published slot places the stack there and shows only the newest when asked', () => {
    render(<ToastViewport />);
    act(() => {
      // a slot as narrow as Home's beside the care dock on a phone (290 px)
      useToastSlot.getState().setSlot({ edge: 'top', offset: 100, left: 16, right: window.innerWidth - 16 - 290, single: true });
      toast({ title: 'First' });
      toast({ title: '+5 XP · +1 Dewdrop', body: 'Drink water', actionLabel: 'Undo' });
    });
    const shown = document.querySelectorAll('[data-toast]');
    expect(shown).toHaveLength(1);
    expect(shown[0]).toHaveTextContent('+5 XP · +1 Dewdrop');
    const viewport = shown[0]!.parentElement!;
    expect(viewport.style.top).toBe('100px');
    expect(viewport.style.left).toBe('16px');
    // the Undo stays a 44 px target in the slim layout (36 px pill + a 4 px hit margin all round)
    expect(screen.getByRole('button', { name: 'Undo' }).className).toMatch(/before:-inset-1/);
  });

  it('without a slot they sit above the nav, as before', () => {
    render(<ToastViewport />);
    act(() => {
      toast({ title: 'Saved' });
    });
    expect(document.querySelector('[data-toast]')!.parentElement!.style.bottom).toContain('--nav-h');
  });
});

describe('focus', () => {
  it('a card that opens by itself focuses without the ring until a key is pressed', () => {
    const b = document.createElement('button');
    document.body.appendChild(b);
    focusQuietly(b);
    expect(document.activeElement).toBe(b);
    expect(b.hasAttribute('data-quiet-focus')).toBe(true);
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(b.hasAttribute('data-quiet-focus')).toBe(false);
    b.remove();
  });

  it('a dialog whose first button is disabled focuses the first enabled one', async () => {
    vi.useFakeTimers();
    render(
      <Dialog
        open
        onClose={() => {}}
        title="Garden"
        actions={
          <>
            <button type="button" disabled>
              Need 20 more
            </button>
            <button type="button">Maybe later</button>
          </>
        }
      >
        hello
      </Dialog>,
    );
    act(() => {
      vi.advanceTimersByTime(60);
    });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Maybe later' }));
    vi.useRealTimers();
  });
});

describe('Segmented', () => {
  it('is one Tab stop, and the arrow keys move the choice (wrapping) and focus with it', () => {
    let value = 'shop';
    const onChange = vi.fn((v: string) => (value = v));
    const opts = [
      { value: 'shop', label: 'Wardrobe' },
      { value: 'places', label: 'Places' },
      { value: 'keepsakes', label: 'Keepsakes' },
    ];
    const { rerender } = render(<Segmented label="Garden section" value={value} options={opts} onChange={onChange} />);
    const radios = screen.getAllByRole('radio');
    expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1]);
    fireEvent.keyDown(radios[0]!, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith('places');
    expect(document.activeElement).toBe(radios[1]);
    rerender(<Segmented label="Garden section" value={value} options={opts} onChange={onChange} />);
    fireEvent.keyDown(screen.getAllByRole('radio')[1]!, { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith('keepsakes');
    fireEvent.keyDown(screen.getAllByRole('radio')[0]!, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith('keepsakes'); // wraps from the first to the last
  });
});

describe('coach ideas', () => {
  it('never offers a habit you already have, and asking again brings a different idea', () => {
    const first = COACH_SUGGESTIONS[0]!;
    expect(freshSuggestion(first, [])).toBe(first);
    const again = freshSuggestion(first, [first.title]);
    expect(again?.title).not.toBe(first.title);
    addSuggestedHabit(first);
    expect(freshSuggestion(first, [])?.title).not.toBe(first.title);
  });

  it('adding the same idea twice keeps one habit', () => {
    const idea = COACH_SUGGESTIONS[1]!;
    addSuggestedHabit(idea);
    addSuggestedHabit(idea);
    expect(useHabits.getState().habits.filter((h) => h.title === idea.title)).toHaveLength(1);
    expect(existingHabit(idea.title.toUpperCase())).toBeTruthy();
  });

  it('"Start a break" asks before it would replace a running focus session', () => {
    useFocus.getState().setActive({ id: 'f1', kind: 'focus', task: 'Essay', plannedMs: 600_000, startedAt: Date.now() - 60_000, pausedAt: null, pausedTotalMs: 0 });
    useCoach.setState({ messages: [{ id: 'm1', role: 'coach', text: 'Rest counts too.', at: new Date().toISOString(), card: { type: 'break', minutes: 5 } }] });
    render(
      <MemoryRouter>
        <CoachScreen />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Start a 5-minute break' }));
    expect(screen.getByRole('alertdialog', { name: 'Finish your focus session first?' })).toBeInTheDocument();
    expect(useFocus.getState().active?.kind).toBe('focus'); // nothing replaced yet
  });
});
