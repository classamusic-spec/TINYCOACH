/**
 * b7 fix-layout: is the island hidden behind the open Today sheet right now? On a phone (narrower than Home's wide
 * layout, 1024 px) the open sheet covers it, unless Home is resting it for a while (`data-rest`: the tiny step's moment,
 * a card over it). Wide screens keep the sheet beside the island. Read from the page (the sheet's own attributes,
 * HomeScreen.tsx), so the moments chunk takes nothing from Home for it.
 *
 * What plays on the island waits for it: the morning reveal asked for with "Show me what changed" (Calm mode's fewer
 * surprises) rests the sheet first and plays once it is out of the way, and the day's reveal counts as seen only when it
 * played with the island in view (moments/MorningReveal.tsx).
 */
export const WIDE_HOME = '(min-width: 1024px)';

export function islandCovered(doc: Document = document): boolean {
  if (typeof window === 'undefined' || window.matchMedia?.(WIDE_HOME).matches) return false;
  const sheet = doc.querySelector<HTMLElement>('main[aria-label="Home"] section[data-open]');
  return !!sheet && !sheet.dataset.rest;
}
