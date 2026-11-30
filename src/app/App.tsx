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
import { useLittleSprouts } from '@/game/toddler/local-storage/toddlerStore';
import { useStage } from '@/game/scene/stageStore';
import { ErrorBoundary, QuietBoundary } from './ErrorBoundary';
import { WorldSky } from './WorldSky';
import { useWorldStatus } from './worldStatus';

const WorldCanvas = lazy(() => import('@/game/scene/WorldCanvas'));
const OnboardingFlow = lazy(() => import('@/features/onboarding/OnboardingFlow'));
const HabitsScreen = lazy(() => import('@/features/habits/HabitsScreen'));
const HabitEditorScreen = lazy(() => import('@/features/habits/HabitEditorScreen'));
const CoachScreen = lazy(() => import('@/features/coach/CoachScreen'));
const GardenScreen = lazy(() => import('@/features/garden/GardenScreen'));
const SettingsScreen = lazy(() => import('@/features/settings/SettingsScreen'));
const FocusScreen = lazy(() => import('@/features/focus/FocusScreen'));
const MoodScreen = lazy(() => import('@/features/mood/MoodScreen'));
const SupportScreen = lazy(() => import('@/features/support/SupportScreen'));
const LegalScreen = lazy(() => import('@/features/legal/LegalScreen'));
const ParentArea = lazy(() => import('@/features/parent/ParentArea'));
const LittleSproutsApp = lazy(() => import('@/game/toddler/LittleSproutsApp'));
const StudioScreen = lazy(() => import('@/features/studio/StudioScreen'));
const MemoriesScreen = lazy(() => import('@/features/memories/MemoriesScreen'));

function RequireOnboarding({ children }: { children: React.ReactNode }) {
  const onboarded = useProfile((s) => s.onboarded);
  const loc = useLocation();
  if (!onboarded) return <Navigate to="/welcome" replace state={{ from: loc.pathname }} />;
  return <>{children}</>;
}

/**
 * Child-safety guard: while a Little Sprouts session is active, a reload or
 * relaunch can never land a child in the adult app — only /little-sprouts
 * or the gated /parent area are reachable.
 */
function ChildSessionGuard({ children }: { children: React.ReactNode }) {
  const active = useLittleSprouts((s) => s.session.active);
  const loc = useLocation();
  if (active && !loc.pathname.startsWith('/little-sprouts') && !loc.pathname.startsWith('/parent')) {
    return <Navigate to="/little-sprouts" replace />;
  }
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
        <ChildSessionGuard>
          <Routes>
            <Route path="/welcome/*" element={<OnboardingFlow />} />
            <Route path="/studio" element={<StudioScreen />} />
            <Route path="/little-sprouts/*" element={<LittleSproutsApp />} />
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
            {/*
              Gated like /little-sprouts (its own parental gate), not by adult onboarding: "Parent settings" and
              "End play" in Little Sprouts must reach it on a device where nobody set up the adult app.
            */}
            <Route path="/parent/*" element={<ParentArea />} />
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
              <Route path="coach" element={<CoachScreen />} />
              <Route path="garden/*" element={<GardenScreen />} />
              <Route path="settings/*" element={<SettingsScreen />} />
              <Route path="support" element={<SupportScreen />} />
              <Route path="memories" element={<MemoriesScreen />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ChildSessionGuard>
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
