/**
 * The one green call-to-action recipe (D-067): fill, white foreground and the candy lip colour (`--btn-lip`, used by
 * `btn-candy` and by round controls that draw their own lip). White labels stay at ≥ 4.5:1 on every row a glyph
 * touches (measured on rendered buttons: the lightest glyph row sits ~38% down the fill, ≈4.9:1 there, ≈4.6:1 even
 * with the desktop hover brightening); only the top highlight above the label is lighter. Primary buttons use it, and
 * so does every other green control that carries a white label or icon (Home's "+", the Habits check, Coach's send
 * button and step numbers, the reload card, the parent gate's lock). Each control keeps its own shape and size.
 * High contrast drops the gradient for the solid strong primary and its own foreground colour (a background colour
 * alone sat under the gradient, so `hc:` used to change nothing).
 */
export const ctaGreen =
  'bg-[linear-gradient(180deg,#4a9457_0%,#1d5a34_100%)] text-white [--btn-lip:#164428] hc:bg-none hc:bg-primary-strong hc:text-on-primary';
