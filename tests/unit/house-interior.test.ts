/**
 * b11 (Mallow's house, track "interior"): a peek inside, the pure rules and the 3D (the interface is
 * house-peek-ui.test.tsx):
 * - the room fits the wall: every piece inside the wall's inner face at its height and under the roof's underside,
 *   measured from the layout and from the built room's own vertices;
 * - the shelf's places and what fills them from the saves (none, some, all; once each; a story's surprise kept back);
 * - room styles' ownership through the contract's `itemOwned` (lock off: all; lock on: classic only unless owned), and
 *   the style shown never changing the saved choice;
 * - when "Look inside" is offered and when not;
 * - Mallow's place in the peek (bed, shelf, none), drawn there only while the lid is up, and hidden again after;
 * - the lid: straight up first, then aside; reduced motion's cut (no lift in between, the camera jumps);
 * - the cottage's lid as its own liftable group (the roof still the winter cap's cone).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildCottage, COTTAGE_LID, ROOF_Y, wallR } from '@/game/world/props';
import {
  BED,
  CARD_SLOTS,
  FLOOR_Y,
  FRAME_SLOTS,
  innerR,
  MALLOW_AT,
  mallowPlace,
  PEEK_AZ,
  pieceFits,
  ROOF_LINE,
  roomPieces,
  ROOM_PLACES,
  SHELF,
  SHELF_SLOTS,
  tokenPlace,
} from '@/game/world/houseRoom';
import { HouseInterior, roomParts } from '@/game/world/houseInterior';
import { shelfKey, shelfTokens, SHELF_PLACES, type ShelfSaves } from '@/game/rules/houseShelf';
import { KEEPSAKES, keepsakeById } from '@/game/rules/expeditionStories';
import { PRESSED_FLOWERS } from '@/game/rules/pressedFlowers';
import { POSTCARDS } from '@/game/rules/postcards';
import { ROOM_CLASSIC, ROOM_STYLES, roomById, roomOwned, roomShown } from '@/features/house/rooms';
import { peekOffered, type PeekContext } from '@/features/house/rules';
import { lockedBySupporter } from '@/game/rules/supporter';
import { selectHasSupporter, useSupporter } from '@/stores/supporterStore';
import { FULL_BAND, lidPose, LID_MOVE, PEEK_RELEASE, PEEK_T, PeekInside, peekShot, type LidPose } from '@/game/scene/peekInside';
import { BED_RECLINE, HouseWorld, type HouseContext } from '@/game/scene/houseWorld';
import { PetRig } from '@/game/pet/PetRig';
import { groundHeight } from '@/game/world/island';
import { COTTAGE_SCALE } from '@/game/world/layout';
import type { VfxSystem } from '@/game/vfx/VfxSystem';
import { clearPeekQa, peekHost, peekQa, peekRoomStyle, peekTokens } from '@/game/scene/peekBridge';
import { usePeek } from '@/features/house/peekStore';
import { useExpeditions } from '@/stores/expeditionStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';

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

const ALL: ShelfSaves = {
  keepsakes: KEEPSAKES.map((k, i) => ({ id: k.id, expeditionId: `e${i}`, dateKey: `2026-11-${String(1 + i).padStart(2, '0')}` })),
  waiting: [],
  flowers: PRESSED_FLOWERS.map((id, i) => ({ id, day: `2026-10-${String(1 + i).padStart(2, '0')}` })),
  postcards: POSTCARDS.slice(0, 9).map((p, i) => ({ id: p.id, dateKey: `2026-09-${String(1 + i).padStart(2, '0')}` })),
  knownKeepsake: (id) => !!keepsakeById(id),
};
const NONE: ShelfSaves = { keepsakes: [], waiting: [], flowers: [], postcards: [] };

describe('the room fits the wall (world/houseRoom.ts)', () => {
  it('every piece stands inside the wall’s inner face at its height and under the roof’s underside', () => {
    for (const p of roomPieces()) expect(pieceFits(p), p.name).toBe(true);
    // (and the check would catch one that didn't)
    expect(pieceFits({ name: 'too-wide', outline: [{ x: 0.7, z: 0 }], y0: FLOOR_Y, y1: 0.1 })).toBe(false);
    expect(pieceFits({ name: 'too-tall', outline: [{ x: 0, z: 0 }], y0: FLOOR_Y, y1: ROOF_LINE + 0.01 })).toBe(false);
  });

  it('the built room keeps inside the cottage: nothing past the wall, and only the wall itself above the roof’s underside', () => {
    for (const room of ROOM_STYLES) {
      for (const mallow of ['bed', 'shelf', 'none'] as const) {
        const parts = roomParts({ room, tokens: shelfTokens(ALL), mallow });
        let checked = 0;
        for (const g of [...parts.surf, ...parts.glow]) {
          const pos = g.getAttribute('position');
          for (let i = 0; i < pos.count; i += 1) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = pos.getZ(i);
            const r = Math.hypot(x, z);
            expect(r, `${room.id} ${mallow} at y ${y.toFixed(3)}`).toBeLessThanOrEqual(wallR(Math.max(0, Math.min(0.85, y))) + 0.0045);
            if (y > ROOF_LINE - 0.002) expect(r, `${room.id}: above the roof line only the wall (y ${y.toFixed(3)})`).toBeGreaterThanOrEqual(innerR(y) - 0.004);
            expect(y).toBeGreaterThanOrEqual(FLOOR_Y - 0.0051);
            checked += 1;
          }
        }
        expect(checked).toBeGreaterThan(1000);
        for (const g of [...parts.surf, ...parts.ink, ...parts.glow]) g.dispose();
      }
    }
  });

  it('the far half of the wall faces the peek: the shelf, the frames, the cards and the bed', () => {
    // a wall point faces the camera when it is more than a quarter turn round from the camera's side
    const facing = (a: number) => Math.cos(a - PEEK_AZ) < -0.25;
    for (const a of [SHELF.a0, SHELF.a1, ...SHELF_SLOTS, ...FRAME_SLOTS.map((s) => s.a), ...CARD_SLOTS.map((s) => s.a), BED.a]) expect(facing(a), `angle ${a}`).toBe(true);
  });
});

describe('the shelf: its places and what fills them (rules/houseShelf.ts)', () => {
  it('has a place for each kind, far enough apart to tap, all inside the room', () => {
    expect(ROOM_PLACES).toEqual(SHELF_PLACES);
    const pts = (['keepsake', 'flower', 'postcard'] as const).flatMap((k) => Array.from({ length: SHELF_PLACES[k] }, (_, i) => ({ k, i, p: tokenPlace(k, i) })));
    for (const { k, i, p } of pts) {
      expect(Math.hypot(p.x, p.z), `${k} ${i}`).toBeLessThan(innerR(p.y));
      expect(p.y, `${k} ${i}`).toBeLessThan(ROOF_LINE);
    }
    // the keepsakes stand on the shelf's board, in a row along it
    for (let i = 0; i < SHELF_PLACES.keepsake; i += 1) {
      const p = tokenPlace('keepsake', i);
      expect(p.y).toBeGreaterThan(SHELF.y);
      if (i > 0) {
        const q = tokenPlace('keepsake', i - 1);
        expect(Math.hypot(p.x - q.x, p.z - q.z) * COTTAGE_SCALE).toBeGreaterThan(0.18);
      }
    }
    // no two places share a spot
    for (let a = 0; a < pts.length; a += 1) for (let b = a + 1; b < pts.length; b += 1) expect(Math.hypot(pts[a]!.p.x - pts[b]!.p.x, pts[a]!.p.y - pts[b]!.p.y, pts[a]!.p.z - pts[b]!.p.z)).toBeGreaterThan(0.07);
  });

  it('none kept: an empty shelf (just shelf and wall)', () => {
    expect(shelfTokens(NONE)).toEqual([]);
    expect(shelfKey([])).toBe('');
  });

  it('some kept: each in its place, in the order they came home (keepsakes) or newest first (flowers, postcards)', () => {
    const t = shelfTokens({
      keepsakes: [
        { id: 'ks-clover-button', expeditionId: 'a', dateKey: '2026-11-02' },
        { id: 'ks-little-bell', expeditionId: 'b', dateKey: '2026-11-05' },
        { id: 'ks-clover-button', expeditionId: 'c', dateKey: '2026-11-09' },
      ],
      waiting: [],
      flowers: [
        { id: 'daisy', day: '2026-10-01' },
        { id: 'poppy', day: '2026-10-20' },
      ],
      postcards: [],
    });
    expect(t.map((x) => [x.key, x.slot])).toEqual([
      ['keepsake:ks-clover-button', 0],
      ['keepsake:ks-little-bell', 1],
      ['flower:poppy', 0],
      ['flower:daisy', 1],
    ]);
    // the day it first came home
    expect(t[0]!.day).toBe('2026-11-02');
  });

  it('all kept: exactly as many as the room has places, never a count beyond them', () => {
    const t = shelfTokens(ALL);
    expect(t.filter((x) => x.kind === 'keepsake')).toHaveLength(SHELF_PLACES.keepsake);
    expect(t.filter((x) => x.kind === 'flower')).toHaveLength(SHELF_PLACES.flower);
    expect(t.filter((x) => x.kind === 'postcard')).toHaveLength(SHELF_PLACES.postcard);
    expect(new Set(t.map((x) => x.key)).size).toBe(t.length);
    // the newest postcard and flower come first
    expect(t.find((x) => x.kind === 'postcard')!.id).toBe(POSTCARDS[8]!.id);
    expect(t.find((x) => x.kind === 'flower')!.id).toBe(PRESSED_FLOWERS[PRESSED_FLOWERS.length - 1]);
  });

  it('a keepsake whose story still waits in the mailbox stays a surprise; unknown ones are skipped', () => {
    const t = shelfTokens({ ...NONE, keepsakes: [{ id: 'ks-fox-map', expeditionId: 'waiting' }, { id: 'ks-nope', expeditionId: 'x' }, { id: 'ks-bag-patch', expeditionId: 'y' }], waiting: [{ id: 'waiting' }], knownKeepsake: (id) => !!keepsakeById(id) });
    expect(t.map((x) => x.id)).toEqual(['ks-bag-patch']);
  });
});

describe('room styles (features/house/rooms.ts): the Supporter pack through itemOwned', () => {
  beforeEach(() => useSupporter.setState({ gateQa: null, unlocked: false }));

  it('four styles: the classic room is free (no supporter flag), the other three are pack items with no price', () => {
    expect(ROOM_STYLES.map((r) => r.id)).toEqual([ROOM_CLASSIC, 'room-starry', 'room-mossy', 'room-sunny']);
    expect(roomById(ROOM_CLASSIC).supporter).toBeUndefined();
    for (const r of ROOM_STYLES) expect(r.price).toBe(0);
    expect(ROOM_STYLES.filter((r) => r.supporter)).toHaveLength(3);
    // each changes the quilt, the rug, the wall, the lamp and a touch
    for (const k of ['quilt', 'rug', 'lamp', 'touch'] as const) expect(new Set(ROOM_STYLES.map((r) => r.look[k])).size).toBe(4);
    expect(new Set(ROOM_STYLES.map((r) => r.look.wall[0])).size).toBe(4);
  });

  it('lock off (now): everyone has every style', () => {
    const has = selectHasSupporter(useSupporter.getState());
    expect(has).toBe(true);
    for (const r of ROOM_STYLES) expect(roomOwned(r, [], has)).toBe(true);
    expect(roomShown('room-mossy', [], has).id).toBe('room-mossy');
  });

  it('lock on: the classic room only, unless the pack is bought or the style already owned; the saved choice is kept', () => {
    useSupporter.setState({ gateQa: true });
    const has = selectHasSupporter(useSupporter.getState());
    expect(has).toBe(false);
    expect(ROOM_STYLES.filter((r) => roomOwned(r, [], has)).map((r) => r.id)).toEqual([ROOM_CLASSIC]);
    expect(lockedBySupporter(roomById('room-starry'), [], has)).toBe(true);
    expect(roomOwned(roomById('room-starry'), ['room-starry'], has)).toBe(true);
    // a saved pack style shows the classic room while it's locked (the saved id isn't touched: it's a pure answer)
    expect(roomShown('room-starry', [], has).id).toBe(ROOM_CLASSIC);
    expect(roomShown('room-starry', ['room-starry'], has).id).toBe('room-starry');
    useSupporter.setState({ unlocked: true });
    expect(roomShown('room-starry', [], selectHasSupporter(useSupporter.getState())).id).toBe('room-starry');
    // anything unknown is the classic room
    expect(roomShown('room-nope', [], true).id).toBe(ROOM_CLASSIC);
  });
});

describe('when "Look inside" is offered (features/house/rules.ts peekOffered)', () => {
  const base: PeekContext = { view: 'home', cottage: true, hatched: true, cinematic: false, stepping: false, tour: false, watching: false, timelapse: false, focus: false, together: false, busy: false };
  it('on Home and the Island screen, where the cottage stands, with nothing going on', () => {
    expect(peekOffered(base)).toBe(true);
    expect(peekOffered({ ...base, view: 'garden' })).toBe(true);
  });
  it('never elsewhere, nor during a cinematic, the tiny-step moment, care, a session, onboarding, Watch mode or the time-lapse', () => {
    for (const view of ['focus', 'studio', 'onboarding', 'hidden']) expect(peekOffered({ ...base, view }), view).toBe(false);
    for (const k of ['cinematic', 'stepping', 'tour', 'watching', 'timelapse', 'focus', 'together', 'busy'] as const) expect(peekOffered({ ...base, [k]: true }), k).toBe(false);
    expect(peekOffered({ ...base, cottage: false })).toBe(false);
    expect(peekOffered({ ...base, hatched: false })).toBe(false);
  });
});

describe('the lid and the camera (scene/peekInside.ts)', () => {
  const pose = (): LidPose => ({ x: 0, y: 0, z: 0, tilt: 0, dir: 0 });

  it('lifts straight up first, then tilts aside away from the camera', () => {
    const start = lidPose(0, pose());
    for (const k of ['x', 'y', 'z', 'tilt'] as const) expect(start[k]).toBeCloseTo(0, 9);
    const early = lidPose(0.3, pose());
    expect(early.y).toBeGreaterThan(0.2);
    expect(Math.hypot(early.x, early.z)).toBeLessThan(1e-9);
    expect(early.tilt).toBe(0);
    const end = lidPose(1, pose());
    expect(end.y).toBeCloseTo(LID_MOVE.up, 6);
    expect(Math.hypot(end.x, end.z)).toBeCloseTo(LID_MOVE.out, 6);
    expect(end.tilt).toBeCloseTo(LID_MOVE.tilt, 6);
    // away from the camera: the opposite side of the cottage from PEEK_AZ
    expect(Math.cos(end.dir - PEEK_AZ)).toBeLessThan(-0.8);
    let lastY = -1;
    for (let t = 0; t <= 1; t += 0.05) {
      const p = lidPose(t, pose());
      expect(p.y).toBeGreaterThanOrEqual(lastY - 1e-9);
      lastY = p.y;
    }
  });

  it('waits for the room, lifts over PEEK_T.lift, settles back, then lets the camera go; the follow eases, never jumps', () => {
    const p = new PeekInside();
    const drive = (open: boolean, ready: boolean, reduced = false) => p.drive({ open, ready, reduced, band: null, groundY: 0 });
    drive(true, false);
    for (let i = 0; i < 30; i += 1) p.update(1 / 30);
    expect(p.lift).toBe(0);
    expect(p.weight).toBe(1);
    expect(p.snap).toBe(false);
    // the follow eases out
    expect(p.followShare()).toBeGreaterThan(0);
    expect(p.followShare()).toBeLessThan(1);
    drive(true, true);
    p.update(PEEK_T.wait + 0.05);
    p.update(0.1);
    expect(p.lift).toBeGreaterThan(0);
    expect(p.lift).toBeLessThan(0.2);
    for (let i = 0; i < 60; i += 1) p.update(1 / 30);
    expect(p.lift).toBe(1);
    expect(p.active).toBe(true);
    drive(false, true);
    p.update(0.1);
    expect(p.lift).toBeLessThan(1);
    expect(p.weight).toBe(1);
    for (let i = 0; i < 60 && p.lift > PEEK_RELEASE; i += 1) p.update(1 / 30);
    p.update(1 / 30);
    expect(p.weight).toBe(0);
    for (let i = 0; i < 60; i += 1) p.update(1 / 30);
    expect(p.lift).toBe(0);
    expect(p.active).toBe(false);
  });

  it('reduced motion: a cut — the lid is off at once and on again at once, and the camera jumps (no glide)', () => {
    const p = new PeekInside();
    p.drive({ open: true, ready: true, reduced: true, band: null, groundY: 0 });
    p.update(1 / 60);
    expect(p.lift).toBe(1);
    expect(p.snap).toBe(true);
    expect(p.followShare()).toBe(0);
    p.update(1 / 60);
    expect(p.snap).toBe(false);
    p.drive({ open: false, ready: true, reduced: true, band: null, groundY: 0 });
    p.update(1 / 60);
    expect(p.lift).toBe(0);
    expect(p.snap).toBe(true);
    expect(p.followShare()).toBe(1);
  });

  it('frames the room in the band the controls leave: further back for a smaller band, the aim at its middle', () => {
    const a = peekShot(390 / 664, 30, { top: 0.1, bottom: 0.7, left: 0, right: 1 }, { dist: 0, fx: 0, fy: 0 });
    const b = peekShot(390 / 664, 30, { top: 0.1, bottom: 0.5, left: 0, right: 1 }, { dist: 0, fx: 0, fy: 0 });
    expect(b.dist).toBeGreaterThan(a.dist);
    expect(a.fx).toBeCloseTo(0.5, 6);
    expect(a.fy).toBeCloseTo(0.4, 6);
    const wide = peekShot(1280 / 800, 30, FULL_BAND, { dist: 0, fx: 0, fy: 0 });
    expect(wide.dist).toBeGreaterThan(2.4);
  });
});

describe('the cottage’s lid (props.ts)', () => {
  it('is its own group, out of static batching, where the roof always sat, with the roof (still the winter cap’s cone) and the chimney', () => {
    const c = buildCottage();
    expect(c.lid.name).toBe(COTTAGE_LID);
    expect(c.lid.userData.dynamic).toBe(true);
    expect(c.lid.parent).toBe(c.group);
    expect(c.lid.position.y).toBeCloseTo(ROOF_Y, 6);
    const kids = c.lid.children as THREE.Mesh[];
    expect(kids.map((m) => m.name)).toEqual(['roof', 'chimney']);
    expect(kids[0]!.geometry.type).toBe('ConeGeometry');
    // its ink rides in the same draw
    const ink = kids[0]!.geometry.getAttribute('aKitInk');
    let shells = 0;
    for (let i = 0; i < ink.count; i += 1) if (ink.getX(i) > 0) shells += 1;
    expect(shells).toBeGreaterThan(0);
  });
});

describe('the room in 3D (world/houseInterior.ts)', () => {
  it('builds in three draws at most, rebuilds only when the style, the kept things or Mallow’s place change, and disposes', () => {
    const room = new HouseInterior();
    const tokens = shelfTokens(ALL);
    expect(room.set({ room: roomById(ROOM_CLASSIC), tokens, mallow: 'shelf' })).toBe(true);
    expect(room.set({ room: roomById(ROOM_CLASSIC), tokens, mallow: 'shelf' })).toBe(false);
    // (a visit and the empty room both have the bed made)
    expect(room.set({ room: roomById(ROOM_CLASSIC), tokens, mallow: 'none' })).toBe(false);
    expect(room.set({ room: roomById(ROOM_CLASSIC), tokens, mallow: 'bed' })).toBe(true);
    expect(room.set({ room: roomById('room-starry'), tokens, mallow: 'bed' })).toBe(true);
    expect(room.set({ room: roomById('room-starry'), tokens: tokens.slice(0, 2), mallow: 'bed' })).toBe(true);
    const info = room.info();
    expect(info.room).toBe('room-starry');
    expect(info.tokens).toBe(2);
    room.light(1);
    expect(room.info().draws).toBeLessThanOrEqual(3);
    room.light(0);
    expect(room.info().draws).toBeLessThanOrEqual(2);
    // a full shelf in every style stays light (the phone's budget: well under 30k triangles)
    for (const r of ROOM_STYLES) {
      room.set({ room: r, tokens, mallow: 'bed' });
      expect(room.info().triangles, r.id).toBeLessThan(30_000);
    }
    // the room sits exactly where the cottage does
    const c = buildCottage();
    room.group.updateMatrixWorld(true);
    expect(room.group.matrixWorld.equals(c.group.matrixWorld)).toBe(true);
    // a kept thing's place in the world (its button's anchor) is inside the cottage
    const w = room.tokenWorld(tokens[0]!, new THREE.Vector3());
    expect(Math.hypot(w.x - c.group.position.x, w.z - c.group.position.z)).toBeLessThan(0.6 * COTTAGE_SCALE);
    const scene = new THREE.Group();
    scene.add(room.group);
    room.dispose();
    expect(room.group.parent).toBeNull();
    expect(room.group.children.filter((o) => (o as THREE.Mesh).isMesh)).toHaveLength(0);
  });
});

describe('Mallow in its house during a peek (scene/houseWorld.ts)', () => {
  const ctx = (o: Partial<HouseContext> = {}): HouseContext => ({ view: 'home', stage: 3, cottage: true, sleepInside: false, reduced: false, lowStim: false, cinematic: false, busy: false, bedtime: false, tour: false, rain: false, snap: true, night: 0, ...o });
  const vfx = { burst: () => undefined, emit: () => undefined } as unknown as VfxSystem;

  it('its place: in bed asleep inside, by the shelf on a visit, none outside', () => {
    expect(mallowPlace({ inside: true, reason: 'sleep' })).toBe('bed');
    expect(mallowPlace({ inside: true, reason: 'visit' })).toBe('shelf');
    expect(mallowPlace({ inside: false, reason: null })).toBe('none');
  });

  for (const [why, o, place] of [
    ['asleep inside: in its bed, leaning back on the pillow', { sleepInside: true }, 'bed'],
    ['on a visit: by the shelf, upright, facing the peek', {}, 'shelf'],
  ] as const) {
    it(`${why}; drawn only while the lid is up, hidden again after`, () => {
      const c = buildCottage();
      const house = new HouseWorld(c.group, c.chimneyTop);
      const pet = new PetRig(3);
      const P = pet.root.position;
      if (place === 'shelf') house.force('in');
      const step = (extra: Partial<HouseContext>, n = 4) => {
        for (let i = 0; i < n; i += 1) {
          pet.root.scale.setScalar(0.9);
          house.update(1 / 30, ctx({ ...o, ...extra }), true);
          house.apply(1 / 30, pet, P, { x: P.x, z: P.z, face: 0 }, ctx({ ...o, ...extra }), vfx);
        }
      };
      // (in at once: reduced motion, so no walk is needed for the test)
      step({ reduced: true }, 90);
      expect(house.frame.phase).toBe('inside');
      expect(house.rigHidden).toBe(true);
      expect(house.peekPlace).toBe('none');
      step({ reduced: true, peek: 1, peekOpen: true });
      expect(house.peekPlace).toBe(place);
      expect(house.rigHidden).toBe(false);
      expect(pet.root.visible).toBe(true);
      // at its spot in the room (the cottage's frame → the world)
      const at = new THREE.Vector3(MALLOW_AT[place].x, MALLOW_AT[place].y, MALLOW_AT[place].z).applyMatrix4(c.group.matrixWorld);
      expect(P.distanceTo(at)).toBeLessThan(1e-6);
      expect(P.y).toBeGreaterThan(groundHeight(c.group.position.x, c.group.position.z));
      // smaller, to fit (a marshmallow), its tap target with it
      expect(house.rigScale).toBeLessThan(0.6);
      expect(pet.root.scale.x).toBeCloseTo(0.9 * house.rigScale, 6);
      const tilt = 2 * Math.acos(Math.min(1, Math.abs(pet.root.quaternion.w)));
      if (place === 'bed') expect(tilt).toBeCloseTo(BED_RECLINE, 4);
      else expect(tilt).toBeCloseTo(0, 6);
      // a visit doesn't run out while someone looks
      if (place === 'shelf') {
        step({ reduced: true, peek: 1, peekOpen: true }, 30 * 50);
        expect(house.frame.phase).toBe('inside');
      }
      // the lid back on: hidden as before, no tilt left
      step({ reduced: true, peek: 0, peekOpen: false });
      expect(house.peekPlace).toBe('none');
      expect(house.rigHidden).toBe(true);
      expect(pet.root.visible).toBe(false);
      expect(pet.root.quaternion.w).toBeCloseTo(1, 6);
      expect(house.rigScale).toBe(1);
      pet.dispose();
    });
  }

  it('outside: never drawn inside (the bed is made and empty)', () => {
    const c = buildCottage();
    const house = new HouseWorld(c.group, c.chimneyTop);
    const pet = new PetRig(3);
    const P = pet.root.position.set(0, 0, 0);
    house.update(1 / 30, ctx({ peek: 1, peekOpen: true }), false);
    house.apply(1 / 30, pet, P, null, ctx({ peek: 1, peekOpen: true }), vfx);
    expect(house.peekPlace).toBe('none');
    expect(pet.root.visible).toBe(true);
    expect(P.length()).toBe(0);
    // and no visit starts while someone looks
    expect(house.maybeVisit(ctx({ peek: 1, peekOpen: true }))).toBe(false);
    pet.dispose();
  });
});

describe('the peek’s bridge (scene/peekBridge.ts): QA and what the room is handed', () => {
  beforeEach(() => {
    clearPeekQa();
    useSupporter.setState({ gateQa: null, unlocked: false });
  });

  it('`room=<id>` shows a style whatever is saved; `auto` gives the saved one back; `peek=1|0` opens and closes', () => {
    expect(peekRoomStyle().id).toBe(roomShown(usePet.getState().room, usePet.getState().owned, true).id);
    expect(peekQa('room', 'room-sunny')).toBe(true);
    expect(peekRoomStyle().id).toBe('room-sunny');
    peekQa('room', 'auto');
    expect(peekRoomStyle().id).toBe(ROOM_CLASSIC);
    expect(peekQa('peek', '1')).toBe(true);
    expect(usePeek.getState().open).toBe(true);
    peekQa('peek', '0');
    expect(usePeek.getState().open).toBe(false);
    expect(peekQa('house', 'in')).toBe(false);
  });

  it('the shelf from the saves, the same list until they change; a keepsake’s drawing and a postcard’s tint for the room', () => {
    useExpeditions.setState({ keepsakes: [{ id: 'ks-little-bell', expeditionId: 'a', world: 'env-meadow', at: 0, dateKey: '2026-11-02' }], stories: [] });
    useProfile.setState({ pressedFlowers: [] });
    useProgress.setState({ postcards: [] });
    const a = peekTokens();
    expect(a.map((t) => t.key)).toEqual(['keepsake:ks-little-bell']);
    expect(peekTokens()).toBe(a);
    useProfile.setState({ pressedFlowers: [{ id: 'daisy', day: '2026-11-03' }] });
    expect(peekTokens()).not.toBe(a);
    expect(peekHost.keepsakeSticker('ks-little-bell')).toBe('bell');
    expect(peekHost.postcardTint(POSTCARDS[0]!.id)).toBe(POSTCARDS[0]!.tint);
    expect(peekHost.postcardTint('nope')).toBeNull();
  });
});
