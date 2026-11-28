import { Sheet } from '@/design-system';
import { sound } from '@/sound/soundEngine';
import clsx from 'clsx';
import { Portal } from '@/features/settings/chrome';

const GROUPS: { label: string; emojis: string[] }[] = [
  { label: 'Daily care', emojis: ['💧', '🪥', '🛁', '🧴', '💊', '🛏️', '😴', '🧘', '🫧', '🌞', '🍎', '🥗'] },
  { label: 'Home', emojis: ['🧺', '🧹', '🧽', '🍽️', '🪴', '🗑️', '👕', '🧦', '🛒', '🔑', '📦', '🪟'] },
  { label: 'Move', emojis: ['🤸', '🚶', '🏃', '🚴', '🏊', '🧗', '⚽', '🎾', '💃', '🏋️', '🧎', '🌳'] },
  { label: 'Mind & learn', emojis: ['📖', '✍️', '🗒️', '🎯', '🧠', '🎨', '🎹', '🎸', '🌍', '💻', '📬', '🗂️'] },
  { label: 'Joy', emojis: ['🌱', '🌸', '🌈', '⭐', '✨', '🍵', '☕', '🐾', '📞', '💌', '🎧', '🕯️'] },
];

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
        {GROUPS.map((g) => (
          <div key={g.label}>
            <p className="mb-2 text-xs font-extrabold tracking-wide text-ink-soft uppercase">{g.label}</p>
            <div className="grid grid-cols-6 gap-2">
              {g.emojis.map((e) => (
                <button
                  key={e}
                  type="button"
                  aria-label={`Use ${e}`}
                  aria-pressed={value === e}
                  onClick={() => {
                    sound.play('ui_tap_soft');
                    onPick(e);
                    onClose();
                  }}
                  className={clsx(
                    'grid aspect-square min-h-11 place-items-center rounded-2xl text-2xl transition active:scale-90',
                    value === e ? 'bg-lime ring-2 ring-leaf' : 'bg-surface-2 hover:bg-surface-3',
                  )}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Sheet></Portal>
  );
}
