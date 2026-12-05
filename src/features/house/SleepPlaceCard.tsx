/**
 * b10 (Mallow's house): "Where should Mallow sleep?" — a small card with two drawn choices, "Outside, under its quilt"
 * and "Inside the house" (SleepPlaceOptions). The design system's Dialog, so on Home it is one of Home's cards: it rests
 * low on phones (the camera frames Mallow above it) and in the right-hand column on wide screens, like the energy
 * question. One tap, no text, no time pressure: it waits until it is answered.
 *
 * - `mode="ask"`: the first tuck-in after this update asks (CareDock `useCare`), once. A picture saves that place;
 *   "Not now" (or Escape, or the scrim) keeps outside and saves 'outside'. Either way the card never comes back
 *   (Settings has the choice), and the tuck-in goes ahead with the place picked (`onDone`).
 * - `mode="change"`: opened from the bedtime note's "Sleeping outside · Change"; the place in effect is marked. A
 *   picture saves it; Close (or Escape, or the scrim) changes nothing.
 * The choice is saved here (stores/settingsStore.ts `sleepPlace`); the 3D world follows it while Mallow sleeps
 * (WorldCanvas: `input.sleepInside`).
 */
import { Button, Dialog, haptic } from '@/design-system';
import { sleepPlaceOf, type SleepPlace } from '@/game/rules/house';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { sleepQuestion } from './rules';
import { SleepPlaceOptions } from './SleepPlaceOptions';

export type SleepPlaceCardMode = 'ask' | 'change';

/** Save where Mallow sleeps (both modes save through here). */
export function saveSleepPlace(place: SleepPlace): void {
  if (useSettings.getState().sleepPlace !== place) useSettings.getState().set({ sleepPlace: place });
}

export function SleepPlaceCard({ open, mode, onDone }: { open: boolean; mode: SleepPlaceCardMode; onDone: (place: SleepPlace | null) => void }) {
  const name = useProfile((s) => s.petName).trim() || 'Mallow';
  const saved = useSettings((s) => s.sleepPlace);

  const choose = (place: SleepPlace) => {
    haptic('light');
    saveSleepPlace(place);
    onDone(place);
  };
  // "Not now" keeps outside (and the question is answered); Close changes nothing
  const leave = () => {
    if (mode === 'ask') {
      saveSleepPlace('outside');
      onDone('outside');
    } else onDone(null);
  };

  return (
    <Dialog
      open={open}
      onClose={leave}
      title={sleepQuestion(name)}
      actions={
        <Button block variant="ghost" onClick={leave}>
          {mode === 'ask' ? 'Not now' : 'Close'}
        </Button>
      }
    >
      <div data-testid="sleep-place-card" data-mode={mode}>
        {mode === 'ask' && <p>You can change this any time in Settings.</p>}
        <div className="mt-3">
          <SleepPlaceOptions kind="buttons" value={mode === 'change' ? sleepPlaceOf(saved) : null} onChoose={choose} label={sleepQuestion(name)} art={60} />
        </div>
      </div>
    </Dialog>
  );
}
