/**
 * Tamagotchi-style care actions. Every action always plays its animation;
 * joy only rises once per cooldown. Nothing here can ever make the
 * companion sad — skipping care has no consequences.
 * After a tuck-in, a gentle "one tiny line about today?" may follow (at most once a day, never in the way).
 */
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { useCompanionAsleep } from './useCompanionAsleep';
import { Droplets, Heart, Moon, Sun, Volleyball } from 'lucide-react';
import type { CareAction } from '@/game/rules/care';
import { careAvailable } from '@/game/rules/care';
import { usePet } from '@/stores/petStore';
import { useStage } from '@/game/scene/stageStore';
import { gameEvents } from '@/game/core/events';
import { haptic, useToasts } from '@/design-system';
import { sound } from '@/sound/soundEngine';
import { usePetLine } from './ThoughtBubble';
import { careLine } from './petLines';
import { useProfile } from '@/stores/profileStore';
import { todayKey } from '@/game/services/progression';
import { tuckNoteDue, useMemories } from '@/stores/memoryStore';
import { TuckNoteOffer } from '@/features/memories/TuckNoteOffer';

/** The yawn plays first; the note offer arrives once the companion has settled. */
const NOTE_OFFER_DELAY_MS = 1900;

const ITEMS: { id: CareAction; label: string; icon: typeof Droplets; tint: string; fill: string }[] = [
  { id: 'water', label: 'Water', icon: Droplets, tint: '#2584c9', fill: 'linear-gradient(160deg,#e6f6ff,#a9dcf8)' },
  { id: 'sunlight', label: 'Sunshine', icon: Sun, tint: '#c98a0c', fill: 'linear-gradient(160deg,#fff8d8,#ffe07a)' },
  { id: 'play', label: 'Play', icon: Volleyball, tint: '#d4553e', fill: 'linear-gradient(160deg,#fff0ea,#ffbfae)' },
  { id: 'tuck', label: 'Tuck in', icon: Moon, tint: '#5358c4', fill: 'linear-gradient(160deg,#f0eeff,#c9c4f5)' },
];

export function CareDock({ orientation = 'vertical', compact = false }: { orientation?: 'vertical' | 'horizontal'; compact?: boolean }) {
  const lastCare = usePet((s) => s.lastCare);
  const asleep = useCompanionAsleep();
  const care = usePet((s) => s.care);
  const setAsleep = usePet((s) => s.setAsleep);
  const trigger = useStage((s) => s.trigger);
  const cinematic = useStage((s) => s.cinematic);
  const say = usePetLine();
  const petName = useProfile((s) => s.petName) || 'your sprout';
  const now = Date.now();
  const [noteOpen, setNoteOpen] = useState(false);
  const noteTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(noteTimer.current), []);

  /** Offer one line about today once it's snuggled in — after any toast has had its moment, never if woken again. */
  const offerNote = (tries = 0) => {
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => {
      if (!usePet.getState().asleep) return;
      if (useToasts.getState().toasts.length > 0 && tries < 8) return offerNote(tries + 1);
      if (tuckNoteDue(useMemories.getState(), todayKey())) setNoteOpen(true);
    }, tries ? 700 : NOTE_OFFER_DELAY_MS);
  };

  const act = (id: CareAction) => {
    if (cinematic) return;
    haptic('light');
    if (id === 'tuck') {
      if (asleep) {
        window.clearTimeout(noteTimer.current);
        setAsleep(false);
        trigger('wake');
        sound.play('pet_wake');
        return;
      }
      care('tuck');
      trigger('yawn');
      window.setTimeout(() => setAsleep(true), 1600);
      sound.play('pet_sleep');
      gameEvents.emit('care:done', { action: 'tuck', rewarded: true });
      if (useProfile.getState().tutorialDone && tuckNoteDue(useMemories.getState(), todayKey())) offerNote();
      return;
    }
    if (asleep) {
      setAsleep(false);
      trigger('wake');
    }
    const { rewarded } = care(id);
    trigger(id === 'sunlight' ? 'sunlight' : id === 'water' ? 'water' : 'play');
    gameEvents.emit('care:done', { action: id, rewarded });
    window.setTimeout(() => say(careLine(id)), 700);
  };

  return (
    <div
      className={clsx(
        'pointer-events-auto flex gap-2 [@media(max-height:760px)]:gap-1.5',
        orientation === 'vertical'
          ? clsx('flex-col [@media(max-height:720px)]:grid [@media(max-height:720px)]:grid-cols-2', compact && 'grid grid-cols-2')
          : 'flex-row',
      )}
      role="toolbar"
      aria-label={`Care for ${petName}`}
    >
      {ITEMS.map(({ id, label, icon: Icon, tint, fill }) => {
        const fresh = !careAvailable(lastCare[id], id, now);
        const isWake = id === 'tuck' && asleep;
        return (
          <button
            key={id}
            type="button"
            onClick={() => act(id)}
            className="group flex flex-col items-center gap-1"
            aria-label={isWake ? `Wake ${petName}` : `${label} ${petName}`}
          >
            <span
              className="relative grid size-[3.25rem] place-items-center rounded-full ring-2 ring-white/80 transition group-active:scale-90 [@media(max-height:760px)]:size-12 [@media(max-height:720px)]:size-11"
              style={{ background: fill, boxShadow: `0 1px 0 rgba(255,255,255,0.8) inset, 0 -3px 0 rgba(0,0,0,0.08) inset, 0 10px 22px -12px ${tint}` }}
            >
              <Icon size={24} color={tint} strokeWidth={2.4} />
              {fresh && (
                <span className="absolute -top-0.5 -right-0.5 grid size-5 place-items-center rounded-full bg-[#ff8fb0] text-[10px] text-white ring-2 ring-white" aria-hidden>
                  <Heart size={10} fill="currentColor" strokeWidth={0} />
                </span>
              )}
            </span>
            <span className="rounded-full bg-white/75 px-2 py-0.5 text-[0.68rem] font-extrabold text-ink-soft dark:bg-[#16241c]/85 dark:text-cream [@media(max-height:760px)]:sr-only">
              {isWake ? 'Wake' : label}
            </span>
          </button>
        );
      })}
      {/* portalled to <body>: a small card above the nav, not part of the dock's layout */}
      <TuckNoteOffer open={noteOpen} onClose={() => setNoteOpen(false)} />
    </div>
  );
}
