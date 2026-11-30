/**
 * Stamp motifs, part 2: flowers (sunflower, daisy, pink bloom, cookie bloom, lilac, tulip, dandelion).
 * Asset names: ui__sticker__{key}.
 */
import type { PostcardStamp } from '@/game/rules/postcards';
import { Blob, Detail, Gloss, Line, Sticker, Tube, bloom, circle, leaf, puffs, type StickerComponent, type StickerProps } from './core';

const FLOWERS = {
  sun: { n: 12, petal: 0.27, ring: 0.7, fill: '#ffd23f', shade: '#f0b52a', center: '#a8703c', centerShade: '#875528', cr: 9 },
  daisy: { n: 8, petal: 0.33, ring: 0.66, fill: '#fffaf0', shade: '#eadfc6', center: '#ffd23f', centerShade: '#f0b52a', cr: 7.5 },
  pink: { n: 5, petal: 0.44, ring: 0.56, fill: '#f9a8c0', shade: '#ec84a5', center: '#ffe27a', centerShade: '#f5c23a', cr: 6.6 },
  cookie: { n: 6, petal: 0.41, ring: 0.58, fill: '#f6d6a4', shade: '#e2b878', center: '#e0a65a', centerShade: '#c4863e', cr: 6.6 },
  lilac: { n: 5, petal: 0.44, ring: 0.56, fill: '#c3a6f0', shade: '#a587e0', center: '#fff2a8', centerShade: '#f5d96a', cr: 6.6 },
} as const;

function FlowerMotif({ kind, ...p }: StickerProps & { kind: keyof typeof FLOWERS }) {
  const t = FLOWERS[kind];
  const R = 24.5;
  return (
    <Sticker {...p}>
      <Blob d={bloom(32, 32.5, R, t.n, -90, t.petal, t.ring)} fill={t.fill} shade={t.shade} off={[-1.8, -2.2]}>
        {kind === 'cookie' && (
          <g fill="#7a4a26">
            {[
              [32, 15.5],
              [46.5, 24],
              [46, 41],
              [31.5, 49.5],
              [17.5, 41],
              [17.5, 24],
            ].map(([x, y]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r={1.5} />
            ))}
          </g>
        )}
      </Blob>
      <Blob d={circle(32, 32.5, t.cr)} fill={t.center} shade={t.centerShade} off={[-1.2, -1.4]} sw={2.2}>
        {kind === 'sun' && (
          <g fill="#6e4a26">
            {[
              [29, 30],
              [34, 29],
              [31, 35],
              [36, 34],
              [27.5, 35],
            ].map(([x, y]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r={1} />
            ))}
          </g>
        )}
      </Blob>
      <Gloss x={29.4} y={29.8} rx={1.8} ry={1.1} rot={-30} o={0.75} />
      <Gloss x={22} y={17} rx={2.6} ry={1.5} rot={-40} o={0.55} />
    </Sticker>
  );
}

export const FlowerSunSticker = (p: StickerProps) => <FlowerMotif kind="sun" {...p} />;
export const FlowerDaisySticker = (p: StickerProps) => <FlowerMotif kind="daisy" {...p} />;
export const FlowerPinkSticker = (p: StickerProps) => <FlowerMotif kind="pink" {...p} />;
export const FlowerCookieSticker = (p: StickerProps) => <FlowerMotif kind="cookie" {...p} />;
export const FlowerLilacSticker = (p: StickerProps) => <FlowerMotif kind="lilac" {...p} />;

/* ------------------------------------------------------------------ tulip */

const TULIP_CUP = 'M19 17.5 L25.5 23.5 L32 13.5 L38.5 23.5 L45 17.5 C46.5 29.5 42 39 32 39 C22 39 17.5 29.5 19 17.5 Z';

export function TulipSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M32 54.5 C32 49 32 44 32 37" w={4.4} fill="#7bc043" />
      <Blob d={leaf(32, 52, -150, 17, 4.6)} fill="#8cc65a" shade="#5f9e3e" off={[-1, -1.2]} sw={2.2} />
      <Blob d={leaf(32, 48, -32, 16, 4.4)} fill="#8cc65a" shade="#5f9e3e" off={[-1, -1.2]} sw={2.2} />
      <Blob d={TULIP_CUP} fill="#f78ab0" shade="#e2648f">
        <path d="M25.5 23.5 C26 30 28.5 35 32 38 M38.5 23.5 C38 30 35.5 35 32 38" fill="none" stroke="#e2648f" strokeWidth={1.6} strokeLinecap="round" />
      </Blob>
      <Gloss x={23.6} y={26} rx={1.6} ry={4} rot={14} o={0.7} />
    </Sticker>
  );
}

/* -------------------------------------------------------------- dandelion */

const PUFF = puffs(
  Array.from({ length: 11 }, (_, i) => {
    const a = ((-90 + (i * 360) / 11) * Math.PI) / 180;
    return [32 + Math.cos(a) * 14.5, 25 + Math.sin(a) * 14.5, 4.4] as const;
  }),
);

export function DandelionSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M32 55 C32 48 31.5 42 32 36" w={4} fill="#8cc65a" />
      <Blob d={leaf(32, 53, -158, 13, 3.6)} fill="#8cc65a" shade="#5f9e3e" off={[-1, -1]} sw={2} />
      <Blob d={PUFF} fill="#ffffff" shade="#e4ebf2" off={[-1.6, -2]}>
        <g stroke="#d4dee8" strokeWidth={1.1} strokeLinecap="round">
          {Array.from({ length: 11 }, (_, i) => {
            const a = ((-90 + (i * 360) / 11) * Math.PI) / 180;
            return <path key={i} d={`M32 25 L${32 + Math.cos(a) * 12} ${25 + Math.sin(a) * 12}`} />;
          })}
        </g>
      </Blob>
      <Detail>
        <circle cx={32} cy={25} r={3} fill="#d8c98a" />
      </Detail>
      <Line d="M49.5 13.5 L53 9.5" w={1.4} />
      <Blob d={circle(54, 8.6, 1.8)} fill="#ffffff" sw={1.4} />
      <Gloss x={25} y={17.5} rx={2.4} ry={1.4} rot={-38} o={0.9} />
    </Sticker>
  );
}

/** Keyed by the postcard `stamp` / keepsake `sticker` field. */
export const FLOWER_STAMPS = {
  'flower-sun': FlowerSunSticker,
  'flower-daisy': FlowerDaisySticker,
  'flower-pink': FlowerPinkSticker,
  'flower-cookie': FlowerCookieSticker,
  'flower-lilac': FlowerLilacSticker,
  tulip: TulipSticker,
  dandelion: DandelionSticker,
} as const satisfies Partial<Record<PostcardStamp, StickerComponent>>;
