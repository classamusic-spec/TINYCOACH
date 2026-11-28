import { ProgressRing } from '@/design-system';
import { stageDef } from '@/game/rules/evolution';
import { StagePortrait } from './StagePortrait';

/** Evolution ring with the stage portrait and level number. */
export function StageBadge({ stage, level, ratio, size = 58 }: { stage: number; level: number; ratio: number; size?: number }) {
  const def = stageDef(stage);
  return (
    <div className="relative shrink-0">
      <ProgressRing value={ratio} size={size} stroke={5} color={def.accent} track="rgba(38,53,45,0.12)" label={`${def.name} growth`}>
        <StagePortrait stage={stage} size={size - 16} />
      </ProgressRing>
      <span className="tabular absolute -right-1 -bottom-1 grid h-6 min-w-6 place-items-center rounded-full bg-forest px-1.5 font-display text-[0.75rem] font-semibold text-cream ring-2 ring-white dark:ring-[#16241c]">
        {level}
      </span>
    </div>
  );
}
