/**
 * b11 (Mallow's house, track "interior"): WorldCanvas ↔ the peek inside, kept out of WorldCanvas and WorldDirector so
 * their hooks stay one line each (as the marks' and the finds' are). Once a frame, after the director's update:
 *
 * - reads the peek's store (features/house/peekStore.ts) and drives the director's peek (scene/peekInside.ts: the camera
 *   above the cottage, the lid) — only where the cottage stands, on Home or the Island screen, outside a cinematic;
 * - fetches the room's chunk as the peek opens (world/houseInterior.ts), builds the room in the person's style (the
 *   saved `room`, shown while they have it: features/house/rooms.ts `roomShown`), with what they have kept
 *   (rules/houseShelf.ts) and the bed made or Mallow in it, and disposes it once the roof has settled back;
 * - publishes what the peek shows back to the store (the lid, where Mallow is, each kept thing's place on screen for
 *   its button, whether the island is busy), only when it changes.
 *
 * QA (`__THREE_GAME_TEST_HOOKS__.setState`): `peek=1|0` (open or close it, the controls with it), `room=<id>|auto` (a
 * style shown whatever is saved). Diagnostics: `peek` (open, the lid's lift, the room, the kept things, Mallow drawn
 * and where, the camera, the room's cost).
 */
import * as THREE from 'three';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { closePeek, openPeek, usePeek, type PeekTokenSpot, type PeekWorld } from '@/features/house/peekStore';
import { isRoomId, roomById, roomShown, type RoomStyle } from '@/features/house/rooms';
import { keepsakeById } from '@/game/rules/expeditionStories';
import { shelfKey, shelfTokens, type ShelfToken } from '@/game/rules/houseShelf';
import { mallowPlace } from '@/game/world/houseRoom';
import type { HouseInterior } from '@/game/world/houseInterior';
import { groundHeight } from '@/game/world/island';
import { HOUSE } from '@/game/world/layout';
import { cottageShown } from '@/game/world/walkMap';
import { useExpeditions } from '@/stores/expeditionStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { selectHasSupporter, useSupporter } from '@/stores/supporterStore';
import type { DirectorInput, WorldDirector } from './WorldDirector';

const chunk = lazyModule(() => import('@/game/world/houseInterior'));

let interior: HouseInterior | null = null;
let interiorOf: WorldDirector | null = null;
let loading = false;

/** QA overrides (cleared by the hooks' `clear()`): a style shown whatever is saved. */
const qa: { room?: string } = {};

const tokenMemo: { deps: unknown[]; tokens: ShelfToken[] } = { deps: [], tokens: [] };
/** What the shelf shows, from the saves (memoized on them: an ordinary frame allocates nothing). */
export function peekTokens(): ShelfToken[] {
  const e = useExpeditions.getState();
  const flowers = useProfile.getState().pressedFlowers;
  const postcards = useProgress.getState().postcards;
  const d = tokenMemo.deps;
  if (d[0] !== e.keepsakes || d[1] !== e.stories || d[2] !== flowers || d[3] !== postcards) {
    tokenMemo.deps = [e.keepsakes, e.stories, flowers, postcards];
    tokenMemo.tokens = shelfTokens({ keepsakes: e.keepsakes, waiting: e.stories, flowers, postcards, knownKeepsake: (id) => !!keepsakeById(id) });
  }
  return tokenMemo.tokens;
}

/** The room style showing now: QA's, or the saved one while the person has it (the classic room otherwise). */
export function peekRoom(): RoomStyle {
  if (qa.room) return roomById(qa.room);
  const pet = usePet.getState();
  return roomShown(pet.room, pet.owned, selectHasSupporter(useSupporter.getState()));
}

/** The island is busy for a peek (care props, Sunshine, the tiny-step moment, a nap in Watch mode, the opening shot). */
function worldBusy(director: WorldDirector): boolean {
  return director.care.showing || director.sunshine.active || director.step.active || !!director.intro.playing;
}

const v = new THREE.Vector3();
let lastSpots = '';
let lastWorld: PeekWorld | null = null;

/** Once a frame (WorldCanvas, after the director's update). */
export function peekFrame(director: WorldDirector, camera: THREE.Camera, input: DirectorInput): void {
  if (interiorOf !== director) {
    interior?.dispose();
    interior = null;
    interiorOf = director;
  }
  const st = usePeek.getState();
  const here = cottageShown(input.environment) && director.house.cottageHere && (input.view === 'home' || input.view === 'garden') && !input.cinematic && input.stage > 0;
  const open = st.open && here;
  // the room's chunk, fetched as the peek opens (built once it lands)
  if (open && !interior) {
    const mod = chunk.get();
    if (mod) {
      interior = new mod.HouseInterior();
      director.root.add(interior.group);
    } else if (!loading) {
      loading = true;
      void chunk.load().then((m) => {
        loading = false;
        // (it couldn't load: the peek closes, the interface never stays hidden)
        if (!m) closePeek();
      });
    }
  }
  const f = director.house.frame;
  const room = peekRoom();
  const tokens = peekTokens();
  if (interior) {
    interior.set({ room, tokens, mallow: mallowPlace({ inside: f.phase === 'inside', reason: f.reason }) });
    interior.light(director.nightNow);
  }
  director.peek.drive({ open, ready: !!interior, reduced: input.reduced, band: st.band, groundY: groundHeight(HOUSE.x, HOUSE.z) });
  // once the roof is back on, the room goes
  if (interior && !open && !director.peek.active) {
    interior.dispose();
    interior = null;
  }
  // what the peek shows, for its controls (only when it changes)
  const ready = !!interior && director.peek.lift >= 0.999;
  let spots: PeekTokenSpot[] = lastWorld?.tokens ?? [];
  if (interior && ready) {
    let key = '';
    const next: PeekTokenSpot[] = [];
    for (const t of tokens) {
      interior.tokenWorld(t, v).project(camera);
      const x = (v.x + 1) / 2;
      const y = (1 - v.y) / 2;
      const shown = v.z < 1 && x > 0 && x < 1 && y > 0 && y < 1;
      key += `${t.key}:${x.toFixed(3)},${y.toFixed(3)},${shown ? 1 : 0};`;
      next.push({ key: t.key, kind: t.kind, id: t.id, day: t.day, x, y, shown });
    }
    if (key !== lastSpots) {
      lastSpots = key;
      spots = next;
    }
  } else if (lastSpots !== '') {
    lastSpots = '';
    spots = [];
  }
  const world: PeekWorld = {
    ready,
    lift: Math.round(director.peek.lift * 20) / 20,
    mallow: director.house.peekPlace,
    room: room.id,
    tokens: spots,
    busy: worldBusy(director),
  };
  const was = lastWorld;
  if (!was || was.ready !== world.ready || was.lift !== world.lift || was.mallow !== world.mallow || was.room !== world.room || was.tokens !== world.tokens || was.busy !== world.busy) {
    lastWorld = world;
    usePeek.setState({ world });
  }
}

/** QA keys: `peek=1|0`, `room=<id>|auto`. True when the key was the peek's. */
export function peekQa(k: string, val: string | undefined): boolean {
  if (k === 'peek') {
    if (val === '1' || val === 'on') openPeek('qa');
    else closePeek();
    return true;
  }
  if (k === 'room') {
    if (!val || val === 'auto') delete qa.room;
    else if (isRoomId(val)) qa.room = val;
    return true;
  }
  return false;
}

export function clearPeekQa(): void {
  delete qa.room;
}

/** Diagnostics: the `peek` block. */
export function peekDiagnostics(director: WorldDirector, camera: THREE.Camera) {
  const st = usePeek.getState();
  const info = interior?.info() ?? null;
  const lid = director.peek.lid;
  void camera;
  return {
    ...director.peek.info(),
    /** The store's open (the controls show). */
    asked: st.open,
    room: peekRoom().id,
    roomQa: qa.room ?? null,
    roofLift: +director.peek.lift.toFixed(3),
    lid: { x: +lid.x.toFixed(3), y: +lid.y.toFixed(3), z: +lid.z.toFixed(3), tilt: +lid.tilt.toFixed(3) },
    built: !!interior,
    interior: info,
    tokens: peekTokens().map((t) => ({ key: t.key, kind: t.kind, slot: t.slot })),
    tokensShown: interior ? peekTokens().length : 0,
    shelfKey: shelfKey(peekTokens()),
    mallow: { drawn: director.house.peekPlace !== 'none' && director.pet.root.visible, where: director.house.peekPlace, scale: +director.house.rigScale.toFixed(3) },
  };
}
