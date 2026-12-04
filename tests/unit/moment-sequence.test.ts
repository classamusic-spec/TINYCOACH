/**
 * Moment batch (retention 5b): one celebration at a time. The sequencer (features/home/moments/sequence.ts) gives
 * celebrations their turns in one order, after a calm gap, never over a card, a cinematic, a toast or the tiny-step
 * moment, and lets a new place breathe for 7 s after an evolution.
 */
import { act, cleanup, render } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  __resetSequence,
  BREATH_MS,
  celebrationBreathing,
  celebrationQuiet,
  celebrationTurn,
  celebrationWaiting,
  claimCelebration,
  EVOLUTION_AFTER_STEP_MS,
  GAP_MS,
  noteStep,
  ORDER,
  sequenceInfo,
  STEP_BEAT_MS,
  useCelebrationTurn,
  whenCelebrationTurn,
} from '@/features/home/moments/sequence';
import { __resetLayers, useLayer } from '@/design-system/layers';
import { useToasts } from '@/design-system/feedback';
import { gameEvents } from '@/game/core/events';
import { useStage } from '@/game/scene/stageStore';

const T0 = new Date('2026-12-09T15:00:00Z').getTime();
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

/** A dialog that registers as a modal layer while mounted (like every card). */
function Card() {
  useLayer(true, { modal: true });
  return null;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(T0);
  __resetLayers();
  __resetSequence();
  useToasts.getState().clear();
  useStage.setState({ view: 'home', cinematic: null });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the order', () => {
  it('names every celebration once, the evolution first and the reminder card last', () => {
    expect(new Set(ORDER).size).toBe(ORDER.length);
    expect(ORDER[0]).toBe('evolution');
    expect(ORDER.indexOf('place')).toBe(1);
    expect(ORDER.indexOf('level')).toBeLessThan(ORDER.indexOf('trip'));
    expect(ORDER.indexOf('story')).toBeLessThan(ORDER.indexOf('trip'));
    expect(ORDER.at(-1)).toBe('reminder');
    // b7: the day opens with what changed overnight, then the energy question, before the rest of the day's news
    expect(ORDER.indexOf('morning')).toBe(ORDER.indexOf('welcome') + 1);
    expect(ORDER.indexOf('energy')).toBe(ORDER.indexOf('morning') + 1);
    expect(ORDER.indexOf('energy')).toBeLessThan(ORDER.indexOf('story'));
  });

  it('moments due together take their turns in order, each after a calm gap', () => {
    // three come due while a card is open
    const card = render(createElement(Card));
    for (const id of ['reminder', 'trip', 'level'] as const) expect(celebrationTurn(id)).toBe(false);
    card.unmount();
    advance(GAP_MS - 200);
    for (const id of ['reminder', 'trip', 'level'] as const) expect(celebrationTurn(id)).toBe(false); // the gap
    advance(300);
    expect(celebrationTurn('reminder')).toBe(false); // something earlier is waiting
    expect(celebrationTurn('trip')).toBe(false);
    expect(celebrationTurn('level')).toBe(true);
    // the level-up is a toast: it holds the stage while it shows
    claimCelebration('level', 3600);
    advance(3600 + GAP_MS - 200);
    expect(celebrationTurn('reminder')).toBe(false);
    expect(celebrationTurn('trip')).toBe(false);
    advance(400);
    expect(celebrationTurn('reminder')).toBe(false);
    expect(celebrationTurn('trip')).toBe(true);
    expect(sequenceInfo().log.map(([id]) => id)).toEqual(['level', 'trip']);
  });

  it('a moment that stopped asking no longer keeps the later ones waiting', () => {
    celebrationWaiting('story'); // listed while it settled, then it was let go (it isn't due any more)
    expect(celebrationTurn('reminder')).toBe(false);
    advance(1600);
    expect(celebrationTurn('reminder')).toBe(true);
  });
});

describe('what counts as showing', () => {
  it('a card (a modal layer) on screen, then the gap after it', () => {
    const card = render(createElement(Card));
    expect(celebrationQuiet()).toBe(false);
    expect(celebrationTurn('week')).toBe(false);
    card.unmount();
    expect(celebrationQuiet()).toBe(false);
    advance(GAP_MS);
    expect(celebrationQuiet()).toBe(true);
    expect(celebrationTurn('week')).toBe(true);
  });

  it('a toast: celebrations wait for it, except an evolution (it clears them)', () => {
    act(() => void useToasts.getState().push({ title: '+5 XP', actionLabel: 'Undo', onAction: () => undefined }));
    expect(celebrationTurn('level')).toBe(false); // it would replace the step's Undo
    expect(celebrationTurn('evolution')).toBe(true);
  });

  it('the tiny-step moment: celebrations wait for its beat and a gap; an evolution follows it more closely', () => {
    noteStep();
    expect(celebrationTurn('trip')).toBe(false);
    expect(celebrationTurn('evolution')).toBe(false);
    advance(STEP_BEAT_MS + EVOLUTION_AFTER_STEP_MS);
    expect(celebrationTurn('trip')).toBe(false);
    expect(celebrationTurn('evolution')).toBe(true);
  });

  it('a check on Home (habit:completed) starts the step beat', () => {
    // (the module listens from its first import; this test file never clears the bus)
    gameEvents.emit('habit:completed', { habitId: 'h1', title: 'Water', xp: 5, dew: 1, key: 'habit:h1:2026-12-09' });
    expect(sequenceInfo().step).toBe(STEP_BEAT_MS);
    expect(celebrationTurn('trip')).toBe(false);
    advance(STEP_BEAT_MS + GAP_MS);
    expect(celebrationTurn('trip')).toBe(true);
  });

  it('a cinematic on screen, and a calm gap after it', () => {
    act(() => useStage.setState({ cinematic: { kind: 'evolve', from: 1, to: 2, startedAt: 0, phase: 'charging' } }));
    expect(celebrationTurn('trip')).toBe(false);
    act(() => useStage.setState({ cinematic: null }));
    expect(celebrationBreathing()).toBe(false); // left part-way: it plays again later, no breath
    advance(GAP_MS);
    expect(celebrationTurn('trip')).toBe(true);
  });

  it('a claimed line or toast holds the stage for its time', () => {
    claimCelebration('visitor', 6000);
    advance(5900);
    expect(celebrationTurn('season')).toBe(false);
    advance(100 + GAP_MS);
    expect(celebrationTurn('season')).toBe(true);
  });

  it('a turn holds the stage until its card appears, then the card holds it', () => {
    expect(celebrationTurn('story')).toBe(true);
    expect(celebrationTurn('week')).toBe(false); // the story card hasn't registered yet
    const card = render(createElement(Card));
    advance(400);
    card.unmount();
    advance(GAP_MS);
    expect(celebrationTurn('week')).toBe(true);
  });
});

describe('after an evolution', () => {
  it('the new place breathes for 7 s with nothing on top', () => {
    expect(BREATH_MS).toBeGreaterThanOrEqual(6000);
    act(() => useStage.setState({ cinematic: { kind: 'evolve', from: 2, to: 3, startedAt: 0, phase: 'reveal' } }));
    act(() => {
      useStage.setState({ cinematic: null });
      gameEvents.emit('evolution:complete', { stage: 3 });
    });
    expect(celebrationBreathing()).toBe(true);
    advance(BREATH_MS - 100);
    expect(celebrationTurn('place')).toBe(false);
    expect(celebrationQuiet()).toBe(false);
    advance(200);
    expect(celebrationBreathing()).toBe(false);
    expect(celebrationTurn('place')).toBe(true);
  });

  it('an evolution about to play lists itself, so the others wait; one that can’t play yet stops asking', () => {
    // (CelebrationLayer lists it on every tick while it is due on Home, not held behind "Watch now", not in Watch mode)
    celebrationWaiting('evolution');
    expect(celebrationTurn('trip')).toBe(false);
    advance(1600); // held behind fewer surprises' "Watch now", or off Home: it stopped asking
    expect(celebrationTurn('trip')).toBe(true);
  });
});

describe('asked for ("Show me", fewer surprises)', () => {
  it('doesn’t wait behind others or for a breath, only the calm gap', () => {
    act(() => gameEvents.emit('evolution:complete', { stage: 3 }));
    celebrationWaiting('level');
    expect(celebrationTurn('find')).toBe(false);
    advance(GAP_MS);
    expect(celebrationTurn('find', { asked: true })).toBe(true);
  });
});

describe('helpers', () => {
  it('whenCelebrationTurn runs once on its turn, then holds the stage for its claim', () => {
    const fn = vi.fn();
    noteStep();
    whenCelebrationTurn('place', fn, { claimMs: 3600 });
    advance(STEP_BEAT_MS);
    expect(fn).not.toHaveBeenCalled();
    advance(GAP_MS + 200);
    expect(fn).toHaveBeenCalledTimes(1);
    advance(1000);
    expect(celebrationTurn('trip')).toBe(false);
    advance(3600 + GAP_MS);
    expect(celebrationTurn('trip')).toBe(true);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('whenCelebrationTurn gives up quietly: a stale announcement never pops up later', () => {
    const fn = vi.fn();
    const card = render(createElement(Card));
    whenCelebrationTurn('place', fn, { giveUpMs: 5000 });
    advance(6000);
    card.unmount();
    advance(GAP_MS + 1000);
    expect(fn).not.toHaveBeenCalled();
  });

  it('useCelebrationTurn: true once its turn came, and it stays while wanted', () => {
    const seen: boolean[] = [];
    function Probe({ want }: { want: boolean }) {
      seen.push(useCelebrationTurn('reminder', want, 2500));
      return null;
    }
    noteStep();
    const r = render(createElement(Probe, { want: true }));
    expect(seen.at(-1)).toBe(false);
    advance(STEP_BEAT_MS + GAP_MS + 200);
    expect(seen.at(-1)).toBe(true);
    // its claim holds the stage while it appears
    expect(celebrationTurn('tomorrow')).toBe(false);
    r.rerender(createElement(Probe, { want: true }));
    expect(seen.at(-1)).toBe(true);
    r.rerender(createElement(Probe, { want: false }));
    expect(seen.at(-1)).toBe(false);
  });

  it('a clock set back forgets what it saw (tests, a clock changed by hand)', () => {
    claimCelebration('visitor', 10_000);
    expect(celebrationTurn('season')).toBe(false);
    vi.setSystemTime(T0 - 60_000);
    expect(celebrationTurn('season')).toBe(true);
  });
});
