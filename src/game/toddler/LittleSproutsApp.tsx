/**
 * Tiny Coach — Little Sprouts Adventure (parent-supervised play, ages ~2–5).
 *
 * Local-first and network-silent: no analytics, no AI, no purchases, no
 * external links, no mic/camera/location. Entering and leaving require the
 * parental gate. The adult 3D world is never mounted here (see App.tsx).
 */
import { Navigate, Route, Routes } from 'react-router';
import './toddler.css';
import { useLittleSprouts } from './local-storage/toddlerStore';
import { useSessionClock, useToddlerAudioMode, useToddlerReducedMotion } from './engine/hooks';
import { WorldMap } from './worlds/WorldMap';
import { GameShell } from './engine/GameShell';
import { StickerBook } from './rewards/StickerBook';
import { RestScreen, StartScreen } from './screens';

function RequireSession({ children }: { children: React.ReactNode }) {
  const active = useLittleSprouts((s) => s.session.active);
  if (!active) return <Navigate to="/little-sprouts" replace />;
  return <>{children}</>;
}

export default function LittleSproutsApp() {
  useToddlerAudioMode();
  useSessionClock();
  const reduced = useToddlerReducedMotion();
  const active = useLittleSprouts((s) => s.session.active);

  return (
    <div className="ls-root fixed inset-0 overflow-hidden bg-[#cdeeff]" data-ls-motion={reduced ? 'reduced' : 'full'}>
      <Routes>
        <Route index element={active ? <WorldMap /> : <StartScreen />} />
        <Route
          path="play/:activityId"
          element={
            <RequireSession>
              <GameShell />
            </RequireSession>
          }
        />
        <Route
          path="stickers"
          element={
            <RequireSession>
              <StickerBook />
            </RequireSession>
          }
        />
        <Route path="rest" element={<RestScreen />} />
        <Route path="*" element={<Navigate to="/little-sprouts" replace />} />
      </Routes>
    </div>
  );
}
