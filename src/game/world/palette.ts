/**
 * Time-of-day + environment palettes. The world, the companion's toon
 * lighting, fog, sky, and ambient audio all read from one palette so the
 * whole scene shifts together (dawn peach → day blue → golden hour → night).
 */
import * as THREE from 'three';

export interface Palette {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  skyBelow: THREE.Color;
  sun: THREE.Color;
  sunIntensity: number;
  sunElevation: number; // degrees
  sunAzimuth: number; // degrees
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  petAmbient: THREE.Color;
  petLight: THREE.Color;
  fog: THREE.Color;
  stars: number;
  night: number;
  cloud: THREE.Color;
  cloudShade: THREE.Color;
  grassTint: THREE.Color;
}

type Key = [
  number,
  {
    top: string;
    horizon: string;
    below: string;
    sun: string;
    sunI: number;
    elev: number;
    az: number;
    hemiSky: string;
    hemiGround: string;
    hemiI: number;
    petAmb: string;
    petLight: string;
    fog: string;
    stars: number;
    night: number;
    cloud: string;
    cloudShade: string;
    grass: string;
  },
];

const KEYS: Key[] = [
  [0, { top: '#0c1638', horizon: '#2b3d78', below: '#1c2a58', sun: '#a9bcff', sunI: 0.55, elev: 42, az: -40, hemiSky: '#5a6cb8', hemiGround: '#1f2744', hemiI: 0.55, petAmb: '#7f8fd8', petLight: '#c9d4ff', fog: '#26346a', stars: 1, night: 1, cloud: '#6b77b8', cloudShade: '#3a4580', grass: '#5d7fa0' }],
  [5, { top: '#1a2456', horizon: '#5a5f9c', below: '#38406f', sun: '#c9b8ff', sunI: 0.5, elev: 30, az: -60, hemiSky: '#6e70b0', hemiGround: '#2c2c48', hemiI: 0.55, petAmb: '#8a86c8', petLight: '#d8ccff', fog: '#4a4f86', stars: 0.6, night: 0.75, cloud: '#9d92c8', cloudShade: '#5f5890', grass: '#7c8aa6' }],
  // Dawn is cool and misty (pale peach horizon over a lavender haze); dusk is a warm ember glow — they must never read alike.
  [6.5, { top: '#8494d6', horizon: '#ffd6c0', below: '#dccbee', sun: '#ffcca8', sunI: 1.0, elev: 8, az: 70, hemiSky: '#e6d6f0', hemiGround: '#7c7092', hemiI: 0.75, petAmb: '#e2c8de', petLight: '#ffdcc6', fog: '#e2d4f2', stars: 0.1, night: 0.15, cloud: '#fde4dc', cloudShade: '#bcaee0', grass: '#dcdad0' }],
  [8.5, { top: '#5aaef0', horizon: '#ffeccc', below: '#d6ecf6', sun: '#ffeccc', sunI: 1.25, elev: 28, az: 50, hemiSky: '#d7ecff', hemiGround: '#8fb57a', hemiI: 0.85, petAmb: '#d4def0', petLight: '#fff4e2', fog: '#e2f0f6', stars: 0, night: 0, cloud: '#ffffff', cloudShade: '#c8d6ee', grass: '#ffffff' }],
  [12.5, { top: '#3f9bea', horizon: '#bfe4ff', below: '#cfe8f7', sun: '#fff7e6', sunI: 1.35, elev: 58, az: 30, hemiSky: '#dbeeff', hemiGround: '#94bd7c', hemiI: 0.9, petAmb: '#d2dff0', petLight: '#fffaf0', fog: '#d6ecfa', stars: 0, night: 0, cloud: '#ffffff', cloudShade: '#c4d4ee', grass: '#ffffff' }],
  [16.5, { top: '#4f95dc', horizon: '#ffd9a8', below: '#f5d8c0', sun: '#ffd08a', sunI: 1.25, elev: 24, az: -45, hemiSky: '#ffe6c4', hemiGround: '#a88d60', hemiI: 0.85, petAmb: '#e8d2c0', petLight: '#ffe2b8', fog: '#f7dfc4', stars: 0, night: 0, cloud: '#fff3e2', cloudShade: '#e0bfa8', grass: '#fff0d0' }],
  [18.5, { top: '#34488f', horizon: '#ff8a5c', below: '#f0946e', sun: '#ff8a52', sunI: 1.05, elev: 7, az: -70, hemiSky: '#f2b498', hemiGround: '#6e4a58', hemiI: 0.72, petAmb: '#e2aea6', petLight: '#ffbe94', fog: '#f09c7e', stars: 0.15, night: 0.2, cloud: '#ffb48c', cloudShade: '#a26c8c', grass: '#f0caa8' }],
  [20, { top: '#1d2a66', horizon: '#6a5c9e', below: '#3d3f78', sun: '#b8a8ff', sunI: 0.6, elev: 25, az: -50, hemiSky: '#6a6cb6', hemiGround: '#262a4a', hemiI: 0.58, petAmb: '#8c88cc', petLight: '#d0c8ff', fog: '#3c4280', stars: 0.75, night: 0.8, cloud: '#8d88c0', cloudShade: '#4a4a86', grass: '#7a86b0' }],
  [24, { top: '#0c1638', horizon: '#2b3d78', below: '#1c2a58', sun: '#a9bcff', sunI: 0.55, elev: 42, az: -40, hemiSky: '#5a6cb8', hemiGround: '#1f2744', hemiI: 0.55, petAmb: '#7f8fd8', petLight: '#c9d4ff', fog: '#26346a', stars: 1, night: 1, cloud: '#6b77b8', cloudShade: '#3a4580', grass: '#5d7fa0' }],
];

/** A palette hex as a GLSL vec3 literal in the renderer's linear working space (for world shader hooks). */
export function glslColor(hex: string): string {
  const c = new THREE.Color(hex);
  return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
}

const tmpA = new THREE.Color();
const tmpB = new THREE.Color();
const mix = (a: string, b: string, t: number, out: THREE.Color) => out.copy(tmpA.set(a)).lerp(tmpB.set(b), t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function createPalette(): Palette {
  return {
    skyTop: new THREE.Color(),
    skyHorizon: new THREE.Color(),
    skyBelow: new THREE.Color(),
    sun: new THREE.Color(),
    sunIntensity: 1,
    sunElevation: 40,
    sunAzimuth: 30,
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    hemiIntensity: 1,
    petAmbient: new THREE.Color(),
    petLight: new THREE.Color(),
    fog: new THREE.Color(),
    stars: 0,
    night: 0,
    cloud: new THREE.Color(),
    cloudShade: new THREE.Color(),
    grassTint: new THREE.Color(),
  };
}

export type EnvironmentId =
  | 'env-meadow'
  | 'env-moonlight'
  | 'env-greenhouse'
  | 'env-woodland'
  | 'env-windowsill'
  | 'env-blossom'
  | 'env-starbloom'
  | 'env-prism';

/** Realm looks (src/game/world/realms.ts): colours sampled from each form's reference sheet. */
const C = (hex: string) => new THREE.Color(hex);

/** Palette colours a place may tint. */
type Tintable = 'skyTop' | 'skyHorizon' | 'skyBelow' | 'fog' | 'sun' | 'hemiSky' | 'hemiGround' | 'cloud' | 'cloudShade' | 'petLight' | 'petAmbient' | 'grassTint';
type Tint = Partial<Record<Tintable, THREE.Color>>;

/** Lean each colour of `out` toward `to` by k (× that colour's weight, default 1). */
function tint(out: Palette, to: Tint, k: number, weight?: Partial<Record<Tintable, number>>) {
  if (k <= 0) return;
  // (runs every frame: no per-call allocations)
  for (const key in to) out[key as Tintable].lerp(to[key as Tintable]!, Math.min(1, k * (weight?.[key as Tintable] ?? 1)));
}

/**
 * A place's own day and night. By day the hour's palette leans to `day` (strength `dayK`, fading out as night
 * falls); by night it leans to `night` (0.8 × night). Day colours are never mixed into the night sky: a cream or
 * pastel day look blended into navy reads as grey, not night (art audit 2026-11-30).
 */
function dayNight(
  out: Palette,
  look: {
    day: Tint;
    dayWeight?: Partial<Record<Tintable, number>>;
    dayK: number;
    low?: number;
    lowSun?: Tint;
    night: Tint;
    dayFill?: number;
    sunElevation?: number;
  },
) {
  const n = out.night;
  // with the sun low (dawn, dusk) the hour's own colours show through more (`low` = how much of the day look
  // stays), and `lowSun` (if any) takes over where day and dawn colours would mix to grey
  const low = 1 - THREE.MathUtils.smoothstep(out.sunElevation, 8, 26);
  const k = look.dayK * (1 - n) * THREE.MathUtils.lerp(1, look.low ?? 1, low);
  tint(out, look.day, k, look.dayWeight);
  // `dayFill` scales the hemisphere fill by day: below 1, shaded sides fall deeper under the same key light;
  // `sunElevation` holds the sun lower by day (longer shadows) — never higher than the hour's own sun
  if (look.dayFill !== undefined) out.hemiIntensity *= THREE.MathUtils.lerp(1, look.dayFill, k);
  if (look.sunElevation !== undefined && out.sunElevation > look.sunElevation) out.sunElevation = THREE.MathUtils.lerp(out.sunElevation, look.sunElevation, k);
  if (look.lowSun) tint(out, look.lowSun, 0.6 * low * (1 - n));
  tint(out, look.night, 0.8 * n);
}

/**
 * Honey bloom garden: golden hour all day. A blue zenith over a honey horizon, and below it a deeper amber haze
 * (the reference sheet's warm aura) that the yellow Blossom stands out against; warm fog, creamy honey clouds.
 * Night is its own: indigo over a plum horizon (not cream mixed into navy).
 */
const BLOSSOM = {
  belowReach: 6.5,
  belowCurve: 1.4,
  dayK: 0.88,
  low: 0.5,
  // golden-hour light all day: a lower warm sun and less fill, with plum shade under things (the garden's blooms
  // were all lit from every side and read flat)
  dayFill: 0.72,
  sunElevation: 34,
  day: {
    skyTop: C('#7cbcf0'), skyHorizon: C('#fbd06c'), skyBelow: C('#c8782a'), fog: C('#eeb058'), sun: C('#ffe3a0'),
    hemiSky: C('#fff0c4'), hemiGround: C('#6e5070'), grassTint: C('#fff2b0'), cloud: C('#fff8ea'), cloudShade: C('#f4c48a'),
    petLight: C('#fff0d0'),
  } satisfies Tint,
  dayWeight: { skyTop: 0.85, hemiGround: 0.9, grassTint: 0.7, petLight: 0.5 },
  /** Dawn and dusk: a rosy apricot haze (amber over the dawn's lavender would mix to grey). */
  lowSun: { skyBelow: C('#d68a74'), fog: C('#e8a486') } satisfies Tint,
  night: {
    skyTop: C('#1f1b4d'), skyHorizon: C('#6a4a72'), skyBelow: C('#4a3866'), fog: C('#3a2d5a'),
    cloud: C('#7d6c9c'), cloudShade: C('#3e3263'), hemiGround: C('#2c2440'),
  } satisfies Tint,
};

/** Prism isle: pastel periwinkle → blush by day; a periwinkle night with a lilac glow on the horizon. */
const PRISM = {
  dayK: 0.65,
  day: {
    skyTop: C('#a9b9ff'), skyHorizon: C('#ffdcea'), skyBelow: C('#fff0e2'), fog: C('#f6e2f0'), sun: C('#fff4dc'),
    hemiSky: C('#fff0fa'), hemiGround: C('#b8a0c8'), grassTint: C('#e6fff0'), cloud: C('#ffffff'), cloudShade: C('#e0d0f4'),
    petLight: C('#fff6fa'),
  } satisfies Tint,
  dayWeight: { hemiGround: 0.6, grassTint: 0.6, petLight: 0.4 },
  night: {
    skyTop: C('#232c6c'), skyHorizon: C('#7363a6'), skyBelow: C('#474384'), fog: C('#433f7e'),
    cloud: C('#9693cc'), cloudShade: C('#4e4b8c'),
  } satisfies Tint,
};

/** Rainy greenhouse: soft grey rain light by day; a slate-blue rainy night (not daylight grey). */
const GREENHOUSE = {
  dayK: 1,
  day: { skyTop: C('#8ea3b4'), skyHorizon: C('#b9c7cf'), skyBelow: C('#b9c7cf'), fog: C('#b9c7cf'), cloud: C('#d9e1e8') } satisfies Tint,
  dayWeight: { skyTop: 0.6, skyHorizon: 0.6, skyBelow: 0.5, fog: 0.6, cloud: 0.5 },
  night: { skyTop: C('#141c30'), skyHorizon: C('#34405a'), skyBelow: C('#252e44'), fog: C('#2c3650'), cloud: C('#566079'), cloudShade: C('#2c3448') } satisfies Tint,
};

/** Magical woodland: a mint-green haze by day, deep teal at night. */
const WOODLAND = {
  dayK: 1,
  day: { skyHorizon: C('#c8f0d8'), fog: C('#a8d8c0'), hemiGround: C('#3f7a5a'), grassTint: C('#bfe8d0') } satisfies Tint,
  dayWeight: { skyHorizon: 0.35, fog: 0.4, hemiGround: 0.4, grassTint: 0.3 },
  night: { skyHorizon: C('#2a4f66'), fog: C('#21404f'), hemiGround: C('#1f3a3c') } satisfies Tint,
};

const REALM = {
  starbloom: {
    top: C('#0a1238'), horizon: C('#3b3f9c'), below: C('#1a2058'), fog: C('#262c6e'), sun: C('#b8c8ff'),
    hemiSky: C('#6f7ae0'), hemiGround: C('#1a2a5a'), grass: C('#9fb8ff'), cloud: C('#3a4092'), cloudShade: C('#1a1f58'),
    petLight: C('#dfe4ff'), petAmb: C('#a8b0ff'),
  },
};

/** Winter (src/game/world/seasons.ts): crisp pale-blue sky, snowy haze, cool fill and snow bounce-light. */
const WINTER = {
  top: C('#86aee0'),
  horizon: C('#eaf1fb'),
  below: C('#e3ebf6'),
  fog: C('#e5edf7'),
  sun: C('#fff2e6'),
  hemiSky: C('#e6efff'),
  hemiGround: C('#cdd7e5'),
  nightGround: C('#4d5c84'),
  cloud: C('#fbfdff'),
  cloudShade: C('#c8d3e4'),
  petAmb: C('#dfe6f2'),
};
/** A moonlit snowy night: a little lighter and bluer than a summer night, never grey. */
const WINTER_NIGHT: Tint = {
  skyTop: C('#18275a'), skyHorizon: C('#5d6aa6'), skyBelow: C('#36427a'), fog: C('#3f4c86'),
  cloud: C('#8d96cc'), cloudShade: C('#4b5590'),
};
const tmpWinter = new THREE.Color();

const isRealm = (env: string) => env === 'env-blossom' || env === 'env-starbloom' || env === 'env-prism';

/**
 * Season uniforms read by the world's shaders. `paletteAt` writes them, so they follow the same fade as the
 * sky and the light (the director resolves the palette once a frame):
 *  - `uWinter` 0..1 — the season itself: the pond freezes over, most meadow flowers rest (foliage.ts, props.ts).
 *  - `uFrost`  0..1 — frost on the lawn and the grass tips; realms keep most of their own colours (lighter touch).
 *  - `uSpring`, `uSummer`, `uAutumn` 0..1 — the other seasons on the lawn, the grass and the meadow's tree crowns
 *    (island.ts, foliage.ts, seasonDressing.ts). Zero in the realms, which keep their own look.
 *  - `uMoon` 0..1 — a full-moon night (sky.ts draws the big moon, the pond catches its light).
 */
export const SEASON_UNIFORMS = {
  uWinter: { value: 0 },
  uFrost: { value: 0 },
  uSpring: { value: 0 },
  uSummer: { value: 0 },
  uAutumn: { value: 0 },
  uMoon: { value: 0 },
};

/** How far each season has faded in (0..1 each; the director eases them as the season changes). */
export interface SeasonWeights {
  spring: number;
  summer: number;
  autumn: number;
  winter: number;
}

/**
 * Spring, summer and autumn by day (winter is `applyWinter`). Each leans the hour's palette toward its own light:
 * spring fresh and soft (a clear blue, a pale butter-mint horizon, a fresh green bounce), summer warm and saturated
 * (a deep blue over a warm haze, golden sun, a deep green bounce), autumn amber (a muted blue over an amber haze,
 * a lower honey sun and a golden-brown bounce). Night keeps the place's own night (day colours never mix into
 * navy); only the ground bounce follows the season a little.
 */
const SEASON_DAY: Record<'spring' | 'summer' | 'autumn', { tint: Tint; weight: Partial<Record<Tintable, number>>; sun: number; elevation?: number; night: Tint }> = {
  spring: {
    tint: {
      skyTop: C('#64b2f4'), skyHorizon: C('#f4f8d6'), skyBelow: C('#e2f2d6'), fog: C('#e6f3df'), sun: C('#fff6e2'),
      hemiSky: C('#e6f6ff'), hemiGround: C('#9fd27a'), cloud: C('#ffffff'), cloudShade: C('#d6d6f0'), petLight: C('#fffaf0'),
    },
    weight: { skyTop: 0.35, skyHorizon: 0.45, skyBelow: 0.4, fog: 0.4, sun: 0.4, hemiSky: 0.4, hemiGround: 0.5, cloud: 0.4, cloudShade: 0.45, petLight: 0.3 },
    sun: 1.02,
    night: { hemiGround: C('#2a3a48') },
  },
  summer: {
    tint: {
      skyTop: C('#2f8ae6'), skyHorizon: C('#ffe6b2'), skyBelow: C('#fde0bc'), fog: C('#f4e2c6'), sun: C('#ffe2a2'),
      hemiSky: C('#fff0cf'), hemiGround: C('#76b452'), cloud: C('#fffaf0'), cloudShade: C('#e2cdb2'), petLight: C('#fff2d8'),
    },
    weight: { skyTop: 0.4, skyHorizon: 0.45, skyBelow: 0.4, fog: 0.4, sun: 0.5, hemiSky: 0.45, hemiGround: 0.5, cloud: 0.35, cloudShade: 0.4, petLight: 0.35 },
    sun: 1.08,
    night: { hemiGround: C('#26384a'), skyHorizon: C('#3d4f8e') },
  },
  autumn: {
    tint: {
      skyTop: C('#679fd6'), skyHorizon: C('#ffd49c'), skyBelow: C('#f2c08e'), fog: C('#f0cc9e'), sun: C('#ffc97c'),
      hemiSky: C('#ffe3ba'), hemiGround: C('#b48a52'), cloud: C('#fff2e0'), cloudShade: C('#e6b892'), petLight: C('#ffe8cc'),
    },
    weight: { skyTop: 0.4, skyHorizon: 0.5, skyBelow: 0.45, fog: 0.45, sun: 0.55, hemiSky: 0.45, hemiGround: 0.55, cloud: 0.4, cloudShade: 0.45, petLight: 0.35 },
    sun: 1.0,
    elevation: 38,
    night: { hemiGround: C('#33293f'), skyHorizon: C('#4a4580') },
  },
};

const GARDEN_SEASONS = ['spring', 'summer', 'autumn'] as const;

/**
 * Spring, summer and autumn over any garden place and hour (realms keep their own look: they never get here).
 * By day the season's light leans in by its weight; by night only a light touch of its own night (0.35 × night).
 */
export function applySeasons(out: Palette, w: SeasonWeights, env: string): Palette {
  if (isRealm(env)) return out;
  const n = out.night;
  for (const key of GARDEN_SEASONS) {
    const k = Math.min(1, w[key]);
    if (k <= 0) continue;
    const look = SEASON_DAY[key];
    const day = k * (1 - n);
    tint(out, look.tint, day, look.weight);
    out.sunIntensity *= 1 + (look.sun - 1) * day;
    if (look.elevation !== undefined && out.sunElevation > look.elevation) out.sunElevation = THREE.MathUtils.lerp(out.sunElevation, look.elevation, day);
    tint(out, look.night, 0.35 * k * n);
  }
  return out;
}

/** Full-moon nights: silver moonlight, a little brighter (moon key light ×1.3, fill ×1.12), only as night falls. */
const MOON_SILVER = C('#dde6ff');
const MOON_GROUND = C('#3a4874');
export function applyFullMoon(out: Palette, k: number): Palette {
  const m = Math.min(1, k) * THREE.MathUtils.smoothstep(out.night, 0.35, 0.8);
  if (m <= 0) return out;
  out.sun.lerp(MOON_SILVER, 0.55 * m);
  out.sunIntensity *= 1 + 0.3 * m;
  out.hemiIntensity *= 1 + 0.12 * m;
  out.hemiGround.lerp(MOON_GROUND, 0.35 * m);
  out.petLight.lerp(MOON_SILVER, 0.3 * m);
  return out;
}

/** 0..1 how deep into night the world is (set by the director each frame through the atmosphere). */
export const NIGHT = { value: 0 };

/**
 * How the sky dome blends from the horizon into its below-horizon haze (sky.ts): `pow(clamp(-y · reach), curve)`.
 * `paletteAt` writes it per place. On Home the camera looks down, so the sky behind the companion is 10–14° below
 * the horizon: a place whose haze must frame the companion (Honey bloom's amber) reaches it sooner.
 */
export const SKY_SHAPE = { uBelowReach: { value: 2.2 }, uBelowCurve: { value: 0.7 } };
const SKY_REACH_DEFAULT = 2.2;
const SKY_CURVE_DEFAULT = 0.7;

/**
 * Frosty winter tint over any place and hour; `k` (0..1) fades it in. Realms keep most of their own colours
 * (they get a lighter touch, and keep their own sky and haze by day: Honey bloom's amber still frames the
 * Blossom), and night stays night — the daylight tint fades out completely and a moonlit snowy night leans in
 * (the pale winter sky mixed into navy read grey); only the snow's bounce-light lifts the ground a little.
 */
export function applyWinter(out: Palette, k: number, env: string): Palette {
  if (k <= 0) return out;
  const realm = isRealm(env);
  const s = Math.min(1, k) * (realm ? 0.45 : 1);
  const day = s * (1 - out.night);
  const sky = day * (realm ? 0.2 : 1);
  out.skyTop.lerp(WINTER.top, sky * 0.45);
  out.skyHorizon.lerp(WINTER.horizon, sky * 0.6);
  out.skyBelow.lerp(WINTER.below, sky * 0.5);
  out.fog.lerp(WINTER.fog, sky * 0.55);
  tint(out, WINTER_NIGHT, s * out.night * 0.5);
  out.sun.lerp(WINTER.sun, day * 0.5);
  out.hemiSky.lerp(WINTER.hemiSky, day * 0.5);
  out.hemiGround.lerp(tmpWinter.copy(WINTER.hemiGround).lerp(WINTER.nightGround, out.night), s * 0.55);
  out.cloud.lerp(WINTER.cloud, day * 0.6);
  out.cloudShade.lerp(WINTER.cloudShade, day * 0.5);
  out.petAmbient.lerp(WINTER.petAmb, day * 0.25);
  out.sunIntensity *= 1 - 0.08 * s;
  out.hemiIntensity *= 1 + 0.06 * s;
  return out;
}

/** Environments override the hour (moonlight) or tint the result (rainy, woodland). */
export function effectiveHour(hour: number, env: string): number {
  if (env === 'env-moonlight') return 22.5;
  return hour;
}

/**
 * `winter` (0..1) layers the seasonal frost on top of the place's own look (see applyWinter); `seasons` adds spring,
 * summer and autumn (applySeasons) and `moon` a full-moon night (applyFullMoon). Writes SEASON_UNIFORMS.
 */
export function paletteAt(
  hourIn: number,
  env: string,
  out: Palette = createPalette(),
  winter = 0,
  seasons?: Partial<SeasonWeights>,
  moon = 0,
): Palette {
  const hour = ((effectiveHour(hourIn, env) % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 1 && KEYS[i + 1]![0] <= hour) i += 1;
  const [h0, a] = KEYS[i]!;
  const [h1, b] = KEYS[Math.min(i + 1, KEYS.length - 1)]!;
  const t = h1 === h0 ? 0 : (hour - h0) / (h1 - h0);
  const s = t * t * (3 - 2 * t);
  mix(a.top, b.top, s, out.skyTop);
  mix(a.horizon, b.horizon, s, out.skyHorizon);
  mix(a.below, b.below, s, out.skyBelow);
  mix(a.sun, b.sun, s, out.sun);
  out.sunIntensity = lerp(a.sunI, b.sunI, s);
  out.sunElevation = lerp(a.elev, b.elev, s);
  out.sunAzimuth = lerp(a.az, b.az, s);
  mix(a.hemiSky, b.hemiSky, s, out.hemiSky);
  mix(a.hemiGround, b.hemiGround, s, out.hemiGround);
  out.hemiIntensity = lerp(a.hemiI, b.hemiI, s);
  mix(a.petAmb, b.petAmb, s, out.petAmbient);
  mix(a.petLight, b.petLight, s, out.petLight);
  mix(a.fog, b.fog, s, out.fog);
  out.stars = lerp(a.stars, b.stars, s);
  out.night = lerp(a.night, b.night, s);
  mix(a.cloud, b.cloud, s, out.cloud);
  mix(a.cloudShade, b.cloudShade, s, out.cloudShade);
  mix(a.grass, b.grass, s, out.grassTint);

  SKY_SHAPE.uBelowReach.value = env === 'env-blossom' ? BLOSSOM.belowReach : SKY_REACH_DEFAULT;
  SKY_SHAPE.uBelowCurve.value = env === 'env-blossom' ? BLOSSOM.belowCurve : SKY_CURVE_DEFAULT;
  if (env === 'env-greenhouse') {
    // Soft rainy daylight: desaturated, cooler, gentler sun; a slate rainy night.
    dayNight(out, GREENHOUSE);
    out.sunIntensity *= 0.6;
  } else if (env === 'env-blossom') {
    // Honey bloom garden: golden hour all day, its own plum-and-indigo night.
    dayNight(out, BLOSSOM);
  } else if (env === 'env-starbloom') {
    // Starlight grove: a starry dusk that never quite ends (night stays under the nap threshold by day).
    const r = REALM.starbloom;
    const k = 0.88;
    out.skyTop.lerp(r.top, k);
    out.skyHorizon.lerp(r.horizon, k);
    out.skyBelow.lerp(r.below, k);
    out.fog.lerp(r.fog, k);
    out.sun.lerp(r.sun, k);
    out.sunIntensity = lerp(out.sunIntensity, 0.62, k);
    out.sunElevation = lerp(out.sunElevation, 38, k);
    out.hemiSky.lerp(r.hemiSky, k);
    out.hemiGround.lerp(r.hemiGround, k);
    out.hemiIntensity = lerp(out.hemiIntensity, 0.62, k);
    out.grassTint.lerp(r.grass, k * 0.8);
    out.cloud.lerp(r.cloud, k);
    out.cloudShade.lerp(r.cloudShade, k);
    out.petLight.lerp(r.petLight, k * 0.7);
    out.petAmbient.lerp(r.petAmb, k * 0.5);
    out.stars = Math.max(out.stars, 0.95);
    out.night = Math.max(out.night, 0.62);
  } else if (env === 'env-prism') {
    // Prism isle: pastel periwinkle → blush sky, soft bright light; a periwinkle night.
    dayNight(out, PRISM);
  } else if (env === 'env-woodland') {
    dayNight(out, WOODLAND);
  }
  const w = THREE.MathUtils.clamp(winter, 0, 1);
  SEASON_UNIFORMS.uWinter.value = w;
  SEASON_UNIFORMS.uFrost.value = w * (isRealm(env) ? 0.45 : 1);
  // spring, summer and autumn stay out of the realms (they keep their own look)
  const garden = isRealm(env) ? 0 : 1;
  const sw = seasonsTmp;
  sw.spring = THREE.MathUtils.clamp(seasons?.spring ?? 0, 0, 1) * garden;
  sw.summer = THREE.MathUtils.clamp(seasons?.summer ?? 0, 0, 1) * garden;
  sw.autumn = THREE.MathUtils.clamp(seasons?.autumn ?? 0, 0, 1) * garden;
  sw.winter = w;
  SEASON_UNIFORMS.uSpring.value = sw.spring;
  SEASON_UNIFORMS.uSummer.value = sw.summer;
  SEASON_UNIFORMS.uAutumn.value = sw.autumn;
  SEASON_UNIFORMS.uMoon.value = THREE.MathUtils.clamp(moon, 0, 1);
  applySeasons(out, sw, env);
  applyWinter(out, winter, env);
  return applyFullMoon(out, moon);
}

const seasonsTmp: SeasonWeights = { spring: 0, summer: 0, autumn: 0, winter: 0 };
