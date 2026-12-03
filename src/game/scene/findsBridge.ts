/**
 * WorldCanvas ↔ finds on the island (explore, flavor pass), kept out of WorldCanvas and WorldDirector so their hooks
 * stay one line each: the finds layer (world/finds.ts) joins the director's scene on its first frame and is updated
 * from WorldCanvas's frame; its input is memoized from the finds store, the days showed up and today; the QA hooks and
 * the diagnostics block live here too.
 *
 * What shows: every find so far, except one whose card hasn't been shown yet ("Show me where" reveals it as the card
 * closes), with each seed at its sprout stage. Hidden during onboarding, like the islands.
 */
import * as THREE from 'three';
import { allFindOrder, FIND_IDS, isFindId, sproutStage, type FindId } from '@/game/rules/finds';
import { FindLayer, setFindLookQa, stageFor, type FindView } from '@/game/world/finds';
import { findSpotIn } from '@/game/world/findSpots';
import { NIGHT } from '@/game/world/palette';
import { todayKey } from '@/game/services/progression';
import { comeHome, depart, packTrip, RETURN_AFTER_MS } from '@/game/services/expeditions';
import { firstIsletArrived, isTripPlaceId } from '@/game/rules/tripPlaces';
import { useExpeditions } from '@/stores/expeditionStore';
import { useFinds } from '@/stores/findsStore';
import { usePet } from '@/stores/petStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { localHour } from '@/utils/time';
import { resolveFocus, useIslandFocus } from './islandFocus';
import type { DirectorInput, WorldDirector } from './WorldDirector';

/** QA overrides (cleared by the hooks' `clear()`): the first N finds of this person's order, every seed's stage. */
const qa: { n?: number; stage?: number } = {};
let qaVersion = 0;

let layer: FindLayer | null = null;
let layerOf: WorldDirector | null = null;
/** Today (the user's logical day), looked up once a second, not every frame. */
let today = '';
let todayAt = 0;

const memo: { deps: unknown[]; value: FindView[] } = { deps: [null, null, null, null, '', -1], value: [] };

/** The layer's input: memoized, so an ordinary frame hands it the same array (and allocates nothing). */
export function findsInput(today: string): readonly FindView[] {
  const f = useFinds.getState();
  const p = useProgress.getState();
  const d = memo.deps;
  if (d[0] === f.found && d[1] === f.unseen && d[2] === p.showedUpDays && d[3] === p.deckSeed && d[4] === today && d[5] === qaVersion) return memo.value;
  memo.deps = [f.found, f.unseen, p.showedUpDays, p.deckSeed, today, qaVersion];
  if (qa.n !== undefined) {
    // (arc: the first 36 in this person's order, then the seasons' finds)
    memo.value = allFindOrder(p.deckSeed)
      .slice(0, qa.n)
      .map((id) => ({ id, stage: stageFor(id, qa.stage ?? 3) }));
    return memo.value;
  }
  const hidden = new Set(f.unseen);
  memo.value = f.found.filter((x) => !hidden.has(x.id)).map((x) => ({ id: x.id, stage: stageFor(x.id, sproutStage(x.dateKey, p.showedUpDays, today)) }));
  return memo.value;
}

/** Once a frame (WorldCanvas, after the director's update): place and animate the finds for this place. */
export function findsFrame(director: WorldDirector, dt: number, input: DirectorInput): void {
  if (!layer || layerOf !== director) {
    layer?.dispose();
    layer = new FindLayer();
    layerOf = director;
    director.root.add(layer.mesh);
  }
  const now = Date.now();
  if (now - todayAt > 1000 || !today) {
    todayAt = now;
    today = todayKey();
  }
  layer.set(findsInput(today), input.environment, input.reduced);
  // (hidden during onboarding, like the islands)
  layer.mesh.visible = layer.count > 0 && input.view !== 'onboarding';
  layer.update(dt, NIGHT.value, input.reduced);
}

/**
 * Dev-only QA (never in production builds: it writes the trip record): `trip=packed` packs today's bag now (its place
 * from this person's order), `trip=away` sets it off, `trip=home` or `trip=home:<place>` brings a trip home with its
 * story waiting in the mailbox (packing one first if none is out; `<place>` a rules/tripPlaces.ts id).
 */
function tripQa(v: string): void {
  if (!import.meta.env.DEV) return;
  const [what, place] = v.split(':');
  const now = Date.now();
  const s = useSettings.getState();
  const p = useProgress.getState();
  const today = todayKey();
  const clock = { now, today, hour: localHour(new Date(now), s.timeZone), sleep: { bedtimeHour: s.bedtimeHour, wakeHour: s.wakeHour } };
  useExpeditions.getState().apply((d) => {
    let next = d.current ? d : packTrip(d, { dateKey: today, world: usePet.getState().environment, seed: p.deckSeed, islets: firstIsletArrived(p.showedUpDays, today) ? 1 : 0, places: usePet.getState().owned }, now);
    if (place && isTripPlaceId(place) && next.current?.kind === 'trip') next = { ...next, current: { ...next.current, place } };
    if (what === 'packed') return next;
    next = depart(next, clock);
    if (what === 'away') return next;
    return comeHome(next, { ...clock, now: now + RETURN_AFTER_MS + 60_000 });
  });
}

/**
 * QA (`__THREE_GAME_TEST_HOOKS__.setState`): `finds=<n>|all|auto` (the first n finds of this person's order; seeds
 * grown), `findStage=0…3|auto` (every seed's stage while `finds=` shows), `findGrow` (play the arrival again), and, in
 * dev builds, `trip=packed|away|home|home:<place>`. Returns true when the key was one of these.
 */
export function findsQa(k: string, v: string | undefined, reduced: boolean): boolean {
  switch (k) {
    case 'trip':
      if (v) tripQa(v);
      return true;
    case 'finds':
      if (!v || v === 'auto') delete qa.n;
      else qa.n = v === 'all' ? FIND_IDS.length : Math.max(0, Math.min(FIND_IDS.length, Math.floor(Number(v) || 0)));
      break;
    case 'findStage':
      if (!v || v === 'auto') delete qa.stage;
      else qa.stage = Math.max(0, Math.min(3, Math.floor(Number(v) || 0)));
      break;
    case 'findGrow':
      layer?.play(reduced);
      return true;
    case 'findLook': {
      // "<id>:<turn>:<elev>" tries a find's "Show me where" view (radians); "<id>" alone clears it
      const [id, turn, elev] = (v ?? '').split(':');
      if (id) setFindLookQa(id, turn === undefined ? null : { turn: Number(turn) || 0, ...(elev ? { elev: Number(elev) } : {}) });
      return true;
    }
    default:
      return false;
  }
  qaVersion += 1;
  return true;
}

export function clearFindsQa(): void {
  delete qa.n;
  delete qa.stage;
  qaVersion += 1;
}

/** Diagnostics: each placed find and where it lands on screen (0..1, y down; z > 1 = behind), and the focus asked for. */
export function findsDiagnostics(camera: THREE.Camera, env: string) {
  const v = new THREE.Vector3();
  const screen = (x: number, y: number, z: number) => {
    v.set(x, y, z).project(camera);
    return { x: +((v.x + 1) / 2).toFixed(4), y: +((1 - v.y) / 2).toFixed(4), z: +v.z.toFixed(4) };
  };
  const focus = useIslandFocus.getState().focus;
  const target = resolveFocus(focus);
  return {
    count: layer?.info().length ?? 0,
    visible: !!layer?.mesh.visible,
    triangles: layer ? Math.round(layer.mesh.geometry.getAttribute('position').count / 3) : 0,
    version: layer?.version ?? 0,
    placed: (layer?.info() ?? []).map((p) => ({ ...p, screen: screen(p.x, p.y + 0.03, p.z) })),
    focus: focus ? { ...focus, target, screen: target ? screen(target.x, 0.05, target.z) : null } : null,
    spot: (id: string) => (isFindId(id) ? findSpotIn(id as FindId, env) : null),
  };
}
