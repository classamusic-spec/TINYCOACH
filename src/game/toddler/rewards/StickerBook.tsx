/** The sticker book: every sticker slot, collected ones shiny, the rest as dashed outlines. */
import { useState } from 'react';
import { useNavigate } from 'react-router';
import clsx from 'clsx';
import { WORLDS } from '../worlds/worlds';
import { activityDef } from '../engine/activities';
import { stickerDef } from './rewards';
import { StickerCard } from './StickerCard';
import { useLittleSprouts } from '../local-storage/toddlerStore';
import { BigButton, ParentCorner } from '../controls/kit';
import { ParentGate } from '../controls/ParentGate';
import { ParentMenu } from '../controls/ParentMenu';
import { Island } from '../art/Island';
import { sfx, speakIfAllowed } from '../engine/audio';
import { useRestGuard } from '../engine/hooks';
import { StickerBookIcon } from './StickerBookIcon';

export function StickerBook() {
  const navigate = useNavigate();
  useRestGuard(false);
  const owned = useLittleSprouts((s) => s.progress.stickers);
  const [wiggle, setWiggle] = useState<Record<string, number>>({});
  const [gate, setGate] = useState(false);
  const [menu, setMenu] = useState(false);

  return (
    <div className="absolute inset-0 overflow-hidden bg-[linear-gradient(180deg,#fff6e2,#ffe9c8)]">
      <div className="no-scrollbar absolute inset-0 overflow-y-auto px-4 pt-[calc(var(--safe-top)+112px)] pb-10">
        <div className="mx-auto flex max-w-5xl flex-col gap-5">
          {WORLDS.map((w, wi) => {
            const ids = [...w.activities.flatMap((a) => activityDef(a).stickers), w.sticker];
            return (
              <section
                key={w.id}
                aria-label={`${w.name} stickers`}
                className="rounded-[2rem] bg-white/60 p-4 shadow-[0_8px_0_rgba(160,120,60,0.12)] ring-1 ring-[#e8d6b3]"
              >
                <div className="mb-3 flex items-center gap-3">
                  <span className="block w-16">
                    <Island world={w.id} size="100%" />
                  </span>
                  <h2 className="text-xl font-semibold text-[#6b4a1f]">{w.name}</h2>
                </div>
                <div className="flex flex-wrap gap-4">
                  {ids.map((id, k) => {
                    const def = stickerDef(id)!;
                    const has = owned.includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-label={has ? def.label : `${def.label} — not found yet`}
                        onClick={() => {
                          if (!has) {
                            sfx('toddler_big_tap', { pitch: 0.8 });
                            return;
                          }
                          setWiggle((m) => ({ ...m, [id]: (m[id] ?? 0) + 1 }));
                          sfx('reward_star_collect', { force: true });
                          speakIfAllowed(def.label);
                        }}
                        className="ls-tap"
                      >
                        <div key={wiggle[id] ?? 0} className={clsx(wiggle[id] && 'ls-wiggle')}>
                          <StickerCard art={def.art} collected={has} size={def.world ? 76 : 64} tilt={((k + wi) % 3) * 3 - 3} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
      <header className="absolute inset-x-0 top-0 z-20 flex items-start justify-between bg-[linear-gradient(180deg,#fff6e2_60%,rgba(255,246,226,0))] px-4 pt-[calc(var(--safe-top)+14px)] pb-4">
        <BigButton label="Back to the map" onClick={() => navigate('/little-sprouts')} size={76}>
          <span className="pointer-events-none block w-[58px]">
            <Island world="sunny-garden" size="100%" />
          </span>
        </BigButton>
        <div className="flex items-center gap-2 rounded-full bg-white/85 py-2 pr-5 pl-3 shadow" role="img" aria-label={`${owned.length} stickers`}>
          <StickerBookIcon size={40} />
          <span className="tabular text-2xl font-bold text-[#2a5e96]">{owned.length}</span>
        </div>
        <ParentCorner onOpen={() => setGate(true)} className="mt-3" />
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
