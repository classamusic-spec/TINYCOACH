/**
 * Watch mode's pottering (flavor pass, watch track): the tempo the wander brain uses while the island is watched (more
 * strolls, longer visits), its own picks (sits by the pond, watches the snail, looks at the clouds), and its naps.
 */
import { describe, expect, it } from 'vitest';
import { buildMeadowTrees } from '@/game/world/places';
import { buildCottage } from '@/game/world/props';
import { measurePiece } from '@/game/world/walkMeasure';
import { buildWalkMap, HOME, MAX_FRONT, MAX_RADIUS, planPath, walkable, type Spot, type WalkMap } from '@/game/world/walkMap';
import { visitorPlaces } from '@/game/world/visitors';
import type { VisitorId } from '@/game/rules/visitors';
import { gaitFor } from '@/game/pet/gait';
import { mulberry32, WANDER, WanderBrain, type WanderInput, type WanderTempo } from '@/game/pet/wander';
import { NAP, NIGHT, POND_SIT, SNAIL_SIT, WATCH_TEMPO, WatchPotter, watchActivity, watchHomeActivity, type PotterInput } from '@/game/pet/watchPotter';

const TREES = buildMeadowTrees().map((t) => measurePiece(t, 'tree')!);
const COTTAGE = measurePiece(buildCottage().group, 'cottage')!;

function meadow(stage: number, visitors: readonly VisitorId[] = [], watchSnail = false): WalkMap {
  const g = gaitFor(stage);
  return buildWalkMap({ env: 'env-meadow', visitors: visitorPlaces(visitors), pieces: [...TREES, COTTAGE], bedBlooms: 3, body: g.body, crown: g.crown, watchSnail });
}

/** Stroll for `seconds` (30 fps) with a tempo; counts visits and measures rests at home and stays at spots. */
function stroll(brain: WanderBrain, seconds: number, tempo: WanderTempo | null, night = 0) {
  const dt = 1 / 30;
  const input: WanderInput = { want: 'roam', busy: false, faceHeading: 0, night, tempo };
  const rests: number[] = [];
  const stays: number[] = [];
  const acts: Record<string, number> = {};
  let visits = 0;
  let home = 0;
  let frames = 0;
  let restAt = -1;
  let stayAt = -1;
  let prevState = brain.frame.state as string;
  for (let t = 0; t < seconds; t += dt) {
    const f = brain.update(dt, input);
    frames += 1;
    if (f.atHome) home += 1;
    if (f.activity) acts[`${f.spot ?? 'home'}:${f.activity}`] = (acts[`${f.spot ?? 'home'}:${f.activity}`] ?? 0) + 1;
    if (f.state === 'rest' && f.atHome) {
      if (restAt < 0) restAt = t;
    } else if (restAt >= 0) {
      rests.push(t - restAt);
      restAt = -1;
    }
    if (f.state === 'activity') {
      if (stayAt < 0) stayAt = t;
    } else if (stayAt >= 0) {
      stays.push(t - stayAt);
      stayAt = -1;
    }
    if (f.state === 'activity' && prevState !== 'activity') visits += 1;
    prevState = f.state;
  }
  return { rests, stays, visits, acts, homeShare: home / frames };
}

describe('Watch’s tempo', () => {
  it('strolls more often and stays longer than Home’s tempo', () => {
    expect(WATCH_TEMPO.rest[1]).toBeLessThan(WANDER.rest[0] + 3);
    expect(WATCH_TEMPO.activity[0]).toBeGreaterThan(WANDER.activity[0]);
    expect(WATCH_TEMPO.chainChance).toBeGreaterThan(WANDER.chainChance);
    for (let stage = 1; stage <= 5; stage += 1) {
      const home = stroll(new WanderBrain(meadow(stage, ['snail', 'frog']), stage, 11), 20 * 60, null);
      const watch = stroll(new WanderBrain(meadow(stage, ['snail', 'frog']), stage, 11), 20 * 60, WATCH_TEMPO);
      // out and about more of the time (Home's tempo is home more than half the time)
      expect(watch.homeShare, `stage ${stage}`).toBeLessThan(home.homeShare - 0.12);
      expect(watch.homeShare, `stage ${stage}`).toBeLessThan(0.42);
      expect(watch.visits, `stage ${stage}`).toBeGreaterThanOrEqual(home.visits);
      // rests of 5–12 s (a small thing at home can stretch one a little), stays of 7–14 s
      for (const r of watch.rests.slice(1)) expect(r, `stage ${stage} rest`).toBeGreaterThan(4.5);
      expect(Math.max(...watch.rests.slice(1))).toBeLessThan(24);
      for (const s of watch.stays) {
        expect(s, `stage ${stage} stay`).toBeGreaterThan(6.9);
        expect(s).toBeLessThan(14.3);
      }
    }
  });

  it('starts pottering soon after Watch mode starts, even mid-way through a long rest', () => {
    const brain = new WanderBrain(meadow(2), 2, 5);
    // settle into a Home rest first
    stroll(brain, 1, null);
    let left = -1;
    const input: WanderInput = { want: 'roam', busy: false, faceHeading: 0, night: 0, tempo: WATCH_TEMPO };
    for (let t = 0; t < 30; t += 1 / 30) {
      const f = brain.update(1 / 30, input);
      if (!f.atHome) {
        left = t;
        break;
      }
    }
    expect(left).toBeGreaterThan(0);
    // (the first rest is 3–6 s; a small thing at home may come first)
    expect(left).toBeLessThan(16);
  });

  it('leaves Home’s strolls exactly as they were (no tempo = the same seeded walk)', () => {
    const a = new WanderBrain(meadow(3, ['bunny']), 3, 9);
    const b = new WanderBrain(meadow(3, ['bunny']), 3, 9);
    const ia: WanderInput = { want: 'roam', busy: false, faceHeading: 0, night: 0 };
    const ib: WanderInput = { want: 'roam', busy: false, faceHeading: 0, night: 0, tempo: null };
    for (let i = 0; i < 30 * 600; i += 1) {
      const fa = a.update(1 / 30, ia);
      const fb = b.update(1 / 30, ib);
      expect(fb.x).toBe(fa.x);
      expect(fb.z).toBe(fa.z);
      expect(fb.state).toBe(fa.state);
    }
  });

  it('sits by the pond, sits and watches the snail, and looks at the sky at home', () => {
    for (let stage = 1; stage <= 5; stage += 1) {
      const watch = stroll(new WanderBrain(meadow(stage, ['snail'], true), stage, 21 + stage), 60 * 60, WATCH_TEMPO);
      const snailSits = (watch.acts['greet-snail:sit'] ?? 0) + (watch.acts['watch-snail:sit'] ?? 0);
      expect(watch.acts['pond:sit'] ?? 0, `stage ${stage}`).toBeGreaterThan(0);
      expect(snailSits, `stage ${stage}`).toBeGreaterThan(0);
      expect(watch.acts['home:sky'] ?? 0, `stage ${stage}`).toBeGreaterThan(0);
    }
    // Home's tempo never sits at the pond or by the snail
    const home = stroll(new WanderBrain(meadow(2, ['snail']), 2, 21), 60 * 60, null);
    expect(home.acts['pond:sit'] ?? 0).toBe(0);
    expect(home.acts['greet-snail:sit'] ?? 0).toBe(0);
  });

  it('every form gets a spot to watch the snail from in Watch mode: walkable, reachable, in the caps, facing it', () => {
    for (let stage = 1; stage <= 5; stage += 1) {
      const plain = meadow(stage, ['snail']);
      const watched = meadow(stage, ['snail'], true);
      const spot = watched.spots.find((s) => s.visitor === 'snail');
      expect(spot, `stage ${stage}`).toBeDefined();
      expect(walkable(watched, spot!.x, spot!.z)).toBe(true);
      expect(Math.hypot(spot!.x - HOME.x, spot!.z - HOME.z)).toBeLessThanOrEqual(MAX_RADIUS);
      expect(spot!.z).toBeLessThanOrEqual(MAX_FRONT);
      expect(planPath(watched, HOME, spot!)).not.toBeNull();
      // its own greeting spot when there's room for one; otherwise a quiet one a little way off (Watch mode only)
      if (plain.spots.some((s) => s.id === 'greet-snail')) expect(spot!.id).toBe('greet-snail');
      else {
        expect(spot!.id).toBe('watch-snail');
        expect(spot!.activity).toBe('sit');
      }
      expect(plain.spots.some((s) => s.id === 'watch-snail')).toBe(false);
    }
    // no snail visiting: no snail spot
    expect(meadow(3, ['bunny'], true).spots.some((s) => s.visitor === 'snail')).toBe(false);
  });
});

describe('Watch’s picks', () => {
  const spot = (o: Partial<Spot>): Spot => ({ id: 'x', x: 0, z: 0, face: 0, activity: 'admire', weight: 1, ...o });
  const share = (fn: (rng: () => number) => unknown, value: unknown) => {
    const rng = mulberry32(4);
    let n = 0;
    for (let i = 0; i < 4000; i += 1) if (fn(rng) === value) n += 1;
    return n / 4000;
  };

  it('by the pond it sits half the time; the frog still gets its wave', () => {
    expect(share((r) => watchActivity(spot({ id: 'pond', activity: 'peek' }), r, 0), 'sit')).toBeCloseTo(POND_SIT, 1);
    expect(share((r) => watchActivity(spot({ id: 'pond', activity: 'greet', visitor: 'frog' }), r, 0), null)).toBe(1);
  });

  it('by the snail it mostly sits and watches it, and still waves now and then', () => {
    const s = spot({ id: 'greet-snail', activity: 'greet', visitor: 'snail' });
    expect(share((r) => watchActivity(s, r, 0), 'sit')).toBeCloseTo(SNAIL_SIT, 1);
    expect(share((r) => watchActivity(s, r, 0), null)).toBeGreaterThan(0.2);
  });

  it('leaves every other spot as it is', () => {
    for (const id of ['flowers-right', 'path', 'door', 'mailbox', 'bench', 'greet-bunny', 'piece-0']) {
      expect(share((r) => watchActivity(spot({ id, visitor: id === 'greet-bunny' ? 'bunny' : undefined }), r, 1), null)).toBe(1);
    }
  });

  it('at home: mostly the sky (clouds by day, stars by night); never a stretch at night', () => {
    expect(share((r) => watchHomeActivity(r, 0), 'sky')).toBeGreaterThan(0.38);
    expect(share((r) => watchHomeActivity(r, 1), 'sky')).toBeGreaterThan(0.43);
    expect(share((r) => watchHomeActivity(r, NIGHT), 'stretch')).toBe(0);
    expect(share((r) => watchHomeActivity(r, 1), 'sit')).toBeGreaterThan(0.2);
  });
});

describe('naps while watched', () => {
  const base: PotterInput = { watching: true, reduced: false, night: 0, asleep: false, busy: false };
  /** Run the potter; returns when the first nap started and how long it lasted (seconds), or −1. */
  function nap(seconds: number, o: Partial<PotterInput> = {}, seed = 3) {
    const p = new WatchPotter(seed);
    let start = -1;
    let end = -1;
    for (let t = 0; t < seconds; t += 0.1) {
      const n = p.update(0.1, { ...base, ...o });
      if (n && start < 0) start = t;
      if (!n && start >= 0 && end < 0) end = t;
    }
    return { start, length: end < 0 ? -1 : end - start };
  }

  it('by day, after a long while (8–12 minutes), for 1–2 minutes', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = nap(20 * 60, {}, seed);
      expect(r.start).toBeGreaterThanOrEqual(NAP.dayAfter[0] - 0.2);
      expect(r.start).toBeLessThanOrEqual(NAP.dayAfter[1] + 0.2);
      expect(r.length).toBeGreaterThanOrEqual(NAP.dayLength[0] - 0.2);
      expect(r.length).toBeLessThanOrEqual(NAP.dayLength[1] + 0.2);
    }
  });

  it('sooner at night (3–6 minutes), and longer (2–4 minutes)', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = nap(12 * 60, { night: 1 }, seed);
      expect(r.start).toBeGreaterThanOrEqual(NAP.nightAfter[0] - 0.2);
      expect(r.start).toBeLessThanOrEqual(NAP.nightAfter[1] + 0.2);
      expect(r.length).toBeGreaterThanOrEqual(NAP.nightLength[0] - 0.2);
      expect(r.length).toBeLessThanOrEqual(NAP.nightLength[1] + 0.2);
    }
  });

  it('never under reduced motion, while asleep anyway, while busy, or when not watching', () => {
    for (const o of [{ reduced: true }, { asleep: true }, { busy: true }, { watching: false }]) expect(nap(30 * 60, o).start).toBe(-1);
  });

  it('ends at once when Watch mode ends, and the next visit starts the long while again', () => {
    const p = new WatchPotter(2);
    for (let t = 0; t < 13 * 60; t += 0.1) p.update(0.1, base);
    p.force(true);
    expect(p.update(0.1, base)).toBe(true);
    p.force(null);
    expect(p.update(0.1, { ...base, watching: false })).toBe(false);
    for (let t = 0; t < 5 * 60; t += 0.1) expect(p.update(0.1, base)).toBe(false);
  });

  it('QA can force a nap, but never under reduced motion', () => {
    const p = new WatchPotter(2);
    p.force(true);
    expect(p.update(0.1, base)).toBe(true);
    expect(p.update(0.1, { ...base, reduced: true })).toBe(false);
    p.force(false);
    expect(p.update(0.1, base)).toBe(false);
  });
});
