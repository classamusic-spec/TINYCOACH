/**
 * The first-load pieces Home lends its moments chunk (see moments/host.ts for why the chunk doesn't import them).
 * Everything here is already in the first load; this object only hands the references over.
 */
import { useNavigate } from 'react-router';
import { Button, Dialog, haptic, modalLayerOpen, toast, useToasts } from '@/design-system';
import { LazyPostcardFront, LazyStampArt } from '@/design-system/stickers/lazy';
import { storyIcon } from '@/design-system/stickers/storyLazy';
import { companionAsleep, isBedtime } from '@/game/rules/care';
import { KEEPSAKES } from '@/game/rules/expeditionStories';
import { useStage } from '@/game/scene/stageStore';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import { usePresence } from '@/game/services/presence';
import { todayKey } from '@/game/services/progression';
import { ridingPostcardId, useExpeditions } from '@/stores/expeditionStore';
import { useFocus } from '@/stores/focusStore';
import { usePet } from '@/stores/petStore';
import { MEMORY_MILESTONES, pickLine, recentLines } from './petLines';
import { StagePortrait } from './StagePortrait';
import { usePetLineStore } from './ThoughtBubble';
import type { MomentsHost } from './moments/host';

export const MOMENTS_HOST: MomentsHost = {
  useStage,
  usePet,
  useExpeditions,
  ridingPostcardId,
  useFocus,
  usePresence,
  useToasts,
  usePetLineStore,
  useNavigate,
  todayKey,
  companionAsleep,
  isBedtime,
  littleSproutsActive,
  modalLayerOpen,
  pickLine,
  recentLines,
  MEMORY_MILESTONES,
  KEEPSAKES,
  toast,
  haptic,
  storyIcon,
  Button,
  Dialog,
  StagePortrait,
  PostcardFront: LazyPostcardFront,
  StampArt: LazyStampArt,
};
