/** Rest (session limit) and Start ("grown-up needed") screens. */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Sprout } from './art/Sprout';
import { Cloud, Moon, Star } from './art/nature';
import { ParentCorner } from './controls/kit';
import { ParentGate } from './controls/ParentGate';
import { clearParentVerified } from './engine/gate';
import { ParentMenu } from './controls/ParentMenu';
import { useLittleSprouts } from './local-storage/toddlerStore';
import { sayLine, sfx } from './engine/audio';

export function RestScreen() {
  const navigate = useNavigate();
  const active = useLittleSprouts((s) => s.session.active);
  const [gate, setGate] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => sfx('ambient_sleep_soft'), 300);
    const t2 = window.setTimeout(() => sayLine('toddler_voice_goodbye'), 900);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden bg-[linear-gradient(180deg,#2c2f78_0%,#5b5bb0_55%,#9a8fd8_100%)] text-white">
      {[
        [10, 12, 30],
        [78, 8, 24],
        [60, 22, 16],
        [24, 28, 18],
        [88, 30, 20],
        [42, 10, 14],
      ].map(([x, y, s], i) => (
        <span key={i} aria-hidden className={`ls-twinkle ls-delay-${(i % 3) + 1} absolute block`} style={{ left: `${x}%`, top: `${y}%`, width: s }}>
          <Star size="100%" />
        </span>
      ))}
      <div aria-hidden className="ls-float absolute top-[6%] right-[8%] w-[min(30vw,170px)]">
        <Moon size="100%" />
      </div>
      <div aria-hidden className="absolute inset-x-[-10%] bottom-0 h-[20%] rounded-[50%_50%_0_0/100%_100%_0_0] bg-[linear-gradient(180deg,#4d5aa8,#3a4590)]" />
      <div aria-hidden className="absolute inset-x-[-25%] bottom-[-5%] h-[14%] rounded-[50%_50%_0_0/100%_100%_0_0] bg-[#2f3a80]" />
      <main className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="relative">
          <div className="absolute inset-x-[-18%] bottom-[-12%] opacity-95" aria-hidden>
            <Cloud size="100%" />
          </div>
          <div className="relative w-[min(56vw,38vh,300px)]">
            <Sprout size="100%" expression="sleepy" />
          </div>
        </div>
        <h1 className="mt-6 text-[2.6rem] leading-tight font-semibold drop-shadow">Time to rest</h1>
        <p className="max-w-sm text-lg text-white/85">Sprout is getting sleepy. A grown-up can take it from here.</p>
        {!active && (
          <button
            type="button"
            onClick={() => navigate('/parent')}
            className="mt-2 min-h-12 rounded-full bg-white/20 px-6 font-sans font-bold text-white ring-1 ring-white/40"
          >
            Parent area
          </button>
        )}
      </main>
      {active && (
        <div className="absolute top-[calc(var(--safe-top)+14px)] right-4">
          <ParentCorner onOpen={() => setGate(true)} />
        </div>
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

export function StartScreen() {
  const navigate = useNavigate();
  const startSession = useLittleSprouts((s) => s.startSession);
  return (
    <div className="absolute inset-0 overflow-y-auto bg-[linear-gradient(180deg,#bfe8ff_0%,#e3f4ff_50%,#fff4dc_100%)]">
      <main className="mx-auto flex min-h-full max-w-lg flex-col items-center justify-center gap-4 px-5 py-10 text-center">
        <div className="w-[min(44vw,26vh,220px)]">
          <Sprout size="100%" expression="curious" />
        </div>
        <h1 className="text-4xl font-semibold text-[#2f5e3a]">Little Sprouts</h1>
        <p className="text-lg text-[#45604c]">A grown-up starts playtime.</p>
        <ParentGate
          open
          variant="page"
          title="Start Little Sprouts"
          subtitle="Grown-ups: press and hold, then answer the question."
          onPass={() => {
            clearParentVerified();
            startSession();
            sayLine('toddler_voice_welcome');
            navigate('/little-sprouts', { replace: true });
          }}
        />
        <button
          type="button"
          onClick={() => navigate('/parent')}
          className="min-h-12 rounded-full px-5 font-sans font-bold text-[#2f5e3a] hover:bg-white/50"
        >
          Parent settings
        </button>
      </main>
    </div>
  );
}
