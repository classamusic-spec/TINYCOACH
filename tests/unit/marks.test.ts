/**
 * b7 marks: every tiny step leaves a permanent mark on the island. The rules (rules/marks.ts: looks by category, the
 * order, laying, the density merge and its levels, the budget, months and days), the spot tables (world/markSpots.ts:
 * never on anything that stands on the island, measured from the built meshes in every place; spaced; every look has
 * room), the layer (world/marks.ts: one instanced draw, fireflies as points only at night, a day to lay the island as
 * it was), the time-lapse's camera and store, and the postcard's pure helpers.
 */
import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { dayNumber, dayOfNumber, layMarks, LEVELS, levelDays, MARK_KIND_OF, MARK_KINDS, MARK_TRIANGLES, markKindFor, markLevel, markOn, markSteps, MARKS_MAX, marksCost, monthDays, monthsWithMarks, stepDaysInMonth, stepsInMonth, type MarkKind, type MarkStep } from '@/game/rules/marks';
import { MARK_PLACES, MARK_REACH, markSpots, RIM_R, FRONT_CAP, SPOT_SPACING, spotsByKind } from '@/game/world/markSpots';
import { MarkLayer, MARK_SIZE, LEVEL_SCALE, MARK_UNIFORMS } from '@/game/world/marks';
import { NIGHT } from '@/game/world/palette';
import { HABIT_CATEGORIES } from '@/stores/habitStore';
import { BENCH, BUSH_REACH, BUSHES, GROVE, HOUSE, ISLAND_R, LANTERN, MAILBOX, PET_SPOT, SEASON_NOOK, SNOWMAN, TOADSTOOLS, TREE_A, TREE_B, pathDistance } from '@/game/world/layout';
import { DECOR_RESERVED, PLANT_SPOTS, placeSpot } from '@/game/world/rooted';
import { DRIFTS } from '@/game/world/atmosphere';
import { inBedFootprint } from '@/game/world/weeklyBed';
import { buildMeadowTrees, buildPlaces } from '@/game/world/places';
import { buildRealms } from '@/game/world/realms';
import { buildCottage } from '@/game/world/props';
import { measureFootprint, measurePieces } from '@/game/world/walkMeasure';
import { bridgeEnds, ISLET_SLOTS } from '@/game/world/islets';
import { VISITOR_ROAM, VISITOR_SPOTS } from '@/game/world/visitors';
import { FIND_SPOTS, findSpotIn } from '@/game/world/findSpots';
import { cottageShown, isRealm, pondGap, type Piece } from '@/game/world/walkMap';
import { timelapseDistance, timelapsePose, TimelapseCamera, TL_AZ_SWING_DEG, TL_EL_DEG } from '@/game/scene/timelapseCamera';
import { endTimelapse, startTimelapse, useTimelapse } from '@/features/marks/timelapseStore';
import { coverCrop, POSTCARD, postcardFileName, wrapLines } from '@/features/marks/postcard';
import { pastMonths } from '@/features/marks/MonthsOnIsland';
import { stillFrames } from '@/features/marks/TimelapseLayer';
import type { FindId } from '@/game/rules/finds';

const add = (d: string, n: number) => dayOfNumber(dayNumber(d) + n);

/** A history: `days` days ending the day before `end`, each habit checked once a day. */
function history(habits: { id: string; category: string }[], days: number, end = '2026-12-09') {
  const completions: Record<string, { habitId: string; dateKey: string; at: string }> = {};
  for (const h of habits) for (let i = days; i >= 1; i -= 1) {
    const d = add(end, -i);
    completions[`habit:${h.id}:${d}`] = { habitId: h.id, dateKey: d, at: `${d}T15:00:00.000Z` };
  }
  return completions;
}
const THREE_HABITS = [
  { id: 'h-walk', category: 'movement' },
  { id: 'h-water', category: 'hydration' },
  { id: 'h-read', category: 'learning' },
];
const EVERY_LOOK = HABIT_CATEGORIES.map((c, i) => ({ id: `h-${i}`, category: c }));

describe('marks: the rules', () => {
  it('give every habit category a look (and anything else clover)', () => {
    for (const c of HABIT_CATEGORIES) expect(MARK_KINDS).toContain(MARK_KIND_OF[c]);
    expect(new Set(Object.values(MARK_KIND_OF))).toEqual(new Set(MARK_KINDS));
    expect(markKindFor('movement')).toBe('pebble');
    expect(markKindFor('mindfulness')).toBe('firefly');
    expect(markKindFor('learning')).toBe('mushroom');
    expect(markKindFor(undefined)).toBe('clover');
    expect(markKindFor('made-up')).toBe('clover');
  });

  it('read the steps in one fixed order, whatever order the save keeps them in', () => {
    const c = history(THREE_HABITS, 20);
    const steps = markSteps(c, THREE_HABITS);
    expect(steps).toHaveLength(60);
    for (let i = 1; i < steps.length; i += 1) expect(steps[i - 1]!.day <= steps[i]!.day).toBe(true);
    const shuffled = Object.fromEntries(Object.entries(c).reverse());
    expect(markSteps(shuffled, THREE_HABITS)).toEqual(steps);
    // a damaged entry is skipped; a deleted habit's steps stay, as clover
    const odd = { ...c, broken: { habitId: 'x', dateKey: 'not-a-day', at: '' }, ['habit:gone:2026-12-01']: { habitId: 'gone', dateKey: '2026-12-01', at: '2026-12-01T10:00:00.000Z' } };
    const withGone = markSteps(odd, THREE_HABITS);
    expect(withGone).toHaveLength(61);
    expect(withGone.find((s) => s.habitId === 'gone')!.kind).toBe('clover');
  });

  it('lay the same steps the same way every time, in every place', () => {
    const steps = markSteps(history(EVERY_LOOK, 90), EVERY_LOOK);
    for (const env of MARK_PLACES) {
      const a = layMarks(steps, env);
      const b = layMarks([...steps], env);
      expect(b).toEqual(a);
      expect(a.steps).toBe(steps.length);
      // every step is somewhere
      expect(a.marks.reduce((n, m) => n + m.days.length, 0)).toBe(steps.length);
    }
  });

  it('never move a mark when later steps come (or when a step is taken back)', () => {
    const all = markSteps(history(EVERY_LOOK, 120), EVERY_LOOK);
    for (const env of ['env-meadow', 'env-woodland', 'env-blossom']) {
      for (const cut of [5, 40, 400, 1200]) {
        const before = layMarks(all.slice(0, cut), env);
        const after = layMarks(all, env);
        const at = new Map(after.marks.map((m) => [m.spot.i, m]));
        for (const m of before.marks) {
          const later = at.get(m.spot.i)!;
          expect(later.kind).toBe(m.kind);
          expect(later.days.slice(0, m.days.length)).toEqual(m.days);
        }
      }
      // Undo (the newest step taken back) takes only its own mark or its join
      const full = layMarks(all, env);
      const undone = layMarks(all.slice(0, -1), env);
      expect(undone.marks.reduce((n, m) => n + m.days.length, 0)).toBe(full.marks.reduce((n, m) => n + m.days.length, 0) - 1);
    }
  });

  it('fill each look’s spots in order, then join the oldest marks round and round (fuller, never more)', () => {
    const one = [{ id: 'h', category: 'movement' }];
    const spots = spotsByKind('env-meadow').pebble;
    const n = spots.length;
    const f1 = layMarks(markSteps(history(one, n), one), 'env-meadow');
    expect(f1.marks.map((m) => m.spot.i)).toEqual(spots.map((s) => s.i));
    expect(f1.marks.every((m) => m.days.length === 1)).toBe(true);
    // one more step joins the oldest mark; then the next oldest
    const f2 = layMarks(markSteps(history(one, n + 2), one), 'env-meadow');
    expect(f2.marks).toHaveLength(n);
    expect(f2.marks[0]!.days).toHaveLength(2);
    expect(f2.marks[1]!.days).toHaveLength(2);
    expect(f2.marks[2]!.days).toHaveLength(1);
    // a year: every mark stands for several, the oldest for the most
    const year = layMarks(markSteps(history(one, 365), one), 'env-meadow');
    expect(year.marks).toHaveLength(n);
    const w = year.marks.map((m) => m.days.length);
    expect(Math.max(...w) - Math.min(...w)).toBeLessThanOrEqual(1);
    expect(w[0]).toBe(Math.ceil(365 / n));
  });

  it('look fuller as steps join a mark: a second, a fourth, an eighth', () => {
    expect(LEVELS).toEqual([1, 2, 4, 8]);
    expect([1, 2, 3, 4, 7, 8, 30].map(markLevel)).toEqual([1, 2, 2, 3, 3, 4, 4]);
    const days = ['2026-01-01', '2026-01-05', '2026-01-09', '2026-01-12', '2026-02-01', '2026-02-02', '2026-02-03', '2026-02-04'];
    expect(levelDays(days)).toEqual(['2026-01-01', '2026-01-05', '2026-01-12', '2026-02-04']);
    expect(markOn({ days }, '2025-12-31')).toBeNull();
    expect(markOn({ days }, '2026-01-10')).toEqual({ level: 2, weight: 3 });
    expect(markOn({ days }, '2026-03-01')).toEqual({ level: 4, weight: 8 });
  });

  it('cost at most MARKS_MAX quads (≤ 1k triangles) however long the history, in every place', () => {
    expect(MARK_TRIANGLES).toBe(2);
    expect(MARKS_MAX * MARK_TRIANGLES).toBeLessThanOrEqual(1000);
    const year = markSteps(history(THREE_HABITS, 365), THREE_HABITS);
    const ten = markSteps(history(EVERY_LOOK, 3 * 365), EVERY_LOOK);
    for (const env of MARK_PLACES) {
      for (const steps of [year, ten]) {
        const f = layMarks(steps, env);
        const cost = marksCost(f);
        expect(cost.drawn).toBeLessThanOrEqual(markSpots(env).length);
        expect(cost.drawn).toBeLessThanOrEqual(MARKS_MAX);
        expect(cost.triangles).toBeLessThanOrEqual(1000);
      }
    }
  });

  it('know their months and days', () => {
    expect(monthDays('2026-11')).toEqual({ first: '2026-11-01', last: '2026-11-30', count: 30 });
    expect(monthDays('2027-02').count).toBe(28);
    expect(monthDays('2028-02').count).toBe(29);
    for (const d of ['2026-01-01', '2026-12-31', '2028-02-29']) expect(dayOfNumber(dayNumber(d))).toBe(d);
    expect(dayNumber('2026-11-02') - dayNumber('2026-11-01')).toBe(1);
    const steps: Pick<MarkStep, 'day'>[] = [{ day: '2026-10-30' }, { day: '2026-11-01' }, { day: '2026-11-01' }, { day: '2026-11-20' }];
    expect(monthsWithMarks(steps)).toEqual(['2026-10', '2026-11']);
    expect(stepsInMonth(steps, '2026-11')).toBe(3);
    expect(stepDaysInMonth(steps, '2026-11')).toEqual(['2026-11-01', '2026-11-20']);
  });
});

/* ------------------------------------------------------------------ the spots, against the built world */

/** Every place's own pieces, the meadow's trees and the cottage, measured from their meshes (as the director does). */
const placePieces: Record<string, Piece[]> = (() => {
  const out: Record<string, Piece[]> = { 'env-meadow': [] };
  const places = buildPlaces();
  for (const [id, g] of Object.entries(places.groups)) out[id] = measurePieces(g, id);
  for (const r of buildRealms()) out[r.id] = measurePieces(r.group, r.id);
  return out;
})();
const treePieces = (() => {
  const g = new THREE.Group();
  g.add(...buildMeadowTrees());
  return measurePieces(g, 'tree');
})();
/** b10: the cottage's reach on the ground toward (x, z): its sector of the measured footprint and both neighbours. */
const cottageFoot = measureFootprint(buildCottage().group, HOUSE.x, HOUSE.z);
const cottageReach = (x: number, z: number) => {
  const n = cottageFoot.length;
  const k = Math.floor(((Math.atan2(z - HOUSE.z, x - HOUSE.x) + Math.PI) / (Math.PI * 2)) * n) % n;
  return Math.max(cottageFoot[k]!, cottageFoot[(k + 1) % n]!, cottageFoot[(k + n - 1) % n]!);
};

describe('marks: where they lie', () => {
  it('never lie on anything that stands on the island, in any place (measured from the built meshes)', () => {
    const bad: string[] = [];
    const clear = (env: string, i: number, what: string, d: number, need: number) => {
      if (d < need - 1e-6) bad.push(`${env} spot ${i} vs ${what}: ${d.toFixed(3)} < ${need.toFixed(3)}`);
    };
    // a mark's reach, and the least air it keeps from low, flat things (finds, a drift's edge, a visitor's corner)
    const m = MARK_REACH;
    const h = MARK_REACH * 0.55;
    for (const env of MARK_PLACES) {
      for (const s of markSpots(env)) {
        const id = `${s.i} (${s.kind})`;
        clear(env, s.i, 'the island’s edge', ISLAND_R - Math.hypot(s.x, s.z), 0.24);
        clear(env, s.i, 'the companion at home', Math.hypot(s.x - PET_SPOT.x, s.z - PET_SPOT.z), 0.62 + m);
        if (s.z > 0.1) clear(env, s.i, 'the path', pathDistance(s.x, s.z), 0.3 + h);
        clear(env, s.i, 'the pond and its stones', pondGap(s.x, s.z), 0.1);
        // (b10, Mallow's house: the bigger cottage's reach toward the mark, measured per direction — its doorstep
        // reaches 1.27 in front of its door, its wall 0.92 beside it — where one radius, its furthest, held before)
        clear(env, s.i, 'the cottage pad', Math.hypot(s.x - HOUSE.x, s.z - HOUSE.z), (cottageShown(env) ? cottageReach(s.x, s.z) : 0.95) + h);
        if (!isRealm(env)) for (const t of treePieces) clear(env, s.i, 'a tree', Math.hypot(s.x - t.x, s.z - t.z), t.r + m);
        for (const p of placePieces[env] ?? []) clear(env, s.i, `${p.tag ?? 'a piece'}`, Math.hypot(s.x - p.x, s.z - p.z), p.r + m);
        PLANT_SPOTS.forEach((_, k) => {
          const p = placeSpot(k, placePieces[env]);
          clear(env, s.i, `plant ${k}`, Math.hypot(s.x - p.x, s.z - p.z), 0.21 + h);
        });
        for (const d of DECOR_RESERVED) clear(env, s.i, 'a decor slot', Math.hypot(s.x - d.x, s.z - d.z), d.r + h);
        for (const fid of Object.keys(FIND_SPOTS) as FindId[]) {
          const f = findSpotIn(fid, env);
          clear(env, s.i, `the ${fid}`, Math.hypot(s.x - f.x, s.z - f.z), f.r + h);
        }
        clear(env, s.i, 'the mailbox', Math.hypot(s.x - MAILBOX.x, s.z - MAILBOX.z), 0.17 + h);
        clear(env, s.i, 'the lantern', Math.hypot(s.x - LANTERN.x, s.z - LANTERN.z), 0.2 + h);
        clear(env, s.i, 'the bench', Math.hypot(s.x - BENCH.x, s.z - BENCH.z), 0.35 + h);
        clear(env, s.i, 'the toadstools', Math.hypot(s.x - TOADSTOOLS.x, s.z - TOADSTOOLS.z), 0.27 + h);
        clear(env, s.i, 'the week bed', inBedFootprint(s.x, s.z, h) ? 0 : 1, 1);
        clear(env, s.i, 'the season corner by the door', Math.hypot(s.x - SNOWMAN.x, s.z - SNOWMAN.z), 0.26 + h);
        clear(env, s.i, 'the season nook', Math.hypot(s.x - SEASON_NOOK.x, s.z - SEASON_NOOK.z), 0.2 + h);
        for (const [x, z, r] of DRIFTS) clear(env, s.i, `a drift at ${x},${z}`, Math.hypot(s.x - x, s.z - z), r + h);
        for (const g of GROVE) clear(env, s.i, 'a year tree', Math.hypot(s.x - g.x, s.z - g.z), 0.17 + h);
        BUSHES.forEach(([x, z], k) => clear(env, s.i, `bush ${k}`, Math.hypot(s.x - x, s.z - z), BUSH_REACH[k]! + h));
        clear(env, s.i, 'the big tree', Math.hypot(s.x - TREE_A.x, s.z - TREE_A.z), 0.28 + h);
        clear(env, s.i, 'the blossom tree', Math.hypot(s.x - TREE_B.x, s.z - TREE_B.z), 0.25 + h);
        for (const [v, p] of Object.entries(VISITOR_SPOTS)) {
          if (v === 'owl' || v === 'songbird' || v === 'frog') continue; // (on the bench, in the pond)
          clear(env, s.i, `the ${v}`, Math.hypot(s.x - p.x, s.z - p.z), VISITOR_ROAM[v as keyof typeof VISITOR_ROAM] + 0.1);
        }
        const a = Math.atan2(s.z, s.x);
        if (a > -0.2 && a < 0.74) clear(env, s.i, 'the fence', Math.abs(Math.hypot(s.x, s.z) - 3.04), 0.06 + h);
        for (const slot of ISLET_SLOTS) {
          const { a: end } = bridgeEnds(slot, placePieces[env]);
          clear(env, s.i, 'a bridge', Math.hypot(s.x - end.x, s.z - end.z), 0.35 + h);
        }
        void id;
      }
    }
    expect(bad).toEqual([]);
  });

  it('are spaced, give every look room in every place, and cap what is drawn', () => {
    for (const env of MARK_PLACES) {
      const spots = markSpots(env);
      expect(spots.length).toBeLessThanOrEqual(MARKS_MAX);
      // (b10, Mallow's house: still at least 50. The bigger cottage stands on lawn that held patches; the lawn's patches
      // reach a little further out to make up for it (markSpots.ts LAWN_R), and the woodland, the tightest, has 50)
      expect(spots.length).toBeGreaterThanOrEqual(50);
      for (let i = 0; i < spots.length; i += 1) {
        for (let j = i + 1; j < spots.length; j += 1) {
          expect(Math.hypot(spots[i]!.x - spots[j]!.x, spots[i]!.z - spots[j]!.z), `${env} ${i}/${j}`).toBeGreaterThanOrEqual(SPOT_SPACING - 1e-3);
        }
      }
      const by = spotsByKind(env);
      for (const k of MARK_KINDS) expect(by[k].length, `${env} ${k}`).toBeGreaterThanOrEqual(5);
      // the pebbles line the path; the mushrooms on the rim stand out of the strolls' reach
      for (const s of by.pebble) expect(pathDistance(s.x, s.z), `${env} pebble ${s.i}`).toBeLessThan(0.5);
      const rim = by.mushroom.filter((s) => Math.hypot(s.x, s.z) >= RIM_R || s.z >= FRONT_CAP);
      expect(rim.length, env).toBeGreaterThan(0);
      // the same table every time it's asked for
      expect(markSpots(env)).toBe(spots);
    }
  });

  it('fill from the front lawn first (what the phone’s Home camera sees)', () => {
    const by = spotsByKind('env-meadow');
    for (const k of ['petal', 'clover'] as MarkKind[]) {
      const list = by[k];
      const firstHalf = list.slice(0, Math.ceil(list.length / 2));
      const secondHalf = list.slice(Math.ceil(list.length / 2));
      const mean = (l: readonly { z: number }[]) => l.reduce((a, s) => a + s.z, 0) / Math.max(1, l.length);
      expect(mean(firstHalf), k).toBeGreaterThan(mean(secondHalf) - 0.2);
    }
    // the pebbles start at the companion's end of the path
    expect(by.pebble[0]!.z).toBeLessThan(by.pebble[by.pebble.length - 1]!.z);
  });
});

/* ------------------------------------------------------------------ the layer */

describe('marks: the layer', () => {
  afterEach(() => {
    NIGHT.value = 0;
  });

  it('draws every mark in one instanced draw, two triangles each, no shadow; fireflies only at night', () => {
    const layer = new MarkLayer();
    expect(layer.mesh.isInstancedMesh).toBe(true);
    expect(layer.mesh.castShadow).toBe(false);
    expect(layer.mesh.geometry.getIndex()!.count / 3).toBe(MARK_TRIANGLES);
    const steps = markSteps(history(EVERY_LOOK, 200), EVERY_LOOK);
    const field = layMarks(steps, 'env-meadow');
    layer.set(field, false);
    expect(layer.count).toBe(field.marks.length);
    const info = layer.info();
    expect(info.triangles).toBe(field.marks.length * 2);
    expect(info.triangles).toBeLessThanOrEqual(1000);
    expect(info.flies).toBe(field.marks.filter((m) => m.kind === 'firefly').length);
    // the same field again: nothing rebuilt
    const v = layer.version;
    layer.set(field);
    expect(layer.version).toBe(v);
    // by day no firefly is drawn (no draw call); at night they show
    NIGHT.value = 0;
    layer.update(0.016, false, false);
    expect(layer.flies.visible).toBe(false);
    NIGHT.value = 1;
    layer.update(0.016, false, false);
    expect(layer.flies.visible).toBe(true);
    // every look stays within its spot's reach at its fullest
    for (const k of MARK_KINDS) expect((MARK_SIZE[k] * LEVEL_SCALE[3]!) / 2).toBeLessThanOrEqual(MARK_REACH + 1e-9);
    layer.dispose();
  });

  it('lays the island as it was on a day (the time-lapse), then shows every mark again', () => {
    const layer = new MarkLayer();
    const steps = markSteps(history(THREE_HABITS, 60), THREE_HABITS);
    layer.set(layMarks(steps, 'env-meadow'), false);
    const first = steps[0]!.day;
    layer.setDay(dayNumber(first) - 1, null);
    expect(layer.info().marks.every((m) => m.level === 0)).toBe(true);
    layer.setDay(dayNumber(first) + 0.99, null);
    expect(layer.info().marks.filter((m) => m.level > 0)).toHaveLength(3);
    layer.setDay(null);
    expect(MARK_UNIFORMS.uMarksDay.value).toBeGreaterThan(1e6);
    expect(layer.info().marks.every((m) => m.level >= 1)).toBe(true);
    layer.dispose();
  });
});

/* ------------------------------------------------------------------ the time-lapse */

describe('marks: the time-lapse', () => {
  afterEach(() => endTimelapse());

  it('frames the whole island, drifts only when it may, and cuts in and out', () => {
    const pose = { az: 0, el: 0, dist: 0 };
    timelapsePose(0, 0.46, 30, false, pose);
    expect(pose.az).toBeCloseTo((-TL_AZ_SWING_DEG * Math.PI) / 180, 5);
    expect(pose.el).toBeCloseTo((TL_EL_DEG.portrait * Math.PI) / 180, 5);
    timelapsePose(1, 0.46, 30, false, pose);
    expect(pose.az).toBeCloseTo((TL_AZ_SWING_DEG * Math.PI) / 180, 5);
    // Calm mode and reduced motion: no sweep at all
    for (const p of [0, 0.3, 1]) expect(timelapsePose(p, 0.46, 30, true, pose).az).toBe(0);
    // phones fit the island's width; wide screens its middle
    expect(timelapseDistance(0.46, 30)).toBeGreaterThan(timelapseDistance(1.6, 30));
    const cam = new TimelapseCamera();
    const target = { x: 1, y: 1, z: 1 };
    const offset = { x: 0, y: 1, z: 6 };
    const lens = { x: 0.3, y: 0.3 };
    cam.drive(false, 0, 0, false);
    cam.shape({ aspect: 0.46, reduced: false }, 30, target, offset, lens);
    expect(cam.weight).toBe(0);
    expect(target).toEqual({ x: 1, y: 1, z: 1 });
    expect(cam.followShare()).toBe(1);
    cam.drive(true, 1, 0.5, false);
    cam.shape({ aspect: 0.46, reduced: false }, 30, target, offset, lens);
    expect(cam.snap).toBe(true);
    expect(cam.weight).toBe(1);
    expect(cam.followShare()).toBe(0);
    expect(Math.hypot(offset.x, offset.y, offset.z)).toBeGreaterThan(15);
    cam.shape({ aspect: 0.46, reduced: false }, 30, target, offset, lens);
    expect(cam.snap).toBe(false);
  });

  it('opens once for a month, and reduced motion shows four still frames ending on the month’s last day', () => {
    startTimelapse('2026-11', 'recap');
    expect(useTimelapse.getState()).toMatchObject({ open: true, month: '2026-11', from: 'recap', mode: 'play' });
    startTimelapse('2026-10', 'journal');
    expect(useTimelapse.getState().month).toBe('2026-11');
    const snap = useTimelapse.getState().snap;
    useTimelapse.setState({ snap: snap + 2 });
    endTimelapse();
    expect(useTimelapse.getState()).toMatchObject({ open: false, month: null, framing: false, snap: snap + 2 });
    startTimelapse('nope', 'journal');
    expect(useTimelapse.getState().open).toBe(false);
    const frames = stillFrames('2026-11');
    expect(frames).toHaveLength(4);
    expect(frames[3]).toBeCloseTo(dayNumber('2026-11-30') + 0.99, 5);
    for (let i = 1; i < 4; i += 1) expect(frames[i]!).toBeGreaterThan(frames[i - 1]!);
  });

  it('lists past months with marks, newest first, never the month still going', () => {
    const c = history(THREE_HABITS.slice(0, 1), 70, '2026-12-09');
    const months = pastMonths(c, '2026-12-09');
    expect(months.map((m) => m.month)).toEqual(['2026-11', '2026-10', '2026-09']);
    expect(months[0]!.steps).toBe(30);
    expect(pastMonths({}, '2026-12-09')).toEqual([]);
  });
});

describe('marks: the postcard', () => {
  it('is about 1080 × 1350 and under 1.5 MB, crops the island to its panel, and wraps the line', () => {
    expect(POSTCARD).toMatchObject({ w: 1080, h: 1350 });
    expect(POSTCARD.maxBytes).toBeLessThanOrEqual(1_500_000);
    // a tall phone's capture: as wide as it is, centred where the island is
    const c = coverCrop(682, 1477, 912 / 860, 0.5, 0.47);
    expect(c.w).toBe(682);
    expect(c.h).toBeCloseTo(682 / (912 / 860), 5);
    expect(c.y).toBeGreaterThan(0);
    expect(c.y + c.h).toBeLessThanOrEqual(1477);
    // a wide screen's capture: as tall as it is, centred
    const d = coverCrop(1280, 800, 912 / 860);
    expect(d.h).toBe(800);
    expect(d.x).toBeCloseTo((1280 - d.w) / 2, 5);
    const measure = (s: string) => s.length * 10;
    expect(wrapLines('one two three', 1000, measure)).toEqual(['one two three']);
    expect(wrapLines('aaaa bbbb cccc dddd', 90, measure)).toEqual(['aaaa bbbb', 'cccc dddd']);
    const long = wrapLines('a b c d e f g h i j k l m n o p', 30, measure, 3);
    expect(long).toHaveLength(3);
    expect(long[2]!.endsWith('…')).toBe(true);
    expect(postcardFileName('2026-11', 'November')).toBe('tiny-coach-november-2026.jpg');
  });
});

describe('the month replay never reaches into the next month (b7 audit)', () => {
  it('ends just past the last day: its marks are in, the next month’s 1st is not', async () => {
    const { replayDay } = await import('@/game/scene/marksBridge');
    const d0 = 1000; // the 1st (a day number)
    const count = 31; // October
    const last = d0 + count - 1;
    const play = { hold: null, playFrom: 0, playS: 8 };
    expect(replayDay(d0, count, play, 0).day).toBeLessThan(d0); // nothing of the month yet
    for (const ms of [4000, 7900, 8000, 9000]) {
      const { day } = replayDay(d0, count, play, ms);
      expect(day).toBeLessThan(d0 + count); // never the next month's 1st
    }
    const end = replayDay(d0, count, play, 8000);
    expect(end.progress).toBe(1);
    expect(end.day).toBeGreaterThanOrEqual(last); // the last day's marks have popped in
    expect(replayDay(d0, count, { hold: last, playFrom: null, playS: 8 }, 0).day).toBe(last);
  });
});
