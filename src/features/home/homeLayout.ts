/**
 * b4/home (retention 4, "give the island room on phones"): Home's phone composition in numbers. Pure and unit tested;
 * HomeScreen measures the page and these say where things go.
 *
 * From the top of a phone screen down:
 *  - the HUD, one slim row (the badge, name · form, the growth bar and joy; the Watch button);
 *  - the message lane under it: one message at a time (a toast, or Mallow's speech: the chip on short phones, the
 *    bubble on tall ones), never over the HUD, the sheet's header or Mallow's face;
 *  - the free band the camera frames Mallow and the place's landmark in (below the lane, above the sheet);
 *  - the care button, just above the sheet at the right edge (its five actions fan out around it);
 *  - the Today sheet's one-row peek (its handle, any note waiting, the next step), right above the nav.
 */

/**
 * Ask Home's Today sheet to open (the tour and "Show me" do, to light something inside it). Its pair, the rest event,
 * is the focus batch's TODAY_REST_EVENT (features/focus/todayTools.ts).
 */
export const TODAY_OPEN_EVENT = 'tc:today-open';

/** Space between the HUD's bottom and the lane. */
export const LANE_GAP = 8;

/**
 * The lane's height: a toast or the speech chip on short phones (two lines), the bubble's three lines on tall ones.
 * Larger text makes it taller. The camera's band starts below it, so a message never reaches Mallow's face.
 */
export function laneHeight(short: boolean, textScale = 1): number {
  return Math.round((short ? 64 : 96) * Math.max(1, textScale || 1));
}

/** The resting sheet shows at least its handle and one row. */
export const PEEK_MIN = 96;
/** …and never more than this share of the screen, whatever waits in it (a note scrolls into the open sheet instead). */
export const PEEK_MAX_SHARE = 0.5;
/** Room under the peek's last row, before the nav. */
export const PEEK_PAD = 12;

/** The sheet's resting top on phones: its peek (the handle, any waiting note, the next step) sits right above the nav. */
export function peekRestTop({ vh, navTop, peek }: { vh: number; navTop: number; peek: number }): number {
  const h = Math.min(Math.max(Number.isFinite(peek) ? peek : PEEK_MIN, PEEK_MIN), vh * PEEK_MAX_SHARE);
  return Math.round(navTop - h);
}

/** The free band (0..1, y from the top) the camera frames Mallow in on phones: below the lane, down to the sheet. */
export function phoneBand({ vh, laneBottom, restTop }: { vh: number; laneBottom: number; restTop: number }) {
  const top = Math.min(0.45, Math.max(0, laneBottom / vh));
  const bottom = Math.min(1, Math.max(top + 0.2, restTop / vh));
  return { top, bottom, left: 0, right: 1 };
}

/** b4 r2: room left between the band the camera frames Mallow in and the top of a card resting under it (px). */
export const CARD_GAP = 12;
/** b4 r2: a band shorter than this (share of the screen) under the lane gives the lane's room to Mallow instead. */
export const CARD_BAND_MIN = 0.2;

/**
 * b4 r2 (UI 3: "no card ever covers Mallow's face"): the band while a card or dialog rests on a phone's Home. The camera
 * frames Mallow alone in it, from under the lane down to just above the card (`cardTop`, px, where the card rests). A
 * tall card on a short screen takes the lane's room too, down from under the HUD, rather than make Mallow tiny.
 */
export function cardBand({ vh, hudBottom, laneBottom, cardTop }: { vh: number; hudBottom: number; laneBottom: number; cardTop: number }) {
  const bottom = Math.min(1, Math.max(0, (cardTop - CARD_GAP) / vh));
  const lane = Math.min(0.45, Math.max(0, laneBottom / vh));
  const top = bottom - lane >= CARD_BAND_MIN ? lane : Math.min(lane, Math.max(0, (hudBottom + LANE_GAP) / vh));
  return { top, bottom: Math.max(top + 0.08, bottom), left: 0, right: 1, card: true as const };
}

/**
 * The care button and its fan (px). The five unfurl straight up from the button and curl a little to the left at the
 * top, like a fern frond: they stay along the screen's right edge, so they never cover Mallow (left of centre) or reach
 * the sheet, and each is 50 px+ from the next. The button is 56 px, the five 46 px (44 px touch targets or more).
 */
export const FAN = { trigger: 56, item: 46, edge: 16, gap: 12 } as const;
/** Each fanned-out button's centre, relative to the care button's centre (px, y down), first (Water) to last. */
export const FAN_PATH: readonly { x: number; y: number }[] = [
  { x: 0, y: -58 },
  { x: -6, y: -110 },
  { x: -18, y: -161 },
  { x: -36, y: -210 },
  { x: -60, y: -255 },
];

/**
 * Where the first `n` fanned-out buttons go (the path above; a sixth would continue the curl), given the room above the
 * care button's centre and to its left. The frond goes up when it fits, a little tighter if it nearly fits (its buttons
 * stay apart), and otherwise (a phone held sideways) to the left, curling up at its end: the same path turned a
 * quarter, tightened too if need be. It never reaches past the room it's given.
 */
export function fanOffsets(n: number, roomUp = Infinity, roomLeft = Infinity): { x: number; y: number }[] {
  const up = Array.from({ length: n }, (_, i) => FAN_PATH[i] ?? { x: -60 - 30 * (i - 4), y: -255 - 40 * (i - 4) });
  const reach = Math.max(...up.map((o) => -o.y));
  // never tighter than 3 px between two buttons
  let gap = Infinity;
  for (let i = 1; i < up.length; i += 1) gap = Math.min(gap, Math.hypot(up[i]!.x - up[i - 1]!.x, up[i]!.y - up[i - 1]!.y));
  const tightest = Math.min(1, (FAN.item + 3) / gap);
  const k = (room: number) => Math.min(1, Math.max(tightest, (room - FAN.item / 2) / reach));
  const scale = (f: number, turned: boolean) => up.map((o) => (turned ? { x: o.y * f, y: o.x * f } : { x: o.x * f, y: o.y * f }));
  // up whenever it fits (a few pixels of the margin under the HUD may go), otherwise to the left
  return reach * k(roomUp) + FAN.item / 2 - roomUp <= 6 ? scale(k(roomUp), false) : scale(k(roomLeft), true);
}
