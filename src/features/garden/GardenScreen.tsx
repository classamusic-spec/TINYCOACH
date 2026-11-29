/**
 * Garden — your island as a living showroom: shop (Dewdrops only), wardrobe,
 * places, the evolution gallery (preview any unlocked form in 3D),
 * Sunbeam postcards, and achievements.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { Check, Lock, Sparkles } from 'lucide-react';
import { useStage, useStageView } from '@/game/scene/stageStore';
import { usePet } from '@/stores/petStore';
import { useProgress } from '@/stores/progressStore';
import { useHabits } from '@/stores/habitStore';
import { STAGES } from '@/game/rules/evolution';
import { POSTCARDS } from '@/game/rules/postcards';
import { Button, Dialog, DewdropIcon, Segmented, haptic, toast } from '@/design-system';
import { sound } from '@/sound/soundEngine';
import { StagePortrait } from '@/features/home/StagePortrait';
import { DewPill } from '@/features/home/HomeHud';
import { useIsDesktop } from '@/accessibility/useMediaQuery';
import { CATALOG, type CatalogItem } from './catalog';

type Tab = 'shop' | 'places' | 'evolutions' | 'keepsakes';

function ItemCard({ item, owned, equipped, locked, onPress }: { item: CatalogItem; owned: boolean; equipped: boolean; locked: boolean; onPress: () => void }) {
  return (
    <button
      type="button"
      onClick={onPress}
      aria-pressed={equipped}
      className={clsx(
        'relative flex min-h-36 flex-col items-center justify-between gap-1 rounded-[1.4rem] p-3 text-center ring-2 transition active:scale-[0.97]',
        equipped ? 'bg-mint/70 ring-primary dark:bg-[#22382a]' : 'bg-surface ring-line',
        locked && 'opacity-60',
      )}
    >
      <span className="mt-1 text-4xl" aria-hidden>
        {item.emoji}
      </span>
      <span className="font-display text-[0.95rem] leading-tight font-semibold text-ink">{item.name}</span>
      {equipped ? (
        <span className="flex items-center gap-1 rounded-full bg-primary-strong px-2.5 py-1 text-xs font-extrabold text-on-primary">
          <Check size={14} /> On
        </span>
      ) : owned ? (
        <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-extrabold text-ink-soft">Owned</span>
      ) : locked ? (
        <span className="flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-extrabold text-ink-soft">
          <Lock size={12} /> {STAGES[item.minStage ?? 0]?.name}
        </span>
      ) : (
        <span className="flex items-center gap-1 rounded-full bg-[#e6f4fb] px-2.5 py-1 font-display text-sm font-semibold text-[#1f6fa8] dark:bg-[#1d3340] dark:text-[#9fd8f5]">
          <DewdropIcon size={16} /> {item.price}
        </span>
      )}
    </button>
  );
}

export default function GardenScreen() {
  useStageView('garden');
  const desktop = useIsDesktop();
  const [tab, setTab] = useState<Tab>('shop');
  const listRef = useRef<HTMLDivElement>(null);
  const [confirm, setConfirm] = useState<CatalogItem | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const pet = usePet();
  const dew = useProgress((s) => s.dew);
  const stage = useProgress((s) => s.stage);
  const spendDew = useProgress((s) => s.spendDew);
  const postcards = useProgress((s) => s.postcards);
  const evolutionHistory = useProgress((s) => s.evolutionHistory);
  const level = useProgress((s) => s.claimedLevel);
  const completions = useHabits((s) => Object.keys(s.completions).length);
  const setOverride = useStage((s) => s.setOverride);
  const trigger = useStage((s) => s.trigger);

  useEffect(() => {
    setOverride(preview !== null ? { stage: preview } : null);
  }, [preview, setOverride]);
  useEffect(() => () => setOverride(null), [setOverride]);

  const hats = CATALOG.filter((i) => i.kind === 'hat');
  const places = CATALOG.filter((i) => i.kind === 'environment');

  const press = (item: CatalogItem) => {
    const owned = pet.owned.includes(item.id) || item.price === 0;
    if (item.minStage && stage < item.minStage) {
      sound.play('ui_error_gentle');
      toast({ icon: '🌱', title: `Unlocks at ${STAGES[item.minStage]?.name}`, body: 'Keep growing together — no rush.' });
      return;
    }
    if (!owned) {
      setConfirm(item);
      return;
    }
    if (item.kind === 'hat') {
      const on = pet.equippedHat === item.id;
      pet.equipHat(on ? null : item.id);
      sound.play(on ? 'ui_toggle_off' : 'pet_happy_chime');
      if (!on) trigger('happy');
    } else {
      pet.setEnvironment(item.id);
      sound.play('garden_unlock');
      trigger('excited');
    }
  };

  const buy = (item: CatalogItem) => {
    if (!spendDew(item.price, `purchase:${item.id}`)) {
      sound.play('ui_error_gentle');
      toast({ icon: '💧', title: 'Not enough Dewdrops yet', body: 'Tiny steps and Sunbeams earn more.' });
      setConfirm(null);
      return;
    }
    pet.grant(item.id);
    if (item.kind === 'hat') pet.equipHat(item.id);
    else pet.setEnvironment(item.id);
    sound.play('garden_unlock');
    haptic('celebrate');
    trigger('celebrate');
    toast({ icon: item.emoji, title: `${item.name} unlocked!` });
    setConfirm(null);
  };

  const achievements = useMemo(
    () => [
      { id: 'hatch', emoji: '🥚', title: 'Hello, world', body: 'Hatched your companion', done: evolutionHistory.length > 0 },
      { id: 'first', emoji: '🌱', title: 'First tiny step', body: 'Completed a habit', done: completions >= 1 },
      { id: 'ten', emoji: '🌿', title: 'Ten tiny steps', body: '10 completions', done: completions >= 10 },
      { id: 'fifty', emoji: '🌳', title: 'Fifty tiny steps', body: '50 completions', done: completions >= 50 },
      { id: 'budling', emoji: '🌱', title: 'Budding', body: 'Reached Budling', done: stage >= 2 },
      { id: 'blossom', emoji: '🌼', title: 'In bloom', body: 'Reached Blossom', done: stage >= 3 },
      { id: 'star', emoji: '✨', title: 'Stargazer', body: 'Reached Starbloom', done: stage >= 4 },
      { id: 'prism', emoji: '💎', title: 'Guardian', body: 'Reached Prism Guardian', done: stage >= 5 },
      { id: 'post', emoji: '💌', title: 'Pen pal', body: 'Received a Sunbeam postcard', done: postcards.length > 0 },
      { id: 'care', emoji: '💚', title: 'Gentle caretaker', body: '10 care moments', done: pet.careCount >= 10 },
      { id: 'lvl5', emoji: '⭐', title: 'Level 5', body: 'Grew to level 5', done: level >= 5 },
    ],
    [evolutionHistory.length, completions, stage, postcards.length, pet.careCount, level],
  );

  return (
    <main className="pointer-events-none fixed inset-0 z-10">
      <h1 className="sr-only">Garden</h1>
      <div className="flex items-start justify-between gap-3 px-4 pt-[calc(var(--safe-top)+12px)] lg:pr-[470px]">
        <div className="glass pointer-events-auto rounded-[1.25rem] px-4 py-2">
          <p className="font-display text-[1.3rem] leading-tight font-semibold text-ink">Garden</p>
          <p className="text-[0.8rem] font-bold text-ink-soft">Dress up, travel, and remember.</p>
        </div>
        <DewPill />
      </div>
      {preview !== null && (
        <div className="pointer-events-auto absolute inset-x-0 top-[calc(var(--safe-top)+86px)] flex justify-center lg:right-[470px]">
          <button type="button" onClick={() => setPreview(null)} className="glass flex min-h-11 items-center gap-2 rounded-full px-4 font-bold text-ink">
            Previewing {STAGES[preview]?.name} · tap to return
          </button>
        </div>
      )}
      <section
        aria-label="Garden menu"
        className={clsx(
          'pointer-events-auto absolute flex flex-col bg-surface/95 shadow-[0_-18px_50px_-24px_rgba(20,40,30,0.45)] ring-1 ring-line backdrop-blur-xl',
          desktop ? 'top-4 right-4 bottom-4 w-[440px] rounded-[2rem]' : 'inset-x-0 bottom-0 top-[52dvh] rounded-t-[2rem]',
        )}
      >
        <div className="px-4 pt-4 lg:px-5">
          <Segmented
            label="Garden section"
            value={tab}
            onChange={(t) => {
              setTab(t);
              // each section opens at its top (Places used to open scrolled to the bottom)
              listRef.current?.scrollTo({ top: 0 });
            }}
            options={[
              { value: 'shop', label: 'Wardrobe' },
              { value: 'places', label: 'Places' },
              { value: 'evolutions', label: 'Forms' },
              { value: 'keepsakes', label: 'Keepsakes' },
            ]}
          />
        </div>
        <div ref={listRef} className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-[calc(var(--nav-h)+var(--safe-bottom)+24px)] lg:px-5 lg:pb-6">
          {tab === 'shop' && (
            <>
              <p className="mb-3 text-sm font-semibold text-ink-soft">Accessories are just for fun — nothing here changes how Tiny Coach works.</p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {hats.map((h) => (
                  <ItemCard
                    key={h.id}
                    item={h}
                    owned={pet.owned.includes(h.id)}
                    equipped={pet.equippedHat === h.id}
                    locked={!!h.minStage && stage < h.minStage}
                    onPress={() => press(h)}
                  />
                ))}
              </div>
            </>
          )}
          {tab === 'places' && (
            <div className="grid grid-cols-2 gap-2.5">
              {places.map((p) => (
                <ItemCard
                  key={p.id}
                  item={p}
                  owned={(pet.owned.includes(p.id) || p.price === 0) && !(p.minStage && stage < p.minStage)}
                  equipped={pet.environment === p.id}
                  locked={!!p.minStage && stage < p.minStage}
                  onPress={() => press(p)}
                />
              ))}
            </div>
          )}
          {tab === 'evolutions' && (
            <ol className="flex flex-col gap-2.5">
              {STAGES.map((s) => {
                const unlocked = s.index <= stage;
                return (
                  <li key={s.id} className="list-none">
                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        sound.play('ui_tap_soft');
                        setPreview(s.index === stage ? null : s.index);
                      }}
                      className={clsx(
                        'flex w-full items-center gap-3 rounded-[1.4rem] p-3 text-left ring-1 ring-line',
                        unlocked ? 'bg-surface' : 'bg-surface-2',
                        preview === s.index && 'ring-2 ring-primary',
                      )}
                    >
                      <span className={clsx('grid size-16 shrink-0 place-items-center rounded-2xl bg-surface-2', !unlocked && 'brightness-0 opacity-25')}>
                        <StagePortrait stage={s.index} size={56} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-lg font-semibold text-ink">{unlocked ? s.name : '???'}</span>
                        <span className="block text-sm text-ink-soft">{unlocked ? s.tagline : s.index === 0 ? '' : `Grows at ${s.minXp} XP`}</span>
                      </span>
                      {unlocked ? (
                        <Sparkles size={18} className="shrink-0 text-honey" />
                      ) : (
                        <Lock size={18} className="shrink-0 text-ink-faint" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
          {tab === 'keepsakes' && (
            <div className="flex flex-col gap-5">
              <section>
                <h2 className="mb-2 font-display text-lg font-semibold text-ink">Sunbeam postcards · {postcards.length}</h2>
                {postcards.length === 0 ? (
                  <p className="rounded-2xl bg-surface-2 p-4 text-sm text-ink-soft">Fill today’s Sunbeam with 5 tiny steps and your companion will bring back a postcard.</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {postcards.map((p, i) => {
                      const c = POSTCARDS.find((x) => x.id === p.id);
                      return (
                        <div key={`${p.id}-${i}`} className="flex aspect-[4/5] flex-col items-center justify-center rounded-2xl p-2 text-center shadow-sm" style={{ background: c?.tint }}>
                          <span className="text-3xl" aria-hidden>
                            {c?.emoji}
                          </span>
                          <span className="mt-1 text-[0.7rem] leading-tight font-bold text-[#3b3226]">{c?.title}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
              <section>
                <h2 className="mb-2 font-display text-lg font-semibold text-ink">Achievements</h2>
                <ul className="grid grid-cols-2 gap-2">
                  {achievements.map((a) => (
                    <li key={a.id} className={clsx('flex items-center gap-2.5 rounded-2xl p-3 ring-1 ring-line', a.done ? 'bg-surface' : 'bg-surface-2 opacity-60')}>
                      <span className={clsx('text-2xl', !a.done && 'grayscale')} aria-hidden>
                        {a.emoji}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm leading-snug font-extrabold text-ink">{a.title}</span>
                        <span className="line-clamp-2 block text-xs leading-snug text-ink-soft">{a.body}</span>
                      </span>
                      <span className="sr-only">{a.done ? 'unlocked' : 'locked'}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}
        </div>
      </section>

      <Dialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm ? `${confirm.emoji} ${confirm.name}` : ''}
        actions={
          confirm && (
            <>
              <Button block size="lg" onClick={() => buy(confirm)} disabled={dew < confirm.price} icon={<DewdropIcon size={20} />}>
                {dew < confirm.price ? `Need ${confirm.price - dew} more` : `Unlock for ${confirm.price}`}
              </Button>
              <Button block variant="ghost" onClick={() => setConfirm(null)}>
                Maybe later
              </Button>
            </>
          )
        }
      >
        <p>{confirm?.description}</p>
        <p className="mt-2 text-sm">You have {dew} Dewdrops. Earned from tiny steps — never bought with money.</p>
      </Dialog>
    </main>
  );
}
