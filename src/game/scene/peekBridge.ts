/**
 * b11 (Mallow's house, track "interior"): WorldCanvas ↔ the peek inside, kept out of WorldCanvas and WorldDirector so
 * their hooks stay one line each (as the marks' and the finds' are). Light on purpose: it rides in the always-loaded 3D
 * chunk, so the room itself (its geometry, the room styles, the shelf's rules) is a lazy chunk (scene/peekRoom.ts),
 * fetched as the peek opens and let go once the roof has settled back. Once a frame, after the director's update:
 *
 * - reads the peek's store (features/house/peekStore.ts) and drives the director's peek (scene/peekInside.ts: the camera
 *   above the cottage, the lid) — only where the cottage stands, on Home or the Island screen, outside a cinematic;
 * - runs the room while it lives (the style, the kept things, the bed made or Mallow in it), handing it what it needs
 *   from the app (`peekHost`: the style that shows, what the shelf shows, a keepsake's drawing, a postcard's tint), so
 *   the room's chunk imports none of the first load's stores or rules;
 * - publishes what the peek shows back to the store (the lid, where Mallow is, the room, each kept thing's place on
 *   screen for its button, whether the island is busy for a peek), only when it changes.
 *
 * QA (`__THREE_GAME_TEST_HOOKS__.setState`): `peek=1|0` (open or close it, the controls with it), `room=<id>|auto` (a
 * style shown whatever is saved). Diagnostics: `peek` (open, the roof's lift and the lid, the room, the kept things,
 * Mallow drawn and where, the camera, the room's cost).
 */
import type * as THREE from 'three';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { closePeek, NO_WORLD, openPeek, usePeek, type PeekTokenSpot, type PeekWorld } from '@/features/house/peekStore';
import { roomById, roomShown, type RoomStyle } from '@/features/house/rooms';
import { keepsakeById } from '@/game/rules/expeditionStories';
import { shelfTokens, type ShelfToken } from '@/game/rules/houseShelf';
import { postcardById } from '@/game/rules/postcards';
import { mallowPlace } from '@/game/world/houseRoom';
import { groundHeight } from '@/game/world/island';
import { HOUSE } from '@/game/world/layout';
import { cottageShown } from '@/game/world/walkMap';
import { useExpeditions } from '@/stores/expeditionStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { selectHasSupporter, useSupporter } from '@/stores/supporterStore';
import type { PeekRoom, PeekRoomHost } from './peekRoom';
import type { DirectorInput, WorldDirector } from './WorldDirector';

const chunk = lazyModule(() => import('./peekRoom'));

let room: PeekRoom | null = null;
let roomOf: WorldDirector | null = null;
let loading = false;

/** QA overrides (cleared by the hooks' `clear()`): a style shown whatever is saved. */
const qa: { room: string | null } = { room: null };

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
export function peekRoomStyle(): RoomStyle {
  if (qa.room) return roomById(qa.room);
  const pet = usePet.getState();
  return roomShown(pet.room, pet.owned, selectHasSupporter(useSupporter.getState()));
}

/** What the room's chunk needs from the app. */
export const peekHost: PeekRoomHost = {
  room: peekRoomStyle,
  tokens: peekTokens,
  keepsakeSticker: (id) => keepsakeById(id)?.sticker ?? '',
  postcardTint: (id) => postcardById(id)?.tint ?? null,
};

/** The island is busy for a peek (care props, Sunshine, the tiny-step moment, the opening shot). */
function worldBusy(director: WorldDirector): boolean {
  return director.care.showing || director.sunshine.active || director.step.active || !!director.intro.playing;
}

let lastWorld: PeekWorld = NO_WORLD;

/** Once a frame (WorldCanvas, after the director's update). */
export function peekFrame(director: WorldDirector, camera: THREE.Camera, input: DirectorInput): void {
  if (roomOf !== director) {
    room?.dispose();
    room = null;
    roomOf = director;
  }
  const st = usePeek.getState();
  const here = cottageShown(input.environment) && director.house.cottageHere && (input.view === 'home' || input.view === 'garden') && !input.cinematic && input.stage > 0;
  const open = st.open && here;
  // the room's chunk, fetched as the peek opens (built once it lands)
  if (open && !room) {
    const mod = chunk.get();
    if (mod) room = new mod.PeekRoom(director, peekHost);
    else if (!loading) {
      loading = true;
      void chunk.load().then((m) => {
        loading = false;
        // (it couldn't load: the peek closes, the interface never stays hidden)
        if (!m) closePeek();
      });
    }
  }
  // where Mallow is (its house's own timeline: in bed, by the shelf, or out), whether or not it is drawn yet
  const f = director.house.frame;
  const where = mallowPlace({ inside: f.phase === 'inside', reason: f.reason });
  const ready = !!room && director.peek.lift >= 0.999;
  const spots: PeekTokenSpot[] | null = room ? room.frame(director, camera, input, where, ready) : lastWorld.tokens.length ? [] : null;
  director.peek.drive({ open, ready: !!room, reduced: input.reduced, band: st.band, groundY: groundHeight(HOUSE.x, HOUSE.z) });
  // once the roof is back on, the room goes
  if (room && !open && !director.peek.active) {
    room.dispose();
    room = null;
  }
  // what the peek shows, for its controls (only when it changes)
  const was = lastWorld;
  const world: PeekWorld = {
    ready: ready && !!room,
    lift: Math.round(director.peek.lift * 20) / 20,
    mallow: where,
    room: room?.room || was.room,
    tokens: spots ?? was.tokens,
    busy: worldBusy(director),
  };
  if (was.ready !== world.ready || was.lift !== world.lift || was.mallow !== world.mallow || was.room !== world.room || was.tokens !== world.tokens || was.busy !== world.busy) {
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
    qa.room = !val || val === 'auto' ? null : val;
    return true;
  }
  return false;
}

export function clearPeekQa(): void {
  qa.room = null;
}

/** Diagnostics: the `peek` block. */
export function peekDiagnostics(director: WorldDirector) {
  const st = usePeek.getState();
  const lid = director.peek.lid;
  const info = room?.info() ?? null;
  return {
    ...director.peek.info(),
    /** The store's open (the controls show). */
    asked: st.open,
    room: room?.room || lastWorld.room,
    roomQa: qa.room,
    roofLift: +director.peek.lift.toFixed(3),
    lid: { x: +lid.x.toFixed(3), y: +lid.y.toFixed(3), z: +lid.z.toFixed(3), tilt: +lid.tilt.toFixed(3) },
    built: !!room,
    interior: info?.interior ?? null,
    tokens: info?.tokens ?? [],
    tokensShown: room ? (info?.tokensShown ?? 0) : 0,
    shelfKey: info?.shelfKey ?? '',
    mallow: { drawn: director.house.peekPlace !== 'none' && director.pet.root.visible, where: director.house.peekPlace, scale: +director.house.rigScale.toFixed(3) },
  };
}
