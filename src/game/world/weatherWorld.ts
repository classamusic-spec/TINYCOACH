/**
 * The island's weather in the world (b7 morning; the schedule is rules/weather.ts). It changes the sky, the light, the
 * fog and the particles, and costs almost nothing:
 * - **mist** (mornings): the fog closes in and pales (the island's far side goes soft; Mallow's own materials take no
 *   fog, so it stays clear), the haze below the horizon whitens and the far cloud banks fade; a softer sun.
 * - **rain**: an overcast grade (greyer, cooler, a softer key, a closer fog, the cottage window lit by day) and the
 *   atmosphere's soft rain (its LineSegments: 1 draw, no triangles), fewer drops than the greenhouse's, never across
 *   Mallow's face (atmosphere.ts `tcKeep`).
 * - **rainbow** (by day, the day after rain): a pastel bow in the sky dome's shader (no draw, no triangles), placed
 *   once per showing where this screen's framing sees sky: below the horizon over the cloud sea on phones, a full arc
 *   behind the island on wide screens. A fresh, clean grade.
 * - **snow** (winter): the season's own snowfall at full (the atmosphere's one Points draw); a clear winter day keeps
 *   only a quarter of the flakes. A soft white-grey sky.
 * - **shooting stars** and an **aurora** (after dark): in the sky shader too (no draw), low over the cloud sea where a
 *   phone looks as well as higher up; stars below the horizon on those nights; the aurora tints the night a little.
 * Calm's low stimulation keeps a third of the drops and flakes (the atmosphere's density), fewer and dimmer shooting
 * stars and a softer bow and aurora;
 * reduced motion slows the meteors right down and holds the aurora's curtains nearly still. Weights ease in and out
 * (2.5 s; at once on the first frame). Pure three.js maths otherwise: nothing allocated per frame.
 */
import * as THREE from 'three';
import { weatherShowing, type IslandWeather, type WeatherKind } from '@/game/rules/weather';
import { POINT_MAX, POINT_SCALE } from '@/game/pet/sparkles';
import { FACE_CLEAR, FACE_CLEAR_GLSL } from './atmosphere';
import { seededRandom } from './noise';
import { SKY_SHAPE, type Palette } from './palette';
import { WEATHER_SKY } from './weatherSky';

export { WEATHER_SKY } from './weatherSky';

export type WeatherWeights = Record<Exclude<WeatherKind, 'clear'>, number>;

export const createWeatherWeights = (): WeatherWeights => ({ mist: 0, rain: 0, rainbow: 0, snow: 0, 'shooting-stars': 0, aurora: 0 });

const KINDS: readonly (keyof WeatherWeights)[] = ['mist', 'rain', 'rainbow', 'snow', 'shooting-stars', 'aurora'];

/**
 * Where the bow's top sits on the screen (x, y: 0..1 from the top left) and its angular radius and half-width
 * (degrees): a phone's narrow view shows a small bow arching over the island behind Mallow, a wide screen a broad one.
 */
const BOW_TOP = { portrait: [0.6, 0.22], wide: [0.3, 0.17] } as const;
const BOW_SIZE = { portrait: [7.5, 0.95], wide: [17, 1.9] } as const;

/** An angle difference in (-π, π]. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Seconds to ease a kind in or out. */
const EASE_S = 2.5;
/** A clear (or misty) winter day keeps this share of the season's snowflakes; a snow day all of them. */
export const WINTER_FLURRY = 0.25;
/** Rain: the share of the streaks that fall at strength 0 … 1. */
const RAIN_DROPS: readonly [number, number] = [0.6, 1];

const tmp = new THREE.Color();
const tintC = new THREE.Color();
const OVERCAST = new THREE.Color('#9aa8b8');
const OVERCAST_NIGHT = new THREE.Color('#2a3350');
const SNOW_SKY = new THREE.Color('#e3e9f0');
const SNOW_NIGHT = new THREE.Color('#47506e');
const MIST = new THREE.Color('#eef2f5');
const MIST_DAWN = new THREE.Color('#f3e8ef');
const MIST_NIGHT = new THREE.Color('#5a6386');
const AURORA_GREEN = new THREE.Color('#5ff0c0');
const AURORA_VIOLET = new THREE.Color('#9b7af0');
const WET_LAMPS = 0.32;

/** Lean `c` toward a grey of its own brightness, tinted toward `tint`, by k. */
function overcast(c: THREE.Color, k: number, tint: THREE.Color, darken = 0): void {
  if (k <= 0) return;
  const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  tmp.setRGB(l, l, l).lerp(tint, 0.35).multiplyScalar(1 - darken);
  c.lerp(tmp, Math.min(1, k));
}

/**
 * Lean the hour's palette by the weather's weights (after `paletteAt`, before the director applies it). Every kind
 * is a gentle lean, so a place and its hour keep their own look under it.
 */
export function applyWeather(out: Palette, w: WeatherWeights): Palette {
  const n = out.night;
  // ---- rain: overcast, cooler, a softer key; the fog closes in; a cloudy night has fewer stars
  const r = w.rain;
  if (r > 0.001) {
    const t = tintC.copy(OVERCAST).lerp(OVERCAST_NIGHT, n);
    overcast(out.skyTop, 0.85 * r, t, 0.1 * r);
    overcast(out.skyHorizon, 0.8 * r, t, 0.06 * r);
    overcast(out.skyBelow, 0.75 * r, t, 0.06 * r);
    overcast(out.cloud, 0.7 * r, t, 0.14 * r);
    overcast(out.cloudShade, 0.7 * r, t, 0.16 * r);
    overcast(out.fog, 0.7 * r, t);
    overcast(out.hemiSky, 0.4 * r, t);
    overcast(out.sun, 0.5 * r, t);
    overcast(out.grassTint, 0.32 * r, t, 0.08 * r);
    out.sunIntensity *= 1 - 0.6 * r;
    out.rimIntensity *= 1 - 0.55 * r;
    out.fillIntensity *= 1 + 0.12 * r;
    out.hemiIntensity *= 1 - 0.14 * r;
    out.fogNear *= 1 - 0.4 * r;
    out.fogFar *= 1 - 0.35 * r;
    out.stars *= 1 - 0.85 * r;
    out.saturation -= 0.11 * r;
    out.bloom *= 1 - 0.1 * r;
    out.lamps = Math.max(out.lamps, WET_LAMPS * r);
    SKY_SHAPE.uBanks.value *= 1 - 0.25 * r;
  }
  // ---- snow: a soft white-grey sky, a gentler key, a paler, closer fog
  const s = w.snow;
  if (s > 0.001) {
    const t = tintC.copy(SNOW_SKY).lerp(SNOW_NIGHT, n);
    out.skyTop.lerp(t, 0.5 * s);
    out.skyHorizon.lerp(t, 0.45 * s);
    out.skyBelow.lerp(t, 0.4 * s);
    out.cloud.lerp(t, 0.3 * s);
    out.fog.lerp(t, 0.55 * s);
    out.sunIntensity *= 1 - 0.28 * s;
    out.rimIntensity *= 1 - 0.3 * s;
    out.fogNear *= 1 - 0.3 * s;
    out.fogFar *= 1 - 0.3 * s;
    out.stars *= 1 - 0.8 * s;
    out.saturation -= 0.03 * s;
    out.lamps = Math.max(out.lamps, 0.2 * s);
    SKY_SHAPE.uBanks.value *= 1 - 0.3 * s;
  }
  // ---- mist: the fog closes in and pales; the haze below the horizon whitens (sky.ts); a softer sun
  const m = w.mist;
  if (m > 0.001) {
    const tint = tintC.copy(MIST).lerp(MIST_DAWN, out.bands.dawn).lerp(MIST_NIGHT, n);
    out.fog.lerp(tint, 0.75 * m);
    out.skyBelow.lerp(tint, 0.6 * m);
    out.skyHorizon.lerp(tint, 0.45 * m);
    out.cloud.lerp(tint, 0.35 * m);
    out.fogNear = THREE.MathUtils.lerp(out.fogNear, 5.5, 0.85 * m);
    out.fogFar = THREE.MathUtils.lerp(out.fogFar, 26, 0.85 * m);
    out.sunIntensity *= 1 - 0.22 * m;
    out.rimIntensity *= 1 - 0.35 * m;
    out.hemiIntensity *= 1 + 0.05 * m;
    out.saturation -= 0.05 * m;
    SKY_SHAPE.uBanks.value *= 1 - 0.65 * m;
    WEATHER_SKY.uMistColor.value.copy(tint);
  }
  WEATHER_SKY.uMist.value = m;
  // ---- the rainbow's day: fresh and clean after the rain
  const b = w.rainbow;
  if (b > 0.001) {
    out.saturation += 0.035 * b;
    out.sunIntensity *= 1 + 0.04 * b;
  }
  // ---- night events: a clear, starry night (stars below the horizon too); the aurora tints the night a little
  const st = Math.max(w['shooting-stars'], w.aurora);
  if (st > 0.001) {
    out.stars = Math.min(1.2, out.stars * (1 + 0.15 * st));
    SKY_SHAPE.uStarsLow.value = Math.max(SKY_SHAPE.uStarsLow.value, 0.75 * st);
  }
  const a = w.aurora;
  if (a > 0.001) {
    out.hemiSky.lerp(AURORA_GREEN, 0.12 * a);
    out.rim.lerp(AURORA_GREEN, 0.35 * a);
    out.rimIntensity *= 1 + 0.25 * a;
    out.fill.lerp(AURORA_VIOLET, 0.12 * a);
    out.skyBelow.lerp(AURORA_VIOLET, 0.08 * a);
    out.heroRim.lerp(AURORA_GREEN, 0.25 * a);
  }
  return out;
}

/** What the world needs from the atmosphere (atmosphere.ts): the snowfall's share, and Calm's share of particles. */
export interface WeatherAtmosphere {
  setFallShare: (share: number) => void;
  setSkyClear: (k: number) => void;
  readonly density: number;
}

const RAIN_COUNT = 420;
const RAIN_TOP = 7;
const RAIN_SPAN = 8;
/** Units a second a drop falls. */
const RAIN_SPEED = 6.2;
/**
 * Each drop falls at one of RAIN_SPEED_STEPS speeds (0.85 + 0.3·j/16); the fall wraps at RAIN_WRAP, where every one of
 * them has moved a whole number of spans (1280 × (0.85 + 0.01875·j) = 1088 + 24·j, a multiple of 8), so the wrap is
 * seamless and the value stays small for good (b7 audit: a wrap at 1000 made the whole field jump every ~161 s).
 */
export const RAIN_SPEED_STEPS = 16;
export const RAIN_WRAP = 1280;
/** A drop's speed factor for its speed step `j` (0 … RAIN_SPEED_STEPS − 1). */
export const rainDropSpeed = (j: number) => 0.85 + (0.3 * j) / RAIN_SPEED_STEPS;
export { RAIN_SPAN };

/**
 * The island's soft rain: short pale streaks (one Points draw while it rains, no triangles), drawn as sprites so they
 * read at every pixel density (the greenhouse's one-pixel lines vanish on a phone), falling with a slight lean, fewer
 * close to the lens and never across Mallow's face (atmosphere.ts `tcKeep`). Dimmer and bluer at night.
 */
function buildRain(): { points: THREE.Points; uniforms: Record<string, { value: unknown }> } {
  const rand = seededRandom(2718);
  const pos = new Float32Array(RAIN_COUNT * 3);
  const seed = new Float32Array(RAIN_COUNT);
  for (let i = 0; i < RAIN_COUNT; i += 1) {
    pos.set([(rand() - 0.5) * 11, rand() * RAIN_SPAN, (rand() - 0.5) * 9 + 0.5], i * 3);
    seed[i] = rand();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const uniforms = {
    uFall: { value: 0 },
    uShare: { value: 0 },
    uOpacity: { value: 0.5 },
    uColor: { value: new THREE.Color('#e6eff8') },
    uPointScale: POINT_SCALE,
    uPointMax: POINT_MAX,
    uFace: FACE_CLEAR,
  };
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      attribute float aSeed; uniform float uFall; uniform float uShare; uniform float uPointScale; uniform float uPointMax;
      varying float vA;
      ${FACE_CLEAR_GLSL}
      void main(){
        vec3 p = position;
        float h = mod(p.y + uFall * (0.85 + 0.3 * floor(aSeed * ${RAIN_SPEED_STEPS.toFixed(1)}) / ${RAIN_SPEED_STEPS.toFixed(1)}), ${RAIN_SPAN.toFixed(1)});
        p.y = ${RAIN_TOP.toFixed(1)} - h;
        p.x -= 0.08 * h;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = step(aSeed, uShare) * smoothstep(0.0, 0.6, h) * smoothstep(-1.3, -0.5, p.y) * smoothstep(1.4, 3.2, -mv.z);
        gl_PointSize = min(0.13 * uPointScale / max(-mv.z, 0.05), uPointMax);
        gl_Position = projectionMatrix * mv;
        vA *= tcKeep(gl_Position, fract(aSeed * 9.31 + 0.17));
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity; varying float vA;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        // a thin streak, leaning a little, brightest in its middle
        float x = q.x + q.y * 0.1;
        float a = smoothstep(0.06, 0.012, abs(x)) * smoothstep(0.5, 0.12, abs(q.y)) * uOpacity * vA;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'weather-rain';
  points.frustumCulled = false;
  points.visible = false;
  points.renderOrder = 3;
  return { points, uniforms };
}

const RAIN_DAY = new THREE.Color('#e6eff8');
const RAIN_NIGHT = new THREE.Color('#8592b2');

export interface WeatherFrame {
  /** Today's weather (null: none yet, e.g. before the canvas has read it). */
  weather: IslandWeather | null;
  /** The hour shown and how dark the sky is (the palette's night: the moonlit garden is always dark). */
  hour: number;
  night: number;
  /** The season the island wears (a clear winter day keeps a flurry). */
  winter: number;
  reduced: boolean;
  lowStim: boolean;
  /** The camera now, for placing the bow and the meteors where this screen sees sky. */
  camera: THREE.PerspectiveCamera;
  /**
   * A camera beat is framing the sky (the morning reveal): the bow and the meteors follow the view there (quickly, as
   * the camera glides), and on a night of shooting stars two cross the sky it frames.
   */
  hold?: boolean;
}

/**
 * Per frame: eases each kind toward what shows now (the day's kind × how much of it shows at this hour), drives the
 * rain, the snowfall's share and the sky's uniforms. `weights` are what `applyWeather` leans the palette by.
 */
export class WeatherWorld {
  readonly weights: WeatherWeights = createWeatherWeights();
  /** The rain's streaks (the director adds it to the scene). */
  readonly rain: THREE.Points;
  private readonly rainU: ReturnType<typeof buildRain>['uniforms'];
  private first = true;
  private kind: WeatherKind = 'clear';
  private strength = 0;
  private meteorT = 0;
  private auroraT = 0;
  /** The bow's bearing and centre elevation (radians), eased toward where this screen sees sky; NaN until placed. */
  private bowAz = NaN;
  private bowEl = NaN;
  private meteorAz = NaN;
  private meteorEl = 0;
  /** The reveal's sky beat is on (its two shooting stars: when, and whether they have started). */
  private beat = false;
  private readonly showAt = [0, 0];
  private readonly shown = [false, false];
  private readonly ray = new THREE.Vector3();
  private readonly ray2 = new THREE.Vector3();
  private readonly at = { az: 0, el: 0 };

  constructor() {
    const r = buildRain();
    this.rain = r.points;
    this.rainU = r.uniforms;
  }

  update(dt: number, f: WeatherFrame, atmosphere: WeatherAtmosphere): WeatherWeights {
    const w = f.weather;
    this.kind = w?.kind ?? 'clear';
    this.strength = w?.strength ?? 0;
    const show = w ? weatherShowing(w, f.hour, f.night) : 0;
    for (const k of KINDS) {
      const target = k === this.kind ? show * (0.55 + 0.45 * this.strength) : 0;
      const cur = this.weights[k];
      this.weights[k] = this.first ? target : cur + THREE.MathUtils.clamp(target - cur, -dt / EASE_S, dt / EASE_S);
    }
    this.first = false;
    const W = this.weights;
    // rain: soft streaks (a share of them by its strength, a third in Calm), dimmer and bluer at night; slower under
    // reduced motion
    const rk = W.rain;
    this.rain.visible = rk > 0.005;
    if (this.rain.visible) {
      const u = this.rainU as { uFall: { value: number }; uShare: { value: number }; uOpacity: { value: number }; uColor: { value: THREE.Color } };
      u.uFall.value = (u.uFall.value + dt * RAIN_SPEED * (f.reduced ? 0.3 : 1)) % RAIN_WRAP;
      u.uShare.value = (RAIN_DROPS[0] + (RAIN_DROPS[1] - RAIN_DROPS[0]) * Math.min(1, rk)) * atmosphere.density;
      u.uOpacity.value = Math.min(1, rk / 0.5) * (0.92 - 0.32 * f.night);
      u.uColor.value.copy(RAIN_DAY).lerp(RAIN_NIGHT, f.night);
    }
    // snow: a snow day shows every flake of the season's snowfall, any other winter day a flurry
    atmosphere.setFallShare(f.winter > 0.01 ? WINTER_FLURRY + (1 - WINTER_FLURRY) * Math.min(1, W.snow / 0.55) : 1);
    // the sky clears above the horizon for a rainbow and for the night events (the clouds thin out)
    atmosphere.setSkyClear(Math.min(1, Math.max(0.65 * W.rainbow, W['shooting-stars'], W.aurora) / 0.7));
    // the sky: the bow (where this screen sees sky), the meteors, the aurora
    if (W.rainbow > 0.005) this.placeBow(dt, f.camera, !!f.hold);
    else this.bowAz = NaN;
    // (Calm's low stimulation: softer sky shows and fewer, dimmer shooting stars)
    const calmK = f.lowStim ? 0.55 : 1;
    const softK = f.lowStim ? 0.75 : 1;
    WEATHER_SKY.uRainbow.value = W.rainbow * softK;
    WEATHER_SKY.uMeteors.value = W['shooting-stars'] * calmK;
    // (reduced motion: the streaks crawl rather than flash past; the aurora's curtains nearly hold still)
    this.meteorT += dt * (f.reduced ? 0.25 : 1);
    this.auroraT += dt * (f.reduced ? 0.15 : 1);
    WEATHER_SKY.uMeteorT.value = this.meteorT;
    WEATHER_SKY.uWxAuroraT.value = this.auroraT;
    WEATHER_SKY.uWxAurora.value = W.aurora * softK;
    if (W['shooting-stars'] > 0.005) {
      // (around the sky high in the view: a phone's is the haze over the cloud sea)
      const p = this.skyAt(f.camera, 0.5, 0.2);
      const k = Math.min(1, dt / (f.hold ? 0.5 : 3));
      const first = Number.isNaN(this.meteorAz);
      this.meteorAz = first ? p.az : this.meteorAz + wrap(p.az - this.meteorAz) * k;
      this.meteorEl = first ? p.el : this.meteorEl + (p.el - this.meteorEl) * k;
      WEATHER_SKY.uMeteorAz.value = this.meteorAz;
      WEATHER_SKY.uMeteorEl.value = this.meteorEl;
    }
    this.showMeteors(f);
    return W;
  }

  /** The reveal's two shooting stars: as a sky beat starts, one in 0.9 s and one in 2.3 s, in the sky it frames. */
  private showMeteors(f: WeatherFrame): void {
    const k = this.weights['shooting-stars'];
    WEATHER_SKY.uShowK.value = k * (f.lowStim ? 0.55 : 1);
    if (!f.hold) {
      this.beat = false;
      return;
    }
    if (!this.beat) {
      this.beat = true;
      this.showAt[0] = this.meteorT + 0.9;
      this.showAt[1] = this.meteorT + 2.3;
      this.shown[0] = this.shown[1] = false;
    }
    for (let i = 0; i < 2; i += 1) {
      if (this.shown[i] || this.meteorT < this.showAt[i]!) continue;
      this.shown[i] = true;
      // (the first from the upper left, the second from the upper right, each crossing toward the middle)
      const p = this.skyAt(f.camera, i === 0 ? 0.3 : 0.7, i === 0 ? 0.2 : 0.26);
      const a = WEATHER_SKY.uShowA.value;
      if (i === 0) a.set(p.az, p.el, a.z, a.w);
      else a.set(a.x, a.y, p.az, p.el);
      if (i === 0) WEATHER_SKY.uShowT.value.x = this.showAt[0]!;
      else WEATHER_SKY.uShowT.value.y = this.showAt[1]!;
    }
  }

  /**
   * Where the sky dome shows at a point of the screen (x, y: 0..1 from the top left), as the sky's azimuth and
   * elevation: unprojected through the camera's own projection (its lens shift included). A reused object.
   */
  private skyAt(camera: THREE.PerspectiveCamera, x: number, y: number): { az: number; el: number } {
    const v = this.ray.set(x * 2 - 1, 1 - y * 2, 0.5).unproject(camera).sub(camera.position).normalize();
    // (the dome is centred on the island, 90 away: from the camera, its far point along this ray)
    const far = this.ray2.copy(camera.position).addScaledVector(v, 90).normalize();
    this.at.az = Math.atan2(far.x, -far.z);
    this.at.el = Math.asin(THREE.MathUtils.clamp(far.y, -1, 1));
    return this.at;
  }

  /**
   * The bow where this screen sees sky: its top in the upper part of the view (phones look down 28°: their sky is the
   * haze over the cloud sea), a little to the right of the view's bearing (on a phone's narrow view, one leg crosses it
   * on a slant). Eased (about 3 s), so it settles where the framing settles and never jumps; during the reveal's sky
   * beat it keeps up with the camera (half a second), so the bow is in the sky the beat frames.
   */
  private placeBow(dt: number, camera: THREE.PerspectiveCamera, hold: boolean): void {
    const portrait = camera.aspect < 0.95;
    // the bow's top at a point high in the view (a phone: a little right of its middle), its centre straight below
    const p = this.skyAt(camera, portrait ? BOW_TOP.portrait[0] : BOW_TOP.wide[0], portrait ? BOW_TOP.portrait[1] : BOW_TOP.wide[1]);
    const size = portrait ? BOW_SIZE.portrait : BOW_SIZE.wide;
    WEATHER_SKY.uBowR.value = THREE.MathUtils.degToRad(size[0]);
    WEATHER_SKY.uBowW.value = THREE.MathUtils.degToRad(size[1]);
    const az = p.az;
    const c = p.el - WEATHER_SKY.uBowR.value;
    if (Number.isNaN(this.bowAz)) {
      this.bowAz = az;
      this.bowEl = c;
    } else {
      // (it settles where the framing settles; during the reveal's sky beat it keeps up with the camera's glide)
      const k = Math.min(1, dt / (hold ? 0.5 : 3));
      this.bowAz += wrap(az - this.bowAz) * k;
      this.bowEl += (c - this.bowEl) * k;
    }
    const ce = Math.cos(this.bowEl);
    WEATHER_SKY.uBowDir.value.set(Math.sin(this.bowAz) * ce, Math.sin(this.bowEl), -Math.cos(this.bowAz) * ce).normalize();
  }

  /** Diagnostics: the day's kind and strength, and each kind's weight now. */
  info() {
    const r3 = (v: number) => +v.toFixed(3);
    return {
      kind: this.kind,
      strength: this.strength,
      weights: Object.fromEntries(KINDS.map((k) => [k, r3(this.weights[k])])) as Record<keyof WeatherWeights, number>,
      sky: { rainbow: r3(WEATHER_SKY.uRainbow.value), meteors: r3(WEATHER_SKY.uMeteors.value), aurora: r3(WEATHER_SKY.uWxAurora.value), mist: r3(WEATHER_SKY.uMist.value) },
      // (the reveal's two shooting stars: how far past each one's start the meteor clock is, s; negative: still to come)
      shown: this.beat || this.shown[0] ? [r3(this.meteorT - this.showAt[0]!), r3(this.meteorT - this.showAt[1]!)] : null,
    };
  }
}
