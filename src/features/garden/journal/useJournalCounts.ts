/**
 * What each journal page holds, read live from the saved stores (counts only: the landing needs no page bodies, art
 * or rules beyond these). The pure rules that turn counts into tiles are in ./pages.ts.
 */
import { useMemo } from 'react';
import { bondLevel } from '@/game/rules/bond';
import { revealedKeepsakes } from '@/game/rules/moments';
import { withoutRiding } from '@/game/rules/postcards';
import { useBond } from '@/stores/bondStore';
import { ridingPostcardId, useExpeditions } from '@/stores/expeditionStore';
import { useFinds } from '@/stores/findsStore';
import { useHabits } from '@/stores/habitStore';
import { useIslands } from '@/stores/islandStore';
import { useMemories } from '@/stores/memoryStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSnackBook } from '@/stores/snackStore';
import { useTricks } from '@/stores/trickStore';
import { useVisitors } from '@/stores/visitorStore';
import { firstsDone, type FirstsInput, type JournalCounts } from './pages';

/** The Firsts' inputs (also read by the Firsts page). */
export function useFirstsInput(): FirstsInput {
  const hatched = useProgress((s) => s.evolutionHistory.length > 0);
  const steps = useHabits((s) => Object.keys(s.completions).length);
  const stage = useProgress((s) => s.stage);
  const postcards = useProgress((s) => s.postcards.length);
  const careMoments = usePet((s) => s.careCount);
  const level = useProgress((s) => s.claimedLevel);
  return useMemo(() => ({ hatched, steps, stage, postcards, careMoments, level }), [hatched, steps, stage, postcards, careMoments, level]);
}

/** Distinct keepsakes on the shelf: one whose story still waits in the mailbox isn't revealed yet. */
export function useRevealedKeepsakes(): string[] {
  const finds = useExpeditions((s) => s.keepsakes);
  const waiting = useExpeditions((s) => s.stories);
  return useMemo(() => [...new Set(revealedKeepsakes(finds, waiting))], [finds, waiting]);
}

/** The album without a postcard still riding home in a packed bag (the return story reveals it, D-051). */
export function useAlbumCards<T extends { id: string } = { id: string; at: string; dateKey: string }>(): readonly T[] {
  const postcards = useProgress((s) => s.postcards) as unknown as readonly T[];
  const riding = useExpeditions(ridingPostcardId);
  return useMemo(() => withoutRiding(postcards, riding), [postcards, riding]);
}

export function useJournalCounts(): JournalCounts {
  const habits = useHabits((s) => s.habits);
  const plantRecords = useIslands((s) => s.plants);
  const finds = useFinds((s) => s.found.length);
  const keepsakes = useRevealedKeepsakes().length;
  const stories = useExpeditions((s) => s.history.length);
  const album = useAlbumCards();
  const flowers = useProfile((s) => s.pressedFlowers.length);
  const firstVisits = useVisitors((s) => s.firstVisits);
  const snacks = useSnackBook((s) => s.tried.length);
  const ways = useTricks((s) => s.found.length);
  const careMoments = usePet((s) => s.careCount);
  const stage = useProgress((s) => s.stage);
  const islets = useIslands((s) => s.islets.length);
  const points = useBond((s) => s.points);
  const bondMilestones = useBond((s) => s.milestones.length);
  const notes = useMemories((s) => s.notes.length);
  const firstsIn = useFirstsInput();

  return useMemo(() => {
    // every live habit is a plant; an archived or deleted habit that took root keeps its plant
    const plantIds = new Set(habits.filter((h) => !h.archived).map((h) => h.id));
    for (const p of plantRecords) plantIds.add(p.habitId);
    const done = firstsDone(firstsIn);
    return {
      plants: plantIds.size,
      finds,
      keepsakes,
      stories,
      postcards: new Set(album.map((p) => p.id)).size,
      flowers,
      visitors: Object.values(firstVisits).filter(Boolean).length,
      snacks,
      ways,
      careMoments,
      stage,
      islets,
      bondMilestones,
      bondName: bondLevel(points).name,
      firsts: done.length,
      firstsBeyondHatch: done.filter((f) => f.id !== 'hatch').length,
      notes,
    };
  }, [habits, plantRecords, finds, keepsakes, stories, album, flowers, firstVisits, snacks, ways, careMoments, stage, islets, points, bondMilestones, notes, firstsIn]);
}
