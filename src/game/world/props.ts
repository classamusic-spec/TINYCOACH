/**
 * Island prop kit: lily pond with an animated water shader (it freezes over in winter and catches a full moon's
 * light), stepping stones,
 * a round glass lantern that glows at night, a picket fence, a round cottage (bellied plaster wall on a stone
 * footing, three rows of scalloped shingles, a plank door, a cross-barred window with a flower box, a brick
 * chimney), a rounded rural mailbox with a flag, a slatted bench, and the care-action watering can.
 *
 * The cottage, lantern, mailbox and bench are vertex-coloured "kit" pieces in the vinyl-toy style (rounded,
 * bevelled, smooth-shaded): each shares one material look, so static batching folds them into a single draw (the
 * cottage: one kit draw + its glowing window; the lantern: the kit draw + its glowing glass).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { seededRandom, noise3 } from './noise';
import { groundHeight } from './island';
import { COTTAGE_DOOR, COTTAGE_SCALE, COTTAGE_YAW, HOUSE, POND, pathX } from './layout';
import { canopy, smoothByPosition, WORLD_TIME } from './foliage';
import { NIGHT, SEASON_UNIFORMS } from './palette';
import { puffyFlowerGeometry, radialTexture } from '@/game/pet/geometry';
import { cameraWithin, INK, inked, inkOf, inkShell, kitInkMaterial, kitMaterial as worldKitMaterial, kitShadow, mergeKit, shadowPass, stoneMaterial, surface } from './kit';
import { paintStone, reshadeStone, rockGeometry } from './rocks';

const std = (color: string, roughness = 0.85, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });

export { NIGHT };

export function buildPond() {
  const g = new THREE.Group();
  g.name = 'pond';
  const geo = new THREE.CircleGeometry(1, 64);
  geo.rotateX(-Math.PI / 2);
  geo.scale(POND.rx, 1, POND.rz);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: WORLD_TIME,
      uNight: NIGHT,
      uIce: SEASON_UNIFORMS.uWinter,
      uMoon: SEASON_UNIFORMS.uMoon,
      uDeep: { value: new THREE.Color('#2f8fb0') },
      uShallow: { value: new THREE.Color('#8fe0e8') },
      uIceColor: { value: new THREE.Color('#d8ecf5') },
      uCrack: { value: new THREE.Color('#a9cde2') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vP; varying vec3 vW;
      void main(){ vP = position.xz; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uNight; uniform float uIce; uniform float uMoon; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uIceColor; uniform vec3 uCrack;
      varying vec2 vP; varying vec3 vW;
      void main(){
        vec2 q = vP / vec2(${POND.rx.toFixed(3)}, ${POND.rz.toFixed(3)});
        float r = length(q);
        // (b4 r2) depth: a deeper, darker heart, the shallows lighter toward the rim, a soft shade under the rim stones
        vec3 col = mix(uDeep * vec3(0.78, 0.86, 0.92), uShallow, smoothstep(0.08, 1.0, r));
        col *= 1.0 - smoothstep(0.84, 0.98, r) * 0.16;
        float ripple = sin(r * 26.0 - uTime * 2.2) * 0.5 + 0.5;
        ripple *= smoothstep(1.0, 0.2, r) * 0.14;
        // a soft ripple ring that brightens and fades where it is (it never travels: calm for reduced motion)
        float ring = smoothstep(0.06, 0.0, abs(r - 0.52)) * (0.55 + 0.45 * sin(uTime * 0.5));
        float sparkle = pow(max(0.0, sin(vW.x * 23.0 + uTime * 1.7) * sin(vW.z * 19.0 - uTime * 1.3)), 24.0);
        col += ripple * vec3(0.8, 0.95, 1.0) + ring * 0.16 * vec3(0.88, 0.98, 1.0) + sparkle * 0.9;
        // winter: the pond freezes over — clear ice over deep water (teal in the middle, milky toward a frosted rim),
        // a soft frozen ripple ring, two hairline cracks and the odd slow glint instead of ripples (b4 r2: it read as a
        // flat pale disc)
        vec3 under = mix(uDeep * vec3(0.7, 0.85, 0.92) + vec3(0.05, 0.09, 0.11), uShallow, smoothstep(0.05, 0.95, r));
        vec3 ice = mix(under, uIceColor, 0.42 + 0.45 * smoothstep(0.3, 0.95, r));
        float rings = smoothstep(0.04, 0.0, abs(r - 0.38)) * 0.6 + smoothstep(0.035, 0.0, abs(r - 0.62)) * 0.4;
        ice = mix(ice, vec3(0.94, 0.98, 1.0), rings * 0.32);
        ice = mix(ice, vec3(0.97, 0.99, 1.0), smoothstep(0.66, 0.97, r) * 0.65);
        float c1 = abs(q.y - 0.22 * sin(q.x * 3.1 + 0.6) - 0.06);
        float c2 = abs(q.x - 0.28 * q.y - 0.12 * sin(q.y * 5.0) - 0.18);
        float crack = max(smoothstep(0.03, 0.0, c1), smoothstep(0.025, 0.0, c2) * step(q.y, 0.1)) * smoothstep(0.9, 0.55, r);
        ice = mix(ice, uCrack, crack * 0.8);
        float glint = pow(max(0.0, sin(vW.x * 11.0 + uTime * 0.25) * sin(vW.z * 13.0 - uTime * 0.2)), 40.0);
        ice += glint * 0.5;
        col = mix(col, ice, uIce);
        col = mix(col, col * vec3(0.45, 0.55, 0.95), uNight * 0.6);
        // a full-moon night: the moon floats in the pond — a round reflection that wobbles with the ripples, and a
        // soft shimmering path of its light (on ice, a still disc and a quiet sheen)
        float fm = uMoon * smoothstep(0.35, 0.8, uNight);
        if (fm > 0.001) {
          vec2 mq = q - vec2(0.42, -0.02);
          float wob = (1.0 - uIce) * 0.035 * sin(mq.y * 22.0 - uTime * 1.6);
          vec2 md = vec2(mq.x + wob, mq.y * 1.35);
          float disc = smoothstep(0.24, 0.2, length(md));
          vec3 moon = mix(vec3(0.98, 0.97, 0.9), vec3(0.8, 0.83, 0.9), smoothstep(0.1, 0.0, length(md - vec2(-0.06, 0.05))) * 0.5);
          vec2 mn = vec2(mq.x / 0.22, (mq.y - 0.15) / 0.75);
          float path = exp(-dot(mn, mn));
          float shimmer = 0.6 + 0.4 * sin(vW.z * 31.0 - uTime * 1.4 + sin(vW.x * 17.0) * 1.5);
          col += vec3(0.78, 0.84, 1.0) * path * mix(shimmer, 0.8, uIce) * fm * 0.6;
          col = mix(col, moon * 1.15, disc * fm * 0.92);
        }
        float edge = smoothstep(1.0, 0.9, r);
        gl_FragColor = vec4(col, mix(0.88 * edge + 0.1, 0.97 * edge + 0.03, uIce));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const water = new THREE.Mesh(geo, mat);
  water.position.set(POND.x, -0.035, POND.z);
  water.renderOrder = 2;
  g.add(water);
  const rand = seededRandom(31);
  // (world kit: rim stones are chiselled kit rocks with sticker ink; same places and sizes as ever)
  const kit = kitMaterial();
  // (b4 r3, world: rocks up close) smooth-shaded over the body with crisp cuts, painted per vertex (blended strata,
  // worn edges, moss in a crevice and over the damp foot), the stone grain up close; and two levels of detail in one
  // geometry: the light one from Home's distance, the finer one while the camera is near the pond ("Show me where" at
  // the bank) — one draw either way, the same triangles as before at Home
  const rimRock = (detail: number) =>
    paintStone(rockGeometry(31, { detail, cuts: 5, depth: [0.62, 0.8], wobble: 0.08, smooth: 38, cracks: 1, crackDepth: 0.08 }), {
      moss: 0.55,
      shadeBelow: -0.2,
      band: 0.5,
      seed: 31,
      smooth: true,
      foot: -0.3,
    });
  const rimLod = (detail: number) => {
    const g = rimRock(detail);
    const out = mergeKit([surface(g), inkShell(g, '#7c7262', { width: INK.small })]);
    g.dispose();
    return out;
  };
  const farGeo = rimLod(1);
  const nearGeo = rimLod(2);
  // (the finer level fits the light one's box: a stone keeps its size as the camera comes near, and the stones' bounds
  // — what moment's lines of sight measure, world/sightBounds.ts — stay the light level's, inside the old stone's)
  farGeo.computeBoundingBox();
  nearGeo.computeBoundingBox();
  const fb = farGeo.boundingBox!;
  const nb = nearGeo.boundingBox!;
  const fc = fb.getCenter(new THREE.Vector3());
  const nc = nb.getCenter(new THREE.Vector3());
  const fs = fb.getSize(new THREE.Vector3());
  const ns = nb.getSize(new THREE.Vector3());
  nearGeo.applyMatrix4(
    new THREE.Matrix4()
      .makeTranslation(fc.x, fc.y, fc.z)
      .multiply(new THREE.Matrix4().makeScale(fs.x / ns.x, fs.y / ns.y, fs.z / ns.z))
      .multiply(new THREE.Matrix4().makeTranslation(-nc.x, -nc.y, -nc.z)),
  );
  const farCount = farGeo.getAttribute('position').count;
  const stoneGeo = mergeKit([farGeo, nearGeo]);
  const allCount = stoneGeo.getAttribute('position').count;
  // (its bounds are the stone's before the crevice was pressed in — they hold both levels — so moment's lines of sight
  // measure the same rim stones as before round 3)
  const plainRim = rockGeometry(31, { detail: 1, cuts: 5, depth: [0.62, 0.8], wobble: 0.08 });
  plainRim.computeBoundingBox();
  stoneGeo.boundingBox = plainRim.boundingBox!.clone();
  plainRim.dispose();
  farGeo.dispose();
  nearGeo.dispose();
  const stones = new THREE.InstancedMesh(stoneGeo, stoneMaterial(), 16);
  stones.name = 'pond-stones';
  const nearPond = cameraWithin(POND.x, 0, POND.z, 3.2);
  stones.onBeforeRender = (_r, _s, camera, geometry) => {
    const near = nearPond(camera);
    geometry.drawRange.start = near ? farCount : 0;
    geometry.drawRange.count = near ? allCount - farCount : farCount;
  };
  stones.geometry.setDrawRange(0, farCount);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2 + rand() * 0.2;
    const sc = 0.08 + rand() * 0.07;
    const x = POND.x + Math.cos(a) * (POND.rx + 0.03);
    const z = POND.z + Math.sin(a) * (POND.rz + 0.03);
    m4.compose(
      new THREE.Vector3(x, groundHeight(x, z) + 0.02, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * 6, 0)),
      new THREE.Vector3(sc * 1.3, sc * 0.55, sc),
    );
    stones.setMatrixAt(i, m4);
  }
  stones.instanceMatrix.needsUpdate = true;
  stones.castShadow = true;
  kitShadow(stones);
  // (b4 r2) little stones: their shadows only show close up ("Show me where" at the pond) — from Home's distance they
  // were 2.6k of a phone's shadow-map triangles for a few pixels each
  // (b4 r3) and near the pond they cast from the light level: a small stone's shadow needs no more
  let s0 = 0;
  let c0 = 0;
  stones.onBeforeShadow = (_r, _s, camera, _sc, geometry) => {
    s0 = geometry.drawRange.start;
    c0 = geometry.drawRange.count;
    geometry.drawRange.start = 0;
    geometry.drawRange.count = nearPond(camera) ? farCount : 0;
  };
  stones.onAfterShadow = (_r, _s, _c, _sc, geometry) => {
    geometry.drawRange.start = s0;
    geometry.drawRange.count = c0;
  };
  g.add(stones);
  // lily pads: a deep rim and a fresh middle (kit vertex colour); the reeds' place in the trip list
  const padLight = new THREE.Color('#86cc5e');
  const padDeep = new THREE.Color('#4a9440');
  const pc = new THREE.Color();
  for (let i = 0; i < 4; i += 1) {
    const r = 0.11 + rand() * 0.05;
    const padGeo = new THREE.CircleGeometry(r, 20, 0.3, Math.PI * 2 - 0.6);
    paintGeo(padGeo, (p) => pc.copy(padLight).lerp(padDeep, THREE.MathUtils.smoothstep(Math.hypot(p.x, p.y), r * 0.35, r)));
    surface(padGeo);
    const pad = new THREE.Mesh(padGeo, kit);
    pad.name = 'lily-pad';
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = rand() * 6;
    pad.position.set(POND.x + (rand() - 0.5) * 0.9, -0.025, POND.z + (rand() - 0.5) * 0.55);
    g.add(pad);
    if (i === 1) {
      // a pink water lily: six petals, white at the tips, round a gold heart (one kit mesh with its ink)
      const lotus = new THREE.Group();
      lotus.name = 'lotus';
      const petals: THREE.BufferGeometry[] = [];
      const pink = new THREE.Color('#ff9fc0');
      const tipC = new THREE.Color('#fff2f6');
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2;
        const pg = new THREE.SphereGeometry(0.035, 10, 8);
        pg.deleteAttribute('uv');
        pg.scale(0.6, 1.2, 0.4);
        paintGeo(pg, (p) => pc.copy(pink).lerp(tipC, THREE.MathUtils.smoothstep(p.y, 0.0, 0.04)));
        pg.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * 0.03, 0.03, Math.sin(a) * 0.03), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5)), new THREE.Vector3(1, 1, 1)));
        petals.push(surface(pg.toNonIndexed()));
        pg.dispose();
      }
      const heart = new THREE.SphereGeometry(0.018, 8, 6).translate(0, 0.03, 0);
      heart.deleteAttribute('uv');
      paintGeo(heart, () => pc.set('#ffd23f'));
      petals.push(surface(heart.toNonIndexed()));
      const merged = mergeKit(petals);
      lotus.add(new THREE.Mesh(mergeKit([merged, inkShell(merged, inkOf('#e0608c', 0.85), { width: INK.small * 0.8 })]), kit));
      lotus.position.copy(pad.position).add(new THREE.Vector3(0, 0.01, 0));
      g.add(lotus);
    }
  }
  // reeds: cattails (a brown head with a pale spike) on a stalk with two blades; each a group of two kit meshes
  const reedLight = new THREE.Color('#7fbf54');
  const reedDeep = new THREE.Color('#3f7a32');
  const head = new THREE.Color('#7a4e2c');
  const headDeep = new THREE.Color('#5b3720');
  const extra = seededRandom(131);
  for (let i = 0; i < 4; i += 1) {
    const reed = new THREE.Group();
    const h = 0.35 + rand() * 0.2;
    const stalkParts: THREE.BufferGeometry[] = [];
    const sg = new THREE.CylinderGeometry(0.008, 0.012, h, 5).translate(0, h / 2, 0);
    sg.deleteAttribute('uv');
    stalkParts.push(sg.toNonIndexed());
    sg.dispose();
    // two long blades leaning out from the foot
    for (const side of [-1, 1]) {
      const bl = h * (0.55 + extra() * 0.3);
      const blade = new THREE.BufferGeometry();
      const lean = side * (0.05 + extra() * 0.05);
      blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, lean, bl, 0.004, -0.012, 0, 0, lean, bl, 0.004, 0.012, 0, 0], 3));
      blade.rotateY(side * 0.9 + extra());
      blade.computeVertexNormals();
      stalkParts.push(blade);
    }
    const stalkGeo = mergeKit(stalkParts.map((x) => { for (const n of Object.keys(x.attributes)) if (n !== 'position' && n !== 'normal') x.deleteAttribute(n); return x; }));
    paintGeo(stalkGeo, (p) => pc.copy(reedDeep).lerp(reedLight, THREE.MathUtils.smoothstep(p.y, 0, h * 0.8)));
    surface(stalkGeo);
    const stalk = new THREE.Mesh(stalkGeo, kit);
    stalk.name = 'reed';
    const tipGeo = new THREE.CapsuleGeometry(0.022, 0.08, 4, 8);
    tipGeo.deleteAttribute('uv');
    const spike = new THREE.CylinderGeometry(0.002, 0.004, 0.05, 4).translate(0, 0.085, 0);
    spike.deleteAttribute('uv');
    const tg = mergeKit([tipGeo.toNonIndexed(), spike.toNonIndexed()]);
    paintGeo(tg, (p) => pc.copy(headDeep).lerp(head, THREE.MathUtils.smoothstep(p.y, -0.05, 0.04)).lerp(new THREE.Color('#d8c9a0'), THREE.MathUtils.smoothstep(p.y, 0.06, 0.07)));
    surface(tg);
    const tip = new THREE.Mesh(tg, kit);
    tip.name = 'cattail';
    tip.position.y = h - 0.02;
    inked(tip, inkOf(headDeep), { width: INK.small });
    reed.add(stalk, tip);
    const a = Math.PI * 0.9 + i * 0.22;
    reed.position.set(POND.x + Math.cos(a) * POND.rx * 0.95, -0.04, POND.z + Math.sin(a) * POND.rz * 0.95);
    reed.rotation.z = (rand() - 0.5) * 0.25;
    g.add(reed);
  }
  return g;
}

/** Vertex-colour any geometry by position (and normal): kit paint without the props' attribute reset. */
function paintGeo(geo: THREE.BufferGeometry, fn: (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color): THREE.BufferGeometry {
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const out = new Float32Array(pos.count * 3);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    const c = fn(p.fromBufferAttribute(pos, i), n.fromBufferAttribute(nor, i));
    out.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return geo;
}

/** The stepping stones up the path: flat-topped sandstone slabs (kit rocks) with a soft, warm sticker line (lighter than the props': stones sit in the path, not over it). */
export function buildPathStones() {
  const g = new THREE.Group();
  const SAND = ['#efe2c8', '#e6d6b8', '#f3e8d2'].map((c) => new THREE.Color(c));
  // (b4 r3, world: rocks up close) a smooth, worn slab with crisp cut edges, painted per vertex, the stone grain up close
  const raw = rockGeometry(8, { detail: 2, cuts: 7, depth: [0.7, 0.92], flatTop: 0.62, wobble: 0.06, smooth: 38 });
  raw.scale(1, 0.45, 1);
  const geo = paintStone(reshadeStone(raw, 38), { strata: SAND, band: 0.6, shadeBelow: -0.1, jitter: 0.035, seed: 8, bleach: 0, smooth: true, creaseMoss: 0.5, moss: 0.12, mossColor: '#9fbf6a' });
  const stones = new THREE.InstancedMesh(mergeKit([surface(geo), inkShell(geo, '#a08661', { width: INK.small * 0.85 })]), stoneMaterial(), 6);
  stones.name = 'path-stones';
  const rand = seededRandom(8);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 6; i += 1) {
    const z = 1.05 + i * 0.4;
    const x = pathX(z) + (rand() - 0.5) * 0.06;
    const r = 0.15 + rand() * 0.04;
    m4.compose(
      new THREE.Vector3(x, groundHeight(x, z) + 0.012, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * 3, 0)),
      new THREE.Vector3(r * 1.15, r * 0.55, r * 0.9),
    );
    stones.setMatrixAt(i, m4);
  }
  stones.instanceMatrix.needsUpdate = true;
  stones.receiveShadow = true;
  g.add(stones);
  return g;
}

let glowTex: THREE.CanvasTexture | null = null;

export interface Lantern {
  group: THREE.Group;
  glow: THREE.Sprite;
  pane: THREE.MeshStandardMaterial;
}

/** A smooth lathe from [radius, y] pairs (bottom → top). */
const lathe = (pts: readonly (readonly [number, number])[], segments: number) =>
  new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segments);

/** A tube along points (smooth Catmull-Rom). */
const tube = (pts: readonly (readonly [number, number, number])[], radius: number, tubular: number, radial: number) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))), tubular, radius, radial);

const LANTERN_WOOD = '#8a5a36';
const LANTERN_IRON = '#33574a';
const KIT_GOLD = '#ffd23f';

/**
 * A garden lantern in the vinyl-toy kit: a turned wooden post on a rounded plinth, a chunky iron shepherd's crook
 * with a little scroll, and a round glass lantern (a barrel of glowing glass in a six-bar cage, a domed roof with a
 * rolled lip, gold finial and drop). Everything but the glass is vertex-coloured kit, so static batching folds it
 * into the kit draw (the bushes', the bench's, the mailbox's); the glass keeps its own glowing material (the
 * director brightens it at night) and the glow sprite. Footprint as before: the crook reaches 0.18 out, the roof's
 * lip 0.085 past that (the walk map's 0.27), and nothing stands taller than 0.81.
 */
export function buildLantern(x: number, z: number): Lantern {
  if (!glowTex) glowTex = radialTexture('rgba(255,214,140,0.95)', 'rgba(255,190,110,0)');
  const g = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];
  const foot = new THREE.Color('#744a2b');
  const wood = new THREE.Color(LANTERN_WOOD);
  const c = new THREE.Color();
  // turned post: a rounded plinth, a gently tapering shaft, a collar and a domed cap (the plinth is darker)
  const post = lathe(
    [
      [0, -0.012], [0.079, -0.012], [0.082, 0.008], [0.072, 0.027], [0.05, 0.042], [0.04, 0.058],
      [0.036, 0.3], [0.03, 0.66], [0.031, 0.7], [0.038, 0.706], [0.039, 0.724], [0.03, 0.732],
      [0.026, 0.752], [0.016, 0.773], [0, 0.779],
    ],
    10,
  );
  parts.push(paint(post, (p) => c.copy(foot).lerp(wood, THREE.MathUtils.smoothstep(p.y, 0.03, 0.06))));
  // the crook out to the lantern, and a scroll bracing it
  const hx = 0.18;
  parts.push(paint(tube([[0, 0.722, 0], [0.012, 0.77, 0], [0.05, 0.795, 0], [0.11, 0.799, 0], [0.16, 0.792, 0], [hx, 0.781, 0]], 0.0115, 16, 6), LANTERN_IRON));
  parts.push(paint(tube([[0.02, 0.64, 0], [0.05, 0.665, 0], [0.074, 0.705, 0], [0.072, 0.738, 0], [0.056, 0.75, 0], [0.044, 0.738, 0], [0.05, 0.726, 0]], 0.0055, 12, 4), LANTERN_IRON));
  // hanging ring, roof, rims, cage, bottom dish
  parts.push(paint(new THREE.TorusGeometry(0.011, 0.0035, 4, 8).translate(hx, 0.774, 0), LANTERN_IRON));
  parts.push(paint(new THREE.SphereGeometry(0.015, 8, 6).translate(hx, 0.752, 0), KIT_GOLD));
  const roof = lathe(
    [[0.047, 0.656], [0.079, 0.66], [0.0855, 0.665], [0.084, 0.672], [0.07, 0.682], [0.052, 0.697], [0.034, 0.711], [0.019, 0.724], [0.009, 0.732], [0.009, 0.742], [0, 0.744]],
    12,
  );
  parts.push(paint(roof.translate(hx, 0, 0), LANTERN_IRON));
  for (const [y, r] of [[0.651, 0.05], [0.551, 0.05]] as const) parts.push(paint(new THREE.TorusGeometry(r, 0.0075, 4, 16).rotateX(Math.PI / 2).translate(hx, y, 0), LANTERN_IRON));
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const ring = (r: number, y: number) => [hx + Math.cos(a) * r, y, Math.sin(a) * r] as const;
    parts.push(paint(tube([ring(0.049, 0.552), ring(0.0565, 0.572), ring(0.0605, 0.6), ring(0.0565, 0.628), ring(0.049, 0.65)], 0.0052, 5, 4), LANTERN_IRON));
  }
  const dish = lathe([[0, 0.509], [0.014, 0.511], [0.032, 0.518], [0.047, 0.528], [0.056, 0.539], [0.057, 0.547], [0.048, 0.554], [0, 0.554]], 12);
  parts.push(paint(dish.translate(hx, 0, 0), LANTERN_IRON));
  parts.push(paint(new THREE.SphereGeometry(0.012, 8, 5).translate(hx, 0.5, 0), KIT_GOLD));
  // sticker ink (world kit): one shell over the post, crook, roof, cage and dish
  const lanternInk = inkShell(mergeKit(parts.map((x) => x.clone())), inkOf(LANTERN_IRON, 0.8), { width: INK.small });
  const kit = new THREE.Mesh(mergeKit([...parts, lanternInk]), kitMaterial());
  lanternInk.dispose();
  kit.castShadow = true;
  kitShadow(kit);
  kit.name = 'lantern';
  // the glowing glass: a little barrel
  const pane = std('#ffe9b8', 0.35, { emissive: '#ffbe5c', emissiveIntensity: 0.4 });
  const glass = new THREE.Mesh(lathe([[0, 0.549], [0.045, 0.551], [0.052, 0.566], [0.056, 0.6], [0.052, 0.634], [0.045, 0.649], [0, 0.651]], 12), pane);
  glass.position.x = hx;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  glow.position.set(hx, 0.6, 0);
  glow.scale.setScalar(0.42);
  g.add(kit, glass, glow);
  g.position.set(x, groundHeight(x, z), z);
  return { group: g, glow, pane };
}

/**
 * The old fence on the right rim (a trip place: "the old fence"): nine weathered pickets, each a little askew, one
 * snapped short, silver-brown wood with lichen spots and moss at the foot, on two sagging rails. Same pickets in the
 * same places as the picket fence it replaces (9 at r 3.05 from −0.15 rad, 0.105 apart: the plants, finds and bridges
 * keep clear of exactly these), one kit mesh with sticker ink.
 */
export function buildFence() {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.035, 0);
  shape.lineTo(0.035, 0);
  shape.lineTo(0.035, 0.3);
  shape.lineTo(0, 0.35);
  shape.lineTo(-0.035, 0.3);
  shape.closePath();
  const snapped = new THREE.Shape();
  snapped.moveTo(-0.035, 0);
  snapped.lineTo(0.035, 0);
  snapped.lineTo(0.035, 0.19);
  snapped.lineTo(0.012, 0.215);
  snapped.lineTo(0.0, 0.2);
  snapped.lineTo(-0.016, 0.228);
  snapped.lineTo(-0.035, 0.205);
  snapped.closePath();
  const WOOD = ['#a8957b', '#9a8770', '#b3a186'].map((c) => new THREE.Color(c));
  const GREY = new THREE.Color('#8b8478');
  const MOSS = new THREE.Color('#7da552');
  const LICHEN = new THREE.Color('#c9cf8a');
  const c = new THREE.Color();
  const rand = seededRandom(23);
  const n = 9;
  const arcStart = -0.15;
  const parts: THREE.BufferGeometry[] = [];
  const woodPaint = (k: number) => (p: THREE.Vector3) => {
    c.copy(WOOD[k % WOOD.length]!).lerp(GREY, 0.25 + 0.35 * noise3(p.x * 9, p.y * 7, p.z * 9, 23 + k));
    // grain streaks up the board, lichen spots, moss climbing the foot
    c.multiplyScalar(0.92 + 0.12 * noise3(p.x * 40, p.y * 3, p.z * 40, 5 + k));
    c.lerp(LICHEN, THREE.MathUtils.smoothstep(noise3(p.x * 22, p.y * 22, p.z * 22, 9 + k), 0.7, 0.78) * 0.7);
    c.lerp(MOSS, (1 - THREE.MathUtils.smoothstep(p.y, 0.0, 0.07 + 0.04 * noise3(p.x * 30, 0, p.z * 30, 3))) * 0.85);
    return c;
  };
  for (let i = 0; i < n; i += 1) {
    const a = arcStart + i * 0.105;
    const r = 3.05;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const board = new THREE.ExtrudeGeometry(i === 6 ? snapped : shape, { depth: 0.025, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 1 });
    board.deleteAttribute('uv');
    // each picket a little askew (one leaning more), turned to the rim as before
    const lean = (rand() - 0.5) * 0.09 + (i === 3 ? 0.1 : 0);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, groundHeight(x, z) - 0.02, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * 0.06, -a + Math.PI / 2, lean, 'YXZ')),
      new THREE.Vector3(1, 0.96 + rand() * 0.08, 1),
    );
    // (ExtrudeGeometry is already non-indexed: flattening it again only made three warn, D-117)
    const local = board.index ? board.toNonIndexed() : board;
    if (local !== board) board.dispose();
    local.computeVertexNormals();
    // paint in the board's own space (moss at its foot), then place it
    paintGeoLocal(local, woodPaint(i));
    local.applyMatrix4(m);
    parts.push(surface(local));
  }
  // two rails, sagging a touch between the pickets
  for (const y of [0.12, 0.24]) {
    for (let i = 0; i < n - 1; i += 1) {
      const a0 = arcStart + i * 0.105;
      const a1 = a0 + 0.105;
      const p0 = new THREE.Vector3(Math.cos(a0) * 3.02, 0, Math.sin(a0) * 3.02);
      const p1 = new THREE.Vector3(Math.cos(a1) * 3.02, 0, Math.sin(a1) * 3.02);
      p0.y = groundHeight(p0.x, p0.z) + y;
      p1.y = groundHeight(p1.x, p1.z) + y;
      const mid = p0.clone().lerp(p1, 0.5);
      mid.y -= 0.006 + rand() * 0.006;
      const rail = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, mid, p1), 4, 0.014, 5);
      rail.deleteAttribute('uv');
      const flat = rail.toNonIndexed();
      rail.dispose();
      paintGeoLocal(flat, (p) => c.copy(WOOD[(i + 1) % WOOD.length]!).lerp(GREY, 0.35 + 0.3 * noise3(p.x * 12, p.y * 12, p.z * 12, 31 + i)));
      parts.push(surface(flat));
    }
  }
  const merged = mergeKit(parts);
  for (const p of parts) p.dispose();
  const mesh = new THREE.Mesh(merged, kitMaterial());
  mesh.name = 'old-fence';
  mesh.castShadow = true;
  kitShadow(mesh);
  inked(mesh, inkOf('#6f604f', 0.9), { width: INK.small });
  g.add(mesh);
  return g;
}

/** Vertex-colour a geometry by position in its own space (non-indexed parts). */
function paintGeoLocal(geo: THREE.BufferGeometry, fn: (p: THREE.Vector3) => THREE.Color): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const out = new Float32Array(pos.count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    const col = fn(p.fromBufferAttribute(pos, i));
    out.set([col.r, col.g, col.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return geo;
}

export interface Cottage {
  group: THREE.Group;
  window: THREE.MeshStandardMaterial;
  chimneyTop: THREE.Vector3;
  /**
   * b10 (Mallow's house): the door's hinge (`COTTAGE_DOOR_HINGE`, a child of `group`, kept out of static batching):
   * turn it about y to open the door (0 shut, −COTTAGE_DOOR.open wide open, outward). It holds the leaf
   * (`cottage-door-leaf`: one kit draw, its ink in the same draw). Beside it in `group`, the doorway's warm glow
   * (`cottage-door-glow`, a sprite drawn only while the door is open and the house is lit), and the window's halo
   * (`cottage-window-glow`, drawn only while Mallow is inside).
   */
  door: THREE.Group;
  /** b10: just outside the round window's middle (world): a sleeping Mallow's "z"s rise from here (scene/houseWorld.ts). */
  windowAt: THREE.Vector3;
  /**
   * b11 (Mallow's house, a peek inside): the lid (`COTTAGE_LID`, a child of `group`, kept out of static batching): the
   * shingled roof (its ink in the same draw) with the chimney and the finial riding on it. At rest it sits exactly where
   * the roof always sat; the peek lifts it off like a toy's lid (scene/peekInside.ts).
   */
  lid: THREE.Group;
}

/** b10: the names the director finds the door's parts by (decor repaints rebuild the cottage, door and all). */
export const COTTAGE_DOOR_HINGE = 'cottage-door-hinge';
export const COTTAGE_DOOR_LEAF = 'cottage-door-leaf';
export const COTTAGE_DOOR_GLOW = 'cottage-door-glow';
export const COTTAGE_WINDOW_GLOW = 'cottage-window-glow';
/** b11: the lid's name (the peek finds it again after a decor repaint rebuilds the cottage). */
export const COTTAGE_LID = 'cottage-lid';

// ------------------------------------------------------------------ vertex-coloured kit pieces

/**
 * The kit material: the world kit's one shared material (world/kit.ts: vertex colour, the toon ramp, painterly noise,
 * sticker ink in the same draw), so static batching folds every still kit piece into one draw.
 */
const kitMaterial = () => worldKitMaterial();

type Painter = (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color;

/** Non-indexed, uv-free, normals kept, painted one colour (or per vertex by `color(p, n)`). */
function paint(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation | Painter): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const out = new Float32Array(pos.count * 3);
  const fixed = typeof color === 'function' ? null : new THREE.Color(color);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    const c = fixed ?? (color as Painter)(p.fromBufferAttribute(pos, i), n.fromBufferAttribute(nor, i));
    out.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return surface(g);
}

/** Rounded box, one corner segment (smooth normals round it off; 108 triangles). */
const rbox = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2, h / 2, d / 2) * 0.999);

/** Place a geometry facing outward on the cottage wall: `a` radians around from the door, at height y. */
function onWall(geo: THREE.BufferGeometry, a: number, y: number, out: number): THREE.BufferGeometry {
  const r = wallR(y) + out;
  return geo.rotateY(a).translate(Math.sin(a) * r, y, Math.cos(a) * r);
}

/** (b10: the wall stands 0.07 taller under a roof raised as much, so Mallow's taller door shows under the eaves) */
export const WALL_H = 0.85;
/** The round window's place on the wall: radians round from the door (b10: 0.66, from 0.62, beside the wider door). */
export const COTTAGE_WINDOW_A = 0.68;
/** The cottage wall's radius at height y: a gentle taper with a 6% belly. */
function wallR(y: number): number {
  const t = THREE.MathUtils.clamp(y / 0.75, 0, 1.05);
  return THREE.MathUtils.lerp(0.6, 0.55, t) * (1 + 0.06 * Math.sin(Math.PI * Math.min(1, t)));
}

/**
 * Island decor (world/decor.ts): the cottage's paint. CLASSIC_PAINT is the cottage as it has always been; a placed
 * paint rebuilds the cottage with its own walls, roof, door and trim (same shapes, so the walk map and the winter
 * roof cap still fit).
 */
export interface CottagePaint {
  plaster: string;
  warm: string;
  roof: readonly [string, string, string];
  underside: string;
  door: readonly [string, string];
  trim: string;
  /** (b11) A painted band round the wall's foot, its top edge in waves (the seaside paint), leaving the door clear. */
  band?: { color: string; crest: string; y0: number; y1: number; waves: number };
  /** (b11) Spots across the roof's lower two rows of shingles (the toadstool paint): their colour. */
  roofSpots?: string;
}

export const CLASSIC_PAINT: CottagePaint = {
  plaster: '#fff3dc',
  warm: '#f1dfc0',
  roof: ['#6f9be0', '#5f8bd8', '#6f9be0'],
  underside: '#3f62a8',
  door: ['#99633b', '#8a5732'],
  trim: '#b8854f',
};

/** Plaster wall (lathed, bellied) with soft colour variation. */
function cottageWall(look: CottagePaint = CLASSIC_PAINT): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i += 1) {
    const y = (i / 10) * WALL_H;
    pts.push(new THREE.Vector2(wallR(y), y));
  }
  const plaster = new THREE.Color(look.plaster);
  const warm = new THREE.Color(look.warm);
  const c = new THREE.Color();
  // (world kit: the eaves' shade under the roof and the lawn's at the foot are baked in, never the sun)
  return paint(new THREE.LatheGeometry(pts, 40), (p) =>
    c
      .copy(plaster)
      .lerp(warm, (noise3(p.x * 6, p.y * 6, p.z * 6, 41) - 0.35) * 0.5 + THREE.MathUtils.smoothstep(0.32, 0.12, p.y) * 0.25)
      .multiplyScalar(1 - 0.24 * THREE.MathUtils.smoothstep(p.y, 0.57, 0.85) - 0.12 * THREE.MathUtils.smoothstep(p.y, 0.14, 0.0)),
  );
}

/**
 * (b11) The seaside paint's band: a strip of paint a hair proud of the wall from `y0` up to a wavy top edge near `y1`,
 * all the way round except over the door (its doorway and trim stay as they are), a pale crest along the waves.
 */
function cottageBand(band: NonNullable<CottagePaint['band']>): THREE.BufferGeometry {
  const rows = 6;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= rows; i += 1) {
    const y = THREE.MathUtils.lerp(band.y0, band.y1, i / rows);
    pts.push(new THREE.Vector2(wallR(y) + 0.006, y));
  }
  // (lathe angle 0 faces +z, the door: leave its width and a little air either side)
  const gap = Math.asin(Math.min(0.95, (COTTAGE_DOOR.half + 0.07) / wallR(band.y1))) + 0.04;
  const g = new THREE.LatheGeometry(pts, 96, gap, Math.PI * 2 - gap * 2);
  g.deleteAttribute('uv');
  const pos = g.getAttribute('position');
  const amp = (band.y1 - band.y0) * 0.22;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = pos.getY(i);
    const t = (y - band.y0) / (band.y1 - band.y0);
    // the waves: the upper rows rise and fall round the wall, the lowest row stays on the footing
    const wave = Math.sin(Math.atan2(x, z) * band.waves) * amp * t;
    const r = wallR(y + wave) + 0.006;
    const k = r / Math.hypot(x, z);
    pos.setXYZ(i, x * k, y + wave, z * k);
  }
  g.computeVertexNormals();
  const body = new THREE.Color(band.color);
  const crest = new THREE.Color(band.crest);
  const rowH = (band.y1 - band.y0) / rows;
  const c = new THREE.Color();
  return paint(g, (p) => {
    // the crest: the top row of the band, wherever its wave has carried it
    const wave = Math.sin(Math.atan2(p.x, p.z) * band.waves) * amp;
    return c.copy(body).lerp(crest, p.y > band.y1 + wave - rowH * 0.9 ? 0.85 : 0);
  });
}

/**
 * (b11) The toadstool paint's spots: little flattened discs lying on the roof's lower two rows of shingles (in each
 * row's middle, where the tabs don't flare), clear of the chimney, low enough to stay under winter's snow cap. In
 * the cottage's frame, so they ride in its own batch.
 */
function roofSpots(color: string): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const chimney = Math.atan2(-0.28, -0.05);
  const slope = ROOF_R / ROOF_H;
  const rows: [number, number, number, number][] = [
    // [row, spots round, size, turn]
    [1, 7, 0.05, 0.2],
    [2, 10, 0.062, 0.55],
  ];
  for (const [row, n, size, turn] of rows) {
    const [top, bottom, , flare] = ROOF_ROWS[row]!;
    const u = 0.42;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2 + turn;
      const d = Math.atan2(Math.sin(a - chimney), Math.cos(a - chimney));
      if (Math.abs(d) < 0.45) continue;
      // (a little up or down the row, so they don't line up like buttons; on the cone's surface at that height)
      const y = THREE.MathUtils.lerp(top, bottom, u) + (i % 2 ? 0.012 : -0.01);
      const r = (ROOF_R * (ROOF_H / 2 - y)) / ROOF_H + flare * u * u + 0.006;
      const s = size * (0.85 + 0.3 * (((i * 7) % 5) / 5));
      const spot = new THREE.SphereGeometry(1, 10, 6).scale(s, s * 0.8, s * 0.22);
      const at = new THREE.Vector3(Math.sin(a) * r, ROOF_Y + y, Math.cos(a) * r);
      const normal = new THREE.Vector3(Math.sin(a), slope, Math.cos(a)).normalize();
      const o = new THREE.Object3D();
      o.position.copy(at);
      o.lookAt(at.clone().add(normal));
      o.updateMatrix();
      out.push(paint(spot.applyMatrix4(o.matrix), color));
    }
  }
  return out;
}

/** Stone footing: two staggered courses of rounded stones around the wall's foot. */
function cottageFooting(): THREE.BufferGeometry {
  const N = 14;
  const course = 0.07;
  const pts: THREE.Vector2[] = [new THREE.Vector2(wallR(0) + 0.008, -0.03)];
  for (let i = 0; i <= 6; i += 1) pts.push(new THREE.Vector2(wallR((i / 6) * course * 2) + 0.03, (i / 6) * course * 2));
  pts.push(new THREE.Vector2(wallR(course * 2 + 0.02), course * 2 + 0.02));
  const g = new THREE.LatheGeometry(pts, N * 4);
  const pos = g.getAttribute('position');
  const stones = ['#cfc5b3', '#bdb19c', '#d9cfbd', '#c4b7a2', '#b3a690'].map((h) => new THREE.Color(h));
  const mortar = new THREE.Color('#9d917e');
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const a = Math.atan2(x, z);
    const k = THREE.MathUtils.clamp(Math.floor(y / course), 0, 1);
    const ua = (a / (Math.PI * 2) + 1) * N + k * 0.5;
    const u = ua - Math.floor(ua);
    const v = THREE.MathUtils.clamp((y - k * course) / course, 0, 1);
    const inBand = y > 0.001 && y < course * 2 - 0.001;
    const bump = inBand ? Math.pow(Math.sin(Math.PI * u), 0.45) * Math.pow(Math.sin(Math.PI * v), 0.45) : 0;
    const rr = Math.hypot(x, z);
    const grow = inBand ? 0.012 * bump - 0.006 : 0;
    pos.setX(i, (x / rr) * (rr + grow));
    pos.setZ(i, (z / rr) * (rr + grow));
    c.copy(stones[(Math.floor(ua) * 3 + k * 7) % stones.length]!).lerp(mortar, inBand ? 1 - THREE.MathUtils.smoothstep(bump, 0.05, 0.45) : 0.3);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  smoothByPosition(g);
  return g.toNonIndexed();
}

const ROOF_R = 0.8;
const ROOF_H = 0.75;
/** The roof cone's middle above the cottage's foot (b10: 1.12, from 1.05: Mallow's taller door shows under the eaves). */
const ROOF_Y = 1.12;
/** Shingle rows, apex → eave: [top y, bottom y, tabs around, flare at the lower edge] in roof space. */
const ROOF_ROWS: [number, number, number, number][] = [
  [ROOF_H / 2, 0.11, 8, 0.022],
  [0.11, -0.14, 12, 0.04],
  [-0.14, -ROOF_H / 2, 16, 0.042],
];

/**
 * Three rows of scalloped shingles (alternating blues), each row's rounded tabs lapping over the one below.
 * Still a ConeGeometry of the old roof's radius and height, reshaped: the winter dressing finds the roof by
 * type and sizes its snow cap from those parameters (the top row stays inside the cap).
 */
function cottageRoof(look: CottagePaint = CLASSIC_PAINT, radial = 96): THREE.ConeGeometry {
  const rings: { y: number; flare: number; tab: number; row: number; under: boolean }[] = [];
  ROOF_ROWS.forEach(([top, bottom, , flare], row) => {
    const us = row === 0 ? [0, 0.35, 0.7, 0.88, 1] : [0, 0.4, 0.75, 0.9, 1];
    for (const u of us) {
      rings.push({
        y: THREE.MathUtils.lerp(top, bottom, u) + (row > 0 && u === 0 ? 0.03 : 0),
        flare: flare * u * u,
        tab: u >= 1 ? 1 : u >= 0.88 ? 0.35 : 0,
        row,
        under: row > 0 && u === 0,
      });
    }
  });
  const steps = rings.length - 1;
  const g = new THREE.ConeGeometry(ROOF_R, ROOF_H, radial, steps);
  g.deleteAttribute('uv');
  const pos = g.getAttribute('position');
  const col = new Float32Array(pos.count * 3);
  const rows = look.roof.map((h) => new THREE.Color(h));
  const underside = new THREE.Color(look.underside);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const idx = THREE.MathUtils.clamp(Math.round(((ROOF_H / 2 - pos.getY(i)) / ROOF_H) * steps), 0, steps);
    const nominal = (idx / steps) * ROOF_R;
    const onSide = nominal > 1e-6 && Math.hypot(x, z) > nominal * 0.5;
    const ring = rings[idx]!;
    const a = Math.atan2(x, z);
    const tabs = ROOF_ROWS[ring.row]![2];
    const ph = (a / (Math.PI * 2) + 1) * tabs + ring.row * 0.5;
    const f = ph - Math.floor(ph);
    const round = Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2));
    const y = ring.y - 0.03 * ring.tab * round;
    const r = onSide ? (ROOF_R * (ROOF_H / 2 - ring.y)) / ROOF_H + ring.flare + 0.008 * ring.tab * round : 0;
    pos.setXYZ(i, Math.sin(a) * r, onSide ? y : idx === steps ? y + 0.05 : y, Math.cos(a) * r);
    if (ring.under || (idx === steps && !onSide)) c.copy(underside);
    else c.copy(rows[ring.row]!).multiplyScalar(0.9 + 0.1 * (ring.tab ? round : 1));
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  smoothByPosition(g);
  return g;
}

/**
 * b10 (Mallow's house): Mallow's round-topped door — a dark doorway, a wooden arch trim and a doorstep on the wall
 * (`frame`), and a leaf of five rounded planks with two iron straps and a brass knob (`leaf`), hinged on its left as
 * you face it so it swings outward. Every part is in the cottage's frame; the leaf's hinge line is `hinge` (x, z).
 * It was 0.3 wide and 0.46 tall (less than half of Mallow); now 0.4 by 0.55 in the cottage's frame, on a cottage 1.5
 * times the size (layout.ts COTTAGE_DOOR, COTTAGE_SCALE).
 */
function cottageDoor(look: CottagePaint = CLASSIC_PAINT): { frame: THREE.BufferGeometry[]; trim: THREE.BufferGeometry[]; leaf: THREE.BufferGeometry[]; hinge: { x: number; z: number } } {
  const { half: archR, bottom, spring: springY } = COTTAGE_DOOR;
  const archAt = (x: number, R: number) => springY + Math.sqrt(Math.max(0, R * R - x * x));
  const frame: THREE.BufferGeometry[] = [];
  const trim: THREE.BufferGeometry[] = [];
  const leaf: THREE.BufferGeometry[] = [];
  // the doorway: a dark recess bent to the wall (what shows while the leaf stands open)
  const recess = new THREE.PlaneGeometry(archR * 2, COTTAGE_DOOR.top - bottom + 0.02, 14, 12);
  const rp = recess.getAttribute('position');
  for (let i = 0; i < rp.count; i += 1) {
    const x = rp.getX(i);
    const y = Math.min(bottom + rp.getY(i) + (COTTAGE_DOOR.top - bottom + 0.02) / 2, archAt(x, archR));
    const r = wallR(y) + 0.004;
    const a = Math.asin(x / r);
    rp.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r);
  }
  recess.computeVertexNormals();
  frame.push(paint(recess, (p) => new THREE.Color('#3a2416').lerp(new THREE.Color('#57361f'), THREE.MathUtils.smoothstep(p.y, bottom, COTTAGE_DOOR.top) * 0.6)));
  // the leaf: five planks, each up to the round top
  const rand = seededRandom(11);
  const planks = 5;
  const pw = (archR * 2) / planks;
  for (let k = 0; k < planks; k += 1) {
    const x = -archR + pw * (k + 0.5);
    const top = archAt(x, archR - 0.012);
    const h = top - bottom;
    const y = bottom + h / 2;
    const plank = rbox(pw - 0.008, h, 0.03, 0.011);
    const a = Math.asin(x / wallR(y));
    leaf.push(paint(onWall(plank, a, y, 0.014), new THREE.Color(k % 2 ? look.door[1] : look.door[0]).offsetHSL(0, 0, (rand() - 0.5) * 0.03)));
  }
  // iron straps from the hinge side, and the knob on the free side
  for (const y of [0.15, 0.43]) leaf.push(paint(onWall(rbox(0.25, 0.024, 0.012, 0.005), Math.asin(-0.06 / wallR(y)), y, 0.034), '#3b3431'));
  leaf.push(paint(onWall(new THREE.SphereGeometry(0.022, 8, 6), Math.asin(0.125 / wallR(0.3)), 0.3, 0.042), '#ffd23f'));
  // the arch trim round the doorway
  const pts: THREE.Vector3[] = [];
  const outline: [number, number][] = [[-archR, bottom]];
  for (let i = 0; i <= 14; i += 1) {
    const t = Math.PI - (i / 14) * Math.PI;
    outline.push([Math.cos(t) * archR, springY + Math.sin(t) * archR]);
  }
  outline.push([archR, bottom]);
  for (const [x, y] of outline) {
    const r = wallR(y) + 0.012;
    const a = Math.asin(x / r);
    pts.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r));
  }
  trim.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 36, 0.019, 5), look.trim));
  // the doorstep, wide enough for Mallow
  const R = COTTAGE_DOOR.step;
  const step = new THREE.LatheGeometry([new THREE.Vector2(0, 0.05), new THREE.Vector2(R - 0.03, 0.05), new THREE.Vector2(R - 0.006, 0.036), new THREE.Vector2(R, 0.0)], 22);
  step.scale(1, 1, 0.72);
  step.translate(0, -0.005, wallR(0) + 0.1);
  trim.push(paint(step, '#e3d6bd'));
  // the hinge: the leaf's left edge, half way up (the bellied wall is about this far out there)
  const ya = 0.3;
  const ra = wallR(ya) + 0.014;
  const ah = Math.asin(-archR / wallR(ya));
  return { frame, trim, leaf, hinge: { x: Math.sin(ah) * ra, z: Math.cos(ah) * ra } };
}

/** Round window (the glass is the director's glowing pane) with a frame, cross bars and a flower box. */
function cottageWindow(parts: THREE.BufferGeometry[], glass: THREE.MeshStandardMaterial): THREE.Mesh {
  // (b10: a little further round from the wider door; it was 0.62)
  const a = COTTAGE_WINDOW_A;
  const y = 0.52;
  const pane = new THREE.Mesh(onWall(new THREE.CircleGeometry(0.1, 28), a, y, 0.008), glass);
  parts.push(paint(onWall(new THREE.TorusGeometry(0.1, 0.019, 6, 24), a, y, 0.012), '#8a5a36'));
  parts.push(paint(onWall(rbox(0.19, 0.016, 0.012, 0.005), a, y, 0.016), '#8a5a36'));
  parts.push(paint(onWall(rbox(0.016, 0.19, 0.012, 0.005), a, y, 0.016), '#8a5a36'));
  // flower box under the sill, with five puffy flowers and a few leaves
  parts.push(paint(onWall(rbox(0.25, 0.055, 0.075, 0.014), a, 0.4, 0.04), '#9a6a3f'));
  const rand = seededRandom(3);
  const colors = ['#ff8fb0', '#ffe27a', '#ffffff', '#c9b3f2'];
  for (let i = 0; i < 4; i += 1) {
    const da = (i - 1.5) * 0.095;
    const hy = 0.445 + rand() * 0.03;
    const tilt = -0.5 + (rand() - 0.5) * 0.3;
    const head = puffyFlowerGeometry(0.032, 0.009, 5, 0.56, 5, 2);
    head.rotateX(tilt);
    parts.push(paint(onWall(head, a + da, hy, 0.06), colors[i]!));
    const eye = new THREE.SphereGeometry(0.011, 6, 4);
    eye.scale(1, 1, 0.6);
    eye.translate(0, 0, 0.008).rotateX(tilt);
    parts.push(paint(onWall(eye, a + da, hy, 0.06), '#ffd23f'));
    if (i % 2 === 0) {
      const leaf = new THREE.SphereGeometry(0.026, 6, 4);
      leaf.scale(1.1, 0.5, 0.7);
      parts.push(paint(onWall(leaf, a + da + 0.04, 0.43, 0.06), '#5fae4e'));
    }
  }
  return pane;
}

/**
 * Behind the cottage: a banded rain barrel (staves, two iron hoops, water at the top) and a woodpile of four round logs
 * with pale cut ends, against the back wall (local −z, opposite the door), within the doorstep's reach.
 */
function cottageBack(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const c = new THREE.Color();
  const STAVE = new THREE.Color('#9a6a3f');
  const STAVE_D = new THREE.Color('#7a5030');
  // the barrel: a gently bellied lathe, staves by angle, hoops darker
  const bx = 0.26;
  const bz = -0.69;
  const barrel = lathe([[0, 0], [0.078, 0], [0.088, 0.04], [0.094, 0.1], [0.092, 0.16], [0.084, 0.2], [0.08, 0.205], [0, 0.205]], 14);
  out.push(
    paint(barrel.translate(bx, 0, bz), (p) => {
      const a = Math.atan2(p.z - bz, p.x - bx);
      const stave = Math.floor(((a / (Math.PI * 2)) + 1) * 14) % 2;
      const hoop = Math.abs(p.y - 0.05) < 0.012 || Math.abs(p.y - 0.165) < 0.012;
      return hoop ? c.set('#4a3f3a') : c.copy(stave ? STAVE : STAVE_D).multiplyScalar(THREE.MathUtils.lerp(0.75, 1, THREE.MathUtils.smoothstep(p.y, 0, 0.06)));
    }),
  );
  out.push(paint(new THREE.CircleGeometry(0.074, 14).rotateX(-Math.PI / 2).translate(bx, 0.198, bz), '#5f9fc4'));
  // the woodpile: four logs, ends to the side
  const LOG = new THREE.Color('#8a5a36');
  const CUT = new THREE.Color('#e6c99a');
  for (const [x, y, z, r] of [[-0.3, 0.035, -0.66, 0.035], [-0.22, 0.035, -0.68, 0.035], [-0.26, 0.095, -0.67, 0.034], [-0.38, 0.034, -0.62, 0.033]] as const) {
    const log = new THREE.CylinderGeometry(r, r, 0.2, 9);
    log.rotateZ(Math.PI / 2).rotateY(0.45);
    out.push(paint(log.translate(x, y, z), (p, n) => (Math.abs(n.x * Math.cos(0.45) - n.z * Math.sin(0.45)) > 0.7 ? c.copy(CUT) : c.copy(LOG).offsetHSL(0, 0, (noise3(p.x * 30, p.y * 30, p.z * 30, 9) - 0.5) * 0.08))));
  }
  return out;
}

let doorGlowTex: THREE.DataTexture | null = null;
/**
 * b10: the doorway's soft glow, an oval that fades out from its middle (worked out in code, no canvas: the cottage is
 * built in tests too). One shared texture.
 */
function doorGlowTexture(): THREE.DataTexture {
  if (doorGlowTex) return doorGlowTex;
  const N = 32;
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      const d = Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5) * 2;
      const a = Math.round(255 * Math.pow(Math.max(0, 1 - d), 1.6));
      data.set([255, 255, 255, a], (y * N + x) * 4);
    }
  }
  doorGlowTex = new THREE.DataTexture(data, N, N);
  doorGlowTex.magFilter = THREE.LinearFilter;
  doorGlowTex.minFilter = THREE.LinearFilter;
  doorGlowTex.needsUpdate = true;
  return doorGlowTex;
}

/** The cottage (`look`, `windowMat`: island decor repaints it and keeps the director's glowing window — world/decor.ts). */
export function buildCottage(look: CottagePaint = CLASSIC_PAINT, windowMat = std('#ffe9b0', 0.4, { emissive: '#ffb84a', emissiveIntensity: 0.15 })): Cottage {
  const g = new THREE.Group();
  const kit = kitMaterial();
  const wall = cottageWall(look);
  const footing = cottageFooting();
  const parts: THREE.BufferGeometry[] = [wall, footing];
  const door = cottageDoor(look);
  parts.push(...door.frame, ...door.trim);
  // (b11) the decor sets' paints: the seaside band of waves, the toadstool's spotted roof
  if (look.band) parts.push(cottageBand(look.band));
  if (look.roofSpots) parts.push(...roofSpots(look.roofSpots));
  const pane = cottageWindow(parts, windowMat);
  // brick chimney with a darker cap, and a little finial on the roof's tip (b11: they ride on the lid, in the roof's
  // own frame, so the peek lifts them off with it)
  const chimney = new THREE.CylinderGeometry(0.07, 0.08, 0.35, 12, 6);
  const brick = [new THREE.Color('#cf8061'), new THREE.Color('#bb6c4f')];
  const chim = paint(chimney.translate(-0.28, 0.2, -0.05), (p) => brick[Math.floor((p.y - 0.025) / 0.058) % 2 === 0 ? 0 : 1]!);
  const chimCap = paint(rbox(0.19, 0.05, 0.19, 0.02).translate(-0.28, 0.37, -0.05), '#94503c');
  const finial = paint(new THREE.SphereGeometry(0.032, 10, 6).translate(0, ROOF_H / 2 + 0.012, 0), '#ffd23f');
  // behind the cottage (a trip place): a rain barrel under the eaves and a little woodpile, against the back wall and
  // inside the cottage's footprint (the doorstep reaches further: the walk map and the finds keep their room)
  const back = cottageBack();
  parts.push(...back);
  // sticker ink (world kit): the walls and footing, the chimney, the door's trim and step (the leaf has its own)
  const ink = inkOf(look.door[1], 0.95);
  const shellOf = (list: THREE.BufferGeometry[], c: THREE.Color, w: number) => {
    const merged = mergeKit(list.map((x) => x.clone()));
    const sh = inkShell(merged, c, { width: w });
    merged.dispose();
    return sh;
  };
  const shells = [shellOf([wall, footing], ink, INK.big), shellOf(door.trim, inkOf(look.door[0]), INK.small), shellOf(back, inkOf('#7a5235'), INK.small)];
  const body = new THREE.Mesh(mergeKit(parts), kit);
  body.castShadow = true;
  body.receiveShadow = true;
  kitShadow(body);
  // (the shells ride in the kit's non-casting ink batch)
  const bodyInk = new THREE.Mesh(mergeKit(shells), kitInkMaterial());
  for (const sh of shells) sh.dispose();
  bodyInk.name = 'cottage-ink';
  bodyInk.userData.kitInk = true;
  // b11 (Mallow's house, a peek inside): the lid — the roof, the chimney and the finial — is its own group, kept out of
  // static batching so the peek can lift it off (scene/peekInside.ts); at rest it sits exactly where the roof always sat.
  // Two draws: the roof (72 around: three to nine segments a shingle tab; world batch 4 trimmed it from 96) with its
  // sticker ink in the same geometry (the shell from a half-resolution roof: the scalloped eaves keep three segments a
  // tab, the line costs half), still a ConeGeometry of the old radius and height (the winter dressing finds the roof by
  // type and sizes its snow cap from those parameters); and the chimney and finial with their ink.
  const lid = new THREE.Group();
  lid.name = COTTAGE_LID;
  lid.userData.dynamic = true;
  lid.position.y = ROOF_Y;
  const roofGeo = cottageRoof(look, 72);
  const roofParts = mergeKit([surface(roofGeo.clone()), inkShell(cottageRoof(look, 48), inkOf(look.underside, 1.1), { width: INK.big })]);
  roofGeo.setIndex(null);
  roofGeo.clearGroups();
  for (const name of Object.keys(roofGeo.attributes)) roofGeo.deleteAttribute(name);
  for (const [name, attr] of Object.entries(roofParts.attributes)) roofGeo.setAttribute(name, attr);
  roofGeo.computeBoundingSphere();
  const roof = new THREE.Mesh(roofGeo, kit);
  roof.name = 'roof';
  roof.castShadow = true;
  roof.receiveShadow = true;
  kitShadow(roof);
  const chimSurface = mergeKit([chim, chimCap, finial]);
  const chimInk = inkShell(chimSurface, inkOf('#94503c'), { width: INK.prop });
  const chimMesh = new THREE.Mesh(mergeKit([chimSurface, chimInk]), kit);
  chimSurface.dispose();
  chimInk.dispose();
  chimMesh.name = 'chimney';
  chimMesh.castShadow = true;
  chimMesh.receiveShadow = true;
  kitShadow(chimMesh);
  lid.add(roof, chimMesh);
  // b10: the door's leaf on its hinge (dynamic: batching leaves it whole, so it can swing). One draw: the planks, straps
  // and knob with their ink shell in the same geometry (the shadow pass skips the shell: kit.ts kitDepthMaterial).
  const hinge = new THREE.Group();
  hinge.name = COTTAGE_DOOR_HINGE;
  hinge.userData.dynamic = true;
  hinge.position.set(door.hinge.x, 0, door.hinge.z);
  const leafSurface = mergeKit(door.leaf);
  const leafInk = inkShell(leafSurface, inkOf(look.door[0]), { width: INK.small });
  const leaf = new THREE.Mesh(mergeKit([leafSurface, leafInk]).translate(-door.hinge.x, 0, -door.hinge.z), kit);
  leafSurface.dispose();
  leafInk.dispose();
  for (const p of door.leaf) p.dispose();
  leaf.name = COTTAGE_DOOR_LEAF;
  leaf.castShadow = true;
  leaf.receiveShadow = true;
  kitShadow(leaf);
  // the doorway's warm light while the door stands open in a lit house (the director sets its opacity; 0: not drawn)
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: doorGlowTexture(), color: '#ffc77a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  glow.name = COTTAGE_DOOR_GLOW;
  glow.visible = false;
  const midY = (COTTAGE_DOOR.bottom + COTTAGE_DOOR.top) / 2;
  // (b11: about the doorway's own size — it spilled well past the frame onto the wall and the step)
  glow.scale.set(COTTAGE_DOOR.half * 2.4, (COTTAGE_DOOR.top - COTTAGE_DOOR.bottom) * 1.25, 1);
  hinge.add(leaf);
  // (b11: the ink is the body's sibling, never its child: with the roof on the lid, a repaint's frames may be the only
  // other kit piece the body batches with, and a batched mesh leaves the group with its children)
  g.add(body, bodyInk, lid, pane, hinge);
  // (the glow stays put in the doorway while the leaf turns: a sibling of the hinge, positioned in the cottage's frame)
  glow.position.set(0, midY, wallR(midY) + 0.06);
  g.add(glow);
  // and the round window's warm halo while Mallow is inside (the director sets its opacity; 0: not drawn)
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: doorGlowTexture(), color: '#ffcf86', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  halo.name = COTTAGE_WINDOW_GLOW;
  halo.visible = false;
  const hr = wallR(0.52) + 0.05;
  halo.position.set(Math.sin(COTTAGE_WINDOW_A) * hr, 0.52, Math.cos(COTTAGE_WINDOW_A) * hr);
  halo.scale.setScalar(0.5);
  g.add(halo);
  g.position.set(HOUSE.x, groundHeight(HOUSE.x, HOUSE.z), HOUSE.z);
  g.rotation.y = COTTAGE_YAW;
  g.scale.setScalar(COTTAGE_SCALE);
  g.updateMatrixWorld(true);
  const chimneyTop = new THREE.Vector3(-0.28, ROOF_Y + 0.42, -0.05).applyMatrix4(g.matrixWorld);
  const wr = wallR(0.52) + 0.06;
  const windowAt = new THREE.Vector3(Math.sin(COTTAGE_WINDOW_A) * wr, 0.56, Math.cos(COTTAGE_WINDOW_A) * wr).applyMatrix4(g.matrixWorld);
  return { group: g, window: windowMat, chimneyTop, door: hinge, windowAt, lid };
}

/** A soft extrusion: a generous rounded bevel all round, smooth-shaded (ExtrudeGeometry alone shades flat). */
function softExtrude(shape: THREE.Shape, depth: number, bevel: number, thickness = bevel, segments = 4, curves = 6): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: thickness, bevelSize: bevel, bevelSegments: segments, curveSegments: curves });
  g.deleteAttribute('uv');
  return smoothByPosition(g);
}

/** An arch (flat bottom with rounded corners, straight sides, a round top): half-width w, side height h, corner rc. */
function archShape(w: number, h: number, rc: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-w + rc, 0);
  s.lineTo(w - rc, 0);
  s.quadraticCurveTo(w, 0, w, rc);
  s.lineTo(w, h);
  s.absarc(0, h, w, 0, Math.PI, false);
  s.lineTo(-w, rc);
  s.quadraticCurveTo(-w, 0, -w + rc, 0);
  return s;
}

/** A rounded rectangle centred on the origin. */
function roundRect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = w / 2;
  const y = h / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r);
  s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r);
  s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}

/** The mailbox flag's pivot on the mailbox (local: +x is the door, +z the flag's side): `buildMailboxFlag` turns about it. */
export const MAILBOX_FLAG_PIVOT = { x: -0.035, y: 0.53, z: 0.047 + 0.02 + 0.006 } as const;

/**
 * A rural mailbox in the vinyl-toy kit: a chunky coral "loaf" (round top, rounded bottom corners, a soft bevel all
 * round) on a rounded post with a flared foot, a domed door with a gold knob on the front (+x, the walk map's door
 * side), and a raised flag with a rounded pennant. One kit draw. Footprint as before: within 0.17 of the post and
 * no taller than 0.64. `flag: false` leaves the flag off (only its pivot button stays) for a moving one
 * (`buildMailboxFlag`, world/mailboxFlag.ts).
 */
export function buildMailbox(x: number, z: number, { flag = true }: { flag?: boolean } = {}) {
  const parts: THREE.BufferGeometry[] = [];
  const dark = '#76492b';
  parts.push(paint(lathe([[0, -0.02], [0.056, -0.02], [0.054, -0.002], [0.045, 0.014], [0.034, 0.028], [0.029, 0.04]], 10), dark));
  parts.push(paint(rbox(0.052, 0.44, 0.052, 0.018).translate(0, 0.235, 0), '#8a5a36'));
  parts.push(paint(rbox(0.18, 0.024, 0.078, 0.01).translate(0, 0.456, 0), dark));
  // the body: an arch extruded along x, bottom resting on the bracket at 0.468
  const w = 0.047;
  const bevel = 0.02;
  const body = softExtrude(archShape(w, 0.05, 0.016), 0.2, bevel, 0.022, 4, 6);
  body.translate(0, 0, -0.1).rotateY(Math.PI / 2).translate(0, 0.468 + bevel, 0);
  parts.push(paint(body, '#ef7f6f'));
  // a domed door on the front face (x = 0.122), and its knob
  const door = softExtrude(archShape(0.03, 0.036, 0.01), 0.004, 0.006, 0.006, 2, 4);
  door.rotateY(Math.PI / 2).translate(0.127, 0.468 + bevel + 0.012, 0);
  parts.push(paint(door, '#d9604f'));
  parts.push(paint(new THREE.SphereGeometry(0.013, 10, 6).translate(0.148, 0.536, 0), KIT_GOLD));
  // the flag, raised: a pivot button, a rounded arm and a rounded pennant on the +z side
  const side = w + bevel;
  const P = MAILBOX_FLAG_PIVOT;
  parts.push(paint(new THREE.SphereGeometry(0.017, 10, 6).scale(1, 1, 0.55).translate(P.x, P.y, side + 0.006), '#c9a53a'));
  // sticker ink (world kit): the post and its foot, the bracket, the coral body and its door
  const boxInk = inkShell(mergeKit(parts.slice(0, 5).map((x) => x.clone())), inkOf('#b84a3e', 0.9), { width: INK.small });
  if (flag) parts.push(buildMailboxFlag().translate(P.x, P.y, P.z));
  const inkCount = boxInk.getAttribute('position').count;
  const mesh = new THREE.Mesh(mergeKit([...parts, boxInk]), kitMaterial());
  boxInk.dispose();
  mesh.castShadow = true;
  kitShadow(mesh);
  // (b4 r2) its ink shell comes last: the shadow pass draws the mailbox itself only
  shadowPass(mesh, { count: mesh.geometry.getAttribute('position').count - inkCount });
  mesh.position.set(x, groundHeight(x, z), z);
  mesh.rotation.y = -0.4;
  mesh.name = 'mailbox';
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

/**
 * The mailbox flag alone (a kit-painted geometry, raised): the rounded arm and pennant, with its pivot at the origin
 * so it can turn about z (down = −π/2, flat along the box toward its door). Same shapes and colours as the baked flag.
 */
export function buildMailboxFlag(): THREE.BufferGeometry {
  const parts = [paint(rbox(0.017, 0.11, 0.011, 0.0055).translate(0, 0.048, 0.006), KIT_GOLD)];
  const pennant = softExtrude(roundRect(0.068, 0.04, 0.013), 0.003, 0.004, 0.003, 2, 3);
  pennant.translate(0.031, 0.082, 0.003);
  parts.push(paint(pennant, KIT_GOLD));
  parts.push(inkShell(mergeKit(parts.map((x) => x.clone())), inkOf('#c9a53a', 0.8), { width: INK.small * 0.8 }));
  const geo = mergeKit(parts);
  for (const g of parts) g.dispose();
  return geo;
}

/** A garden bench: three rounded seat slats, a two-slat backrest, rounded legs and a stretcher. */
export function buildBench(x: number, z: number, rotY: number) {
  const parts: THREE.BufferGeometry[] = [];
  const rand = seededRandom(17);
  const wood = () => new THREE.Color('#c48c55').offsetHSL(0, 0, (rand() - 0.5) * 0.06);
  for (let k = 0; k < 3; k += 1) parts.push(paint(rbox(0.66, 0.03, 0.056, 0.012).translate(0, 0.21, -0.062 + k * 0.064), wood()));
  for (let k = 0; k < 2; k += 1) {
    const slat = rbox(0.64, 0.052, 0.026, 0.011);
    slat.rotateX(-0.16).translate(0, 0.3 + k * 0.078, -0.118 - k * 0.013);
    parts.push(paint(slat, wood()));
  }
  const dark = '#8a5a36';
  for (const sx of [-0.27, 0.27]) {
    parts.push(paint(rbox(0.045, 0.2, 0.045, 0.014).translate(sx, 0.1, 0.066), dark));
    parts.push(paint(rbox(0.045, 0.44, 0.045, 0.014).translate(0, 0.22, 0).rotateX(-0.14).translate(sx, 0, -0.098), dark));
  }
  parts.push(paint(rbox(0.56, 0.026, 0.026, 0.01).translate(0, 0.07, -0.016), dark));
  // sticker ink (world kit)
  parts.push(inkShell(mergeKit(parts.map((x) => x.clone())), inkOf(dark), { width: INK.small }));
  const mesh = new THREE.Mesh(mergeKit(parts), kitMaterial());
  mesh.castShadow = true;
  kitShadow(mesh);
  mesh.name = 'bench';
  const g = new THREE.Group();
  g.add(mesh);
  g.position.set(x, groundHeight(x, z), z);
  g.rotation.y = rotY;
  return g;
}

/**
 * Glass greenhouse (Rainy Greenhouse place) — swaps in for the cottage. World kit: a stone footing, a white-painted
 * frame and three potted plants as kit pieces with sticker ink (the frame reads as a drawn greenhouse), the glass as
 * before; same footprint (b10: scaled with the bigger cottage).
 */
export function buildGreenhouse(): THREE.Group {
  const g = new THREE.Group();
  const kit = kitMaterial();
  const glass = new THREE.MeshPhysicalMaterial({ color: '#cfefff', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
  const W = 1.15;
  const D = 0.85;
  const H = 0.62;
  const c = new THREE.Color();
  // a stone footing (kit: two tones, a darker foot)
  const STONE_A = new THREE.Color('#cfc6b6');
  const STONE_B = new THREE.Color('#b9ae9a');
  const baseGeo = paint(rbox(W + 0.08, 0.14, D + 0.08, 0.025).translate(0, 0.07, 0), (p) => c.copy(STONE_A).lerp(STONE_B, 0.5 + 0.5 * noise3(p.x * 9, p.y * 9, p.z * 9, 61)).multiplyScalar(THREE.MathUtils.lerp(0.72, 1, THREE.MathUtils.smoothstep(p.y, 0, 0.1))));
  const base = new THREE.Mesh(baseGeo, kit);
  base.castShadow = true;
  kitShadow(base);
  inked(base, inkOf('#8f8473', 0.9), { width: INK.small });
  g.add(base);
  const walls = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), glass);
  walls.position.y = 0.14 + H / 2;
  g.add(walls);
  // gabled glass roof
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-W / 2, 0);
  roofShape.lineTo(0, 0.38);
  roofShape.lineTo(W / 2, 0);
  roofShape.closePath();
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: D, bevelEnabled: false }), glass);
  roof.position.set(0, 0.14 + H, -D / 2);
  g.add(roof);
  // white frame bars (kit, inked)
  const bars: THREE.BufferGeometry[] = [];
  const bar = (x: number, y: number, z: number, sx: number, sy: number, sz: number) =>
    bars.push(paint(rbox(sx, sy, sz, Math.min(sx, sy, sz) * 0.35).translate(x, y, z), '#fbfaf4'));
  for (const x of [-W / 2, -W / 6, W / 6, W / 2]) {
    for (const z of [-D / 2, D / 2]) bar(x, 0.14 + H / 2, z, 0.035, H, 0.035);
  }
  for (const z of [-D / 2, D / 2]) bar(0, 0.14 + H, z, W, 0.035, 0.035);
  bar(0, 0.14 + H + 0.38, 0, 0.04, 0.04, D);
  for (const side of [-1, 1]) {
    const len = Math.hypot(W / 2, 0.38);
    const ang = side * -Math.atan2(0.38, W / 2);
    for (const z of [-D / 2, 0, D / 2]) {
      const rafter = rbox(len, 0.03, 0.03, 0.01);
      rafter.rotateZ(ang).translate((side * W) / 4, 0.14 + H + 0.19, z);
      bars.push(paint(rafter, '#fbfaf4'));
    }
  }
  const frame = new THREE.Mesh(mergeKit(bars), kit);
  frame.name = 'greenhouse-frame';
  inked(frame, inkOf('#9fb2b8', 0.75), { width: INK.small });
  g.add(frame);
  // potted plants inside (terracotta pots, leafy puffs)
  const POT = new THREE.Color('#d9825b');
  const POT_DEEP = new THREE.Color('#b8613f');
  for (const [x, z, s, seed] of [
    [-0.3, -0.1, 1, 71],
    [0.05, 0.15, 0.8, 72],
    [0.32, -0.15, 1.15, 73],
  ] as [number, number, number, number][]) {
    const potGeo = paint(new THREE.CylinderGeometry(0.07 * s, 0.055 * s, 0.11 * s, 12), (p) => c.copy(POT_DEEP).lerp(POT, THREE.MathUtils.smoothstep(p.y, -0.05 * s, 0.05 * s)));
    const pot = new THREE.Mesh(potGeo, kit);
    pot.position.set(x, 0.2 + 0.055 * s, z);
    inked(pot, inkOf(POT_DEEP), { width: INK.small });
    const leafGeo = surface(canopy(seed, 0.12 * s, '#8fd36a', '#4f9a45', 4, 3));
    const plant = new THREE.Mesh(leafGeo, kit);
    plant.position.set(x, 0.32 + 0.06 * s, z);
    inked(plant, inkOf('#4f9a45'), { width: INK.small });
    g.add(pot, plant);
  }
  g.position.set(HOUSE.x, groundHeight(HOUSE.x, HOUSE.z), HOUSE.z);
  // (b10, Mallow's house: as big as the bigger cottage it stands in for, on its pad, turned as it is)
  g.rotation.y = COTTAGE_YAW;
  g.scale.setScalar(COTTAGE_SCALE / 0.95);
  return g;
}

export function buildPuddles(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#9cc2e4', roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.75 });
  for (const [x, z, rx, rz] of [
    [0.55, 1.25, 0.22, 0.14],
    [-0.5, 2.1, 0.28, 0.16],
    [1.4, 0.4, 0.2, 0.13],
  ] as [number, number, number, number][]) {
    const pd = new THREE.Mesh(new THREE.CircleGeometry(1, 28), mat);
    pd.rotation.x = -Math.PI / 2;
    pd.scale.set(rx, rz, 1);
    pd.position.set(x, groundHeight(x, z) + 0.012, z);
    pd.renderOrder = 1;
    g.add(pd);
  }
  return g;
}

// Island decor (world/decor.ts) builds its pieces from the same kit: one vertex-coloured look, rounded and bevelled.
export { kitMaterial, paint, rbox, lathe, tube, softExtrude, roundRect, onWall, wallR, KIT_GOLD, LANTERN_IRON, LANTERN_WOOD, ROOF_R, ROOF_H, ROOF_Y };
/** (b11) The decor sets' paint parts on their own, in the cottage's frame (tests). */
export const PAINT_PARTS = { band: cottageBand, spots: roofSpots } as const;
