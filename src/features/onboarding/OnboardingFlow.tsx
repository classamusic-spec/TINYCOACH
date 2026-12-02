/**
 * Onboarding v2 — a short story over the live 3D island:
 * intro carousel → welcome (terms) → about you → goals → experience →
 * first habits (tailored, up to 3) → name your companion → three slow breaths to hatch,
 * which counts as the first tiny step (XP, a Dewdrop, a Sunbeam step).
 * Reminder questions wait until reminders can actually be delivered.
 *
 * One card stays on screen for the whole flow: its content swaps (≤320 ms) and its height springs, so a step
 * change never shows an empty island. Every step tells the 3D side where the card leaves room for the seed
 * (stageStore.band) and how far along the flow is (stageStore.onboardingProgress), so the camera can frame
 * and dolly toward it. A growing vine shows progress. Nothing here requires a diagnosis, notifications,
 * sound, or analytics consent.
 *
 * Nothing here can trap or change an existing garden:
 * - Settings → Replay welcome opens `/welcome?replay=1`: a read-only look back. `onboarded` stays true the whole
 *   time (a reload or closing the app midway can't lock anyone out), no answer is saved, nothing is planted, the
 *   demo isn't offered, steps replace each other in history (browser Back leaves the tour) and the hatch step is a
 *   "back to your garden" card.
 * - A companion that already hatched never hatches again: the last step finishes onboarding with everything as
 *   it was (older saves that came back here keep their garden).
 * - "Explore the demo" (which replaces everything) is only offered when there's no garden to lose.
 * - Going Back and changing the first habits replaces what this onboarding planted, and only that (plant.ts).
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, X } from 'lucide-react';
import clsx from 'clsx';
import { useStage, useStageView, type CameraHint } from '@/game/scene/stageStore';
import { useProfile, type GoalId } from '@/stores/profileStore';
import { useSettings, type Experience } from '@/stores/settingsStore';
import { useHabits } from '@/stores/habitStore';
import { useProgress } from '@/stores/progressStore';
import { useCinematicFallback } from '@/app/worldStatus';
import { seedDemo } from '@/game/services/demo';
import { grant, todayKey } from '@/game/services/progression';
import { HATCH_DEW, HATCH_XP } from '@/game/rules/economy';
import { useIsDesktop } from '@/accessibility/useMediaQuery';
import { sound } from '@/sound/soundEngine';
import { haptic } from '@/design-system/haptics';
import { IntroCarousel } from './IntroCarousel';
import { VineProgress } from './VineProgress';
import { suggestFirstHabits } from './habitPicks';
import { CardShell, DEFAULT_PET_NAME, ExperienceStep, GoalsStep, NameStep, StepPane, YouStep, firstName } from './parts';
import { HabitsStep } from './HabitsStep';
import { WelcomeStep } from './WelcomeStep';
import { BREATHS, BreathPane, ChargePane, HomeAgainPane, RevealPane, useBreathing } from './HatchStep';
import { useCalmMotion, type SwapCustom } from './motion';
import { plantFirstHabits } from './plant';
// calm: the optional "What helps you?" step, after the goals (features/calm)
import { HelpsStep } from '@/features/calm/HelpsStep';

const STEPS = ['intro', 'welcome', 'you', 'goals', 'helps', 'experience', 'habits', 'name', 'hatch'] as const; // calm: + 'helps'
type Step = (typeof STEPS)[number];
const isStep = (v: string | null): v is Step => !!v && (STEPS as readonly string[]).includes(v);

/** Answers so far, kept for this browser session so a reload resumes the step without losing them. */
const DRAFT_KEY = 'tc.onboarding.draft';
// Never holds consent: the Terms tick must be given in this session (audit F14). `planted`: the habits this
// onboarding planted, so changed picks replace them (plant.ts).
type Draft = { displayName?: string; goals?: GoalId[]; name?: string; planted?: string[] };
const readDraft = (): Draft => {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? '{}') as Draft;
  } catch {
    return {};
  }
};
const VINE: readonly Step[] = STEPS.slice(2);
const HINT: Record<Step, CameraHint> = {
  intro: 'wide',
  welcome: 'wide',
  you: 'medium',
  goals: 'wide',
  helps: 'wide', // calm
  experience: 'wide',
  habits: 'wide',
  name: 'close',
  hatch: 'close',
};

/**
 * Each history entry this flow pushes remembers the step it came from. history.state survives a reload, so after
 * one, Back still pops to the previous step's entry instead of stacking a duplicate (audit: a dead browser Back).
 */
type NavState = { tcFrom?: Step } | null;
const historyIndex = () => (window.history.state as { idx?: number } | null)?.idx ?? null;

/** A garden already lives on this device (beyond what this onboarding planted): the demo would replace it. */
function gardenExists(planted: readonly string[]): boolean {
  const p = useProgress.getState();
  return p.hatched || Object.keys(p.awards).length > 0 || useHabits.getState().habits.some((h) => !planted.includes(h.id));
}

export default function OnboardingFlow() {
  useStageView('onboarding');
  const navigate = useNavigate();
  const location = useLocation();
  const calm = useCalmMotion();
  const desktop = useIsDesktop();
  const profile = useProfile();
  const settings = useSettings();
  const hatch = useProgress((s) => s.hatch);
  const hatched = useProgress((s) => s.hatched);
  const setOverride = useStage((s) => s.setOverride);
  const setCameraHint = useStage((s) => s.setCameraHint);
  const setBand = useStage((s) => s.setBand);
  const setOnboardingProgress = useStage((s) => s.setOnboardingProgress);
  const trigger = useStage((s) => s.trigger);
  const hatchProgress = useStage((s) => s.hatchProgress);
  const tapHatch = useStage((s) => s.tapHatch);
  const resetHatch = useStage((s) => s.resetHatch);
  const armHatch = useStage((s) => s.armHatch);
  const cinematic = useStage((s) => s.cinematic);
  const startCinematic = useStage((s) => s.startCinematic);
  const endCinematic = useStage((s) => s.endCinematic);
  const splashUp = useStage((s) => s.splashUp);
  const [splashAtMount] = useState(splashUp);

  // The step lives in the URL (?step=goals): browser / Android back goes to the previous step instead of
  // leaving the app, and a reload resumes where you were.
  const [params, setParams] = useSearchParams();
  const urlStep = params.get('step');
  const routeStep: Step = isStep(urlStep) ? urlStep : 'intro';
  // Settings → Replay welcome: a read-only look back for someone who already finished onboarding (file comment).
  const replay = params.get('replay') === '1' && profile.onboarded;
  // While the seed hatches, the flow stays with it whatever the URL says: a browser / Android back mid-cinematic
  // must never show the Name step behind a hatched Sprout.
  const hatchLocked = cinematic?.kind === 'hatch';
  const step: Step = hatchLocked ? 'hatch' : routeStep;
  const index = STEPS.indexOf(step);
  // Direction of travel, fixed at each step change (so a re-render mid-swap can't flip it).
  const [travel, setTravel] = useState({ index, dir: 1 });
  let dir = travel.dir;
  if (travel.index !== index) {
    dir = index > travel.index ? 1 : -1;
    setTravel({ index, dir });
  }

  const navFrom = (location.state as NavState)?.tcFrom;
  const toStep = (s: Step) => {
    if (s === step) return;
    if (replay) {
      // A replay is one entry in history: its steps replace each other, so Back leaves the tour.
      setParams(s === 'intro' ? { replay: '1' } : { replay: '1', step: s }, { replace: true });
      return;
    }
    const si = STEPS.indexOf(s);
    if (si > index) setParams({ step: s }, { state: { tcFrom: step } satisfies NavState });
    else if (si === index - 1 && navFrom === s) navigate(-1);
    else setParams(s === 'intro' ? {} : { step: s }, { replace: true });
  };

  // A replay starts from what's saved (never from a leftover draft) and never writes a draft.
  const draft = useMemo<Draft>(() => (replay ? {} : readDraft()), [replay]);
  const [displayName, setDisplayName] = useState(draft.displayName ?? profile.displayName);
  const [goals, setGoals] = useState<GoalId[]>(draft.goals ?? profile.goals);
  const [name, setName] = useState(draft.name ?? profile.petName);
  const [planted, setPlanted] = useState<string[]>(draft.planted ?? []);
  const [pickedRaw, setPicked] = useState<string[] | null>(null);
  const [custom, setCustom] = useState('');
  // Consent was given when this garden began, so a replay starts ticked (and records nothing).
  const [accepted, setAccepted] = useState(replay);
  // A replay keeps the style answers on the card only (onboarding saves them as you pick).
  const [replayStyle, setReplayStyle] = useState<{ experience: Experience; littleSprouts: boolean }>(() => ({
    experience: settings.experience,
    littleSprouts: profile.wantsLittleSprouts,
  }));
  useEffect(() => {
    if (replay) return;
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ displayName, goals, name, planted } satisfies Draft));
    } catch {
      /* private mode: resuming is a nicety */
    }
  }, [replay, displayName, goals, name, planted]);
  const clearDraft = () => {
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      /* private mode */
    }
  };

  // Deep links can't skip the Terms: any step after the welcome card needs a recorded consent (audit H3).
  const consented = profile.consents.some((c) => c.key === 'terms' && c.granted);
  useEffect(() => {
    if (replay) return;
    if (STEPS.indexOf(routeStep) > STEPS.indexOf('welcome') && !consented && !hatched) {
      setParams({ step: 'welcome' }, { replace: true });
    }
  }, [replay, routeStep, consented, hatched, setParams]);

  // Back during the hatch cinematic: return to the hatch entry (forward again), or put the URL back on it.
  const hatchEntry = useRef<number | null>(null);
  useEffect(() => {
    if (routeStep === 'hatch') hatchEntry.current = historyIndex();
  }, [routeStep]);
  useEffect(() => {
    if (!hatchLocked || routeStep === 'hatch') return;
    if (hatchEntry.current !== null && historyIndex() === hatchEntry.current - 1) navigate(1);
    else setParams({ step: 'hatch' }, { replace: true, state: { tcFrom: 'name' } satisfies NavState });
  }, [hatchLocked, routeStep, navigate, setParams]);

  const hatchStarted = useRef(false);
  const options = useMemo(() => suggestFirstHabits(goals), [goals]);
  // Until the person taps, the first tailored suggestion is pre-picked.
  const picked = pickedRaw ?? options.slice(0, 1);

  // The seed dreams through the intro and the welcome card, and wakes up when you begin.
  const asleep = index < STEPS.indexOf('you');
  useEffect(() => {
    if (!hatched) setOverride({ stage: 0, asleep });
  }, [hatched, asleep, setOverride]);
  useEffect(() => () => setOverride(null), [setOverride]);

  // How far along you are (0 intro … 1 hatch): the camera dollies toward the seed as it grows.
  useEffect(() => {
    setOnboardingProgress(index / (STEPS.length - 1));
  }, [index, setOnboardingProgress]);
  useEffect(() => () => setOnboardingProgress(null), [setOnboardingProgress]);

  // Seed taps only count on the hatch step, and each visit to it starts from zero. A companion that already
  // hatched (or a replay) has nothing to hatch: that step is the way back to the garden.
  const hatchable = !hatched && !replay;
  useEffect(() => {
    const on = step === 'hatch' && hatchable;
    if (on) resetHatch();
    armHatch(on);
    return () => armHatch(false);
  }, [step, hatchable, resetHatch, armHatch]);

  // Without a 3D world (no WebGL, its code failed to load) nothing steps the hatch: the reveal comes on a timer.
  useCinematicFallback('hatch');

  // Each step frames the island differently; clear the hint when leaving onboarding.
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setCameraHint(HINT[step]);
    scroller.current?.scrollTo({ top: 0 });
  }, [step, setCameraHint]);
  useEffect(() => () => setCameraHint(null), [setCameraHint]);

  // Gentle seed wiggles while you read.
  useEffect(() => {
    if (step === 'hatch' || step === 'intro' || step === 'welcome') return;
    const t = window.setInterval(() => trigger('tap'), 5200);
    return () => window.clearInterval(t);
  }, [step, trigger]);

  // Screen-reader status for the hatch: each breath, the charge, the reveal.
  const [live, setLive] = useState('');
  const announce = useCallback((msg: string) => setLive(msg), []);
  const counted = useRef(0);
  useEffect(() => {
    setLive('');
  }, [step]);
  useEffect(() => {
    if (step !== 'hatch') {
      counted.current = 0;
      return;
    }
    if (hatchProgress < counted.current) counted.current = hatchProgress; // a fresh visit starts over
    if (hatchProgress <= counted.current) return;
    counted.current = hatchProgress;
    setLive(hatchProgress >= BREATHS ? `${BREATHS} of ${BREATHS} breaths. Here it comes…` : `${hatchProgress} of ${BREATHS} breaths`);
  }, [hatchProgress, step]);

  const breathing = useBreathing({
    onBreath: () => {
      tapHatch();
      haptic('medium');
    },
    announce,
  });
  const resetBreath = breathing.reset;
  // Leaving the hatch step mid-breath lets the seed settle.
  useEffect(() => {
    if (step !== 'hatch') resetBreath();
  }, [step, resetBreath]);

  // Third breath → hatch cinematic.
  useEffect(() => {
    if (step === 'hatch' && hatchable && hatchProgress >= BREATHS && !cinematic && !hatchStarted.current) {
      hatchStarted.current = true;
      sound.play('evolution_charge', { force: true });
      startCinematic('hatch', 0, 1);
    }
  }, [hatchProgress, step, hatchable, cinematic, startCinematic]);

  const petName = name.trim() || DEFAULT_PET_NAME;
  // The 3D side flips to 'reveal' once the new Sprout faces the camera.
  const revealed = cinematic?.kind === 'hatch' && cinematic.phase === 'reveal';
  const hatching = cinematic?.kind === 'hatch' && !revealed;
  useEffect(() => {
    if (revealed) setLive(`It hatched! Meet ${petName}.`);
  }, [revealed, petName]);

  // The free screen area for the seed: above the card on phones, left of the card column on desktop. Published
  // on every step and resize, from where the card will rest once its height spring settles.
  const header = useRef<HTMLDivElement>(null);
  const column = useRef<HTMLDivElement>(null);
  const cardHeight = useRef(0);
  const publishBand = useCallback(() => {
    const col = column.current;
    const sc = scroller.current;
    if (!col || !sc) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = col.getBoundingClientRect();
    if (desktop) {
      setBand({ top: 0.08, bottom: 0.94, left: 0.02, right: Math.max(0.4, (rect.left - 24) / vw) });
      return;
    }
    const maxH = parseFloat(getComputedStyle(sc).maxHeight) || vh;
    const pad = parseFloat(getComputedStyle(col).paddingBottom) || 0;
    const cardTop = rect.bottom - pad - Math.min(cardHeight.current, maxH);
    const top = (header.current?.getBoundingClientRect().bottom ?? 64) + 8;
    setBand({ top: top / vh, bottom: Math.max(top / vh + 0.12, (cardTop - 8) / vh), left: 0, right: 1 });
  }, [desktop, setBand]);
  const onCardHeight = useCallback(
    (h: number) => {
      cardHeight.current = h;
      publishBand();
    },
    [publishBand],
  );
  useEffect(() => {
    publishBand();
    window.addEventListener('resize', publishBand);
    return () => window.removeEventListener('resize', publishBand);
  }, [publishBand, step]);
  useEffect(() => () => setBand(null), [setBand]);

  // Naming: the seed perks up as if it heard its name (once you pause typing, or pick an idea).
  const curiousTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(curiousTimer.current), []);
  const typeName = (v: string) => {
    setName(v);
    window.clearTimeout(curiousTimer.current);
    if (v.trim()) curiousTimer.current = window.setTimeout(() => trigger('curious'), 700);
  };
  const pickName = (n: string) => {
    window.clearTimeout(curiousTimer.current);
    setName(n);
    trigger('curious');
  };

  // Which content the card shows; a new key swaps it (and moves focus to its heading).
  const paneKey = step === 'hatch' ? (revealed ? 'hatch-reveal' : hatching ? 'hatch-charge' : 'hatch') : step;
  const firstPane = useRef(paneKey);
  const paneMoved = useRef(false);
  if (paneKey !== firstPane.current) paneMoved.current = true;

  const go = (s: Step) => {
    sound.play('ui_tap_confirm');
    toStep(s);
  };
  const next = () => go(STEPS[Math.min(STEPS.length - 1, index + 1)]!);
  const back = () => {
    sound.play('ui_back_soft');
    toStep(STEPS[Math.max(0, index - 1)]!);
  };

  const acceptTerms = () => {
    profile.recordConsent('terms', true);
    profile.recordConsent('privacy', true);
  };

  const finish = () => {
    hatch();
    // Hatching is the first tiny step: a little XP, a Dewdrop, the first Sunbeam ray and the first bloom.
    grant('hatch:first-step', { xp: HATCH_XP, dew: HATCH_DEW, reason: 'bonus', dateKey: todayKey(), sunbeamGoalExtra: 1 });
    if (!useProfile.getState().petName.trim()) profile.set({ petName: DEFAULT_PET_NAME });
    resetHatch();
    resetBreath();
    endCinematic();
    setOverride(null);
    profile.completeOnboarding();
    clearDraft();
    haptic('celebrate');
    navigate('/', { replace: true });
  };

  /** The last step for a companion that already hatched: back to the garden, nothing granted or changed. */
  const homeAgain = () => {
    resetHatch();
    resetBreath();
    setOverride(null);
    if (!replay) {
      if (!useProfile.getState().petName.trim()) profile.set({ petName: DEFAULT_PET_NAME });
      profile.completeOnboarding();
      clearDraft();
    }
    navigate('/', { replace: true });
  };

  // The demo replaces everything on the device: never offered in a replay or over an existing garden.
  const demoOffered = !replay && !gardenExists(planted);
  const startDemo = () => {
    if (replay || gardenExists(planted)) return;
    acceptTerms();
    seedDemo();
    profile.set({ demo: true, petName: DEFAULT_PET_NAME });
    setOverride(null);
    profile.completeOnboarding();
    clearDraft();
    navigate('/', { replace: true });
  };

  const plantHabits = () => {
    if (!replay) setPlanted(plantFirstHabits({ picks: picked, custom, replace: planted }));
    next();
  };

  const vineIndex = VINE.indexOf(step);
  const swap: SwapCustom = { dir, calm };
  const enterDelay = splashAtMount ? 0.15 : 0;

  // Back after finishing (audit): someone who's already onboarded never re-enters onboarding (nor re-hatches),
  // except for a replay.
  if (profile.onboarded && !cinematic && !replay) return <Navigate to="/" replace />;

  let body: ReactNode = null;
  switch (step) {
    case 'intro':
      body = <IntroCarousel onDone={() => go('welcome')} />;
      break;
    case 'welcome':
      body = (
        <WelcomeStep
          accepted={accepted}
          onAccept={setAccepted}
          onBegin={() => {
            if (!replay) acceptTerms();
            next();
          }}
          onDemo={demoOffered ? startDemo : undefined}
        />
      );
      break;
    case 'you':
      body = (
        <YouStep
          value={displayName}
          onChange={setDisplayName}
          onNext={() => {
            if (!replay) profile.set({ displayName: displayName.trim().slice(0, 24) });
            next();
          }}
        />
      );
      break;
    case 'goals':
      body = (
        <GoalsStep
          goals={goals}
          onToggle={(g) => {
            const adding = !goals.includes(g);
            setGoals((s) => (s.includes(g) ? s.filter((x) => x !== g) : [...s, g]));
            setPicked(null);
            if (adding) trigger('happy');
          }}
          onSkip={next}
          onNext={() => {
            if (!replay) profile.set({ goals });
            next();
          }}
        />
      );
      break;
    case 'helps':
      body = <HelpsStep replay={replay} onDone={next} />; // calm
      break;
    case 'experience':
      body = (
        <ExperienceStep
          experience={replay ? replayStyle.experience : settings.experience}
          onExperience={(e) => (replay ? setReplayStyle((s) => ({ ...s, experience: e })) : settings.set({ experience: e }))}
          littleSprouts={replay ? replayStyle.littleSprouts : profile.wantsLittleSprouts}
          onLittleSprouts={(v) => (replay ? setReplayStyle((s) => ({ ...s, littleSprouts: v })) : profile.set({ wantsLittleSprouts: v }))}
          onNext={next}
        />
      );
      break;
    case 'habits':
      body = (
        <HabitsStep options={options} picked={picked} onPicked={setPicked} custom={custom} onCustom={setCustom} onPlant={plantHabits} replay={replay} />
      );
      break;
    case 'name':
      body = (
        <NameStep
          value={name}
          onType={typeName}
          onPick={pickName}
          onSubmit={() => {
            if (!replay) profile.set({ petName });
            next();
          }}
        />
      );
      break;
    case 'hatch':
      body = !hatchable ? (
        <HomeAgainPane petName={replay ? profile.petName.trim() || DEFAULT_PET_NAME : petName} onDone={homeAgain} />
      ) : revealed ? (
        <RevealPane petName={petName} person={firstName(displayName)} onGrow={finish} />
      ) : hatching ? (
        <ChargePane />
      ) : (
        <BreathPane breathing={breathing} breaths={hatchProgress} calm={calm} />
      );
      break;
  }

  const topBar = (
    <div
      ref={header}
      className={clsx('flex min-h-12 items-center justify-between gap-2', desktop ? 'mb-3' : 'px-4 pt-[calc(var(--safe-top)+12px)]')}
    >
      {index > 0 && !hatchLocked ? (
        <button type="button" onClick={back} className="glass pointer-events-auto grid size-12 shrink-0 place-items-center rounded-full text-ink" aria-label="Back">
          <ArrowLeft size={22} />
        </button>
      ) : (
        <span className="size-12 shrink-0" />
      )}
      {vineIndex >= 0 && <VineProgress current={vineIndex + 1} total={VINE.length} bloom={revealed} />}
      {replay ? (
        // A replay can be left from any step, straight back to the garden.
        <button
          type="button"
          onClick={() => {
            sound.play('ui_back_soft');
            homeAgain();
          }}
          className="glass pointer-events-auto grid size-12 shrink-0 place-items-center rounded-full text-ink"
          aria-label="Close the welcome tour"
        >
          <X size={22} />
        </button>
      ) : step === 'intro' ? (
        <button
          type="button"
          onClick={() => go('welcome')}
          className="glass pointer-events-auto flex h-11 shrink-0 items-center rounded-full px-4 text-sm font-bold text-ink"
        >
          Skip
        </button>
      ) : (
        <span className="size-12 shrink-0" />
      )}
    </div>
  );

  return (
    <main className="pointer-events-none fixed inset-0 z-10 flex flex-col" aria-label="Getting started">
      {!desktop && topBar}
      <div className="flex-1" />
      <div
        ref={column}
        className="px-3 pb-[max(14px,var(--safe-bottom))] lg:absolute lg:top-1/2 lg:right-10 lg:w-[460px] lg:-translate-y-1/2 lg:px-0 lg:pb-0"
      >
        {/* The first card arrives as the splash lifts (stageStore.splashUp). */}
        <motion.div
          initial={calm ? { opacity: 0 } : { opacity: 0, y: 24 }}
          animate={splashUp ? undefined : { opacity: 1, y: 0 }}
          transition={
            calm
              ? { duration: 0.2, delay: enterDelay }
              : { y: { type: 'spring', stiffness: 320, damping: 30, delay: enterDelay }, opacity: { duration: 0.22, ease: 'easeOut', delay: enterDelay } }
          }
        >
          {desktop && topBar}
          <div
            ref={scroller}
            className={clsx(
              'no-scrollbar overflow-y-auto overscroll-contain rounded-[2rem]',
              desktop ? 'max-h-[calc(88dvh-60px)]' : 'max-h-[calc(100dvh-var(--safe-top)-132px)]',
            )}
          >
            <CardShell calm={calm} onHeight={onCardHeight}>
              {replay && (
                <p className="mb-3 rounded-full bg-surface-2 px-3 py-1.5 text-center text-xs font-bold text-ink-soft dark:bg-surface-3/60">
                  A look back · nothing here changes your garden
                </p>
              )}
              <AnimatePresence mode="wait" initial={false} custom={swap}>
                <StepPane key={paneKey} custom={swap} focusHeading={paneMoved.current}>
                  {body}
                </StepPane>
              </AnimatePresence>
            </CardShell>
          </div>
        </motion.div>
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {live}
      </p>
    </main>
  );
}
