/**
 * Explore (flavor pass): trips explore a named place on the island. A fixed order of places per person (seeded, no
 * randomness at packing; an undone bag packs again for the same place), only places this world has (no meadow trees
 * in the realms, no cottage where it doesn't stand, islets once one has arrived), a move to another world keeps the
 * place when it can; packing waits for `isUnlocked('trips')`; saved shape v3 (a v2 save loads, an unknown place is
 * dropped); and every new line keeps the copy rules (no guilt, no "adventure"/"journey"/far-off framing, no other
 * product's words, Mallow's voice).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXPEDITION_COPY } from '@/game/rules/expeditionStories';
import { FIND_AREAS, FIND_COPY, FINDS, SEED_GROWN } from '@/game/rules/finds';
import { firstIsletArrived, placeExists, placeOrder, placeWorld, TRIP_PLACE_IDS, TRIP_PLACES, tripPlaceById, tripPlaceFor, type TripPlaceId } from '@/game/rules/tripPlaces';
import { isletsArrived } from '@/game/rules/islets';
import { comeHome, depart, installExpeditions, packTrip, retargetTrip, startDream, unpackTrip, type Clock } from '@/game/services/expeditions';
import { completeHabit, undoHabit } from '@/game/services/habitService';
import { gameEvents } from '@/game/core/events';
import { TRIP_COPY } from '@/features/home/lines/trips';
import { emptyExpeditions, EXPEDITIONS_PERSIST, normalizeExpeditions, useExpeditions } from '@/stores/expeditionStore';
import { useHabits } from '@/stores/habitStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { useStage } from '@/game/scene/stageStore';

// The disclosure contract (shared contract 1): shell decides when trips show; here a switch.
const gate = vi.hoisted(() => ({ trips: true }));
vi.mock('@/features/disclosure/unlocks', () => ({
  isUnlocked: (key: string) => (key === 'trips' ? gate.trips : true),
  useUnlocked: (key: string) => (key === 'trips' ? gate.trips : true),
}));

const DAY = '2026-03-10';
const at = (iso: string): Clock => {
  const d = new Date(iso);
  return { now: d.getTime(), today: iso.slice(0, 10), hour: d.getUTCHours(), sleep: { bedtimeHour: 22, wakeHour: 7 } };
};
const MEADOW = placeWorld('env-meadow');

describe('places: where trips go', () => {
  it('are 10–14 real places, each with its words and badge', () => {
    expect(TRIP_PLACES.length).toBeGreaterThanOrEqual(10);
    expect(TRIP_PLACES.length).toBeLessThanOrEqual(14);
    expect(new Set(TRIP_PLACE_IDS).size).toBe(TRIP_PLACES.length);
    for (const p of TRIP_PLACES) {
      expect(p.to, p.id).toMatch(/^(to|under|behind) /);
      expect(p.label[0], p.id).toBe(p.label[0]!.toUpperCase());
      expect(tripPlaceById(p.id)).toBe(p);
    }
    expect(tripPlaceById('the-moon')).toBeUndefined();
  });

  it('come in a fixed order per person: every place once, the same every time, different between people', () => {
    const a = placeOrder('seed-a');
    expect([...a].sort()).toEqual([...TRIP_PLACE_IDS].sort());
    expect(placeOrder('seed-a')).toEqual(a);
    expect(['seed-b', 'seed-c', 'k3j2h1'].map(placeOrder).some((o) => o.join() !== a.join())).toBe(true);
  });

  it('come round in turn in one world: no place twice before the others', () => {
    const n = TRIP_PLACES.filter((p) => placeExists(p.id, MEADOW)).length;
    const first = Array.from({ length: n }, (_, i) => tripPlaceFor('seed-a', i + 1, MEADOW));
    expect(new Set(first).size).toBe(n);
    expect(tripPlaceFor('seed-a', n + 1, MEADOW)).toBe(first[0]);
    // no randomness: the same trip number is the same place
    expect(tripPlaceFor('seed-a', 7, MEADOW)).toBe(tripPlaceFor('seed-a', 7, MEADOW));
  });

  it('are only the places a world has', () => {
    const realm = placeWorld('env-blossom');
    expect(realm).toEqual({ trees: false, cottage: true, islets: false });
    expect(placeWorld('env-starbloom')).toEqual({ trees: false, cottage: false, islets: false });
    expect(placeWorld('env-greenhouse')).toEqual({ trees: true, cottage: false, islets: false });
    expect(placeWorld('env-prism', 2).islets).toBe(true);
    for (let n = 1; n <= 30; n += 1) {
      expect(['big-tree', 'blossom-tree']).not.toContain(tripPlaceFor('s', n, realm));
      expect(['cottage', 'big-tree', 'blossom-tree', 'islets']).not.toContain(tripPlaceFor('s', n, placeWorld('env-prism')));
      expect(tripPlaceFor('s', n, MEADOW)).not.toBe('islets');
    }
    const withIslets = Array.from({ length: TRIP_PLACES.length }, (_, i) => tripPlaceFor('s', i + 1, placeWorld('env-prism', 1)));
    expect(withIslets).toContain('islets');
  });
});

describe('places: islets', () => {
  it('“an islet has arrived” agrees with the islet rules (kept out of the first load)', () => {
    const days = Array.from({ length: 80 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));
    // (arc: islets keep their own schedule in days showed up, at any form)
    for (const n of [0, 59, 60, 61, 80]) {
      for (const today of [days[59] ?? '2026-03-01', '2026-06-01']) {
        expect(firstIsletArrived(days.slice(0, n), today), `${n} ${today}`).toBe(isletsArrived(days.slice(0, n), today) > 0);
      }
    }
  });
});

describe('places: on the trip', () => {
  const pack = (d = emptyExpeditions(), world = 'env-meadow', seed = 'seed-a') =>
    packTrip(d, { dateKey: DAY, world, seed, islets: 0 }, at(`${DAY}T09:00:00Z`).now);

  it('a packed bag carries its place; an undone bag packs again for the very same place', () => {
    const packed = pack();
    expect(packed.current?.place).toBe(tripPlaceFor('seed-a', 1, MEADOW));
    const undone = unpackTrip(packed, DAY);
    expect(pack(undone).current?.place).toBe(packed.current!.place);
    // the place stays with the trip home and into the mailbox
    const home = comeHome(depart(packed, at(`${DAY}T10:00:00Z`)), at(`${DAY}T15:00:00Z`));
    expect(home.stories[0]?.place).toBe(packed.current!.place);
  });

  it('moving to another world before it sets off keeps the place, unless that world has no such place', () => {
    // find a seed whose first place needs the meadow's trees
    const seed = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'].find((s) => ['big-tree', 'blossom-tree'].includes(tripPlaceFor(s, 1, MEADOW)))!;
    const packed = pack(emptyExpeditions(), 'env-meadow', seed);
    const tree = packed.current!.place as TripPlaceId;
    const moved = retargetTrip(packed, 'env-blossom', { seed });
    expect(moved.current?.world).toBe('env-blossom');
    expect(moved.current?.place).not.toBe(tree);
    expect(placeExists(moved.current!.place!, placeWorld('env-blossom'))).toBe(true);
    // a place that exists there stays
    const keep = packTrip(emptyExpeditions(), { dateKey: DAY, world: 'env-meadow', seed: 'x', islets: 0 }, 0);
    const p = keep.current!.place!;
    if (placeExists(p, placeWorld('env-woodland'))) expect(retargetTrip(keep, 'env-woodland', { seed: 'x' }).current?.place).toBe(p);
  });

  it('a dream has no place', () => {
    const dream = startDream(emptyExpeditions(), 'env-meadow', { ...at(`${DAY}T22:30:00Z`), hour: 22.5 });
    expect(dream.current?.kind).toBe('dream');
    expect(dream.current).not.toHaveProperty('place');
  });
});

describe('places: the gate (shared contract 1)', () => {
  let uninstall: (() => void) | null = null;
  const clock = new Date(`${DAY}T09:00:00Z`);

  beforeEach(() => {
    gameEvents.clear();
    useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
    useProgress.getState().reset();
    useHabits.getState().reset();
    useProfile.getState().reset();
    usePet.getState().reset();
    useExpeditions.getState().reset();
    useStage.setState({ view: 'hidden', cinematic: null, queued: [] });
    useProgress.getState().hatch();
    useProgress.setState({ deckSeed: 'gate-seed' });
    uninstall = installExpeditions({ now: () => clock, pathname: () => '/', visible: () => true });
  });
  afterEach(() => {
    uninstall?.();
    uninstall = null;
    gate.trips = true;
  });

  const habit = () =>
    useHabits.getState().addHabit({ title: 'Drink water', emoji: '💧', category: 'hydration', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' } });

  it('no bag packs before trips are shown; once they are, the next step packs one (for this person’s place)', () => {
    gate.trips = false;
    const a = habit();
    completeHabit(a.id, { now: clock });
    expect(useExpeditions.getState().current).toBeNull();
    expect(useExpeditions.getState().tripsTaken).toBe(0);
    undoHabit(a.id, { now: clock });
    gate.trips = true;
    completeHabit(a.id, { now: clock });
    expect(useExpeditions.getState().current).toMatchObject({ kind: 'trip', place: tripPlaceFor('gate-seed', 1, MEADOW) });
  });
});

describe('places: saved shape v3', () => {
  it('loads a v2 save (6699d8a) unchanged — its trips have no place — and keeps known places only', () => {
    expect(EXPEDITIONS_PERSIST.version).toBe(3);
    const trip = { id: 'trip-2026-12-01-1', kind: 'trip', world: 'env-meadow', storyId: 'trip-meadow-kite', postcardId: null, keepsakeId: null, tripNumber: 1, dateKey: '2026-12-01', packedAt: 1, departedAt: 2, departedDay: '2026-12-01', returnedAt: 3, toldAt: null };
    const v2 = { current: null, stories: [trip], history: [], keepsakes: [], tripsTaken: 1, tripsByWorld: { 'env-meadow': 1 }, dreamsDreamt: 0, storiesSeen: [] };
    const loaded = EXPEDITIONS_PERSIST.migrate(JSON.parse(JSON.stringify(v2)), 2);
    expect(loaded).toEqual(normalizeExpeditions(v2));
    expect(loaded.stories[0]).not.toHaveProperty('place');
    expect(normalizeExpeditions({ ...v2, stories: [{ ...trip, place: 'reeds' }] }).stories[0]?.place).toBe('reeds');
    expect(normalizeExpeditions({ ...v2, stories: [{ ...trip, place: 'the-moon' }] }).stories[0]).not.toHaveProperty('place');
    expect(normalizeExpeditions({ ...v2, stories: [{ ...trip, kind: 'dream', tripNumber: null, place: 'reeds' }] }).stories[0]).not.toHaveProperty('place');
  });
});

describe('places and finds: copy', () => {
  const lines: string[] = [];
  const add = (v: unknown) => {
    if (typeof v === 'string') lines.push(v);
  };
  for (const p of TRIP_PLACES) {
    add(p.label);
    add(EXPEDITION_COPY.packDestination(p.to));
    add(EXPEDITION_COPY.tripKicker(p.from));
    add(EXPEDITION_COPY.packedNoteTo('Mallow', p.to));
    add(EXPEDITION_COPY.awayNoteTo('Mallow', p.to));
    add(TRIP_COPY.mailbox('Mallow', 1, p.from));
    add(TRIP_COPY.mailbox('Mallow', 3, p.from));
    add(FIND_COPY.foundOnTrip(p.to, 'Dec 1'));
    add(FIND_COPY.cardKickerFrom(p.from));
  }
  for (const a of Object.values(FIND_AREAS)) {
    add(a.label);
    add(FIND_COPY.cardWhere(a.where));
    add(FIND_COPY.sits(a.where));
    if (a.elsewhere) add(FIND_COPY.cardWhere(a.elsewhere.where));
  }
  for (const v of [...Object.values(TRIP_COPY), ...Object.values(FIND_COPY), ...Object.values(EXPEDITION_COPY)]) {
    if (typeof v === 'string') add(v);
    else add((v as (...a: unknown[]) => unknown)('Mallow', 2, 'the reeds'));
  }
  for (const f of FINDS) add(f.note);
  for (const g of Object.values(SEED_GROWN)) add(g);

  it('never guilt, loss, odds, rarity or urgency', () => {
    const NEVER = /\b(miss(ed|ing)?|lost|lose|rare|rarity|odds|chance|luck|limited|hurry|expire[sd]?|only today|sad|sorry|streak|fail(ed)?|late again|waiting for you)\b/i;
    expect(lines.filter((l) => NEVER.test(l))).toEqual([]);
  });

  it('no far-off framing, and none of the words that belong to other products', () => {
    const FAR = /\b(adventures?|journey|faraway|far-off|far away|planet|voyage|expedition|self-care|rest mode)\b/i;
    expect(lines.filter((l) => FAR.test(l))).toEqual([]);
  });

  it('typographic apostrophes; Mallow’s own lines are short, literal and calm', () => {
    expect(lines.filter((l) => l.includes("'"))).toEqual([]);
    for (const l of [TRIP_COPY.nightLine, FIND_COPY.islandNote, TRIP_COPY.repeatLine('The kite in the tree', 'trip'), TRIP_COPY.repeatLine('Counting stars', 'dream')]) {
      expect(l.length, l).toBeLessThanOrEqual(64);
      expect((l.match(/!/g) ?? []).length, l).toBeLessThanOrEqual(0);
    }
    // buttons carry a verb
    for (const b of [TRIP_COPY.rideButton, TRIP_COPY.offerButton, TRIP_COPY.mailboxRead, TRIP_COPY.readLater, FIND_COPY.showMe, FIND_COPY.close, FIND_COPY.back]) {
      expect(b, b).toMatch(/^(Close|Set|Read|Show|Back)\b/);
    }
  });
});
