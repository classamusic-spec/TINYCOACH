/**
 * Bonus quests through the same path every tiny step takes (progression.ts `grant`): a done quest is an award keyed
 * `quest:<day>:<id>`, so it pays its small XP once, makes the day one you showed up, and its Sunbeam ray packs
 * Mallow's bag like any first step (expeditions listen to `sunbeam:progress`). At most one ray a day comes from quests
 * (as for focus). Undo takes the award back out (and, if it was the day's only step, the day and an unsent bag too).
 * Never in Little Sprouts.
 */
import { gameEvents } from '@/game/core/events';
import { QUEST_DEW, QUEST_XP } from '@/game/rules/economy';
import { questKey } from '@/game/rules/quests';
import { useProgress } from '@/stores/progressStore';
import { persistTogether } from '@/stores/safeStorage';
import type { DateKey } from '@/utils/time';
import { littleSproutsActive } from './loopMetrics';
import { grant, ungrant } from './progression';

const here = () => (typeof window === 'undefined' ? '/' : window.location.pathname);

export function questDone(id: string, day: DateKey): boolean {
  return !!useProgress.getState().awards[questKey(day, id)];
}

/** Mark a quest done on `day` (once). True when it was newly done. */
export function completeQuest(id: string, day: DateKey): boolean {
  if (littleSproutsActive(here())) return false;
  return persistTogether(() => {
    const key = questKey(day, id);
    if (useProgress.getState().hasAward(key)) return false;
    const rayToday = (useProgress.getState().sunbeam[day]?.keys ?? []).some((k) => k.startsWith('quest:'));
    const res = grant(key, { xp: QUEST_XP, dew: QUEST_DEW, reason: 'bonus', dateKey: day, sunbeam: !rayToday });
    if (res.awarded) gameEvents.emit('pet:react', { action: res.sunbeamFull || res.levelsGained.length > 0 ? 'celebrate' : 'happy' });
    return res.awarded;
  });
}

/** Take a done quest back (the toast's Undo, or a second tap on its check). */
export function undoQuest(id: string, day: DateKey): boolean {
  if (littleSproutsActive(here())) return false;
  return persistTogether(() => ungrant(questKey(day, id), day));
}
