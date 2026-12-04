/**
 * The welcome-back offers wait for the opening (owner, 2026-12-03: the transfer code card covered the whole zoom into
 * the island; features/safety/openingClear.ts): never while the splash is up or the camera descends, a short beat after
 * it lands, the beat after the splash with no shot or no world, and never stuck when the world doesn't report.
 */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useWorldStatus } from '@/app/worldStatus';
import { AFTER_OPENING_MS, OPENING_WAIT_MAX_MS, useOpeningClear } from '@/features/safety/openingClear';
import { useStage } from '@/game/scene/stageStore';

const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

beforeEach(() => {
  vi.useFakeTimers();
  useStage.setState({ splashUp: false, opening: null });
  useWorldStatus.setState({ failed: false });
});
afterEach(() => {
  vi.useRealTimers();
  useStage.setState({ splashUp: false, opening: null });
  useWorldStatus.setState({ failed: false });
});

describe('the welcome-back offers wait for the opening', () => {
  it('not while the splash is up or the camera descends; a beat after the camera lands', () => {
    useStage.setState({ splashUp: true, opening: true });
    const { result } = renderHook(() => useOpeningClear(true));
    advance(10_000);
    expect(result.current).toBe(false);
    act(() => useStage.setState({ splashUp: false }));
    advance(OPENING_WAIT_MAX_MS - 200);
    expect(result.current).toBe(false);
    act(() => useStage.setState({ opening: false }));
    advance(AFTER_OPENING_MS - 50);
    expect(result.current).toBe(false);
    advance(100);
    expect(result.current).toBe(true);
  });

  it('no shot (reduced motion, Calm, a reload): the beat after the splash lifts', () => {
    useStage.setState({ splashUp: true, opening: false });
    const { result } = renderHook(() => useOpeningClear(true));
    advance(3000);
    expect(result.current).toBe(false);
    act(() => useStage.setState({ splashUp: false }));
    advance(AFTER_OPENING_MS + 10);
    expect(result.current).toBe(true);
  });

  it('a world that can’t run: the beat after the splash lifts', () => {
    useWorldStatus.setState({ failed: true });
    const { result } = renderHook(() => useOpeningClear(true));
    advance(AFTER_OPENING_MS + 10);
    expect(result.current).toBe(true);
  });

  it('a world that never reports, or a shot that never lands: at most the longest wait after the lift', () => {
    const quiet = renderHook(() => useOpeningClear(true));
    advance(OPENING_WAIT_MAX_MS - 100);
    expect(quiet.result.current).toBe(false);
    advance(200);
    expect(quiet.result.current).toBe(true);
    quiet.unmount();

    useStage.setState({ opening: true });
    const stuck = renderHook(() => useOpeningClear(true));
    advance(OPENING_WAIT_MAX_MS + 100);
    expect(stuck.result.current).toBe(true);
  });

  it('nothing while the card isn’t due; once clear it stays clear (a remounted world never closes the card)', () => {
    useStage.setState({ opening: false });
    const { result, rerender } = renderHook(({ due }: { due: boolean }) => useOpeningClear(due), { initialProps: { due: false } });
    advance(OPENING_WAIT_MAX_MS * 2);
    expect(result.current).toBe(false);
    rerender({ due: true });
    advance(AFTER_OPENING_MS + 10);
    expect(result.current).toBe(true);
    act(() => useStage.setState({ opening: null }));
    act(() => useStage.setState({ opening: true }));
    advance(100);
    expect(result.current).toBe(true);
  });
});
