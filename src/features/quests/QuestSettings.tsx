/** Settings → Experience: the Bonus quests switch (the Today card's "Hide bonus quests", the other way round). */
import { Toggle } from '@/design-system';
import { useQuests } from '@/stores/questStore';

export function QuestSettings() {
  const hidden = useQuests((s) => s.hidden);
  return (
    <div className="mt-2 border-t border-line pt-1">
      <Toggle
        checked={!hidden}
        onChange={(on) => useQuests.getState().setHidden(!on)}
        label="Bonus quests"
        description="Three optional one-minute extras at the end of Today. Skipping them changes nothing."
      />
    </div>
  );
}
