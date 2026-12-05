/**
 * b11 collection: the Supporter pack's six hats (catalog.ts, pet/hats.ts, design-system/stickers/wardrobeSupporter.tsx).
 * - The catalog: six pack hats (`supporter: true`, no Dewdrop price, never seasonal or form-gated), each with drawn art
 *   and a 3D builder; every catalog id is unique and every item has a sticker.
 * - Every form wears each one (the real companion rig, its own seat per form): it reaches the head (never floats),
 *   stays near the top of it, and never covers an eye — rays from each eye toward the camera (straight on, from the
 *   Home camera's height and higher, and turned a little either way) never meet the hat.
 * - Each is a few meshes with one ink each, light on triangles.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CATALOG } from '@/features/garden/catalog';
import { ITEM_STICKERS } from '@/design-system/stickers';
import { PetRig } from '@/game/pet/PetRig';
import { buildHat, HAT_IDS, PACK_HAT_IDS, STAGE_SCALE } from '@/game/pet/hats';

const getContext = HTMLCanvasElement.prototype.getContext;
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => ({
    createRadialGradient: () => ({ addColorStop: () => undefined }),
    fillRect: () => undefined,
  })) as unknown as typeof getContext;
});
afterAll(() => {
  HTMLCanvasElement.prototype.getContext = getContext;
});

const PACK_HATS = CATALOG.filter((i) => i.kind === 'hat' && i.supporter);

describe('the Supporter pack’s hats in the catalog', () => {
  it('are six pack items with no Dewdrop price, never seasonal or waiting for a form', () => {
    expect(PACK_HATS.map((h) => h.id)).toEqual([...PACK_HAT_IDS]);
    for (const h of PACK_HATS) {
      expect(h.price, h.id).toBe(0);
      expect(h.supporter, h.id).toBe(true);
      expect(h.season, h.id).toBeUndefined();
      expect(h.minStage, h.id).toBeUndefined();
      expect(HAT_IDS, h.id).toContain(h.id);
      expect(h.description.length, h.id).toBeGreaterThan(20);
      // typographic apostrophes, no urgency, no price talk
      expect(`${h.name} ${h.description}`, h.id).not.toMatch(/'|!|limited|hurry|only today|premium|\$|€|price/i);
    }
    // nothing that already existed moved into the pack (the realms were the contract's)
    const packIds = CATALOG.filter((i) => i.supporter).map((i) => i.id);
    expect(packIds).toEqual([...PACK_HAT_IDS, 'env-cherry', 'env-cove', 'env-blossom', 'env-starbloom', 'env-prism']);
  });

  it('keeps every catalog id unique and draws every item', () => {
    expect(new Set(CATALOG.map((i) => i.id)).size).toBe(CATALOG.length);
    for (const item of CATALOG) {
      const Art = ITEM_STICKERS[item.sticker];
      expect(Art, item.sticker).toBeTypeOf('function');
    }
    for (const h of PACK_HATS) {
      const html = renderToStaticMarkup(createElement(ITEM_STICKERS[h.sticker], { size: 48 }));
      expect(html.startsWith('<svg'), h.id).toBe(true);
      expect(html).toContain('viewBox="0 0 64 64"');
      expect(html).not.toMatch(/<text|<image|<foreignObject|https?:|url\((?!#)/);
    }
  });
});

describe('the Supporter pack’s hats in 3D', () => {
  it('build for every hatched form, a few inked meshes each, light on triangles', () => {
    for (const id of PACK_HAT_IDS) {
      for (let stage = 1; stage <= 5; stage += 1) {
        const hat = buildHat(id, stage)!;
        expect(hat, `${id} ${stage}`).not.toBeNull();
        expect(hat.scale.x).toBeCloseTo(STAGE_SCALE[stage]!);
        let meshes = 0;
        let inks = 0;
        let tris = 0;
        hat.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          if (m.parent && (m.parent as THREE.Mesh).isMesh) inks += 1;
          else meshes += 1;
          tris += (m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3;
        });
        expect(meshes, `${id} ${stage}`).toBeGreaterThanOrEqual(2);
        expect(meshes, `${id} ${stage}`).toBeLessThanOrEqual(5);
        expect(inks, `${id} ${stage}`).toBeGreaterThanOrEqual(meshes - 2);
        // (the crown, the busiest old hat, is about 3k with its inks; ink hulls double a mesh)
        expect(tris, `${id} ${stage}`).toBeLessThan(16000);
      }
    }
  });

  /** Rays from points across each open eye toward the camera that meet the hat (and how many were cast). */
  function eyesCovered(rig: PetRig, hat: THREE.Object3D): { covered: number; cast: number } {
    const meshes: THREE.Mesh[] = [];
    hat.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      (m.material as THREE.Material).side = THREE.DoubleSide;
      meshes.push(m);
    });
    const eyes = (rig as unknown as { openEyeMeshes: THREE.Object3D[] }).openEyeMeshes;
    expect(eyes.length).toBe(2);
    const ray = new THREE.Raycaster();
    let covered = 0;
    let cast = 0;
    for (const eye of eyes) {
      const box = new THREE.Box3().setFromObject(eye);
      // straight on, from the Home camera's height (≈16°) and higher, and turned a little either way
      for (const [yaw, el] of [[0, 0], [0, 16], [0, 30], [25, 16], [-25, 16], [40, 10], [-40, 10]] as const) {
        const y = (yaw * Math.PI) / 180;
        const e = (el * Math.PI) / 180;
        const d = new THREE.Vector3(Math.sin(y) * Math.cos(e), Math.sin(e), Math.cos(y) * Math.cos(e));
        for (const u of [0.2, 0.5, 0.8]) {
          for (const v of [0.2, 0.5, 0.8]) {
            const p = new THREE.Vector3(THREE.MathUtils.lerp(box.min.x, box.max.x, u), THREE.MathUtils.lerp(box.min.y, box.max.y, v), box.max.z);
            ray.set(p.addScaledVector(d, 0.002), d);
            cast += 1;
            if (ray.intersectObjects(meshes, false).length) covered += 1;
          }
        }
      }
    }
    return { covered, cast };
  }

  it('sit on every form’s head and never cover an eye', () => {
    for (const id of PACK_HAT_IDS) {
      for (let stage = 1; stage <= 5; stage += 1) {
        const rig = new PetRig(stage);
        rig.setHat(id);
        rig.root.updateMatrixWorld(true);
        const hat = rig.headGroup.children.find((c) => c.name === id);
        expect(hat, `${id} ${stage}`).toBeTruthy();
        const box = new THREE.Box3().setFromObject(hat!);
        const top = rig.root.localToWorld(rig.headTop.clone());
        // it reaches the head (never floats above it) and stays a hat, not a tower
        expect(box.min.y - top.y, `${id} ${stage} floats`).toBeLessThanOrEqual(0.02);
        expect(box.max.y - top.y, `${id} ${stage} too tall`).toBeLessThan(0.75);
        // over the head, not beside it
        const c = box.getCenter(new THREE.Vector3());
        expect(Math.hypot(c.x - top.x, c.z - top.z), `${id} ${stage} off the head`).toBeLessThan(0.45);
        // on the forms without a crown the whole hat stays above the eyes
        const eyes = (rig as unknown as { openEyeMeshes: THREE.Object3D[] }).openEyeMeshes;
        const eyeTop = Math.max(...eyes.map((e) => new THREE.Box3().setFromObject(e).max.y));
        if (stage <= 2) expect(box.min.y, `${id} ${stage} reaches the eyes`).toBeGreaterThan(eyeTop + 0.08);
        const { covered, cast } = eyesCovered(rig, hat!);
        expect(cast).toBeGreaterThan(100);
        expect(covered, `${id} on form ${stage} covers an eye`).toBe(0);
        rig.dispose();
      }
    }
  }, 60_000);
});
