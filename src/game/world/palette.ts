/**
 * Time-of-day + environment palettes. The world, the companion's toon
 * lighting, fog, sky, and ambient audio all read from one palette so the
 * whole scene shifts together (dawn peach → day blue → golden hour → night).
 *
 * b4 light: the seasonal lighting model. The hour's keys give the plain island, the place leans it, and then the
 * grades (grade.ts): every band (dawn, day, golden, dusk, night) has a base grade for every place (fill, rim, fog
 * distance, post, Mallow's hero light, lamps) and every season a designed grade per band (`SEASON_GRADES`), so winter
 * keeps its colour at every hour instead of washing toward pale blue-white.
 */
import * as THREE from 'three';
import { BAND_BASE, BANDS, bandWeights, createBandWeights, type Band, type BandWeights } from './grade';
// (b4 r3, light) the realms' own grades: Honey bloom's seasons, the Starlight grove's hours and seasons
import { GROVE_FROST_K, GROVE_SEASON_K, GROVE_SKY, groveHours, honeySeasons, realmSeasons, resetRealmFx } from './realmGrades';

export { groveHourWeights, REALM_FX } from './realmGrades';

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
  // ---- b4 light: the grade (grade.ts)
  /** The directional fill from the camera's side, opposite the key (cool against a warm key). */
  fill: THREE.Color;
  fillIntensity: number;
  /** The rim light behind the island. */
  rim: THREE.Color;
  rimIntensity: number;
  /** Fog distance (world units). */
  fogNear: number;
  fogFar: number;
  /** Post grade: HueSaturation saturation and bloom intensity. */
  saturation: number;
  bloom: number;
  /** Mallow's hero light: how much of the hour's tint its key and fill take (the rest stays neutral), and its rim. */
  heroTint: number;
  heroRim: THREE.Color;
  heroRimIntensity: number;
  /** The lantern and the cottage window are at least this lit (0..1). */
  lamps: number;
  /** Winter's frost on the lawn and grass at this hour (0..1, before the season's weight). */
  frost: number;
  /** The hour's bands (grade.ts), for diagnostics. */
  bands: BandWeights;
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
  [8.5, { top: '#55acf0', horizon: '#cfe9fa', below: '#b2d9f1', sun: '#ffeccc', sunI: 1.25, elev: 28, az: 50, hemiSky: '#d7ecff', hemiGround: '#8fb57a', hemiI: 0.85, petAmb: '#d4def0', petLight: '#fff4e2', fog: '#e2f0f6', stars: 0, night: 0, cloud: '#ffffff', cloudShade: '#c8d6ee', grass: '#ffffff' }],
  [12.5, { top: '#3a98ea', horizon: '#acd8fa', below: '#9ccdee', sun: '#fff7e6', sunI: 1.35, elev: 58, az: 30, hemiSky: '#dbeeff', hemiGround: '#94bd7c', hemiI: 0.9, petAmb: '#d2dff0', petLight: '#fffaf0', fog: '#d6ecfa', stars: 0, night: 0, cloud: '#ffffff', cloudShade: '#c4d4ee', grass: '#ffffff' }],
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
    fill: new THREE.Color(),
    fillIntensity: 0.45,
    rim: new THREE.Color(),
    rimIntensity: 0,
    fogNear: 14,
    fogFar: 46,
    saturation: 0.06,
    bloom: 0.55,
    heroTint: 0.15,
    heroRim: new THREE.Color(),
    heroRimIntensity: 0,
    lamps: 0,
    frost: 0,
    bands: createBandWeights(),
  };
}

export type EnvironmentId =
  | 'env-meadow'
  | 'env-moonlight'
  | 'env-greenhouse'
  | 'env-woodland'
  // (b11) the Supporter pack's island themes
  | 'env-cherry'
  | 'env-cove'
  | 'env-windowsill'
  | 'env-blossom'
  | 'env-starbloom'
  | 'env-prism';

/** Realm looks (src/game/world/realms.ts): colours sampled from each form's reference sheet. */
const C = (hex: string) => new THREE.Color(hex);

/** Palette colours a place (or a season's grade) may tint. */
type Tintable = 'skyTop' | 'skyHorizon' | 'skyBelow' | 'fog' | 'sun' | 'hemiSky' | 'hemiGround' | 'cloud' | 'cloudShade' | 'petLight' | 'petAmbient' | 'grassTint' | 'fill' | 'rim' | 'heroRim';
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
    /** (b4 r2) A soft pastel glow: the sky light grows by this much while the sun is low, and `nightGlow` at night. */
    glow?: number;
    nightGlow?: number;
    /** (b4 r2) The sun never sinks below this (degrees) while it's up: a pastel golden hour instead of a deep dusk. */
    minElevation?: number;
    /** (b4 r2) How strongly `lowSun` takes over when the sun is low (default 0.6), and the fill's lift then (× 1 + it). */
    lowK?: number;
    lowFill?: number;
    /** (b4 r2) Golden hour counts as a low sun for this place's extras (lowSun, glow, fill, azimuth). */
    golden?: boolean;
    /** (b4 r2) Where the low sun stands (degrees azimuth): this place's light comes from there at dawn, golden and dusk. */
    lowAzimuth?: number;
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
  // (b4 r2) a place may count golden hour as low sun for its extras
  const lowish = look.golden ? Math.max(low, 0.85 * out.bands.golden) : low;
  if (look.lowSun) tint(out, look.lowSun, (look.lowK ?? 0.6) * lowish * (1 - n));
  if (look.lowFill) out.fillIntensity *= 1 + look.lowFill * lowish * (1 - n);
  if (look.lowAzimuth !== undefined) out.sunAzimuth = THREE.MathUtils.lerp(out.sunAzimuth, look.lowAzimuth, lowish * (1 - n));
  tint(out, look.night, 0.8 * n);
  if (look.glow) out.hemiIntensity *= 1 + Math.max(look.glow * lowish * (1 - n), (look.nightGlow ?? look.glow) * n);
  if (look.minElevation !== undefined && out.sunElevation < look.minElevation) out.sunElevation = THREE.MathUtils.lerp(out.sunElevation, look.minElevation, 1 - n);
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
    skyTop: C('#7cbcf0'), skyHorizon: C('#ffd36e'), skyBelow: C('#d4941e'), fog: C('#f2bc5a'), sun: C('#ffe3a0'),
    // (b4 r3, light: honey-tinted cloud tops — the far banks and billows — never the interface's near-white)
    hemiSky: C('#fff0c4'), hemiGround: C('#6e5070'), grassTint: C('#fff2b0'), cloud: C('#fde6c0'), cloudShade: C('#f4c48a'),
    petLight: C('#fff0d0'),
    // (b4 light) plum shade from the fill, a honey rim behind
    fill: C('#9a78b4'), rim: C('#ffd48a'), heroRim: C('#ffe2a8'),
  } satisfies Tint,
  // (b4 r2: the sky's honey and its clouds reach their full colour at dayK 0.88 — 12% of the plain blue haze left in
  // the amber read as muddy terracotta)
  dayWeight: { skyTop: 0.85, skyHorizon: 1.14, skyBelow: 1.14, fog: 1.14, cloud: 1.14, cloudShade: 1.14, hemiGround: 0.9, grassTint: 0.7, petLight: 0.5, fill: 0.55, rim: 0.6, heroRim: 0.5 },
  /** Dawn and dusk: a warm apricot haze (amber over the dawn's lavender would mix to grey). */
  lowSun: { skyBelow: C('#df9468'), fog: C('#eca47e') } satisfies Tint,
  night: {
    skyTop: C('#1f1b4d'), skyHorizon: C('#6a4a72'), skyBelow: C('#4a3866'), fog: C('#3a2d5a'),
    cloud: C('#7d6c9c'), cloudShade: C('#3e3263'), hemiGround: C('#2c2440'), fill: C('#6e5aa8'),
  } satisfies Tint,
};

/** Prism isle: pastel periwinkle → blush by day; a periwinkle night with a lilac glow on the horizon. */
const PRISM = {
  dayK: 0.65,
  day: {
    skyTop: C('#a9b9ff'), skyHorizon: C('#ffdcea'), skyBelow: C('#f4d6ec'), fog: C('#f6e2f0'), sun: C('#fff4dc'),
    hemiSky: C('#fff0fa'), hemiGround: C('#b4acdc'), grassTint: C('#e6fff0'), cloud: C('#ffffff'), cloudShade: C('#e0d0f4'),
    petLight: C('#fff6fa'),
    // (b4 light) a lilac fill and a blush rim
    fill: C('#b8acf2'), rim: C('#ffd2ea'),
  } satisfies Tint,
  // (b4 r2) its own periwinkle bounce and fill win at every daytime hour (the hour's golden-brown bounce turned the
  // teal canopies dark at golden hour), and its sky light is a touch brighter by day
  dayWeight: { skyBelow: 1.4, fog: 1.3, hemiGround: 1.4, grassTint: 0.6, petLight: 0.4, fill: 1.2, rim: 0.5 },
  dayFill: 1.25,
  /**
   * (b4 r2) Dawn and dusk: a periwinkle sky light and bounce. The hour's ember dusk (peach sky light over a plum
   * bounce) turned the isle's teal canopies slate — they read as storm clouds at winter dusk.
   */
  lowSun: {
    hemiSky: C('#ece4ff'), hemiGround: C('#bab2f2'), fill: C('#c6bef8'), skyBelow: C('#ecbcdc'), fog: C('#e0c4e8'),
    cloud: C('#fff0f8'), cloudShade: C('#d8c2ee'), sun: C('#ffd8ea'),
  } satisfies Tint,
  /** (b4 r2) …at full strength (other places take 0.6 of their low-sun look), with the camera-side fill ×1.9. */
  lowK: 1,
  lowFill: 0.9,
  /**
   * (b4 r2) Golden hour counts as low sun here too, and the low sun swings round to the front (azimuth 150°), so the
   * crowns' fronts catch it instead of falling into their own shade (side-lit, they read dark against the sky).
   */
  golden: true,
  lowAzimuth: 150,
  /** (b4 r2) …and a soft pastel golden hour: its low sun stays above 24°, so the canopies' tops still catch it. */
  minElevation: 24,
  night: {
    skyTop: C('#232c6c'), skyHorizon: C('#7363a6'), skyBelow: C('#474384'), fog: C('#433f7e'),
    cloud: C('#9693cc'), cloudShade: C('#4e4b8c'),
    // (b4 r2) a lighter periwinkle night light, so the canopies keep their teal under it
    hemiSky: C('#9a96e6'), hemiGround: C('#625eb0'), fill: C('#8e8ae6'),
  } satisfies Tint,
  /** (b4 r2) The isle glows softly when the sun is low and at night (its sky light ×1.55 at dusk, ×1.25 at night). */
  glow: 0.55,
  nightGlow: 0.25,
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

/**
 * (b11) Cherry hillside: a soft spring morning whatever the hour — a lower, warm-white sun with longer shadows, a pale
 * blue sky over a pink haze, a fresh green bounce, a lilac fill and a pink rim — and its own plum-blue night. After the
 * seasons' sky (which leans every garden's day sky blue), the pink haze is laid back on (`CHERRY_HAZE`), so the place
 * keeps its look in every season: pink and blue mix to lavender, never grey.
 */
const CHERRY = {
  dayK: 0.82,
  low: 0.6,
  sunElevation: 30,
  dayFill: 0.92,
  day: {
    skyTop: C('#7fb8f0'), skyHorizon: C('#ffdfe7'), skyBelow: C('#f6c8d8'), fog: C('#f8dbe6'), sun: C('#fff1e0'),
    hemiSky: C('#fff0f4'), hemiGround: C('#a8c88a'), grassTint: C('#fff2f4'), cloud: C('#fff6f9'), cloudShade: C('#efcfe0'),
    petLight: C('#fff4f2'), fill: C('#c8b8f0'), rim: C('#ffd2e0'), heroRim: C('#ffe0ea'),
  } satisfies Tint,
  dayWeight: { skyTop: 0.55, skyHorizon: 0.9, skyBelow: 1.0, fog: 0.9, sun: 0.6, hemiSky: 0.5, hemiGround: 0.5, grassTint: 0.45, cloud: 0.7, cloudShade: 0.8, petLight: 0.4, fill: 0.4, rim: 0.5, heroRim: 0.4 },
  /** Dawn and dusk: a rosier haze (pink over the dawn's lavender stays pink). */
  lowSun: { skyBelow: C('#f2b2c6'), fog: C('#f0bcd0'), cloud: C('#ffe0ea') } satisfies Tint,
  night: {
    skyTop: C('#1c1d4f'), skyHorizon: C('#5a4a86'), skyBelow: C('#3a3468'), fog: C('#3a3466'),
    cloud: C('#7d72a8'), cloudShade: C('#3f3870'), hemiGround: C('#2a2a48'), fill: C('#6e62b0'),
  } satisfies Tint,
  glow: 0.12,
};
/** The pink haze laid back on after the seasons (by day only, × this share of the place's own day look). */
const CHERRY_HAZE: Tint = { skyHorizon: C('#ffdfe7'), skyBelow: C('#f6c8d8'), fog: C('#f8dbe6'), cloudShade: C('#efcfe0') };
const CHERRY_HAZE_K = 0.85;

/**
 * (b11) Lantern cove: always a warm dusk, as the Moonlight garden is always night (`effectiveHour`: COVE_HOUR, between
 * golden hour and dusk, so every season's golden and dusk grades apply there as designed). On top: a coral horizon,
 * a lavender bounce, a warm sand-gold lawn, and the lanterns and the window already lit (`COVE_LAMPS`).
 */
export const COVE_HOUR = 17.75;
const COVE_LAMPS = 0.55;
const COVE: { tint: Tint; weight: Partial<Record<Tintable, number>> } = {
  tint: {
    skyHorizon: C('#ffb48a'), skyBelow: C('#f0a08a'), fog: C('#f2ae94'), hemiGround: C('#7a6a8a'), grassTint: C('#ffe6c4'),
    cloud: C('#ffd2b8'), cloudShade: C('#b88aa8'), fill: C('#8a8ae0'), rim: C('#ffb070'), heroRim: C('#ffc890'),
  },
  weight: { skyHorizon: 0.45, skyBelow: 0.5, fog: 0.45, hemiGround: 0.45, grassTint: 0.35, cloud: 0.4, cloudShade: 0.4, fill: 0.4, rim: 0.45, heroRim: 0.4 },
};

const REALM = {
  starbloom: {
    top: C('#0a1238'), horizon: C('#3b3f9c'), below: C('#1a2058'), fog: C('#262c6e'), sun: C('#b8c8ff'),
    hemiSky: C('#6f7ae0'), hemiGround: C('#1a2a5a'), grass: C('#9fb8ff'), cloud: C('#3a4092'), cloudShade: C('#1a1f58'),
    petLight: C('#dfe4ff'), petAmb: C('#a8b0ff'),
    // (b4 light) a violet fill and a cool starlight rim
    fill: C('#6c6ee2'), rim: C('#a6c8ff'), heroRim: C('#b4c8ff'),
  },
};

/** A moonlit snowy night: a little lighter and bluer than a summer night, never grey. */
const WINTER_NIGHT: Tint = {
  skyTop: C('#18275a'), skyHorizon: C('#5d6aa6'), skyBelow: C('#36427a'), fog: C('#3f4c86'),
  cloud: C('#8d96cc'), cloudShade: C('#4b5590'),
};

const isRealm = (env: string) => env === 'env-blossom' || env === 'env-starbloom' || env === 'env-prism';

/**
 * Season uniforms read by the world's shaders. `paletteAt` writes them, so they follow the same fade as the
 * sky and the light (the director resolves the palette once a frame):
 *  - `uWinter` 0..1 — the season itself: the pond freezes over, most meadow flowers rest (foliage.ts, props.ts).
 *  - `uFrost`  0..1 — frost on the lawn and the grass tips: winter's weight × the hour's frost (b4 light: about half
 *    by day, so the lawn stays green under frosted tips); realms keep most of their own colours (lighter touch).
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
 * One season's grade in one band (b4 light). `tint` leans the palette's colours (each by its `weight`, × `k`, × the
 * band's and the season's weights); `sun`/`hemi` scale the key and the sky light, `elevation` holds the sun lower
 * (longer shadows; never higher than the hour's own sun); `fillI`/`rimI` scale the fill and the rim; `sat` and
 * `bloom` add to the post grade; `frost` is winter's frost on the lawn at this hour; `lamps` lights the lantern and
 * the window at least this much.
 */
interface SeasonBand {
  tint?: Tint;
  weight?: Partial<Record<Tintable, number>>;
  k?: number;
  sun?: number;
  hemi?: number;
  elevation?: number;
  fillI?: number;
  rimI?: number;
  sat?: number;
  bloom?: number;
  frost?: number;
  lamps?: number;
}
type SeasonGrade = Record<Band, SeasonBand>;

/**
 * Spring, summer and autumn: each leans the hour's palette toward its own light — spring fresh and soft (a fresh green
 * bounce), summer warm and saturated (golden sun, a deep green bounce), autumn amber (a lower honey sun and a
 * golden-brown bounce). Dawn takes 0.85 of that light, golden hour all of it, dusk 0.8 (as the old night fade did), and
 * night keeps the place's own night (day colours never mix into navy): only a light touch of the season's own.
 *
 * (b4 r2) The sky is its own tint, by day only: each season's day sky stays in the zenith's blue family — fresh in
 * spring, deep in summer, crisp in autumn — with lighter horizons and haze. The old seasons leaned the blue horizon
 * toward their warm haze (a butter-mint, a cream, an amber), and blue mixed with warm reads grey: summer's noon haze
 * was #e0e5df. Warmth lives in the light, the sun's halo and the clouds; autumn's amber horizon comes at golden hour
 * and dusk (`skyBands`).
 */
function gardenSeason(
  light: { tint: Tint; weight: Partial<Record<Tintable, number>>; sun: number; elevation?: number },
  sky: { tint: Tint; weight: Partial<Record<Tintable, number>> },
  night: Tint,
  accents: Partial<Record<Band, SeasonBand>> = {},
  skyBands: Partial<Record<'dawn' | 'golden' | 'dusk', { tint: Tint; weight: Partial<Record<Tintable, number>> }>> = {},
): SeasonGrade {
  const band = (k: number, withSky: { tint: Tint; weight: Partial<Record<Tintable, number>> } | null, extra?: SeasonBand): SeasonBand => ({
    tint: withSky ? { ...light.tint, ...withSky.tint } : light.tint,
    // (the sky keys' weights are already scaled for this band's k: they are divided back out below)
    weight: withSky ? { ...light.weight, ...Object.fromEntries(Object.entries(withSky.weight).map(([key, v]) => [key, (v ?? 1) / k])) } : light.weight,
    k,
    sun: light.sun,
    elevation: light.elevation,
    ...extra,
  });
  return {
    dawn: band(0.85, skyBands.dawn ?? null, accents.dawn),
    day: band(1, sky, accents.day),
    golden: band(1, skyBands.golden ?? null, accents.golden),
    dusk: band(0.8, skyBands.dusk ?? null, accents.dusk),
    night: { tint: night, k: 0.35, ...accents.night },
  };
}

const SPRING = gardenSeason(
  {
    tint: {
      sun: C('#fff6e2'), hemiSky: C('#e6f6ff'), hemiGround: C('#9fd27a'), cloud: C('#ffffff'), cloudShade: C('#d6d6f0'), petLight: C('#fffaf0'),
      fill: C('#c4b8f4'), rim: C('#fff0e6'),
    },
    weight: { sun: 0.4, hemiSky: 0.4, hemiGround: 0.5, cloud: 0.4, cloudShade: 0.45, petLight: 0.3, fill: 0.3, rim: 0.3 },
    sun: 1.02,
  },
  {
    tint: { skyTop: C('#4ea8f2'), skyHorizon: C('#b2e2f6'), skyBelow: C('#9cd3ee'), fog: C('#c2e3ee') },
    weight: { skyTop: 0.4, skyHorizon: 0.55, skyBelow: 0.5, fog: 0.45 },
  },
  { hemiGround: C('#2a3a48') },
  { day: { sat: 0.03 } },
);

const SUMMER = gardenSeason(
  {
    tint: {
      sun: C('#ffe2a2'), hemiSky: C('#fff0cf'), hemiGround: C('#76b452'), cloud: C('#fffaf0'), cloudShade: C('#d2d9ec'), petLight: C('#fff2d8'),
      rim: C('#ffd896'),
    },
    weight: { sun: 0.5, hemiSky: 0.45, hemiGround: 0.5, cloud: 0.35, cloudShade: 0.4, petLight: 0.35, rim: 0.4 },
    sun: 1.08,
  },
  {
    tint: { skyTop: C('#2a86e4'), skyHorizon: C('#94ccf6'), skyBelow: C('#84bfec'), fog: C('#b6d9f2') },
    weight: { skyTop: 0.45, skyHorizon: 0.55, skyBelow: 0.5, fog: 0.45 },
  },
  { hemiGround: C('#26384a'), skyHorizon: C('#3d4f8e') },
);

const AUTUMN = gardenSeason(
  {
    tint: {
      sun: C('#ffc97c'), hemiSky: C('#ffe3ba'), hemiGround: C('#b48a52'), cloud: C('#fff2e0'), cloudShade: C('#e6b892'), petLight: C('#ffe8cc'),
      fill: C('#9ea6e8'), rim: C('#ffbe78'),
    },
    weight: { sun: 0.55, hemiSky: 0.45, hemiGround: 0.55, cloud: 0.4, cloudShade: 0.45, petLight: 0.35, fill: 0.35, rim: 0.45 },
    sun: 1.0,
    elevation: 38,
  },
  {
    tint: { skyTop: C('#5b97d8'), skyHorizon: C('#acd0ee'), skyBelow: C('#a0c4e4'), fog: C('#c4d4e2') },
    weight: { skyTop: 0.45, skyHorizon: 0.5, skyBelow: 0.45, fog: 0.45 },
  },
  { hemiGround: C('#33293f'), skyHorizon: C('#4a4580') },
  {},
  {
    // the amber haze, at golden hour and dusk (where a warm horizon belongs)
    golden: { tint: { skyHorizon: C('#ffcf94'), skyBelow: C('#f2be8c'), fog: C('#f0c89c') }, weight: { skyHorizon: 0.5, skyBelow: 0.45, fog: 0.45 } },
    dusk: { tint: { skyHorizon: C('#ffb27c'), skyBelow: C('#eea482') }, weight: { skyHorizon: 0.32, skyBelow: 0.3 } },
  },
);

/**
 * Winter, designed per band (b4 light): wintry and calm, but coloured at every hour. The old tint leaned every hour
 * toward pale blue-white (#eaf1fb horizon, #cdd7e5 ground bounce) and frosted the lawn to near white, so winter read
 * grey (median saturation 0.17–0.26 by day and at dusk). Now: a clear cerulean day over an icy horizon with blue
 * shade, a periwinkle-and-peach dawn with lilac shade, a honey golden hour with periwinkle shade, an indigo-and-rose
 * dusk with blue-violet shade and the lantern and window already warm, and the moonlit snowy night as before. Frost
 * lies on the grass tips and lightly on the lawn (about half), so the island stays green under it.
 */
const WINTER_GRADE: SeasonGrade = {
  dawn: {
    tint: {
      skyTop: C('#5a70d6'), skyHorizon: C('#ffbc9c'), skyBelow: C('#eeb2cc'), fog: C('#dcbce6'), sun: C('#ffc68c'),
      hemiSky: C('#ffe4d2'), hemiGround: C('#5a7cc4'), cloud: C('#ffe4dc'), cloudShade: C('#a2a0e0'), petAmbient: C('#e4e6f6'),
      fill: C('#8eaaf0'), rim: C('#ffc6a0'),
    },
    weight: { skyTop: 0.55, skyHorizon: 0.55, skyBelow: 0.6, fog: 0.55, sun: 0.55, hemiSky: 0.5, hemiGround: 0.65, cloud: 0.5, cloudShade: 0.5, petAmbient: 0.2, fill: 0.6, rim: 0.5 },
    sun: 1.04, hemi: 0.94, sat: 0.1, frost: 0.16, lamps: 0.4,
  },
  day: {
    tint: {
      skyTop: C('#347ce2'), skyHorizon: C('#92c6f8'), skyBelow: C('#8abef2'), fog: C('#acd2f4'), sun: C('#ffeed4'),
      hemiSky: C('#fff2e0'), hemiGround: C('#6c96d4'), cloud: C('#ffffff'), cloudShade: C('#aec2ee'), petAmbient: C('#e6eef8'),
      fill: C('#90aef2'),
    },
    weight: { skyTop: 0.6, skyHorizon: 0.6, skyBelow: 0.6, fog: 0.55, sun: 0.55, hemiSky: 0.4, hemiGround: 0.55, cloud: 0.6, cloudShade: 0.5, petAmbient: 0.2, fill: 0.5 },
    sun: 1.04, hemi: 0.9, elevation: 34, sat: 0.1, frost: 0.14, lamps: 0.15,
  },
  golden: {
    tint: {
      skyTop: C('#4676d6'), skyHorizon: C('#ffd09c'), skyBelow: C('#f0c0a8'), fog: C('#ecccbc'), sun: C('#ffc684'),
      hemiSky: C('#f4e4d4'), hemiGround: C('#5270cc'), cloud: C('#ffeedc'), cloudShade: C('#a6a2dc'), petAmbient: C('#ece6f2'),
      fill: C('#86a0ec'), rim: C('#ffbe74'),
    },
    weight: { skyTop: 0.5, skyHorizon: 0.5, skyBelow: 0.5, fog: 0.5, sun: 0.55, hemiSky: 0.5, hemiGround: 0.75, cloud: 0.5, cloudShade: 0.5, petAmbient: 0.2, fill: 0.55, rim: 0.5 },
    sun: 1.0, hemi: 0.95, sat: 0.08, frost: 0.16, lamps: 0.35,
  },
  dusk: {
    tint: {
      skyTop: C('#2a3288'), skyHorizon: C('#ff8a82'), skyBelow: C('#d67ea8'), fog: C('#b57ab6'), sun: C('#ff9a6a'),
      hemiSky: C('#a8b6ee'), hemiGround: C('#3e56a8'), cloud: C('#ffb0a4'), cloudShade: C('#7666ba'), petAmbient: C('#dcdcf2'),
      fill: C('#6a78e0'), rim: C('#ff9c80'),
    },
    weight: { skyTop: 0.6, skyHorizon: 0.55, skyBelow: 0.6, fog: 0.55, sun: 0.55, hemiSky: 0.6, hemiGround: 0.65, cloud: 0.55, cloudShade: 0.55, petAmbient: 0.2, fill: 0.65, rim: 0.6 },
    sun: 1.05, hemi: 1.0, sat: 0.08, frost: 0.2, lamps: 0.9,
  },
  night: {
    tint: { ...WINTER_NIGHT, hemiGround: C('#4d5c84') },
    weight: { skyTop: 0.5, skyHorizon: 0.5, skyBelow: 0.5, fog: 0.5, cloud: 0.5, cloudShade: 0.5, hemiGround: 0.55 },
    sun: 0.92, hemi: 1.06, frost: 0.5, lamps: 1,
  },
};

export const SEASON_GRADES: Readonly<Record<keyof SeasonWeights, SeasonGrade>> = { spring: SPRING, summer: SUMMER, autumn: AUTUMN, winter: WINTER_GRADE };

/**
 * Realms keep their own look: winter reaches them at this share, and their sky and haze at a fifth of that. (b4 r2)
 * The Prism isle's pastel light takes less of it (its winter dusk's blue bounce turned the teal canopies slate).
 */
const REALM_WINTER = 0.45;
const realmWinter = (env: string) => (env === 'env-prism' ? 0.25 : REALM_WINTER);
const REALM_SKY = 0.2;
const SKY_KEYS: ReadonlySet<Tintable> = new Set<Tintable>(['skyTop', 'skyHorizon', 'skyBelow', 'fog']);
const realmWeights: Partial<Record<Tintable, number>> = {};

/** One season's grade, band by band (`s` = the season's weight, already scaled for realms). */
function applySeasonGrade(out: Palette, grade: SeasonGrade, s: number, realm: boolean): number {
  let frost = 0;
  for (const b of BANDS) {
    const w = out.bands[b] * s;
    if (w <= 0) continue;
    const g = grade[b];
    const k = w * (g.k ?? 1);
    if (g.tint) {
      let weight = g.weight;
      if (realm) {
        // (no per-frame allocation: one reused weight table)
        for (const key in g.tint) {
          const t = key as Tintable;
          realmWeights[t] = (g.weight?.[t] ?? 1) * (SKY_KEYS.has(t) ? REALM_SKY : 1);
        }
        weight = realmWeights;
      }
      tint(out, g.tint, k, weight);
    }
    if (g.sun !== undefined) out.sunIntensity *= 1 + (g.sun - 1) * w;
    if (g.hemi !== undefined) out.hemiIntensity *= 1 + (g.hemi - 1) * w;
    if (g.elevation !== undefined && out.sunElevation > g.elevation) out.sunElevation = THREE.MathUtils.lerp(out.sunElevation, g.elevation, k);
    if (g.fillI !== undefined) out.fillIntensity *= 1 + (g.fillI - 1) * w;
    if (g.rimI !== undefined) out.rimIntensity *= 1 + (g.rimI - 1) * w;
    if (g.sat !== undefined) out.saturation += g.sat * w;
    if (g.bloom !== undefined) out.bloom += g.bloom * w;
    if (g.lamps !== undefined) out.lamps = Math.max(out.lamps, g.lamps * w);
    if (g.frost !== undefined) frost += g.frost * out.bands[b];
  }
  return frost;
}

const GARDEN_SEASONS = ['spring', 'summer', 'autumn'] as const;

/**
 * The seasons over any place and hour, each by its weight and the hour's bands (spring, summer and autumn stay out of
 * the realms; winter reaches them lightly). Writes `frost` (the hour's frost while winter shows).
 */
export function applySeasonGrades(out: Palette, w: SeasonWeights, env: string): Palette {
  const realm = isRealm(env);
  if (!realm) {
    for (const key of GARDEN_SEASONS) {
      const k = Math.min(1, w[key]);
      if (k > 0) applySeasonGrade(out, SEASON_GRADES[key], k, false);
    }
  }
  const wk = Math.min(1, w.winter);
  out.frost = wk > 0 ? applySeasonGrade(out, WINTER_GRADE, wk * (realm ? realmWinter(env) : 1), realm) : 0;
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
  out.rim.lerp(MOON_SILVER, 0.4 * m);
  return out;
}

/** 0..1 how deep into night the world is (set by the director each frame through the atmosphere). */
export const NIGHT = { value: 0 };

/**
 * How the sky dome blends from the horizon into its below-horizon haze (sky.ts): `pow(clamp(-y · reach), curve)`.
 * `paletteAt` writes it per place. On Home the camera looks down, so the sky behind the companion is 10–14° below
 * the horizon: a place whose haze must frame the companion (Honey bloom's amber) reaches it sooner.
 */
export const SKY_SHAPE = {
  uBelowReach: { value: 2.2 },
  uBelowCurve: { value: 0.7 },
  uBanks: { value: 1 },
  /** (b4 r3, light) Stars below the horizon (the Starlight grove: the sky all round the floating isle, where a phone looks). */
  uStarsLow: GROVE_SKY.uStarsLow,
  /** (b4 r3, light) The aurora's strength by the hour (the grove: brightest at night). */
  uAuroraK: GROVE_SKY.uAuroraK,
};

/**
 * (b4 r3, light) The dome's colours, shared: the sky (sky.ts) and Honey bloom's far billows (realms.ts), which take on
 * the haze at their own elevation so they sit in the same air. The director writes them every frame (applyPalette).
 */
export const SKY_COLORS = {
  uTop: { value: new THREE.Color() },
  uHorizon: { value: new THREE.Color() },
  uBelow: { value: new THREE.Color() },
  uSunDir: { value: new THREE.Vector3(0.3, 0.5, -0.8).normalize() },
};

/**
 * The clouds' lit and shaded colours (the 3D clouds, the first-run descent, and (b4 r2) the sky's far cloud banks);
 * the director writes them every frame from the palette.
 */
export const CLOUD_UNIFORMS = {
  uCloud: { value: new THREE.Color('#ffffff') },
  uCloudShade: { value: new THREE.Color('#c8d6ee') },
};
const SKY_REACH_DEFAULT = 2.2;
const SKY_CURVE_DEFAULT = 0.7;

/** Environments override the hour (moonlight) or tint the result (rainy, woodland). */
export function effectiveHour(hour: number, env: string): number {
  if (env === 'env-moonlight') return 22.5;
  // (b11) Lantern cove: always a warm dusk
  if (env === 'env-cove') return COVE_HOUR;
  return hour;
}

const tmpBase = new THREE.Color();
const BASE_COLORS = Object.fromEntries(BANDS.map((b) => [b, { fill: C(BAND_BASE[b].fill), rim: C(BAND_BASE[b].rim), heroRim: C(BAND_BASE[b].heroRim) }])) as Record<Band, { fill: THREE.Color; rim: THREE.Color; heroRim: THREE.Color }>;

/**
 * Every place's base grade for the hour's bands (grade.ts BAND_BASE): the fill leans from the hour's sky light toward
 * the band's cool fill, the rim, fog distance, post, Mallow's hero light and the lamps blend band by band.
 */
function applyBandBase(out: Palette): void {
  const w = out.bands;
  out.fill.setRGB(0, 0, 0);
  out.rim.setRGB(0, 0, 0);
  out.heroRim.setRGB(0, 0, 0);
  out.fillIntensity = 0;
  out.rimIntensity = 0;
  out.fogNear = 0;
  out.fogFar = 0;
  out.saturation = 0;
  out.bloom = 0;
  out.heroTint = 0;
  out.heroRimIntensity = 0;
  out.lamps = 0;
  for (const b of BANDS) {
    const k = w[b];
    if (k <= 0) continue;
    const g = BAND_BASE[b];
    const c = BASE_COLORS[b];
    tmpBase.copy(out.hemiSky).lerp(c.fill, g.fillK);
    out.fill.r += tmpBase.r * k;
    out.fill.g += tmpBase.g * k;
    out.fill.b += tmpBase.b * k;
    out.rim.r += c.rim.r * k;
    out.rim.g += c.rim.g * k;
    out.rim.b += c.rim.b * k;
    out.heroRim.r += c.heroRim.r * k;
    out.heroRim.g += c.heroRim.g * k;
    out.heroRim.b += c.heroRim.b * k;
    out.fillIntensity += g.fillI * k;
    out.rimIntensity += g.rimI * k;
    out.fogNear += g.fog[0] * k;
    out.fogFar += g.fog[1] * k;
    out.saturation += g.sat * k;
    out.bloom += g.bloom * k;
    out.heroTint += g.heroTint * k;
    out.heroRimIntensity += g.heroRimI * k;
    out.lamps += g.lamps * k;
    // (b4 r3, light) noon contrast (grade.ts BAND_BASE.day): key, sky light, a lower sun from the side
    if (g.keyK !== undefined) out.sunIntensity *= 1 + (g.keyK - 1) * k;
    if (g.hemiK !== undefined) out.hemiIntensity *= 1 + (g.hemiK - 1) * k;
    if (g.elevMax !== undefined && out.sunElevation > g.elevMax) out.sunElevation = THREE.MathUtils.lerp(out.sunElevation, g.elevMax, k);
    if (g.azAdd !== undefined) out.sunAzimuth += g.azAdd * k;
  }
}

/**
 * The first morning (onboarding and the hatch; grade.ts): the director shows FIRST_MORNING_HOUR whatever the clock
 * says and eases day one's first Home into the real hour; on top, while it's on, a touch more clarity (a brighter key
 * and sky light, a little more saturation) so the first look is the bright one.
 */
function applyFirstMorning(out: Palette, first: number): void {
  const f = THREE.MathUtils.clamp(first, 0, 1);
  if (f <= 0) return;
  out.sunIntensity *= 1 + 0.06 * f;
  out.hemiIntensity *= 1 + 0.04 * f;
  out.saturation += 0.03 * f;
}

/**
 * `winter` (0..1) layers the season's frost and light on top of the place's own look; `seasons` adds spring, summer
 * and autumn; `moon` a full-moon night (applyFullMoon); `first` (0..1) the first morning's clarity. Writes
 * SEASON_UNIFORMS.
 */
export function paletteAt(
  hourIn: number,
  env: string,
  out: Palette = createPalette(),
  winter = 0,
  seasons?: Partial<SeasonWeights>,
  moon = 0,
  first = 0,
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
  // ---- the hour's bands and their base grade (b4 light)
  bandWeights(hour, out.bands);
  applyBandBase(out);

  SKY_SHAPE.uBelowReach.value = env === 'env-blossom' ? BLOSSOM.belowReach : SKY_REACH_DEFAULT;
  SKY_SHAPE.uBelowCurve.value = env === 'env-blossom' ? BLOSSOM.belowCurve : SKY_CURVE_DEFAULT;
  // (b4 r2) the sky's far cloud banks: softer under the Starlight grove's stars and the moonlit place
  // (b4 r3, light: the grove's banks carry its hour now — rose, periwinkle, violet — so they show a little more)
  SKY_SHAPE.uBanks.value = env === 'env-starbloom' ? 0.62 : env === 'env-moonlight' ? 0.6 : 1;
  // (b4 r3, light) the realm effects for this place (realmGrades.ts)
  resetRealmFx(env);
  if (env === 'env-greenhouse') {
    // Soft rainy daylight: desaturated, cooler, gentler sun; a slate rainy night.
    dayNight(out, GREENHOUSE);
    out.sunIntensity *= 0.6;
  } else if (env === 'env-blossom') {
    // Honey bloom garden: golden hour all day, its own plum-and-indigo night.
    dayNight(out, BLOSSOM);
    // (b4 r3, light) a lighter honey horizon and the season's own honey (spring rosier … winter pale cream)
    honeySeasons(out, seasons, winter);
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
    out.fill.lerp(r.fill, k * 0.7);
    out.rim.lerp(r.rim, k * 0.7);
    out.heroRim.lerp(r.heroRim, k * 0.6);
    out.stars = Math.max(out.stars, 0.95);
    out.night = Math.max(out.night, 0.62);
    // (b4 r2) its golden hour and dawn glowed violet (the hour's warm horizon leaking into the indigo read grey-violet)
    // (b4 r3, light) …and now every hour has its own look: morning rose, a periwinkle day, violet dusk, indigo night
    groveHours(out, hour);
  } else if (env === 'env-prism') {
    // Prism isle: pastel periwinkle → blush sky, soft bright light; a periwinkle night.
    dayNight(out, PRISM);
  } else if (env === 'env-woodland') {
    dayNight(out, WOODLAND);
  } else if (env === 'env-cherry') {
    // (b11) Cherry hillside: a soft pink spring morning by day, its own plum-blue night
    dayNight(out, CHERRY);
  } else if (env === 'env-cove') {
    // (b11) Lantern cove: its warm dusk (the hour is held at COVE_HOUR), coral and lavender, the lamps lit
    tint(out, COVE.tint, 1, COVE.weight);
    out.lamps = Math.max(out.lamps, COVE_LAMPS);
  }
  const w = THREE.MathUtils.clamp(winter, 0, 1);
  SEASON_UNIFORMS.uWinter.value = w;
  // spring, summer and autumn stay out of the realms (they keep their own look)
  // (b4 r3, light) …except a share on the Starlight grove's lawn, grass and fireflies (its seasons looked alike)
  const garden = isRealm(env) ? (env === 'env-starbloom' ? GROVE_SEASON_K : 0) : 1;
  const sw = seasonsTmp;
  sw.spring = THREE.MathUtils.clamp(seasons?.spring ?? 0, 0, 1) * garden;
  sw.summer = THREE.MathUtils.clamp(seasons?.summer ?? 0, 0, 1) * garden;
  sw.autumn = THREE.MathUtils.clamp(seasons?.autumn ?? 0, 0, 1) * garden;
  sw.winter = w;
  SEASON_UNIFORMS.uSpring.value = sw.spring;
  SEASON_UNIFORMS.uSummer.value = sw.summer;
  SEASON_UNIFORMS.uAutumn.value = sw.autumn;
  SEASON_UNIFORMS.uMoon.value = THREE.MathUtils.clamp(moon, 0, 1);
  // (b4 r3, light) the season showing now (the grove's dressing, its fireflies and a touch of it in its light)
  realmSeasons(out, env, seasons, w);
  applySeasonGrades(out, sw, env);
  // (b11) Cherry hillside keeps its pink haze through every season's sky (by day; the night keeps its own)
  // (in winter it gives way to the season's clear blue: pink over that much blue went grey-lavender)
  if (env === 'env-cherry') tint(out, CHERRY_HAZE, CHERRY_HAZE_K * CHERRY.dayK * (1 - out.night) * (1 - 0.7 * w));
  // …and Lantern cove its lit lanterns whatever the season's grade did to the lamps
  if (env === 'env-cove') out.lamps = Math.max(out.lamps, COVE_LAMPS);
  // (b4 r3, light: the grove's snowy ground reads at a glance — its frost at GROVE_FROST_K, other realms 0.45)
  SEASON_UNIFORMS.uFrost.value = w * out.frost * (env === 'env-starbloom' ? GROVE_FROST_K : isRealm(env) ? REALM_WINTER : 1);
  applyFullMoon(out, moon);
  applyFirstMorning(out, first);
  return out;
}

const seasonsTmp: SeasonWeights = { spring: 0, summer: 0, autumn: 0, winter: 0 };
