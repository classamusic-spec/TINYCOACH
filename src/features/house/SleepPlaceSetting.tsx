/**
 * b10 (Mallow's house): Settings → Time, beside Bedtime and Wake up: "Where Mallow sleeps", the same two pictures as
 * the tuck-in's question, as a radio group. Until it is chosen Mallow sleeps outside, so Outside is marked; choosing
 * either one here also answers the question (the tuck-in never asks after that).
 */
import { sleepPlaceOf } from '@/game/rules/house';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { sleepSettingLabel } from './words';
import { SleepPlaceOptions } from './SleepPlaceOptions';

export function SleepPlaceSetting() {
  const name = useProfile((s) => s.petName).trim() || 'Mallow';
  const saved = useSettings((s) => s.sleepPlace);
  const set = useSettings((s) => s.set);
  const label = sleepSettingLabel(name);
  return (
    <div className="pt-1" data-testid="sleep-place-setting">
      <p className="mb-1.5 text-sm font-bold text-ink-soft" aria-hidden>
        {label}
      </p>
      <SleepPlaceOptions kind="radios" value={sleepPlaceOf(saved)} onChoose={(place) => set({ sleepPlace: place })} label={label} art={52} />
    </div>
  );
}
