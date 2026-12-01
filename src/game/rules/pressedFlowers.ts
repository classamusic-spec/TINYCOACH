/**
 * The welcome-back gift: a pressed flower for the "Pressed flowers" page (Garden → Keepsakes), instead of currency.
 *
 * - One flower per welcome back, at most once a week (WelcomeBack.tsx, recap.ts `welcomeGiftDue`).
 * - A fixed order, the same for everyone: no odds, no rarity, every flower equal. After the last one the book
 *   starts a second pressing in the same order.
 * - It never grows with time away: a long break brings one flower, like a short one.
 *
 * Ids are saved (profileStore `pressedFlowers`): keep them forever. Names live here (screen-reader text and the
 * gift card); the drawings and each flower's little note ride in a lazy chunk (stickers/pressedFlowers.tsx).
 */
export const PRESSED_FLOWERS = [
  { id: 'forget-me-not', name: 'Forget-me-not' },
  { id: 'daisy', name: 'Meadow daisy' },
  { id: 'buttercup', name: 'Buttercup' },
  { id: 'violet', name: 'Sweet violet' },
  { id: 'clover', name: 'Clover blossom' },
  { id: 'cornflower', name: 'Cornflower' },
  { id: 'poppy', name: 'Little poppy' },
  { id: 'lavender', name: 'Lavender sprig' },
  { id: 'pansy', name: 'Pansy' },
  { id: 'sweet-pea', name: 'Sweet pea' },
  { id: 'chamomile', name: 'Chamomile' },
  { id: 'primrose', name: 'Primrose' },
  { id: 'bluebell', name: 'Bluebell' },
  { id: 'cosmos', name: 'Cosmos' },
  { id: 'snowdrop', name: 'Snowdrop' },
  { id: 'heather', name: 'Heather sprig' },
] as const;

export type PressedFlowerId = (typeof PRESSED_FLOWERS)[number]['id'];

export const isPressedFlowerId = (v: unknown): v is PressedFlowerId => PRESSED_FLOWERS.some((f) => f.id === v);

/** The flower the next welcome gift brings: the fixed order, from the start again after the last. */
export const nextPressedFlower = (pressedSoFar: number): PressedFlowerId =>
  PRESSED_FLOWERS[Math.max(0, Math.floor(pressedSoFar)) % PRESSED_FLOWERS.length]!.id;

export const pressedFlowerName = (id: string): string => PRESSED_FLOWERS.find((f) => f.id === id)?.name ?? 'Pressed flower';
