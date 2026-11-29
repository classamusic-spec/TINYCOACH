import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { AppShell } from './AppShell';
import { SettingsSync } from './SettingsSync';
import { SplashScreen } from './SplashScreen';
import { ToastViewport } from '@/design-system';
import { useProfile } from '@/stores/profileStore';
import { sound } from '@/sound/soundEngine';
import { HomeScreen } from '@/features/home/HomeScreen';
import { CelebrationLayer } from '@/features/home/CelebrationLayer';
import { SafetyLayer } from '@/features/safety/SafetyLayer';
import { useLittleSprouts } from '@/game/toddler/local-storage/toddlerStore';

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

function ScreenFallback() {
  return (
    <div className="grid min-h-[60dvh] place-items-center" aria-busy="true" aria-label="Loading">
      <div className="size-10 animate-spin rounded-full border-4 border-leaf/30 border-t-leaf" />
    </div>
  );
}

export function App() {
  useEffect(() => {
    sound.installUnlockListeners();
  }, []);

  return (
    <BrowserRouter>
      <SettingsSync />
      <WorldLayer />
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
          <Route
            path="/parent/*"
            element={
              <RequireOnboarding>
                <ParentArea />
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
      <CelebrationLayer />
      <SafetyLayer />
      <ToastViewport />
      <SplashScreen />
    </BrowserRouter>
  );
}

/** The persistent 3D world lives under every adult route; screens choose the view. */
function WorldLayer() {
  const loc = useLocation();
  if (loc.pathname.startsWith('/little-sprouts')) return null; // child mode never mounts the adult world
  return (
    <Suspense fallback={null}>
      <WorldCanvas />
    </Suspense>
  );
}
