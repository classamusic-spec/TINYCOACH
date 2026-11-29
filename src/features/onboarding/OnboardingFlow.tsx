/**
 * Onboarding v2 — a short story over the live 3D island:
 * intro carousel → welcome (terms) → about you → goals → experience →
 * first habits (tailored, up to 3) → name your companion → tap-to-hatch,
 * which counts as the first tiny step (XP, a Dewdrop, a Sunbeam step).
 * Reminder questions wait until reminders can actually be delivered.
 * A growing vine shows progress and each step
 * nudges the camera (wide / medium / close). Nothing here requires a
 * diagnosis, notifications, sound, or analytics consent.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, Sparkles } from 'lucide-react';
import clsx from 'clsx';
import { useStage, useStageView, type CameraHint } from '@/game/scene/stageStore';
import { useProfile, PET_NAME_IDEAS, type GoalId } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { useHabits } from '@/stores/habitStore';
import { useProgress } from '@/stores/progressStore';
import { HABIT_TEMPLATES, templateToInput } from '@/features/habits/catalog';
import { seedDemo } from '@/game/services/demo';
import { grant, todayKey } from '@/game/services/progression';
import { HATCH_DEW, HATCH_XP } from '@/game/rules/economy';
import { Button, Chip, LogoMark, TextField, Wordmark, useIsDark } from '@/design-system';
import { sound } from '@/sound/soundEngine';
import { haptic } from '@/design-system/haptics';
import { IntroCarousel } from './IntroCarousel';
import { VineProgress } from './VineProgress';
import { suggestFirstHabits } from './habitPicks';
import { Card, ExperienceStep, GoalsStep, Kicker, StepTitle, YouStep } from './parts';
import { HabitsStep } from './HabitsStep';

const STEPS = ['intro', 'welcome', 'you', 'goals', 'experience', 'habits', 'name', 'hatch'] as const;
type Step = (typeof STEPS)[number];
const isStep = (v: string | null): v is Step => !!v && (STEPS as readonly string[]).includes(v);

/** Answers so far, kept for this browser session so a reload resumes the step without losing them. */
const DRAFT_KEY = 'tc.onboarding.draft';
// Never holds consent: the Terms tick must be given in this session (audit F14).
type Draft = { displayName?: string; goals?: GoalId[]; name?: string };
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
  experience: 'wide',
  habits: 'wide',
  name: 'close',
  hatch: 'close',
};

export default function OnboardingFlow() {
  useStageView('onboarding');
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const dark = useIsDark();
  const profile = useProfile();
  const settings = useSettings();
  const addHabit = useHabits((s) => s.addHabit);
  const hatch = useProgress((s) => s.hatch);
  const hatched = useProgress((s) => s.hatched);
  const setOverride = useStage((s) => s.setOverride);
  const setCameraHint = useStage((s) => s.setCameraHint);
  const trigger = useStage((s) => s.trigger);
  const hatchProgress = useStage((s) => s.hatchProgress);
  const tapHatch = useStage((s) => s.tapHatch);
  const resetHatch = useStage((s) => s.resetHatch);
  const cinematic = useStage((s) => s.cinematic);
  const startCinematic = useStage((s) => s.startCinematic);
  const endCinematic = useStage((s) => s.endCinematic);

  // The step lives in the URL (?step=goals): browser / Android back goes to the previous step instead of
  // leaving the app, and a reload resumes where you were.
  const [params, setParams] = useSearchParams();
  const urlStep = params.get('step');
  const step: Step = isStep(urlStep) ? urlStep : 'intro';
  const prevIndex = useRef(STEPS.indexOf(step));
  const pushed = useRef(0);
  const dir = STEPS.indexOf(step) >= prevIndex.current ? 1 : -1;
  useEffect(() => {
    const i = STEPS.indexOf(step);
    if (i < prevIndex.current) pushed.current = Math.max(0, pushed.current - 1);
    prevIndex.current = i;
  }, [step]);
  const setStepDir = ([s]: [Step, number]) => {
    if (s === step) return;
    if (STEPS.indexOf(s) > STEPS.indexOf(step)) {
      pushed.current += 1;
      setParams({ step: s });
    } else if (pushed.current > 0 && s === STEPS[STEPS.indexOf(step) - 1]) {
      navigate(-1);
    } else {
      setParams({ step: s }, { replace: true });
    }
  };
  const draft = useMemo(readDraft, []);
  const [displayName, setDisplayName] = useState(draft.displayName ?? profile.displayName);
  const [goals, setGoals] = useState<GoalId[]>(draft.goals ?? profile.goals);
  const [name, setName] = useState(draft.name ?? profile.petName);
  const [pickedRaw, setPicked] = useState<string[] | null>(null);
  const [custom, setCustom] = useState('');
  const [accepted, setAccepted] = useState(false);
  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ displayName, goals, name } satisfies Draft));
    } catch {
      /* private mode: resuming is a nicety */
    }
  }, [displayName, goals, name]);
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
    if (STEPS.indexOf(step) > STEPS.indexOf('welcome') && !consented && !hatched) {
      setParams({ step: 'welcome' }, { replace: true });
    }
  }, [step, consented, hatched, setParams]);
  const index = STEPS.indexOf(step);
  const hatchStarted = useRef(false);
  const scroller = useRef<HTMLDivElement>(null);
  const options = useMemo(() => suggestFirstHabits(goals), [goals]);
  // Until the person taps, the first tailored suggestion is pre-picked.
  const picked = pickedRaw ?? options.slice(0, 1);

  // The seed is the star until it hatches.
  useEffect(() => {
    if (!hatched) setOverride({ stage: 0, asleep: false });
    return () => setOverride(null);
  }, [hatched, setOverride]);
  useEffect(() => {
    resetHatch();
  }, [resetHatch]);

  // Each step frames the island differently; clear the hint when leaving onboarding.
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

  // Third tap → hatch cinematic.
  useEffect(() => {
    if (step === 'hatch' && hatchProgress >= 3 && !cinematic && !hatchStarted.current) {
      hatchStarted.current = true;
      sound.play('evolution_charge', { force: true });
      startCinematic('hatch', 0, 1);
    }
  }, [hatchProgress, step, cinematic, startCinematic]);

  const go = (s: Step) => {
    sound.play('ui_tap_confirm');
    setStepDir([s, STEPS.indexOf(s) >= index ? 1 : -1]);
  };
  const next = () => go(STEPS[Math.min(STEPS.length - 1, index + 1)]!);
  const back = () => {
    sound.play('ui_back_soft');
    setStepDir([STEPS[Math.max(0, index - 1)]!, -1]);
  };

  const acceptTerms = () => {
    profile.recordConsent('terms', true);
    profile.recordConsent('privacy', true);
  };

  const finish = () => {
    hatch();
    // Hatching is the first tiny step: a little XP, a Dewdrop, the first Sunbeam ray and the first bloom.
    grant('hatch:first-step', { xp: HATCH_XP, dew: HATCH_DEW, reason: 'bonus', dateKey: todayKey(), sunbeamGoalExtra: 1 });
    if (!useProfile.getState().petName.trim()) profile.set({ petName: 'Mallow' });
    resetHatch();
    endCinematic();
    setOverride(null);
    profile.completeOnboarding();
    clearDraft();
    haptic('celebrate');
    navigate('/', { replace: true });
  };

  const plantHabits = () => {
    if (useHabits.getState().habits.length === 0) {
      for (const id of picked) {
        const t = HABIT_TEMPLATES.find((x) => x.id === id);
        if (t) addHabit(templateToInput(t));
      }
      if (custom.trim()) {
        addHabit({
          title: custom.trim().slice(0, 80),
          emoji: '🌱',
          category: 'other',
          size: 'small',
          timeOfDay: 'anytime',
          schedule: { kind: 'daily' },
          lowEnergy: 'Do the tiniest first bit',
        });
      }
    }
    next();
  };

  const petName = name.trim() || 'Mallow';
  const revealed = cinematic?.kind === 'hatch' && cinematic.phase === 'reveal';
  const hatching = cinematic?.kind === 'hatch' && !revealed;
  const vineIndex = VINE.indexOf(step);

  let body: React.ReactNode = null;
  switch (step) {
    case 'intro':
      body = (
        <Card>
          <IntroCarousel onDone={() => go('welcome')} />
        </Card>
      );
      break;
    case 'welcome':
      body = (
        <Card className="text-center">
          <LogoMark size={76} animated={!reduce} className="mx-auto [@media(max-height:720px)]:hidden" />
          <h1 className="mt-1 flex justify-center">
            <Wordmark size={40} tone={dark ? 'light' : 'brand'} />
          </h1>
          <p className="mt-1.5 font-display text-lg text-ink-soft">Small steps. Big growth.</p>
          <label className="mt-4 flex items-start gap-3 rounded-2xl bg-surface-2 p-3 text-left text-sm text-ink-soft dark:bg-surface-3/60">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-[#4c9a5e]"
            />
            <span>
              I agree to the{' '}
              <Link to="/legal/terms" className="font-bold text-primary-strong underline">
                Terms
              </Link>{' '}
              and{' '}
              <Link to="/legal/privacy" className="font-bold text-primary-strong underline">
                Privacy Policy
              </Link>{' '}
              (drafts). Everything stays on this device for now.
            </span>
          </label>
          <div className="mt-4 flex flex-col gap-2">
            <Button
              size="lg"
              block
              disabled={!accepted}
              onClick={() => {
                acceptTerms();
                next();
              }}
            >
              Begin
            </Button>
            <Button
              size="md"
              variant="secondary"
              block
              disabled={!accepted}
              onClick={() => {
                acceptTerms();
                seedDemo();
                profile.set({ demo: true, petName: 'Mallow' });
                setOverride(null);
                profile.completeOnboarding();
                clearDraft();
                navigate('/', { replace: true });
              }}
            >
              Explore the demo (sample data)
            </Button>
            <p className="mt-1 text-xs font-semibold text-ink-faint">No sign-up needed. Accounts and sync arrive later.</p>
          </div>
        </Card>
      );
      break;
    case 'you':
      body = (
        <YouStep
          value={displayName}
          onChange={setDisplayName}
          onNext={() => {
            profile.set({ displayName: displayName.trim().slice(0, 24) });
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
            setGoals((s) => (s.includes(g) ? s.filter((x) => x !== g) : [...s, g]));
            setPicked(null);
          }}
          onSkip={next}
          onNext={() => {
            profile.set({ goals });
            next();
          }}
        />
      );
      break;
    case 'experience':
      body = (
        <ExperienceStep
          experience={settings.experience}
          onExperience={(e) => settings.set({ experience: e })}
          littleSprouts={profile.wantsLittleSprouts}
          onLittleSprouts={(v) => profile.set({ wantsLittleSprouts: v })}
          onNext={next}
        />
      );
      break;
    case 'habits':
      body = <HabitsStep options={options} picked={picked} onPicked={setPicked} custom={custom} onCustom={setCustom} onPlant={plantHabits} />;
      break;
    case 'name':
      body = (
        <Card>
          <Kicker>Almost there</Kicker>
          <StepTitle>What will you call your companion?</StepTitle>
          <TextField
            className="mt-4"
            label="Companion name"
            placeholder="Mallow"
            value={name}
            maxLength={20}
            onChange={(e) => {
              setName(e.target.value);
              if (e.target.value.length % 3 === 1) trigger('tap');
            }}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {PET_NAME_IDEAS.map((n) => (
              <Chip
                key={n}
                selected={name === n}
                onToggle={() => {
                  setName(n);
                  trigger('tap');
                }}
              >
                {n}
              </Chip>
            ))}
          </div>
          <Button
            block
            size="lg"
            className="mt-5"
            onClick={() => {
              profile.set({ petName });
              next();
            }}
          >
            {name.trim() ? `Hello, ${petName}!` : 'Use “Mallow”'}
          </Button>
        </Card>
      );
      break;
    case 'hatch':
      body = revealed ? (
        <Card className="text-center">
          <p className="flex items-center justify-center gap-2 text-xs font-extrabold tracking-widest text-ink-faint uppercase">
            <Sparkles size={14} /> It hatched!
          </p>
          <h2 className="mt-1 text-[2.2rem] leading-tight font-semibold text-ink">Meet {petName}!</h2>
          <p className="mt-2 text-ink-soft">A jelly-soft Sprout with two brave leaves. Every tiny step helps {petName} grow — all the way to a Prism Guardian.</p>
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#e9f6da] px-3 py-1 text-sm font-extrabold text-[#3f7a2a] dark:bg-[#22392a] dark:text-[#bfe69a]">
            That was your first tiny step · +{HATCH_XP} XP · +{HATCH_DEW} Dewdrop
          </p>
          <Button block size="lg" variant="sun" className="mt-5" onClick={finish} sfx="ui_tap_confirm">
            Let’s grow together
          </Button>
        </Card>
      ) : (
        <Card className="text-center">
          <h2 className="text-[1.7rem] leading-tight font-semibold text-ink">{hatching ? 'Here it comes…' : 'Help your seed sprout'}</h2>
          <p className="mt-1 text-ink-soft">{hatching ? 'Hold on to your leaves!' : 'Three slow breaths together: breathe in… and tap the seed.'}</p>
          <div className="mt-4 flex justify-center gap-2" aria-label={`${hatchProgress} of 3 taps`}>
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                animate={{ scale: i < hatchProgress ? 1.15 : 1 }}
                className={clsx('size-3.5 rounded-full transition-colors', i < hatchProgress ? 'bg-leaf' : 'bg-ink-faint/35')}
              />
            ))}
          </div>
          {!hatching && (
            <Button
              block
              size="lg"
              className="mt-5"
              onClick={() => {
                tapHatch();
                haptic('medium');
              }}
            >
              Tap the seed
            </Button>
          )}
        </Card>
      );
      break;
  }

  return (
    <main className="pointer-events-none fixed inset-0 z-10 flex flex-col">
      <div className="flex min-h-12 items-center justify-between gap-2 px-4 pt-[calc(var(--safe-top)+12px)]">
        {index > 0 && step !== 'hatch' ? (
          <button type="button" onClick={back} className="glass pointer-events-auto grid size-12 shrink-0 place-items-center rounded-full text-ink" aria-label="Back">
            <ArrowLeft size={22} />
          </button>
        ) : (
          <span className="size-12 shrink-0" />
        )}
        {vineIndex >= 0 && !revealed && <VineProgress current={vineIndex + 1} total={VINE.length} />}
        {step === 'intro' ? (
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
      <div className="flex-1" />
      <div className="px-3 pb-[max(14px,var(--safe-bottom))] lg:absolute lg:top-1/2 lg:right-10 lg:w-[460px] lg:-translate-y-1/2 lg:px-0 lg:pb-0">
        <div
          ref={scroller}
          className="no-scrollbar max-h-[calc(100dvh-var(--safe-top)-132px)] overflow-y-auto overscroll-contain rounded-[2rem] lg:max-h-[86dvh]"
        >
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.div
              key={step + (revealed ? '-r' : '')}
              custom={dir}
              variants={{
                enter: (d: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: d * 36, y: 8 }),
                center: { opacity: 1, x: 0, y: 0 },
                exit: (d: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: d * -28 }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={reduce ? { duration: 0.15 } : { type: 'spring', stiffness: 300, damping: 30 }}
            >
              {body}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </main>
  );
}
