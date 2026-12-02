/**
 * Touch UI: the Garden's "Ways to play" card (count, found and not-found ways, the hint, Try it as the button
 * alternative to every gesture) and the 2D companion on the no-WebGL sky answering real pointer gestures (a swipe up
 * jumps; a tap still pats; a double tap boops without a second pat; asleep it only stirs; the seed only wobbles).
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/features/home/moments/calm', () => ({ calmNow: () => false }));

import { WaysToPlay } from '@/features/garden/WaysToPlay';
import { SkyCompanion } from '@/app/SkyCompanion';
import { gameEvents } from '@/game/core/events';
import { useStage } from '@/game/scene/stageStore';
import { reactionPlayerReady, setReactionPlayer } from '@/game/services/touchPlayer';
import { resetTouchMoments } from '@/game/services/touch';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { useTricks } from '@/stores/trickStore';

beforeEach(() => {
  vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
  useTricks.getState().reset();
  useProfile.setState({ petName: 'Mallow' });
  useSettings.setState({ motion: 'full', bedtimeHour: 22, wakeHour: 7, haptics: true });
  usePet.setState({ asleep: false, wokeAt: 0, lastCare: {}, careCount: 0 });
  useProgress.setState({ hatched: true, stage: 2 });
  resetTouchMoments();
});
afterEach(() => vi.useRealTimers());

describe('Ways to play (Garden → Keepsakes)', () => {
  it('counts what was found: none yet, every way a soft outline', () => {
    render(<WaysToPlay />);
    expect(screen.getByRole('heading', { name: 'Ways to play' })).toBeInTheDocument();
    expect(screen.getByText('0 of 9 found')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Way \d of 9: not found yet$/ })).toHaveLength(9);
  });

  it('a found way: its drawing, what it does, how, the day it was found, and Try it plays it', () => {
    for (const [id, day] of [['spin', '2026-11-30'], ['jump', '2026-12-01'], ['squish', '2026-12-03'], ['dizzy', '2026-12-03'], ['giggle', '2026-12-03'], ['hug', '2026-12-03']] as const) {
      useTricks.getState().discover(id, day);
    }
    const played: string[] = [];
    const off = setReactionPlayer((r, source) => {
      played.push(`${r}:${source}`);
      return true;
    });
    render(<WaysToPlay />);
    expect(screen.getByText('6 of 9 found')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Squish' }));
    expect(screen.getByRole('button', { name: 'Squish' })).toHaveAttribute('aria-expanded', 'true');
    const detail = screen.getByRole('heading', { name: 'Squish', level: 3 }).parentElement!;
    expect(detail).toHaveTextContent('Squishes flat like a pancake, then pops back.');
    expect(detail).toHaveTextContent('How: Drag quickly downward on Mallow.');
    expect(detail).toHaveTextContent(/Found Dec 3/);
    fireEvent.click(within(detail).getByRole('button', { name: 'Try it: Squish' }));
    expect(played).toEqual(['squish:try']);
    off();
  });

  it('a way not found yet: a hint only if asked, and its Try it counts as finding it', () => {
    const played: string[] = [];
    const off = setReactionPlayer((r) => {
      played.push(r);
      return true;
    });
    render(<WaysToPlay />);
    fireEvent.click(screen.getByRole('button', { name: 'Way 7 of 9: not found yet' }));
    expect(screen.getByText('You can find this one by playing with Mallow.')).toBeInTheDocument();
    expect(screen.queryByText(/Tap Mallow twice/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show a hint' }));
    expect(screen.getByText(/Tap Mallow twice, quickly\./)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try it: Boop' }));
    expect(played).toEqual(['boop']);
    expect(useTricks.getState().found.map((f) => [f.id, f.day])).toEqual([['boop', '2026-12-03']]);
    expect(screen.getByText('1 of 9 found')).toBeInTheDocument();
    off();
  });

  it('says so plainly when the companion is not ready to play yet', () => {
    useTricks.getState().discover('spin', '2026-12-03');
    render(<WaysToPlay />);
    fireEvent.click(screen.getByRole('button', { name: 'Spin' }));
    fireEvent.click(screen.getByRole('button', { name: 'Try it: Spin' }));
    expect(screen.getByRole('status')).toHaveTextContent('Mallow isn’t ready yet. Try again in a moment.');
  });
});

describe('the 2D companion on the no-WebGL sky', () => {
  const band = { top: 0.16, bottom: 0.64, left: 0, right: 1 };
  let pats = 0;
  let off: () => void;
  beforeEach(() => {
    vi.useRealTimers();
    useStage.setState({ view: 'home', band, cinematic: null, override: null, hatchArmed: false, hatchProgress: 0 });
    pats = 0;
    off = gameEvents.on('care:done', () => {
      pats += 1;
    });
  });
  afterEach(() => off());

  /** Real pointer events on the portrait (its box is at the origin in jsdom, so the gesture is drawn around it). */
  const drag = (el: Element, path: [number, number][], id = 1) => {
    fireEvent.pointerDown(el, { pointerId: id, clientX: path[0]![0], clientY: path[0]![1], button: 0 });
    for (const [x, y] of path.slice(1)) fireEvent.pointerMove(el, { pointerId: id, clientX: x, clientY: y });
    const [x, y] = path.at(-1)!;
    fireEvent.pointerUp(el, { pointerId: id, clientX: x, clientY: y });
  };
  const ready = async () => {
    const pet = screen.getByTestId('sky-companion');
    await waitFor(() => expect(reactionPlayerReady()).toBe(true));
    return pet;
  };

  it('a swipe up jumps (the trick is found, it counts as the pat once), and the click after it is not a second pat', async () => {
    render(<SkyCompanion hour={12} />);
    const pet = await ready();
    drag(pet, [[0, 0], [0, -60], [0, -130]]);
    expect(pet).toHaveAttribute('data-gesture', 'swipe-up');
    expect(pet).toHaveAttribute('data-reaction', 'jump');
    expect(useTricks.getState().found.map((f) => f.id)).toEqual(['jump']);
    expect(pats).toBe(1);
    // a mouse sends a click after the drag: it belongs to the gesture
    fireEvent.click(pet);
    expect(pats).toBe(1);
  });

  it('a tap is still the pat it always was; a quick second tap is a boop, not a second pat', async () => {
    render(<SkyCompanion hour={12} />);
    const pet = await ready();
    drag(pet, [[0, 0]]);
    fireEvent.click(pet);
    expect(pats).toBe(1);
    drag(pet, [[1, 1]]);
    fireEvent.click(pet);
    expect(pet).toHaveAttribute('data-gesture', 'double-tap');
    expect(pet).toHaveAttribute('data-reaction', 'boop');
    expect(pats).toBe(1);
    expect(useTricks.getState().found.map((f) => f.id)).toEqual(['boop']);
  });

  it('asleep it only stirs (and stays asleep); the seed only wobbles', async () => {
    usePet.setState({ asleep: true });
    const { unmount } = render(<SkyCompanion hour={12} />);
    let pet = await ready();
    drag(pet, [[0, 0], [90, 2], [180, 4]]);
    expect(pet).toHaveAttribute('data-reaction', 'sleepy');
    expect(usePet.getState().asleep).toBe(true);
    expect(pats).toBe(0);
    unmount();
    usePet.setState({ asleep: false });
    useProgress.setState({ hatched: false, stage: 0 });
    render(<SkyCompanion hour={12} />);
    pet = await ready();
    drag(pet, [[0, 0], [0, -60], [0, -130]]);
    expect(pet).toHaveAttribute('data-reaction', 'wobble');
    expect(useTricks.getState().found).toEqual([]);
  });

  it('on the seed a quick second tap is still a tap: its click breathes on the hatch step (nothing is swallowed)', async () => {
    useProgress.setState({ hatched: false, stage: 0 });
    useStage.setState({ view: 'onboarding', hatchArmed: true, hatchProgress: 0 });
    render(<SkyCompanion hour={12} />);
    const pet = await ready();
    drag(pet, [[0, 0]]);
    fireEvent.click(pet);
    drag(pet, [[1, 1]]);
    fireEvent.click(pet);
    expect(pet).toHaveAttribute('data-gesture', 'double-tap');
    expect(useStage.getState().hatchProgress).toBe(2);
  });

  it('Try it plays on the 2D companion too', async () => {
    render(<SkyCompanion hour={12} />);
    const pet = await ready();
    const { playReaction } = await import('@/game/services/touchPlayer');
    act(() => {
      expect(playReaction('dizzy')).toBe(true);
    });
    expect(pet).toHaveAttribute('data-reaction', 'dizzy');
    useSettings.setState({ motion: 'reduced' });
    act(() => {
      playReaction('dizzy');
    });
    expect(pet).toHaveAttribute('data-reaction', 'nod');
  });
});
