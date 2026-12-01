/**
 * Little Expeditions — time away brings a gift, never a loss.
 *
 * State machine (one expedition at a time; nothing ever expires or is taken away):
 *
 *   (free) ──'sunbeam:full'──▶ PACKED ──app hidden / page hidden / Home left──▶ AWAY
 *   (free) ──tuck-in at night──────────────────────────────────────────────────▶ AWAY (a dream sets off at once)
 *   AWAY ──next open: 4+ hours later or a new day (a dream also waits for morning)──▶ HOME (story waiting)
 *   HOME ──story told (finished or closed)──▶ TOLD (kept in history)
 *
 * - While a trip or dream is PACKED or AWAY, nothing new starts. The Sunbeam postcard is never held back:
 *   when no trip could pack, the classic postcard card shows it right away (see CelebrationLayer).
 * - The companion is always home when the app opens: AWAY has no visible state, penalty or countdown.
 * - A trip packed in an earlier page session (the app closed without a hidden event) counts as having set off
 *   when it was packed. A packed trip follows the companion to a new world (an evolution's new home).
 * - Keepsakes ride home with every KEEPSAKE_EVERY-th trip and land on the shelf the moment the trip is home.
 * - Little Sprouts: nothing is read from or written to this store while a child session is active or on
 *   /little-sprouts.
 *
 * Top: pure transitions (tests/unit/expeditions.test.ts). Bottom: `installExpeditions()`, called once from
 * main.tsx. Listeners only move the state machine; the cards in features/home present it.
 */
import { gameEvents } from '@/game/core/events';
import { isBedtime } from '@/game/rules/care';
import {
  dreamStoryFor,
  earnsKeepsake,
  nextKeepsakeId,
  normalizeWorld,
  tripStoryFor,
  type ExpeditionStory,
} from '@/game/rules/expeditionStories';
import { useStage } from '@/game/scene/stageStore';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import { todayKey } from '@/game/services/progression';
import { storyWithText } from '@/game/services/storyText';
import {
  HISTORY_LIMIT,
  useExpeditions,
  type Expedition,
  type ExpeditionData,
} from '@/stores/expeditionStore';
import { usePet } from '@/stores/petStore';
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
  postcardId: string;
  /** The Sunbeam day. */
  dateKey: DateKey;
  /** The companion's world (environment id) right now. */
  world: string;
}

/** A full Sunbeam packs a little bag — unless a trip or dream is already packed or away (one at a time). */
export function packTrip(d: ExpeditionData, input: TripInput, now: number): ExpeditionData {
  if (!canStart(d)) return d;
  // One trip per Sunbeam day, however often the event is heard.
  if (everyExpedition(d).some((e) => e.kind === 'trip' && e.dateKey === input.dateKey)) return d;
  const world = normalizeWorld(input.world);
  const tripNumber = d.tripsTaken + 1;
  const earlierThere = d.tripsByWorld[world] ?? 0;
  const story = tripStoryFor(world, earlierThere);
  const keepsakeId = earnsKeepsake(tripNumber) ? nextKeepsakeId(d.keepsakes.map((k) => k.id), world) : null;
  const current: Expedition = {
    id: `trip-${input.dateKey}-${tripNumber}`,
    kind: 'trip',
    world,
    storyId: story.id,
    postcardId: input.postcardId,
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
 * The companion moved to another world before its bag set off (an evolution moves it into the place made for its
 * new form in the same moment the Sunbeam fills): the trip explores the new home instead.
 */
export function retargetTrip(d: ExpeditionData, world: string): ExpeditionData {
  const c = d.current;
  if (!c || c.kind !== 'trip' || c.departedAt !== null) return d;
  const to = normalizeWorld(world);
  if (to === c.world) return d;
  const tripsByWorld = { ...d.tripsByWorld };
  const left = (tripsByWorld[c.world] ?? 1) - 1;
  if (left > 0) tripsByWorld[c.world] = left;
  else delete tripsByWorld[c.world];
  const earlierThere = tripsByWorld[to] ?? 0;
  tripsByWorld[to] = earlierThere + 1;
  const keepsakeId = c.keepsakeId ? nextKeepsakeId(d.keepsakes.map((k) => k.id), to) : null;
  return { ...d, current: { ...c, world: to, storyId: tripStoryFor(to, earlierThere).id, keepsakeId }, tripsByWorld };
}

/** A tuck-in at night starts a dream, which sets off straight away (no postcard, no keepsake). */
export function startDream(d: ExpeditionData, world: string, clock: Clock): ExpeditionData {
  if (!canStart(d) || !isNight(clock.hour, clock.sleep)) return d;
  const n = d.dreamsDreamt + 1;
  const story = dreamStoryFor(d.dreamsDreamt);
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

/** Where the trip for a Sunbeam day is: 'packed' (packed or away), 'home' (back, told or not), or null (none). */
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
  const open = () => write(comeHome);
  const leave = () => write(depart);

  offs.push(
    gameEvents.on('sunbeam:full', ({ dateKey, postcardId }) =>
      write((d, c) => packTrip(d, { postcardId, dateKey, world: usePet.getState().environment }, c.now)),
    ),
    gameEvents.on('care:done', ({ action }) => {
      if (action === 'tuck') write((d, c) => startDream(d, usePet.getState().environment, c));
    }),
    // A new world before the bag sets off (an evolution's new home): the trip goes there.
    usePet.subscribe((s, prev) => {
      if (s.environment !== prev.environment) write((d) => retargetTrip(d, s.environment));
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
  return rt.uninstall;
}
