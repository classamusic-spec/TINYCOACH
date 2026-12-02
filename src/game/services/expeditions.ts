/**
 * Little Expeditions — time away brings a gift, never a loss.
 *
 * State machine (one expedition at a time; nothing ever expires or is taken away):
 *
 *   (free) ──the day's first step──▶ PACKED ──app hidden / page hidden / Home left──▶ AWAY
 *   PACKED ──the day's only step undone──▶ (free)   (quietly un-packed; once it has set off nothing is taken back)
 *   (free) ──tuck-in at night──────────────────────────────────────────────────▶ AWAY (a dream sets off at once)
 *   AWAY ──next open: 4+ hours later or a new day (a dream also waits for morning)──▶ HOME (waiting in the mailbox)
 *   HOME ──"Read later"──▶ HOME (still waiting; it stops opening by itself)
 *   HOME ──story told (finished or closed)──▶ TOLD (kept in history)
 *
 * - A step is D-048's "showed up" signal: any Sunbeam step (habits, tiny versions, check-ins, a focus ray), never the
 *   hatch's own ray — on the hatch day the first step after the hatch packs the bag.
 * - A full Sunbeam no longer packs anything: its postcard rides along in today's packed or away bag (revealed when
 *   the story is told). When today's bag is already home or none could pack, the classic postcard card shows it
 *   right away (CelebrationLayer), so a card is never held back.
 * - While a trip or dream is PACKED or AWAY, nothing new starts. Waiting stories live in the mailbox (`stories`),
 *   never in the `current` slot, so they never stop tomorrow's bag from packing.
 * - The first AUTO_OPEN_STORIES told stories open by themselves; after that a story waits in the mailbox (a Today
 *   notice, the island mailbox's raised flag) until it's read.
 * - The companion is always home when the app opens: AWAY has no visible state, penalty or countdown.
 * - A trip packed in an earlier page session (the app closed without a hidden event) counts as having set off
 *   when it was packed; so does a bag still packed from an earlier day (the app stayed open across midnight). A
 *   packed trip follows the companion to a new world (an evolution's new home).
 * - Keepsakes ride home with every KEEPSAKE_EVERY-th trip and land on the shelf the moment the trip is home.
 * - Explore (flavor pass): every trip explores a named place on the island (rules/tripPlaces.ts), the next one in this
 *   person's fixed order that the world has; a bag packs only once trips are shown (`isUnlocked('trips')`).
 * - Little Sprouts: nothing is read from or written to this store while a child session is active or on
 *   /little-sprouts.
 *
 * Top: pure transitions (tests/unit/expeditions.test.ts, tests/unit/trips.test.ts). Bottom: `installExpeditions()`,
 * called once from main.tsx. Listeners only move the state machine; the cards in features/home present it.
 */
import { gameEvents } from '@/game/core/events';
import { isBedtime } from '@/game/rules/care';
import {
  dreamStoryFor,
  earnsKeepsake,
  nextKeepsakeId,
  normalizeWorld,
  takenStoryIds,
  tripStoryFor,
  type ExpeditionStory,
} from '@/game/rules/expeditionStories';
import { create } from 'zustand';
import { useStage } from '@/game/scene/stageStore';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import { usePresence } from '@/game/services/presence';
import { todayKey } from '@/game/services/progression';
import { storyWithText } from '@/game/services/storyText';
import { currentSeason } from '@/game/world/seasons';
// explore: where each trip goes on the island, and the disclosure gate for packing (shared contract 1)
import { placeExists, placeWorld, tripPlaceFor } from '@/game/rules/tripPlaces';
import { isletsArrived } from '@/game/rules/islets';
import { isUnlocked } from '@/features/disclosure/unlocks';
import {
  HISTORY_LIMIT,
  useExpeditions,
  type Expedition,
  type ExpeditionData,
} from '@/stores/expeditionStore';
import { usePet } from '@/stores/petStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { addDays, localHour, type DateKey } from '@/utils/time';

/* ------------------------------------------------------------------ constants */

/** A trip is home on the next open at least this long after it set off (or on any later day). */
export const RETURN_AFTER_MS = 4 * 60 * 60 * 1000;
/** A tuck-in from this hour… */
export const NIGHT_FROM_HOUR = 18;
/** …until this hour (or inside the bedtime window from Settings) starts a dream. Morning starts here too. */
export const MORNING_FROM_HOUR = 5;
/** Leaving Home counts once the app has been off Home this long (route changes pass through 'hidden'). */
export const LEAVE_HOME_SETTLE_MS = 400;
/** The hatch's own Sunbeam ray (OnboardingFlow): a head start that never packs a bag by itself. */
export const HATCH_STEP_KEY = 'hatch:first-step';
/** The first this many told stories open by themselves; after that a story waits in the mailbox. */
export const AUTO_OPEN_STORIES = 7;

/* ------------------------------------------------------------------ pure core */

export type ExpeditionPhase = 'packed' | 'away' | 'home' | 'told';

export interface SleepWindow {
  bedtimeHour: number;
  wakeHour: number;
}

export interface Clock {
  now: number;
  today: DateKey;
  /** Local hour 0..24 in the user's time zone. */
  hour: number;
  sleep: SleepWindow;
}

export function phaseOf(e: Expedition): ExpeditionPhase {
  if (e.toldAt !== null) return 'told';
  if (e.returnedAt !== null) return 'home';
  if (e.departedAt !== null) return 'away';
  return 'packed';
}

/** "At night" for a tuck-in: the evening and small hours, or inside the user's bedtime window. */
export function isNight(hour: number, sleep: SleepWindow): boolean {
  return hour >= NIGHT_FROM_HOUR || hour < MORNING_FROM_HOUR || isBedtime(hour, sleep.bedtimeHour, sleep.wakeHour);
}

/** "Morning" for a dream's return: past the small hours and outside the bedtime window. */
export function isMorningOrLater(hour: number, sleep: SleepWindow): boolean {
  return hour >= MORNING_FROM_HOUR && !isBedtime(hour, sleep.bedtimeHour, sleep.wakeHour);
}

/** True when nothing is packed or away, so a new trip or dream may start. */
export const canStart = (d: ExpeditionData): boolean => d.current === null;

const everyExpedition = (d: ExpeditionData): Expedition[] => [...(d.current ? [d.current] : []), ...d.stories, ...d.history];

export interface TripInput {
  /** The postcard riding along: null until the day's Sunbeam fills (`attachPostcard`). */
  postcardId?: string | null;
  /** The step's day. */
  dateKey: DateKey;
  /** The companion's world (environment id) right now. */
  world: string;
  /** The season on that day (world/seasons.ts): only 'winter' changes the story (every other winter trip). */
  season?: string;
  /** Places the companion knows (environment ids): an exhausted world borrows an untold story from one of them. */
  places?: readonly string[];
  /** Explore: this person's deck seed (the order of island places) and how many islets have arrived. */
  seed?: string;
  islets?: number;
}

/** Steps that pack a day's bag: every Sunbeam step of the day except the hatch's head start. */
export function tripSteps(keys: readonly string[]): number {
  let n = 0;
  for (const k of keys) if (k !== HATCH_STEP_KEY) n += 1;
  return n;
}

/**
 * The day's first step packs a little bag — unless a trip or dream is already packed or away (one at a time). A
 * story waiting in the mailbox never blocks it.
 */
export function packTrip(d: ExpeditionData, input: TripInput, now: number): ExpeditionData {
  if (!canStart(d)) return d;
  // One trip per day, however often a step is heard.
  if (everyExpedition(d).some((e) => e.kind === 'trip' && e.dateKey === input.dateKey)) return d;
  const home = normalizeWorld(input.world);
  const tripNumber = d.tripsTaken + 1;
  // Untold stories first (nothing repeats until a world is exhausted), every other winter trip a winter story, and an
  // exhausted world can borrow an untold story from another known place: then the trip goes there (stories batch).
  const story = tripStoryFor(home, d.tripsByWorld[home] ?? 0, { season: input.season, taken: takenStoryIds(d), places: input.places });
  const world = story.world ?? home;
  const earlierThere = d.tripsByWorld[world] ?? 0;
  const keepsakeId = earnsKeepsake(tripNumber) ? nextKeepsakeId(d.keepsakes.map((k) => k.id), world) : null;
  // explore: the place on the island, judged by the island as it stands now (the companion's own world)
  const place = tripPlaceFor(input.seed ?? '', tripNumber, placeWorld(input.world, input.islets ?? 0));
  const current: Expedition = {
    id: `trip-${input.dateKey}-${tripNumber}`,
    kind: 'trip',
    world,
    place,
    storyId: story.id,
    postcardId: input.postcardId ?? null,
    keepsakeId,
    tripNumber,
    dateKey: input.dateKey,
    packedAt: now,
    departedAt: null,
    departedDay: null,
    returnedAt: null,
    toldAt: null,
  };
  return { ...d, current, tripsTaken: tripNumber, tripsByWorld: { ...d.tripsByWorld, [world]: earlierThere + 1 } };
}

/**
 * The day's only step was undone before its bag set off: the bag quietly un-packs (its trip number and story go
 * back, so the next step packs the very same bag). Once it has set off, nothing is taken back.
 */
export function unpackTrip(d: ExpeditionData, dateKey: DateKey): ExpeditionData {
  const c = d.current;
  if (!c || c.kind !== 'trip' || c.dateKey !== dateKey || c.departedAt !== null) return d;
  const tripsByWorld = { ...d.tripsByWorld };
  const left = (tripsByWorld[c.world] ?? 1) - 1;
  if (left > 0) tripsByWorld[c.world] = left;
  else delete tripsByWorld[c.world];
  const tripsTaken = c.tripNumber !== null && c.tripNumber === d.tripsTaken ? d.tripsTaken - 1 : d.tripsTaken;
  return { ...d, current: null, tripsTaken, tripsByWorld };
}

/**
 * A full Sunbeam: its postcard rides along in that day's packed or away bag (to be revealed with the story). No bag
 * for the day, or one that already carries a postcard (saves made before v2): nothing changes, and the classic
 * postcard card shows it instead.
 */
export function attachPostcard(d: ExpeditionData, dateKey: DateKey, postcardId: string): ExpeditionData {
  const c = d.current;
  if (!c || c.kind !== 'trip' || c.dateKey !== dateKey || c.postcardId !== null) return d;
  return { ...d, current: { ...c, postcardId } };
}

/** Is this postcard riding in that day's packed or away bag? (Then the bag reveals it, not the classic card.) */
export function postcardRides(d: Pick<ExpeditionData, 'current'>, dateKey: DateKey, postcardId: string): boolean {
  const c = d.current;
  return !!c && c.kind === 'trip' && c.dateKey === dateKey && c.postcardId === postcardId;
}

/**
 * The companion moved to another world before its bag set off (an evolution moves it into the place made for its
 * new form in the same moment the Sunbeam fills): the trip explores the new home instead. Its island place stays,
 * unless the new world doesn't have it (no trees in a realm): then the next place in the order that it has.
 */
export function retargetTrip(d: ExpeditionData, world: string, explore: { seed?: string; islets?: number } = {}): ExpeditionData {
  const c = d.current;
  if (!c || c.kind !== 'trip' || c.departedAt !== null) return d;
  const to = normalizeWorld(world);
  const there = placeWorld(world, explore.islets ?? 0);
  const place = c.place && !placeExists(c.place, there) ? tripPlaceFor(explore.seed ?? '', c.tripNumber ?? 1, there) : c.place;
  if (to === c.world) return place === c.place ? d : { ...d, current: { ...c, place } };
  const tripsByWorld = { ...d.tripsByWorld };
  const left = (tripsByWorld[c.world] ?? 1) - 1;
  if (left > 0) tripsByWorld[c.world] = left;
  else delete tripsByWorld[c.world];
  const earlierThere = tripsByWorld[to] ?? 0;
  tripsByWorld[to] = earlierThere + 1;
  const keepsakeId = c.keepsakeId ? nextKeepsakeId(d.keepsakes.map((k) => k.id), to) : null;
  const storyId = tripStoryFor(to, earlierThere, { taken: takenStoryIds({ ...d, current: null }) }).id;
  return { ...d, current: { ...c, world: to, storyId, keepsakeId, ...(c.place ? { place } : {}) }, tripsByWorld };
}

/** A tuck-in at night starts a dream, which sets off straight away (no postcard, no keepsake). */
export function startDream(d: ExpeditionData, world: string, clock: Clock): ExpeditionData {
  if (!canStart(d) || !isNight(clock.hour, clock.sleep)) return d;
  const n = d.dreamsDreamt + 1;
  const story = dreamStoryFor(d.dreamsDreamt, { taken: takenStoryIds(d) });
  const current: Expedition = {
    id: `dream-${clock.today}-${n}`,
    kind: 'dream',
    world: normalizeWorld(world),
    storyId: story.id,
    postcardId: null,
    keepsakeId: null,
    tripNumber: null,
    dateKey: clock.today,
    packedAt: clock.now,
    departedAt: clock.now,
    departedDay: clock.today,
    returnedAt: null,
    toldAt: null,
    // An evening tuck-in dreams until tomorrow morning; one in the small hours wakes this morning.
    wakeDay: clock.hour < MORNING_FROM_HOUR ? clock.today : addDays(clock.today, 1),
  };
  return { ...d, current, dreamsDreamt: n };
}

/** The app was hidden or Home was left: a packed bag sets off. */
export function depart(d: ExpeditionData, clock: Pick<Clock, 'now' | 'today'>): ExpeditionData {
  const c = d.current;
  if (!c || c.departedAt !== null) return d;
  return { ...d, current: { ...c, departedAt: clock.now, departedDay: clock.today } };
}

/** On a fresh page load a bag still marked "packed" left when the app closed: count it from when it packed. */
export function departLeftover(d: ExpeditionData): ExpeditionData {
  const c = d.current;
  if (!c || c.departedAt !== null) return d;
  return { ...d, current: { ...c, departedAt: c.packedAt, departedDay: c.dateKey } };
}

/**
 * A bag still packed from an earlier day (the app stayed open on Home across midnight, so it never saw a hidden
 * event): it set off when it packed, so a new day brings it home and today's bag can pack.
 */
export function settleStaleTrip(d: ExpeditionData, clock: Pick<Clock, 'today'>): ExpeditionData {
  const c = d.current;
  if (!c || c.departedAt !== null || c.dateKey === clock.today) return d;
  return departLeftover(d);
}

/**
 * Is it home on an open at `clock`? 4+ hours after it set off, or any other day (a clock that jumped far
 * backwards counts too, so nothing can get stuck). A dream also waits for the morning.
 */
export function isDueHome(e: Expedition, clock: Clock): boolean {
  if (e.departedAt === null || e.returnedAt !== null) return false;
  const elapsed = clock.now - e.departedAt;
  const later = elapsed >= RETURN_AFTER_MS || elapsed <= -RETURN_AFTER_MS || clock.today !== (e.departedDay ?? e.dateKey);
  if (!later) return false;
  if (e.kind !== 'dream') return true;
  // A dream waits for the morning after its night (audit: a late bedtime brought it home the same evening).
  const wake = e.wakeDay ?? addDays(e.departedDay ?? e.dateKey, 1);
  return clock.today >= wake && isMorningOrLater(clock.hour, clock.sleep);
}

/** The app opened (or came back into view, or Home was reached): a trip that's due is home with its story. */
export function comeHome(d: ExpeditionData, clock: Clock): ExpeditionData {
  const c = d.current;
  if (!c || !isDueHome(c, clock)) return d;
  const home: Expedition = { ...c, returnedAt: clock.now };
  const keepsakes = c.keepsakeId
    ? [...d.keepsakes, { id: c.keepsakeId, expeditionId: c.id, world: c.world, at: clock.now, dateKey: clock.today }]
    : d.keepsakes;
  return { ...d, current: null, stories: [...d.stories, home], keepsakes };
}

/** "Read later": the story stays in the mailbox, not told, and stops opening by itself. Nothing else changes. */
export function readLater(d: ExpeditionData, id: string, now: number): ExpeditionData {
  const i = d.stories.findIndex((s) => s.id === id);
  if (i < 0 || d.stories[i]!.readLaterAt) return d;
  const stories = d.stories.slice();
  stories[i] = { ...stories[i]!, readLaterAt: now };
  return { ...d, stories };
}

/**
 * A story opens by itself (a calm moment on Home) only among the first AUTO_OPEN_STORIES told, and never after
 * "Read later"; every other story waits in the mailbox until it's asked for.
 */
export function opensByItself(d: Pick<ExpeditionData, 'history'>, e: Pick<Expedition, 'readLaterAt'>): boolean {
  return !e.readLaterAt && d.history.length < AUTO_OPEN_STORIES;
}

/** A story told before (every story of its world has been told once): its card shrinks to one short page. */
export function isRepeat(d: Pick<ExpeditionData, 'storiesSeen'>, e: Pick<Expedition, 'storyId'>): boolean {
  return d.storiesSeen.includes(e.storyId);
}

/** The story was told (finished or closed): it moves to history and its story id is remembered. */
export function tellStory(d: ExpeditionData, id: string, now: number): ExpeditionData {
  const e = d.stories.find((s) => s.id === id);
  if (!e) return d;
  const told: Expedition = { ...e, toldAt: now };
  return {
    ...d,
    stories: d.stories.filter((s) => s.id !== id),
    history: [...d.history, told].slice(-HISTORY_LIMIT),
    storiesSeen: d.storiesSeen.includes(e.storyId) ? d.storiesSeen : [...d.storiesSeen, e.storyId],
  };
}

/**
 * The story an expedition tells, with its words (falls back gracefully for ids from a newer version).
 * Stories batch: the words load in their own chunk, so this is null until they're here; React screens use
 * `useStory` (services/storyText.ts) to re-render when they land.
 */
export function storyFor(e: Pick<Expedition, 'kind' | 'world' | 'storyId'>): ExpeditionStory | null {
  return storyWithText(e);
}

/**
 * When a bag that sets off at local hour `hour` is home on a later visit: RETURN_AFTER_MS later, or on the next
 * day (so a bag packed in the evening or the small hours is home by morning). The packing card says it in words.
 */
export type ReturnBand = 'lunch' | 'afternoon' | 'evening' | 'morning';

export function returnBand(hour: number): ReturnBand {
  if (hour < MORNING_FROM_HOUR) return 'morning';
  const back = hour + RETURN_AFTER_MS / 3_600_000;
  if (back <= 12) return 'lunch';
  if (back <= 17) return 'afternoon';
  if (back <= 21) return 'evening';
  return 'morning';
}

/** Where the trip for a day is: 'packed' (packed or away), 'home' (back, told or not), or null (none). */
export function sunbeamTripStatus(d: ExpeditionData, dateKey: DateKey): 'packed' | 'home' | null {
  if (d.current?.kind === 'trip' && d.current.dateKey === dateKey) return 'packed';
  if ([...d.stories, ...d.history].some((e) => e.kind === 'trip' && e.dateKey === dateKey)) return 'home';
  return null;
}

/* ----------------------------------------------------------- app-facing API */

/** Store view of `sunbeamTripStatus` (the packing card asks this before it shows). */
export function tripStatusForSunbeam(dateKey: DateKey): 'packed' | 'home' | null {
  return sunbeamTripStatus(useExpeditions.getState(), dateKey);
}

/** The return card was finished or closed. */
export function finishStory(id: string, now: number = Date.now()): void {
  try {
    useExpeditions.getState().apply((d) => tellStory(d, id, now));
  } catch (err) {
    if (import.meta.env.DEV) console.warn('[expeditions] could not save the told story', err);
  }
}

/** "Read later" on a story card: it stays in the mailbox. */
export function readStoryLater(id: string, now: number = Date.now()): void {
  try {
    useExpeditions.getState().apply((d) => readLater(d, id, now));
  } catch (err) {
    if (import.meta.env.DEV) console.warn('[expeditions] could not save "read later"', err);
  }
}

/** A request for the waiting story (session only): the Today notice's "Read it" or a tap on the island's mailbox. */
export const useStoryRequest = create<{ id: string | null; n: number }>(() => ({ id: null, n: 0 }));

/** Open the oldest story in the mailbox. False when nothing is waiting (the 3D mailbox just wiggles). */
export function openMailbox(): boolean {
  const waiting = useExpeditions.getState().stories[0];
  if (!waiting || littleSproutsActive(window.location.pathname)) return false;
  useStoryRequest.setState((s) => ({ id: waiting.id, n: s.n + 1 }));
  return true;
}

/* ------------------------------------------------------- listeners (runtime) */

export interface ExpeditionOptions {
  now?: () => Date;
  pathname?: () => string;
  visible?: () => boolean;
  leaveHomeSettleMs?: number;
}

interface Runtime {
  uninstall: () => void;
}

let runtime: Runtime | null = null;

/**
 * Start the listeners once (main.tsx). Safe to call again (returns the same uninstall).
 * Options exist for tests; the app uses the defaults.
 */
export function installExpeditions(options: ExpeditionOptions = {}): () => void {
  if (runtime) return runtime.uninstall;
  const opts: Required<ExpeditionOptions> = {
    now: options.now ?? (() => new Date()),
    pathname: options.pathname ?? (() => window.location.pathname),
    visible: options.visible ?? (() => document.visibilityState === 'visible'),
    leaveHomeSettleMs: options.leaveHomeSettleMs ?? LEAVE_HOME_SETTLE_MS,
  };
  const offs: (() => void)[] = [];
  const rt: Runtime = {
    uninstall: () => {
      for (const off of offs) off();
      if (runtime === rt) runtime = null;
    },
  };
  runtime = rt;

  const clock = (): Clock => {
    const date = opts.now();
    const s = useSettings.getState();
    return {
      now: date.getTime(),
      today: todayKey(date),
      hour: localHour(date, s.timeZone),
      sleep: { bedtimeHour: s.bedtimeHour, wakeHour: s.wakeHour },
    };
  };

  /** The single write path: never in Little Sprouts, never throws (a full or blocked storage just skips). */
  const write = (fn: (d: ExpeditionData, c: Clock) => ExpeditionData) => {
    try {
      if (littleSproutsActive(opts.pathname())) return;
      const c = clock();
      useExpeditions.getState().apply((d) => fn(d, c));
    } catch (err) {
      if (import.meta.env.DEV) console.warn('[expeditions] update skipped', err);
    }
  };
  const open = () => write((d, c) => comeHome(settleStaleTrip(d, c), c));
  const leave = () => write(depart);
  // explore: the island places this person's trips go to (their deck seed, and islets once one has arrived)
  const explore = (c: Clock) => {
    const p = useProgress.getState();
    return { seed: p.deckSeed, islets: isletsArrived(p.stage, p.showedUpDays, c.today) };
  };
  // A bag un-packed by an undo remembers the postcard it carried, so the same day's next step packs it again with
  // the postcard still riding along (this session only; otherwise the postcard simply waits in the album).
  let unpacked: { dateKey: DateKey; postcardId: string } | null = null;

  offs.push(
    // A step was added or undone (D-048's signal, read from the day's Sunbeam ledger): the day's first step packs
    // its bag (a bag or dream still out from an earlier day comes home first if it's due); undoing the day's only step
    // before it sets off un-packs it.
    gameEvents.on('sunbeam:progress', ({ dateKey }) =>
      write((d, c) => {
        if (dateKey !== c.today) return d;
        const steps = tripSteps(useProgress.getState().sunbeam[dateKey]?.keys ?? []);
        if (steps === 0) {
          const riding = d.current?.kind === 'trip' && d.current.dateKey === dateKey ? d.current.postcardId : null;
          const next = unpackTrip(d, dateKey);
          if (next !== d && riding) unpacked = { dateKey, postcardId: riding };
          return next;
        }
        const postcardId = unpacked?.dateKey === dateKey ? unpacked.postcardId : null;
        const earlier = d.current !== null && d.current.dateKey !== c.today ? comeHome(settleStaleTrip(d, c), c) : d;
        // explore: no bag packs until trips are shown (shell's disclosure; a bag already out still comes home)
        if (!isUnlocked('trips')) return earlier;
        const pet = usePet.getState();
        const next = packTrip(earlier, { dateKey, world: pet.environment, postcardId, season: currentSeason(new Date(c.now)), places: pet.owned, ...explore(c) }, c.now);
        if (next.current?.dateKey === dateKey && next.current !== d.current) unpacked = null;
        return next;
      }),
    ),
    // A full Sunbeam: its postcard rides along in today's bag when there is one (else the classic card shows it).
    gameEvents.on('sunbeam:full', ({ dateKey, postcardId }) => write((d) => attachPostcard(d, dateKey, postcardId))),
    gameEvents.on('care:done', ({ action }) => {
      if (action === 'tuck') write((d, c) => startDream(d, usePet.getState().environment, c));
    }),
    // A new world before the bag sets off (an evolution's new home): the trip goes there.
    usePet.subscribe((s, prev) => {
      if (s.environment !== prev.environment) write((d, c) => retargetTrip(d, s.environment, explore(c)));
    }),
    // A new day while the app is open (lifecycle.ts): a bag left packed across midnight comes home.
    usePresence.subscribe((s, prev) => {
      if (s.wake !== prev.wake && opts.visible()) open();
    }),
  );

  // Leaving Home sets a packed bag off; reaching Home counts as an open.
  let leaveTimer: ReturnType<typeof setTimeout> | null = null;
  const cancelLeave = () => {
    if (leaveTimer !== null) clearTimeout(leaveTimer);
    leaveTimer = null;
  };
  offs.push(
    useStage.subscribe((s, prev) => {
      if (s.view === prev.view) return;
      if (s.view === 'home') {
        cancelLeave();
        open();
        return;
      }
      if (prev.view !== 'home') return;
      cancelLeave();
      // Route changes pass through 'hidden' (and React's StrictMode remounts Home): only a settled exit counts.
      leaveTimer = setTimeout(() => {
        leaveTimer = null;
        if (useStage.getState().view !== 'home') leave();
      }, opts.leaveHomeSettleMs);
    }),
    cancelLeave,
  );

  // App hidden → the bag sets off; app shown again → anything due is home.
  const onVisibility = () => (opts.visible() ? open() : leave());
  document.addEventListener('visibilitychange', onVisibility);
  offs.push(() => document.removeEventListener('visibilitychange', onVisibility));
  window.addEventListener('pagehide', leave);
  offs.push(() => window.removeEventListener('pagehide', leave));

  // Another tab's writes (and erases) are handled for every store in stores/crossTab.ts.

  // This page load is an open: a bag left packed by an earlier session has set off; anything due is home.
  write((d, c) => (opts.visible() ? comeHome(departLeftover(d), c) : departLeftover(d)));

  if (import.meta.env.DEV) {
    // Dev-only QA (never in production builds): bring the bag (or dream) home now, as if RETURN_AFTER_MS had passed.
    (window as unknown as Record<string, unknown>).__TC_TRIPS__ = {
      home: () => write((d, c) => comeHome(departLeftover(d), { ...c, now: c.now + RETURN_AFTER_MS, today: addDays(c.today, 1), hour: 9 })),
      state: () => useExpeditions.getState(),
    };
  }
  return rt.uninstall;
}
