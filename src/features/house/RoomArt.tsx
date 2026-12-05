/**
 * b11 (Mallow's house, track "interior"): each room style as a drawn sticker, in the kit's look (design-system/stickers
 * core.tsx: #244b3a ink, two-tone fills, the cream die-cut rim): a corner of the room — its wall and wainscot, the
 * floorboards, Mallow's bed with the style's quilt and pillow, and its lamp (a little lamp, a moon, a mushroom, a
 * sunflower) with its small touch (a plant, paper stars, moss, bunting). Read from 40 px (the peek's room row) to 72 px
 * (the Supporter pack's page). Asset names: ui__sticker__room-{classic,starry,mossy,sunny}. Lazy: the peek's controls
 * and the pack's page load it.
 */
import { Blob, Detail, INK, Line, Sticker, circle, crescent, ellipse, leaf, rrect, star, type StickerProps } from '@/design-system/stickers/core';
import { roomById, type RoomLook } from './rooms';

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k)));
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
};

function Quilt({ look }: { look: RoomLook }) {
  const [g0, g1, cuff] = look.quiltColors;
  return (
    <Blob d={rrect(10, 37, 30, 11, 4)} fill={g0} shade={shade(g0, 0.88)} off={[-1, -1.2]} sw={2.2}>
      {look.quilt === 'patches' && (
        <>
          <rect x={10} y={37} width={7.5} height={5.5} fill={g1} />
          <rect x={25} y={37} width={7.5} height={5.5} fill={g1} />
          <rect x={17.5} y={42.5} width={7.5} height={5.5} fill={g1} />
          <rect x={32.5} y={42.5} width={7.5} height={5.5} fill={g1} />
        </>
      )}
      {look.quilt === 'stripes' && [39.5, 44].map((y) => <rect key={y} x={10} y={y} width={30} height={2.2} fill={g1} />)}
      {look.quilt === 'stars' &&
        [
          [16, 42, 2.4],
          [25, 44.5, 2],
          [33, 41.5, 2.4],
        ].map(([x, y, r]) => <path key={x} d={star(x!, y!, r!, r! * 0.45)} fill={g1} />)}
      {look.quilt === 'leaves' &&
        [
          [15, 42, -30],
          [24.5, 44.5, 20],
          [33.5, 41.5, -10],
        ].map(([x, y, a]) => <path key={x} d={leaf(x!, y!, a!, 6, 2.2)} fill={g1} />)}
      <rect x={10} y={37} width={30} height={2.6} fill={cuff} />
    </Blob>
  );
}

function Lamp({ look }: { look: RoomLook }) {
  switch (look.lamp) {
    case 'classic':
      return (
        <>
          <Line d="M50 38 V31" w={2} />
          <Blob d="M44.5 31 L46.5 24 H53.5 L55.5 31 Z" fill={look.glow} shade="#f2b45a" off={[-0.8, -0.8]} sw={2} />
        </>
      );
    case 'moon':
      return (
        <>
          <Blob d={rrect(46.5, 35, 7, 3.4, 1.4)} fill="#3b4f8f" sw={1.8} />
          <Blob d={circle(50, 29, 5.6)} fill="#fff4c2" shade="#f2d779" off={[-1.2, -1]} sw={2}>
            <path d={crescent(50, 29, 5.6, 3, 5.2, 135)} fill="#f2d779" opacity={0.5} />
          </Blob>
        </>
      );
    case 'mushroom':
      return (
        <>
          <Blob d={rrect(48.3, 29, 3.6, 9, 1.6)} fill="#fff4e2" sw={1.8} />
          <Blob d="M43.5 30.5 C43.5 24 56.5 24 56.5 30.5 Z" fill="#f26f5e" shade="#d9554a" off={[-1, -0.8]} sw={2}>
            <circle cx={47.5} cy={27.6} r={1.1} fill="#fff6ea" />
            <circle cx={52.6} cy={27} r={1.3} fill="#fff6ea" />
          </Blob>
        </>
      );
    case 'sunflower':
      return (
        <>
          <Line d="M50 38 V30" w={1.8} color="#3f7a34" />
          <Blob d={leaf(50.5, 34.5, -20, 5, 1.8)} fill="#6fbf5a" sw={1.5} />
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * 360;
            return <Blob key={a} d={ellipse(50 + Math.cos((a * Math.PI) / 180) * 3.4, 26.5 + Math.sin((a * Math.PI) / 180) * 3.4, 1.9, 1.9)} fill="#ffc928" sw={1.2} />;
          })}
          <Blob d={circle(50, 26.5, 2.6)} fill="#a8642c" sw={1.4} />
        </>
      );
  }
}

function Touch({ look }: { look: RoomLook }) {
  switch (look.touch) {
    case 'plant':
      return (
        <>
          <Blob d={leaf(14, 22, -120, 7, 2.6)} fill="#6fbf5a" sw={1.6} />
          <Blob d={leaf(15.5, 22, -60, 7, 2.6)} fill="#58a84a" sw={1.6} />
          <Blob d="M11.5 22 H18 L17 27.5 H12.5 Z" fill="#d9825b" sw={1.8} />
        </>
      );
    case 'moss':
      return (
        <>
          <Blob d={ellipse(15, 26.5, 5, 2.4)} fill="#79b45a" shade="#5f9e3e" off={[-0.6, -0.6]} sw={1.6} />
          <Blob d={leaf(14.5, 25, -100, 6, 2)} fill="#a8db78" sw={1.4} />
        </>
      );
    case 'mobile':
      return (
        <>
          <Line d="M12 13 Q27 17 42 13" w={1} color="#8a6a52" />
          {[17, 27, 37].map((x) => (
            <Blob key={x} d={star(x, 17.8, 2.6, 1.2)} fill="#ffe07a" sw={1.2} />
          ))}
        </>
      );
    case 'bunting':
      return (
        <>
          <Line d="M12 13 Q27 17 42 13" w={1} color="#8a6a52" />
          {[
            [16, '#ff9f80'],
            [22, '#ffd25a'],
            [28, '#7fc4e8'],
            [34, '#a8db78'],
          ].map(([x, c]) => (
            <Blob key={x as number} d={`M${(x as number) - 2.4} ${14.6} H${(x as number) + 2.4} L${x} ${19.6} Z`} fill={c as string} sw={1.1} />
          ))}
        </>
      );
  }
}

/** A room style's sticker (by its id: rooms.ts ROOM_STYLES). */
export function RoomArt({ room, ...p }: StickerProps & { room: string }) {
  const look = roomById(room).look;
  return (
    <Sticker {...p}>
      {/* the room's corner: its wall and wainscot, the floorboards */}
      <Blob d={rrect(6, 8, 52, 46, 9)} fill={look.wall[0]} shade={shade(look.wall[0], 0.93)} off={[-1.6, -1.6]}>
        <rect x={6} y={33} width={52} height={11} fill={look.wall[1]} />
        <rect x={6} y={44} width={52} height={10} fill={look.floor[0]} />
        <path d="M6 44 H58 M18 44 V54 M32 44 V54 M46 44 V54" stroke={look.floor[1]} strokeWidth={1.2} />
      </Blob>
      <Touch look={look} />
      {/* the bed: headboard, pillow, the style's quilt */}
      <Blob d="M9 46 V31 C9 26 24 26 24 31 V46 Z" fill={look.bed[0]} shade={shade(look.bed[0], 0.85)} off={[-1, -1]} sw={2.2} />
      <Blob d={rrect(11, 32, 11, 5.5, 2.6)} fill={look.bed[1]} sw={1.8} />
      <Quilt look={look} />
      {/* the bedside table and its lamp */}
      <Blob d={rrect(45, 38, 10, 9, 2)} fill={look.bed[0]} shade={shade(look.bed[0], 0.85)} off={[-0.8, -0.8]} sw={2} />
      <Lamp look={look} />
      <Detail>
        <path d="M45.5 41.5 H54.5" stroke={INK} strokeWidth={0.9} strokeLinecap="round" opacity={0.5} />
      </Detail>
    </Sticker>
  );
}

export default RoomArt;
