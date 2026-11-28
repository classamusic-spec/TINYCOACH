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
  [6.5, { top: '#5d78c4', horizon: '#ffc3a4', below: '#f2b4b6', sun: '#ffb38a', sunI: 1.0, elev: 8, az: 70, hemiSky: '#e8c6d6', hemiGround: '#7a6476', hemiI: 0.75, petAmb: '#e3b9c6', petLight: '#ffd6bc', fog: '#f4c4b8', stars: 0.1, night: 0.15, cloud: '#ffd8cc', cloudShade: '#c9a0b8', grass: '#d8d0a8' }],
  [8.5, { top: '#5aaef0', horizon: '#ffeccc', below: '#d6ecf6', sun: '#ffeccc', sunI: 1.25, elev: 28, az: 50, hemiSky: '#d7ecff', hemiGround: '#8fb57a', hemiI: 0.85, petAmb: '#d4def0', petLight: '#fff4e2', fog: '#e2f0f6', stars: 0, night: 0, cloud: '#ffffff', cloudShade: '#c8d6ee', grass: '#ffffff' }],
  [12.5, { top: '#3f9bea', horizon: '#bfe4ff', below: '#cfe8f7', sun: '#fff7e6', sunI: 1.35, elev: 58, az: 30, hemiSky: '#dbeeff', hemiGround: '#94bd7c', hemiI: 0.9, petAmb: '#d2dff0', petLight: '#fffaf0', fog: '#d6ecfa', stars: 0, night: 0, cloud: '#ffffff', cloudShade: '#c4d4ee', grass: '#ffffff' }],
  [16.5, { top: '#4f95dc', horizon: '#ffd9a8', below: '#f5d8c0', sun: '#ffd08a', sunI: 1.25, elev: 24, az: -45, hemiSky: '#ffe6c4', hemiGround: '#a88d60', hemiI: 0.85, petAmb: '#e8d2c0', petLight: '#ffe2b8', fog: '#f7dfc4', stars: 0, night: 0, cloud: '#fff3e2', cloudShade: '#e0bfa8', grass: '#fff0d0' }],
  [18.5, { top: '#3f5aa8', horizon: '#ff9f86', below: '#e89aa8', sun: '#ff9c72', sunI: 1.05, elev: 7, az: -70, hemiSky: '#d6a8c8', hemiGround: '#6d4e66', hemiI: 0.72, petAmb: '#d8a8c0', petLight: '#ffc4a0', fog: '#e8a2a8', stars: 0.15, night: 0.2, cloud: '#ffc4b8', cloudShade: '#b07a9c', grass: '#e8c8b8' }],
  [20, { top: '#1d2a66', horizon: '#6a5c9e', below: '#3d3f78', sun: '#b8a8ff', sunI: 0.6, elev: 25, az: -50, hemiSky: '#6a6cb6', hemiGround: '#262a4a', hemiI: 0.58, petAmb: '#8c88cc', petLight: '#d0c8ff', fog: '#3c4280', stars: 0.75, night: 0.8, cloud: '#8d88c0', cloudShade: '#4a4a86', grass: '#7a86b0' }],
  [24, { top: '#0c1638', horizon: '#2b3d78', below: '#1c2a58', sun: '#a9bcff', sunI: 0.55, elev: 42, az: -40, hemiSky: '#5a6cb8', hemiGround: '#1f2744', hemiI: 0.55, petAmb: '#7f8fd8', petLight: '#c9d4ff', fog: '#26346a', stars: 1, night: 1, cloud: '#6b77b8', cloudShade: '#3a4580', grass: '#5d7fa0' }],
];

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

export type EnvironmentId = 'env-meadow' | 'env-moonlight' | 'env-greenhouse' | 'env-woodland' | 'env-windowsill';

/** Environments override the hour (moonlight) or tint the result (rainy, woodland). */
export function effectiveHour(hour: number, env: string): number {
  if (env === 'env-moonlight') return 22.5;
  return hour;
}

export function paletteAt(hourIn: number, env: string, out: Palette = createPalette()): Palette {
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

  if (env === 'env-greenhouse') {
    // Soft rainy daylight: desaturated, cooler, gentler sun.
    const grey = new THREE.Color('#b9c7cf');
    out.skyTop.lerp(new THREE.Color('#8ea3b4'), 0.6);
    out.skyHorizon.lerp(grey, 0.6);
    out.skyBelow.lerp(grey, 0.5);
    out.fog.lerp(grey, 0.6);
    out.sunIntensity *= 0.6;
    out.cloud.lerp(new THREE.Color('#d9e1e8'), 0.5);
  } else if (env === 'env-woodland') {
    out.skyHorizon.lerp(new THREE.Color('#c8f0d8'), 0.35);
    out.fog.lerp(new THREE.Color('#a8d8c0'), 0.4);
    out.hemiGround.lerp(new THREE.Color('#3f7a5a'), 0.4);
    out.grassTint.lerp(new THREE.Color('#bfe8d0'), 0.3);
  }
  return out;
}
