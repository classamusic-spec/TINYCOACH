/**
 * env__little-sprouts__{world}__layer-* — calm, decorative scenery behind each
 * mini-game: drifting clouds (or stars at night), a rolling hill, and tufts
 * of flowers. Purely visual, never interactive, never over the play area.
 */
import type { WorldId } from '../engine/activities';
import { worldDef } from './worlds';
import { Cloud, Flower, Star } from '../art/nature';

export function WorldBackdrop({ world }: { world: WorldId }) {
  const def = worldDef(world);
  const night = world === 'moon-garden';
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${def.sky[0]} 0%, ${def.sky[1]} 72%)` }} />
      {night ? (
        <>
          {[
            [8, 18, 22],
            [26, 30, 14],
            [44, 14, 18],
            [70, 22, 16],
            [86, 36, 24],
            [58, 40, 12],
            [16, 46, 12],
          ].map(([x, y, s], i) => (
            <span key={i} className={`ls-twinkle ls-delay-${(i % 3) + 1} absolute block`} style={{ left: `${x}%`, top: `${y}%`, width: s }}>
              <Star size="100%" />
            </span>
          ))}
        </>
      ) : (
        <>
          <div className="ls-drift absolute top-[16%] left-[-6%] w-[34vw] max-w-[260px] opacity-80">
            <Cloud size="100%" />
          </div>
          <div className="ls-drift absolute top-[30%] right-[-8%] w-[28vw] max-w-[220px] opacity-70" style={{ animationDelay: '-9s' }}>
            <Cloud size="100%" />
          </div>
        </>
      )}
      <div
        className="absolute inset-x-[-10%] bottom-0 h-[24%] rounded-[50%_50%_0_0/100%_100%_0_0]"
        style={{ background: `linear-gradient(180deg, ${def.grass[0]}, ${def.grass[1]})` }}
      />
      <div
        className="absolute inset-x-[-20%] bottom-[-4%] h-[16%] rounded-[50%_50%_0_0/100%_100%_0_0] opacity-70"
        style={{ background: `linear-gradient(180deg, ${def.grass[1]}, ${def.grass[1]})` }}
      />
      {[
        { left: '3%', bottom: '17%', petal: '#F7A8BE', dark: '#C8566E', w: 34 },
        { left: '12%', bottom: '13%', petal: '#FFF2B8', dark: '#D9A21A', w: 26 },
        { left: '84%', bottom: '16%', petal: '#BFD8FF', dark: '#4F7FD0', w: 32 },
        { left: '93%', bottom: '12%', petal: '#FFC9A6', dark: '#D9774A', w: 24 },
      ].map((f, i) => (
        <span key={i} className="absolute block" style={{ left: f.left, bottom: f.bottom, width: f.w, opacity: night ? 0.55 : 0.95 }}>
          <Flower size="100%" petal={f.petal} petalDark={f.dark} stem />
        </span>
      ))}
    </div>
  );
}
