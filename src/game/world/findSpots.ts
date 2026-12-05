/**
 * Where each find sits on the island (explore, flavor pass): one fixed spot per find (`FIND_SPOTS`), in the area its
 * card names (rules/finds.ts `FIND_AREA`). Pure (no three.js): the finds layer (world/finds.ts), the "Show me where"
 * resolver and the tests read it.
 *
 * Every spot is somewhere the companion's body never reaches, so the walk map needs no change and no stroll passes
 * through a find:
 * - inside the reach of something that always stands there (the toadstool ring, the bench, the mailbox post, the
 *   lantern post), where the walking body (radius ≈ 0.5) stops short;
 * - on the pond's bank between the rim stones, within the 0.1 the body keeps off the water, or floating on the pond;
 * - beyond the stroll reach (home radius 2.0 plus the body): round the far side of the trees, at the pond's far end,
 *   outside the old fence, on the back rim, and past the front cap on the front lawn (z > 2.2).
 * Spots also keep clear of the plants' spots (with every place's nudge), the decor slots, the path's sand, the season
 * corners, the winter drifts, the year trees, the visitors, the islet bridges, the pond's stones, reeds and lily
 * pads, every place's own pieces, and each other: tests/unit/explore-finds.test.ts measures all of it in every place.
 * The numbers were found by a search over those same constraints (explore NOTES); the plants' outer ring
 * (r ≈ 2.2–3.0) is used only where a landmark already keeps plants away (the pond, the trees).
 *
 * A place whose own pieces stand on a spot (Honey bloom's giant blooms and Starlight grove's crystals where the
 * meadow's trees stood, a woodland pine) moves that find to a measured spot nearby in the same area
 * (`FIND_SPOTS_IN`), so every find shows in every place.
 */
import type { FindId } from '@/game/rules/finds';

export interface FindSpot {
  x: number;
  z: number;
  /** Turn about y (radians), so neighbours don't all face the same way. */
  yaw: number;
  /** Its footprint on the ground: the model's reach from its foot (grown, for seeds), checked by explore-finds.test.ts. */
  r: number;
  /** Floats on the water (the pond's surface instead of the ground). */
  float?: boolean;
  /** "Show me where" from its own side when the usual view is blocked (a bush, the bench, a canopy): `FocusTarget`. */
  look?: { turn?: number; elev?: number };
}

export const FIND_SPOTS: Readonly<Record<FindId, FindSpot>> = {
  // in the toadstool ring, between the stems (the ring keeps walking bodies 0.27 away)
  'blue-marble': { x: -1.170, z: -0.878, yaw: 0, r: 0.05 },
  // ("Show me where" for the four below comes from their own side: the usual view sat in a canopy, a bush or behind
  // the bench or the cottage — lead, measured with the findLook QA hook)
  thimble: { x: -1.367, z: -0.863, yaw: 0.4, r: 0.04, look: { turn: -Math.PI / 2 } },
  lavender: { x: -1.125, z: -1.179, yaw: -0.5, r: 0.08 },
  'star-anise': { x: -1.070, z: -1.044, yaw: 1.1, r: 0.05 },
  // in front of the bench (its 0.35 reach), clear of the season nook at its left end
  button: { x: -0.928, z: -1.955, yaw: 0, r: 0.04, look: { turn: Math.PI } },
  spool: { x: -0.780, z: -2.141, yaw: 0.3, r: 0.05, look: { turn: Math.PI } },
  // at the mailbox post's foot (its 0.17 reach), clear of its plinth
  'tiny-key': { x: 1.186, z: 1.852, yaw: -0.6, r: 0.06 },
  'pencil-stub': { x: 1.345, z: 1.695, yaw: 1.4, r: 0.05 },
  ticket: { x: 1.339, z: 1.830, yaw: 0.5, r: 0.05 },
  'paperclip-heart': { x: 1.159, z: 1.708, yaw: 0.2, r: 0.04 },
  // at the lantern post's foot (its 0.27 reach, past the front cap)
  crayon: { x: 0.657, z: 2.436, yaw: 0.7, r: 0.05 },
  'paper-star': { x: 0.853, z: 2.514, yaw: 0.3, r: 0.05 },
  teaspoon: { x: 0.641, z: 2.270, yaw: 2.1, r: 0.06 },
  moonstone: { x: 0.790, z: 2.210, yaw: 0, r: 0.04 },
  // on the pond's bank between the rim stones (the body keeps 0.1 off the water)
  'speckled-feather': { x: -1.463, z: 1.536, yaw: 0.9, r: 0.08 },
  'sea-glass': { x: -0.969, z: 0.858, yaw: 0.8, r: 0.05 },
  'hag-stone': { x: -1.819, z: 1.600, yaw: 0.5, r: 0.05 },
  'fan-shell': { x: -1.881, z: 0.300, yaw: -0.3, r: 0.05 },
  // floating on the pond, clear of the lily pads and the frog's corner
  'rubber-duck': { x: -2.420, z: 1.150, yaw: 0.9, r: 0.08, float: true },
  // at the pond's far end (beyond the stroll reach)
  'snail-shell': { x: -2.115, z: 1.683, yaw: -0.4, r: 0.05 },
  'moss-ball': { x: -2.211, z: 0.241, yaw: 0, r: 0.06 },
  'message-bottle': { x: -2.470, z: 1.429, yaw: 2.4, r: 0.06 },
  // on the far side of the big tree's trunk (beyond the stroll reach)
  'acorn-cap': { x: -2.048, z: -1.581, yaw: 0.2, r: 0.05 },
  pinecone: { x: -1.958, z: -1.766, yaw: 1.0, r: 0.06 },
  conker: { x: -1.817, z: -1.863, yaw: -0.5, r: 0.04 },
  // round the blossom tree's foot (beyond the stroll reach). b10: the tree moved in to (0.6, −2.65), clear of the
  // bigger cottage's roof, and these two with it, in front of its trunk
  eggshell: { x: 0.62, z: -2.27, yaw: 0.6, r: 0.04 },
  'lace-leaf': { x: 0.33, z: -2.36, yaw: -0.9, r: 0.07, look: { turn: -Math.PI / 2 } },
  // beside the stepping stones, on the front lawn past the front cap
  'poppy-pod': { x: 0.293, z: 2.620, yaw: 0.2, r: 0.13 },
  'heart-pebble': { x: 0.260, z: 2.420, yaw: 0.3, r: 0.05 },
  'toy-block': { x: 0.175, z: 2.770, yaw: 0.5, r: 0.04 },
  'spinning-top': { x: -0.458, z: 2.300, yaw: 0, r: 0.04 },
  // outside the old fence on the right rim
  fossil: { x: 3.207, z: 0.128, yaw: 0.8, r: 0.06 },
  'bottle-cap': { x: 3.157, z: 0.381, yaw: 0, r: 0.04 },
  'sunflower-seed': { x: 2.413, z: 2.117, yaw: 0, r: 0.1 },
  // the far side, on the back rim between the islets' bridges
  'maple-key': { x: -2.229, z: -2.212, yaw: 0.4, r: 0.15 },
  // (b6) behind the bench's right end, where a bush stood until it moved back to the rim (off the bench): the rim
  // spot it had is the bush's now
  whistle: { x: -0.875, z: -2.55, yaw: -0.7, r: 0.05 },
  // arc batch: the seasons' finds, found by the same search over the same constraints (arc NOTES), clear of the first
  // 36 in every place: the front lawn past the front cap (kept off the rim's edge, where "Show me where" would sit in
  // the rim grass), outside the old fence, the back rim, the pond's far end, the lantern post and a boat on the pond
  'daisy-chain': { x: -0.525, z: 2.525, yaw: 0.3, r: 0.06 },
  cherries: { x: -0.75, z: 2.625, yaw: -0.6, r: 0.05 },
  apple: { x: 0.4, z: 2.25, yaw: 0.9, r: 0.05 },
  'jingle-bell': { x: -0.575, z: 2.925, yaw: 0.2, r: 0.04 },
  'tulip-bulb': { x: 2.05, z: 2.3, yaw: 0.5, r: 0.05 },
  pinwheel: { x: 3.275, z: 0.725, yaw: -1.2, r: 0.06 },
  'tiny-pumpkin': { x: 2.75, z: 1.95, yaw: 0.8, r: 0.06 },
  'seed-packet': { x: -0.175, z: -2.025, yaw: 0.4, r: 0.05 },
  // (b10: the bucket and the red leaf step aside for the year trees, which moved here from where the bigger cottage stands)
  'sand-bucket': { x: 0.2, z: -2.25, yaw: -0.3, r: 0.06 },
  'red-leaf': { x: 0.1, z: -2.05, yaw: 1.1, r: 0.06 },
  mitten: { x: -0.925, z: -3.25, yaw: -0.5, r: 0.06 },
  'willow-twig': { x: -1.225, z: 1.6, yaw: 0.7, r: 0.07 },
  'snow-globe': { x: -1.425, z: 1.7, yaw: 0, r: 0.05 },
  walnut: { x: 0.7, z: 2.1, yaw: 0.6, r: 0.04 },
  'holly-sprig': { x: 0.7, z: 2.6, yaw: -0.4, r: 0.06 },
  'paper-boat': { x: -2.15, z: 0.825, yaw: 1.3, r: 0.06, float: true },
};

/** Places whose own pieces stand on a find's spot: the find's measured spot there (x, z). */
export const FIND_SPOTS_IN: Readonly<Record<string, Partial<Record<FindId, readonly [number, number]>>>> = {
  'env-woodland': {
    'message-bottle': [-2.369, 1.478],
  },
  'env-blossom': {
    'acorn-cap': [-1.231, -1.760],
    pinecone: [-1.824, -2.607],
    'maple-key': [-0.354, -2.727],
    // (b10: the eggshell and the lace leaf need no spot of their own here now: no bloom stands where the blossom tree is)
    conker: [-1.995, -2.704],
  },
  'env-starbloom': {
    'acorn-cap': [-2.302, -1.981],
    pinecone: [-1.996, -2.227],
    conker: [-2.396, -2.055],
    spool: [-1.321, -2.431],
  },
};

/**
 * "Show me where" views of their own in a place whose pieces block the usual one (a realm's crystal or giant bloom
 * stood where the camera would be). Measured on the phone with the findLook QA hook (lead, flavor pass).
 */
export const FIND_LOOK_IN: Readonly<Record<string, Partial<Record<FindId, NonNullable<FindSpot['look']>>>>> = {
  'env-prism': { 'blue-marble': { turn: -Math.PI / 2 }, lavender: { turn: Math.PI / 2 }, 'star-anise': { turn: Math.PI / 2 } },
  'env-blossom': { 'acorn-cap': { turn: Math.PI / 2 }, lavender: { turn: Math.PI / 2 }, 'star-anise': { turn: Math.PI / 2 }, eggshell: { turn: Math.PI } },
};

/** A find's spot in a place (environment id): its own, or the place's measured one (and its own view there). */
export function findSpotIn(id: FindId, env: string): FindSpot {
  const s = FIND_SPOTS[id];
  const o = FIND_SPOTS_IN[env]?.[id];
  const look = FIND_LOOK_IN[env]?.[id];
  if (!o && !look) return s;
  return { ...s, ...(o ? { x: o[0], z: o[1] } : {}), ...(look ? { look } : {}) };
}

/**
 * How much ground "Show me where" frames around a find (shared contract 4: `FocusTarget.r`). Finds are a few
 * centimetres across, so the frame is close: the find, its neighbours and a little ground (was 0.55: the find read as
 * a speck); the camera's near limit for small targets keeps it outside the scenery (scene/focusCamera.ts).
 */
export const FIND_FOCUS_R = 0.2;
