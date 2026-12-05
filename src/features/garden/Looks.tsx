/**
 * Island → Wardrobe → Looks (b11; a Supporter pack extra: rules/supporter.ts). The person picks the companion's look:
 * Classic, Follow the seasons (it changes with the island's season), or one season all year; and "Glow at night" (a soft
 * glow from dusk to dawn, on top of the choice). One tap chooses (petStore `setLook`, `setNightLook`) and the 3D
 * companion wears it at once (rules/looks.ts `lookNow`, by way of WorldCanvas).
 *
 * Each choice is a picture: the person's own form drawn in that look (the 2D portrait, StagePortrait, repainted from
 * pet/looks.ts); Follow the seasons shows the island's season now, with a small four-season mark.
 *
 * With the pack's lock on and no pack: the pictures stay, one calm Supporter pack label leads to the pack's page, the
 * choices can't be picked, and one plain line says why (the companion wears its classic colors). With the lock off, the
 * default until the purchase exists, everyone can choose.
 */
import { useId } from 'react';
import clsx from 'clsx';
import { Check } from 'lucide-react';
import { Toggle } from '@/design-system';
import { StagePortrait, type PortraitColors } from '@/features/home/StagePortrait';
import { SupporterLabel } from '@/features/supporter/SupporterLabel';
import { formPalette, LOOK_LABELS, mixHex, type FormPalette } from '@/game/pet/looks';
import { LOOK_CHOICES, type FormLook, type LookChoice } from '@/game/rules/looks';
import { islandSeason, useSeason, useSeasonOverride } from '@/game/world/seasons';
import { useStage } from '@/game/scene/stageStore';
import { sound } from '@/sound/soundEngine';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSeasons } from '@/stores/seasonStore';
import { useHasSupporter } from '@/stores/supporterStore';

/** Each choice's name on its chip. */
export const LOOK_CHOICE_LABELS: Record<LookChoice, string> = {
  classic: 'Classic',
  seasons: 'Follow the seasons',
  spring: LOOK_LABELS.spring,
  summer: LOOK_LABELS.summer,
  autumn: LOOK_LABELS.autumn,
  winter: LOOK_LABELS.winter,
};

/**
 * A form's portrait colors in a look (null: classic, the portrait's own). The portrait names its colors by form
 * (StagePortrait.tsx); each comes from the same part in the 3D look (pet/looks.ts).
 */
export function portraitColors(stage: number, look: FormLook): PortraitColors | undefined {
  if (look === 'classic') return undefined;
  const p: FormPalette = formPalette(stage, look);
  const part = (slot: string) => p.parts[slot]!;
  const half = (slot: string) => mixHex(part(slot).top, part(slot).bottom ?? part(slot).top, 0.5);
  switch (Math.max(0, Math.min(5, stage))) {
    case 0:
      return { leaf: part('leaf').top, ink: p.ink.main, top: part('body').top, bottom: part('body').bottom, spots: part('body').bandColor, blush: p.blush };
    case 1:
      return { leaf: part('leaf').top, leafShade: part('leaf').bandColor, ink: p.ink.main, top: part('body').top, bottom: mixHex(part('body').bottom!, part('body').bandColor!, 0.25), band: part('body').bandColor, blush: p.blush };
    case 2:
      return { leaf: part('leaf').top, leafShade: part('leaf').bandColor, vein: part('leaf').veinColor, ink: p.ink.main, stalk: part('stem').top, petal: part('petal').top, center: part('center').top, arm: part('arm').bottom, body: part('body').top, blush: p.blush };
    case 3:
      return {
        aura: mixHex(part('body').top, p.aura, 0.3),
        leaf: part('ear').top,
        ink: p.ink.main,
        vein: part('ear').veinColor,
        stalk: part('stalk').bottom,
        pink: part('pink').top,
        pinkInk: p.ink.pink,
        sky: part('sky').top,
        skyInk: p.ink.sky,
        lilac: part('lilac').top,
        lilacInk: p.ink.lilac,
        center: part('center').top,
        arm: part('arm').top,
        body: part('body').bottom,
        daisy: part('daisy').top,
        daisyInk: p.ink.daisy,
        daisyCenter: part('daisyCenter').top,
        star: p.sparkle,
      };
    case 4: {
      const crystal = (slot: 'crystalL' | 'crystalR' | 'crystalC') => ({ [slot]: half(slot), [`${slot}Light`]: part(slot).top, [`${slot}Dark`]: part(slot).bottom, [`${slot}Ink`]: p.ink[slot] });
      return {
        ...crystal('crystalL'),
        ...crystal('crystalR'),
        ...crystal('crystalC'),
        gold: p.ink.gold,
        leaf: part('leaf').top,
        ink: p.ink.main,
        vein: part('leaf').veinColor,
        arm: part('arm').bottom,
        top: part('body').top,
        mid: mixHex(part('body').top, part('body').bottom!, 0.35),
        bottom: part('body').bottom,
        star: mixHex(p.sparkle, '#ffffff', 0.4),
        blush: p.blush,
      };
    }
    default:
      return {
        diamond: mixHex(part('diamond').bottom!, '#fffbe8', 0.5),
        diamondInk: p.ink.diamond,
        leafTop: part('leaf').top,
        leafBottom: part('leaf').bottom,
        leafInk: p.ink.leaf,
        arm: mixHex(part('arm').bottom!, '#ffffff', 0.3),
        ink: p.ink.main,
        glassTop: part('body').top,
        glassMid: mixHex(part('body').top, part('body').bottom!, 0.5),
        glassEdge: mixHex(part('body').bandColor!, '#ffffff', 0.4),
        gemLTop: part('gemL').top,
        gemLBottom: part('gemL').bottom,
        gemRTop: part('gemR').top,
        gemRBottom: part('gemR').bottom,
        gemCTop: part('gemC').top,
        gemCBottom: part('gemC').bottom,
      };
  }
}

/** A small mark of the four seasons (Follow the seasons): petal pink, summer green, amber, frost blue. */
function SeasonsMark() {
  const q = (a: number, fill: string) => {
    const r = 7;
    const x1 = 8 + r * Math.cos(a);
    const y1 = 8 + r * Math.sin(a);
    const x2 = 8 + r * Math.cos(a + Math.PI / 2);
    const y2 = 8 + r * Math.sin(a + Math.PI / 2);
    return <path d={`M8 8 L${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`} fill={fill} />;
  };
  return (
    <svg width={18} height={18} viewBox="0 0 16 16" aria-hidden className="absolute -right-1 -bottom-0.5">
      <circle cx={8} cy={8} r={7.6} fill="#fffaf0" />
      {q(-Math.PI, '#f7a8c0')}
      {q(-Math.PI / 2, '#7cc45a')}
      {q(0, '#e99a3c')}
      {q(Math.PI / 2, '#9fcdea')}
      <circle cx={8} cy={8} r={7} fill="none" stroke="#3a4a34" strokeWidth={1.1} />
    </svg>
  );
}

/** The look a choice shows on its chip (Follow the seasons: the island's season now, or classic with seasons off). */
const chipLook = (choice: LookChoice, season: FormLook | null): FormLook => (choice === 'seasons' ? (season ?? 'classic') : choice);

export function Looks({ className }: { className?: string }) {
  const stage = useProgress((s) => (s.hatched ? s.stage : 0));
  const choice = usePet((s) => s.look);
  const nightLook = usePet((s) => s.nightLook);
  const has = useHasSupporter();
  const petName = useProfile((s) => s.petName).trim() || 'Mallow';
  const calendar = useSeason();
  const islandOn = useSeasons((s) => s.island);
  const forced = useSeasonOverride((s) => s.season);
  const season = islandSeason(calendar, islandOn, forced);
  const trigger = useStage((s) => s.trigger);
  const noteId = useId();
  const reasonId = useId();
  const locked = !has;
  // (locked: the companion wears classic, so classic is the one shown as worn)
  const shown: LookChoice = locked ? 'classic' : choice;

  const choose = (c: LookChoice) => {
    if (locked || c === choice) return;
    usePet.getState().setLook(c);
    sound.play('pet_happy_chime');
    trigger('happy');
  };

  return (
    <section aria-labelledby="looks-title" className={className} data-looks="">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 id="looks-title" className="font-display text-lg font-semibold text-ink">
          Looks
        </h2>
        {locked && <SupporterLabel asLink />}
      </div>
      {locked && (
        <p id={reasonId} className="mb-3 text-sm font-semibold text-ink-soft hc:text-ink">
          Looks come with the Supporter pack. {petName} wears its classic colors.
        </p>
      )}
      <div className="grid grid-cols-3 gap-2.5">
        {LOOK_CHOICES.map((c) => {
          const on = shown === c;
          const look = chipLook(c, season);
          return (
            <button
              key={c}
              type="button"
              aria-pressed={on}
              aria-disabled={locked || undefined}
              aria-describedby={locked ? reasonId : c === 'seasons' ? noteId : undefined}
              onClick={() => choose(c)}
              data-look-choice={c}
              className={clsx(
                'relative flex min-h-28 flex-col items-center justify-start gap-1.5 rounded-[1.4rem] px-1.5 pt-2.5 pb-2 text-center ring-2 transition',
                on ? 'bg-mint/70 ring-primary dark:bg-[#22382a] hc:ring-ink' : 'bg-surface ring-line',
                locked ? 'cursor-default' : 'active:scale-[0.97] reduced:active:scale-100',
              )}
            >
              <span className="relative shrink-0">
                <StagePortrait stage={stage} size={56} colors={portraitColors(stage, look)} />
                {c === 'seasons' && <SeasonsMark />}
              </span>
              <span className="font-display text-[0.9rem] leading-tight font-semibold text-ink">{LOOK_CHOICE_LABELS[c]}</span>
              {on && !locked && (
                <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-primary-strong text-on-primary">
                  <Check size={13} strokeWidth={3} aria-hidden />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p id={noteId} className="mt-2.5 text-sm font-semibold text-ink-soft hc:text-ink">
        <span className="text-ink">Follow the seasons:</span> {petName} changes with the island’s season.
        {!locked && choice === 'seasons' && !season && ` Seasons on the island are off in Settings, so ${petName} wears its classic colors.`}
      </p>
      <div className="mt-2 rounded-[1.25rem] bg-surface px-4 ring-1 ring-line">
        <Toggle
          checked={!locked && nightLook}
          onChange={(v) => usePet.getState().setNightLook(v)}
          label="Glow at night"
          description="A soft glow from dusk to dawn."
          disabled={locked}
        />
      </div>
    </section>
  );
}

export default Looks;
