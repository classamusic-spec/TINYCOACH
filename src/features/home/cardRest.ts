/**
 * b4 r2 (home, UI 3): no card ever covers Mallow's face. Every card or dialog that opens on Home rests low on phones
 * (centred, just above the screen's bottom edge) and on the right on wide screens (over the Today panel, Mallow in view
 * to its left). On phones the camera frames Mallow in the band above the card (cardWatch.ts `cardBand`), the way
 * onboarding frames the hatch above its card (D-117), and the card's scrim darkens only behind the card, so Mallow
 * stays lit.
 *
 * Each card marks its panel `data-home-card`; Home watches the page for them (cardWatch.ts, a small chunk Home fetches
 * as it opens) and reads where the highest one rests. This module is the part every screen's first load carries.
 */
import { create } from 'zustand';
import { HOME_CARD_REST } from '@/design-system';

export { HOME_CARD_SCRIM } from '@/design-system';

/**
 * True while a card on a phone's Home takes the message lane's room for Mallow (a tall card on a short screen:
 * cardWatch.ts `cardBand`). Mallow's lines wait meanwhile (ThoughtBubble), so a line never sits on its face.
 */
export const useLaneTaken = create<{ taken: boolean }>(() => ({ taken: false }));

/** The frame inside a Home card's full-screen layer: low and centred on phones, on the right on wide screens. */
export const HOME_CARD_FRAME = `relative min-h-full ${HOME_CARD_REST}`;
