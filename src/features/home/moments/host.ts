/**
 * What Home lends the moments chunk. HomeScreen builds this object (`MOMENTS_HOST`) and hands it to HomeMoments; the
 * chunk takes every first-load module it needs from here instead of importing it.
 *
 * Why: rolldown keeps a module shared by the first load and a lazy chunk in the first load only when it can prove no
 * chunk cycle; importing a dozen first-load stores and helpers from this chunk made it give up and split them into
 * extra first-load files (measured +5 KB gz). The chunk still imports, directly, what never sits in the entry chunk:
 * whole common chunks (settings, progress/profile/habits, events), stores that load lazily (visitors, mood, moments)
 * and lazy art. Types only in this file (erased at build time); `setHost` keeps the object for the chunk's modules.
 */
import type { useNavigate } from 'react-router';
import type { Button, Dialog, haptic, modalLayerOpen, toast, useToasts } from '@/design-system';
import type { LazyPostcardFront, LazyStampArt } from '@/design-system/stickers/lazy';
import type { storyIcon } from '@/design-system/stickers/storyLazy';
import type { companionAsleep, isBedtime } from '@/game/rules/care';
import type { KEEPSAKES } from '@/game/rules/expeditionStories';
import type { useStage } from '@/game/scene/stageStore';
import type { littleSproutsActive } from '@/game/services/loopMetrics';
import type { usePresence } from '@/game/services/presence';
import type { todayKey } from '@/game/services/progression';
import type { ridingPostcardId, useExpeditions } from '@/stores/expeditionStore';
import type { useFocus } from '@/stores/focusStore';
import type { usePet } from '@/stores/petStore';
import type { extraIdle, MEMORY_MILESTONES, pickLine, recentLines } from '@/features/home/petLines';
import type { StagePortrait } from '@/features/home/StagePortrait';
import type { usePetLineStore } from '@/features/home/ThoughtBubble';
// flavor pass (shell): what the first-run tour and "Show me" need (CoachMarks rides in this chunk)
import type { motion, useReducedMotion } from 'motion/react';
import type { focusQuietly, Sheet, useLayer } from '@/design-system';
import type { canStart, isNight } from '@/game/services/expeditions';
import type { TRIP_COPY } from '@/features/home/lines/trips';
// moment batch: one celebration at a time (moments/sequence.ts)
import type { celebrationQuiet, celebrationTurn, celebrationWaiting, claimCelebration, lastTurn } from './sequence';

export interface MomentsHost {
  useStage: typeof useStage;
  usePet: typeof usePet;
  useExpeditions: typeof useExpeditions;
  ridingPostcardId: typeof ridingPostcardId;
  useFocus: typeof useFocus;
  usePresence: typeof usePresence;
  useToasts: typeof useToasts;
  usePetLineStore: typeof usePetLineStore;
  useNavigate: typeof useNavigate;
  todayKey: typeof todayKey;
  companionAsleep: typeof companionAsleep;
  isBedtime: typeof isBedtime;
  littleSproutsActive: typeof littleSproutsActive;
  modalLayerOpen: typeof modalLayerOpen;
  pickLine: typeof pickLine;
  recentLines: typeof recentLines;
  MEMORY_MILESTONES: typeof MEMORY_MILESTONES;
  KEEPSAKES: typeof KEEPSAKES;
  toast: typeof toast;
  haptic: typeof haptic;
  storyIcon: typeof storyIcon;
  Button: typeof Button;
  Dialog: typeof Dialog;
  StagePortrait: typeof StagePortrait;
  PostcardFront: typeof LazyPostcardFront;
  StampArt: typeof LazyStampArt;
  // flavor pass (shell): the tour (features/home/CoachMarks.tsx)
  motion: typeof motion;
  useReducedMotion: typeof useReducedMotion;
  focusQuietly: typeof focusQuietly;
  useLayer: typeof useLayer;
  Sheet: typeof Sheet;
  canStart: typeof canStart;
  isNight: typeof isNight;
  TRIP_COPY: typeof TRIP_COPY;
  // moment batch: one celebration at a time
  celebrationTurn: typeof celebrationTurn;
  celebrationWaiting: typeof celebrationWaiting;
  celebrationQuiet: typeof celebrationQuiet;
  claimCelebration: typeof claimCelebration;
  // b7 energy: a low day's idle thoughts (features/energy/EnergyMoment.tsx sets them)
  extraIdle: typeof extraIdle;
  // b7 morning: whether the welcome back came first on this visit
  lastTurn: typeof lastTurn;
}

let current: MomentsHost | null = null;

/** HomeMoments keeps the host for its modules (set before any of them renders). */
export function setHost(h: MomentsHost): void {
  current = h;
}

/** The host Home lent the chunk. */
export function host(): MomentsHost {
  if (!current) throw new Error('moments: no host');
  return current;
}
