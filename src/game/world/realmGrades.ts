/**
 * (b4 r3, light) The realms' own grades, which palette.ts applies through small hooks:
 * - Honey bloom: a lighter honey horizon and its season by day (rosier in spring, bright gold in summer, amber in
 *   autumn, pale honey-cream in winter), the haze behind the Blossom always at least 1.6:1 darker than its ears;
 * - the Starlight grove: every hour its own look (a violet-rose morning, a periwinkle blue hour by day, a violet dusk,
 *   deep indigo at night with the stars brightest) and a share of each season (its lawn, its fall, its fireflies, a
 *   touch in its light; the dressing itself is realmLooks.ts);
 * - the flags the place sets for the fall, the fireflies and the grove's dressing (REALM_FX), and the sky's extras
 *   for the grove (GROVE_SKY: stars below the horizon, the aurora by the hour).
 * Pure (three.js colours only); type-only imports from palette.ts, so there is no import cycle.
 */
import * as THREE from 'three';
import type { Palette, SeasonWeights } from './palette';

type Leanable = 'skyTop' | 'skyHorizon' | 'skyBelow' | 'fog' | 'sun' | 'hemiSky' | 'hemiGround' | 'cloud' | 'cloudShade' | 'rim';
type Lean = Partial<Record<Leanable, THREE.Color>>;
const C = (hex: string) => new THREE.Color(hex);

/** Lean each colour of `out` toward `to` by k (runs every frame: no per-call allocations). */
function lean(out: Palette, to: Lean, k: number): void {
  if (k <= 0) return;
  for (const key in to) out[key as Leanable].lerp(to[key as Leanable]!, Math.min(1, k));
}

/** (b4 r3, light) The sky's extras for the grove (sky.ts reads them through palette.ts SKY_SHAPE). */
export const GROVE_SKY = { uStarsLow: { value: 0 }, uAuroraK: { value: 1 } };

/**
 * (b4 r3, light) What the place lends the seasons' fall (written by paletteAt every frame): in the Starlight grove,
 * spring's petals and autumn's leaves fall too (other realms keep only winter's snow), glowing (`uFallGlow`: the
 * fall's sprites skip the night dimming and shine a little, luminous against the indigo).
 */
export const REALM_FX: { grove: boolean; uFallGlow: { value: number }; season: 'spring' | 'summer' | 'autumn' | 'winter' | null; uFlyBoost: { value: number } } = {
  grove: false,
  uFallGlow: { value: 0 },
  /** The season showing now (the one with the most weight; null with seasons off): the grove's dressing follows it. */
  season: null,
  /** The grove's summer: its fireflies (the atmosphere's motes) come out bigger and more of them. */
  uFlyBoost: { value: 0 },
};
/**
 * (b4 r3, light) Honey bloom's seasons, by day (the realm skipped spring, summer and autumn, so its sky was one amber
 * in every season). Each keeps the honey identity and the haze behind the Blossom at least 1.6:1 darker than its ears;
 * the season shows in the horizon, the far cloud banks and a little in the light: rosier in spring, bright gold in
 * summer, amber in autumn, pale honey-cream in winter. Summer is the realm's own day look (BLOSSOM.day).
 */
const HONEY_SEASONS: Record<'spring' | 'autumn' | 'winter', Lean> = {
  spring: {
    skyHorizon: C('#ffd8c4'), skyBelow: C('#dc8c4c'), fog: C('#f0b48a'), cloud: C('#ffe6dc'), cloudShade: C('#f0aa9e'),
    sun: C('#ffdcc8'), hemiSky: C('#ffe6dc'),
  },
  autumn: {
    skyHorizon: C('#ffcf8a'), skyBelow: C('#d07e1c'), fog: C('#e8a44c'), cloud: C('#ffe8c4'), cloudShade: C('#e89c5a'),
    sun: C('#ffca86'), hemiSky: C('#ffe0b0'),
  },
  winter: {
    skyHorizon: C('#fff2d6'), skyBelow: C('#c6965a'), fog: C('#ecd4a8'), cloud: C('#fff2dc'), cloudShade: C('#e8d6bc'),
    sun: C('#fff2dc'), hemiSky: C('#fff6ea'),
  },
};
/** (b4 r3, light) …and summer's far banks a touch brighter gold than the realm's base clouds. */
const HONEY_SUMMER: Lean = { skyHorizon: C('#ffe39a'), cloudShade: C('#f6c870'), cloud: C('#ffefc8') };
/** (b4 r3, light) The lighter honey horizon every season leans from (the old #ffd36e read as one amber with the haze). */
const HONEY_HORIZON = C('#ffe4a4');

/** (b4 r3, light) Honey bloom's lighter horizon and its season, by day as the realm's own day look (none at night). */
export function honeySeasons(out: Palette, seasons: Partial<SeasonWeights> | undefined, winter: number): void {
  const low = 1 - THREE.MathUtils.smoothstep(out.sunElevation, 8, 26);
  // (gone by night 0.7: day colours never mix into the night's navy)
  const day = (1 - THREE.MathUtils.smoothstep(out.night, 0.15, 0.7)) * THREE.MathUtils.lerp(1, 0.5, low);
  if (day <= 0) return;
  out.skyHorizon.lerp(HONEY_HORIZON, 0.75 * day);
  const clamp = THREE.MathUtils.clamp;
  const su = clamp(seasons?.summer ?? 0, 0, 1) * day;
  if (su > 0) lean(out, HONEY_SUMMER, 0.8 * su);
  const sp = clamp(seasons?.spring ?? 0, 0, 1) * day;
  if (sp > 0) lean(out, HONEY_SEASONS.spring, 0.85 * sp);
  const au = clamp(seasons?.autumn ?? 0, 0, 1) * day;
  if (au > 0) lean(out, HONEY_SEASONS.autumn, 0.85 * au);
  const wi = clamp(winter, 0, 1) * day;
  if (wi > 0) lean(out, HONEY_SEASONS.winter, 0.85 * wi);
}

/**
 * (b4 r3, light) The Starlight grove across the day. It is always almost night there, but every hour shows: a
 * violet-rose glow in the morning, a lighter periwinkle "blue hour" by day with the moon low, a violet glow at golden
 * hour and dusk, deep indigo at night with the stars at their brightest. A phone's Home camera looks down at the
 * below-horizon haze (it never sees the sky overhead), so the hour lives in the haze, the fog, the far cloud banks and
 * the light as much as in the sky. (Its golden hour and dawn read grey-violet in round one, and every hour alike in
 * round two: one indigo leaned 88% over the hour's own palette.)
 */
interface GroveHour {
  /** The sky's colours (the dome, the fog, the far banks): what a phone sees of the hour. */
  sky: Lean;
  /** The light on the island (sky light, bounce, moon, rim): a lighter touch, so the lawn never goes muddy. */
  light: Lean;
  /** How much of each (× the hour's weight). */
  k: number;
  kLight: number;
  /** Key (the moon) and sky light, × at full weight. */
  sun: number;
  hemi: number;
}
const GROVE_HOURS: Record<'night' | 'rose' | 'day' | 'violet', GroveHour> = {
  night: {
    sky: { skyTop: C('#040824'), skyHorizon: C('#1a2470'), skyBelow: C('#0b1347'), fog: C('#121a58'), cloud: C('#24307c'), cloudShade: C('#0c1240') },
    light: { hemiSky: C('#5864cc'), hemiGround: C('#121c48') },
    k: 0.8, kLight: 0.8, sun: 0.94, hemi: 0.92,
  },
  rose: {
    sky: { skyTop: C('#262a86'), skyHorizon: C('#ff9fca'), skyBelow: C('#a04cb2'), fog: C('#b05cb8'), cloud: C('#ffc4de'), cloudShade: C('#8a4aac') },
    // (a rose sky light at full strength turned the lawn olive: the morning glow lives in the sky)
    light: { hemiSky: C('#e2c4ee'), hemiGround: C('#3e2c66'), sun: C('#ffd2e6'), rim: C('#ffb4d8') },
    k: 0.82, kLight: 0.4, sun: 1.08, hemi: 1.1,
  },
  day: {
    // (periwinkle-lavender clouds, not white: a blue hour in a place that is always almost night)
    sky: { skyTop: C('#22338e'), skyHorizon: C('#a2acff'), skyBelow: C('#5a68d2'), fog: C('#6a76d8'), cloud: C('#b4b6f0'), cloudShade: C('#6264c2') },
    light: { hemiSky: C('#a8b0ff'), hemiGround: C('#34468a'), sun: C('#e2e6ff') },
    k: 0.85, kLight: 0.75, sun: 1.2, hemi: 1.3,
  },
  violet: {
    sky: { skyTop: C('#1a1262'), skyHorizon: C('#c470ff'), skyBelow: C('#5c2aa8'), fog: C('#6c36b4'), cloud: C('#d494ff'), cloudShade: C('#4e2a9c') },
    light: { hemiSky: C('#a07cf2'), hemiGround: C('#2a1a5a'), sun: C('#e6b2ff'), rim: C('#d8a0ff') },
    k: 0.85, kLight: 0.55, sun: 1.0, hemi: 1.04,
  },
};
/**
 * (b4 r3, light) A touch of each season in the grove's bounce and rim (spring rose, summer green-gold, autumn amber,
 * winter ice), under the hour's colours.
 */
const GROVE_SEASON_LIGHT: Record<'spring' | 'summer' | 'autumn' | 'winter', Lean> = {
  spring: { hemiGround: C('#6a3a7c'), rim: C('#ffb0dc') },
  summer: { hemiGround: C('#1f5a52'), rim: C('#d6ff9a') },
  autumn: { hemiGround: C('#6a3a1e'), rim: C('#ffbe6a') },
  winter: { hemiGround: C('#4a5a92'), rim: C('#e4eeff') },
};
/** (b4 r3, light) How strongly the seasons reach the grove's lawn, grass and fireflies (they kept its look before). */
export const GROVE_SEASON_K = 0.4;
/** (b4 r3, light) …and its winter frost (realms take 0.45 of it; the grove's snowy ground should read at a glance). */
export const GROVE_FROST_K = 0.85;

/** (b4 r3, light) The grove's hour weights (morning rose, day, golden-to-dusk violet; night is the rest). */
export interface GroveHourWeights {
  rose: number;
  day: number;
  violet: number;
  night: number;
}
/** (the frame loop passes one reused object: no per-frame allocations) */
const GROVE_W: GroveHourWeights = { rose: 0, day: 0, violet: 0, night: 1 };
export function groveHourWeights(hour: number, out: GroveHourWeights = { rose: 0, day: 0, violet: 0, night: 1 }): GroveHourWeights {
  const sm = THREE.MathUtils.smoothstep;
  const h = ((hour % 24) + 24) % 24;
  out.rose = sm(h, 4.6, 6.2) * (1 - sm(h, 8.8, 10.4));
  out.day = sm(h, 9.0, 10.8) * (1 - sm(h, 14.8, 16.2));
  out.violet = sm(h, 15.0, 16.6) * (1 - sm(h, 19.6, 21.0));
  out.night = Math.max(0, 1 - out.rose - out.day - out.violet);
  return out;
}

export function groveHours(out: Palette, hour: number): void {
  const w = groveHourWeights(hour, GROVE_W);
  for (const key of ['night', 'rose', 'day', 'violet'] as const) {
    const k = w[key];
    if (k <= 0) continue;
    const g = GROVE_HOURS[key];
    lean(out, g.sky, g.k * k);
    lean(out, g.light, g.kLight * k);
    out.sunIntensity *= 1 + (g.sun - 1) * k;
    out.hemiIntensity *= 1 + (g.hemi - 1) * k;
  }
  // the blue hour's moon stands low (the sky's small moon follows the key): long, soft moon shadows
  if (w.day > 0) out.sunElevation = THREE.MathUtils.lerp(out.sunElevation, 22, w.day);
  // the stars below the horizon (sky.ts, the sky all round the floating isle) and the aurora: brightest at night
  GROVE_SKY.uStarsLow.value = 0.35 + 0.65 * w.night;
  GROVE_SKY.uAuroraK.value = 0.4 + 0.6 * w.night + 0.25 * w.violet;
}

/** (b4 r3, light) Every frame, before the place's look: this place's realm effects, reset. */
export function resetRealmFx(env: string): void {
  GROVE_SKY.uStarsLow.value = 0;
  GROVE_SKY.uAuroraK.value = 1;
  REALM_FX.grove = env === 'env-starbloom';
  REALM_FX.uFallGlow.value = REALM_FX.grove ? 1 : 0;
}

/**
 * (b4 r3, light) The season showing now (the one with the most weight; none under 0.5) for the grove's dressing, the
 * grove's summer fireflies, and a touch of each season in the grove's bounce and rim. `winter` is winter's weight.
 */
export function realmSeasons(out: Palette, env: string, seasons: Partial<SeasonWeights> | undefined, winter: number): void {
  const sp = seasons?.spring ?? 0, su = seasons?.summer ?? 0, au = seasons?.autumn ?? 0, w = winter;
  const top = Math.max(sp, su, au, w);
  REALM_FX.season = top < 0.5 ? null : top === w ? 'winter' : top === sp ? 'spring' : top === su ? 'summer' : 'autumn';
  REALM_FX.uFlyBoost.value = env === 'env-starbloom' ? THREE.MathUtils.clamp(su, 0, 1) : 0;
  if (env !== 'env-starbloom') return;
  if (sp > 0) lean(out, GROVE_SEASON_LIGHT.spring, 0.4 * sp);
  if (su > 0) lean(out, GROVE_SEASON_LIGHT.summer, 0.4 * su);
  if (au > 0) lean(out, GROVE_SEASON_LIGHT.autumn, 0.4 * au);
  if (w > 0) lean(out, GROVE_SEASON_LIGHT.winter, 0.4 * w);
}
