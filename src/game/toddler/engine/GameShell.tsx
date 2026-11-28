/**
 * Frame shared by all 12 mini-games: world backdrop, big map + replay
 * buttons, the out-of-the-way grown-ups corner, the spoken + pictorial
 * instruction, and the reward → map (or rest) flow.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { Check, RotateCcw, Volume2 } from 'lucide-react';
import { activityDef, isActivityId, type ActivityId } from './activities';
import { worldDef } from '../worlds/worlds';
import { isWorldUnlocked, stickerDef, totalCompletions, type CompletionReward } from '../rewards/rewards';
import { useLittleSprouts } from '../local-storage/toddlerStore';
import { ACTIVITY_COMPONENTS } from '../activities';
import { BigButton, Confetti, ParentCorner } from '../controls/kit';
import { ParentGate } from '../controls/ParentGate';
import { ParentMenu } from '../controls/ParentMenu';
import { Sprout } from '../art/Sprout';
import { Star } from '../art/nature';
import { Island } from '../art/Island';
import { StickerCard } from '../rewards/StickerCard';
import { sayLine, sfx, speakIfAllowed, stopSpeech } from './audio';
import { useRestGuard, useToddlerReducedMotion } from './hooks';
import { limitReached } from './session';
import { seededRandom } from '@/utils/id';
import { WorldBackdrop } from '../worlds/WorldBackdrop';

export function GameShell() {
  const { activityId } = useParams();
  if (!isActivityId(activityId)) return <Navigate to="/little-sprouts" replace />;
  return <GameShellInner key={activityId} activityId={activityId} />;
}

function GameShellInner({ activityId }: { activityId: ActivityId }) {
  const def = activityDef(activityId);
  const world = worldDef(def.world);
  const navigate = useNavigate();
  const enabled = useLittleSprouts((s) => s.parent.enabledActivities.includes(activityId));
  const allOpen = useLittleSprouts((s) => s.parent.allWorldsOpen);
  const total = useLittleSprouts((s) => totalCompletions(s.progress));
  const countingMax = useLittleSprouts((s) => s.parent.countingMax);
  const memoryPairs = useLittleSprouts((s) => s.parent.memoryPairs);
  const recordPlay = useLittleSprouts((s) => s.recordPlay);
  const completeActivity = useLittleSprouts((s) => s.completeActivity);
  const setLastWorld = useLittleSprouts((s) => s.setLastWorld);
  const reduced = useToddlerReducedMotion();
  const [round, setRound] = useState(1);
  const [hintKey, setHintKey] = useState(0);
  const [reward, setReward] = useState<CompletionReward | null>(null);
  const [gate, setGate] = useState(false);
  const [menu, setMenu] = useState(false);
  const completedRef = useRef(false);
  // Inside a game the child always gets to finish (and see the reward); the
  // guard only steps in after the grace window.
  const limitHit = useRestGuard(true);

  const unlocked = isWorldUnlocked(def.world, total, allOpen);
  const rand = useMemo(() => seededRandom((Date.now() ^ (round * 7919)) >>> 0), [round]);

  const instruct = useCallback(() => {
    setHintKey((k) => k + 1);
    speakIfAllowed(def.instruction);
  }, [def.instruction]);

  useEffect(() => {
    recordPlay(activityId);
    setLastWorld(def.world);
    const t = window.setTimeout(instruct, 450);
    return () => {
      window.clearTimeout(t);
      stopSpeech();
    };
    // Re-run for "play again" rounds.
  }, [activityId, round]); // eslint-disable-line react-hooks/exhaustive-deps

  const onComplete = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    sfx('toddler_activity_complete');
    window.setTimeout(() => sayLine('toddler_voice_great_job'), 350);
    window.setTimeout(() => sfx('reward_star_collect'), 700);
    setReward(completeActivity(activityId));
  }, [activityId, completeActivity]);

  if (!enabled || !unlocked) return <Navigate to="/little-sprouts" replace />;

  const settings = { countingMax, memoryPairs, reducedMotion: reduced };
  const Activity = ACTIVITY_COMPONENTS[activityId];

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: world.sky[1] }}>
      <WorldBackdrop world={def.world} />
      <main className="absolute inset-0 pt-[calc(var(--safe-top)+104px)] pb-[max(16px,var(--safe-bottom))]" aria-label={def.name}>
        <Activity
          key={round}
          hintKey={hintKey}
          onComplete={onComplete}
          settings={settings}
          say={(text) => speakIfAllowed(text)}
          rand={rand}
        />
      </main>

      <header className="absolute inset-x-0 top-0 z-20 flex items-start justify-between px-4 pt-[calc(var(--safe-top)+14px)]">
        <BigButton label="Back to the map" onClick={() => navigate('/little-sprouts')} size={76}>
          <span className="pointer-events-none block w-[58px]">
            <Island world={def.world} size="100%" />
          </span>
        </BigButton>
        <div className="flex items-start gap-3">
          <BigButton label="Show me again" onClick={instruct} size={76} tone="sky">
            <Volume2 size={34} strokeWidth={2.6} className="text-[#1f5f86]" />
          </BigButton>
          <ParentCorner onOpen={() => setGate(true)} className="mt-3" />
        </div>
      </header>

      {reward && (
        <RewardOverlay
          reward={reward}
          limitReached={limitHit}
          onAgain={() => {
            completedRef.current = false;
            setReward(null);
            setRound((r) => r + 1);
          }}
          onDone={() => {
            const s = useLittleSprouts.getState();
            navigate(limitReached(s.session.elapsedMs, s.session.limitMin) ? '/little-sprouts/rest' : '/little-sprouts');
          }}
        />
      )}

      <ParentGate
        open={gate}
        onCancel={() => setGate(false)}
        onPass={() => {
          setGate(false);
          setMenu(true);
        }}
      />
      {menu && <ParentMenu onClose={() => setMenu(false)} />}
    </div>
  );
}

function RewardOverlay({
  reward,
  limitReached: reached,
  onAgain,
  onDone,
}: {
  reward: CompletionReward;
  limitReached: boolean;
  onAgain: () => void;
  onDone: () => void;
}) {
  const sticker = reward.sticker ? stickerDef(reward.sticker) : undefined;
  const worldSticker = reward.worldSticker ? stickerDef(reward.worldSticker) : undefined;
  return (
    <div
      className="absolute inset-0 z-50 grid place-items-center overflow-hidden px-4 backdrop-blur-md"
      style={{ background: 'radial-gradient(circle at 50% 42%, #fffbe4 0%, #ffefb8 42%, rgba(160,214,146,0.97) 100%)' }}
      role="dialog"
      aria-label="Well done!"
    >
      <Confetti playKey={1} count={22} />
      <div className="relative flex flex-col items-center">
        <div className="relative">
          <Sprout expression="excited" size={168} className="ls-pop" />
          <div className="ls-pop absolute -right-10 -bottom-2" style={{ animationDelay: '0.35s' }}>
            <Star size={86} face />
          </div>
        </div>
        {(sticker || worldSticker) && (
          <div className="mt-4 flex items-center gap-4">
            {sticker && (
              <div className="ls-pop" style={{ animationDelay: '0.6s' }}>
                <StickerCard art={sticker.art} label={sticker.label} size={70} tilt={-6} />
              </div>
            )}
            {worldSticker && (
              <div className="ls-pop" style={{ animationDelay: '0.85s' }}>
                <StickerCard art={worldSticker.art} label={worldSticker.label} size={84} tilt={5} />
              </div>
            )}
          </div>
        )}
        {reward.newlyUnlocked.length > 0 && (
          <div className="ls-pop mt-4 flex items-center gap-2 rounded-full bg-white/80 px-4 py-2 shadow" style={{ animationDelay: '1s' }}>
            <span className="block w-16">
              <Island world={reward.newlyUnlocked[0]!} size="100%" />
            </span>
            <span className="text-lg font-semibold text-[#2f5e3a]">New world!</span>
          </div>
        )}
        <div className="mt-7 flex items-center gap-6">
          {!reached && (
            <BigButton label="Play again" onClick={onAgain} size={80} tone="sky">
              <RotateCcw size={34} strokeWidth={2.8} className="text-[#1f5f86]" />
            </BigButton>
          )}
          <BigButton label={reached ? 'Time to rest' : 'Back to the map'} onClick={onDone} size={104} tone="green" className="ls-ring">
            <Check size={52} strokeWidth={3.2} className="text-white" />
          </BigButton>
        </div>
      </div>
    </div>
  );
}
