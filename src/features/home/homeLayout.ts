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

/**
 * The care button and its fan (px). The five pop straight up from the button in one evenly spaced column (owner,
 * 2026-12-03: "straight up, cleanly spaced", not the old fern-frond curl): they stay along the screen's right edge, so
 * they never cover Mallow (left of centre) or reach the sheet. The button is 56 px, the five 46 px (44 px touch targets
 * or more), `space` px apart (never less than `minSpace`).
 */
export const FAN = { trigger: 56, item: 46, edge: 16, gap: 12, space: 10, minSpace: 2 } as const;

/**
 * Where the first `n` fanned-out buttons' centres go, relative to the care button's centre (px, y down), first (Water)
 * to last: a straight column up the right edge, `FAN.space` apart, closing up evenly (to `FAN.minSpace`) when it nearly
 * fits the room above the button's centre. With no room for it (a phone held sideways) the same evenly spaced line runs
 * left from the button instead. It never reaches past the room it's given (up to 6 px of the margin under the HUD may go).
 */
export function fanOffsets(n: number, roomUp = Infinity, roomLeft = Infinity): { x: number; y: number }[] {
  const half = FAN.trigger / 2;
  // the spacing that fits n buttons in `room` (from the button's centre to the far edge of the last), or null
  const fit = (room: number): number | null => {
    if (half + n * (FAN.item + FAN.space) <= room + 6) return FAN.space;
    const g = (room + 6 - half) / n - FAN.item;
    return g >= FAN.minSpace ? g : null;
  };
  const along = (g: number) => Array.from({ length: n }, (_, i) => half + g + FAN.item / 2 + i * (FAN.item + g));
  const up = fit(roomUp);
  if (up !== null) return along(up).map((d) => ({ x: 0, y: -d }));
  return along(fit(roomLeft) ?? FAN.minSpace).map((d) => ({ x: -d, y: 0 }));
}

/**
 * How the Today sheet moves on phones (its `top`, and its fade in Watch mode or an evolution): the person's own pulls
 * keep a spring; a move Home makes for them (`auto`: a rest, "make way", coming back) eases in and out, gentler and
 * longer in Calm mode. b6: under reduced motion every move, Home's too, happens in one step, with no slide and no fade
 * (round 3 faded a rest out and in, and the open list showed half-transparent over Mallow for a few frames).
 */
export function sheetMove({ reduce, auto, calm }: { reduce: boolean; auto: boolean; calm: boolean }) {
  if (reduce) return { duration: 0 } as const;
  if (auto) return { duration: calm ? 0.8 : 0.5, ease: calm ? ([0.45, 0, 0.25, 1] as const) : ([0.4, 0, 0.2, 1] as const) };
  return { type: 'spring', stiffness: 240, damping: 30 } as const;
}
