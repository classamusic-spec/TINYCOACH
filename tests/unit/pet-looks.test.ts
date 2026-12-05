/**
 * b11 looks: alternate looks for every companion form (pet/looks.ts, PetRig.setFormLook).
 * - Classic is today's colors exactly: every form, built now, draws every part in the colors the builders used before
 *   the colors moved into pet/looks.ts (tests/unit/fixtures/pet-classic-colors.json, a snapshot of the old builders), and
 *   a look worn and taken off again comes back to them exactly.
 * - Every form has every look; a look changes colors (never the shape: the triangle count stays the same).
 * - Recoloring is the same as building: a form built and then switched to a look matches the same form switched with
 *   no fade, part for part (every colored part is tagged; nothing is missed).
 * - The cross-fade takes 0.4 s, reuses the same materials (nothing new is allocated), and cuts under reduced motion.
 * - The night look glows in the accents; Calm mode's low stimulation halves the glow; reduced motion stills its breath.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PetRig } from '@/game/pet/PetRig';
import { CLASSIC, formPalette, LOOK_FADE, lookGlow, toHsl } from '@/game/pet/looks';
import { FORM_LOOKS, type FormLook } from '@/game/rules/looks';
import type { ToonGlossMaterial } from '@/game/pet/materials';
import fixture from './fixtures/pet-classic-colors.json';
import { rigColors, rigTriangles, type PartColors } from './looks/rigColors';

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

const FORMS = [0, 1, 2, 3, 4, 5];
const SEASONS: FormLook[] = ['spring', 'summer', 'autumn', 'winter', 'night'];
const before = fixture as unknown as Record<string, { colors: PartColors[]; triangles: number }>;
/** The snapshot without the stickers' opacity (the blush fades once the rig has run). */
const beforeNoOpacity = (s: number) => before[s]!.colors.map(({ opacity: _o, ...rest }) => rest);
/** Run the rig for `seconds` (its frames are at most 1/20 s). */
function run(rig: PetRig, seconds: number) {
  for (let t = 0; t < seconds - 1e-9; t += 0.05) rig.update(Math.min(0.05, seconds - t));
}

/** Every toon material the rig draws (the parts a look recolors, hats aside). */
function toons(rig: PetRig): ToonGlossMaterial[] {
  const out = new Set<ToonGlossMaterial>();
  rig.root.traverse((o) => {
    const m = (o as THREE.Mesh).material as ToonGlossMaterial | undefined;
    if (m && !Array.isArray(m) && m.uniforms?.uTop) out.add(m);
  });
  return [...out];
}

describe('classic is today’s colors exactly', () => {
  for (const s of FORMS) {
    it(`form ${s}: every part’s colors match the old builders`, () => {
      const rig = new PetRig(s);
      expect(rigColors(rig)).toEqual(before[s]!.colors);
      expect(rigTriangles(rig)).toBe(before[s]!.triangles);
      rig.dispose();
    });
  }

  it('a look worn and taken off again comes back to classic exactly (every form, every look)', () => {
    for (const s of FORMS) {
      const rig = new PetRig(s);
      for (const look of SEASONS) {
        rig.setFormLook(look, true);
        rig.setFormLook('classic', true);
      }
      // …and once more through a full cross-fade
      rig.setFormLook('autumn');
      run(rig, 1);
      rig.setFormLook('classic');
      run(rig, 1);
      expect(rigColors(rig, { opacity: false }), `form ${s}`).toEqual(beforeNoOpacity(s));
      rig.dispose();
    }
  });

  it('a form built while a look is worn, then back to classic, matches too', () => {
    const rig = new PetRig(0);
    rig.setFormLook('winter', true);
    for (const s of FORMS) {
      rig.build(s);
      rig.setFormLook('classic', true);
      expect(rigColors(rig), `form ${s}`).toEqual(before[s]!.colors);
      rig.setFormLook('winter', true);
    }
    rig.dispose();
  });
});

describe('every form has every look', () => {
  it('the table: every part of every form, in every look, with a color for each field classic has', () => {
    for (const s of FORMS) {
      const classic = CLASSIC[s]!;
      for (const look of FORM_LOOKS) {
        const p = formPalette(s, look);
        expect(Object.keys(p.parts).sort(), `${s} ${look}`).toEqual(Object.keys(classic.parts).sort());
        expect(Object.keys(p.ink).sort()).toEqual(Object.keys(classic.ink).sort());
        for (const [slot, sw] of Object.entries(classic.parts)) {
          for (const field of Object.keys(sw)) expect(p.parts[slot]![field as keyof typeof sw], `${s} ${look} ${slot}.${field}`).toMatch(/^#[0-9a-f]{6}$/);
        }
        for (const v of [p.blush, p.sparkle, p.aura, ...Object.values(p.ink)]) expect(v).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
  });

  it('classic is the table itself; every other look changes the form’s colors', () => {
    for (const s of FORMS) {
      expect(formPalette(s, 'classic')).toBe(CLASSIC[s]);
      for (const look of SEASONS) expect(formPalette(s, look).parts, `${s} ${look}`).not.toEqual(CLASSIC[s]!.parts);
    }
  });

  it('each look is true to itself: autumn leaves turn amber, winter frosts, spring flecks, night glows', () => {
    // a green leaf (the Sprout's) in autumn is amber-russet; in winter it carries frost, in spring flecks, at night a glow
    const leafHue = toHsl(formPalette(1, 'autumn').parts.leaf!.top)[0];
    expect(leafHue).toBeGreaterThan(20);
    expect(leafHue).toBeLessThan(45);
    expect(formPalette(1, 'winter').parts.leaf!.frost).toBeDefined();
    expect(formPalette(1, 'spring').parts.leaf!.fleck).toBeDefined();
    expect(formPalette(1, 'night').parts.leaf!.glow).toBeDefined();
    // the touches belong to their own look only, and never on a body
    for (const s of FORMS) {
      for (const look of FORM_LOOKS) {
        for (const [slot, sw] of Object.entries(formPalette(s, look).parts)) {
          if (look !== 'winter') expect(sw.frost, `${s} ${look} ${slot}`).toBeUndefined();
          if (look !== 'spring') expect(sw.fleck, `${s} ${look} ${slot}`).toBeUndefined();
          if (look !== 'night') expect(sw.glow, `${s} ${look} ${slot}`).toBeUndefined();
          if (slot === 'body' || slot === 'arm') expect([sw.frost, sw.fleck, sw.glow], `${s} ${look} ${slot}`).toEqual([undefined, undefined, undefined]);
        }
      }
    }
    // the night look glows in each form's accents
    for (const s of FORMS) expect(Object.values(formPalette(s, 'night').parts).some((p) => p.glow), `form ${s}`).toBe(true);
  });

  it('the Prism stays glass and the Starbloom’s crystals stay crystal in every look (same opacity, pattern, facets)', () => {
    for (const s of [4, 5]) {
      const rig = new PetRig(s);
      const shape = () => toons(rig).map((m) => [m.uniforms.uOpacity.value, (m.uniforms as Record<string, THREE.IUniform>).uPattern!.value, (m.uniforms as Record<string, THREE.IUniform>).uFlat!.value, m.transparent]);
      const classic = shape();
      for (const look of SEASONS) {
        rig.setFormLook(look, true);
        expect(shape(), `${s} ${look}`).toEqual(classic);
      }
      rig.dispose();
    }
  });
});

describe('recoloring', () => {
  it('a look recolors every colored part: built-then-switched matches switched-at-once, part for part', () => {
    for (const s of FORMS) {
      for (const look of SEASONS) {
        const a = new PetRig(s);
        a.setFormLook(look);
        run(a, LOOK_FADE + 0.1);
        const b = new PetRig(0);
        b.setFormLook(look, true);
        b.build(s);
        expect(rigColors(a, { opacity: false }), `${s} ${look}`).toEqual(rigColors(b, { opacity: false }));
        // …and a look really reaches the parts (not only the table)
        expect(rigColors(a, { opacity: false }), `${s} ${look}`).not.toEqual(beforeNoOpacity(s));
        a.dispose();
        b.dispose();
      }
    }
  }, 60_000); // 72 rigs built (~2.8 s on a quiet machine, past 20 s in a busy full run): its own limit

  it('the rig’s triangles per form are the same in every look (no new meshes)', () => {
    for (const s of FORMS) {
      const rig = new PetRig(s);
      for (const look of SEASONS) {
        rig.setFormLook(look, true);
        expect(rigTriangles(rig), `${s} ${look}`).toBe(before[s]!.triangles);
      }
      rig.dispose();
    }
  });

  it('a soft 0.4 s cross-fade on the same materials (no new ones), a cut under reduced motion', () => {
    const rig = new PetRig(2);
    const mats = toons(rig);
    const body = mats.find((m) => (m.uniforms as Record<string, THREE.IUniform>).uGloss!.value > 0.5)!;
    const start = body.uniforms.uTop!.value.clone() as THREE.Color;
    const live = body.uniforms.uTop!.value as THREE.Color;
    rig.setFormLook('autumn');
    expect(rig.lookFading).toBe(true);
    run(rig, LOOK_FADE / 2);
    expect(rig.lookFading).toBe(true);
    const mid = live.clone();
    expect(mid.equals(start)).toBe(false);
    run(rig, LOOK_FADE / 2 + 0.01);
    expect(rig.lookFading).toBe(false);
    const end = live.clone();
    expect(end.equals(mid)).toBe(false);
    expect(toons(rig)).toEqual(mats); // the very same materials
    expect(body.uniforms.uTop!.value).toBe(live); // the very same color object
    // reduced motion: the change is a cut
    rig.setReducedMotion(true);
    rig.setFormLook('winter');
    expect(rig.lookFading).toBe(false);
    expect(live.equals(end)).toBe(false);
    rig.dispose();
  });

  it('the cross-fade allocates nothing per frame (no new colors while it runs)', () => {
    const rig = new PetRig(3);
    rig.setFormLook('spring');
    const made: number[] = [];
    const orig = THREE.Color.prototype.clone;
    THREE.Color.prototype.clone = function (this: THREE.Color) {
      made.push(1);
      return orig.call(this);
    };
    try {
      run(rig, LOOK_FADE);
    } finally {
      THREE.Color.prototype.clone = orig;
    }
    expect(made).toHaveLength(0);
    rig.dispose();
  });

  it('the dissolve (a reduced-motion evolution) still reaches every part in a look', () => {
    const rig = new PetRig(4);
    rig.setFormLook('night', true);
    rig.setDissolve(0.5);
    for (const m of toons(rig)) expect(m.uniforms.uDissolve.value.x).toBeCloseTo(0.5);
    rig.dispose();
  });
});

describe('the night look’s glow', () => {
  it('is half under Calm mode’s low stimulation, and still under reduced motion', () => {
    const full = [0, 1, 2, 3, 4].map((t) => lookGlow(t, { lowStim: false, reduced: false }));
    const calm = [0, 1, 2, 3, 4].map((t) => lookGlow(t, { lowStim: true, reduced: false }));
    calm.forEach((c, i) => expect(c).toBeCloseTo(full[i]! / 2));
    // a slow, small breath, never a flash
    expect(Math.max(...full) - Math.min(...full)).toBeLessThan(0.3);
    expect(Math.max(...full)).toBeLessThanOrEqual(1);
    const still = [0, 1.3, 2.7, 9].map((t) => lookGlow(t, { lowStim: false, reduced: true }));
    expect(new Set(still).size).toBe(1);
  });

  it('reaches every part through one shared uniform the rig sets each frame', () => {
    const rig = new PetRig(1);
    rig.setFormLook('night', true);
    const mats = toons(rig);
    const u = mats[0]!.uniforms.uLookGlow;
    for (const m of mats) expect(m.uniforms.uLookGlow).toBe(u);
    rig.setReducedMotion(true);
    rig.update(0.05);
    const strong = u.value;
    rig.setLowStim(true);
    rig.update(0.05);
    expect(u.value).toBeCloseTo(strong / 2);
    // the leaves' glow color is lit (the night look), the body's is not
    const glowing = mats.filter((m) => m.uniforms.uGlowC.value.getHex() !== 0);
    expect(glowing.length).toBeGreaterThan(0);
    expect(glowing.length).toBeLessThan(mats.length);
    rig.dispose();
  });
});
