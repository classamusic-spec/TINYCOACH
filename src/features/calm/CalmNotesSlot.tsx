/**
 * Calm mode's notes in the Today sheet (CalmNotes.tsx, its own small chunk). Only this shell ships with Home: it
 * loads the notes when fewer surprises is on, or when this device keeps "What helps you" preferences (reset ideas
 * added to today live there), and hands them what they need from Home (whether Mallow is asleep, whether the 3D
 * world is on screen, the visit). Never in Little Sprouts (Home isn't there).
 */
import { useState } from 'react';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { useStage } from '@/game/scene/stageStore';
import { usePresence } from '@/game/services/presence';
import { useSettings } from '@/stores/settingsStore';
import { useCompanionAsleep } from '@/features/home/useCompanionAsleep';

const notes = lazyModule(() => import('./CalmNotes'));

/** Saved "What helps you" preferences on this device (read once per Home visit; never parsed here). */
function hasPrefs(): boolean {
  try {
    return localStorage.getItem('tc.prefs.v1') !== null;
  } catch {
    return false;
  }
}

export function CalmNotesSlot() {
  const fewer = useSettings((s) => s.calm?.fewerSurprises ?? false);
  const [prefs] = useState(hasPrefs);
  return fewer || prefs || notes.get() ? <LoadedNotes /> : null;
}

function LoadedNotes() {
  const m = notes.use();
  const asleep = useCompanionAsleep();
  const world = useStage((s) => s.ready);
  const wake = usePresence((s) => s.wake);
  return m ? <m.CalmNotes asleep={asleep} world={world} wake={wake} /> : null;
}
