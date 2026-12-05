/**
 * The meadow's trees and the bought places' own dressing on the shared island (the evolution realms live in
 * realms.ts): Magical woodland (pines and glowing toadstools), Moonlit meadow (glowing toadstools) and the Rainy
 * greenhouse (a glass greenhouse where the cottage stands, and puddles). Built once by the WorldDirector, which
 * shows the active place's group; the companion's walk map measures the same objects (walkMeasure.ts), so tests
 * can build them too.
 *
 * (b11) The Supporter pack's island themes, on the woodland's proven spots (its pines' and toadstools' places, so the
 * finds, plants, bridges and marks keep their room), each with the cottage standing:
 *  - Cherry hillside: three small cherry trees (pink crowns that follow the seasons and wear snow in winter), a pink
 *    azalea, drifts of fallen petals on the lawn (snow drifts in winter) and a few petals drifting down from the
 *    crowns (held back under reduced motion and Calm mode's low stimulation, gone in winter);
 *  - Lantern cove: six paper lanterns (a string between bamboo poles, a post with two and one among the beach rocks) glow
 *    warm all day in the cove's own dusk light, a little rowboat pulled up on a sandy shore by the pond, and beach
 *    rocks, shells and dune grass on a second patch of sand.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildMushrooms, buildTree, canopy, paintTrunk } from './foliage';
import { groundHeight } from './island';
import { inPond, ISLAND_R, TREE_A, TREE_B } from './layout';
import { buildGreenhouse, buildPuddles, lathe, paint, tube } from './props';
import { createKitMaterial, INK, inked, inkOf, KIT, kitMaterial, kitShadow, mergeKit, withKitAttributes } from './kit';
import { NIGHT, SEASON_UNIFORMS } from './palette';
import { seasonalCrown } from './seasonDressing';
import { FACE_CLEAR, FACE_CLEAR_GLSL, particleDensity } from './atmosphere';
import { SWAY } from './decor';
import { seededRandom } from './noise';
import { POINT_MAX, POINT_SCALE } from '@/game/pet/sparkles';

/** The meadow's two trees (a big puff tree and a pink blossom tree); the evolution realms swap them out. */
export function buildMeadowTrees(): THREE.Object3D[] {
  const treeA = buildTree('puff', 4, 1.15);
  treeA.position.set(TREE_A.x, groundHeight(TREE_A.x, TREE_A.z), TREE_A.z);
  const treeB = buildTree('blossom', 9, 0.95);
  treeB.position.set(TREE_B.x, groundHeight(TREE_B.x, TREE_B.z), TREE_B.z);
  return [treeA, treeB];
}

export interface PlaceDressing {
  groups: Record<'env-woodland' | 'env-moonlight' | 'env-greenhouse' | 'env-cherry' | 'env-cove', THREE.Group>;
  /** Glowing toadstool materials (their glow follows the night). */
  glow: THREE.MeshStandardMaterial[];
}

/** Woodland pines: x, z, scale. */
export const WOODLAND_PINES: readonly (readonly [number, number, number])[] = [
  [-2.4, -0.9, 1.1],
  // (b10: the right-hand pine at (2.6, 0.2) stood under the bigger cottage's eaves and on the right lawn's plant; the
  // cottage frames the woodland's right side now)
  [-0.2, -2.95, 1.2],
  [-2.9, 1.5, 0.8],
];
/** Woodland's big glowing toadstools: x, z, seed. */
export const WOODLAND_SHROOMS: readonly (readonly [number, number, number])[] = [
  // (b10: from (1.6, 0.7), a little forward: with the bigger cottage nearer, it closed the lawn's way to the right side)
  [1.6, 1.0, 1.6],
  [-0.9, 2.2, -0.9],
  // (b10: the third, on the right lawn at (1.75, 0.15), stood where the bigger cottage's week bed and door are now)
];
/** Moonlit meadow's glowing toadstools: x, z. */
export const MOON_SHROOMS: readonly (readonly [number, number])[] = [
  // (b10: from (0.9, 0.9), a little forward: with the bigger cottage nearer, it closed the lawn's way to the right side)
  [1.0, 1.2],
  [-1.0, 0.5],
  [1.9, 1.9],
  [-2.2, -0.4],
];

export function buildPlaces(): PlaceDressing {
  const glow: THREE.MeshStandardMaterial[] = [];
  const collectGlow = (o: THREE.Object3D) =>
    o.traverse((c) => {
      const mesh = c as THREE.Mesh;
      if (mesh.isMesh && (mesh.material as THREE.MeshStandardMaterial).emissiveIntensity > 0) glow.push(mesh.material as THREE.MeshStandardMaterial);
    });
  const woodland = new THREE.Group();
  for (const [x, z, s] of WOODLAND_PINES) {
    const p = buildTree('pine', 40 + x, s);
    p.position.set(x, groundHeight(x, z), z);
    woodland.add(p);
  }
  for (const [x, z, seed] of WOODLAND_SHROOMS) {
    const m = buildMushrooms(70 + seed * 10, true);
    m.position.set(x, groundHeight(x, z), z);
    m.scale.setScalar(1.6);
    collectGlow(m);
    woodland.add(m);
  }
  const moon = new THREE.Group();
  for (const [x, z] of MOON_SHROOMS) {
    const m = buildMushrooms(90 + x * 7, true);
    m.position.set(x, groundHeight(x, z), z);
    moon.add(m);
    collectGlow(m);
  }
  const greenhouse = new THREE.Group();
  greenhouse.add(buildGreenhouse(), buildPuddles());
  const cherry = buildCherryHillside();
  const cove = buildLanternCove();
  collectGlow(cove);
  return { groups: { 'env-woodland': woodland, 'env-moonlight': moon, 'env-greenhouse': greenhouse, 'env-cherry': cherry, 'env-cove': cove }, glow };
}

// ------------------------------------------------------------------ (b11) the Supporter pack's island themes

/**
 * Cherry hillside's trees: x, z, scale, seed. Small ornamental cherries whose round crowns sit above the companion's
 * height (on the ground each is only its trunk), clear of the meadow trees' crowns and the cottage's eaves.
 */
export const CHERRY_TREES: readonly (readonly [number, number, number, number])[] = [
  [-2.6, -0.55, 0.95, 21],
  [-0.7, -2.95, 1.0, 33],
  [-2.9, 1.5, 0.88, 47],
];
/**
 * Cherry hillside's pink azalea: x, z, scale (a woodland toadstool's place, on the left of the front lawn; the right
 * one stays open, so the companion still visits the week's bed and the mailbox there).
 */
export const CHERRY_AZALEAS: readonly (readonly [number, number, number])[] = [[-0.9, 2.2, 0.5]];
/** Lantern cove's string of lanterns: middle x, z, along the rim (clear of the meadow trees' crowns and the bush). */
export const COVE_ARCHES: readonly (readonly [number, number])[] = [[-2.65, -0.45]];
/** …and its two-lantern post on the right, near the rim (compact, so every form still visits the week's bed). */
export const COVE_POST = { x: 2.75, z: 0.15 } as const;
/** Lantern cove's rowboat on the sand (x, z, turn) and its beach rocks and shells (x, z). */
export const COVE_BOAT = { x: -2.85, z: 1.55, yaw: 2.2 } as const;
export const COVE_ROCKS = { x: -0.9, z: 2.2 } as const;

/** A season-aware kit material for a theme's still pieces: the season's snow settles on what faces up in winter. */
function snowyKit(key: string, extra: { emissive?: string; emissiveIntensity?: number; leaf?: boolean; nightDim?: boolean } = {}): THREE.MeshStandardMaterial {
  return createKitMaterial({
    key,
    batchKey: key,
    ...(extra.leaf ? { toon: KIT.uKitToonLeaf } : {}),
    ...(extra.emissive ? { emissive: extra.emissive, emissiveIntensity: extra.emissiveIntensity ?? 0.2 } : {}),
    extra: (shader) => {
      shader.uniforms.uNight = NIGHT;
      shader.uniforms.uWinter = SEASON_UNIFORMS.uWinter;
      shader.vertexShader = 'varying vec3 vTcUp;\n' + shader.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  vTcUp = normalize(mat3(modelMatrix) * objectNormal);');
      shader.fragmentShader =
        'uniform float uNight;\nuniform float uWinter;\nvarying vec3 vTcUp;\n' +
        shader.fragmentShader
          .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.97, 1.0), uWinter * smoothstep(0.3, 0.8, vTcUp.y) * 0.9);')
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  totalEmissiveRadiance *= ${extra.nightDim ? '(1.0 - 0.7 * uNight) * ' : ''}(1.0 - 0.7 * uWinter);`);
    },
  });
}

let CHERRY_CROWN: THREE.MeshStandardMaterial | null = null;
/** The cherry crowns' material: the blossom tree's rosy glow, the season's colours (seasonDressing.ts), winter's snow. */
function cherryCrownMaterial(): THREE.MeshStandardMaterial {
  if (CHERRY_CROWN) return CHERRY_CROWN;
  CHERRY_CROWN = snowyKit('crown-cherry', { emissive: '#f39cb6', emissiveIntensity: 0.22, leaf: true, nightDim: true });
  seasonalCrown(CHERRY_CROWN, 'blossom');
  return CHERRY_CROWN;
}

/**
 * A small cherry tree: a slender reddish-brown trunk and a round pink crown of two lumps, its lowest leaves above
 * 0.75 (the walk map's body height), so on the ground it is only a trunk.
 */
function cherryTree(seed: number, s: number): THREE.Group {
  const g = new THREE.Group();
  const H = 1.1 * s;
  // (a slender lathed trunk with a little flare at its foot: a few dozen triangles)
  const trunkGeo = lathe([[0.095 * s, -0.03], [0.072 * s, 0.05 * s], [0.056 * s, 0.4 * H], [0.046 * s, H], [0.03 * s, H + 0.08 * s]], 7);
  trunkGeo.deleteAttribute('uv');
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(paintTrunk(trunkGeo, H, '#8e5a4a', '#5a3a30', seed), kitMaterial());
  trunk.name = 'trunk';
  trunk.castShadow = true;
  kitShadow(trunk);
  inked(trunk, inkOf('#5a3a30'), { width: INK.prop });
  g.add(trunk);
  const mat = cherryCrownMaterial();
  const R = 0.4 * s;
  // (light lumps: a small tree a few pixels across on a phone, inside the island's triangle budget)
  const lumps = [canopy(seed, R, '#ffd0dc', '#f39cb6', 4, 2), canopy(seed + 5, R * 0.62, '#ffd0dc', '#f39cb6', 2, 2).translate(R * 0.62, -R * 0.18, R * 0.25)];
  const crownGeo = mergeKit(lumps);
  for (const l of lumps) l.dispose();
  const crown = new THREE.Mesh(crownGeo, mat);
  crown.name = 'crown';
  crown.position.set(0, H + R * 0.85, 0);
  crown.castShadow = true;
  crown.receiveShadow = true;
  kitShadow(crown);
  // (its ink shares the crown's material, so it follows the season's colours like the blossom tree's)
  inked(crown, inkOf('#f39cb6', 0.8), { width: INK.small, material: mat });
  g.add(crown);
  return g;
}

/**
 * Flat things lying on the lawn (fallen petals, sand), all of a place's in one mesh shaped to the ground, inside a
 * container marked dynamic: the walk map's measure skips it (it lies flat; the companion steps over it), and it is one
 * draw of its own (batching leaves dynamic things whole). `parts` are in world x/z, a little above the lawn.
 */
function groundLayer(parts: THREE.BufferGeometry[], mat: THREE.Material, name: string): THREE.Group {
  const geo = mergeKit(parts.map((g) => withKitAttributes(g.index ? g.toNonIndexed() : g)));
  for (const g of parts) g.dispose();
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, groundHeight(x, z) + pos.getY(i));
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.receiveShadow = true;
  const layer = new THREE.Group();
  layer.name = `${name}-layer`;
  layer.userData.dynamic = true;
  layer.add(mesh);
  return layer;
}

/** Fallen petals round (cx, cz): little flat ovals in pinks, scattered thicker near the middle, never in the pond. */
function petalDrift(cx: number, cz: number, radius: number, count: number, seed: number): THREE.BufferGeometry[] {
  const rand = seededRandom(seed);
  const pinks = ['#ffd0dc', '#ffb7cb', '#f6a3bd', '#fff0f4'].map((h) => new THREE.Color(h));
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = Math.pow(rand(), 0.7) * radius;
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    if (inPond(x, z, 0.12) || Math.hypot(x, z) > ISLAND_R - 0.25) continue;
    const s = 0.022 + rand() * 0.014;
    const petal = new THREE.CircleGeometry(1, 5).scale(s, s * 0.62, 1).rotateZ(rand() * Math.PI).rotateX(-Math.PI / 2).translate(x, 0.006 + rand() * 0.004, z);
    out.push(paint(petal, pinks[i % pinks.length]!));
  }
  return out;
}

/**
 * Petals drifting down from the cherry crowns: a few dozen soft pink sprites that fall slowly and sway, looping (one
 * draw). Held back under reduced motion (the decor's sway) and by Calm mode's low stimulation (the atmosphere's
 * particle share), dimmer at night, gone in winter; never across the companion's face.
 */
function cherryPetals(): THREE.Points {
  const rand = seededRandom(91);
  const N = 42;
  const pos = new Float32Array(N * 3);
  const seed = new Float32Array(N);
  for (let i = 0; i < N; i += 1) {
    const [tx, tz, sc] = CHERRY_TREES[i % CHERRY_TREES.length]!;
    const a = rand() * Math.PI * 2;
    const r = (0.15 + rand() * 0.75) * sc;
    pos.set([tx + Math.cos(a) * r, groundHeight(tx, tz) + 1.75 * sc * rand(), tz + Math.sin(a) * r], i * 3);
    seed[i] = rand();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const uniforms = {
    uTime: { value: 0 },
    uNight: NIGHT,
    uWinter: SEASON_UNIFORMS.uWinter,
    uPointScale: POINT_SCALE,
    uPointMax: POINT_MAX,
    uShow: { value: 1 },
    uFace: FACE_CLEAR,
  };
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      attribute float aSeed; uniform float uTime; uniform float uPointScale; uniform float uPointMax; uniform float uNight; uniform float uShow; uniform float uWinter;
      varying float vA; varying float vSeed; varying float vRot;
      ${FACE_CLEAR_GLSL}
      void main(){
        vec3 p = position;
        // fall from the crown's height to the lawn and start again (each at its own pace)
        float span = 1.7;
        float fall = mod(uTime * (0.07 + aSeed * 0.05) + aSeed * span, span);
        p.y = position.y - fall + span * step(position.y - fall, position.y - span * 0.999);
        float t = uTime * (0.3 + aSeed * 0.25);
        p.x += sin(t + aSeed * 40.0) * 0.22;
        p.z += cos(t * 0.8 + aSeed * 23.0) * 0.16;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = uShow * (1.0 - uWinter) * smoothstep(0.0, 0.25, fall) * smoothstep(span, span - 0.3, fall) * smoothstep(0.6, 1.6, -mv.z);
        vSeed = aSeed;
        vRot = aSeed * 6.2831 + uTime * (0.4 + aSeed);
        gl_PointSize = min((0.05 + aSeed * 0.03) * uPointScale / max(-mv.z, 0.05), uPointMax);
        gl_Position = projectionMatrix * mv;
        vA *= tcKeep(gl_Position, fract(aSeed * 7.13 + 0.37));
      }`,
    fragmentShader: /* glsl */ `
      uniform float uNight;
      varying float vA; varying float vSeed; varying float vRot;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        float cs = cos(vRot), sn = sin(vRot);
        vec2 r = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y);
        float petal = length(vec2(r.x * 2.3, r.y * 1.25 + 0.05 * sign(r.y)));
        float a = smoothstep(0.5, 0.42, petal) * (1.0 - smoothstep(0.03, 0.0, abs(r.x)) * step(0.36, r.y)) * 0.95;
        vec3 c = mix(vec3(1.0, 0.8, 0.86), vec3(0.98, 0.66, 0.76), fract(vSeed * 5.3));
        c = mix(c, vec3(1.0), smoothstep(0.1, -0.4, r.y) * 0.35);
        c *= mix(1.0, 0.45, uNight);
        c = mix(c, c * vec3(0.7, 0.78, 1.15), uNight * 0.6);
        a *= vA;
        if (a < 0.01) discard;
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'cherry-petals';
  points.frustumCulled = false;
  points.renderOrder = 3;
  // the fall integrates its own clock, which stops under reduced motion (no jump when it starts again)
  let last = -1;
  points.onBeforeRender = () => {
    const now = performance.now() / 1000;
    if (last >= 0) uniforms.uTime.value += Math.min(0.1, Math.max(0, now - last)) * SWAY.value;
    last = now;
    uniforms.uShow.value = SWAY.value * particleDensity();
  };
  return points;
}

/** A low azalea: a light leafy mound dotted with pink blooms (one kit mesh and its ink). */
function azalea(seed: number, s: number): THREE.Group {
  const g = new THREE.Group();
  const rand = seededRandom(seed);
  const parts: THREE.BufferGeometry[] = [canopy(seed, 0.42 * s, '#79b85a', '#4f8f3a', 3, 2).translate(0, 0.22 * s, 0)];
  const pink = ['#ff9fc2', '#ffc1d8', '#f582a8'];
  for (let i = 0; i < 8; i += 1) {
    const a = rand() * Math.PI * 2;
    const up = 0.15 + rand() * 0.55;
    const r = 0.36 * s * Math.sqrt(1 - up * up) + 0.02;
    parts.push(paint(new THREE.SphereGeometry(0.042 * s, 5, 3).translate(Math.cos(a) * r, 0.22 * s + up * 0.3 * s, Math.sin(a) * r), pink[i % pink.length]!));
  }
  const mesh = inked(new THREE.Mesh(mergeKit(parts), kitMaterial()), inkOf('#4f8f3a'), { width: INK.prop });
  mesh.name = 'azalea';
  mesh.castShadow = true;
  kitShadow(mesh);
  g.add(mesh);
  return g;
}

function buildCherryHillside(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'env-cherry';
  for (const [x, z, sc, seed] of CHERRY_TREES) {
    const t = cherryTree(seed, sc);
    t.position.set(x, groundHeight(x, z), z);
    t.rotation.y = seed * 0.7;
    g.add(t);
  }
  for (const [x, z, sc] of CHERRY_AZALEAS) {
    const b = azalea(61 + Math.round(x * 10), sc);
    b.position.set(x, groundHeight(x, z), z);
    g.add(b);
  }
  // fallen petals under each tree and on the front lawn (flat: the walk map steps over them)
  const drifts = CHERRY_TREES.flatMap(([x, z, sc], i) => petalDrift(x, z, 0.85 * sc, 42, 100 + i));
  drifts.push(...petalDrift(-0.55, 1.25, 0.55, 26, 140), ...petalDrift(0.95, 0.75, 0.45, 18, 150));
  g.add(groundLayer(drifts, snowyKit('cherry-petals'), 'petal-drifts'));
  const petals = cherryPetals();
  petals.userData.dynamic = true;
  g.add(petals);
  return g;
}

let LANTERN_GLOW: THREE.MeshStandardMaterial | null = null;
/** The cove's paper lanterns (vertex-coloured peach and honey, one glow the director drives with the night). */
function lanternGlowMaterial(): THREE.MeshStandardMaterial {
  LANTERN_GLOW ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: '#ff9a5a', emissiveIntensity: 0.9 });
  return LANTERN_GLOW;
}

/** One paper lantern hanging from (lx, hang): its string, lacquered caps and tassel (kit) and its paper (the glow). */
function paperLantern(lx: number, hang: number, R: number, color: string, kit: THREE.BufferGeometry[], paper: THREE.BufferGeometry[]): void {
  const cy = hang - 0.06 - R;
  kit.push(paint(new THREE.CylinderGeometry(0.003, 0.003, 0.06, 3, 1, true).translate(lx, hang - 0.03, 0), '#5b3a26'));
  kit.push(paint(new THREE.CylinderGeometry(0.026, 0.032, 0.016, 8).translate(lx, cy + R * 0.86 + 0.006, 0), '#3d2b2b'));
  kit.push(paint(new THREE.CylinderGeometry(0.032, 0.026, 0.016, 8).translate(lx, cy - R * 0.86 - 0.006, 0), '#3d2b2b'));
  kit.push(paint(new THREE.ConeGeometry(0.012, 0.06, 5).rotateX(Math.PI).translate(lx, cy - R - 0.04, 0), '#e0574a'));
  const ribs = new THREE.Color('#d8503f');
  const body = new THREE.Color(color);
  const c = new THREE.Color();
  paper.push(paint(new THREE.SphereGeometry(R, 12, 9).scale(1, 0.86, 1).translate(lx, cy, 0), (q) => c.copy(body).lerp(ribs, Math.abs(Math.sin(((q.y - cy) / R) * 5.2)) < 0.25 ? 0.6 : 0)));
}

/** The kit parts (inked) and the paper (glowing) of a piece with lanterns, as its two meshes. */
function lanternMeshes(g: THREE.Group, kit: THREE.BufferGeometry[], paper: THREE.BufferGeometry[]): void {
  const poles = inked(new THREE.Mesh(mergeKit(kit), kitMaterial()), inkOf('#7a5a3a'), { width: INK.small });
  poles.name = 'lantern-poles';
  poles.castShadow = true;
  kitShadow(poles);
  const lanterns = new THREE.Mesh(mergeGeometries(paper.map((p) => (p.index ? p.toNonIndexed() : p)))!, lanternGlowMaterial());
  lanterns.name = 'paper-lanterns';
  lanterns.userData.lanterns = paper.length;
  g.add(poles, lanterns);
}

/**
 * A string of paper lanterns between two bamboo poles, along the rim (its middle at x, z): the poles, the sagging
 * cord and the lanterns' caps in the kit, the lanterns' paper in the glow. One piece for the walk map.
 */
function lanternArch(x: number, z: number, count: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const rand = seededRandom(seed);
  const half = 0.42;
  const top = 1.12;
  const bamboo = new THREE.Color('#c7b067');
  const node = new THREE.Color('#a48f4c');
  const c = new THREE.Color();
  const kit: THREE.BufferGeometry[] = [];
  // along the rim: its length across the island's radius there; each pole stands on the ground at its own foot
  const turn = Math.atan2(x, z) + Math.PI / 2;
  const gy = groundHeight(x, z);
  for (const sx of [-half, half]) {
    const foot = groundHeight(x + sx * Math.cos(turn), z - sx * Math.sin(turn)) - gy - 0.03;
    const h = top + 0.04 - foot;
    kit.push(paint(new THREE.CylinderGeometry(0.022, 0.028, h, 7, 1).translate(sx, foot + h / 2, 0), (q) => c.copy(node).lerp(bamboo, THREE.MathUtils.smoothstep(q.y, foot, top))));
    kit.push(paint(new THREE.SphereGeometry(0.03, 7, 4).translate(sx, top + 0.045, 0), '#a48f4c'));
  }
  // the cord sags between the pole tops; the lanterns hang from it
  const sag = (t: number) => top - 0.16 * Math.sin(Math.PI * t);
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= 8; i += 1) pts.push([-half + (2 * half * i) / 8, sag(i / 8), 0]);
  kit.push(paint(tube(pts, 0.006, 12, 3), '#5b3a26'));
  const paper: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = (i + 1) / (count + 1);
    paperLantern(-half + 2 * half * t, sag(t), 0.075 + rand() * 0.012, i % 2 ? '#ffd27a' : '#ffb48a', kit, paper);
  }
  lanternMeshes(g, kit, paper);
  g.position.set(x, gy, z);
  g.rotation.y = turn;
  return g;
}

/** A bamboo post with a short crossbar, a paper lantern hanging from each end (one piece). */
function lanternPost(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  const kit: THREE.BufferGeometry[] = [];
  const paper: THREE.BufferGeometry[] = [];
  const top = 0.98;
  kit.push(paint(new THREE.CylinderGeometry(0.02, 0.026, top + 0.05, 7, 1).translate(0, (top + 0.05) / 2 - 0.03, 0), (q) => new THREE.Color('#a48f4c').lerp(new THREE.Color('#c7b067'), THREE.MathUtils.smoothstep(q.y, 0, top))));
  kit.push(paint(new THREE.CylinderGeometry(0.011, 0.011, 0.36, 6, 1).rotateZ(Math.PI / 2).translate(0, top - 0.04, 0), '#c7b067'));
  kit.push(paint(new THREE.SphereGeometry(0.026, 7, 4).translate(0, top + 0.02, 0), '#a48f4c'));
  paperLantern(-0.16, top - 0.04, 0.07, '#ffb48a', kit, paper);
  paperLantern(0.16, top - 0.04, 0.066, '#ffd27a', kit, paper);
  lanternMeshes(g, kit, paper);
  g.position.set(x, groundHeight(x, z), z);
  // (its crossbar along the rim)
  g.rotation.y = Math.atan2(x, z) + Math.PI / 2;
  return g;
}

/** A little white rowboat with a red stripe, two thwarts and an oar resting in it, pulled up on the sand. */
function rowboat(): THREE.Group {
  const g = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];
  const L = 0.3;
  const W = 0.13;
  // the hull: a half-ellipsoid bowl, pointed a little at the bow, its rim painted red
  const hull = new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const hp = hull.getAttribute('position');
  for (let i = 0; i < hp.count; i += 1) {
    const x = hp.getX(i);
    const bow = x > 0 ? 1 - 0.35 * x * x : 1;
    hp.setXYZ(i, x * L, hp.getY(i) * 0.11, hp.getZ(i) * W * bow);
  }
  hull.computeVertexNormals();
  const white = new THREE.Color('#f6f4ee');
  const red = new THREE.Color('#e8524a');
  const c = new THREE.Color();
  parts.push(paint(hull.rotateX(Math.PI).translate(0, 0.11, 0), (q) => c.copy(q.y > 0.085 ? red : white)));
  // the inside: a wooden floor and two thwarts
  parts.push(paint(new THREE.CircleGeometry(1, 14).scale(L * 0.85, W * 0.78, 1).rotateX(-Math.PI / 2).translate(0, 0.065, 0), '#c48c55'));
  for (const x of [-0.09, 0.08]) parts.push(paint(new THREE.BoxGeometry(0.03, 0.016, W * 1.7).translate(x, 0.095, 0), '#b07a4a'));
  // an oar lying across it
  parts.push(paint(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 5, 1, true).rotateZ(Math.PI / 2).rotateY(0.25).translate(0.02, 0.11, 0.01), '#d9b98a'));
  parts.push(paint(new THREE.BoxGeometry(0.09, 0.006, 0.04).rotateY(0.25).translate(0.23, 0.11, -0.05), '#d9b98a'));
  const boat = inked(new THREE.Mesh(mergeKit(parts), kitMaterial()), inkOf('#9a8a7a'), { width: INK.small });
  boat.name = 'rowboat';
  boat.castShadow = true;
  kitShadow(boat);
  g.add(boat);
  g.rotation.z = 0.06;
  return g;
}

/**
 * Sand round (cx, cz): a soft irregular disc of rings (so it can follow the ground's rise and fall), speckled, its edge
 * pulled back from the pond's water and the island's rim.
 */
function sandPatch(cx: number, cz: number, radius: number, seed: number): THREE.BufferGeometry[] {
  const rand = seededRandom(seed);
  const N = 32;
  const RINGS = 5;
  const edge: number[] = [];
  for (let i = 0; i < N; i += 1) {
    const a = (i / N) * Math.PI * 2;
    let r = radius * (0.84 + 0.16 * Math.sin(a * 3 + seed) + 0.08 * (rand() - 0.5));
    while (r > 0.1 && (inPond(cx + Math.cos(a) * r, cz + Math.sin(a) * r, 0.14) || Math.hypot(cx + Math.cos(a) * r, cz + Math.sin(a) * r) > ISLAND_R - 0.22)) r -= 0.03;
    edge.push(r);
  }
  const at = (ring: number, i: number): [number, number, number] => {
    const a = ((i % N) / N) * Math.PI * 2;
    const r = (edge[i % N]! * ring) / RINGS;
    return [cx + Math.cos(a) * r, 0.012, cz + Math.sin(a) * r];
  };
  const pts: number[] = [];
  for (let ring = 0; ring < RINGS; ring += 1) {
    for (let i = 0; i < N; i += 1) {
      const a0 = at(ring, i);
      const a1 = at(ring, i + 1);
      const b0 = at(ring + 1, i);
      const b1 = at(ring + 1, i + 1);
      // (counter-clockwise seen from above, so the faces look up)
      if (ring > 0) pts.push(...a0, ...a1, ...b1);
      pts.push(...a0, ...b1, ...b0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
  geo.computeVertexNormals();
  const sand = new THREE.Color('#f2d9a6');
  const dark = new THREE.Color('#e0c08a');
  const c = new THREE.Color();
  return [paint(geo, (q) => c.copy(sand).lerp(dark, Math.max(0, Math.sin(q.x * 47 + 1) * Math.sin(q.z * 53)) * 0.6))];
}

/** Two rounded beach rocks, three shells and a few tufts of dune grass (one low piece). */
function beachRocks(): THREE.Group {
  const g = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];
  const rock = (r: number, sx: number, sy: number, sz: number) => {
    const s = new THREE.SphereGeometry(r, 9, 6).scale(sx, sy, sz);
    const p = s.getAttribute('position');
    for (let i = 0; i < p.count; i += 1) p.setY(i, Math.max(p.getY(i), -r * sy * 0.4));
    s.computeVertexNormals();
    return s;
  };
  parts.push(paint(rock(0.11, 1.2, 0.75, 1).translate(-0.06, 0.03, -0.03), '#c9bfae'));
  parts.push(paint(rock(0.075, 1.1, 0.8, 1).translate(0.12, 0.02, 0.05), '#b8ad9a'));
  const shellColors = ['#ffc9c2', '#fff3e4', '#ffd9b0'];
  [
    [0.04, 0.12, 0.6],
    [-0.16, 0.1, -0.4],
    [0.2, -0.08, 1.4],
  ].forEach(([x, z, yaw], i) => {
    const fan = new THREE.SphereGeometry(1, 6, 3, -Math.PI / 2, Math.PI, 0, Math.PI / 2).scale(0.035, 0.018, 0.032).rotateY(yaw!).translate(x!, 0.004, z!);
    parts.push(paint(fan, shellColors[i]!));
  });
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    parts.push(paint(new THREE.ConeGeometry(0.012, 0.13, 4).rotateZ(Math.sin(a) * 0.3).translate(Math.cos(a) * 0.2, 0.06, Math.sin(a) * 0.16), i % 2 ? '#b6c27a' : '#9fb26a'));
  }
  const mesh = inked(new THREE.Mesh(mergeKit(parts), kitMaterial()), inkOf('#8a8070'), { width: INK.small });
  mesh.name = 'beach-rocks';
  mesh.castShadow = true;
  kitShadow(mesh);
  g.add(mesh);
  // a short bamboo post among the rocks with one lantern on its hook
  const kit: THREE.BufferGeometry[] = [];
  const paper: THREE.BufferGeometry[] = [];
  kit.push(paint(new THREE.CylinderGeometry(0.018, 0.022, 0.66, 7, 1).translate(-0.17, 0.3, -0.08), '#c7b067'));
  kit.push(paint(tube([[-0.17, 0.6, -0.08], [-0.15, 0.645, -0.08], [-0.09, 0.655, -0.08], [-0.05, 0.645, -0.08]], 0.009, 6, 4), '#c7b067'));
  const lantern: THREE.BufferGeometry[] = [];
  paperLantern(0, 0.645, 0.066, '#ffb48a', lantern, paper);
  for (const k of lantern) kit.push(k.translate(-0.05, 0, -0.08));
  paper[0]!.translate(-0.05, 0, -0.08);
  lanternMeshes(g, kit, paper);
  return g;
}

function buildLanternCove(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'env-cove';
  // six lanterns: three on the string on the left, two on the post on the right, one among the beach rocks
  COVE_ARCHES.forEach(([x, z], i) => g.add(lanternArch(x, z, 3, 300 + i)));
  g.add(lanternPost(COVE_POST.x, COVE_POST.z));
  const boat = rowboat();
  boat.position.set(COVE_BOAT.x, groundHeight(COVE_BOAT.x, COVE_BOAT.z), COVE_BOAT.z);
  boat.rotation.y = COVE_BOAT.yaw;
  g.add(boat);
  const rocks = beachRocks();
  rocks.position.set(COVE_ROCKS.x, groundHeight(COVE_ROCKS.x, COVE_ROCKS.z), COVE_ROCKS.z);
  g.add(rocks);
  // the sandy shore by the pond under the boat, and the patch round the rocks (flat: the walk map steps over them)
  g.add(groundLayer([...sandPatch(COVE_BOAT.x + 0.05, COVE_BOAT.z + 0.1, 0.62, 5), ...sandPatch(COVE_ROCKS.x, COVE_ROCKS.z, 0.42, 9)], snowyKit('cove-sand'), 'sand'));
  return g;
}
