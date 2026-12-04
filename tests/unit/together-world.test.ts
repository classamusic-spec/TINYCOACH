/**
 * b7 together, the 3D side: Mallow's small version of your task (game/pet/mimicClips.ts, world/mimicProps.ts).
 * - Every clip plays on every form (the seed and the Sprout have no arms) with every variant, at full and half motion
 *   and a low day's pace, and stays finite; the reduced-motion pose only changes the face.
 * - The props: each within its triangle budget; a variant shows at most two meshes and ≤ 1.5k triangles (the brief's
 *   ≤ 3 draws, ≤ 1.5k); built ahead after a calm moment and drawn once invisibly (buffers on the GPU early).
 * - The kit plays the wanted clip only at home on the idle base, waits for another clip (a touch reaction), pauses
 *   between plays, switches at once to a new task, stops when the session ends; props show only while it mimics
 *   (never under reduced motion or on the seed), scale in and out, and a held cup is in front of the body (never hidden
 *   inside it) on every form; ground props stand beyond its widest point.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PetRig } from '@/game/pet/PetRig';
import { MIMIC_ACTIONS, MIMIC_STYLE, type MimicAction } from '@/game/pet/mimicClips';
import { MIMIC, mimicSeconds, mimicWant, type MimicVariant, type MimicWant } from '@/game/rules/together';
import { MIMIC_AHEAD, MIMIC_BUILDERS, MIMIC_PROP_IDS, MIMIC_PROP_IN, MIMIC_PROPS, MimicKit } from '@/game/world/mimicProps';
import type { VfxSystem } from '@/game/vfx/VfxSystem';

const getContext = HTMLCanvasElement.prototype.getContext;
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => ({
    createRadialGradient: () => ({ addColorStop: () => undefined }),
    fillRect: () => undefined,
  })) as unknown as typeof getContext;
});
afterAll(() => {
  HTMLCanvasElement.prototype.getContext = getContext;
});

/** The director's stage scale per form (WorldDirector STAGE_SCALE). */
const STAGE_SCALE = [0.95, 0.92, 0.9, 0.86, 0.84, 0.82];
const FORMS = [0, 1, 2, 3, 4, 5];
const DT = 1 / 30;
const ground = () => 0;
const VARIANTS = [...new Set(Object.values(MIMIC).map((m) => m.variant))] as MimicVariant[];
const wantFor = (variant: MimicVariant, o: Partial<MimicWant> = {}): MimicWant => {
  const m = Object.values(MIMIC).find((x) => x.variant === variant)!;
  return { ...m, still: false, amp: 1, pace: 1, ...o };
};

function rigAt(stage: number): PetRig {
  const rig = new PetRig(stage);
  rig.root.scale.setScalar(STAGE_SCALE[stage]!);
  rig.update(DT);
  return rig;
}

/** Drive the kit and the rig together for `seconds` (as the director does each frame). */
function run(kit: MimicKit, rig: PetRig, want: MimicWant | null, seconds: number, ok = true) {
  for (let t = 0; t < seconds; t += DT) {
    kit.drive(DT, rig, want, ok);
    rig.update(DT);
    kit.update(DT, rig, { idle: true, ground });
  }
}

function finitePose(rig: PetRig): boolean {
  const vals: number[] = [];
  rig.root.traverse((o) => vals.push(o.position.x, o.position.y, o.position.z, o.rotation.x, o.rotation.y, o.rotation.z, o.scale.x, o.scale.y, o.scale.z));
  return vals.every(Number.isFinite);
}

describe('the mimic clips', () => {
  it('play on every form with every variant (full motion, half, a low day’s pace) and stay finite', () => {
    for (const stage of FORMS) {
      const rig = rigAt(stage);
      // (the kit keeps the rig's own idle bits off while it mimics)
      rig.setChatter(false);
      for (const v of VARIANTS) {
        for (const [amp, pace] of [
          [1, 1],
          [0.5, 1],
          [1, 0.7],
        ] as const) {
          const w = wantFor(v, { amp, pace });
          MIMIC_STYLE.amp = amp;
          MIMIC_STYLE.pace = pace;
          MIMIC_STYLE.variant = v;
          expect(rig.playMimic(`mimic-${w.clip}` as MimicAction, mimicSeconds(w.clip, pace))).toBe(true);
          // (the rig takes at most 1/20 s a frame)
          const steps = Math.ceil(mimicSeconds(w.clip, pace) / 0.05) + 2;
          for (let i = 0; i < steps; i += 1) {
            rig.update(0.05);
            expect(finitePose(rig), `${stage} ${v} ${amp} ${pace}`).toBe(true);
          }
          expect(rig.clip, `${stage} ${v}: it ends by itself`).toBeNull();
        }
      }
    }
  });

  it('the reduced-motion pose moves nothing: only the face', () => {
    const rig = rigAt(3);
    rig.setReducedMotion(true);
    for (let i = 0; i < 30; i += 1) rig.update(DT);
    const before = [rig.bodyGroup.rotation.x, rig.bodyGroup.rotation.z, rig.squashGroup.scale.y];
    rig.playMimic('mimic-still', 8);
    const pose = { hop: 0, sx: 1, sy: 1, tiltX: 0, tiltZ: 0, yaw: 0, offsetX: 0, armL: 0, armR: 0, armFwd: 0, perk: 0, eyes: 'open', mouth: 'smile', mouthScale: 1, blush: 0, lookX: 0, lookY: 0, glow: 0, float: 0, swell: 1, cheeks: 0 } as never;
    MIMIC_ACTIONS['mimic-still'].apply(0.5, 4, pose, 8);
    const p = pose as unknown as Record<string, number | string>;
    for (const k of ['hop', 'tiltX', 'tiltZ', 'yaw', 'offsetX', 'armL', 'armR', 'armFwd', 'perk', 'lookX', 'lookY', 'glow', 'float']) expect(p[k], k).toBe(0);
    expect(p.sy).toBe(1);
    expect(p.eyes).toBe('happy');
    for (let i = 0; i < 30; i += 1) rig.update(DT);
    expect(Math.abs(rig.bodyGroup.rotation.z - before[1]!)).toBeLessThan(0.05);
  });
});

describe('the props', () => {
  it('are each small (≤ 700 triangles with their ink); a variant shows ≤ 2 meshes and ≤ 1.5k triangles', () => {
    const tris: Record<string, number> = {};
    for (const id of MIMIC_PROP_IDS) {
      const g = MIMIC_BUILDERS[id]();
      tris[id] = g.tris;
      expect(g.tris, id).toBeLessThanOrEqual(700);
      expect(g.steps[g.steps.length - 1], id).toBe(g.geometry.getAttribute('position').count);
      g.geometry.dispose();
    }
    for (const v of VARIANTS) {
      const ids = MIMIC_PROPS[v];
      expect(ids.length, v).toBeLessThanOrEqual(2);
      expect(ids.reduce((n, id) => n + tris[id]!, 0), v).toBeLessThanOrEqual(1500);
    }
  });

  it('are built ahead after a calm moment and drawn once with no colour or depth, then hidden', () => {
    const kit = new MimicKit();
    const rig = rigAt(3);
    kit.update(MIMIC_AHEAD - 0.1, rig, { idle: true, ground });
    expect(kit.isBuilt).toBe(false);
    // built, and drawn once in that same frame (as the quilt is)
    kit.update(0.2, rig, { idle: true, ground });
    expect(kit.isBuilt).toBe(true);
    const meshes = kit.group.children as THREE.Mesh[];
    expect(meshes).toHaveLength(MIMIC_PROP_IDS.length);
    expect(meshes.every((m) => m.visible)).toBe(true);
    expect(kit.material.colorWrite).toBe(false);
    expect(kit.material.depthWrite).toBe(false);
    kit.update(DT, rig, { idle: true, ground });
    expect(meshes.every((m) => !m.visible)).toBe(true);
    expect(kit.material.colorWrite).toBe(true);
    // not while a cinematic plays
    const busy = new MimicKit();
    busy.update(MIMIC_AHEAD + 1, rig, { idle: false, ground });
    expect(busy.isBuilt).toBe(false);
  });
});

describe('the kit plays it and shows the props only while it mimics', () => {
  it('plays the wanted clip at home on the idle base, with a calm pause between plays', () => {
    const kit = new MimicKit();
    const rig = rigAt(3);
    const want = wantFor('broom');
    run(kit, rig, want, 0.2, false);
    expect(rig.clip).toBeNull();
    run(kit, rig, want, 0.2);
    expect(rig.clip).toBe('mimic-sweep');
    expect(kit.info().draws).toBe(1);
    expect(kit.info().props[0]!.id).toBe('broom');
    // to the end of the play, then a pause (the props stay in its hands meanwhile), then the next play
    run(kit, rig, want, mimicSeconds('sweep') - 0.1);
    expect(rig.clip).toBeNull();
    expect(kit.info().props).toHaveLength(1);
    run(kit, rig, want, 3.4);
    expect(rig.clip).toBe('mimic-sweep');
    expect(kit.info().plays).toBe(2);
  });

  it('waits for another clip (a touch reaction) with its props put away, then carries on', () => {
    const kit = new MimicKit();
    const rig = rigAt(3);
    const want = wantFor('cup');
    run(kit, rig, want, 1);
    expect(kit.info().shown).toBe(1);
    rig.play('giggle');
    run(kit, rig, want, MIMIC_PROP_IN + 0.1);
    expect(rig.clip).toBe('giggle');
    expect(kit.info().props).toHaveLength(0);
    run(kit, rig, want, 4);
    expect(rig.clip).toBe('mimic-sip');
    expect(kit.info().props.map((p) => p.id)).toEqual(['cup']);
  });

  it('switches at once to another task’s clip, and stops (easing back) when the session ends', () => {
    const kit = new MimicKit();
    const rig = rigAt(4);
    run(kit, rig, wantFor('cup'), 1);
    expect(rig.clip).toBe('mimic-sip');
    run(kit, rig, wantFor('pebbles'), 0.1);
    expect(rig.clip).toBe('mimic-tidy');
    run(kit, rig, wantFor('pebbles'), 1);
    expect(kit.info().props.map((p) => p.id)).toEqual(['pebbles']);
    run(kit, rig, null, MIMIC_PROP_IN + 0.1);
    expect(rig.clip).toBeNull();
    expect(kit.info().props).toHaveLength(0);
    expect(rig.touch.carry).toBe(0);
  });

  it('reduced motion: the still pose and no props; the seed: no props', () => {
    const kit = new MimicKit();
    const rig = rigAt(3);
    run(kit, rig, wantFor('cup', { still: true }), 1);
    expect(rig.clip).toBe('mimic-still');
    expect(kit.info().props).toHaveLength(0);
    const seed = rigAt(0);
    const k2 = new MimicKit();
    run(k2, seed, mimicWant({ category: 'household', view: 'home', watching: false, tour: false, asleep: false, reduced: false, lowStim: false, lowEnergy: false, stage: 0 }), 1);
    expect(seed.clip).toBe('mimic-breathe');
    expect(k2.info().props).toHaveLength(0);
  });

  it('holds a cup in front of the body on every form (not hidden inside it), and ground props beyond its widest point', () => {
    for (const stage of [1, 2, 3, 4, 5]) {
      const rig = rigAt(stage);
      const kit = new MimicKit();
      run(kit, rig, wantFor('cup'), 0.3);
      kit.hold = 0.4; // sipping: the cup at the mouth
      run(kit, rig, wantFor('cup'), 1);
      const cup = kit.group.children.find((m) => m.name === 'mimic-cup')!;
      rig.bodyGroup.updateWorldMatrix(true, false);
      const local = rig.bodyGroup.worldToLocal(cup.position.clone());
      const r = rig.body.radiusAt(Math.min(rig.body.height, Math.max(0, local.y)));
      expect(local.z, `form ${stage}: in front of the skin`).toBeGreaterThan(Math.sqrt(Math.max(0, r * r - local.x * local.x)));
      expect(local.y, `form ${stage}: up by the face`).toBeGreaterThan(rig.body.height * 0.35);
      // ground props: the pebbles stand clear of the body, on the grass
      const k2 = new MimicKit();
      run(k2, rig, wantFor('pebbles'), 1);
      const peb = k2.group.children.find((m) => m.name === 'mimic-pebbles')!;
      let wide = 0;
      for (let y = 0; y <= rig.body.height; y += rig.body.height / 40) wide = Math.max(wide, rig.body.radiusAt(y));
      expect(Math.hypot(peb.position.x, peb.position.z), `form ${stage}`).toBeGreaterThan(wide * STAGE_SCALE[stage]!);
      expect(peb.position.y).toBeGreaterThanOrEqual(0);
    }
  });

  it('every effect a clip asks for is handled here, quietly (no sounds), and nothing else is', () => {
    const kit = new MimicKit();
    const rig = rigAt(3);
    const bursts: string[] = [];
    const vfx = { burst: (kind: string) => bursts.push(kind) } as unknown as VfxSystem;
    const names = new Set(Object.values(MIMIC_ACTIONS).flatMap((d) => (d.events ?? []).map(([, n]) => n)));
    for (const n of names) {
      expect(n.startsWith('mimic-'), n).toBe(true);
      expect(kit.rigEvent(n, rig, vfx), n).toBe(true);
    }
    expect(kit.rigEvent('chime', rig, vfx)).toBe(false);
    MIMIC_STYLE.variant = 'wash';
    bursts.length = 0;
    kit.rigEvent('mimic-dew', rig, vfx);
    expect(bursts).toEqual(['drop']);
  });
});
