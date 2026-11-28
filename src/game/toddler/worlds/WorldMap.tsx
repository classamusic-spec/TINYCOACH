/**
 * The Little Sprouts world map: five floating islands along a dotted trail.
 * Tap an activity bubble and the Sprout hops there first. Locked islands
 * are asleep under clouds and wake up through play (never through speed).
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router';
import clsx from 'clsx';
import { WORLDS } from './worlds';
import { activityDef, type ActivityId, type WorldId } from '../engine/activities';
import { isWorldUnlocked, mapDecorCount, totalCompletions } from '../rewards/rewards';
import { useLittleSprouts } from '../local-storage/toddlerStore';
import { Island } from '../art/Island';
import { Sprout } from '../art/Sprout';
import { Cloud, Flower, Star, Sun } from '../art/nature';
import { ArtIcon } from '../art/registry';
import { BigButton, Confetti, ParentCorner } from '../controls/kit';
import { ParentGate } from '../controls/ParentGate';
import { ParentMenu } from '../controls/ParentMenu';
import { sfx, speakIfAllowed } from '../engine/audio';
import { useRestGuard, useToddlerReducedMotion } from '../engine/hooks';
import { StickerBookIcon } from '../rewards/StickerBookIcon';
import { seededRandom } from '@/utils/id';

function useViewport() {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const fn = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', fn);
    return () => window.removeEventListener('resize', fn);
  }, []);
  return vp;
}

const BUBBLE_SLOTS: Record<number, { x: number; y: number }[]> = {
  2: [
    { x: 0.27, y: -0.06 },
    { x: 0.73, y: -0.06 },
  ],
  3: [
    { x: 0.14, y: 0.02 },
    { x: 0.5, y: -0.14 },
    { x: 0.86, y: 0.02 },
  ],
};

export function WorldMap() {
  const navigate = useNavigate();
  useRestGuard(false);
  const progress = useLittleSprouts((s) => s.progress);
  const parent = useLittleSprouts((s) => s.parent);
  const ackUnlock = useLittleSprouts((s) => s.ackUnlock);
  const setLastWorld = useLittleSprouts((s) => s.setLastWorld);
  const reduced = useToddlerReducedMotion();
  const total = totalCompletions(progress);
  const { w, h } = useViewport();
  const landscape = w > h * 1.05;
  const [sproutWorld, setSproutWorld] = useState<WorldId>(progress.lastWorld);
  const [hopKey, setHopKey] = useState(0);
  const [waking, setWaking] = useState<WorldId | null>(progress.pendingUnlock);
  const [shake, setShake] = useState<WorldId | null>(null);
  const [gate, setGate] = useState(false);
  const [menu, setMenu] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);

  const islandW = landscape ? Math.min(h * 0.44, 340) : Math.min(w * 0.66, 320);
  const islandH = islandW * (230 / 300);
  const layout = useMemo(() => {
    if (landscape) {
      const step = islandW * 1.12;
      const startX = islandW * 0.75 + 40;
      const centers = WORLDS.map((_, i) => ({ x: startX + i * step, y: h * (i % 2 === 0 ? 0.5 : 0.66) }));
      return { centers, trackW: startX * 2 + step * (WORLDS.length - 1), trackH: h };
    }
    const step = islandH * 1.45;
    const startY = islandH * 0.95 + 120;
    const centers = WORLDS.map((_, i) => ({ x: w * (i % 2 === 0 ? 0.36 : 0.64), y: startY + i * step }));
    return { centers, trackW: w, trackH: startY + step * (WORLDS.length - 1) + islandH + 80 };
  }, [landscape, w, h, islandW, islandH]);

  const decor = useMemo(() => {
    const rand = seededRandom(424242);
    return Array.from({ length: mapDecorCount(progress.stars) }, (_, k) => {
      const c = layout.centers[k % WORLDS.length]!;
      const petals = ['#F7A8BE', '#FFF2B8', '#BFD8FF', '#FFC9A6', '#DCCBF5', '#C9F2C0'];
      return {
        x: c.x + (rand() - 0.5) * islandW * 1.3,
        y: c.y + islandH * (0.42 + rand() * 0.25),
        petal: petals[k % petals.length]!,
        size: 22 + Math.round(rand() * 14),
      };
    });
  }, [progress.stars, layout, islandW, islandH]);

  const indexOf = (id: WorldId) => WORLDS.findIndex((x) => x.id === id);
  const focusWorld = waking ?? sproutWorld;

  useEffect(() => {
    const c = layout.centers[indexOf(focusWorld)];
    const el = scroller.current;
    if (!c || !el) return;
    if (landscape) el.scrollTo({ left: c.x - w / 2, behavior: reduced ? 'auto' : 'smooth' });
    else el.scrollTo({ top: c.y - h * 0.45, behavior: reduced ? 'auto' : 'smooth' });
  }, [landscape]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!waking) return;
    const t1 = window.setTimeout(() => {
      sfx('garden_unlock');
      speakIfAllowed('A new island woke up!');
    }, 500);
    const t2 = window.setTimeout(() => {
      setWaking(null);
      ackUnlock();
    }, 1800);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [waking, ackUnlock]);

  const go = (activity: ActivityId, world: WorldId) => {
    if (leaving.current) return;
    leaving.current = true;
    sfx('toddler_big_tap');
    setLastWorld(world);
    const hop = world !== sproutWorld;
    setSproutWorld(world);
    setHopKey((k) => k + 1);
    window.setTimeout(() => navigate(`/little-sprouts/play/${activity}`), hop && !reduced ? 750 : 260);
  };

  const sproutCenter = layout.centers[indexOf(sproutWorld)]!;
  const sproutSize = Math.round(islandW * 0.34);

  return (
    <div className="absolute inset-0 overflow-hidden bg-[linear-gradient(180deg,#bfe8ff_0%,#e3f4ff_45%,#fff4dc_100%)]">
      <div aria-hidden className="pointer-events-none absolute -top-16 -left-16 w-40 ls-spin-slow opacity-80">
        <Sun size="100%" face={false} />
      </div>

      <div
        ref={scroller}
        className={clsx('no-scrollbar absolute inset-0', landscape ? 'overflow-x-auto overflow-y-hidden' : 'overflow-x-hidden overflow-y-auto')}
        aria-label="World map"
      >
        <div className="relative" style={{ width: layout.trackW, height: layout.trackH }}>
          {[0.08, 0.3, 0.55, 0.8].map((f, i) => (
            <div
              key={i}
              aria-hidden
              className="ls-drift pointer-events-none absolute opacity-80"
              style={{
                left: landscape ? layout.trackW * f : (i % 2 ? w * 0.55 : -w * 0.1),
                top: landscape ? (i % 2 ? h * 0.08 : h * 0.2) : layout.trackH * f,
                width: landscape ? 220 : 180,
                animationDelay: `${i * -6}s`,
              }}
            >
              <Cloud size="100%" />
            </div>
          ))}

          <svg aria-hidden className="pointer-events-none absolute inset-0" width={layout.trackW} height={layout.trackH}>
            <path
              d={layout.centers
                .map((c, i) => {
                  const y = c.y + islandH * 0.18;
                  if (i === 0) return `M ${c.x} ${y}`;
                  const p = layout.centers[i - 1]!;
                  const py = p.y + islandH * 0.18;
                  return landscape
                    ? `C ${(p.x + c.x) / 2} ${py}, ${(p.x + c.x) / 2} ${y}, ${c.x} ${y}`
                    : `C ${p.x} ${(py + y) / 2}, ${c.x} ${(py + y) / 2}, ${c.x} ${y}`;
                })
                .join(' ')}
              fill="none"
              stroke="#ffffff"
              strokeWidth={10}
              strokeLinecap="round"
              strokeDasharray="2 22"
              opacity={0.95}
            />
          </svg>

          {decor.map((d, i) => (
            <div key={i} aria-hidden className="ls-pop pointer-events-none absolute" style={{ left: d.x - d.size / 2, top: d.y, width: d.size }}>
              <Flower size="100%" petal={d.petal} petalDark="#b66b82" />
            </div>
          ))}

          {WORLDS.map((world, i) => {
            const c = layout.centers[i]!;
            const unlocked = isWorldUnlocked(world.id, total, parent.allWorldsOpen) && waking !== world.id;
            const acts = world.activities.filter((a) => parent.enabledActivities.includes(a));
            const slots = BUBBLE_SLOTS[acts.length] ?? BUBBLE_SLOTS[3]!;
            return (
              <section
                key={world.id}
                aria-label={unlocked ? world.name : `${world.name} (still asleep)`}
                className="absolute"
                style={{ left: c.x - islandW / 2, top: c.y - islandH / 2, width: islandW, height: islandH }}
              >
                <button
                  type="button"
                  aria-label={unlocked ? world.name : `${world.name} is sleeping — keep playing to wake it`}
                  className={clsx('absolute inset-0', shake === world.id && 'ls-wiggle')}
                  onClick={() => {
                    if (unlocked) return;
                    setShake(world.id);
                    sfx('toddler_big_tap', { pitch: 0.8 });
                    speakIfAllowed('This island is still sleeping. Keep playing to wake it up!');
                    window.setTimeout(() => setShake(null), 600);
                  }}
                >
                  <div className="ls-float h-full w-full" style={{ animationDelay: `${i * -0.7}s` }}>
                    <Island world={world.id} locked={!unlocked} size="100%" />
                  </div>
                </button>
                {waking === world.id && <Confetti playKey={1} count={20} />}
                {unlocked &&
                  acts.map((a, k) => {
                    const def = activityDef(a);
                    const slot = slots[k]!;
                    const plays = progress.completions[a] ?? 0;
                    const size = Math.max(76, Math.min(96, islandW * 0.3));
                    return (
                      <div
                        key={a}
                        className="ls-pop absolute"
                        style={{ left: slot.x * islandW - size / 2, top: slot.y * islandH - size / 2, animationDelay: `${0.1 + k * 0.08}s` }}
                      >
                        <BigButton
                          label={def.name}
                          onClick={() => go(a, world.id)}
                          size={size}
                          style={{ '--tw-ring-color': `${def.tint}` } as CSSProperties}
                          className="!ring-[5px]"
                        >
                          <span className="pointer-events-none block" style={{ width: size * 0.66 }}>
                            <ArtIcon art={def.icon} size={size * 0.66} />
                          </span>
                          {plays > 0 && (
                            <span className="pointer-events-none absolute -top-1 -right-1 block w-8 drop-shadow" aria-hidden>
                              <Star size="100%" />
                            </span>
                          )}
                        </BigButton>
                      </div>
                    );
                  })}
              </section>
            );
          })}

          <div
            aria-hidden
            className="pointer-events-none absolute z-10 transition-[left,top] duration-700 ease-in-out"
            style={{ left: sproutCenter.x - sproutSize / 2, top: sproutCenter.y - islandH * 0.08 - sproutSize * 0.72, width: sproutSize }}
          >
            <div key={hopKey} className={hopKey > 0 ? 'ls-hop' : undefined}>
              <Sprout size="100%" expression={hopKey > 0 ? 'excited' : 'happy'} />
            </div>
          </div>
        </div>
      </div>

      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between px-4 pt-[calc(var(--safe-top)+14px)]">
        <div className="pointer-events-auto flex h-[4.5rem] items-center gap-2 rounded-full bg-white/85 pr-6 pl-2 shadow-[0_6px_0_rgba(0,0,0,0.05),0_14px_30px_-16px_rgba(30,60,40,0.5)]" role="img" aria-label={`${progress.stars} stars`}>
          <span className="block w-14">
            <Star size="100%" face />
          </span>
          <span className="tabular text-3xl font-bold text-[#7a5a10]">{progress.stars}</span>
        </div>
        <div className="pointer-events-auto flex items-start gap-3">
          <BigButton label="Sticker book" onClick={() => navigate('/little-sprouts/stickers')} size={76} tone="sun">
            <StickerBookIcon size={46} />
          </BigButton>
          <ParentCorner onOpen={() => setGate(true)} className="mt-3" />
        </div>
      </header>

      <ParentGate
        open={gate}
        onCancel={() => setGate(false)}
        onPass={() => {
          setGate(false);
          setMenu(true);
        }}
      />
      {menu && <ParentMenu onClose={() => setMenu(false)} />}
    </div>
  );
}
