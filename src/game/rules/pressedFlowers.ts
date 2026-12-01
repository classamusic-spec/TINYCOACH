/**
 * The welcome-back gift: a pressed flower for the "Pressed flowers" page (Garden → Keepsakes), instead of currency.
 *
 * - One flower per welcome back, at most once a week (WelcomeBack.tsx, recap.ts `welcomeGiftDue`).
 * - A fixed order, the same for everyone: no odds, no rarity, every flower equal. After the last one the book
 *   starts a second pressing in the same order.
 * - It never grows with time away: a long break brings one flower, like a short one.
 *
 * Ids are saved (profileStore `pressedFlowers`): keep them forever. Only the ids load with the app; names, notes and
 * drawings ride in a lazy chunk (stickers/pressedFlowers.tsx).
 */
export const PRESSED_FLOWERS = [
  'forget-me-not',
  'daisy',
  'buttercup',
  'violet',
  'clover',
  'cornflower',
  'poppy',
  'lavender',
  'pansy',
  'sweet-pea',
  'chamomile',
  'primrose',
  'bluebell',
  'cosmos',
  'snowdrop',
  'heather',
] as const;

export type PressedFlowerId = (typeof PRESSED_FLOWERS)[number];

export const isPressedFlowerId = (v: unknown): v is PressedFlowerId => PRESSED_FLOWERS.includes(v as PressedFlowerId);

/** The flower the next welcome gift brings: the fixed order, from the start again after the last. */
export const nextPressedFlower = (pressedSoFar: number): PressedFlowerId =>
  PRESSED_FLOWERS[Math.max(0, Math.floor(pressedSoFar)) % PRESSED_FLOWERS.length]!;
