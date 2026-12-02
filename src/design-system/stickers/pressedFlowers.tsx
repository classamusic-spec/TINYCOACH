/**
 * Pressed flowers: the welcome-back gift (rules/pressedFlowers.ts), drawn as flattened specimens in the sticker kit's
 * look: #244b3a ink, two-tone fills, a fine vein on each petal, a green stem, and a strip of paper tape where the
 * flower is held in the book. One spec per flower drives four shapes of head (a ring of petals, a clover puff, a
 * spike of buds, hanging bells). Lazy: the gift card (Home) loads this module on demand; Garden imports it directly.
 * Asset names: ui__sticker__pressed-{id}.
 */
import type { PressedFlowerId } from '@/game/rules/pressedFlowers';
import { Blob, Detail, Gloss, Sticker, Tube, bloom, circle, ellipse, leaf, midrib, puffs, type StickerComponent, type StickerProps } from './core';

type Head =
  | { kind: 'ring'; n: number; petal: number; ring: number; r: number; center: string; centerShade: string; cr: number }
  | { kind: 'puff' }
  | { kind: 'spike'; buds: number }
  | { kind: 'bells'; bells: number };

interface FlowerSpec {
  name: string;
  head: Head;
  fill: string;
  shade: string;
  /** Tilt of the whole specimen on the page (degrees). */
  tilt: number;
  note: string;
}

const STEM = '#7fae58';
const LEAF = { fill: '#a3cf78', shade: '#83b35b' } as const;

const ring = (n: number, r: number, center: string, centerShade: string, petal = 0.44, ringR = 0.56, cr = 4.6): Head => ({
  kind: 'ring',
  n,
  petal,
  ring: ringR,
  r,
  center,
  centerShade,
  cr,
});

export const PRESSED_FLOWER_SPECS: Readonly<Record<PressedFlowerId, FlowerSpec>> = {
  'forget-me-not': { name: 'Forget-me-not', head: ring(5, 14, '#ffe27a', '#f5c23a'), fill: '#9ccaf2', shade: '#76ace0', tilt: -6, note: 'Found by the pond, the bluest little thing. Pressed flat in the big book.' },
  daisy: { name: 'Meadow daisy', head: ring(10, 16, '#ffd23f', '#f0b52a', 0.27, 0.7, 5.2), fill: '#fffaf0', shade: '#e8dcc3', tilt: 5, note: 'From the front lawn. It kept its sunny middle.' },
  buttercup: { name: 'Buttercup', head: ring(5, 13, '#f3c24a', '#d89a22', 0.46, 0.55, 4), fill: '#ffe15a', shade: '#f2c23a', tilt: -3, note: 'Held under your chin, it would glow yellow. Try it!' },
  violet: { name: 'Sweet violet', head: ring(5, 13.5, '#fff2a8', '#f5d96a', 0.46, 0.55, 3.6), fill: '#b79be8', shade: '#9579d4', tilt: 8, note: 'Tucked behind the mailbox, smelling sweet.' },
  clover: { name: 'Clover blossom', head: { kind: 'puff' }, fill: '#f7c3d6', shade: '#e79bb8', tilt: -5, note: 'A bee pointed it out. Very generous of the bee.' },
  cornflower: { name: 'Cornflower', head: ring(9, 15, '#5a62c9', '#454da8', 0.3, 0.68, 4.4), fill: '#7d97ec', shade: '#5f78d6', tilt: 4, note: 'Ruffly and blue, like a little party hat.' },
  poppy: { name: 'Little poppy', head: ring(4, 15, '#3f3a3a', '#2a2626', 0.52, 0.5, 4), fill: '#f6806c', shade: '#e0604e', tilt: -8, note: 'It was nodding in the breeze, so I nodded back.' },
  lavender: { name: 'Lavender sprig', head: { kind: 'spike', buds: 7 }, fill: '#b49ae6', shade: '#9479cf', tilt: 6, note: 'For sleepy afternoons. It still smells calm.' },
  pansy: { name: 'Pansy', head: ring(5, 15, '#fff0a0', '#f2cf55', 0.46, 0.55, 3.4), fill: '#a77fd9', shade: '#8660c0', tilt: -4, note: 'It has a tiny face. It looked very pleased to meet you.' },
  'sweet-pea': { name: 'Sweet pea', head: ring(3, 14, '#f9d0dc', '#eeaec2', 0.56, 0.42, 3.2), fill: '#f6a8c4', shade: '#e585aa', tilt: 9, note: 'Curled around the fence like it was giving it a hug.' },
  chamomile: { name: 'Chamomile', head: ring(12, 13, '#ffd23f', '#f0b52a', 0.24, 0.72, 5.6), fill: '#fffdf4', shade: '#ece2cb', tilt: -6, note: 'For sleepy tea and slow mornings.' },
  primrose: { name: 'Primrose', head: ring(5, 14, '#f5b829', '#df9a17', 0.45, 0.56, 3.8), fill: '#fff1a6', shade: '#f4dc72', tilt: 3, note: 'The first one out after the rain. Brave little thing.' },
  bluebell: { name: 'Bluebell', head: { kind: 'bells', bells: 3 }, fill: '#8f9cf0', shade: '#6e7bd8', tilt: -2, note: 'If you listen closely, it rings very quietly.' },
  cosmos: { name: 'Cosmos', head: ring(8, 16, '#f7d24a', '#e5b02a', 0.33, 0.66, 4.6), fill: '#f4a6cf', shade: '#e284b6', tilt: 7, note: 'It was reaching for the sky, so I helped it reach the book.' },
  snowdrop: { name: 'Snowdrop', head: { kind: 'bells', bells: 2 }, fill: '#fbfdff', shade: '#dde6ee', tilt: 4, note: 'Peeking through the frost, all on its own. Hello!' },
  heather: { name: 'Heather sprig', head: { kind: 'spike', buds: 9 }, fill: '#e3a0d2', shade: '#cb7fba', tilt: -7, note: 'From the hill path. Tough and soft at the same time.' },
};

export function pressedFlowerName(id: string): string {
  return PRESSED_FLOWER_SPECS[id as PressedFlowerId]?.name ?? 'Pressed flower';
}

export function pressedFlowerNote(id: string): string {
  return PRESSED_FLOWER_SPECS[id as PressedFlowerId]?.note ?? 'Pressed flat in the big book, just for you.';
}

const f2 = (n: number) => Number(n.toFixed(2));

/** The strip of paper tape holding the stem to the page (art pass only, no ink: it's paper). */
function Tape({ y }: { y: number }) {
  return (
    <Detail>
      <g transform={`rotate(-14 32 ${y})`}>
        <rect x={22} y={y - 3.2} width={20} height={6.4} rx={1.2} fill="#f6e7c8" opacity={0.92} />
        <rect x={22} y={y - 3.2} width={20} height={6.4} rx={1.2} fill="none" stroke="#c9ab74" strokeWidth={0.7} opacity={0.6} />
      </g>
    </Detail>
  );
}

function StemAndLeaves({ topY, side = 1 }: { topY: number; side?: 1 | -1 }) {
  const stem = `M32 ${topY} C${32 + side * 1.5} ${f2(topY + 9)} ${32 - side * 2} ${f2(topY + 16)} ${32 + side * 1} 59`;
  const ly = topY + 12;
  return (
    <>
      <Tube d={stem} w={3.4} fill={STEM} />
      <Blob d={leaf(32, ly, side > 0 ? 28 : 152, 13, 3.6)} {...LEAF} off={[-0.8, -1]} sw={2.2}>
        <path d={midrib(32, ly, side > 0 ? 28 : 152, 13)} fill="none" stroke="#5e8f3c" strokeWidth={0.9} strokeLinecap="round" />
      </Blob>
      <Blob d={leaf(32, ly + 7, side > 0 ? 160 : 20, 10, 3)} {...LEAF} off={[-0.8, -1]} sw={2.2}>
        <path d={midrib(32, ly + 7, side > 0 ? 160 : 20, 10)} fill="none" stroke="#5e8f3c" strokeWidth={0.9} strokeLinecap="round" />
      </Blob>
    </>
  );
}

function RingHead({ spec, h }: { spec: FlowerSpec; h: Extract<Head, { kind: 'ring' }> }) {
  const cx = 32;
  const cy = 21;
  const veins = Array.from({ length: h.n }, (_, i) => {
    const a = ((-90 + (i * 360) / h.n) * Math.PI) / 180;
    const r0 = h.cr + 1.2;
    const r1 = h.r * (h.ring + h.petal * 0.6);
    return `M${f2(cx + Math.cos(a) * r0)} ${f2(cy + Math.sin(a) * r0)}L${f2(cx + Math.cos(a) * r1)} ${f2(cy + Math.sin(a) * r1)}`;
  }).join('');
  return (
    <>
      <Blob d={bloom(cx, cy, h.r, h.n, -90, h.petal, h.ring)} fill={spec.fill} shade={spec.shade} off={[-1.4, -1.8]}>
        <path d={veins} fill="none" stroke={spec.shade} strokeWidth={0.9} strokeLinecap="round" opacity={0.9} />
      </Blob>
      <Blob d={circle(cx, cy, h.cr)} fill={h.center} shade={h.centerShade} off={[-0.8, -1]} sw={2}>
        <circle cx={cx - 1} cy={cy - 1} r={0.8} fill="#fff" opacity={0.5} />
      </Blob>
      <Gloss x={cx - h.r * 0.45} y={cy - h.r * 0.5} rx={2.2} ry={1.2} rot={-38} o={0.6} />
    </>
  );
}

function PuffHead({ spec }: { spec: FlowerSpec }) {
  const c: [number, number, number][] = [];
  for (let i = 0; i < 9; i += 1) {
    const a = ((-200 + (i * 220) / 8) * Math.PI) / 180;
    c.push([32 + Math.cos(a) * 8.6, 22 + Math.sin(a) * 8.6, 4.4]);
  }
  c.push([32, 31, 5.2]);
  return (
    <>
      <Blob d={puffs(c)} fill={spec.fill} shade={spec.shade} off={[-1.4, -1.8]}>
        <g fill="none" stroke="#fff" strokeWidth={0.9} strokeLinecap="round" opacity={0.75}>
          <path d="M27 17 l1.6 3 M32 14.6 l0 3.4 M37 17 l-1.6 3 M24.6 23 l3 1 M39.4 23 l-3 1 M30 26 l1 2.6 M34.4 26 l-1 2.6" />
        </g>
      </Blob>
      <Gloss x={28} y={17.5} rx={2.4} ry={1.3} rot={-35} o={0.65} />
    </>
  );
}

function SpikeHead({ spec, buds }: { spec: FlowerSpec; buds: number }) {
  const items = Array.from({ length: buds }, (_, i) => {
    const t = i / (buds - 1);
    const y = 34 - t * 24;
    const side = i % 2 === 0 ? -1 : 1;
    const x = 32 + side * (2.6 - t * 1.4);
    const r = 3.4 - t * 1.1;
    return { x, y, r };
  });
  return (
    <>
      <Tube d="M32 36 L32 9" w={2.6} fill={STEM} />
      {items.map((b) => (
        <Blob key={`${b.x}-${b.y}`} d={ellipse(b.x, b.y, b.r, b.r * 1.25)} fill={spec.fill} shade={spec.shade} off={[-0.6, -0.8]} sw={1.9} />
      ))}
      <Gloss x={30.6} y={14} rx={1} ry={0.6} rot={-30} o={0.7} />
    </>
  );
}

function BellsHead({ spec, bells }: { spec: FlowerSpec; bells: number }) {
  const arch = 'M32 36 C32 22 34 14 44 13';
  const at = bells === 3 ? [[35.5, 18], [40, 14.6], [45.2, 15.2]] : [[38, 16], [45, 15.4]];
  return (
    <>
      <Tube d={arch} w={2.6} fill={STEM} />
      {at.map(([x, y], i) => {
        const d = `M${x! - 3.4} ${y! + 1.5} C${x! - 3.6} ${y! + 7} ${x! - 4.6} ${y! + 9.2} ${x! - 5.4} ${y! + 10} L${x! - 2} ${y! + 9} L${x!} ${y! + 10.6} L${x! + 2} ${y! + 9} L${x! + 5.4} ${y! + 10} C${x! + 4.6} ${y! + 9.2} ${x! + 3.6} ${y! + 7} ${x! + 3.4} ${y! + 1.5} Q${x!} ${y! - 1.2} ${x! - 3.4} ${y! + 1.5}Z`;
        return <Blob key={i} d={d} fill={spec.fill} shade={spec.shade} off={[-0.8, -1]} sw={2} />;
      })}
      <Gloss x={at[0]![0]! - 1.4} y={at[0]![1]! + 4} rx={0.9} ry={1.6} rot={10} o={0.7} />
    </>
  );
}

function PressedFlower({ spec, ...p }: StickerProps & { spec: FlowerSpec }) {
  const h = spec.head;
  const topY = h.kind === 'ring' ? 21 + h.r * 0.75 : h.kind === 'puff' ? 33 : 36;
  return (
    <Sticker {...p}>
      <g transform={`rotate(${spec.tilt} 32 34)`}>
        <StemAndLeaves topY={topY} side={spec.tilt >= 0 ? 1 : -1} />
        {h.kind === 'ring' && <RingHead spec={spec} h={h} />}
        {h.kind === 'puff' && <PuffHead spec={spec} />}
        {h.kind === 'spike' && <SpikeHead spec={spec} buds={h.buds} />}
        {h.kind === 'bells' && <BellsHead spec={spec} bells={h.bells} />}
        <Tape y={52} />
      </g>
    </Sticker>
  );
}

export const PRESSED_FLOWER_ART = Object.fromEntries(
  (Object.keys(PRESSED_FLOWER_SPECS) as PressedFlowerId[]).map((id) => [id, (p: StickerProps) => <PressedFlower spec={PRESSED_FLOWER_SPECS[id]} {...p} />]),
) as Readonly<Record<PressedFlowerId, StickerComponent>>;

/** One pressed flower by id (decorative unless it gets a `title`). An unknown id draws nothing. */
export function PressedFlowerArt({ id, size, className, title }: StickerProps & { id: string }) {
  const Art: StickerComponent | undefined = PRESSED_FLOWER_ART[id as PressedFlowerId];
  return Art ? <Art size={size} className={className} title={title} /> : null;
}

