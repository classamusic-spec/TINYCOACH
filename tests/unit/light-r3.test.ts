/**
 * b4 light, round 3: Honey bloom's day sky (a lighter horizon, its season, far billows that fill a phone's view of the
 * flat haze), the Starlight grove across its hours and seasons, and a little noon contrast. Pure: palettes, realm
 * geometry and the season dressing's rules (the reviewer's measured frames are in the round's NOTES).
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GEM_T } from '@/game/world/crystals';
import { BAND_BASE } from '@/game/world/grade';
import { groundHeight } from '@/game/world/island';
import { inPond, ISLAND_R, pathDistance, PET_SPOT } from '@/game/world/layout';
import { createPalette, groveHourWeights, paletteAt, REALM_FX, SKY_SHAPE, type Palette, type SeasonWeights } from '@/game/world/palette';
import { HONEY_BILLOWS } from '@/game/world/realmLooks';
import { buildRealms } from '@/game/world/realms';
import { SeasonalWorld } from '@/game/world/seasonDressing';

const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
type Season = (typeof SEASONS)[number];

function at(hour: number, season: Season | null, env: string): Palette {
  const w: Partial<SeasonWeights> = season && season !== 'winter' ? { [season]: 1 } : {};
  return paletteAt(hour, env, createPalette(), season === 'winter' ? 1 : 0, w);
}
const hsl = (c: THREE.Color) => {
  const o = { h: 0, s: 0, l: 0 };
  c.clone().convertLinearToSRGB().getHSL(o);
  return o;
};
const lum = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const contrast = (a: THREE.Color, b: THREE.Color) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
/** CIE76 ΔE in Lab (sRGB in), enough to tell looks apart. */
function dE(a: THREE.Color, b: THREE.Color): number {
  const lab = (c: THREE.Color) => {
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const x = f((c.r * 0.4124 + c.g * 0.3576 + c.b * 0.1805) / 0.95047);
    const y = f(c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722);
    const z = f((c.r * 0.0193 + c.g * 0.1192 + c.b * 0.9505) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  const [l1, a1, b1] = lab(a);
  const [l2, a2, b2] = lab(b);
  return Math.hypot(l1! - l2!, a1! - a2!, b1! - b2!);
}
const meshNamed = (root: THREE.Object3D, name: string) => {
  let m: THREE.Mesh | null = null;
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.name === name) m = o as THREE.Mesh;
  });
  return m as THREE.Mesh | null;
};
const triangles = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3;

describe('Honey bloom’s day sky (b4 r3)', () => {
  const ear = new THREE.Color('#fbc624');

  it('keeps its honey and the Blossom’s contrast in every season, under a lighter horizon', () => {
    for (const s of SEASONS) {
      for (const h of [8, 12, 15]) {
        const p = at(h, s, 'env-blossom');
        const below = hsl(p.skyBelow);
        // honey: a warm, saturated haze (rosier in spring, amber in autumn, never the plain blue)
        expect(below.h * 360, `${s} ${h}`).toBeGreaterThan(18);
        expect(below.h * 360, `${s} ${h}`).toBeLessThan(46);
        expect(below.s, `${s} ${h}`).toBeGreaterThan(0.4);
        // the haze behind the Blossom stays at least 1.6:1 darker than its ears
        expect(contrast(ear, p.skyBelow), `${s} ${h}`).toBeGreaterThanOrEqual(1.6);
        expect(lum(p.skyBelow), `${s} ${h}`).toBeLessThan(lum(ear));
        // and the horizon is the light end of the gradient (no single flat colour)
        expect(lum(p.skyHorizon), `${s} ${h}`).toBeGreaterThan(lum(p.skyBelow) * 1.6);
      }
    }
  });

  it('shifts by season: rosier in spring, bright gold in summer, amber in autumn, pale honey-cream in winter', () => {
    const p = Object.fromEntries(SEASONS.map((s) => [s, at(12, s, 'env-blossom')])) as Record<Season, Palette>;
    // each season's haze and far cloud banks are their own
    for (const a of SEASONS) {
      for (const b of SEASONS) {
        if (a >= b) continue;
        expect(dE(p[a].skyBelow, p[b].skyBelow) + dE(p[a].cloudShade, p[b].cloudShade), `${a}/${b}`).toBeGreaterThan(12);
      }
    }
    const hue = (c: THREE.Color) => hsl(c).h * 360;
    // spring rosier (its haze and cloud shade lean toward red) than summer's gold
    expect(hue(p.spring.skyBelow)).toBeLessThan(hue(p.summer.skyBelow) - 4);
    expect(hue(p.spring.cloudShade)).toBeLessThan(hue(p.summer.cloudShade) - 8);
    // autumn's amber is the deepest haze
    for (const s of ['spring', 'summer', 'winter'] as const) expect(lum(p.autumn.skyBelow)).toBeLessThan(lum(p[s].skyBelow));
    // winter is the palest: the lightest horizon and the least saturated haze and banks
    for (const s of ['spring', 'summer', 'autumn'] as const) {
      expect(lum(p.winter.skyHorizon)).toBeGreaterThan(lum(p[s].skyHorizon));
      expect(hsl(p.winter.skyBelow).s).toBeLessThan(hsl(p[s].skyBelow).s);
      expect(hsl(p.winter.cloudShade).s).toBeLessThan(hsl(p[s].cloudShade).s);
    }
    // the night keeps its own plum-and-indigo look (no day honey mixed into navy)
    for (const s of SEASONS) expect(lum(at(22.5, s, 'env-blossom').skyHorizon), s).toBeLessThan(0.16);
  });

  it('raises far billows out of the cloud sea behind the island, where a phone looks, in one small mesh', () => {
    const blossom = buildRealms().find((r) => r.id === 'env-blossom')!;
    const m = meshNamed(blossom.group, 'honey-billows')!;
    expect(m).toBeTruthy();
    expect(m.castShadow).toBe(false);
    // one draw: a single mesh, its own material, and a small triangle budget
    expect(triangles(m.geometry)).toBeLessThanOrEqual(1200);
    const pos = m.geometry.getAttribute('position');
    // the Home cameras as measured this round (phone 390×844, desktop 1280×800): the billows' tops fill the phone's
    // view of the haze (between about 17° and 22° below the horizon); from the desktop camera they stay below the
    // dome's painted rows (which end about 11° below the horizon) and at most peek over the island's back rim (14°)
    const PHONE = new THREE.Vector3(-0.18, 9.07, 15.4);
    const DESKTOP = new THREE.Vector3(0.09, 4.0, 10.85);
    const dip = (cam: THREE.Vector3, p: THREE.Vector3) => (Math.atan2(cam.y - p.y, Math.hypot(p.x - cam.x, p.z - cam.z)) * 180) / Math.PI;
    for (const [x, z, top] of HONEY_BILLOWS) {
      expect(z).toBeLessThan(-16);
      const p = new THREE.Vector3(x, top, z);
      expect(dip(PHONE, p)).toBeGreaterThan(16.5);
      expect(dip(PHONE, p)).toBeLessThan(22.5);
      expect(dip(DESKTOP, p)).toBeGreaterThan(11.8);
    }
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += 1) {
      v.fromBufferAttribute(pos, i);
      // far behind the island (its rim is at 3.5), below the island's top: they rise out of the cloud sea
      expect(v.z).toBeLessThan(-15);
      expect(v.y).toBeLessThan(-2.5);
    }
  });
});

describe('the Starlight grove across its hours and seasons (b4 r3)', () => {
  it('shows its hour at a glance: a rose morning, a periwinkle day, a violet dusk, a deep indigo night', () => {
    const m = at(8, null, 'env-starbloom');
    const d = at(12, null, 'env-starbloom');
    const v = at(18, null, 'env-starbloom');
    const n = at(22, null, 'env-starbloom');
    const hue = (c: THREE.Color) => hsl(c).h * 360;
    // the haze a phone sees (below the horizon) carries the hour
    expect(hue(m.skyBelow)).toBeGreaterThan(285);
    expect(hue(m.skyBelow)).toBeLessThan(335);
    expect(hue(m.skyHorizon)).toBeGreaterThan(300);
    expect(hue(d.skyBelow)).toBeGreaterThan(220);
    expect(hue(d.skyBelow)).toBeLessThan(250);
    expect(hue(v.skyBelow)).toBeGreaterThan(255);
    expect(hue(v.skyBelow)).toBeLessThan(285);
    // day is the lightest (a blue hour), night the darkest
    for (const o of [m, v, n]) expect(lum(d.skyBelow)).toBeGreaterThan(lum(o.skyBelow));
    for (const o of [m, d, v]) expect(lum(n.skyBelow)).toBeLessThan(lum(o.skyBelow) * 0.6);
    const looks = [m, d, v, n];
    for (let i = 0; i < 4; i += 1) for (let j = i + 1; j < 4; j += 1) expect(dE(looks[i]!.skyBelow, looks[j]!.skyBelow), `${i}/${j}`).toBeGreaterThan(12);
    // always almost night: starry, and the companion stays awake by day (the nap threshold is 0.7)
    for (const o of [m, d, v]) {
      expect(o.stars).toBeGreaterThan(0.9);
      expect(o.night).toBeLessThan(0.7);
    }
    // the stars below the horizon (where a phone looks) and the aurora are brightest at night
    at(12, null, 'env-starbloom');
    const dayStars = SKY_SHAPE.uStarsLow.value;
    const dayAurora = SKY_SHAPE.uAuroraK.value;
    at(22, null, 'env-starbloom');
    expect(SKY_SHAPE.uStarsLow.value).toBeGreaterThan(dayStars + 0.4);
    expect(SKY_SHAPE.uAuroraK.value).toBeGreaterThan(dayAurora + 0.4);
    // …and nowhere else
    at(22, null, 'env-meadow');
    expect(SKY_SHAPE.uStarsLow.value).toBe(0);
    expect(SKY_SHAPE.uAuroraK.value).toBe(1);
  });

  it('weighs its hours smoothly (one look at the heart of each, a blend between)', () => {
    expect(groveHourWeights(8).rose).toBeCloseTo(1);
    expect(groveHourWeights(12).day).toBeCloseTo(1);
    expect(groveHourWeights(18).violet).toBeCloseTo(1);
    expect(groveHourWeights(22).night).toBeCloseTo(1);
    for (let h = 0; h < 24; h += 0.25) {
      const w = groveHourWeights(h);
      expect(w.rose + w.day + w.violet + w.night, `${h}`).toBeGreaterThanOrEqual(0.999);
      for (const k of ['rose', 'day', 'violet', 'night'] as const) {
        expect(Math.abs(groveHourWeights(h + 0.25)[k] - w[k]), `${h} ${k}`).toBeLessThan(0.4);
      }
    }
  });

  it('dresses the grove for its season in one glowing mesh, within its budget, clear of the path, pond and companion', () => {
    const grove = buildRealms().find((r) => r.id === 'env-starbloom')!;
    const mesh = meshNamed(grove.group, 'grove-season')!;
    expect(mesh).toBeTruthy();
    expect(mesh.castShadow).toBe(false);
    const v = new THREE.Vector3();
    // the crystals' own reach (their lathes, as built): winter's snow sits only on them
    grove.group.updateMatrixWorld(true);
    let crystalR = 0;
    grove.group.traverse((o) => {
      const m = o as THREE.Mesh;
      // (b4 r3, lead: world's `paintGem` returns the lathe as a plain painted geometry, marked by its gem attribute)
      const crystal = m.isMesh && (m.geometry.type === 'LatheGeometry' || !!m.geometry.getAttribute(GEM_T));
      if (!crystal || m.name === 'grove-season') return;
      const p = m.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i += 1) crystalR = Math.max(crystalR, Math.hypot(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).x, v.z));
    });
    expect(crystalR).toBeGreaterThan(2);
    const tris: Record<string, number> = {};
    for (const s of SEASONS) {
      at(22, s, 'env-starbloom');
      expect(REALM_FX.season).toBe(s);
      grove.update(0, 0.9);
      expect(mesh.visible, s).toBe(true);
      const g = mesh.geometry;
      tris[s] = triangles(g);
      expect(tris[s], s).toBeGreaterThan(200);
      expect(tris[s], s).toBeLessThanOrEqual(2500);
      // it glows (luminous blossoms, bells and leaves; snow only a little)
      const glow = g.getAttribute('aGlow');
      let maxGlow = 0;
      for (let i = 0; i < glow.count; i += 1) maxGlow = Math.max(maxGlow, glow.getX(i));
      expect(maxGlow, s).toBeGreaterThan(s === 'winter' ? 0.1 : 0.5);
      const pos = g.getAttribute('position');
      for (let i = 0; i < pos.count; i += 1) {
        v.fromBufferAttribute(pos, i);
        if (s === 'winter') {
          // snow sits on the crystals' tips (a few lean out over the rim), clear above the ground
          expect(Math.hypot(v.x, v.z), s).toBeLessThan(crystalR + 0.06);
          expect(v.y - groundHeight(v.x, v.z), s).toBeGreaterThan(0.05);
        } else {
          // on the lawn, inside the rim; nothing on the companion's spot, the path or in the pond
          expect(Math.hypot(v.x, v.z), s).toBeLessThan(ISLAND_R);
          expect(Math.hypot(v.x - PET_SPOT.x, v.z - PET_SPOT.z), s).toBeGreaterThan(PET_SPOT.r - 0.05);
          expect(pathDistance(v.x, v.z), s).toBeGreaterThan(0.22);
          expect(inPond(v.x, v.z), s).toBe(false);
        }
      }
    }
    // the heaviest season stays well inside the round's allowance (+5k triangles)
    expect(Math.max(...Object.values(tris))).toBeLessThanOrEqual(2500);
    // seasons off: nothing shows
    at(22, null, 'env-starbloom');
    expect(REALM_FX.season).toBe(null);
    grove.update(0, 0.9);
    expect(mesh.visible).toBe(false);
  });

  it('lets spring’s petals and autumn’s leaves fall in the grove (glowing), while other realms keep only snow', () => {
    const sw = new SeasonalWorld({ puffCrown: null, blossomCrown: null });
    sw.setScene({ realm: true });
    const calls: [string, number][] = [];
    const atmosphere = { setFall: (kind: string, k: number) => void calls.push([kind, k]) };
    at(22, 'spring', 'env-starbloom');
    expect(REALM_FX.grove).toBe(true);
    expect(REALM_FX.uFallGlow.value).toBe(1);
    sw.update(0.016, 'spring', { reduced: false, fall: true, atmosphere });
    expect(calls.at(-1)).toEqual(['petal', 1]);
    at(12, 'spring', 'env-prism');
    expect(REALM_FX.grove).toBe(false);
    expect(REALM_FX.uFallGlow.value).toBe(0);
    sw.update(0.016, 'spring', { reduced: false, fall: true, atmosphere });
    expect(calls.at(-1)).toEqual(['petal', 0]);
    sw.dispose();
  });

  it('gives the grove’s summer bigger fireflies, and a touch of each season in its bounce and rim', () => {
    at(22, 'summer', 'env-starbloom');
    expect(REALM_FX.uFlyBoost.value).toBe(1);
    at(22, 'summer', 'env-meadow');
    expect(REALM_FX.uFlyBoost.value).toBe(0);
    const g = Object.fromEntries(SEASONS.map((s) => [s, at(22, s, 'env-starbloom')])) as Record<Season, Palette>;
    for (const a of SEASONS) for (const b of SEASONS) if (a < b) expect(dE(g[a].rim, g[b].rim), `${a}/${b}`).toBeGreaterThan(5);
  });
});

describe('noon contrast (b4 r3)', () => {
  it('gives noon a lower sun from the side, a touch more key and less sky light, and leaves the other bands alone', () => {
    const day = BAND_BASE.day;
    expect(day.keyK).toBeGreaterThan(1);
    expect(day.hemiK).toBeLessThan(1);
    for (const env of ['env-meadow', 'env-woodland', 'env-greenhouse', 'env-prism', 'env-blossom']) {
      const noon = at(12, null, env);
      expect(noon.sunElevation, env).toBeLessThanOrEqual(46.5);
      // the key over the sky light: more than the plain noon key (sun 1.35 over sky 0.9); the rainy greenhouse keeps
      // its soft light (its sun is ×0.6 by design) and the Prism isle its brighter pastel bounce (×1.25 by day)
      const plain = 1.35 / 0.9;
      const k = env === 'env-greenhouse' ? 0.6 : env === 'env-prism' ? 1 / 1.25 : 1;
      expect(noon.sunIntensity / noon.hemiIntensity, env).toBeGreaterThan(plain * k * 1.15);
    }
    // the sun stands to the side at noon (it was nearly behind the camera: every face lit alike)
    expect(at(12, null, 'env-meadow').sunAzimuth).toBeGreaterThan(50);
    // the other bands are unchanged: no day weight at dawn, golden hour, dusk or night
    for (const h of [6.5, 16.5, 18.5, 22.5]) {
      const p = at(h, null, 'env-meadow');
      expect(p.bands.day, `${h}`).toBe(0);
    }
  });
});
