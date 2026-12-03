/**
 * The seasonal lighting model (b4 light, audit 2026-12-02).
 *
 * Every hour falls in one of five bands — dawn, day, golden, dusk, night — with smooth crossfades between them
 * (`bandWeights`), and every season has a designed grade in each band (palette.ts `SEASON_GRADES`). A grade sets the
 * key (the sun or moon), a directional fill from the camera's side opposite the key, a rim light behind the island,
 * the sky, the fog's colour and distance, the post grade (saturation, bloom), Mallow's hero light (how much of the
 * hour's tint it takes, and a rim of the hour's colour) and the lamps (the lantern and the cottage window).
 *
 * palette.ts builds an hour's palette from its keys (the plain island), then the place, then the grades: this
 * module's `BAND_BASE` for every place, the season's band grade on top, so places and realms keep their identity.
 * Winter is why it exists: its old tint washed every hour toward pale blue-white (median saturation 0.17–0.26 by
 * day and at dusk, against 0.70 in summer) and its dusk read pink-grey with an olive Sprout.
 *
 * Also here: the clear first morning onboarding and the hatch use whatever the clock says, and the ease that takes
 * day one's first Home from it into the real hour (`firstLightHour`, `stepFirstLight`). Pure (three.js colours only).
 */
import * as THREE from 'three';

export type Band = 'dawn' | 'day' | 'golden' | 'dusk' | 'night';
export const BANDS: readonly Band[] = ['dawn', 'day', 'golden', 'dusk', 'night'];
export type BandWeights = Record<Band, number>;

export const createBandWeights = (): BandWeights => ({ dawn: 0, day: 0, golden: 0, dusk: 0, night: 0 });

/**
 * Plateaus and crossfades through the day (hours, the user's local clock): night until 4:30, dawn 6:00–7:12, day
 * 8:30–15:12, golden 16:18–17:18, dusk 18:12–19:30, night from 21:00. Each band's heart holds the palette key it
 * belongs to (6.5, 12.5, 16.5, 18.5, midnight), and the crossfades are smoothstepped.
 */
const BAND_STOPS: readonly (readonly [number, Band])[] = [
  [0, 'night'],
  [4.5, 'night'],
  [6, 'dawn'],
  [7.2, 'dawn'],
  [8.5, 'day'],
  [15.2, 'day'],
  [16.3, 'golden'],
  [17.3, 'golden'],
  [18.2, 'dusk'],
  [19.5, 'dusk'],
  [21, 'night'],
  [24, 'night'],
];

/** How much of each band an hour is (they sum to 1; at most two bands at once). */
export function bandWeights(hour: number, out: BandWeights = createBandWeights()): BandWeights {
  const h = ((hour % 24) + 24) % 24;
  for (const b of BANDS) out[b] = 0;
  let i = 0;
  while (i < BAND_STOPS.length - 2 && BAND_STOPS[i + 1]![0] <= h) i += 1;
  const [h0, b0] = BAND_STOPS[i]!;
  const [h1, b1] = BAND_STOPS[i + 1]!;
  if (b0 === b1) {
    out[b0] = 1;
    return out;
  }
  const t = THREE.MathUtils.smoothstep(h, h0, h1);
  out[b0] = 1 - t;
  out[b1] = t;
  return out;
}

/** The band an hour is mostly in (diagnostics, tests). */
export function mainBand(w: BandWeights): Band {
  let best: Band = 'day';
  for (const b of BANDS) if (w[b] > w[best]) best = b;
  return best;
}

/**
 * The plain island's grade per band (every place gets it; seasons and realms lean it):
 * - `fill`/`fillK`: the fill leans from the hour's sky light toward this colour by fillK — cool against a warm key,
 *   so shaded sides fall blue-violet instead of grey; `fillI` its intensity.
 * - `rim`/`rimI`: a light from behind the island (tops of crowns, roofs and props catch it; separation from the sky).
 * - `fog`: near and far distances (world units; the island sits ~6–12 units from the camera, the far islets 20–38).
 *   (b4 r2) Farther than in round one: only the far islets and the island's far rim take fog (the clouds and the sky
 *   have none), and the islets read pale in winter and dusk haze.
 * - `sat`, `bloom`: the post grade (HueSaturation's saturation, the bloom's intensity; threshold 0.9 keeps bloom on
 *   emissive things and sparkles).
 * - `heroTint`: how much of the hour's tint Mallow's own key and fill take (the rest is neutral white: its sticker
 *   colours stay true); `heroRim`/`heroRimI`: a soft rim of the hour's light on Mallow's silhouette.
 * - `lamps`: the lantern and the cottage window are at least this lit (dusk lights them before full night).
 */
export interface BandBase {
  fill: string;
  fillK: number;
  fillI: number;
  rim: string;
  rimI: number;
  fog: readonly [number, number];
  sat: number;
  bloom: number;
  heroTint: number;
  heroRim: string;
  heroRimI: number;
  lamps: number;
  /**
   * (b4 r3, light) Noon contrast: the key and the sky light scale (×, at full weight), and the sun stands no higher
   * than `elevMax` and swings `azAdd` degrees toward the side (a high sun from the camera's side lit every face alike).
   */
  keyK?: number;
  hemiK?: number;
  elevMax?: number;
  azAdd?: number;
}

export const BAND_BASE: Readonly<Record<Band, BandBase>> = {
  dawn: { fill: '#b2a6f0', fillK: 0.45, fillI: 0.5, rim: '#ffd0b4', rimI: 0.32, fog: [18, 64], sat: 0.08, bloom: 0.55, heroTint: 0.18, heroRim: '#ffd8c8', heroRimI: 0.2, lamps: 0.2 },
  // (b4 r3, light) noon read flat in every place: a lower sun from the side (≤ 46°, +28° round), a touch more key, less
  // sky light and a cooler, lighter fill, so props show a lit and a shaded side
  day: { fill: '#c4d8ff', fillK: 0.34, fillI: 0.4, rim: '#fff4e2', rimI: 0.22, fog: [22, 80], sat: 0.06, bloom: 0.52, heroTint: 0.12, heroRim: '#ffffff', heroRimI: 0.1, lamps: 0, keyK: 1.09, hemiK: 0.84, elevMax: 46, azAdd: 28 },
  golden: { fill: '#a6b2f2', fillK: 0.5, fillI: 0.48, rim: '#ffc98a', rimI: 0.45, fog: [20, 72], sat: 0.08, bloom: 0.55, heroTint: 0.18, heroRim: '#ffd8a4', heroRimI: 0.26, lamps: 0.12 },
  dusk: { fill: '#8274e0', fillK: 0.6, fillI: 0.55, rim: '#ff9f7a', rimI: 0.5, fog: [18, 64], sat: 0.1, bloom: 0.58, heroTint: 0.18, heroRim: '#ffb08c', heroRimI: 0.3, lamps: 0.75 },
  night: { fill: '#6474d0', fillK: 0.5, fillI: 0.42, rim: '#9cb4ff', rimI: 0.34, fog: [16, 60], sat: 0.05, bloom: 0.62, heroTint: 0.3, heroRim: '#a2b6ff', heroRimI: 0.24, lamps: 1 },
};

/**
 * The post grade the canvas applies this frame: the director writes it from the palette, WorldCanvas copies it into
 * the post chain (Calm's low stimulation stays softer than any grade: `lowStimSaturation`).
 */
export const GRADE_POST = { saturation: 0.06, bloom: 0.55 };

/** Calm (low stimulation): always this much less saturated than the grade, and a softer glow (D-102's −0.14 / 0.35 at a neutral grade). */
export const LOW_STIM_SATURATION = -0.2;
export const LOW_STIM_BLOOM = 0.62;

// ------------------------------------------------------------------ the first morning

/** The clear, bright morning onboarding and the hatch always use, whatever the clock says (hours). */
export const FIRST_MORNING_HOUR = 9.75;
/**
 * Seconds day one's first Home takes to ease from the first morning into the real hour, once the Home tour is over.
 * (b4 r2: 12 s started under the tour and read as a jump across it; the tour now holds the morning.)
 */
export const FIRST_LIGHT_EASE_S = 16;

/**
 * The hour to show while easing out of the first morning: k = 1 is the first morning, 0 the real hour. In between the
 * day runs from the morning to the real hour — forward, or back when the real hour is up to six hours earlier — so
 * every step on the way is a designed grade (a straight crossfade between a morning and a night palette passes
 * through grey). Eased at both ends.
 */
export function firstLightHour(realHour: number, k: number): number {
  const kk = Math.min(1, Math.max(0, k));
  if (kk <= 0) return realHour;
  let d = (((realHour - FIRST_MORNING_HOUR) % 24) + 24) % 24; // 0..24 forward
  if (d > 18) d -= 24; // up to six hours earlier: go back
  const e = kk * kk * (3 - 2 * kk);
  return (((FIRST_MORNING_HOUR + d * (1 - e)) % 24) + 24) % 24;
}

/**
 * The first morning's weight this frame: 1 while `hold` (see `firstLightHold`); after it, it eases to 0 over
 * FIRST_LIGHT_EASE_S (day one's first Home), and stays 0 for everyone else.
 */
export function stepFirstLight(k: number, dt: number, hold: boolean): number {
  if (hold) return 1;
  return k <= 0 ? 0 : Math.max(0, k - dt / FIRST_LIGHT_EASE_S);
}

/**
 * Whether the first morning holds: on the onboarding view (and the hatch, which plays on it), and (b4 r2) on day
 * one's first Home for as long as the Home tour runs — only when the morning is already showing, so a returning
 * person who left the tour unfinished opens on the real hour.
 */
export function firstLightHold(view: string, k: number, tourDone: boolean): boolean {
  return view === 'onboarding' || (k > 0 && !tourDone);
}
