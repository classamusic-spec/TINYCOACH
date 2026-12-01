/**
 * The islands layer the WorldDirector holds (one field, one update call): this person's islets (world/islets.ts) and
 * rooted plants (world/rooted.ts), plus what the companion's walk map needs from them (each plant as a small obstacle,
 * and a look-out spot toward the newest islet's bridge). Hidden during onboarding (like the visitors).
 */
import * as THREE from 'three';
import type { IsletId } from '@/game/rules/islets';
import type { VfxSystem } from '@/game/vfx/VfxSystem';
import { IsletLayer, type IsletInfo } from './islets';
import { PlantLayer, type PlantInfo, type PlantView } from './rooted';
import type { Piece } from './walkMap';

/** What the islands show (built by WorldCanvas from the islands store; QA hooks can override it). */
export interface IslandsInput {
  /** Arrived islets, in arrival order (slot 0 first). */
  islets: readonly IsletId[];
  plants: readonly PlantView[];
}

export interface IslandsWalk {
  /** Plants as low obstacles for the walk map. */
  plants: readonly { x: number; z: number; r: number; top: number }[];
  /** The newest islet (Mallow's look-out spot faces it), or null. */
  islet: { x: number; z: number } | null;
}

const NONE: IslandsInput = { islets: [], plants: [] };
const NO_PIECES: readonly Piece[] = [];

export class IslandsLayer {
  readonly group = new THREE.Group();
  readonly islets: IsletLayer;
  readonly plants: PlantLayer;
  private walk: IslandsWalk = { plants: [], islet: null };
  /** Changes whenever the walk map needs rebuilding (plants placed, a new islet). */
  walkKey = '';
  private isletsOut: IsletInfo[] = [];
  private seenVersions = -1;
  /** Reveal framing: the slot Home's camera looks at while its card is up (-1: none) and how far it has turned. */
  private focusSlot = -1;
  private focusW = 0;
  private readonly shotTarget = new THREE.Vector3();
  private readonly shotOffset = new THREE.Vector3();
  private readonly framed = { x: 0.5, y: 0.5 };
  private last: { input: IslandsInput | null; env: string; pieces: readonly Piece[] | null } = { input: null, env: '', pieces: null };

  constructor(vfx?: VfxSystem) {
    this.group.name = 'islands';
    this.group.userData.dynamic = true;
    this.islets = new IsletLayer(vfx);
    this.plants = new PlantLayer(vfx);
    this.group.add(this.islets.mesh, this.plants.mesh);
  }

  /**
   * Once a frame: what to show (`input`), where (`env` and its measured pieces nudge plant spots and bridge ends), night
   * (lamps glow) and reduced motion (fades only).
   */
  update(dt: number, o: { input?: IslandsInput | null; env: string; pieces?: readonly Piece[]; night: number; reduced: boolean; hidden: boolean }): void {
    const input = o.input ?? NONE;
    this.group.visible = !o.hidden;
    const pieces = o.pieces ?? NO_PIECES;
    const l = this.last;
    // (the input is memoized by WorldCanvas: an ordinary frame compares three references and moves on)
    if (input !== l.input || o.env !== l.env || pieces !== l.pieces) {
      l.input = input;
      l.env = o.env;
      l.pieces = pieces;
      this.islets.set(input.islets, o.env, pieces, o.reduced);
      this.plants.set(input.plants, o.env, pieces, o.reduced);
    }
    this.islets.update(dt, o.night, o.reduced);
    this.plants.update(dt, o.night, o.reduced);
    // (the camera's own glide smooths this; reduced motion: framings snap, like every view change)
    const want = this.focusSlot >= 0 && this.focusSlot < this.islets.count ? 1 : 0;
    this.focusW = o.reduced ? want : this.focusW + (want - this.focusW) * (1 - Math.exp(-dt * 3));
    if (Math.abs(this.focusW - want) < 0.001) this.focusW = want;
    // (only when either layer was rebuilt: no work, and nothing allocated, on an ordinary frame)
    const versions = this.islets.version * 4096 + this.plants.version;
    if (versions !== this.seenVersions) {
      this.seenVersions = versions;
      const newest = this.islets.newest();
      this.walkKey = `${this.islets.version}.${this.plants.version}`;
      this.walk = { plants: this.plants.obstacles(), islet: newest ? { x: newest.x, z: newest.z } : null };
    }
  }

  /** While an islet's reveal card is up: look at slot `slot` (null: back to the usual framing). */
  setFocus(slot: number | null): void {
    this.focusSlot = slot ?? -1;
  }

  /**
   * Home's framing during a reveal (WorldDirector.updateCamera): blends the view's target, offset and screen focus
   * toward a three-quarter look at the new islet — from the island's side of it, swung toward the front, so the bridge
   * leads in — framed above the card on phones and left of it on wide screens. Mutates `target` and `offset`; returns
   * the screen focus (a reused object). A no-op (the inputs back) when nothing is being revealed.
   */
  frame(view: string, portrait: boolean, target: THREE.Vector3, offset: THREE.Vector3, fx: number, fy: number): { x: number; y: number } {
    const f = this.framed;
    f.x = fx;
    f.y = fy;
    const w = this.focusW;
    const slot = this.islets.slots()[this.focusSlot] ?? this.islets.slots()[this.islets.count - 1];
    if (w <= 0.0005 || view !== 'home' || !slot) return f;
    // (aimed a little toward the island, so the bridge leads into the shot)
    const d = Math.hypot(slot.x, slot.z) || 1;
    this.shotTarget.set(slot.x - (slot.x / d) * 0.3, slot.top + 0.4, slot.z - (slot.z / d) * 0.3);
    // from the islet toward the island, swung ~50° toward the front (+z), 24° above the horizon
    const toIsland = Math.atan2(-slot.z, -slot.x);
    const swing = Math.sin(toIsland + 0.87) > Math.sin(toIsland - 0.87) ? 0.87 : -0.87;
    const az = toIsland + swing;
    const el = 0.42;
    // (a phone's view is narrow: it stands back to fit the islet and its bridge across the open middle of the screen)
    const dist = portrait ? 11 : 6.4;
    this.shotOffset.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).multiplyScalar(dist);
    target.lerp(this.shotTarget, w);
    offset.lerp(this.shotOffset, w);
    // phones: the open middle between the HUD, the care buttons and the card at the bottom; wide: left of the card
    f.x = fx + ((portrait ? 0.43 : 0.31) - fx) * w;
    f.y = fy + ((portrait ? 0.32 : 0.48) - fy) * w;
    return f;
  }

  /** For buildWalkMap: plant obstacles and the newest islet. */
  walkInput(): IslandsWalk {
    return this.walk;
  }

  /** QA / diagnostics. */
  info(): { islets: IsletInfo[]; plants: readonly PlantInfo[] } {
    return { islets: this.islets.info(this.isletsOut).map((i) => ({ ...i })), plants: this.plants.info().map((p) => ({ ...p })) };
  }

  dispose(): void {
    this.islets.dispose();
    this.plants.dispose();
  }
}
