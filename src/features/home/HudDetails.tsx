/**
 * The HUD's details (flavor pass, calm by design): the always-on HUD shows no numbers (the name and form, the growth
 * ring and bar, the joy hearts); a tap on the badge opens this small sheet with the literal numbers, for people who
 * want them. Mounted on the first tap (HomeHud.tsx).
 */
import { Sheet } from '@/design-system';
import { evolutionProgress, stageDef } from '@/game/rules/evolution';
import { nextIsletGoal } from '@/game/rules/islets';
import { levelProgress } from '@/game/rules/economy';
import { todayKey } from '@/game/services/progression';
import { useShown } from '@/features/disclosure/unlocks';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import type { DateKey } from '@/utils/time';
import { StagePortrait } from './StagePortrait';

export interface HudDetailsInput {
  stage: number;
  showedUpDays: readonly DateKey[];
  today: DateKey;
  xp: number;
  /** Dewdrops, once the wardrobe is shown (null before). */
  dew: number | null;
  /** arc: islets found so far (the islands store), so the next islet never goes backwards past them. */
  islets?: number;
}

export interface HudDetailRow {
  label: string;
  value: string;
}

const days = (n: number) => `${n} more ${n === 1 ? 'day' : 'days'} showed up`;

/**
 * The sheet's rows, in plain words: days showed up, the next form, the next islet, the level, Dewdrops. Islets keep
 * their own schedule in days showed up at any form (arc batch, rules/islets.ts), so the islet row is there from the
 * start; `islets` is how many the person has found (the islands store; 0 when the sheet can't know).
 */
export function hudDetailRows(i: HudDetailsInput): HudDetailRow[] {
  const n = i.showedUpDays.length;
  const evo = evolutionProgress(i.stage, n);
  const rows: HudDetailRow[] = [{ label: 'Days showed up', value: String(n) }];
  if (evo.next) {
    const left = Math.max(0, evo.daysNeeded - n);
    rows.push({ label: 'Next form', value: left > 0 ? `${evo.next.name}, after ${days(left)}` : `${evo.next.name}, ready now` });
  } else {
    rows.push({ label: 'Form', value: `${stageDef(i.stage).name}, fully grown` });
  }
  // arc: the next islet at any form (was only after Prism Guardian)
  const islet = i.stage >= 1 ? nextIsletGoal(i.showedUpDays, i.today, i.islets ?? 0) : null;
  if (islet) {
    rows.push({
      label: 'Next islet',
      value: islet.kind === 'next' ? `After ${days(islet.left)}` : islet.kind === 'tonight' ? 'It drifts close tonight' : 'Every islet is here',
    });
  }
  rows.push({ label: 'Level', value: String(levelProgress(i.xp).level) });
  if (i.dew !== null) rows.push({ label: 'Dewdrops', value: String(i.dew) });
  return rows;
}

export function HudDetails({ open, onClose }: { open: boolean; onClose: () => void }) {
  const stage = useProgress((s) => s.stage);
  const showedUpDays = useProgress((s) => s.showedUpDays);
  const xp = useProgress((s) => s.xpTotal);
  const dew = useProgress((s) => s.dew);
  const wardrobe = useShown('wardrobe');
  const petName = useProfile((s) => s.petName) || 'Mallow';
  const def = stageDef(stage);
  // (islets found aren't read here: the islands store loads lazily and must not join the first load; the rule's own
  // count matches it for every garden but one that found islets under the older, faster schedule)
  const rows = hudDetailRows({ stage, showedUpDays, today: todayKey(), xp, dew: wardrobe ? dew : null });
  return (
    <Sheet open={open} onClose={onClose} title={`${petName} · ${def.name}`}>
      <div className="flex items-center gap-3 pb-1">
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-surface-2" aria-hidden>
          <StagePortrait stage={Math.max(1, stage)} size={46} />
        </span>
        <p className="text-[0.95rem] text-ink-soft">Forms grow with days showed up. The days don’t need to be in a row.</p>
      </div>
      <dl className="mt-3 divide-y divide-line rounded-2xl bg-surface-2 px-4 dark:bg-surface-3" data-testid="hud-details">
        {rows.map((r) => (
          <div key={r.label} className="flex min-h-12 items-center justify-between gap-4 py-2.5">
            <dt className="shrink-0 font-bold whitespace-nowrap text-ink-soft">{r.label}</dt>
            <dd className="text-right font-display text-[1.05rem] font-semibold text-ink">{r.value}</dd>
          </div>
        ))}
      </dl>
    </Sheet>
  );
}
