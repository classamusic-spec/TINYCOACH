/**
 * b11 (Mallow's house, track "interior"): the peek's room at run time — a lazy chunk with the room's geometry
 * (world/houseInterior.ts), fetched by scene/peekBridge.ts when the peek opens and let go once the roof has settled
 * back, so the always-loaded 3D chunk carries none of it.
 *
 * Once a frame while it lives: the room in the style the host says (the saved `room`, shown while the person has it, or
 * QA's), with what they have kept and the bed made or Mallow in it; its lamp follows the evening; a new style while it
 * shows brings a few soft sparkles (none under reduced motion or low stimulation: a cut); and each kept thing's place
 * on screen for its button, only when it moves.
 *
 * Everything from the app's stores and rules comes through the host (`PeekRoomHost`, peekBridge.ts): this chunk imports
 * none of them (importing them here regrouped the first load's shared chunks: +1.8 KB, measured).
 */
import * as THREE from 'three';
import type { PeekTokenSpot } from '@/features/house/peekStore';
import type { RoomStyle } from '@/features/house/rooms';
import { shelfKey, type ShelfToken } from '@/game/rules/houseShelf';
import type { MallowPlace } from '@/game/world/houseRoom';
import { HouseInterior, type InteriorLookup } from '@/game/world/houseInterior';
import type { DirectorInput, WorldDirector } from './WorldDirector';

/** What the room needs from the app (peekBridge.ts `peekHost`). */
export interface PeekRoomHost extends InteriorLookup {
  /** The style showing now. */
  room: () => RoomStyle;
  /** What the shelf shows now (memoized on the saves: the same array until they change). */
  tokens: () => ShelfToken[];
}

export class PeekRoom {
  readonly interior = new HouseInterior();
  private roomId = '';
  private spotsKey = '';
  private readonly v = new THREE.Vector3();

  constructor(
    director: WorldDirector,
    private readonly host: PeekRoomHost,
  ) {
    director.root.add(this.interior.group);
  }

  /**
   * This frame's room (`where`: where Mallow is; `ready`: the lid is off, so the kept things are in view). Returns the
   * kept things' places on screen when they changed (null: as before).
   */
  frame(director: WorldDirector, camera: THREE.Camera, input: DirectorInput, where: MallowPlace, ready: boolean): PeekTokenSpot[] | null {
    const room = this.host.room();
    const tokens = this.host.tokens();
    const changed = this.interior.set({ room, tokens, mallow: where, lookup: this.host });
    this.interior.light(director.nightNow);
    if (changed && this.roomId !== '' && room.id !== this.roomId && ready && !input.reduced && !input.lowStim) {
      this.interior.group.localToWorld(this.v.set(0, 0.32, 0));
      director.vfx.burst('sparkle', this.v, { count: 14, color: ['#fff6c8', '#ffe27a', '#ffffff'], speed: 0.9, up: 0.5, gravity: 0.1, size: 0.08, life: 1.1, spread: 0.5 });
    }
    this.roomId = room.id;
    if (!ready) {
      if (this.spotsKey === '') return null;
      this.spotsKey = '';
      return [];
    }
    let key = '';
    const next: PeekTokenSpot[] = [];
    for (const t of tokens) {
      this.interior.tokenWorld(t, this.v).project(camera);
      const x = (this.v.x + 1) / 2;
      const y = (1 - this.v.y) / 2;
      const shown = this.v.z < 1 && x > 0 && x < 1 && y > 0 && y < 1;
      key += `${t.key}:${x.toFixed(3)},${y.toFixed(3)},${shown ? 1 : 0};`;
      next.push({ key: t.key, kind: t.kind, id: t.id, day: t.day, x, y, shown });
    }
    if (key === this.spotsKey) return null;
    this.spotsKey = key;
    return next;
  }

  get room(): string {
    return this.roomId;
  }

  info() {
    const tokens = this.host.tokens();
    return {
      interior: this.interior.info(),
      tokens: tokens.map((t) => ({ key: t.key, kind: t.kind, slot: t.slot })),
      tokensShown: tokens.length,
      shelfKey: shelfKey(tokens),
    };
  }

  dispose(): void {
    this.interior.dispose();
  }
}
