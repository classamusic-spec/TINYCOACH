/** GAME 07 — Clean-Up Time: drag (or tap) each toy into the basket. */
import { useRef, useState, type ComponentType } from 'react';
import clsx from 'clsx';
import type { ActivityProps } from './types';
import { Fit, ProgressStars, useTimers } from './common';
import { HintHand, useDragOrTap } from '../controls/kit';
import { Ball, Basket, Block, Duck, Teddy, ToyCar } from '../art/things';
import type { ArtProps } from '../art/svg';
import { sfx } from '../engine/audio';

interface ToyDef {
  id: string;
  name: string;
  Art: ComponentType<ArtProps>;
  left: string;
  top: string;
  tilt: number;
}

const TOYS: ToyDef[] = [
  { id: 'ball', name: 'Ball', Art: Ball, left: '6%', top: '6%', tilt: -8 },
  { id: 'teddy', name: 'Teddy bear', Art: Teddy, left: '38%', top: '2%', tilt: 6 },
  { id: 'block', name: 'Block', Art: Block, left: '70%', top: '8%', tilt: -4 },
  { id: 'duck', name: 'Duck', Art: Duck, left: '14%', top: '34%', tilt: 10 },
  { id: 'car', name: 'Toy car', Art: ToyCar, left: '62%', top: '36%', tilt: -6 },
];

function Toy({ toy, flying, flyTo, onPut }: { toy: ToyDef; flying: boolean; flyTo: { x: number; y: number } | null; onPut: (id: string, el: HTMLElement | null) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const drag = useDragOrTap({
    disabled: flying,
    onDrop: (id) => {
      if (id === 'basket') {
        onPut(toy.id, ref.current);
        return true;
      }
      return false;
    },
    onTap: () => onPut(toy.id, ref.current),
  });
  const style = flying && flyTo
    ? { transform: `translate(${flyTo.x}px, ${flyTo.y}px) scale(0.25)`, transition: 'transform 560ms cubic-bezier(.5,-0.2,.6,1), opacity 560ms', opacity: 0.2 }
    : drag.style;
  return (
    <button
      ref={ref}
      type="button"
      aria-label={`${toy.name} — put it in the basket`}
      className="absolute z-10"
      style={{ left: toy.left, top: toy.top, ...style }}
      {...(flying ? {} : drag.handlers)}
    >
      <Fit w="min(25vw, 16vh, 140px)" style={{ transform: `rotate(${toy.tilt}deg)` }}>
        <toy.Art size="100%" />
      </Fit>
    </button>
  );
}

export function CleanUp({ hintKey, onComplete, say }: ActivityProps) {
  const [stored, setStored] = useState<string[]>([]);
  const [flying, setFlying] = useState<Record<string, { x: number; y: number }>>({});
  const [bump, setBump] = useState(0);
  const basketRef = useRef<HTMLDivElement>(null);
  const later = useTimers();

  const put = (id: string, el: HTMLElement | null) => {
    if (stored.includes(id) || flying[id]) return;
    const b = basketRef.current?.getBoundingClientRect();
    const t = el?.getBoundingClientRect();
    const delta = b && t ? { x: b.left + b.width / 2 - (t.left + t.width / 2), y: b.top + b.height * 0.35 - (t.top + t.height / 2) } : { x: 0, y: 200 };
    setFlying((f) => ({ ...f, [id]: delta }));
    sfx('toddler_clean_up');
    later(() => {
      setStored((s) => {
        const next = [...s, id];
        if (next.length === TOYS.length) {
          say('All tidy! Great helping!');
          later(onComplete, 900);
        } else {
          say(['Into the basket!', 'Tidy!', 'Nice!'][next.length % 3]!);
        }
        return next;
      });
      setBump((n) => n + 1);
    }, 560);
  };

  return (
    <div className="relative h-full w-full">
      <ProgressStars total={TOYS.length} done={stored.length} className="absolute inset-x-0 top-0 z-20" />
      <div aria-hidden className="absolute inset-x-[12%] bottom-[2%] h-[17%] rounded-[50%] border-[6px] border-dashed border-white/70 bg-[radial-gradient(ellipse_at_center,#fbe3ec_0%,#f4c3d6_62%,#eaa6c2_100%)] shadow-[0_8px_0_rgba(170,90,120,0.25)]" />
      <div className="absolute inset-x-0 top-[8%] bottom-[34%]">
        {TOYS.filter((t) => !stored.includes(t.id)).map((t) => (
          <Toy key={t.id} toy={t} flying={!!flying[t.id]} flyTo={flying[t.id] ?? null} onPut={put} />
        ))}
      </div>
      <div ref={basketRef} data-drop-id="basket" className="absolute bottom-[4%] left-1/2 -translate-x-1/2" role="img" aria-label="Toy basket">
        <div className="pointer-events-none absolute -top-[22%] left-1/2 flex -translate-x-1/2">
          {stored.map((id) => {
            const T = TOYS.find((t) => t.id === id)!;
            return (
              <Fit key={id} w="min(11vw, 7vh, 64px)" className="-mx-2 ls-pop">
                <T.Art size="100%" />
              </Fit>
            );
          })}
        </div>
        <Fit key={bump} w="min(46vw, 28vh, 250px)" className={clsx(bump > 0 && 'ls-hop')}>
          <Basket size="100%" />
        </Fit>
      </div>
      <HintHand playKey={hintKey} from={{ x: '16vw', y: '14vh' }} to={{ x: '48vw', y: '62vh' }} />
    </div>
  );
}
