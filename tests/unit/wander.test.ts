/**
 * The companion's strolls (2026-11-30): the walk map (spots per place, obstacles, paths), the seeded wander brain
 * (rhythm, rules, interrupts, going home), the gaits (feet never slide) and the visitors' little outings.
 */
import { describe, expect, it } from 'vitest';
import { buildRealms } from '@/game/world/realms';
import { buildMeadowTrees, buildPlaces } from '@/game/world/places';
import { buildCottage } from '@/game/world/props';
import { measurePiece, measurePieces } from '@/game/world/walkMeasure';
import { buildWalkMap, cottageShown, HOME, isRealm, MAX_FRONT, MAX_RADIUS, planPath, pondGap, segmentClear, walkable, type Piece, type WalkMap } from '@/game/world/walkMap';
import { FROG_PADS, VISITOR_ROAM, VISITOR_SPOTS, visitorPlaces } from '@/game/world/visitors';
import { WanderBrain, wanderWant, wrapAngle, type WanderFrame, type WanderInput, type WanderWant, type WantContext } from '@/game/pet/wander';
import { advance, gaitFor, GAITS, isStepping, lifted, stepProgress } from '@/game/pet/gait';
import { inPond, PATH, pathDistance, pathX } from '@/game/world/layout';
import type { VisitorId } from '@/game/rules/visitors';

// the same scenery the director measures: each place's pieces, the meadow's trees, the cottage
const PIECES: Record<string, Piece[]> = {};
for (const [id, g] of Object.entries(buildPlaces().groups)) PIECES[id] = measurePieces(g, id);
for (const r of buildRealms()) PIECES[r.id] = measurePieces(r.group, r.id);
const TREES = buildMeadowTrees().map((t) => measurePiece(t, 'tree')!);
const COTTAGE = measurePiece(buildCottage().group, 'cottage')!;

const ENVS = ['env-meadow', 'env-woodland', 'env-moonlight', 'env-greenhouse', 'env-blossom', 'env-starbloom', 'env-prism', 'env-cherry', 'env-cove'] as const;
const VISITOR_SETS: VisitorId[][] = [[], ['frog', 'owl', 'bunny'], ['hedgehog', 'songbird', 'ladybug'], ['snail'], ['bunny', 'hedgehog', 'snail']];

function mapFor(env: string, stage: number, visitors: readonly VisitorId[] = [], winter = false, bedBlooms = 3): WalkMap {
  const g = gaitFor(stage);
  const pieces = [...(isRealm(env) ? [] : TREES), ...(cottageShown(env) ? [COTTAGE] : []), ...(PIECES[env] ?? [])];
  return buildWalkMap({ env, winter, visitors: visitorPlaces(visitors), pieces, bedBlooms, body: g.body, crown: g.crown });
}

interface Sim {
  want?: (t: number) => WanderWant;
  busy?: (t: number) => boolean;
  face?: number;
  dt?: number;
  onFrame?: (f: WanderFrame, t: number, prev: { x: number; z: number; heading: number; phase: number; state: string }) => void;
}

function simulate(brain: WanderBrain, seconds: number, o: Sim = {}) {
  const dt = o.dt ?? 1 / 30;
  const input: WanderInput = { want: 'roam', busy: false, faceHeading: o.face ?? 0, night: 0 };
  const prev = { x: brain.x, z: brain.z, heading: brain.heading, phase: brain.frame.phase, state: brain.frame.state as string };
  for (let t = 0; t < seconds; t += dt) {
    input.want = o.want ? o.want(t) : 'roam';
    input.busy = o.busy ? o.busy(t) : false;
    const f = brain.update(dt, input);
    o.onFrame?.(f, t, prev);
    prev.x = f.x;
    prev.z = f.z;
    prev.heading = f.heading;
    prev.phase = f.phase;
    prev.state = f.state;
  }
}

describe('walk map', () => {
  it('keeps every spot walkable, reachable, in view and inside the caps — every place, season, visitor set and form', () => {
    for (const env of ENVS) {
      for (const winter of [false, true]) {
        for (const visitors of VISITOR_SETS) {
          for (let stage = 1; stage <= 5; stage += 1) {
            const map = mapFor(env, stage, visitors, winter);
            const where = `${env} winter=${winter} ${visitors.join('+')} stage ${stage}`;
            expect(walkable(map, HOME.x, HOME.z), where).toBe(true);
            expect(map.spots.length, where).toBeGreaterThanOrEqual(4);
            for (const s of map.spots) {
              expect(walkable(map, s.x, s.z), `${where} ${s.id}`).toBe(true);
              expect(Math.hypot(s.x - HOME.x, s.z - HOME.z), s.id).toBeLessThanOrEqual(MAX_RADIUS);
              expect(s.z, s.id).toBeLessThanOrEqual(MAX_FRONT);
              expect(planPath(map, HOME, s), `${where} ${s.id} reachable`).not.toBeNull();
            }
          }
        }
      }
    }
  });

  it('offers each place its own spots: the door where the cottage stands, the greenhouse in the rain, the realm’s pieces', () => {
    const ids = (env: string) => mapFor(env, 2).spots.map((s) => s.id);
    expect(ids('env-meadow')).toEqual(expect.arrayContaining(['pond', 'flowers-right', 'path', 'door', 'mailbox', 'week-bed']));
    expect(ids('env-meadow').some((id) => id.startsWith('piece-'))).toBe(false);
    expect(ids('env-blossom')).toContain('door'); // the Honey bloom garden keeps the cottage
    for (const env of ['env-greenhouse', 'env-starbloom', 'env-prism']) expect(ids(env), env).not.toContain('door');
    expect(ids('env-greenhouse')).toContain('greenhouse');
    for (const env of ['env-woodland', 'env-blossom', 'env-starbloom', 'env-prism']) {
      expect(ids(env).some((id) => id.startsWith('piece-')), env).toBe(true);
    }
    // nothing to smell in an empty week bed
    expect(mapFor('env-meadow', 2, [], false, 0).spots.map((s) => s.id)).not.toContain('week-bed');
    // visitors on the lawn get a hello; the frog is greeted from the pond's bank
    const withVisitors = mapFor('env-meadow', 2, ['frog', 'hedgehog', 'bunny']).spots;
    expect(withVisitors.find((s) => s.id === 'pond')?.visitor).toBe('frog');
    for (const v of ['hedgehog', 'bunny'] as const) {
      const s = withVisitors.find((x) => x.id === `greet-${v}`);
      expect(s?.visitor, v).toBe(v);
      expect(s?.activity).toBe('greet');
    }
  });

  it('keeps the walk off the pond, the props and the visitors, but the sandy path is walkable', () => {
    const map = mapFor('env-meadow', 2, ['bunny', 'hedgehog', 'snail']);
    expect(walkable(map, pathX(1.2), 1.2)).toBe(true);
    expect(walkable(map, pathX(0.8), 0.8)).toBe(true);
    expect(walkable(map, -1.85, 0.95)).toBe(false); // the pond
    expect(pondGap(-1.85, 0.95)).toBeLessThan(0);
    for (const id of ['bunny', 'hedgehog', 'snail'] as const) expect(walkable(map, VISITOR_SPOTS[id].x, VISITOR_SPOTS[id].z), id).toBe(false);
    for (const [x, z] of [
      [1.25, 1.75], // mailbox
      [-1.05, -2.15], // bench
      [2.05, -1.95], // cottage
      [-1.25, -1.05], // toadstools
      [0.78, 2.35], // lantern
    ]) {
      expect(walkable(map, x!, z!), `${x},${z}`).toBe(false);
    }
    // and nowhere past the radius cap or the front cap
    expect(walkable(map, 0, MAX_FRONT + 0.05)).toBe(false);
    expect(walkable(map, MAX_RADIUS + 0.05, 0)).toBe(false);
  });

  it('plans straight segments around obstacles, each one clear', () => {
    for (const env of ENVS) {
      const map = mapFor(env, 3, ['bunny', 'hedgehog', 'snail']);
      for (const a of [HOME, ...map.spots]) {
        for (const b of map.spots) {
          const path = planPath(map, a, b);
          expect(path, `${env} ${JSON.stringify(a)} → ${b.id}`).not.toBeNull();
          let from = a;
          for (const p of path!) {
            expect(segmentClear(map, from.x, from.z, p.x, p.z), `${env} → ${b.id}`).toBe(true);
            from = p;
          }
          expect(from.x).toBeCloseTo(b.x, 9);
          expect(from.z).toBeCloseTo(b.z, 9);
        }
      }
    }
  });
});

describe('wander brain', () => {
  it('never targets or crosses blocked areas, nor strays past the cap, over an hour of strolls in every place', () => {
    for (const env of ENVS) {
      for (const [i, visitors] of VISITOR_SETS.entries()) {
        const stage = 1 + (i % 5);
        const map = mapFor(env, stage, visitors, i % 2 === 1);
        const brain = new WanderBrain(map, stage, 100 + i);
        const ids = new Set(map.spots.map((s) => s.id));
        let strolls = 0;
        let lastSpot: string | null = null;
        simulate(brain, 12 * 60, {
          onFrame: (f) => {
            expect(walkable(map, f.x, f.z, 0.005), `${env} ${f.state} (${f.x.toFixed(3)}, ${f.z.toFixed(3)})`).toBe(true);
            expect(Math.hypot(f.x - HOME.x, f.z - HOME.z)).toBeLessThanOrEqual(MAX_RADIUS + 1e-6);
            if (f.spot && f.spot !== lastSpot) {
              expect(ids.has(f.spot), f.spot).toBe(true);
              strolls += 1;
            }
            lastSpot = f.spot;
          },
        });
        expect(strolls, env).toBeGreaterThan(5);
      }
    }
  }, 60_000); // A heavy simulation (~3.6 s on a quiet machine, ~5 s with b11's two island themes, 37 s in a busy full run): its own limit, so a busy machine doesn't fail it.

  it('is mostly home, strolls at a calm 0.3–0.6 units a second, rests 10–28 s and stays 4–9 s', () => {
    for (let stage = 1; stage <= 5; stage += 1) {
      const map = mapFor('env-meadow', stage, ['bunny', 'hedgehog', 'frog']);
      const brain = new WanderBrain(map, stage, 7);
      let home = 0;
      let total = 0;
      let leg: { d: number; t: number } | null = null;
      const legs: { d: number; t: number }[] = [];
      let walkD = 0;
      let walkT = 0;
      let restStart = -1;
      const rests: number[] = [];
      let actStart = -1;
      const acts: number[] = [];
      simulate(brain, 40 * 60, {
        onFrame: (f, t, prev) => {
          total += 1;
          if (f.atHome) home += 1;
          if (f.state === 'walk' && prev.state === 'walk') {
            leg ??= { d: 0, t: 0 };
            const d = Math.hypot(f.x - prev.x, f.z - prev.z);
            leg.d += d;
            leg.t += 1 / 30;
            walkD += d;
            walkT += 1 / 30;
          } else if (leg && f.state !== 'walk') {
            if (leg.d > 0.3) legs.push(leg);
            leg = null;
          }
          if (f.state === 'rest' && f.atHome) {
            if (restStart < 0) restStart = t;
          } else if (restStart >= 0) {
            rests.push(t - restStart);
            restStart = -1;
          }
          if (f.state === 'activity') {
            if (actStart < 0) actStart = t;
          } else if (actStart >= 0) {
            acts.push(t - actStart);
            actStart = -1;
          }
        },
      });
      expect(home / total, `stage ${stage} at home`).toBeGreaterThan(0.5);
      expect(legs.length).toBeGreaterThan(20);
      for (const l of legs) {
        const v = l.d / l.t;
        expect(v, `stage ${stage} leg speed`).toBeGreaterThan(0.15);
        expect(v, `stage ${stage} leg speed`).toBeLessThan(0.6);
      }
      // walking pace: about 0.3–0.45 units/s whatever the form (the first step or so is slower)
      const cruise = walkD / walkT;
      expect(cruise, `stage ${stage} cruise`).toBeGreaterThan(0.27);
      expect(cruise, `stage ${stage} cruise`).toBeLessThan(0.5);
      // (a rest at home is never shorter than 10 s; a small activity at home can stretch it a little)
      for (const r of rests.slice(1)) expect(r, `stage ${stage} rest`).toBeGreaterThan(9.5);
      expect(Math.max(...rests)).toBeLessThan(40);
      for (const a of acts) {
        expect(a, `stage ${stage} activity`).toBeGreaterThan(3.9);
        expect(a).toBeLessThan(9.2);
      }
    }
  });

  it('decides when it may stroll: never under reduced motion, asleep, in a cinematic, in onboarding or in focus', () => {
    const base: WantContext = { stage: 3, view: 'home', reduced: false, cinematic: false, asleep: false };
    const want = (o: Partial<WantContext>) => wanderWant({ ...base, ...o });
    expect(want({})).toBe('roam');
    expect(want({ view: 'garden' })).toBe('roam');
    expect(want({ reduced: true })).toBe('snap');
    expect(want({ asleep: true })).toBe('home');
    expect(want({ cinematic: true })).toBe('glide');
    expect(want({ view: 'onboarding' })).toBe('snap');
    expect(want({ view: 'focus' })).toBe('home');
    expect(want({ stage: 0 })).toBe('snap'); // the seed never moves
    expect(want({ view: 'studio' })).toBe('snap');
    expect(want({ view: 'studio', force: 'on' })).toBe('roam');
    expect(want({ view: 'garden', preview: true })).toBe('home');
    expect(want({ roam: false })).toBe('home'); // the first-run tour spotlights it where it stands
    expect(want({ force: 'off' })).toBe('snap');
    // QA can't override the rules that keep it still
    expect(want({ force: 'on', reduced: true })).toBe('snap');
    expect(want({ force: 'on', asleep: true })).toBe('home');
    expect(want({ force: 'on', view: 'focus' })).toBe('home');
    expect(want({ force: 'on', cinematic: true })).toBe('glide');
    // and with those wants it never leaves home
    for (const w of ['snap', 'home', 'glide'] as const) {
      const brain = new WanderBrain(mapFor('env-meadow', 2, ['bunny']), 2, 3);
      simulate(brain, 5 * 60, { want: () => w, onFrame: (f) => expect(f.atHome, w).toBe(true) });
    }
  });

  it('walks home before it sleeps — step by step, never a teleport', () => {
    const map = mapFor('env-meadow', 2, ['bunny']);
    const brain = new WanderBrain(map, 2, 11);
    simulate(brain, 1); // settle
    expect(brain.walkTo('mailbox')).toBe(true);
    let away = false;
    simulate(brain, 6, { onFrame: (f) => (away ||= !f.atHome) });
    expect(away).toBe(true);
    expect(brain.frame.atHome).toBe(false);
    let homeAt = -1;
    let maxStep = 0;
    simulate(brain, 30, {
      want: () => 'home',
      onFrame: (f, t, prev) => {
        maxStep = Math.max(maxStep, Math.hypot(f.x - prev.x, f.z - prev.z));
        if (homeAt < 0 && f.atHome) homeAt = t;
      },
    });
    expect(homeAt).toBeGreaterThan(0.5); // it had to walk back
    expect(maxStep).toBeLessThan(0.05); // ≤ 1.5 units/s at 30 fps: hops included, never a jump
    expect(brain.frame.x).toBe(HOME.x);
    expect(brain.frame.z).toBe(HOME.z);
    expect(brain.frame.state).toBe('rest');
  });

  it('floats home in under a second for a cinematic, and snaps home under reduced motion', () => {
    const map = mapFor('env-meadow', 3);
    const brain = new WanderBrain(map, 3, 5);
    expect(brain.walkTo('mailbox')).toBe(true);
    simulate(brain, 7);
    expect(brain.frame.atHome).toBe(false);
    let homeAt = -1;
    simulate(brain, 2, { want: () => 'glide', onFrame: (f, t) => (homeAt < 0 && f.atHome ? (homeAt = t) : 0) });
    expect(homeAt).toBeGreaterThan(0);
    expect(homeAt).toBeLessThanOrEqual(1.05);
    expect(brain.walkTo('path')).toBe(true);
    simulate(brain, 4);
    expect(brain.frame.atHome).toBe(false);
    simulate(brain, 1 / 30, { want: () => 'snap' });
    expect(brain.frame.atHome).toBe(true);
  });

  it('stops where it stands when tapped, turns to you, lingers a few seconds, then carries on', () => {
    const map = mapFor('env-meadow', 3);
    const brain = new WanderBrain(map, 3, 9);
    expect(brain.walkTo('mailbox')).toBe(true);
    simulate(brain, 2.5, { face: 0.1 });
    expect(brain.frame.state).toBe('walk');
    brain.interrupt();
    const at = { x: brain.frame.x, z: brain.frame.z };
    // it finishes the step it was in (≤ one stride), then holds still facing the viewer while it lingers
    simulate(brain, 2.5, { face: 0.1 });
    expect(Math.hypot(brain.frame.x - at.x, brain.frame.z - at.z)).toBeLessThan(0.25);
    const held = { x: brain.frame.x, z: brain.frame.z };
    expect(brain.frame.state).toBe('linger');
    expect(Math.abs(wrapAngle(brain.frame.heading - 0.1))).toBeLessThan(0.05);
    simulate(brain, 0.4, { face: 0.1 });
    expect(brain.frame.x).toBe(held.x);
    expect(brain.frame.z).toBe(held.z);
    // a busy clip (the care action) keeps it lingering; then it carries on to the mailbox
    let moved = false;
    simulate(brain, 12, { face: 0.1, onFrame: (f) => (moved ||= f.moving) });
    expect(moved).toBe(true);
  });

  it('is deterministic with a seed', () => {
    const track = (seed: number) => {
      const brain = new WanderBrain(mapFor('env-woodland', 4, ['bunny', 'snail']), 4, seed);
      const out: number[] = [];
      simulate(brain, 10 * 60, { onFrame: (f, t) => (Math.round(t * 30) % 15 === 0 ? out.push(f.x, f.z, f.heading) : 0) });
      return out;
    };
    expect(track(42)).toEqual(track(42));
    expect(track(42)).not.toEqual(track(43));
  });

  it('never slides its feet: stepping forms only travel and turn while lifted', () => {
    for (let stage = 1; stage <= 3; stage += 1) {
      const g = gaitFor(stage);
      expect(isStepping(g.kind)).toBe(true);
      const stride = g.speed / g.cadence;
      const brain = new WanderBrain(mapFor('env-meadow', stage, ['bunny']), stage, 21);
      let checked = 0;
      simulate(brain, 6 * 60, {
        onFrame: (f, _t, prev) => {
          if (!f.stepping) return;
          const sameStep = Math.floor(prev.phase + 1e-9) === Math.floor(f.phase - 1e-9);
          if (!sameStep || lifted(g.kind, prev.phase) || lifted(g.kind, f.phase)) return;
          const s0 = prev.phase - Math.floor(prev.phase);
          const s1 = f.phase - Math.floor(f.phase);
          // both frames inside one planted stretch of the same step (not straddling an airborne part)
          if (g.kind !== 'waddle' && s0 < 0.5 !== s1 < 0.5) return;
          checked += 1;
          expect(Math.hypot(f.x - prev.x, f.z - prev.z), `stage ${stage}`).toBeLessThan(0.004 * stride + 1e-9);
          expect(Math.abs(wrapAngle(f.heading - prev.heading)), `stage ${stage} turn`).toBeLessThan(0.01);
        },
      });
      // (the waddle's lift spans most of each step: fewer planted frames to check)
      expect(checked, `stage ${stage}`).toBeGreaterThan(g.kind === 'waddle' ? 20 : 100);
    }
  });

  it('turns smoothly into the way it walks', () => {
    for (let stage = 1; stage <= 5; stage += 1) {
      const g = gaitFor(stage);
      const brain = new WanderBrain(mapFor('env-meadow', stage), stage, 31);
      simulate(brain, 5 * 60, {
        onFrame: (f, _t, prev) => {
          if (f.state !== 'walk' || prev.state !== 'walk') return;
          expect(Math.abs(wrapAngle(f.heading - prev.heading)), `stage ${stage}`).toBeLessThanOrEqual(g.turnRate / 30 + 1e-6);
        },
      });
    }
  });
});

describe('gaits', () => {
  it('give each form its own way of getting about: the seed never moves', () => {
    expect(GAITS.map((g) => g.kind)).toEqual(['still', 'hop', 'waddle', 'skip', 'drift', 'glide']);
    expect(GAITS[0]!.speed).toBe(0);
    for (const g of GAITS.slice(1)) {
      expect(g.speed).toBeGreaterThanOrEqual(0.3);
      expect(g.speed).toBeLessThanOrEqual(0.6);
    }
    expect(gaitFor(9).kind).toBe('glide');
    expect(gaitFor(-1).kind).toBe('still');
  });

  it('advance each step from 0 to 1, flat while a foot is planted', () => {
    for (const kind of ['hop', 'waddle', 'skip'] as const) {
      expect(advance(kind, 0)).toBe(0);
      expect(advance(kind, 1)).toBeCloseTo(1, 9);
      let prev = 0;
      for (let i = 0; i <= 200; i += 1) {
        const s = i / 200;
        const a = advance(kind, s);
        expect(a).toBeGreaterThanOrEqual(prev - 1e-12);
        prev = a;
        if (!lifted(kind, s) && kind !== 'waddle') expect(a === 0 || a === 1, `${kind} ${s}`).toBe(true);
      }
      expect(stepProgress(kind, 2.5)).toBeCloseTo(2 + advance(kind, 0.5), 9);
    }
  });
});

describe('visitors get about', () => {
  it('only a little, staying clear of the path and the companion’s clearing; the frog keeps to its lily pads', () => {
    for (const [id, s] of Object.entries(VISITOR_SPOTS) as [VisitorId, (typeof VISITOR_SPOTS)[VisitorId]][]) {
      const roam = VISITOR_ROAM[id];
      expect(roam, id).toBeLessThanOrEqual(0.25);
      if (id === 'frog' || id === 'owl' || id === 'songbird') continue;
      expect(pathDistance(s.x, s.z) - roam, id).toBeGreaterThan(PATH.halfWidth + 0.1);
      expect(Math.hypot(s.x, s.z) - roam, id).toBeGreaterThan(0.9);
    }
    const frog = VISITOR_SPOTS.frog;
    for (const [dx, dz] of FROG_PADS) expect(inPond(frog.x + dx, frog.z + dz, -0.12), `${dx},${dz}`).toBe(true);
    // the companion's walk map keeps it clear of each visitor's whole roaming patch
    const map = mapFor('env-meadow', 3, ['bunny', 'hedgehog', 'snail']);
    for (const id of ['bunny', 'hedgehog', 'snail'] as const) {
      const s = VISITOR_SPOTS[id];
      for (let a = 0; a < Math.PI * 2; a += 0.5) {
        const r = VISITOR_ROAM[id];
        expect(walkable(map, s.x + Math.sin(a) * r, s.z + Math.cos(a) * r), id).toBe(false);
      }
    }
  });
});
