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

/** The care button's size and the fan's geometry (px): five 46 px buttons on an arc around it, up and to its left. */
export const FAN = { trigger: 56, item: 46, radius: 120, from: 88, to: 188, edge: 16, gap: 12 } as const;

/**
 * Where each fanned-out button's centre sits, relative to the care button's centre (px, y down): `n` buttons evenly on
 * an arc of `radius` from `fromDeg` to `toDeg` (0° = right, 90° = straight up).
 */
export function fanOffsets(n: number, radius = FAN.radius, fromDeg: number = FAN.from, toDeg: number = FAN.to): { x: number; y: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const a = ((fromDeg + (n > 1 ? (i * (toDeg - fromDeg)) / (n - 1) : 0)) * Math.PI) / 180;
    return { x: Math.round(Math.cos(a) * radius * 10) / 10, y: Math.round(-Math.sin(a) * radius * 10) / 10 };
  });
}
