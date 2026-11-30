/**
 * What a grown-up sees after passing the gate inside child mode.
 * Leaving always ends the child session; "5 more minutes" is offered only
 * when the limit was reached and is never pushed.
 */
import { useNavigate } from 'react-router';
import { Clock, Home, Play, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/design-system';
import { useLittleSprouts } from '../local-storage/toddlerStore';
import { limitReached } from '../engine/session';
import { clearParentVerified } from '../engine/gate';

export function ParentMenu({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const voice = useLittleSprouts((s) => s.parent.voice);
  const setParent = useLittleSprouts((s) => s.setParent);
  const endSession = useLittleSprouts((s) => s.endSession);
  const extend = useLittleSprouts((s) => s.extendSession);
  const elapsed = useLittleSprouts((s) => s.session.elapsedMs);
  const limit = useLittleSprouts((s) => s.session.limitMin);
  const reached = limitReached(elapsed, limit);
  const minutes = Math.floor(elapsed / 60_000);

  return (
    // scrolls when the card is taller than the screen (landscape phones)
    <div className="fixed inset-0 z-[90] overflow-y-auto overscroll-contain bg-[rgba(20,32,26,0.55)] backdrop-blur-sm" style={{ fontFamily: 'var(--font-sans)' }}>
      <div className="flex min-h-full items-center justify-center p-5 [@media(max-height:500px)]:p-3">
        <div role="dialog" aria-modal="true" aria-labelledby="ls-parent-menu" className="card-soft w-full max-w-md p-6 text-ink">
          <h2 id="ls-parent-menu" className="font-display text-2xl font-semibold">
            Parent menu
          </h2>
          <p className="mt-1 text-ink-soft">
            Played {minutes < 1 ? 'less than a minute' : `${minutes} min`} this session{limit ? ` · limit ${limit} min` : ''}.
          </p>
          <div className="mt-5 flex flex-col gap-3">
            {!reached && (
              <Button
                size="lg"
                icon={<Play size={20} />}
                onClick={() => {
                  clearParentVerified();
                  onClose();
                }}
                block
              >
                Keep playing
              </Button>
            )}
            {reached && (
              <Button
                size="lg"
                variant="secondary"
                icon={<Clock size={20} />}
                onClick={() => {
                  clearParentVerified();
                  extend(5);
                  onClose();
                  navigate('/little-sprouts', { replace: true });
                }}
                block
              >
                5 more minutes
              </Button>
            )}
            <Button
              size="lg"
              variant={reached ? 'primary' : 'secondary'}
              icon={<Home size={20} />}
              onClick={() => {
                // Leave first: ending the session while still on a game route let RequireSession's redirect
                // to the locked start screen win over the trip to the parent area.
                navigate('/parent', { replace: true, state: { fromChild: true } });
                window.setTimeout(endSession, 0);
              }}
              block
            >
              End play · parent area
            </Button>
            <Button
              variant="soft"
              icon={voice ? <VolumeX size={18} /> : <Volume2 size={18} />}
              onClick={() => setParent({ voice: !voice })}
              block
            >
              {voice ? 'Turn spoken instructions off' : 'Turn spoken instructions on'}
            </Button>
            <button
              type="button"
              onClick={() => {
                clearParentVerified();
                onClose();
              }}
              className="min-h-11 text-sm font-bold text-ink-soft"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
