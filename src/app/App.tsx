import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { motion, useReducedMotion } from 'motion/react';
import { AppShell } from './AppShell';
import { SettingsSync } from './SettingsSync';
import { SplashScreen, splashFailed } from './SplashScreen';
import { LogoMark, ToastViewport, useToasts } from '@/design-system';
import { useProfile } from '@/stores/profileStore';
import { sound } from '@/sound/soundEngine';
import { HomeScreen } from '@/features/home/HomeScreen';
import { CelebrationLayer } from '@/features/home/CelebrationLayer';
import { SafetyLayer } from '@/features/safety/SafetyLayer';
import { useStage } from '@/game/scene/stageStore';
import { ErrorBoundary, QuietBoundary } from './ErrorBoundary';
import { RetiredSprouts } from './SproutsRetired';
import { WorldSky } from './WorldSky';
import { useWorldStatus } from './worldStatus';

const WorldCanvas = lazy(() => import('@/game/scene/WorldCanvas'));
const OnboardingFlow = lazy(() => import('@/features/onboarding/OnboardingFlow'));
const HabitsScreen = lazy(() => import('@/features/habits/HabitsScreen'));
const HabitEditorScreen = lazy(() => import('@/features/habits/HabitEditorScreen'));
const IslandScreen = lazy(() => import('@/features/garden/IslandScreen'));
const SettingsScreen = lazy(() => import('@/features/settings/SettingsScreen'));
const FocusScreen = lazy(() => import('@/features/focus/FocusScreen'));
const MoodScreen = lazy(() => import('@/features/mood/MoodScreen'));
const SupportScreen = lazy(() => import('@/features/support/SupportScreen'));
const LegalScreen = lazy(() => import('@/features/legal/LegalScreen'));
const StudioScreen = lazy(() => import('@/features/studio/StudioScreen'));
const MemoriesScreen = lazy(() => import('@/features/memories/MemoriesScreen'));
// b11: the Supporter pack's page (SUPPORTER_PACK_PATH), reached from Settings and the "Supporter pack" labels only
const SupporterScreen = lazy(() => import('@/features/supporter/SupporterScreen'));

function RequireOnboarding({ children }: { children: React.ReactNode }) {
  const onboarded = useProfile((s) => s.onboarded);
  const loc = useLocation();
  if (!onboarded) return <Navigate to="/welcome" replace state={{ from: loc.pathname }} />;
  return <>{children}</>;
}

/**
 * While a screen's code loads (e.g. a reload mid-onboarding): a gently breathing logo mark in the middle of the
 * screen instead of a spinner. It fades in after a beat so quick loads never flash it, and holds still with reduced
 * motion. aria-busy keeps the splash waiting for the real screen.
 */
function ScreenFallback() {
  const calm = useReducedMotion() || (typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced');
  return (
    <div className="pointer-events-none fixed inset-0 z-10 grid place-items-center" aria-busy="true" aria-label="Loading">
      <motion.span aria-hidden className="block" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.12, duration: 0.3 }}>
        <motion.span
          className="block"
          animate={calm ? undefined : { scale: [1, 1.05, 1], opacity: [0.78, 1, 0.78] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        >
          <LogoMark size={76} />
        </motion.span>
      </motion.span>
    </div>
  );
}

/** A failed layer must not leave a cinematic running (the tab bar hides while one is set). */
const endCinematic = () => useStage.getState().endCinematic();
/** A toast that can't draw is dropped, so the next one can. */
const clearToasts = () => useToasts.getState().clear();

export function App() {
  useEffect(() => {
    sound.installUnlockListeners();
  }, []);

  return (
    <BrowserRouter>
      <SettingsSync />
      <WorldLayer />
      <Screens />
      {/* Each layer fails on its own (a broken postcard never blanks the app); they try again on the next route. */}
      <Layer name="celebration" onError={endCinematic}>
        <CelebrationLayer />
      </Layer>
      <Layer name="safety">
        <SafetyLayer />
      </Layer>
      <Layer name="toast" onError={clearToasts}>
        <ToastViewport />
      </Layer>
      <QuietBoundary name="splash" onError={splashFailed}>
        <SplashScreen />
      </QuietBoundary>
    </BrowserRouter>
  );
}

function Layer({ name, onError, children }: { name: string; onError?: () => void; children: React.ReactNode }) {
  const { pathname } = useLocation();
  return (
    <QuietBoundary name={name} onError={onError} resetKey={pathname}>
      {children}
    </QuietBoundary>
  );
}

/** The routed screens. A screen that throws shows the recovery card; another route tries again. */
function Screens() {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={<ScreenFallback />}>
        {/* Little Sprouts was retired (D-098): /little-sprouts… and /parent… go Home, with a one-time note. */}
        <RetiredSprouts>
          <Routes>
            <Route path="/welcome/*" element={<OnboardingFlow />} />
            <Route path="/studio" element={<StudioScreen />} />
            <Route path="/legal/:doc" element={<LegalScreen />} />
            <Route
              path="/focus"
              element={
                <RequireOnboarding>
                  <FocusScreen />
                </RequireOnboarding>
              }
            />
            <Route
              path="/mood"
              element={
                <RequireOnboarding>
                  <MoodScreen />
                </RequireOnboarding>
              }
            />
            <Route
              element={
                <RequireOnboarding>
                  <AppShell />
                </RequireOnboarding>
              }
            >
              <Route index element={<HomeScreen />} />
              <Route path="habits" element={<HabitsScreen />} />
              <Route path="habits/new" element={<HabitEditorScreen />} />
              <Route path="habits/:id" element={<HabitEditorScreen />} />
              {/* D-192: the demo coach is gone; an old link to it lands on Help & support (its crisis links live there now) */}
              <Route path="coach" element={<Navigate to="/support" replace />} />
              {/* flavor pass (journal): the Garden is the Island screen; it sends old /garden addresses to the right place */}
              <Route path="garden/*" element={<IslandScreen />} />
              <Route path="island/*" element={<IslandScreen />} />
              <Route path="settings/*" element={<SettingsScreen />} />
              <Route path="support" element={<SupportScreen />} />
              <Route path="memories" element={<MemoriesScreen />} />
              {/* b11: features/supporter/SupporterLabel.tsx SUPPORTER_PACK_PATH ('/supporter') */}
              <Route path="supporter" element={<SupporterScreen />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </RetiredSprouts>
      </Suspense>
    </ErrorBoundary>
  );
}

const markWorldFailed = () => useWorldStatus.getState().markFailed();

/**
 * The persistent 3D world lives under every adult route; screens choose the view. It is optional: while it loads,
 * and for good if it can't (no WebGL, or its code failed to load), a static time-of-day sky stands in and every
 * screen keeps working.
 */
function WorldLayer() {
  const loc = useLocation();
  if (loc.pathname.startsWith('/little-sprouts')) return null; // child mode never mounts the adult world
  return (
    <>
      <WorldSky />
      <QuietBoundary name="world" onError={markWorldFailed}>
        <Suspense fallback={null}>
          <WorldCanvas />
        </Suspense>
      </QuietBoundary>
    </>
  );
}
