/**
 * b10 (Mallow's house): the "inside" cue. While Mallow is inside its cottage (the world's `useStage.inside`), a small
 * note where the HUD's notes sit (Home: under the HUD's row, like a timer's pill; the Island screen: under its header):
 * a little drawn cottage with Mallow in its window, "Mallow is inside the house." or, while it sleeps there, "Mallow is
 * asleep inside.", and a Knock button. The canvas is aria-hidden, so this is the accessible way to knock.
 *
 * On Home it is part of the HUD, so the camera's free band, the message lane and the care button stay below it: it never
 * covers Mallow's place or the island's free band. Calm: no flashing, nothing that pulses; it fades in, with a 6 px
 * drop unless motion is reduced. A lazy chunk (HouseSlot.tsx fetches it when Mallow goes in).
 *
 * b11 (a peek inside): while looking inside is offered (features/house/rules.ts `peekOffered`), a second button,
 * "Look inside", sits beside Knock; the two wrap to a row of their own under the words, so nothing is squeezed.
 */
import { useEffect, useId } from 'react';
import clsx from 'clsx';
import { motion } from 'motion/react';
import { HouseSticker } from '@/design-system/stickers/house';
import { KnockButton } from './KnockButton';
import { LookInsideButton } from './LookInsideButton';
import { usePeekOffered } from './peekOffered';
import type { HouseCue as Cue } from './rules';
import { houseCueText } from './words';

// (the slot's announcements use the same words, from this chunk: HouseSlot.tsx)
export { houseCueText, outsideAgainText } from './words';

export function HouseCue({ cue, name, where }: { cue: Cue; name: string; where: 'home' | 'island' }) {
  // reduced motion as SettingsSync resolves it on <html> (the app's setting, or the OS on "System"), like CareFan
  const reduce = typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced';
  const textId = useId();
  const look = usePeekOffered();
  // Home measures its HUD again (the band, the lane and the care button move below it) once the cue has its height
  useEffect(() => void window.dispatchEvent(new Event('resize')), [cue, look]);
  return (
    <motion.div
      className={clsx('flex', where === 'home' ? 'mt-2.5' : 'mt-2')}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0.2 : 0.32, ease: 'easeOut' }}
    >
      <div
        data-house-cue={cue}
        className={clsx(
          'glass pointer-events-auto flex min-h-11 max-w-full items-center gap-2 rounded-[1.5rem] py-1 pr-1 pl-1.5 sm:max-w-[22rem]',
          look && 'flex-wrap gap-y-1 pb-1.5',
        )}
      >
        <span className="shrink-0" aria-hidden>
          <HouseSticker asleep={cue === 'asleep'} size={38} />
        </span>
        <p id={textId} className={clsx('min-w-0 flex-1 font-display text-[0.95rem] leading-tight font-semibold text-ink', look && 'basis-[9rem]')}>
          {houseCueText(cue, name)}
        </p>
        {look ? (
          <div className="ml-auto flex shrink-0 flex-wrap justify-end gap-1.5">
            <LookInsideButton name={name} from="cue" describedBy={textId} />
            <KnockButton name={name} describedBy={textId} />
          </div>
        ) : (
          <KnockButton name={name} describedBy={textId} />
        )}
      </div>
    </motion.div>
  );
}
