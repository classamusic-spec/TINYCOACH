/**
 * b4 r2 (home, UI 3): where Home's open cards rest, so the camera frames Mallow in the band above them on phones
 * (cardRest.ts says why). Its own small chunk: Home fetches it as it opens, long before a card can come up.
 *
 * Each card marks its panel `data-home-card`. The panel's layout box is read (offsetTop, not its bounding box), so a
 * card still sliding in already counts where it will stop, and the camera reframes from its first frame.
 */
import { LANE_GAP } from './homeLayout';

// b4 r3 (home): the open Today sheet makes way for the tiny step's moment and for Home's cards (sheetRest.ts), in this
// same chunk
export { watchSheetRest } from './sheetRest';

/** The attribute a Home card's panel carries (`data-home-card=""`). */
export const HOME_CARD = 'data-home-card';

/** Room left between the band the camera frames Mallow in and the top of a card resting under it (px). */
export const CARD_GAP = 12;
/** A band shorter than this (share of the screen) under the lane gives the lane's room to Mallow instead. */
export const CARD_BAND_MIN = 0.2;

/**
 * The band (0..1, y from the top) while a card or dialog rests on a phone's Home. The camera frames Mallow alone in it,
 * from under the lane down to just above the card (`cardTop`, px, where the card rests). A tall card on a short screen
 * takes the lane's room too, down from under the HUD, rather than make Mallow tiny.
 */
export function cardBand({ vh, hudBottom, laneBottom, cardTop }: { vh: number; hudBottom: number; laneBottom: number; cardTop: number }) {
  const bottom = Math.min(1, Math.max(0, (cardTop - CARD_GAP) / vh));
  const lane = Math.min(0.45, Math.max(0, laneBottom / vh));
  const top = bottom - lane >= CARD_BAND_MIN ? lane : Math.min(lane, Math.max(0, (hudBottom + LANE_GAP) / vh));
  return { top, bottom: Math.max(top + 0.08, bottom), left: 0, right: 1, card: true as const };
}

/**
 * Where an element rests (px from the top of the screen), from its layout box: transforms (a card's slide-in) are left
 * out, the scrolling of the layers it sits in is counted.
 */
export function restingTop(el: HTMLElement): number {
  let y = 0;
  for (let n: HTMLElement | null = el; n; ) {
    y += n.offsetTop;
    const parent = n.offsetParent as HTMLElement | null;
    if (!parent) break;
    for (let a: HTMLElement | null = n.parentElement; a; a = a.parentElement) {
      y -= a.scrollTop;
      if (a === parent) break;
    }
    n = parent;
  }
  return y;
}

/** The highest resting top among the Home cards open now (px), or null when none is. Not counted: one leaving. */
export function homeCardTop(doc: Document = document): number | null {
  let top: number | null = null;
  for (const el of doc.querySelectorAll<HTMLElement>(`[${HOME_CARD}]`)) {
    if (el.offsetHeight <= 0 || el.closest('[inert]')) continue;
    const y = restingTop(el);
    top = top === null ? y : Math.min(top, y);
  }
  return top === null ? null : Math.round(top);
}

/**
 * Watch the page for Home cards coming and going (checked at most once a frame; cards are portaled to the body and the
 * evolution's reveal mounts inside its own layer, so the whole page is watched, and a card's layer going inert as it
 * leaves counts as it leaving) and each card for its size changing (a story's next page, a picker opening). `report`
 * gets the highest resting top (px) or null. Returns the stop.
 */
export function watchHomeCards(report: (top: number | null) => void): () => void {
  let frame = 0;
  let watched: HTMLElement[] = [];
  let last: number | null | undefined;
  const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => schedule());
  const measure = () => {
    frame = 0;
    const cards = document.querySelector(`[${HOME_CARD}]`) ? [...document.querySelectorAll<HTMLElement>(`[${HOME_CARD}]`)] : [];
    if (cards.length || watched.length) {
      for (const el of watched) if (!cards.includes(el)) ro?.unobserve(el);
      for (const el of cards) if (!watched.includes(el)) ro?.observe(el);
      watched = cards;
    }
    const t = cards.length ? homeCardTop() : null;
    if (t !== last) {
      last = t;
      report(t);
    }
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(measure);
  };
  const mo = new MutationObserver(schedule);
  mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['inert', HOME_CARD] });
  window.addEventListener('resize', schedule);
  measure();
  return () => {
    mo.disconnect();
    ro?.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', schedule);
  };
}
