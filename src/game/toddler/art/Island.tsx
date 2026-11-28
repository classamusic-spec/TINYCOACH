/**
 * env__little-sprouts__island-{world} — floating island illustrations for
 * the world map. Each world gets its own silhouette set and props.
 */
import type { ReactNode } from 'react';
import type { WorldId } from '../engine/activities';
import { worldDef } from '../worlds/worlds';
import { Cloud, Flower, LilyPad, Moon, Mushroom, MusicNote, Rainbow, Star } from './nature';
import { Balloon, WateringCan } from './things';
import { COLORS } from '../activities/logic';
import { Svg, useSvgId, VGrad, type ArtProps } from './svg';

function Place({ x, y, s, children }: { x: number; y: number; s: number; children: ReactNode }) {
  return <g transform={`translate(${x - s / 2} ${y - s / 2})`}>{children}</g>;
}

function Tree({ x, y, s = 1, color = '#6FBF4A', dark = '#3E7A25', blossom = false }: { x: number; y: number; s?: number; color?: string; dark?: string; blossom?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-5 0 C -6 -14, -4 -26, -2 -34 L 4 -34 C 5 -24, 7 -12, 6 0 Z" fill="#A8703F" stroke="#6E4524" strokeWidth={3} strokeLinejoin="round" />
      <circle cx={0} cy={-50} r={24} fill={color} stroke={dark} strokeWidth={3.5} />
      <circle cx={-16} cy={-40} r={15} fill={color} stroke={dark} strokeWidth={3.5} />
      <circle cx={16} cy={-40} r={15} fill={color} stroke={dark} strokeWidth={3.5} />
      <circle cx={0} cy={-46} r={20} fill={color} />
      <ellipse cx={-8} cy={-60} rx={8} ry={4} fill="#fff" opacity={0.45} transform="rotate(-25 -8 -60)" />
      {blossom &&
        [
          [-12, -54],
          [10, -58],
          [14, -38],
          [-18, -36],
          [2, -42],
        ].map(([bx, by], i) => <circle key={i} cx={bx} cy={by} r={3.2} fill="#FFC3D5" stroke="#E07C9C" strokeWidth={1.2} />)}
    </g>
  );
}

function Decor({ world }: { world: WorldId }) {
  switch (world) {
    case 'sunny-garden':
      return (
        <g>
          <Tree x={70} y={100} s={0.95} />
          <Place x={212} y={84} s={46}>
            <WateringCan size={46} />
          </Place>
          {[
            [118, 104, '#F7A8BE', '#C8566E'],
            [146, 112, '#FFF2B8', '#D9A21A'],
            [176, 104, '#BFD8FF', '#4F7FD0'],
            [104, 118, '#FFC9A6', '#D9774A'],
            [192, 120, '#F7A8BE', '#C8566E'],
          ].map(([x, y, c, d], i) => (
            <Place key={i} x={x as number} y={y as number} s={30}>
              <Flower size={30} petal={c as string} petalDark={d as string} stem />
            </Place>
          ))}
          <path d="M236 112 L236 96 M252 114 L252 98 M268 110 L268 94 M232 102 L272 100" stroke="#B98A5A" strokeWidth={4} strokeLinecap="round" />
        </g>
      );
    case 'rainbow-meadow':
      return (
        <g>
          <Place x={150} y={58} s={170}>
            <Rainbow size={170} />
          </Place>
          <Place x={82} y={80} s={46}>
            <Balloon size={46} color={COLORS[0]!} />
          </Place>
          <Place x={222} y={76} s={42}>
            <Balloon size={42} color={COLORS[2]!} />
          </Place>
          <Place x={200} y={98} s={38}>
            <Balloon size={38} color={COLORS[3]!} />
          </Place>
          {[
            [110, 112, '#F2797B', '#B2434A'],
            [140, 118, '#FFD23F', '#C48A12'],
            [172, 114, '#A57FD8', '#6B49A8'],
          ].map(([x, y, c, d], i) => (
            <Place key={i} x={x as number} y={y as number} s={26}>
              <Flower size={26} petal={c as string} petalDark={d as string} stem />
            </Place>
          ))}
        </g>
      );
    case 'animal-forest':
      return (
        <g>
          <Tree x={74} y={104} s={1.15} color="#5DB35A" dark="#2E6E3A" />
          <Tree x={226} y={100} s={0.95} color="#7FC765" dark="#3E7A25" blossom />
          <Tree x={150} y={84} s={0.8} color="#4E9F45" dark="#2E6E3A" />
          <Place x={118} y={112} s={34}>
            <Mushroom size={34} />
          </Place>
          <Place x={188} y={116} s={28}>
            <Mushroom size={28} />
          </Place>
        </g>
      );
    case 'music-pond':
      return (
        <g>
          <ellipse cx={150} cy={106} rx={78} ry={22} fill="#7FD3F0" stroke="#2A8FB8" strokeWidth={3.5} />
          <ellipse cx={130} cy={100} rx={30} ry={5} fill="#fff" opacity={0.45} />
          <Place x={114} y={108} s={34}>
            <LilyPad size={34} />
          </Place>
          <Place x={184} y={104} s={30}>
            <LilyPad size={30} />
          </Place>
          <Place x={150} y={112} s={24}>
            <Flower size={24} petal="#FFC9E0" petalDark="#D46FA0" />
          </Place>
          <Place x={96} y={62} s={30}>
            <MusicNote size={30} />
          </Place>
          <Place x={206} y={56} s={26}>
            <MusicNote size={26} color="#7FD6C8" dark="#2A8F80" />
          </Place>
        </g>
      );
    case 'moon-garden':
      return (
        <g>
          <Place x={150} y={50} s={64}>
            <Moon size={64} />
          </Place>
          {[
            [70, 44, 18],
            [230, 40, 22],
            [200, 72, 14],
            [96, 76, 12],
          ].map(([x, y, s], i) => (
            <Place key={i} x={x!} y={y!} s={s!}>
              <Star size={s} />
            </Place>
          ))}
          <Place x={104} y={106} s={38}>
            <Mushroom size={38} glow />
          </Place>
          <Place x={196} y={108} s={30}>
            <Mushroom size={30} glow />
          </Place>
          <Tree x={240} y={108} s={0.75} color="#7F8FD8" dark="#3E4FA8" />
        </g>
      );
  }
}

export function Island({ world, locked = false, ...p }: ArtProps & { world: WorldId; locked?: boolean }) {
  const def = worldDef(world);
  const dirt = useSvgId('dirt');
  const grass = useSvgId('grass');
  return (
    <Svg {...p} viewBox="0 0 300 230" title={p.title ?? def.name}>
      <defs>
        <VGrad id={dirt} from="#D99A62" to="#8A5530" />
        <VGrad id={grass} from={def.grass[0]} to={def.grass[1]} />
      </defs>
      <ellipse cx={150} cy={222} rx={70} ry={6} fill="#24402F" opacity={0.08} />
      <path d="M22 110 C 40 150, 90 190, 150 216 C 210 190, 260 150, 278 110 Z" fill={`url(#${dirt})`} stroke="#5E3A1E" strokeWidth={5} strokeLinejoin="round" />
      <path d="M48 140 C 100 150, 200 150, 252 140 M80 172 C 120 180, 180 180, 220 172" fill="none" stroke="#F3C08A" strokeWidth={4} opacity={0.5} strokeLinecap="round" />
      <path d="M96 176 C 92 190, 98 198, 92 206 M204 176 C 210 188, 204 196, 210 204 M150 200 C 152 212, 146 218, 150 226" fill="none" stroke="#6E4524" strokeWidth={3.5} strokeLinecap="round" />
      <circle cx={118} cy={160} r={6} fill="#B8875A" stroke="#5E3A1E" strokeWidth={2.5} />
      <circle cx={190} cy={150} r={4.5} fill="#B8875A" stroke="#5E3A1E" strokeWidth={2.5} />
      <ellipse cx={150} cy={106} rx={136} ry={44} fill={`url(#${grass})`} stroke="#2E6E3A" strokeWidth={5} />
      <path
        d="M16 110 C 24 126, 34 118, 40 128 C 48 136, 58 124, 66 134 C 76 142, 86 130, 96 138 C 108 146, 118 134, 128 142 C 140 148, 150 136, 160 142 C 172 148, 182 136, 194 140 C 206 144, 214 132, 224 136 C 236 140, 244 128, 254 130 C 266 132, 276 120, 284 110"
        fill="none"
        stroke="#2E6E3A"
        strokeWidth={5}
        strokeLinecap="round"
      />
      <ellipse cx={110} cy={86} rx={50} ry={10} fill="#fff" opacity={0.18} />
      <Decor world={world} />
      {locked && (
        <g>
          <ellipse cx={150} cy={106} rx={140} ry={60} fill="#fff" opacity={0.55} />
          <Place x={110} y={84} s={140}>
            <Cloud size={140} face sleepy />
          </Place>
          <Place x={196} y={92} s={110}>
            <Cloud size={110} />
          </Place>
        </g>
      )}
    </Svg>
  );
}
