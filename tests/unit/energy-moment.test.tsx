/**
 * Batch b7 (energy): the day's question takes the `energy` turn on Home (features/energy/EnergyMoment.tsx), right
 * after the morning reveal (`morning`, simulated here: the morning track builds the real one) and before the rest of
 * the day's news.
 * - With no morning moment due, the card comes by itself on the first calm open of a day, once: it counts as asked
 *   as it shows, so it never comes back that day (a reload included).
 * - With a morning moment due — listed at once, or a little later — the question waits for it, and comes a calm gap
 *   after its card has gone; the day's order is morning, then energy, then the rest (a story).
 * - It waits for Mallow (tucked in: until the morning wake, and a moment more), for the first day to pass, and with
 *   fewer surprises (Calm mode) behind the Today note's "Show me".
 * - (b7 audit) Mallow's line about the answer holds the order while it is up (kept waiting behind a toast included):
 *   the next turn comes after it and the calm gap. A skip says nothing and holds nothing.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetLayers, useLayer, useToasts } from '@/design-system';
import { __resetMomentGate, showNext, useMomentGate } from '@/features/calm/momentGate';
import { AFTER_MS, AFTER_WAKE_MS, EnergyMoment } from '@/features/energy/EnergyMoment';
import { LINE_AFTER_MS, LINE_MS } from '@/features/energy/EnergyCard';
import { useWhenCalm } from '@/features/home/moments/calm';
import { setHost } from '@/features/home/moments/host';
import { GAP_MS, sequenceInfo, type CelebrationId } from '@/features/home/moments/sequence';
import { MOMENTS_HOST } from '@/features/home/momentsHost';
import { extraIdle } from '@/features/home/petLines';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { ENERGY_LINES, LOW_DAY_LINES } from '@/features/home/lines/energy';
import { gameEvents } from '@/game/core/events';
import { useStage } from '@/game/scene/stageStore';
import { useEnergy } from '@/stores/energyStore';
import { useExpeditions } from '@/stores/expeditionStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';

vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return { ...actual, AnimatePresence: ({ children }: { children?: ReactNode }) => children };
});

const NOW = new Date('2026-12-09T15:00:00Z');
const TODAY = '2026-12-09';
/** Advance the clock in small steps, so React renders (and runs effects) between timers, as in the app. */
const wait = async (ms: number) => {
  for (let t = 0; t < ms; t += 250) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(Math.min(250, ms - t));
    });
  }
};
const question = () => screen.queryByRole('alertdialog', { name: 'How’s your energy today?' });
/** Step the clock until the question shows (at most `ms`): when it first did (Date.now()), or 0. */
const firstQuestion = async (ms: number) => {
  for (let t = 0; t < ms; t += 250) {
    if (question()) return Date.now();
    await wait(250);
  }
  return question() ? Date.now() : 0;
};
const turns = () => sequenceInfo().log.map(([id]) => id);
/** Step the clock until `id` has had its turn (at most `ms`): when (Date.now()), or 0. */
const firstTurn = async (id: CelebrationId, ms: number) => {
  for (let t = 0; t < ms; t += 250) {
    if (turns().includes(id)) return Date.now();
    await wait(250);
  }
  return turns().includes(id) ? Date.now() : 0;
};
/** The sequencer sees a card leave on its next tick (200 ms) and the gap counts from the last tick that saw it. */
const TICK = 250;

/**
 * A stand-in for the morning reveal: due from `after` ms, it asks for the `morning` turn like any moment and shows a
 * card (a modal layer) for `holdMs`. `seen` records when it closed.
 */
function MorningStandIn({ after = 0, holdMs = 3000, seen }: { after?: number; holdMs?: number; seen: { closedAt: number } }) {
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(false);
  useWhenCalm(!shown && !done, () => {
    setShown(true);
    window.setTimeout(() => {
      seen.closedAt = Date.now();
      setShown(false);
      setDone(true);
    }, holdMs);
  }, { afterMs: after, settleMs: 1200, seq: 'morning', gate: 'morning' });
  return shown ? <MorningCard /> : null;
}
function MorningCard() {
  useLayer(true, { modal: true });
  return <div role="dialog" aria-label="What changed overnight" />;
}
/** A story due the same day (`story` comes after `energy`), from `after` ms. */
function StoryStandIn({ after = 0 }: { after?: number }) {
  const [shown, setShown] = useState(false);
  useWhenCalm(!shown, () => setShown(true), { afterMs: after, settleMs: 1200, seq: 'story' });
  return shown ? <MorningCard /> : null;
}

const home = (...children: ReactNode[]) => render(<MemoryRouter>{children}</MemoryRouter>);

beforeAll(async () => {
  // the card's chunk, fetched once here, so its import resolves at once under the fake clock
  await import('@/features/energy/EnergyCard');
});
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(NOW);
  localStorage.clear();
  gameEvents.clear();
  __resetLayers();
  __resetMomentGate();
  setHost(MOMENTS_HOST);
  useSettings.getState().reset();
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0, motion: 'reduced', bedtimeHour: 22, wakeHour: 7 });
  useProgress.getState().reset();
  useProgress.getState().hatch();
  useProfile.getState().reset();
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
  usePet.getState().reset();
  useExpeditions.getState().reset();
  useEnergy.getState().reset();
  // the question is part of the days: this device first knew it yesterday
  useEnergy.setState({ since: '2026-12-08' });
  useToasts.getState().clear();
  usePetLineStore.setState({ text: null, ambient: false });
  useStage.setState({ view: 'home', ready: true, splashUp: false, cinematic: null, queued: [], band: null });
});
afterEach(() => {
  cleanup();
  __resetMomentGate();
  vi.useRealTimers();
});

describe('the day’s question, with no morning moment due', () => {
  it('comes by itself on the first calm open of the day, once: it counts as asked as it shows', async () => {
    home(<EnergyMoment key="a" />);
    await wait(AFTER_MS);
    expect(question()).toBeNull(); // it lets the morning reveal list itself first
    await wait(2000);
    const card = question()!;
    expect(card).toBeInTheDocument();
    expect(useEnergy.getState().asked).toBe(TODAY);
    expect(turns()).toEqual(['energy']);
    fireEvent.click(within(card).getByRole('button', { name: 'Skip for today' }));
    expect(question()).toBeNull();
    expect(useEnergy.getState().days).toEqual({}); // skipped: no answer
    await wait(20_000);
    expect(question()).toBeNull();
    // a reload the same day: not again
    cleanup();
    home(<EnergyMoment key="b" />);
    await wait(20_000);
    expect(question()).toBeNull();
  });

  it('an answer is saved, and on a low day Mallow’s slow-day thoughts join its idle ones', async () => {
    home(<EnergyMoment />);
    await wait(AFTER_MS + 2000);
    expect(extraIdle.lines).toEqual([]);
    fireEvent.click(within(question()!).getByRole('button', { name: 'Low energy' }));
    expect(useEnergy.getState().days).toEqual({ [TODAY]: 'low' });
    await wait(500);
    expect(question()).toBeNull();
    expect(usePetLineStore.getState().text).toBeTruthy();
    expect(extraIdle.lines).toBe(LOW_DAY_LINES);
    cleanup();
    expect(extraIdle.lines).toEqual([]); // they leave with Home
  });

  it('not on the first day this device knows the question, and not once Today’s chip has answered', async () => {
    useEnergy.setState({ since: null });
    home(<EnergyMoment key="a" />);
    await wait(15_000);
    expect(question()).toBeNull();
    expect(useEnergy.getState().since).toBe(TODAY); // noted: it comes from tomorrow
    cleanup();
    useEnergy.setState({ since: '2026-12-08', days: { [TODAY]: 'okay' } });
    home(<EnergyMoment key="b" />);
    await wait(15_000);
    expect(question()).toBeNull();
  });
});

describe('with a morning moment due, the question comes after it', () => {
  it('the morning moment listed at once: its card, a calm gap, then the question — and the story after both', async () => {
    const seen = { closedAt: 0 };
    home(<MorningStandIn key="m" seen={seen} />, <EnergyMoment key="e" />, <StoryStandIn key="s" />);
    await wait(2000);
    expect(screen.getByRole('dialog', { name: 'What changed overnight' })).toBeInTheDocument();
    expect(question()).toBeNull();
    // never over it, and a calm gap after it
    const at = await firstQuestion(10_000);
    expect(seen.closedAt).toBeGreaterThan(0);
    expect(at).toBeGreaterThan(0);
    expect(at - seen.closedAt).toBeGreaterThanOrEqual(GAP_MS - TICK);
    expect(at - seen.closedAt).toBeLessThan(GAP_MS + 1500);
    // the story waits for the question, and for Mallow's line about the answer (b7 audit) and the gap after it
    expect(turns()).toEqual(['morning', 'energy']);
    fireEvent.click(within(question()!).getByRole('button', { name: 'Okay energy' }));
    const answered = Date.now();
    const storyAt = await firstTurn('story', LINE_AFTER_MS + LINE_MS + GAP_MS + 2500);
    expect(turns()).toEqual(['morning', 'energy', 'story']);
    expect(storyAt - answered).toBeGreaterThanOrEqual(LINE_AFTER_MS + LINE_MS + GAP_MS - TICK);
  });

  it('a morning moment that lists itself a little later still goes first', async () => {
    const seen = { closedAt: 0 };
    home(<EnergyMoment key="e" />, <MorningStandIn key="m" after={2500} seen={seen} />);
    await wait(AFTER_MS + 1500);
    expect(screen.getByRole('dialog', { name: 'What changed overnight' })).toBeInTheDocument();
    expect(question()).toBeNull();
    const at = await firstQuestion(10_000);
    expect(at - seen.closedAt).toBeGreaterThanOrEqual(GAP_MS - TICK);
    expect(turns()).toEqual(['morning', 'energy']);
  });
});

describe('Mallow’s line about the answer holds the day’s order (b7 audit)', () => {
  it('the next turn waits for the whole line and the calm gap after it, instead of landing on it', async () => {
    home(<EnergyMoment key="e" />, <StoryStandIn key="s" after={AFTER_MS + 500} />);
    expect(await firstQuestion(AFTER_MS + 4000)).toBeGreaterThan(0);
    fireEvent.click(within(question()!).getByRole('button', { name: 'Low energy' }));
    const answered = Date.now();
    // the line comes as the card leaves (in Mallow's own words), and shows its whole time with nothing on top
    await wait(LINE_AFTER_MS + 250);
    expect(ENERGY_LINES.low).toContain(usePetLineStore.getState().text);
    expect(usePetLineStore.getState().ambient).toBe(false);
    await wait(LINE_MS - 500);
    expect(usePetLineStore.getState().text).toBeTruthy();
    expect(turns()).toEqual(['energy']); // (it used to be ['energy', 'story'] a gap after the card, 1.3 s into the line)
    expect(screen.queryByRole('dialog', { name: 'What changed overnight' })).toBeNull();
    // then the calm gap, then the next turn
    const storyAt = await firstTurn('story', GAP_MS + 3000);
    expect(storyAt - answered).toBeGreaterThanOrEqual(LINE_AFTER_MS + LINE_MS + GAP_MS - TICK);
    expect(screen.getByRole('dialog', { name: 'What changed overnight' })).toBeInTheDocument();
  });

  it('a line kept waiting (behind a toast, its time paused) holds the order for as long as it is up', async () => {
    home(<EnergyMoment key="e" />, <StoryStandIn key="s" after={AFTER_MS + 500} />);
    expect(await firstQuestion(AFTER_MS + 4000)).toBeGreaterThan(0);
    fireEvent.click(within(question()!).getByRole('button', { name: 'Low energy' }));
    await wait(LINE_AFTER_MS + 250);
    act(() => usePetLineStore.getState().wait()); // (ThoughtBubble pauses a line while a toast has the lane)
    await wait(LINE_MS + GAP_MS + 3000);
    expect(usePetLineStore.getState().text).toBeTruthy();
    expect(turns()).toEqual(['energy']);
    act(() => usePetLineStore.getState().go()); // the lane is free: the line shows its whole time
    const back = Date.now();
    const storyAt = await firstTurn('story', LINE_MS + GAP_MS + 3000);
    expect(storyAt - back).toBeGreaterThanOrEqual(LINE_MS + GAP_MS - TICK);
  });

  it('skipping says nothing and holds nothing: the next turn comes after the usual gap', async () => {
    home(<EnergyMoment key="e" />, <StoryStandIn key="s" after={AFTER_MS + 500} />);
    expect(await firstQuestion(AFTER_MS + 4000)).toBeGreaterThan(0);
    fireEvent.click(within(question()!).getByRole('button', { name: 'Skip for today' }));
    const skipped = Date.now();
    const storyAt = await firstTurn('story', GAP_MS + 4000);
    expect(storyAt).toBeGreaterThan(0);
    expect(storyAt - skipped).toBeLessThan(LINE_AFTER_MS + LINE_MS);
    expect(usePetLineStore.getState().text).toBeNull();
  });
});

describe('it waits for Mallow and for fewer surprises', () => {
  it('a tucked-in Mallow: the question waits for the morning wake, and a moment more (the reveal goes first)', async () => {
    usePet.setState({ asleep: true });
    home(<EnergyMoment />);
    await wait(15_000);
    expect(question()).toBeNull();
    act(() => usePet.getState().setAsleep(false));
    await wait(AFTER_WAKE_MS - 500);
    expect(question()).toBeNull();
    await wait(3000);
    expect(question()).toBeInTheDocument();
  });

  it('with fewer surprises it waits behind the Today note until “Show me”', async () => {
    useSettings.getState().setCalm({ fewerSurprises: true });
    home(<EnergyMoment />);
    await wait(20_000);
    expect(question()).toBeNull();
    expect(useMomentGate.getState().waiting).toEqual(['energy']);
    expect(useEnergy.getState().asked).toBeNull();
    act(() => void showNext());
    await wait(3000);
    expect(question()).toBeInTheDocument();
    expect(useEnergy.getState().asked).toBe(TODAY);
  });
});
