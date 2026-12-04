/**
 * Gradient sky dome with sun disc + halo, a moon, twinkling stars, (Starlight grove) an aurora and, on full-moon
 * nights, a big full moon. One draw call (shader-cookbook "Gradient Sky Dome", extended).
 *
 * (b4 r2, light) Depth: Home looks down at the island, so most of the sky a phone shows is the haze just below the
 * horizon, and it read as a flat white wall by day (a terracotta one in Honey bloom). Now the zenith's colour comes
 * down sooner, and below the horizon rows of far cloud banks recede toward it: scalloped tops lit from above and
 * toward the sun, shaded underneath, each farther row deeper in the haze. They take the palette's cloud colours, so
 * every place, season and hour paints its own. The dome draws after the opaque world (its depth sits on the far
 * plane), so only the sky that shows is shaded.
 */
import * as THREE from 'three';
import { CLOUD_UNIFORMS, SEASON_UNIFORMS, SKY_COLORS, SKY_SHAPE } from './palette';
// (b7 morning) the island's weather in the sky: a rainbow, shooting stars, an aurora night, mist (weatherWorld.ts)
import { WEATHER_SKY } from './weatherSky';

/**
 * Where the full moon rises (world direction from the island): just above the horizon behind it, a little right of
 * centre. The Home camera looks down at the island, so only wide screens see this low strip of sky (between the HUD
 * and the Today panel); phones see the moon's light instead (its path on the pond, the silver light).
 */
const MOON_AZ = THREE.MathUtils.degToRad(4);
const MOON_EL = THREE.MathUtils.degToRad(0.6);
export const FULL_MOON_DIR = new THREE.Vector3(Math.sin(MOON_AZ) * Math.cos(MOON_EL), Math.sin(MOON_EL), -Math.cos(MOON_AZ) * Math.cos(MOON_EL));
/** Its angular radius (cos of it), about 2.3°: big and low, the way a rising full moon looks. */
const MOON_COS = Math.cos(THREE.MathUtils.degToRad(2.3));

export function createSky() {
  const uniforms = {
    // (b4 r3, light) shared (palette.ts SKY_COLORS): Honey bloom's far billows take on the same haze
    uTop: SKY_COLORS.uTop,
    uHorizon: SKY_COLORS.uHorizon,
    uBelow: SKY_COLORS.uBelow,
    /** How soon the below-horizon haze takes over (palette.ts SKY_SHAPE, written per place by paletteAt). */
    uBelowReach: SKY_SHAPE.uBelowReach,
    uBelowCurve: SKY_SHAPE.uBelowCurve,
    uSunColor: { value: new THREE.Color() },
    uSunDir: SKY_COLORS.uSunDir,
    uStars: { value: 0 },
    uNight: { value: 0 },
    uTime: { value: 0 },
    uDim: { value: 0 },
    /** 0..1 aurora ribbons (Starbloom's realm). */
    uAurora: { value: 0 },
    /** 0..1 a full-moon night (palette.ts SEASON_UNIFORMS.uMoon): the big moon shows as night falls. */
    uMoon: SEASON_UNIFORMS.uMoon,
    uMoonDir: { value: FULL_MOON_DIR.clone() },
    /** (b4 r2) The far cloud banks: their colours (shared with the 3D clouds) and how strongly each place shows them. */
    uCloud: CLOUD_UNIFORMS.uCloud,
    uCloudShade: CLOUD_UNIFORMS.uCloudShade,
    uBanks: SKY_SHAPE.uBanks,
    /** (b4 r3, light) Stars below the horizon (the Starlight grove) and the aurora's strength by the hour. */
    uStarsLow: SKY_SHAPE.uStarsLow,
    uAuroraK: SKY_SHAPE.uAuroraK,
    // (b7 morning) the weather's sky (shared: weatherWorld.ts writes them)
    ...WEATHER_SKY,
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 uTop, uHorizon, uBelow, uSunColor, uSunDir, uMoonDir, uCloud, uCloudShade;
      uniform float uStars, uNight, uTime, uDim, uAurora, uBelowReach, uBelowCurve, uMoon, uBanks, uStarsLow, uAuroraK;
      // (b7 morning) the weather's sky
      uniform float uRainbow, uBowR, uBowW, uMeteors, uMeteorT, uMeteorAz, uMeteorEl, uWxAurora, uWxAuroraT, uMist, uShowK;
      uniform vec3 uBowDir, uMistColor;
      uniform vec2 uShowT;
      uniform vec4 uShowA;
      // one shooting star's streak at (az, el) (ce = cos(el)): it starts at a, falls slant-wise to the side, ph seconds in
      float tcStreak(float az, float el, float ce, vec2 a, float side, float ph){
        if (ph < 0.0 || ph > 0.85) return 0.0;
        float k = ph / 0.85;
        vec2 dir = normalize(vec2(side * 0.85, -0.55));
        vec2 head = a + dir * 0.3 * ph;
        vec2 tail = head - dir * 0.075 * smoothstep(0.0, 0.3, k);
        vec2 pa = vec2(atan(sin(az - tail.x), cos(az - tail.x)) * ce, el - tail.y);
        vec2 ba = vec2((head.x - tail.x) * ce, head.y - tail.y);
        float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
        float dist = length(pa - ba * h);
        float fade = smoothstep(0.0, 0.12, k) * (1.0 - smoothstep(0.55, 1.0, k));
        float glow = smoothstep(0.003, 0.0, dist) + 0.3 * smoothstep(0.01, 0.0, dist);
        return glow * h * h * fade;
      }
      float h11(float n){ return fract(sin(n * 127.1) * 43758.5453); }
      // a pastel spectrum: t 0 violet (inside the bow) … 1 red (outside)
      vec3 tcBow(float t){
        float h = (1.0 - clamp(t, 0.0, 1.0)) * 0.78;
        vec3 c = clamp(abs(fract(h + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
        return mix(c, vec3(1.0), 0.3);
      }
      float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      // (b4 r2) a row of far cloud tops along the azimuth: rounded lumps whose size swells and shrinks along the row,
      // small bumps on them (integer frequencies everywhere: no seam behind the island)
      float tcPuffs(float az, float n, float ph){
        float big = pow(abs(sin(az * n + ph)), 0.55);
        float small = pow(abs(sin(az * (n * 2.0 + 3.0) + ph * 1.7 + 1.3)), 0.7);
        float swell = 0.45 + 0.55 * (0.5 + 0.5 * sin(az * floor(n * 0.21) + ph * 3.1));
        return (big * 0.72 + small * 0.28) * swell;
      }
      void main(){
        vec3 d = normalize(vDir);
        float y = d.y;
        // (b4 r2) a steeper zenith gradient (0.42, was 0.55): the blue comes down toward the horizon
        vec3 col = y > 0.0
          ? mix(uHorizon, uTop, pow(clamp(y, 0.0, 1.0), 0.42))
          : mix(uHorizon, uBelow, pow(clamp(-y * uBelowReach, 0.0, 1.0), uBelowCurve));
        vec3 sd = normalize(uSunDir);
        // (b7 morning) mist: the haze below the horizon whitens toward the mist's colour
        if (uMist > 0.001) col = mix(col, uMistColor, uMist * 0.6 * smoothstep(0.06, -0.2, y));
        // (b4 r2) far cloud banks below the horizon: three rows of cloud tops, farther rows smaller and hazier, each
        // row wavy, its lumps swelling and shrinking, thinning out in places; tops lit (more toward the sun), bodies
        // shaded and dissolving downward into the haze between rows
        // (b4 r3, light) …and two nearer rows lower down (about −15° and −20°): a phone's Home camera looks between
        // −13° and −23°, below the first three, and saw one flat haze there (Honey bloom's "amber field")
        float banksCov = 0.0;
        if (uBanks > 0.001 && y < 0.035 && y > -0.42) {
          float az = atan(d.x, -d.z);
          vec2 sh = normalize(vec2(sd.x, sd.z) + vec2(1e-4));
          float sunSide = 0.5 + 0.5 * dot(normalize(vec2(d.x, d.z) + vec2(1e-4)), sh);
          vec3 haze = mix(uHorizon, uBelow, 0.4);
          for (int i = 0; i < 5; i++) {
            float fi = float(i);
            float near = step(2.5, fi);
            float ph = fi * 2.7 + 0.4;
            float y0 = mix(-0.016 - fi * 0.085, -0.258 - (fi - 3.0) * 0.088, near) + 0.012 * sin(az * (5.0 + fi * 2.0) + ph * 1.3);
            // (the nearer rows: wide, low lumps — cumulus banks seen from above, not tall drapes)
            float amp = mix(0.016 + fi * 0.012, 0.032 + (fi - 3.0) * 0.006, near);
            float n = mix(58.0 - fi * 16.0, 28.0 - (fi - 3.0) * 6.0, near);
            float top = y0 + amp * tcPuffs(az, n, ph);
            float aa = 0.002 + fi * 0.0014;
            float thin = mix(mix(0.35, 0.5, near), 1.0, smoothstep(-0.7, 0.1, sin(az * (9.0 + fi * 3.0) + ph * 2.1)));
            float cov = smoothstep(top + aa, top - aa, y) * smoothstep(y0 - mix(0.05, 0.042, near), y0 + 0.004, y) * thin;
            float inside = clamp((top - y) / (amp + 0.034), 0.0, 1.0);
            // (b4 r3, light) each lump rounded: lighter at its middle, shading toward the gaps between lumps
            float lat = (1.0 - abs(sin(az * n + ph))) * mix(0.4, 1.0, near);
            vec3 c = mix(uCloud, uCloudShade, smoothstep(0.05, 1.0, clamp(inside + lat * 0.55, 0.0, 1.0)) * 0.85);
            c += uCloud * (1.0 - smoothstep(0.0, 0.25, inside)) * (1.0 - lat) * (0.06 + 0.16 * sunSide) * (1.0 - 0.6 * uNight);
            c = mix(c, haze, max(0.0, 0.5 - fi * 0.18));
            float k = cov * uBanks * (1.0 - 0.45 * uNight);
            col = mix(col, c, k);
            banksCov = max(banksCov, k);
          }
        }
        // (b7 morning) the rainbow, over the far cloud banks (the rain it forms in is nearer than they are; they still
        // show through a little): a pastel bow round uBowDir, red outside, violet inside, a faint second bow outside it
        // (colours the other way round) and the sky a little brighter inside; only the bow's upper half
        if (uRainbow > 0.001) {
          vec3 bd = normalize(uBowDir);
          float ang = acos(clamp(dot(d, bd), -1.0, 1.0));
          float upper = smoothstep(bd.y - 0.01, bd.y + uBowR * 0.75, y) * smoothstep(-0.7, -0.4, y);
          float x1 = (ang - uBowR) / uBowW;
          float b1 = 1.0 - smoothstep(0.55, 1.0, abs(x1));
          float x2 = (ang - uBowR * 1.22) / (uBowW * 1.3);
          float b2 = (1.0 - smoothstep(0.5, 1.0, abs(x2))) * 0.32;
          vec3 bow = tcBow(0.5 + 0.5 * x1) * b1 + tcBow(0.5 - 0.5 * x2) * b2;
          float k = uRainbow * upper * (1.0 - 0.3 * banksCov);
          col = mix(col, col * 0.72 + bow * 0.62, clamp((b1 + b2) * k * 0.85, 0.0, 1.0));
          col *= 1.0 + 0.06 * k * smoothstep(uBowR, uBowR - 0.2, ang);
        }
        // sun / moon
        float sdot = clamp(dot(d, sd), 0.0, 1.0);
        float disc = smoothstep(0.9993, 0.9996, sdot);
        float halo = pow(sdot, 12.0) * 0.35 + pow(sdot, 140.0) * 0.45;
        vec3 discCol = mix(vec3(1.0, 0.97, 0.88), vec3(0.95, 0.96, 1.0), uNight);
        // (on a full-moon night the big moon below takes the small one's place)
        float small = 1.0 - uMoon * smoothstep(0.35, 0.8, uNight);
        col += uSunColor * halo * (1.0 - uNight * 0.5) * small;
        col = mix(col, discCol * 1.4, disc * small);
        // stars
        // (b4 r3, light) …and in the Starlight grove below the horizon too (the sky all round the floating isle, where
        // a phone looks), between the cloud banks, fewer toward the island
        if (uStars > 0.01 && y > -0.05 - 0.45 * step(0.01, uStarsLow)) {
          vec3 g = d * 180.0;
          vec3 id = floor(g);
          vec3 f = fract(g) - 0.5;
          float r = h31(id);
          float star = step(0.985, r) * smoothstep(0.32, 0.0, length(f));
          float tw = 0.6 + 0.4 * sin(uTime * (1.0 + r * 3.0) + r * 50.0);
          float lowSky = uStarsLow * (1.0 - smoothstep(-0.05, 0.0, y)) * smoothstep(-0.5, -0.08, y) * (1.0 - banksCov);
          col += vec3(0.9, 0.93, 1.0) * star * tw * uStars * (smoothstep(-0.05, 0.25, y) * 1.4 + lowSky * 1.1);
        }
        // full moon: a big silver disc with soft grey seas and a faint warm rim, in a wide glow (night only)
        float fm = uMoon * smoothstep(0.35, 0.8, uNight);
        if (fm > 0.001) {
          vec3 md = normalize(uMoonDir);
          float mdot = dot(d, md);
          float edge = ${MOON_COS.toFixed(6)};
          float r = sqrt(max(0.0, 1.0 - mdot * mdot)) / sqrt(1.0 - edge * edge); // 0 centre … 1 limb
          // a local frame on the disc for its seas
          vec3 mu = normalize(cross(md, vec3(0.0, 1.0, 0.0)));
          vec3 mv = cross(mu, md);
          vec2 q = vec2(dot(d - md * mdot, mu), dot(d - md * mdot, mv)) / sqrt(1.0 - edge * edge);
          float seas = smoothstep(0.32, 0.0, length(q - vec2(-0.28, 0.22))) * 0.5
                     + smoothstep(0.26, 0.0, length(q - vec2(0.18, -0.05))) * 0.42
                     + smoothstep(0.2, 0.0, length(q - vec2(-0.05, -0.38))) * 0.35
                     + smoothstep(0.14, 0.0, length(q - vec2(0.36, 0.3))) * 0.3;
          vec3 moon = mix(vec3(1.0, 0.98, 0.92), vec3(0.78, 0.8, 0.86), clamp(seas, 0.0, 1.0));
          moon *= 1.0 - 0.16 * r * r; // soft limb
          moon = mix(moon, vec3(1.0, 0.94, 0.82), smoothstep(0.82, 1.0, r) * 0.35);
          // (low behind the island: its trees, the clouds and the island's rim cross in front of it)
          float disc = smoothstep(1.0, 0.965, r) * step(0.0, mdot);
          float glow = pow(max(mdot, 0.0), 1400.0) * 0.6 + pow(max(mdot, 0.0), 200.0) * 0.25;
          // and the night sky around it is lit a little (silver, fading over ~15°)
          float wide = pow(max(mdot, 0.0), 40.0) * 0.16;
          col += vec3(0.78, 0.84, 1.0) * (glow + wide) * fm;
          col = mix(col, moon * 1.25, disc * fm);
        }
        // aurora: soft teal → violet curtains drifting above the horizon
        if (uAurora > 0.01 && y > 0.0) {
          float az = atan(d.x, -d.z);
          float wave = sin(az * 3.0 + uTime * 0.06) * 0.05 + sin(az * 7.0 - uTime * 0.045) * 0.025;
          float band = exp(-pow((y - (0.4 + wave)) / 0.15, 2.0));
          float curtain = 0.5 + 0.5 * sin(az * 19.0 + uTime * 0.22 + sin(az * 4.0 + uTime * 0.05) * 2.5);
          vec3 ac = mix(vec3(0.3, 1.0, 0.82), vec3(0.82, 0.42, 1.0), smoothstep(0.3, 0.58, y + wave * 2.0));
          col += ac * band * (0.35 + 0.65 * curtain) * 0.5 * uAurora * uAuroraK * smoothstep(0.02, 0.16, y);
        }
        // (b7 morning) the island's aurora night: soft green curtains hanging low over the cloud sea (where a phone
        // looks) and reaching up into the sky, violet at their tops; behind the far cloud banks
        if (uWxAurora > 0.001 && y > -0.6 && y < 0.5) {
          float az = atan(d.x, -d.z);
          float wave = sin(az * 3.0 + uWxAuroraT * 0.05) * 0.035 + sin(az * 7.0 - uWxAuroraT * 0.04) * 0.018;
          float up = y - (-0.39 + wave);
          float band = smoothstep(0.0, 0.035, up) * exp(-max(up, 0.0) * 2.4);
          float curtain = pow(0.5 + 0.5 * sin(az * 23.0 + uWxAuroraT * 0.2 + sin(az * 5.0 + uWxAuroraT * 0.07) * 2.2), 1.6);
          float rays = 0.55 + 0.45 * pow(0.5 + 0.5 * sin(az * 61.0 + uWxAuroraT * 0.45), 2.0);
          vec3 ac = mix(vec3(0.3, 1.0, 0.72), vec3(0.76, 0.46, 1.0), smoothstep(0.3, 0.75, up));
          col += ac * band * (0.25 + 0.75 * curtain) * rays * 0.95 * uWxAurora * (1.0 - 0.75 * banksCov);
        }
        // (b7 morning) shooting stars: up to three tracks, each a short bright streak now and then, falling slant-wise
        // through the sky the view looks at (over the cloud sea, where a phone looks, and higher up); and the morning
        // reveal's two, where the view looks as it frames the sky
        if ((uMeteors > 0.001 || uShowK > 0.001) && y > -0.62 && y < 0.6) {
          float az = atan(d.x, -d.z);
          float el = asin(clamp(y, -1.0, 1.0));
          float ce = cos(el);
          float m = 0.0;
          for (int i = 0; i < 3; i++) {
            float fi = float(i);
            float period = 4.2 + fi * 1.7;
            float tt = uMeteorT + fi * 1.37;
            float cyc = floor(tt / period);
            float ph = tt - cyc * period;
            if (ph > 0.85) continue;
            float r1 = h11(cyc * 7.13 + fi * 3.31);
            float r2 = h11(cyc * 3.71 + fi * 1.17);
            float r3 = h11(cyc * 9.37 + fi * 5.79);
            if (r3 > 0.25 + 0.75 * uMeteors) continue;
            vec2 a = vec2(uMeteorAz + (r1 - 0.5) * 0.42, uMeteorEl + mix(0.1, -0.12, r2));
            m += tcStreak(az, el, ce, a, r1 < 0.5 ? -1.0 : 1.0, ph) * uMeteors;
          }
          m += tcStreak(az, el, ce, uShowA.xy, 1.0, uMeteorT - uShowT.x) * uShowK;
          m += tcStreak(az, el, ce, uShowA.zw, -1.0, uMeteorT - uShowT.y) * uShowK;
          col += vec3(0.93, 0.96, 1.0) * m * 2.2 * (1.0 - 0.8 * banksCov);
        }
        col *= 1.0 - uDim * 0.55;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(90, 48, 24), mat);
  mesh.frustumCulled = false;
  // (b4 r2) after every opaque object (its depth is the far plane), so only the sky that shows is shaded; transparent
  // things (particles, glows, the clouds of the first-run descent) still draw after it
  mesh.renderOrder = 1000;
  return { mesh, uniforms };
}
