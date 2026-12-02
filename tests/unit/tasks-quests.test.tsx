/**
 * Tasks batch: daily bonus quests. Three a day from a pool of 60, in a fixed per-person order (deck seed + day; no
 * odds, no rarity, nothing repeats within ten days), up to three swaps a day; a done quest is a tiny step through the
 * progress ledger (`quest:<day>:<id>`, small XP once, one Sunbeam ray a day at most, it packs Mallow's bag); Undo; the
 * `tc.quests.v1` store (shape checks, registry, cross-tab); the card on Today; the Settings switch; Little Sprouts never.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useToasts } from '@/design-system';
import { habitSticker } from '@/design-system/stickers/habits';
import { gameEvents } from '@/game/core/events';
import { QUEST_DEW, QUEST_XP } from '@/game/rules/economy';
import { QUEST_IDS, QUESTS, questById } from '@/game/rules/questPool';
import { cycleDays, cycleStart, emptyQuests, questBlock, questKey, questOrder, questsFor, swapQuest, swapsLeft, QUEST_SWAPS_PER_DAY } from '@/game/rules/quests';
import { installExpeditions } from '@/game/services/expeditions';
import { completeQuest, questDone, undoQuest } from '@/game/services/quests';
import { useStage } from '@/game/scene/stageStore';
import { useLittleSprouts } from '@/game/toddler/local-storage/toddlerStore';
import { QUEST_LINES, questLine } from '@/features/home/lines/tasks';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import BonusQuests from '@/features/quests/BonusQuests';
import { QuestSettings } from '@/features/quests/QuestSettings';
import { syncedStoreKeys } from '@/stores/crossTab';
import { useExpeditions } from '@/stores/expeditionStore';
import { useHabits } from '@/stores/habitStore';
import { knownStoreKeys, persistSpecFor, trialLoad, TrialLoadError } from '@/stores/persistRegistry';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { normalizeQuests, pickQuestsData, QUESTS_PERSIST, QUESTS_STORE_KEY, useQuests } from '@/stores/questStore';
import { useSettings } from '@/stores/settingsStore';
import { usePet } from '@/stores/petStore';
import { addDays } from '@/utils/time';

const DAY = '2026-12-03';
const SEED = 'quests-test';

/* -------------------------------------------------------------- the pool */

describe('the quest pool', () => {
  it('holds 60 short, literal, playful quests, each with a drawn sticker', () => {
    expect(QUESTS).toHaveLength(60);
    expect(new Set(QUEST_IDS).size).toBe(60);
    expect(new Set(QUESTS.map((q) => q.text.toLowerCase())).size).toBe(60);
    for (const q of QUESTS) {
      expect(q.id).toMatch(/^q-[a-z-]+$/);
      expect(q.text.length, q.id).toBeLessThanOrEqual(42);
      expect(q.text).toMatch(/^[A-Z]/);
      expect(q.text).not.toMatch(/[.!?]$/);
      expect(q.text, q.id).not.toMatch(/\b(must|should|hurry|quick|fast|before|missed?|fail\w*|streak|lose|lost|deadline|timer runs)\b/i);
      expect(q.text, q.id).not.toContain("'");
      expect(habitSticker(q.emoji), `${q.id} ${q.emoji}`).toBeDefined();
    }
    expect(questById('q-blue')!.text).toBe('Find something blue');
    expect(questById('nope')).toBeUndefined();
  });

  it('includes the examples asked for', () => {
    const texts = QUESTS.map((q) => q.text);
    expect(texts).toContain('Look out a window for 30 seconds');
    expect(texts).toContain('Find something blue');
    expect(texts).toContain('Do one big stretch');
  });
});

/* ------------------------------------------------------------- the order */

describe('quest order: fixed per person and day, no odds', () => {
  it('shuffles the whole pool the same way for the same seed and cycle, differently for another person', () => {
    const a = questOrder(SEED, 0);
    expect([...a].sort()).toEqual([...QUEST_IDS].sort());
    expect(questOrder(SEED, 0)).toEqual(a);
    expect(questOrder('someone-else', 0)).not.toEqual(a);
    expect(questOrder(SEED, 1)).not.toEqual(a);
  });

  it('a day always brings the same six (three shown, three to swap in)', () => {
    const block = questBlock(SEED, DAY);
    expect(block).toHaveLength(6);
    expect(new Set(block).size).toBe(6);
    expect(questBlock(SEED, DAY)).toEqual(block);
    expect(questsFor(emptyQuests(), SEED, DAY)).toEqual(block.slice(0, 3));
    expect(questBlock(SEED, addDays(DAY, 1))).not.toEqual(block);
  });

  it('nothing repeats within a ten-day cycle, and every quest comes once in it', () => {
    expect(cycleDays()).toBe(10);
    const start = cycleStart(DAY);
    const seen = Array.from({ length: 10 }, (_, i) => questBlock(SEED, addDays(start, i))).flat();
    expect(seen).toHaveLength(60);
    expect(new Set(seen).size).toBe(60);
    // also for days long before or after the epoch
    for (const day of ['2025-02-14', '2031-07-01']) {
      const s = cycleStart(day);
      const all = Array.from({ length: 10 }, (_, i) => questBlock(SEED, addDays(s, i))).flat();
      expect(new Set(all).size, day).toBe(60);
    }
  });
});

describe('swaps', () => {
  it('up to three a day, each bringing in the day’s next quest; the day after starts fresh', () => {
    const block = questBlock(SEED, DAY);
    let d = emptyQuests();
    expect(swapsLeft(d, DAY)).toBe(3);
    d = swapQuest(d, SEED, DAY, 1);
    expect(d).toMatchObject({ day: DAY, slots: [block[0], block[3], block[2]], swaps: 1 });
    d = swapQuest(d, SEED, DAY, 1);
    expect(d.slots).toEqual([block[0], block[4], block[2]]);
    d = swapQuest(d, SEED, DAY, 0);
    expect(d.slots).toEqual([block[5], block[4], block[2]]);
    expect(swapsLeft(d, DAY)).toBe(0);
    expect(swapQuest(d, SEED, DAY, 2)).toBe(d); // no fourth swap
    expect(questsFor(d, SEED, DAY)).toEqual(d.slots);
    const tomorrow = addDays(DAY, 1);
    expect(questsFor(d, SEED, tomorrow)).toEqual(questBlock(SEED, tomorrow).slice(0, 3));
    expect(swapsLeft(d, tomorrow)).toBe(QUEST_SWAPS_PER_DAY);
    expect(swapQuest(emptyQuests(), SEED, DAY, 3)).toEqual(emptyQuests());
  });
});

/* -------------------------------------------------------------- done */

function resetWorld() {
  gameEvents.clear();
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0, bedtimeHour: 22, wakeHour: 7, motion: 'reduced' });
  useProgress.getState().reset();
  useProgress.setState({ deckSeed: SEED });
  useHabits.getState().reset();
  useProfile.getState().reset();
  usePet.getState().reset();
  useLittleSprouts.getState().endSession();
  useExpeditions.getState().reset();
  useQuests.getState().reset();
  useStage.setState({ view: 'hidden', cinematic: null, queued: [] });
  usePetLineStore.setState({ text: null });
  useToasts.getState().clear();
  localStorage.clear();
}

describe('a done quest is a tiny step', () => {
  let uninstall: (() => void) | null = null;
  beforeEach(() => {
    resetWorld();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    vi.setSystemTime(new Date(`${DAY}T09:00:00Z`));
    useProgress.getState().hatch();
  });
  afterEach(() => {
    uninstall?.();
    uninstall = null;
    vi.useRealTimers();
  });

  it('counts once: small XP, no Dewdrops, keyed quest:<day>:<id>', () => {
    const [q] = questsFor(emptyQuests(), SEED, DAY);
    expect(completeQuest(q!, DAY)).toBe(true);
    expect(completeQuest(q!, DAY)).toBe(false);
    const p = useProgress.getState();
    expect(p.awards[questKey(DAY, q!)]).toMatchObject({ amount: QUEST_XP, dew: QUEST_DEW, reason: 'bonus', dateKey: DAY });
    expect(p.xpTotal).toBe(QUEST_XP);
    expect(QUEST_XP).toBeLessThanOrEqual(5);
    expect(questDone(q!, DAY)).toBe(true);
    expect(questDone(q!, addDays(DAY, 1))).toBe(false);
  });

  it('makes the day one you showed up and packs Mallow’s bag; only the first quest of a day adds a Sunbeam ray', () => {
    uninstall = installExpeditions({ now: () => new Date(`${DAY}T09:00:00Z`), pathname: () => '/', visible: () => true });
    const [a, b] = questsFor(emptyQuests(), SEED, DAY);
    completeQuest(a!, DAY);
    expect(useProgress.getState().showedUpDays).toContain(DAY);
    expect(useExpeditions.getState().current).toMatchObject({ kind: 'trip', dateKey: DAY });
    completeQuest(b!, DAY);
    expect(useProgress.getState().sunbeam[DAY]!.keys).toEqual([questKey(DAY, a!)]);
    expect(useProgress.getState().xpTotal).toBe(QUEST_XP * 2);
  });

  it('Undo takes it back: the XP, and the day and the unsent bag when it was the only step', () => {
    uninstall = installExpeditions({ now: () => new Date(`${DAY}T09:00:00Z`), pathname: () => '/', visible: () => true });
    const [a] = questsFor(emptyQuests(), SEED, DAY);
    completeQuest(a!, DAY);
    expect(undoQuest(a!, DAY)).toBe(true);
    expect(undoQuest(a!, DAY)).toBe(false);
    expect(useProgress.getState().xpTotal).toBe(0);
    expect(useProgress.getState().showedUpDays).not.toContain(DAY);
    expect(useExpeditions.getState().current).toBeNull();
    // and it can be done again, still once
    expect(completeQuest(a!, DAY)).toBe(true);
    expect(useProgress.getState().xpTotal).toBe(QUEST_XP);
  });

  it('never in Little Sprouts', () => {
    useLittleSprouts.getState().startSession();
    const [a] = questsFor(emptyQuests(), SEED, DAY);
    expect(completeQuest(a!, DAY)).toBe(false);
    expect(useProgress.getState().awards).toEqual({});
  });
});

/* -------------------------------------------------------------- the store */

describe('the saved quests (tc.quests.v1)', () => {
  beforeEach(resetWorld);

  it('loads defensively: three different known quests for a real day, swaps 0–3, defaults otherwise', () => {
    const good = { hidden: true, open: true, day: DAY, slots: ['q-blue', 'q-star', 'q-fold'], swaps: 2 };
    expect(normalizeQuests({ ...good, extra: 1 })).toEqual(good);
    expect(normalizeQuests({ ...good, swaps: 9 }).swaps).toBe(3);
    expect(normalizeQuests({ ...good, slots: ['q-blue', 'q-blue', 'q-fold'] })).toEqual({ hidden: true, open: true, day: null, slots: [], swaps: 0 });
    expect(normalizeQuests({ ...good, slots: ['q-blue', 'q-dragon', 'q-fold'] }).day).toBeNull();
    expect(normalizeQuests({ ...good, day: '2026-13-40' }).slots).toEqual([]);
    expect(normalizeQuests({ hidden: 'yes', open: 1 })).toEqual(emptyQuests());
    expect(normalizeQuests(null)).toEqual(emptyQuests());
    expect(normalizeQuests('garbage')).toEqual(emptyQuests());
  });

  it('is registered for backups (trial-load, migration) and synced across tabs', () => {
    expect(knownStoreKeys()).toContain(QUESTS_STORE_KEY);
    expect(persistSpecFor(QUESTS_STORE_KEY)).toBe(QUESTS_PERSIST);
    expect(syncedStoreKeys()).toContain(QUESTS_STORE_KEY);
    const saved = { hidden: false, open: true, day: DAY, slots: ['q-blue', 'q-star', 'q-fold'], swaps: 1 };
    expect(trialLoad(QUESTS_STORE_KEY, JSON.stringify({ state: saved, version: 1 }))).toEqual(saved);
    expect(() => trialLoad(QUESTS_STORE_KEY, JSON.stringify({ state: saved, version: 2 }))).toThrow(TrialLoadError);
    expect(() => trialLoad(QUESTS_STORE_KEY, '{nope')).toThrow(TrialLoadError);
    expect(QUESTS_PERSIST.migrate({ slots: 'x', hidden: true }, 0)).toEqual({ ...emptyQuests(), hidden: true });
  });

  it('persists and reloads, and reset empties it', async () => {
    useQuests.getState().setHidden(true);
    useQuests.getState().apply((d) => swapQuest(d, SEED, DAY, 0));
    const raw = localStorage.getItem(QUESTS_STORE_KEY);
    expect(raw).toContain('"swaps":1');
    const before = pickQuestsData(useQuests.getState());
    useQuests.setState(emptyQuests());
    localStorage.setItem(QUESTS_STORE_KEY, raw!);
    await useQuests.persist.rehydrate();
    expect(pickQuestsData(useQuests.getState())).toEqual(before);
    useQuests.getState().reset();
    expect(pickQuestsData(useQuests.getState())).toEqual(emptyQuests());
  });
});

/* ------------------------------------------------------------ the words */

describe('Mallow’s quest lines', () => {
  it('are short, kind, and take turns', () => {
    const banned = /\b(miss\w*|fail\w*|streak|lost|sad|lonely|hurry|must|should)\b/i;
    expect(QUEST_LINES.length).toBeGreaterThanOrEqual(6);
    expect(new Set(QUEST_LINES).size).toBe(QUEST_LINES.length);
    for (const l of QUEST_LINES) {
      expect(l.length, l).toBeLessThanOrEqual(56);
      expect(l, l).not.toMatch(banned);
      expect(l).not.toContain("'");
    }
    const a = questLine();
    expect(questLine()).not.toBe(a);
  });
});

/* -------------------------------------------------------------- the card */

describe('the Bonus quests card', () => {
  beforeEach(() => {
    resetWorld();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    vi.setSystemTime(new Date(`${DAY}T09:00:00Z`));
    useProgress.getState().hatch();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('starts closed and remembers being opened; inside, three quests, all optional', () => {
    render(<BonusQuests day={DAY} />);
    const head = screen.getByRole('button', { name: /Bonus quests/ });
    expect(head).toHaveAttribute('aria-expanded', 'false');
    expect(head).toHaveTextContent('0 of 3 done · just for fun');
    expect(screen.queryByRole('button', { name: /^Mark done/ })).toBeNull();
    fireEvent.click(head);
    expect(useQuests.getState().open).toBe(true);
    expect(screen.getAllByRole('button', { name: /^Mark done: / })).toHaveLength(3);
    expect(screen.getByText('Three tiny extras, about a minute each. Do any of them, all, or none.')).toBeInTheDocument();
    expect(screen.getByText('You can swap up to 3 a day.')).toBeInTheDocument();
  });

  it('Mark done: a toast with Undo, a line from Mallow, the count goes up', () => {
    useQuests.getState().setOpen(true);
    render(<BonusQuests day={DAY} />);
    const [first] = questsFor(emptyQuests(), SEED, DAY);
    const text = questById(first!)!.text;
    fireEvent.click(screen.getByRole('button', { name: `Mark done: ${text}` }));
    expect(useProgress.getState().awards[questKey(DAY, first!)]).toBeDefined();
    expect(screen.getByRole('button', { name: `Uncheck: ${text}` })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Bonus quests/ })).toHaveTextContent('1 of 3 done');
    const toast = useToasts.getState().toasts.at(-1)!;
    expect(toast).toMatchObject({ title: `+${QUEST_XP} XP · Bonus quest done`, body: text, actionLabel: 'Undo' });
    expect(QUEST_LINES).toContain(usePetLineStore.getState().text);
    // a done quest can't be swapped away
    expect(screen.queryByRole('button', { name: `Swap: ${text}` })).toBeNull();
    act(() => toast.onAction!());
    expect(useProgress.getState().awards[questKey(DAY, first!)]).toBeUndefined();
  });

  it('Swap brings in the next quest, three times a day at most', () => {
    useQuests.getState().setOpen(true);
    render(<BonusQuests day={DAY} />);
    const block = questBlock(SEED, DAY);
    fireEvent.click(screen.getByRole('button', { name: `Swap: ${questById(block[0]!)!.text}` }));
    expect(screen.getByRole('button', { name: `Mark done: ${questById(block[3]!)!.text}` })).toBeInTheDocument();
    expect(screen.getByText('You can swap 2 more today.')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /^Swap: / })[0]!);
    fireEvent.click(screen.getAllByRole('button', { name: /^Swap: / })[0]!);
    expect(screen.getByText('That’s all the swaps for today. New quests come tomorrow.')).toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: /^Swap: / })).toHaveLength(0);
  });

  it('"Hide bonus quests" hides the card (Undo, or the Settings switch, brings it back)', () => {
    useQuests.getState().setOpen(true);
    const { container } = render(<BonusQuests day={DAY} />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide bonus quests' }));
    expect(useQuests.getState().hidden).toBe(true);
    expect(container).toBeEmptyDOMElement();
    const toast = useToasts.getState().toasts.at(-1)!;
    expect(toast).toMatchObject({ title: 'Bonus quests are hidden', body: 'Turn them on again in Settings → Experience.' });
    act(() => toast.onAction!());
    expect(useQuests.getState().hidden).toBe(false);
    cleanup();
    useQuests.getState().setHidden(true);
    render(<QuestSettings />);
    const sw = screen.getByRole('switch', { name: /^Bonus quests/ });
    expect(sw).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(sw);
    expect(useQuests.getState().hidden).toBe(false);
  });

  it('a new day brings new quests, and yesterday’s done ones simply stay in the ledger', () => {
    useQuests.getState().setOpen(true);
    const [first] = questsFor(emptyQuests(), SEED, DAY);
    completeQuest(first!, DAY);
    const tomorrow = addDays(DAY, 1);
    render(<BonusQuests day={tomorrow} />);
    const card = screen.getByRole('region', { name: /Bonus quests/ });
    expect(within(card).getAllByRole('button', { name: /^Mark done: / })).toHaveLength(3);
    expect(within(card).getByRole('button', { name: /Bonus quests/ })).toHaveTextContent('0 of 3 done');
    expect(useProgress.getState().awards[questKey(DAY, first!)]).toBeDefined();
  });
});
