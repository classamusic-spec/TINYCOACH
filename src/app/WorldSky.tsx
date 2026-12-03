/**
 * The static sky behind the 3D screens while the world loads, and instead of it when it can't run (no WebGL, or
 * its code failed to load): the splash's time-of-day gradient (dawn / day / dusk / night, the same hour rule as the
 * boot sky and the world), so a screen never sits on plain cream. It steps aside a moment after the world has
 * faded in (the canvas fades over 700 ms), and is never drawn on screens without a world. When the world can't run,
 * the companion stands on it in 2D (SkyCompanion, D-082).
 */
import { useEffect, useState } from 'react';
import { useStage } from '@/game/scene/stageStore';
import { useSettings } from '@/stores/settingsStore';
import { localHour } from '@/utils/time';
import { SkyCompanion } from './SkyCompanion';
import { SKIES, skyForHour } from './SplashScreen';
import { useWorldStatus } from './worldStatus';

/** Longer than the world canvas's fade-in, so the sky never vanishes under a half-faded canvas. */
const HANDOFF_MS = 900;

export function WorldSky() {
  const view = useStage((s) => s.view);
  const ready = useStage((s) => s.ready);
  const failed = useWorldStatus((s) => s.failed);
  const timeZone = useSettings((s) => s.timeZone);
  const [hour, setHour] = useState(() => localHour(new Date(), timeZone));
  const worldUp = ready && !failed;
  const [handedOff, setHandedOff] = useState(worldUp);

  useEffect(() => {
    const tick = () => setHour(localHour(new Date(), timeZone));
    tick();
    const id = window.setInterval(tick, 5 * 60_000);
    return () => window.clearInterval(id);
  }, [timeZone]);

  useEffect(() => {
    if (!worldUp) {
      setHandedOff(false);
      return;
    }
    const id = window.setTimeout(() => setHandedOff(true), HANDOFF_MS);
    return () => window.clearTimeout(id);
  }, [worldUp]);

  if (view === 'hidden' || handedOff) return null;
  // (b4 light) onboarding's world is a clear first morning whatever the clock says (game/world/grade.ts)
  const look = SKIES[view === 'onboarding' ? 'day' : skyForHour(hour)];
  return (
    <>
      <div aria-hidden data-testid="world-sky" data-world={failed ? 'failed' : 'loading'} className="pointer-events-none fixed inset-0 z-0 overflow-hidden" style={{ background: look.sky }}>
        <div className="absolute top-[18%] left-1/2 size-[min(120vw,720px)] -translate-x-1/2 rounded-full" style={{ background: look.glow }} />
      </div>
      {failed && <SkyCompanion hour={hour} />}
    </>
  );
}
