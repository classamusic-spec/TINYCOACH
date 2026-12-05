/**
 * (b11, collection) Mallow's idle thoughts in the Supporter pack's island themes: one small true thing about each place
 * (Cherry hillside: pink trees, falling petals, morning light; Lantern cove: the sand, the shells, the string of six
 * paper lanterns, the boat, the long orange sky). petLines.ts merges them into BY_WORLD, so the voice lint reads them
 * there (tests/unit/voice/pools.ts lists this file).
 */
export const THEME_WORLD_LINES: Readonly<Record<'env-cherry' | 'env-cove', readonly string[]>> = {
  'env-cherry': [
    'A petal landed on the pond. It floats.',
    'Petals keep falling. I caught one. It was soft.',
    'The light here is like early morning, all day.',
    'I sat under a cherry tree. Pink on every side.',
    'Seven petals on the path. I left them there.',
  ],
  'env-cove': [
    'The lanterns are on. I counted six.',
    'The sand is warm. My feet made little dents.',
    'I found a shell by the water. It is pink inside.',
    'The sky here stays orange for a long time.',
    'The little boat is on the sand. It stays there.',
  ],
};
