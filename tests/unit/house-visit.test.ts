/**
 * b10, Mallow's house — going in and out (pet/houseVisit.ts), on a fake clock:
 * - asleep inside: to the door, the door opens, a squish through it, gone, the door shuts, the windows glow; awake (or
 *   the choice turned off) it opens, squeezes out, pops back with a bounce, the door shuts; already asleep inside when
 *   the app opens it is simply inside; sleeping outside stays as it was (no door at all);
 * - reduced motion: no walk, no squash, the door stays shut: a soft fade;
 * - short visits: 20–40 s, a little likelier in the rain, less in Calm mode; what ends one; never under a cinematic;
 * - each knock's answer: on a visit out with a wave, asleep a sleepy peek from a crack, outside a rattle outward;
 * - `inside` from through the door until out again; the chimney's puffs (none when calm).
 */
import { describe, expect, it } from 'vitest';
import { HOUSE_T, HouseVisit, PEEK_OPEN, PUFF_EVERY, SQUISH, SQUISH_AT, squishAt, VISIT, visitChance, type HouseFrame, type HouseInput } from '@/game/pet/houseVisit';

const DT = 1 / 30;

function input(o: Partial<HouseInput> = {}): HouseInput {
  return { available: true, sleepInside: false, outNow: false, endVisit: false, atDoor: false, reduced: false, calm: false, snap: false, ...o };
}

/** Run `seconds` of frames; `each` sees every frame (a copy of what matters). */
function run(h: HouseVisit, seconds: number, i: HouseInput | ((t: number, f: HouseFrame) => HouseInput), each?: (f: HouseFrame, t: number) => void): HouseFrame {
  let f = h.frame;
  for (let t = 0; t < seconds; t += DT) {
    f = h.update(DT, typeof i === 'function' ? i(t, f) : i);
    each?.(f, t);
  }
  return f;
}

describe('asleep inside (houseVisit.ts)', () => {
  it('walks to the door, the door opens, it squishes through, the door shuts and the windows glow', () => {
    const h = new HouseVisit(7);
    // asleep inside, not yet at the door: it asks the stroll to take it there, and waits outside
    let f = run(h, 1, input({ sleepInside: true }));
    expect(f.phase).toBe('out');
    expect(f.wantDoor).toBe(true);
    expect(f.inside).toBe(false);
    expect(f.door).toBe(0);
    // at the door: the door swings open, then the squish
    const seen = { open: 0, squishMaxZ: 0, squishMinX: 1, hiddenAt: -1, insideAt: -1, shutAt: -1 };
    f = run(h, 4, input({ sleepInside: true, atDoor: true }), (fr, t) => {
      seen.open = Math.max(seen.open, fr.door);
      if (fr.rig.visible) {
        seen.squishMaxZ = Math.max(seen.squishMaxZ, fr.rig.sz);
        seen.squishMinX = Math.min(seen.squishMinX, fr.rig.sx);
      }
      if (!fr.rig.visible && seen.hiddenAt < 0) seen.hiddenAt = t;
      if (fr.inside && seen.insideAt < 0) seen.insideAt = t;
      if (fr.phase === 'inside' && seen.shutAt < 0) seen.shutAt = t;
    });
    expect(seen.open).toBe(1);
    // a marshmallow: long and narrow along its way through the doorway
    expect(seen.squishMaxZ).toBeCloseTo(SQUISH.z, 2);
    expect(seen.squishMinX).toBeCloseTo(SQUISH.x, 2);
    // gone once through the door (open + squish), `inside` from then on, the door shut after it
    expect(seen.hiddenAt).toBeGreaterThan(HOUSE_T.open + HOUSE_T.travel - 0.1);
    expect(seen.insideAt).toBeGreaterThanOrEqual(seen.hiddenAt);
    expect(seen.shutAt).toBeGreaterThan(seen.hiddenAt + HOUSE_T.close - 0.1);
    expect(f.phase).toBe('inside');
    expect(f.reason).toBe('sleep');
    expect(f.door).toBe(0);
    expect(f.rig.visible).toBe(false);
    // the windows' warm light eased in
    expect(f.glow).toBe(1);
  });

  it('wakes: the door opens, it squeezes out, pops back to its shape with a bounce, the door shuts; `inside` until it is out', () => {
    const h = new HouseVisit(7);
    run(h, 6, input({ sleepInside: true, atDoor: true }));
    expect(h.frame.phase).toBe('inside');
    let popped = false;
    let bounce = 0;
    let hop = 0;
    let outWhileInside = false;
    const f = run(h, 4, input({ sleepInside: false, atDoor: true }), (fr) => {
      if (fr.popped) popped = true;
      if (popped && fr.phase === 'coming-out') {
        bounce = Math.max(bounce, fr.rig.sy);
        hop = Math.max(hop, fr.rig.hop);
      }
      // (inside stays true while it is still in the doorway, false once it has popped out)
      if (popped && fr.inside) outWhileInside = true;
    });
    expect(popped).toBe(true);
    expect(bounce).toBeGreaterThan(1.05);
    expect(hop).toBeGreaterThan(0.03);
    expect(outWhileInside).toBe(false);
    expect(f.phase).toBe('out');
    expect(f.inside).toBe(false);
    expect(f.wantDoor).toBe(false);
    expect(f.door).toBe(0);
    expect(f.rig).toMatchObject({ visible: true, travel: 0, sx: 1, sy: 1, sz: 1, fade: 1 });
    // the windows go dark again once it has gone
    expect(f.glow).toBe(0);
  });

  it('already asleep inside when the app opens: simply inside, with no walk and no door', () => {
    const h = new HouseVisit(7);
    const f = h.update(DT, input({ sleepInside: true, snap: true }));
    expect(f.phase).toBe('inside');
    expect(f.inside).toBe(true);
    expect(f.door).toBe(0);
    expect(f.glow).toBe(1);
    expect(f.rig.visible).toBe(false);
  });

  it('asleep outside (the choice not made, or outside chosen) is just as before: no door, no walk', () => {
    const h = new HouseVisit(7);
    const f = run(h, 5, input({ sleepInside: false, atDoor: false }));
    expect(f.phase).toBe('out');
    expect(f.wantDoor).toBe(false);
    expect(f.door).toBe(0);
    expect(f.inside).toBe(false);
  });

  it('where the cottage isn’t (a realm, the greenhouse) or a cinematic starts, it is out at once, no door', () => {
    const h = new HouseVisit(7);
    run(h, 6, input({ sleepInside: true, atDoor: true }));
    expect(h.frame.inside).toBe(true);
    const f = h.update(DT, input({ sleepInside: true, atDoor: true, outNow: true }));
    expect(f.phase).toBe('out');
    expect(f.inside).toBe(false);
    expect(f.rig.visible).toBe(true);
    expect(f.door).toBe(0);
    const g = new HouseVisit(7);
    run(g, 6, input({ sleepInside: true, atDoor: true }));
    expect(g.update(DT, input({ sleepInside: true, available: false })).phase).toBe('out');
  });
});

describe('reduced motion', () => {
  it('a soft fade where it stands: no walk to the door, no squash, the door stays shut; and back the same way', () => {
    const h = new HouseVisit(7);
    let squashed = false;
    let doorMoved = false;
    let fades: number[] = [];
    let f = run(h, 1.5, input({ sleepInside: true, reduced: true, calm: true }), (fr) => {
      if (fr.rig.sx !== 1 || fr.rig.sy !== 1 || fr.rig.sz !== 1) squashed = true;
      if (fr.door !== 0) doorMoved = true;
      if (fr.rig.visible) fades.push(fr.rig.fade);
    });
    expect(f.wantDoor).toBe(false);
    expect(f.phase).toBe('inside');
    expect(squashed).toBe(false);
    expect(doorMoved).toBe(false);
    // it faded out, steadily
    expect(fades[0]!).toBeGreaterThan(0.9);
    for (let k = 1; k < fades.length; k += 1) expect(fades[k]!).toBeLessThanOrEqual(fades[k - 1]! + 1e-9);
    fades = [];
    f = run(h, 1.5, input({ sleepInside: false, reduced: true, calm: true }), (fr) => {
      if (fr.door !== 0) doorMoved = true;
      if (fr.rig.visible) fades.push(fr.rig.fade);
    });
    expect(f.phase).toBe('out');
    expect(doorMoved).toBe(false);
    expect(fades[0]!).toBeLessThan(0.2);
    expect(fades.at(-1)!).toBe(1);
  });
});

describe('short visits', () => {
  it('a visit goes in at the door, stays 20–40 s, and comes out again', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const h = new HouseVisit(seed);
      h.visit();
      let insideFor = 0;
      let wasIn = false;
      run(h, 50, input({ atDoor: true }), (fr) => {
        if (fr.inside) {
          insideFor += DT;
          wasIn = true;
        }
      });
      expect(wasIn).toBe(true);
      expect(h.frame.phase).toBe('out');
      expect(insideFor).toBeGreaterThan(VISIT.seconds[0] - 0.2);
      expect(insideFor).toBeLessThan(VISIT.seconds[1] + HOUSE_T.close + HOUSE_T.outOpen + 0.5);
    }
  });

  it('ends early for the tiny-step moment, care, a focus or together session (`endVisit`), and never starts then', () => {
    const h = new HouseVisit(3);
    h.visit(30);
    run(h, 4, input({ atDoor: true }));
    expect(h.frame.phase).toBe('inside');
    run(h, 3, input({ atDoor: true, endVisit: true }));
    expect(h.frame.phase).toBe('out');
    // asked for while busy: dropped, it stays out
    const g = new HouseVisit(3);
    g.visit(30);
    const f = run(g, 3, input({ atDoor: true, endVisit: true }));
    expect(f.phase).toBe('out');
    expect(f.wantDoor).toBe(false);
  });

  it('is a little likelier in the rain and less likely in Calm mode', () => {
    const plain = visitChance({ rain: false, calm: false });
    expect(plain).toBeCloseTo(VISIT.chance);
    expect(visitChance({ rain: true, calm: false })).toBeGreaterThan(plain);
    expect(visitChance({ rain: false, calm: true })).toBeLessThan(plain);
    // the roll follows the chance (seeded)
    const h = new HouseVisit(11);
    let yes = 0;
    for (let k = 0; k < 2000; k += 1) if (h.rollVisit(plain)) yes += 1;
    expect(yes / 2000).toBeGreaterThan(plain - 0.05);
    expect(yes / 2000).toBeLessThan(plain + 0.05);
  });

  it('turns into sleeping inside if bedtime comes while it is in there', () => {
    const h = new HouseVisit(3);
    h.visit(25);
    run(h, 4, input({ atDoor: true }));
    expect(h.frame.reason).toBe('visit');
    const f = run(h, 30, input({ atDoor: true, sleepInside: true }));
    expect(f.phase).toBe('inside');
    expect(f.reason).toBe('sleep');
  });
});

describe('a knock', () => {
  it('on a visit: Mallow comes out, then waves', () => {
    const h = new HouseVisit(5);
    h.visit(30);
    run(h, 4, input({ atDoor: true }));
    expect(h.knock(false)).toBe('come-out');
    let waved = false;
    const f = run(h, 4, input({ atDoor: true }), (fr) => {
      if (fr.wave) waved = true;
    });
    expect(waved).toBe(true);
    expect(f.phase).toBe('out');
  });

  it('asleep inside: the door opens a crack, a sleepy Mallow peeks out of it, the door shuts, it sleeps on', () => {
    const h = new HouseVisit(5);
    run(h, 6, input({ sleepInside: true, atDoor: true }));
    expect(h.knock(false)).toBe('peek');
    let maxDoor = 0;
    let peeked = false;
    let peekSeen = false;
    let leftHouse = false;
    const f = run(h, 4, input({ sleepInside: true, atDoor: true }), (fr) => {
      maxDoor = Math.max(maxDoor, fr.door);
      if (fr.peeked) peeked = true;
      if (fr.peeking && fr.rig.visible) {
        peekSeen = true;
        // narrow, low (its crown under the eaves), facing out, toward the crack
        expect(fr.rig.sx).toBeLessThan(0.7);
        expect(fr.rig.sy).toBeLessThan(0.75);
        expect(fr.rig.facingIn).toBe(false);
        expect(fr.rig.side).toBeGreaterThanOrEqual(0);
      }
      if (fr.phase !== 'inside' || !fr.inside) leftHouse = true;
    });
    expect(peeked).toBe(true);
    expect(peekSeen).toBe(true);
    expect(maxDoor).toBeCloseTo(PEEK_OPEN, 3);
    expect(leftHouse).toBe(false);
    expect(f.phase).toBe('inside');
    expect(f.reason).toBe('sleep');
    expect(f.door).toBe(0);
    expect(f.rig.visible).toBe(false);
  });

  // (a one-shot left up replayed the sleepy clip every frame, so Mallow, never done with it, never set off on a stroll
  // again, and the door's click repeated after a rattle)
  it('raises its one-shots for one frame only: the sleepy clip and the door’s click play once a knock', () => {
    const out = new HouseVisit(5);
    out.knock(false);
    const rattles: boolean[] = [];
    run(out, 1, input(), (fr) => rattles.push(fr.rattled));
    expect(rattles.filter(Boolean)).toHaveLength(1);
    expect(rattles[0]).toBe(true);
    const asleep = new HouseVisit(5);
    run(asleep, 6, input({ sleepInside: true, atDoor: true }));
    expect(asleep.knock(false)).toBe('peek');
    const peeks: boolean[] = [];
    run(asleep, 4, input({ sleepInside: true, atDoor: true }), (fr) => peeks.push(fr.peeked));
    expect(peeks.filter(Boolean)).toHaveLength(1);
    expect(peeks[0]).toBe(true);
  });

  it('Mallow outside: the door rattles outward a little and settles', () => {
    const h = new HouseVisit(5);
    expect(h.knock(false)).toBe('rattle');
    let max = 0;
    let min = 0;
    const f = run(h, 1, input(), (fr) => {
      max = Math.max(max, fr.rattle);
      min = Math.min(min, fr.rattle);
    });
    expect(max).toBeGreaterThan(0.03);
    expect(min).toBe(0);
    expect(f.rattle).toBe(0);
    expect(f.phase).toBe('out');
    // reduced motion: the door stays still
    const g = new HouseVisit(5);
    g.knock(true);
    let moved = false;
    run(g, 1, input({ reduced: true }), (fr) => {
      if (fr.rattle !== 0) moved = true;
    });
    expect(moved).toBe(false);
  });
});

describe('the chimney', () => {
  it('puffs now and then while Mallow is inside, never when calm (low stimulation or reduced motion)', () => {
    const h = new HouseVisit(9);
    let puffs = 0;
    run(h, 6, input({ sleepInside: true, atDoor: true }));
    run(h, 60, input({ sleepInside: true, atDoor: true }), (fr) => {
      if (fr.puff) puffs += 1;
    });
    expect(puffs).toBeGreaterThanOrEqual(Math.floor(60 / PUFF_EVERY[1]));
    expect(puffs).toBeLessThanOrEqual(Math.ceil(60 / PUFF_EVERY[0]) + 1);
    let calmPuffs = 0;
    run(h, 60, input({ sleepInside: true, atDoor: true, calm: true }), (fr) => {
      if (fr.puff) calmPuffs += 1;
    });
    expect(calmPuffs).toBe(0);
    // and none while it is outside
    const g = new HouseVisit(9);
    let outPuffs = 0;
    run(g, 30, input(), (fr) => {
      if (fr.puff) outPuffs += 1;
    });
    expect(outPuffs).toBe(0);
  });
});

describe('popping out of the door (b11, the owner: “fix when Mallow pops out the house”)', () => {
  it('is squished only while its body is in the doorway: its own shape the moment it is through, never a flat pill', () => {
    const h = new HouseVisit(7);
    run(h, 6, (t) => input({ sleepInside: true, atDoor: t > 0.2 }));
    expect(h.frame.phase).toBe('inside');
    const out: { travel: number; sx: number; sy: number; sz: number; visible: boolean }[] = [];
    run(h, 4, input({ sleepInside: false, atDoor: true }), (f) => {
      if (f.phase === 'coming-out' && f.rig.visible) out.push({ travel: f.rig.travel, sx: f.rig.sx, sy: f.rig.sy, sz: f.rig.sz, visible: f.rig.visible });
    });
    expect(out.length).toBeGreaterThan(10);
    for (const r of out) {
      // never flatter than the squish (it was 0.7 tall: a pill on its side), never longer
      expect(r.sy).toBeGreaterThanOrEqual(SQUISH.y - 1e-6);
      expect(r.sz).toBeLessThanOrEqual(SQUISH.z + 1e-6);
      // out of the doorway: its own shape (or the pop's small bounce once it is out)
      if (r.travel <= SQUISH_AT.free) expect(r.sx).toBeGreaterThan(0.9);
    }
    // in the doorway it is squished, and it squeezes through narrow
    expect(Math.min(...out.filter((r) => r.travel >= SQUISH_AT.full).map((r) => r.sx))).toBeCloseTo(SQUISH.x, 2);
    expect(h.frame.phase).toBe('out');
  });

  it('goes in the same way: up out of its squat on the doorstep, squished only once its body meets the doorway', () => {
    const h = new HouseVisit(3);
    const seen: { travel: number; sx: number; sz: number }[] = [];
    run(h, 6, (t) => input({ sleepInside: true, atDoor: t > 0.2 }), (f) => {
      if (f.phase === 'going-in' && f.rig.visible && f.rig.travel > 0) seen.push({ travel: f.rig.travel, sx: f.rig.sx, sz: f.rig.sz });
    });
    expect(seen.length).toBeGreaterThan(5);
    for (const r of seen) if (r.travel <= SQUISH_AT.free) expect(r.sz).toBeLessThan(1.1);
    expect(Math.max(...seen.map((r) => r.sz))).toBeCloseTo(SQUISH.z, 2);
  });

  it('squishes by where the body is: none out on the lawn, all of it from the doorway in', () => {
    expect(squishAt(0)).toBe(0);
    expect(squishAt(SQUISH_AT.free)).toBe(0);
    expect(squishAt(SQUISH_AT.full)).toBe(1);
    expect(squishAt(1)).toBe(1);
    expect(squishAt((SQUISH_AT.free + SQUISH_AT.full) / 2)).toBeCloseTo(0.5, 6);
  });
});

