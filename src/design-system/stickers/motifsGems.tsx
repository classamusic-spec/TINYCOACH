/**
 * Stamp motifs, part 4: gems — one chunky brilliant cut (flat table, crown facets, pointed pavilion) in six
 * palettes: Starbloom's crystals, Prism's gems and its pale diamond. Light from the upper left: bright crown
 * facets on that side, deep pavilion facets toward the lower right, a white glint. Asset names: ui__sticker__{key}.
 */
import type { PostcardStamp } from '@/game/rules/postcards';
import { Blob, Detail, Gloss, Sticker, poly, sparkle, type StickerComponent, type StickerProps } from './core';

type Pt = readonly [number, number];

// Girdle corners (D, H), table corners (A, C) with the crown's top point B between them, the crown's lower
// points on the girdle (E, G) and the culet (P). One silhouette, so one ink line and one die-cut rim.
const D: Pt = [7.5, 25.5];
const H: Pt = [56.5, 25.5];
const A: Pt = [20, 12.5];
const B: Pt = [32, 12.5];
const C: Pt = [44, 12.5];
const E: Pt = [25.5, 25.5];
const G: Pt = [38.5, 25.5];
const P: Pt = [32, 54.5];

const facet = (...pts: Pt[]) => poly(pts);
const OUTLINE = facet(D, A, C, H, P);

/** hi → deep runs from the brightest crown facet to the darkest pavilion facet. */
const GEMS = {
  violet: { hi: '#f1e4fe', light: '#dcc2fa', main: '#c69cf4', shade: '#9a6ad8', deep: '#7c4cc0' },
  blue: { hi: '#dcecfe', light: '#b8d9fb', main: '#8fc2f8', shade: '#5aa0ec', deep: '#3986de' },
  // Prism's pale diamond: cream and warm straw facets with a cool lilac shade, so it still reads on cream.
  pale: { hi: '#ffffff', light: '#fffbe8', main: '#ede5c8', shade: '#d6ccef', deep: '#b6aae0' },
  amber: { hi: '#fff2cf', light: '#ffe4a6', main: '#ffd27a', shade: '#f2a63c', deep: '#d98626' },
  cyan: { hi: '#dcfcfc', light: '#bdf7f8', main: '#8ff0f2', shade: '#37d4e0', deep: '#1fb0c6' },
  teal: { hi: '#daf6ee', light: '#b6ecdf', main: '#8fe0cc', shade: '#5cbaa6', deep: '#3f9a8a' },
} as const;

function GemMotif({ tone, ...p }: StickerProps & { tone: keyof typeof GEMS }) {
  const t = GEMS[tone];
  return (
    <Sticker {...p}>
      <Blob d={OUTLINE} fill={t.main}>
        {/* crown: ▲▼▲▼▲, brightest on the left */}
        <path d={facet(D, A, E)} fill={t.light} />
        <path d={facet(A, B, E)} fill={t.hi} />
        <path d={facet(E, B, G)} fill={t.main} />
        <path d={facet(B, C, G)} fill={t.light} />
        <path d={facet(G, C, H)} fill={t.shade} />
        {/* pavilion: three long facets down to the culet */}
        <path d={facet(D, E, P)} fill={t.main} />
        <path d={facet(E, G, P)} fill={t.light} />
        <path d={facet(G, H, P)} fill={t.shade} />
        <path d={facet([47, 37], H, P)} fill={t.deep} opacity={0.7} />
        <g fill="none" stroke={t.deep} strokeWidth={1.1} strokeLinejoin="round" opacity={0.4}>
          <path d={`M${D[0]} ${D[1]}H${H[0]}`} />
          <path d={`M${A[0]} ${A[1]}L${E[0]} ${E[1]}L${B[0]} ${B[1]}L${G[0]} ${G[1]}L${C[0]} ${C[1]}`} />
          <path d={`M${E[0]} ${E[1]}L${P[0]} ${P[1]}L${G[0]} ${G[1]}`} />
        </g>
        <path d="M14.5 29.5 L23.5 44" stroke="#fff" strokeWidth={1.8} strokeLinecap="round" opacity={0.7} />
      </Blob>
      <Detail>
        <path d={sparkle(17.5, 20.5, 3.6)} fill="#fff" />
      </Detail>
      <Gloss x={28} y={17.4} rx={2.4} ry={1.2} rot={-12} o={0.9} />
      <Blob d={sparkle(54.5, 9.5, 4.6)} fill="#fff6c8" sw={1.6} />
    </Sticker>
  );
}

export const GemVioletSticker = (p: StickerProps) => <GemMotif tone="violet" {...p} />;
export const GemBlueSticker = (p: StickerProps) => <GemMotif tone="blue" {...p} />;
export const GemPaleSticker = (p: StickerProps) => <GemMotif tone="pale" {...p} />;
export const GemAmberSticker = (p: StickerProps) => <GemMotif tone="amber" {...p} />;
export const GemCyanSticker = (p: StickerProps) => <GemMotif tone="cyan" {...p} />;
export const GemTealSticker = (p: StickerProps) => <GemMotif tone="teal" {...p} />;

/** Keyed by the postcard `stamp` field. */
export const GEM_STAMPS = {
  'gem-violet': GemVioletSticker,
  'gem-blue': GemBlueSticker,
  'gem-pale': GemPaleSticker,
  'gem-amber': GemAmberSticker,
  'gem-cyan': GemCyanSticker,
  'gem-teal': GemTealSticker,
} as const satisfies Partial<Record<PostcardStamp, StickerComponent>>;
