/**
 * b4 r2 (home, UI 3): no card ever covers Mallow's face. Every card or dialog that opens on Home rests low on phones
 * (centred, just above the screen's bottom edge) and on the right on wide screens (over the Today panel, Mallow in view
 * to its left). On phones the camera frames Mallow in the band above the card (homeLayout.ts `cardBand`), the way
 * onboarding frames the hatch above its card (D-117), and the card's scrim darkens only behind the card, so Mallow
 * stays lit.
 *
 * Each card marks its panel `data-home-card`; Home watches the page for them (`useHomeCardTop`) and reports where the
 * highest one rests. The panel's layout box is read (offsetTop, not its bounding box), so a card still sliding in
 * already counts where it will stop, and the camera reframes from its first frame.
 */
import { useEffect, useState } from 'react';
import { create } from 'zustand';

/**
 * True while a card on a phone's Home takes the message lane's room for Mallow (a tall card on a short screen:
 * homeLayout.ts `cardBand`). Mallow's lines wait meanwhile (ThoughtBubble), so a line never sits on its face.
 */
export const useLaneTaken = create<{ taken: boolean }>(() => ({ taken: false }));

/** The attribute a Home card's panel carries (`data-home-card=""`). */
export const HOME_CARD = 'data-home-card';

/** The frame inside a Home card's full-screen layer: low and centred on phones, on the right on wide screens. */
export const HOME_CARD_FRAME =
  'relative grid min-h-full items-end justify-items-center p-3 pb-[max(12px,var(--safe-bottom))] lg:items-center lg:justify-items-end lg:p-8 lg:pr-[4%]';

/** Its scrim: darker behind the card only (below it on phones, right of it on wide screens), so Mallow stays lit. */
export const HOME_CARD_SCRIM =
  'absolute inset-0 bg-[linear-gradient(to_top,rgba(20,32,26,0.42),rgba(20,32,26,0.08)_62%,transparent)] lg:bg-[linear-gradient(to_left,rgba(20,32,26,0.38),transparent_55%)]';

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
 * Home (phones, while `active`): where the highest open card rests (px), or null. The page is watched for cards coming
 * and going (checked at most once a frame) and each card for its size changing (a story's next page, a picker opening).
 */
export function useHomeCardTop(active: boolean): number | null {
  const [top, setTop] = useState<number | null>(null);
  useEffect(() => {
    if (!active || typeof document === 'undefined' || typeof MutationObserver === 'undefined') {
      setTop(null);
      return;
    }
    let frame = 0;
    let watched: HTMLElement[] = [];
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
      setTop((p) => (p === t || (p !== null && t !== null && Math.abs(p - t) < 1) ? p : t));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    // (cards are portaled to the body; the evolution's reveal mounts inside its own layer, so the whole page is
    // watched, and a card's layer going inert as it leaves counts as it leaving)
    const mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['inert', HOME_CARD] });
    window.addEventListener('resize', schedule);
    measure();
    return () => {
      mo.disconnect();
      ro?.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      setTop(null);
    };
  }, [active]);
  return top;
}
