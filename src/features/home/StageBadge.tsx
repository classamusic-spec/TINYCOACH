import { ProgressRing } from '@/design-system';
import { stageDef } from '@/game/rules/evolution';
import { StagePortrait } from './StagePortrait';

/**
 * The growth ring with the form's portrait (flavor pass: no level number — the HUD's numbers live in its details
 * sheet). Drawn for sighted eyes only: the HUD's growth bar carries the same progress for screen readers, and the
 * button around the badge says what a tap does.
 */
export function StageBadge({ stage, ratio, size = 58 }: { stage: number; ratio: number; size?: number }) {
  const def = stageDef(stage);
  return (
    <span className="relative block shrink-0" aria-hidden>
      <ProgressRing value={ratio} size={size} stroke={5} color={def.accent} track="rgba(38,53,45,0.12)">
        <StagePortrait stage={stage} size={size - 16} />
      </ProgressRing>
    </span>
  );
}
