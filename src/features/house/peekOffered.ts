/**
 * b11 (Mallow's house, a peek inside): whether "Look inside" is offered right now, from the app's stores (the rule is
 * rules.ts `peekOffered`). Read by the "inside" cue's button, the Island journal's "Mallow's house" card and the peek's
 * controls (which close the peek if it stops being offered: a cinematic, the place changing to one without a cottage).
 * Lazy chunks only (the cue, the Island screen, the peek): the first load has just the store.
 */
import { useStage } from '@/game/scene/stageStore';
import { cottageShown } from '@/game/world/walkMap';
import { useTimelapse } from '@/features/marks/timelapseStore';
import { useWatch } from '@/features/watch/watchStore';
import { useFocus } from '@/stores/focusStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useTogether } from '@/stores/togetherStore';
import { usePeek } from './peekStore';
import { peekOffered, type PeekContext } from './rules';

/** The context now (for the rule, and the tests). */
export function usePeekContext(): PeekContext {
  const view = useStage((s) => s.view);
  const cinematic = useStage((s) => !!s.cinematic);
  const stepping = useStage((s) => s.stepping);
  const env = usePet((s) => s.environment);
  const hatched = useProgress((s) => s.hatched && s.stage > 0);
  const tour = useProfile((s) => !s.onboarded || !s.tutorialDone);
  const watching = useWatch((s) => s.watching);
  const timelapse = useTimelapse((s) => s.open);
  const focus = useFocus((s) => !!s.active && s.active.kind === 'focus');
  const together = useTogether((s) => !!s.session);
  const busy = usePeek((s) => s.world.busy);
  return { view, cottage: cottageShown(env), hatched, cinematic, stepping, tour, watching, timelapse, focus, together, busy };
}

export function usePeekOffered(): boolean {
  return peekOffered(usePeekContext());
}
