/**
 * Week in bloom: what Mallow says when the week's card closes (WeekCard.tsx), and its thought about the week's
 * little theme now and then (services/bond.ts). In Mallow's voice (docs/design/VOICE.md): the plan or the theme said
 * back, plus one small act. Tiny, so it rides with the week card (first load, as before).
 */
export const WEEK_LINES = {
  /** "Keep my plan". */
  keep: 'Same plan. I like knowing what comes next.',
  /** "Start gentle". */
  gentle: 'A gentle week. I will go slowly too.',
  /** A little theme picked: the theme's label, as written on its button. */
  theme: (label: string) => `“${label}” it is. I wrote it on a leaf.`,
  /** Now and then during that week (an idle thought). */
  themeAgain: (label: string) => `This week is “${label}”. It is still on my leaf.`,
} as const;
