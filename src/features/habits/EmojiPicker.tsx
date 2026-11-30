import { Sheet } from '@/design-system';
import { HabitIcon } from '@/design-system/stickers/HabitIcon';
import { habitIconLabel } from '@/design-system/stickers/habits';
import { sameHabitIcon } from '@/design-system/stickers/habitIconKey';
import { sound } from '@/sound/soundEngine';
import clsx from 'clsx';
import { Portal } from '@/features/settings/chrome';
import { HABIT_ICON_GROUPS } from './catalog';

/** The habit icon picker: drawn stickers in the catalog's groups; picking one hands back its emoji string. */
export function EmojiPicker({
  open,
  value,
  onClose,
  onPick,
}: {
  open: boolean;
  value: string;
  onClose: () => void;
  onPick: (emoji: string) => void;
}) {
  return (
    <Portal><Sheet open={open} onClose={onClose} title="Pick an icon">
      <div className="space-y-4 pb-2">
        {HABIT_ICON_GROUPS.map((g) => (
          <div key={g.label}>
            <p className="mb-2 text-xs font-extrabold tracking-wide text-ink-soft uppercase">{g.label}</p>
            <div className="grid grid-cols-6 gap-2">
              {g.emojis.map((e) => {
                const on = sameHabitIcon(value, e);
                return (
                  <button
                    key={e}
                    type="button"
                    aria-label={habitIconLabel(e)}
                    aria-pressed={on}
                    onClick={() => {
                      sound.play('ui_tap_soft');
                      onPick(e);
                      onClose();
                    }}
                    className={clsx(
                      'grid aspect-square min-h-11 place-items-center rounded-2xl transition active:scale-90',
                      on ? 'bg-lime ring-2 ring-leaf' : 'bg-surface-2 hover:bg-surface-3',
                    )}
                  >
                    <HabitIcon emoji={e} size={38} className="h-auto w-[76%] max-w-[52px]" />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </Sheet></Portal>
  );
}
