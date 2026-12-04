/**
 * (b7 audit) A visitor's first hello holds the day's order for as long as its line is up. On a wide screen the line
 * waits behind the visitor's own toast (one message at a time) and then shows its full time, which can run past the
 * turn's fixed claim: the next card (the monthly recap, here) used to land on it. Once the line is gone, the hold ends
 * with it (the fixed claim still covers a short phone's toast-then-line).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useToasts } from '@/design-system';
import { setHost } from '@/features/home/moments/host';
import { __resetSequence, celebrationTurn, claimCelebration, GAP_MS, type CelebrationId } from '@/features/home/moments/sequence';
import { greetVisitor, HELLO_CLAIM_MS } from '@/features/home/moments/VisitorArrivals';
import { MOMENTS_HOST } from '@/features/home/momentsHost';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { VISITOR_FIRST } from '@/features/home/lines/moments';

const NOW = new Date('2026-12-09T15:00:00Z');
const TICK = 250;
const LINE_MS = 4200;

/** Ask for `id`'s turn every tick, as a waiting moment does, until it is granted (at most `ms`): when, or 0. */
async function firstTurn(id: CelebrationId, ms: number): Promise<number> {
  for (let t = 0; t <= ms; t += TICK) {
    if (celebrationTurn(id)) return Date.now();
    await vi.advanceTimersByTimeAsync(TICK);
  }
  return 0;
}

/** The visitor's turn as `useWhenCalm` takes it: the turn, its fixed claim, the hello. */
async function hello(): Promise<number> {
  expect(celebrationTurn('visitor')).toBe(true);
  claimCelebration('visitor', HELLO_CLAIM_MS);
  greetVisitor('frog', () => undefined, true);
  await vi.advanceTimersByTimeAsync(0);
  expect(usePetLineStore.getState().text).toBe(VISITOR_FIRST.frog.line);
  return Date.now();
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(NOW);
  __resetSequence();
  setHost(MOMENTS_HOST);
  useToasts.getState().clear();
  usePetLineStore.setState({ text: null, ambient: false, waiting: false });
});
afterEach(() => {
  __resetSequence();
  usePetLineStore.setState({ text: null, ambient: false, waiting: false });
  vi.useRealTimers();
});

describe('a visitor’s first hello holds the order while its line is up (b7 audit)', () => {
  it('a line kept waiting past the turn’s claim (a wide screen’s lane) holds it until it has shown, then the gap', async () => {
    const start = await hello();
    // a wide screen's one lane: the line waits behind the toast (and, here, longer), its time not yet started
    usePetLineStore.getState().wait();
    await vi.advanceTimersByTimeAsync(9000);
    expect(useToasts.getState().toasts).toHaveLength(0); // the toast has gone
    usePetLineStore.getState().go(); // the lane is free: the line shows its whole time from now
    const back = Date.now();
    const recapAt = await firstTurn('recap', 12_000);
    expect(recapAt).toBeGreaterThan(0);
    // not on the line (with the fixed claim alone it came at start + HELLO_CLAIM_MS + GAP_MS, 1 s into the line's last 2 s)
    expect(recapAt - back).toBeGreaterThanOrEqual(LINE_MS + GAP_MS - TICK);
    expect(recapAt - start).toBeGreaterThan(HELLO_CLAIM_MS + GAP_MS);
    expect(usePetLineStore.getState().text).toBeNull();
  });

  it('a line that shows at once ends its hold with it: the next turn comes after the fixed claim and the gap', async () => {
    const start = await hello();
    const recapAt = await firstTurn('recap', HELLO_CLAIM_MS + GAP_MS + 3000);
    expect(recapAt).toBeGreaterThan(0);
    expect(recapAt - start).toBeGreaterThanOrEqual(HELLO_CLAIM_MS + GAP_MS - TICK);
    expect(recapAt - start).toBeLessThan(HELLO_CLAIM_MS + GAP_MS + 1000);
  });

  it('a line that replaces the hello takes its own turn rules: the hello’s hold stops', async () => {
    const start = await hello();
    usePetLineStore.getState().wait();
    await vi.advanceTimersByTimeAsync(2000);
    usePetLineStore.getState().say('Something else entirely.', 20_000); // (a reply from elsewhere, holding nothing itself)
    const recapAt = await firstTurn('recap', HELLO_CLAIM_MS + GAP_MS + 3000);
    expect(recapAt).toBeGreaterThan(0);
    expect(recapAt - start).toBeLessThan(HELLO_CLAIM_MS + GAP_MS + 1000);
  });
});
