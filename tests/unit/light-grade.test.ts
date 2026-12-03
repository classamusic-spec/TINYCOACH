/**
 * b4 light — the seasonal lighting model (game/world/grade.ts, palette.ts): five hour bands with smooth crossfades, a
 * designed grade per season and band that keeps colour (winter above all), Mallow's hero light that keeps its sticker
 * colours true in every grade, and the first morning onboarding and the hatch use, with day one's ease into the real
 * hour.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BAND_BASE, BANDS, bandWeights, FIRST_LIGHT_EASE_S, FIRST_MORNING_HOUR, firstLightHold, firstLightHour, mainBand, stepFirstLight, type Band } from '@/game/world/grade';
import { createPalette, paletteAt, SEASON_GRADES, SEASON_UNIFORMS, type Palette, type SeasonWeights } from '@/game/world/palette';

const BAND_HOURS: Record<Band, number> = { dawn: 6.5, day: 12, golden: 16.5, dusk: 18.5, night: 22.5 };
const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;

/** The palette for a season (or none: the plain island) at an hour, on the meadow unless said otherwise. */
function at(hour: number, season: (typeof SEASONS)[number] | null, env = 'env-meadow', first = 0): Palette {
  const w: Partial<SeasonWeights> = season && season !== 'winter' ? { [season]: 1 } : {};
  return paletteAt(hour, env, createPalette(), season === 'winter' ? 1 : 0, w, 0, first);
}

const hsl = (c: THREE.Color) => {
  const o = { h: 0, s: 0, l: 0 };
  // (in sRGB, as the eye and the screenshots see it)
  const s = c.clone().convertLinearToSRGB();
  s.getHSL(o);
  return o;
};

/** sRGB (0..255) → CIELAB, and CIEDE2000 (the same as the capture scripts use). */
function lab(c: THREE.Color): [number, number, number] {
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((c.r * 0.4124 + c.g * 0.3576 + c.b * 0.1805) / 0.95047);
  const y = f(c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722);
  const z = f((c.r * 0.0193 + c.g * 0.1192 + c.b * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
function dE00(a: [number, number, number], b: [number, number, number]): number {
  const [L1, a1, b1] = a;
  const [L2, a2, b2] = b;
  const rad = Math.PI / 180;
  const Cb = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1 = Math.hypot(a1p, b1);
  const C2 = Math.hypot(a2p, b2);
  const hh = (x: number, y: number) => (x === 0 && y === 0 ? 0 : ((Math.atan2(y, x) / rad) + 360) % 360);
  const h1 = hh(a1p, b1);
  const h2 = hh(a2p, b2);
  let dh = h2 - h1;
  if (C1 * C2 === 0) dh = 0;
  else if (dh > 180) dh -= 360;
  else if (dh < -180) dh += 360;
  const dH = 2 * Math.sqrt(C1 * C2) * Math.sin((dh / 2) * rad);
  const Lb = (L1 + L2) / 2;
  const Cbp = (C1 + C2) / 2;
  let hb = h1 + h2;
  if (C1 * C2 !== 0) hb = Math.abs(h1 - h2) > 180 ? (h1 + h2 + (h1 + h2 < 360 ? 360 : -360)) / 2 : (h1 + h2) / 2;
  const T = 1 - 0.17 * Math.cos((hb - 30) * rad) + 0.24 * Math.cos(2 * hb * rad) + 0.32 * Math.cos((3 * hb + 6) * rad) - 0.2 * Math.cos((4 * hb - 63) * rad);
  const Rt = -Math.sin(2 * 30 * Math.exp(-(((hb - 275) / 25) ** 2)) * rad) * 2 * Math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lb - 50) ** 2) / Math.sqrt(20 + (Lb - 50) ** 2);
  const Sc = 1 + 0.045 * Cbp;
  const Sh = 1 + 0.015 * Cbp * T;
  return Math.sqrt(((L2 - L1) / Sl) ** 2 + ((C2 - C1) / Sc) ** 2 + (dH / Sh) ** 2 + Rt * ((C2 - C1) / Sc) * (dH / Sh));
}

/**
 * Mallow's lit forehead as the director lights it (the body's top colour × its key light, in linear light), as an
 * sRGB colour — the ToonGloss lit side, without post.
 */
function heroLit(p: Palette, body: string): THREE.Color {
  const light = new THREE.Color(1, 1, 1).lerp(p.petLight, p.heroTint).multiplyScalar(1 - 0.28 * p.night);
  const c = new THREE.Color(body).multiply(light);
  return c.convertLinearToSRGB();
}

describe('hour bands', () => {
  it('cover every hour once (weights sum to 1, at most two bands at a time) and change smoothly', () => {
    let prev = bandWeights(0);
    for (let h = 0; h <= 24.0001; h += 0.05) {
      const w = bandWeights(h);
      const sum = BANDS.reduce((s, b) => s + w[b], 0);
      expect(sum, `hour ${h.toFixed(2)}`).toBeCloseTo(1, 6);
      expect(BANDS.filter((b) => w[b] > 0).length, `hour ${h.toFixed(2)}`).toBeLessThanOrEqual(2);
      for (const b of BANDS) expect(Math.abs(w[b] - prev[b]), `${b} at ${h.toFixed(2)}`).toBeLessThan(0.12);
      prev = w;
    }
  });

  it('hold each band at the heart of its palette key', () => {
    for (const b of BANDS) {
      const w = bandWeights(BAND_HOURS[b]);
      expect(w[b], b).toBeCloseTo(1, 3);
      expect(mainBand(w)).toBe(b);
    }
    expect(bandWeights(2).night).toBe(1);
    expect(bandWeights(-1).night).toBe(1);
    expect(bandWeights(25).night).toBe(1);
    // crossfades sit between the hearts
    const w = bandWeights(7.85);
    expect(w.dawn).toBeGreaterThan(0.2);
    expect(w.day).toBeGreaterThan(0.2);
  });
});

describe('season grades', () => {
  it('give every season a grade in every band, and every band a base grade', () => {
    for (const s of SEASONS) for (const b of BANDS) expect(SEASON_GRADES[s][b], `${s} ${b}`).toBeDefined();
    for (const b of BANDS) {
      const g = BAND_BASE[b];
      expect(g.fog[0]).toBeLessThan(g.fog[1]);
      expect(g.heroTint).toBeLessThanOrEqual(0.3);
    }
  });

  it('keep winter coloured at every hour: a saturated sky and haze, blue shade, a warm key at dusk, lamps lit from dusk', () => {
    for (const b of ['dawn', 'day', 'golden', 'dusk'] as const) {
      const p = at(BAND_HOURS[b], 'winter');
      // the old winter tint washed these to pale blue-white (horizon ≈ #eaf1fb, haze ≈ #e3ebf6)
      expect(hsl(p.skyHorizon).s, `${b} horizon`).toBeGreaterThan(0.45);
      expect(hsl(p.skyBelow).s, `${b} haze`).toBeGreaterThan(0.4);
      // shade falls blue (the ground bounce and the fill), never grey
      expect(p.hemiGround.b, `${b} bounce`).toBeGreaterThan(p.hemiGround.r * 1.2);
      expect(hsl(p.hemiGround).s, `${b} bounce`).toBeGreaterThan(0.25);
      expect(p.fill.b, `${b} fill`).toBeGreaterThan(p.fill.r);
    }
    const dusk = at(18.5, 'winter');
    expect(dusk.sun.r).toBeGreaterThan(dusk.sun.b + 0.3);
    expect(dusk.lamps).toBeGreaterThanOrEqual(0.8);
    expect(at(12, 'winter').lamps).toBeLessThan(0.3);
  });

  it('frost the lawn lightly by day and fully at night (the island stays green under frosted tips)', () => {
    at(12, 'winter');
    expect(SEASON_UNIFORMS.uFrost.value).toBeLessThan(0.25);
    at(18.5, 'winter');
    expect(SEASON_UNIFORMS.uFrost.value).toBeLessThan(0.3);
    at(23, 'winter');
    expect(SEASON_UNIFORMS.uFrost.value).toBeGreaterThanOrEqual(0.45);
    at(12, null);
    expect(SEASON_UNIFORMS.uFrost.value).toBe(0);
  });

  it('keep a post grade that is gentle in every season and band (and a touch richer in winter than the plain island)', () => {
    for (const s of [...SEASONS, null]) {
      for (const b of BANDS) {
        const p = at(BAND_HOURS[b], s);
        expect(p.saturation, `${s} ${b}`).toBeGreaterThanOrEqual(0);
        expect(p.saturation, `${s} ${b}`).toBeLessThanOrEqual(0.25);
        expect(p.bloom, `${s} ${b}`).toBeGreaterThan(0.4);
        expect(p.bloom, `${s} ${b}`).toBeLessThan(0.75);
        expect(p.fillIntensity, `${s} ${b}`).toBeGreaterThan(0.3);
        expect(p.rimIntensity, `${s} ${b}`).toBeGreaterThan(0.1);
      }
    }
    expect(at(12, 'winter').saturation).toBeGreaterThan(at(12, null).saturation);
  });

  it('let the realms keep their identity: winter reaches them lightly and their sky barely moves', () => {
    for (const env of ['env-blossom', 'env-starbloom', 'env-prism']) {
      const plain = at(12, null, env);
      const snowy = at(12, 'winter', env);
      // (b4 r3: Honey bloom's sky now takes its season on purpose — pale honey-cream in winter, light-r3.test.ts —
      // so only the grove's and the isle's skies are held still here)
      if (env !== 'env-blossom') expect(dE00(lab(plain.skyHorizon.clone().convertLinearToSRGB()), lab(snowy.skyHorizon.clone().convertLinearToSRGB())), env).toBeLessThan(6);
      // and their own fill/rim (Honey bloom's plum shade, Starlight grove's violet, Prism's lilac)
      expect(plain.fill.b, env).toBeGreaterThan(plain.fill.g);
    }
    // the Starlight grove's starry dusk keeps its night under the nap threshold by day
    const grove = at(12, null, 'env-starbloom');
    expect(grove.night).toBeGreaterThan(0.5);
    expect(grove.night).toBeLessThan(0.7);
  });
});

describe("Mallow's hero light", () => {
  // the six forms' body colours at the forehead (ART_BIBLE palettes)
  const BODIES = ['#f3fbdf', '#e8f8b0', '#b6e46c', '#ffd43a', '#26449a', '#ffffff'];

  it('keeps every form within a small colour difference of its plain-day look in every season and daytime band', () => {
    const ref = at(12, null);
    for (const body of BODIES) {
      const day = lab(heroLit(ref, body));
      for (const s of [...SEASONS, null]) {
        for (const b of ['dawn', 'day', 'golden', 'dusk'] as const) {
          const d = dE00(day, lab(heroLit(at(BAND_HOURS[b], s), body)));
          expect(d, `${body} ${s} ${b}`).toBeLessThan(5);
        }
      }
    }
  });

  it('only dims it at night (lightness, not hue): the Sprout stays lime', () => {
    const day = lab(heroLit(at(12, null), '#e8f8b0'));
    for (const s of [...SEASONS, null]) {
      const night = lab(heroLit(at(22.5, s), '#e8f8b0'));
      const hue = (l: [number, number, number]) => (Math.atan2(l[2], l[1]) * 180) / Math.PI;
      expect(Math.abs(hue(night) - hue(day)), `${s}`).toBeLessThan(8);
      expect(night[0]).toBeLessThan(day[0]);
      expect(dE00(day, night), `${s}`).toBeLessThan(12);
    }
  });

  it('takes only a little of the hour’s tint (the old light took 55–80% of the orange dusk and turned the Sprout olive)', () => {
    for (const s of [...SEASONS, null]) {
      for (const b of BANDS) {
        const p = at(BAND_HOURS[b], s);
        const light = new THREE.Color(1, 1, 1).lerp(p.petLight, p.heroTint);
        expect(Math.max(light.r, light.g, light.b) - Math.min(light.r, light.g, light.b), `${s} ${b}`).toBeLessThan(0.16);
      }
    }
  });
});

describe('the first morning', () => {
  it('shows the morning whatever the clock says, then runs the day forward to the real hour', () => {
    expect(firstLightHour(18.5, 1)).toBeCloseTo(FIRST_MORNING_HOUR);
    expect(firstLightHour(18.5, 0)).toBe(18.5);
    let prev = firstLightHour(18.5, 1);
    for (let k = 0.95; k >= -0.001; k -= 0.05) {
      const h = firstLightHour(18.5, k);
      expect(h, `k ${k.toFixed(2)}`).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = h;
    }
    expect(prev).toBeCloseTo(18.5);
    // late at night it runs on through the evening (never a grey crossfade)…
    expect(firstLightHour(3, 0.5)).toBeGreaterThan(FIRST_MORNING_HOUR);
    // …and back to an hour shortly before the morning
    expect(firstLightHour(7, 0.5)).toBeLessThan(FIRST_MORNING_HOUR);
    expect(firstLightHour(7, 0.5)).toBeGreaterThan(7);
  });

  it('is 1 on the onboarding view, then eases to 0 over day one’s first Home (and stays 0)', () => {
    let k = stepFirstLight(0, 0.016, true);
    expect(k).toBe(1);
    let t = 0;
    while (k > 0 && t < 60) {
      k = stepFirstLight(k, 0.1, false);
      t += 0.1;
    }
    expect(t).toBeCloseTo(FIRST_LIGHT_EASE_S, 0);
    expect(stepFirstLight(0, 0.1, false)).toBe(0);
  });

  it('adds a touch of clarity while it shows', () => {
    const plain = at(FIRST_MORNING_HOUR, 'winter');
    const first = at(FIRST_MORNING_HOUR, 'winter', 'env-meadow', 1);
    expect(first.saturation).toBeGreaterThan(plain.saturation);
    expect(first.sunIntensity).toBeGreaterThan(plain.sunIntensity);
    expect(mainBand(first.bands)).toBe('day');
  });
});

// ------------------------------------------------------------------ b4 round 2

describe('day skies with depth (b4 r2)', () => {
  it('keep every garden season’s noon horizon and haze blue and coloured (no warm-into-blue grey)', () => {
    for (const s of [null, 'spring', 'summer', 'autumn', 'winter'] as const) {
      const p = at(12, s);
      for (const [name, c] of [['horizon', p.skyHorizon], ['haze', p.skyBelow]] as const) {
        const h = hsl(c);
        // blue family, and saturated enough to read as sky (summer's haze was #e3e5e2: s ≈ 0.04)
        expect(h.h, `${s} ${name}`).toBeGreaterThan(0.5);
        expect(h.h, `${s} ${name}`).toBeLessThan(0.62);
        expect(h.s, `${s} ${name}`).toBeGreaterThan(0.45);
      }
      // a real gradient: the zenith clearly deeper than the horizon
      expect(hsl(p.skyTop).l, `${s}`).toBeLessThan(hsl(p.skyHorizon).l - 0.12);
    }
  });

  it('keeps autumn’s amber where it belongs: a warm horizon at golden hour, a crisp blue sky by day', () => {
    const warmth = (c: THREE.Color) => c.r - c.b;
    expect(warmth(at(16.5, 'autumn').skyHorizon)).toBeGreaterThan(warmth(at(16.5, null).skyHorizon) - 0.02);
    expect(warmth(at(16.5, 'autumn').skyHorizon)).toBeGreaterThan(0.3);
    expect(warmth(at(12, 'autumn').skyHorizon)).toBeLessThan(0);
  });

  it('paints Honey bloom’s day haze honey-gold (not terracotta), and the Blossom still stands out against it', () => {
    const p = at(12, null, 'env-blossom');
    const h = hsl(p.skyBelow);
    // golden (hue 33–45°), saturated, the full colour (it stopped at 88% and the blue left in it read as #c98c66)
    expect(h.h * 360).toBeGreaterThan(33);
    expect(h.h * 360).toBeLessThan(45);
    expect(h.s).toBeGreaterThan(0.7);
    const lum = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    const ear = new THREE.Color('#fbc624');
    expect((lum(ear) + 0.05) / (lum(p.skyBelow) + 0.05)).toBeGreaterThanOrEqual(1.6);
  });

  it('keeps the Prism isle pastel and light from dawn to dusk in every season (no slate storm crowns)', () => {
    for (const s of [null, 'summer', 'winter'] as const) {
      for (const h of [6.5, 16.5, 18.5]) {
        const p = at(h, s, 'env-prism');
        // the bounce that lights the crowns' lower halves stays a light periwinkle, never the hour's plum or brown
        const g = hsl(p.hemiGround);
        expect(g.l, `${s} ${h}`).toBeGreaterThan(0.55);
        expect(g.h * 360, `${s} ${h}`).toBeGreaterThan(220);
        expect(g.h * 360, `${s} ${h}`).toBeLessThan(270);
        // and the low sun stays up and in front (its crowns' fronts catch it)
        expect(p.sunElevation, `${s} ${h}`).toBeGreaterThan(20);
      }
    }
    // its day haze is blush-lavender, not grey
    expect(hsl(at(12, null, 'env-prism').skyBelow).s).toBeGreaterThan(0.3);
  });

  it('gives the Starlight grove a violet glow at golden hour and dawn (the hour’s warm horizon greyed its indigo)', () => {
    for (const s of [null, 'winter'] as const) {
      for (const h of [6.5, 16.5]) {
        const p = at(h, s, 'env-starbloom');
        const x = hsl(p.skyHorizon);
        expect(x.s, `${s} ${h}`).toBeGreaterThan(0.4);
        // violet (250–290°) at golden hour, not the grey-violet mix; (b4 r3) dawn's glow is violet-rose now (the
        // brief's "a violet-rose glow at the horizon"; every hour of the grove its own look, light-r3.test.ts)
        const [lo, hi] = h === 6.5 ? [285, 340] : [245, 295];
        expect(x.h * 360, `${s} ${h}`).toBeGreaterThan(lo);
        expect(x.h * 360, `${s} ${h}`).toBeLessThan(hi);
      }
      // and it stays a starry dusk all day
      expect(at(12, s, 'env-starbloom').stars).toBeGreaterThan(0.9);
    }
  });

  it('lets the far islets out of the haze: fog starts beyond 16 units at every hour and reaches past 60', () => {
    for (const h of [3, 6.5, 12, 16.5, 18.5, 22]) {
      const p = at(h, 'winter');
      expect(p.fogNear, `${h}`).toBeGreaterThanOrEqual(16);
      expect(p.fogFar, `${h}`).toBeGreaterThanOrEqual(60);
    }
  });
});

describe('day one’s first light (b4 r2)', () => {
  it('holds the first morning on onboarding and through the Home tour, then eases (≥ 12 s)', () => {
    // onboarding
    expect(firstLightHold('onboarding', 0, false)).toBe(true);
    expect(firstLightHold('onboarding', 0, true)).toBe(true);
    // day one's Home while the tour runs, the morning already showing
    expect(firstLightHold('home', 1, false)).toBe(true);
    expect(firstLightHold('home', 0.4, false)).toBe(true);
    // the tour done: it eases; someone who never saw the morning opens on the real hour
    expect(firstLightHold('home', 1, true)).toBe(false);
    expect(firstLightHold('home', 0, false)).toBe(false);
    expect(FIRST_LIGHT_EASE_S).toBeGreaterThanOrEqual(12);
    let k = 1;
    let t = 0;
    while (k > 0) {
      k = stepFirstLight(k, 0.1, firstLightHold('home', k, true));
      t += 0.1;
    }
    expect(t).toBeGreaterThanOrEqual(12);
  });
});
