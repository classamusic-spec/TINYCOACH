/**
 * The sky shader's weather inputs (b7 morning): sky.ts reads them, world/weatherWorld.ts writes them each frame. Its own
 * module so the sky doesn't import the weather's world module (which imports the atmosphere, which imports the sky).
 */
import * as THREE from 'three';

export const WEATHER_SKY = {
  /** 0..1 the rainbow. */
  uRainbow: { value: 0 },
  /** The bow's centre (a direction) and its angular radius and half-width (radians). */
  uBowDir: { value: new THREE.Vector3(0, -0.5, -0.86).normalize() },
  uBowR: { value: THREE.MathUtils.degToRad(21) },
  uBowW: { value: THREE.MathUtils.degToRad(2.6) },
  /** 0..1 shooting stars (how bright and how often), and their clock (seconds, slowed under reduced motion). */
  uMeteors: { value: 0 },
  uMeteorT: { value: 0 },
  /** Where the meteors fall: the azimuth the view looks along (radians, the sky's `atan(x, -z)`). */
  uMeteorAz: { value: 0 },
  /** …and the elevation of the sky high in the view (radians): they start around it. */
  uMeteorEl: { value: 0 },
  /**
   * The morning reveal's two shown meteors on a night of shooting stars: when each starts (on the meteor clock; far in
   * the past: none), where (azimuth, elevation: x, y for the first, z, w for the second), and how bright (0..1).
   */
  uShowT: { value: new THREE.Vector2(-100, -100) },
  uShowA: { value: new THREE.Vector4() },
  uShowK: { value: 0 },
  /** 0..1 the island's aurora night, and its curtains' clock. */
  uWxAurora: { value: 0 },
  uWxAuroraT: { value: 0 },
  /** 0..1 mist: the haze below the horizon whitens. */
  uMist: { value: 0 },
  uMistColor: { value: new THREE.Color('#eef2f5') },
};

