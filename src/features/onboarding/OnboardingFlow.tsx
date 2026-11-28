/**
 * Onboarding — 8 gentle steps over the live 3D island, ending with an
 * interactive hatch: tap the seed three times, it cracks with light and
 * your companion is born. Optional steps can be skipped; nothing here
 * requires a diagnosis, notifications, sound, or analytics consent.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import { ArrowLeft, Sparkles } from 'lucide-react';
import clsx from 'clsx';
import { useStage, useStageView } from '@/game/scene/stageStore';
import { useProfile, GOALS, PET_NAME_IDEAS, type GoalId } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { useHabits } from '@/stores/habitStore';
import { useProgress } from '@/stores/progressStore';
import { HABIT_TEMPLATES, templateToInput } from '@/features/habits/catalog';
import { seedDemo } from '@/game/services/demo';
import { Button, Chip, SproutMark, TextField, Toggle } from '@/design-system';
import { sound } from '@/sound/soundEngine';
import { haptic } from '@/design-system/haptics';
import { HABIT_XP } from '@/game/rules/economy';

const STEPS = ['welcome', 'meet', 'goals', 'experience', 'prefs', 'name', 'habit', 'hatch'] as const;
type Step = (typeof STEPS)[number];
const FIRST_HABITS = ['t-water', 't-stretch', 't-breathe', 't-bed', 't-outside', 't-tidy'];

function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  // Outgoing step cards must not take taps while they animate away (fast double-taps).
  const present = useIsPresent();
  return (
    <div
      inert={!present}
      style={present ? undefined : { pointerEvents: 'none' }}
      className={clsx(
        'pointer-events-auto mx-auto w-full max-w-md rounded-[2rem] bg-surface/95 p-5 shadow-[0_24px_60px_-28px_rgba(20,40,30,0.55)] ring-1 ring-line backdrop-blur-xl sm:p-6',
        className,
      )}
    >
      {children}
    </div>
  );
}

export default function OnboardingFlow() {
  useStageView('onboarding');
  const navigate = useNavigate();
  const profile = useProfile();
  const settings = useSettings();
  const addHabit = useHabits((s) => s.addHabit);
  const hatch = useProgress((s) => s.hatch);
  const hatched = useProgress((s) => s.hatched);
  const setOverride = useStage((s) => s.setOverride);
  const trigger = useStage((s) => s.trigger);
  const hatchProgress = useStage((s) => s.hatchProgress);
  const tapHatch = useStage((s) => s.tapHatch);
  const resetHatch = useStage((s) => s.resetHatch);
  const cinematic = useStage((s) => s.cinematic);
  const startCinematic = useStage((s) => s.startCinematic);
  const endCinematic = useStage((s) => s.endCinematic);

  const [step, setStep] = useState<Step>('welcome');
  const [goals, setGoals] = useState<GoalId[]>(profile.goals);
  const [name, setName] = useState(profile.petName);
  const [habitId, setHabitId] = useState<string | null>('t-water');
  const [custom, setCustom] = useState('');
  const [accepted, setAccepted] = useState(false);
  const index = STEPS.indexOf(step);
  const hatchStarted = useRef(false);

  // The seed is the star until it hatches.
  useEffect(() => {
    if (!hatched) setOverride({ stage: 0, asleep: false });
    return () => setOverride(null);
  }, [hatched, setOverride]);
  useEffect(() => {
    resetHatch();
  }, [resetHatch]);

  // Gentle seed wiggles while you read.
  useEffect(() => {
    if (step === 'hatch' || step === 'welcome') return;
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
    setStep(s);
  };
  const next = () => go(STEPS[Math.min(STEPS.length - 1, index + 1)]!);
  const back = () => {
    sound.play('ui_back_soft');
    setStep(STEPS[Math.max(0, index - 1)]!);
  };

  const finish = () => {
    hatch();
    resetHatch();
    endCinematic();
    setOverride(null);
    profile.completeOnboarding();
    haptic('celebrate');
    navigate('/', { replace: true });
  };

  const plantHabit = () => {
    const existing = useHabits.getState().habits.length;
    if (existing === 0) {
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
      } else if (habitId) {
        const t = HABIT_TEMPLATES.find((x) => x.id === habitId);
        if (t) addHabit(templateToInput(t));
      }
    }
    next();
  };

  const petName = name.trim() || 'Pip';
  const revealed = cinematic?.kind === 'hatch' && cinematic.phase === 'reveal';
  const hatching = cinematic?.kind === 'hatch' && !revealed;

  const body = useMemo(() => {
    switch (step) {
      case 'welcome':
        return (
          <Card className="text-center">
            <SproutMark size={64} className="mx-auto [@media(max-height:720px)]:hidden" />
            <h1 className="mt-2 text-[2.6rem] leading-none font-semibold text-ink">Tiny Coach</h1>
            <p className="mt-2 font-display text-xl text-ink-soft">Small steps. Big growth.</p>
            <p className="mx-auto mt-3 max-w-xs text-ink-soft [@media(max-height:720px)]:hidden">A cozy companion that grows a little every time you do something kind for yourself.</p>
            <label className="mt-5 flex items-start gap-3 rounded-2xl bg-surface-2 p-3 text-left text-sm text-ink-soft">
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
                  profile.recordConsent('terms', true);
                  profile.recordConsent('privacy', true);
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
                  profile.recordConsent('terms', true);
                  profile.recordConsent('privacy', true);
                  seedDemo();
                  profile.set({ demo: true, petName: 'Pip' });
                  setOverride(null);
                  profile.completeOnboarding();
                  navigate('/', { replace: true });
                }}
              >
                Explore the demo (sample data)
              </Button>
              <p className="mt-1 text-xs font-semibold text-ink-faint">Accounts and sync arrive later — no sign-up needed today.</p>
            </div>
          </Card>
        );
      case 'meet':
        return (
          <Card>
            <p className="text-xs font-extrabold tracking-widest text-ink-faint uppercase">Meet your seed</p>
            <h2 className="mt-1 text-[1.8rem] leading-tight font-semibold text-ink">Something tiny is dreaming in there.</h2>
            <p className="mt-2 text-ink-soft">
              It grows when you take small steps — drinking water, a stretch, one tidy surface. No streaks to break. No pressure. It never gets sad if you
              take a break.
            </p>
            <Button size="lg" block className="mt-5" onClick={next}>
              Say hello
            </Button>
          </Card>
        );
      case 'goals':
        return (
          <Card>
            <h2 className="text-[1.6rem] leading-tight font-semibold text-ink">What would feel good to grow?</h2>
            <p className="mt-1 text-ink-soft">Pick any. You can change this anytime.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {GOALS.map((g) => (
                <Chip
                  key={g.id}
                  selected={goals.includes(g.id)}
                  onToggle={() => setGoals((s) => (s.includes(g.id) ? s.filter((x) => x !== g.id) : [...s, g.id]))}
                  icon={<span aria-hidden>{g.emoji}</span>}
                >
                  {g.label}
                </Chip>
              ))}
            </div>
            <div className="mt-5 flex gap-2">
              <Button variant="ghost" onClick={next}>
                Skip
              </Button>
              <Button
                block
                size="lg"
                onClick={() => {
                  profile.set({ goals });
                  next();
                }}
              >
                Continue
              </Button>
            </div>
          </Card>
        );
      case 'experience':
        return (
          <Card>
            <h2 className="text-[1.6rem] leading-tight font-semibold text-ink">How should Tiny Coach feel?</h2>
            <div className="mt-4 flex flex-col gap-2.5">
              {(
                [
                  { id: 'standard', emoji: '🌿', title: 'Standard', body: 'Your day at a glance, routines, and a cozy garden.' },
                  { id: 'simplified', emoji: '🎯', title: 'Simplified', body: 'One task at a time, big buttons, fewer things on screen. Great for busy brains.' },
                ] as const
              ).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={settings.experience === o.id}
                  onClick={() => {
                    sound.play('ui_tap_soft');
                    settings.set({ experience: o.id });
                  }}
                  className={clsx(
                    'flex items-start gap-3 rounded-[1.4rem] p-4 text-left ring-2 transition',
                    settings.experience === o.id ? 'bg-mint/60 ring-primary dark:bg-[#22382a]' : 'bg-surface-2 ring-transparent',
                  )}
                >
                  <span className="text-3xl" aria-hidden>
                    {o.emoji}
                  </span>
                  <span>
                    <span className="block font-display text-lg font-semibold text-ink">{o.title}</span>
                    <span className="block text-sm text-ink-soft">{o.body}</span>
                  </span>
                </button>
              ))}
              <Toggle
                checked={profile.wantsLittleSprouts}
                onChange={(v) => profile.set({ wantsLittleSprouts: v })}
                label="I’ll also play Little Sprouts with my child"
                description="A separate, parent-supervised game for ages 2–5. Set it up later in the Parent area."
              />
            </div>
            <p className="mt-2 text-xs text-ink-faint">Simplified mode is an interface style, not a diagnosis or treatment.</p>
            <Button block size="lg" className="mt-4" onClick={next}>
              Continue
            </Button>
          </Card>
        );
      case 'prefs':
        return (
          <Card>
            <h2 className="text-[1.6rem] leading-tight font-semibold text-ink">Make it comfy</h2>
            <p className="mt-1 text-ink-soft">All optional. Change these in Settings anytime.</p>
            <div className="mt-3 divide-y divide-line">
              <Toggle checked={!settings.sound.muted} onChange={(v) => settings.setSound({ muted: !v })} label="Sounds" description="Soft chimes and pet giggles." />
              <Toggle checked={settings.sound.ambient} onChange={(v) => settings.setSound({ ambient: v })} label="Garden music" description="A gentle generative lullaby." />
              <Toggle checked={settings.haptics} onChange={(v) => settings.set({ haptics: v })} label="Haptics" />
              <Toggle checked={settings.motion === 'reduced'} onChange={(v) => settings.set({ motion: v ? 'reduced' : 'system' })} label="Reduce motion" />
              <Toggle checked={settings.textScale > 1} onChange={(v) => settings.set({ textScale: v ? 1.15 : 1 })} label="Larger text" />
              <Toggle
                checked={settings.notifications.enabled}
                onChange={(v) => settings.setNotifications({ enabled: v })}
                label="Gentle reminders"
                description="Saved as a preference — reminders arrive in a future update."
              />
            </div>
            <div className="mt-4 flex gap-2">
              <Button variant="ghost" onClick={next}>
                Skip
              </Button>
              <Button block size="lg" onClick={next}>
                Looks good
              </Button>
            </div>
          </Card>
        );
      case 'name':
        return (
          <Card>
            <h2 className="text-[1.6rem] leading-tight font-semibold text-ink">What will you call your companion?</h2>
            <TextField
              className="mt-4"
              label="Companion name"
              placeholder="Pip"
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
              {name.trim() ? `Hello, ${petName}!` : 'Use “Pip”'}
            </Button>
          </Card>
        );
      case 'habit':
        return (
          <Card>
            <h2 className="text-[1.6rem] leading-tight font-semibold text-ink">Choose your first tiny habit</h2>
            <p className="mt-1 text-ink-soft">Small enough for a sleepy day. You can add more later.</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {FIRST_HABITS.map((id) => {
                const t = HABIT_TEMPLATES.find((x) => x.id === id)!;
                const on = habitId === id && !custom.trim();
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      sound.play('ui_tap_soft');
                      setHabitId(id);
                      setCustom('');
                    }}
                    className={clsx(
                      'flex min-h-20 flex-col items-start justify-between rounded-[1.2rem] p-3 text-left ring-2 transition',
                      on ? 'bg-mint/60 ring-primary dark:bg-[#22382a]' : 'bg-surface-2 ring-transparent',
                    )}
                  >
                    <span className="text-2xl" aria-hidden>
                      {t.emoji}
                    </span>
                    <span className="text-sm leading-tight font-bold text-ink">{t.title}</span>
                    <span className="text-[0.7rem] font-bold text-ink-faint">+{HABIT_XP[t.size]} XP</span>
                  </button>
                );
              })}
            </div>
            <TextField className="mt-3" label="Or write your own" placeholder="e.g. Feed the cat" value={custom} maxLength={80} onChange={(e) => setCustom(e.target.value)} />
            <Button block size="lg" className="mt-4" onClick={plantHabit}>
              Plant it
            </Button>
          </Card>
        );
      case 'hatch':
        return revealed ? (
          <Card className="text-center">
            <p className="flex items-center justify-center gap-2 text-xs font-extrabold tracking-widest text-ink-faint uppercase">
              <Sparkles size={14} /> It hatched!
            </p>
            <h2 className="mt-1 text-[2.2rem] leading-tight font-semibold text-ink">Meet {petName}!</h2>
            <p className="mt-2 text-ink-soft">A jelly-soft Sprout with two brave leaves. Every tiny step helps {petName} grow — all the way to a Prism Guardian.</p>
            <Button block size="lg" variant="sun" className="mt-5" onClick={finish} sfx="ui_tap_confirm">
              Let’s grow together
            </Button>
          </Card>
        ) : (
          <Card className="text-center">
            <h2 className="text-[1.7rem] leading-tight font-semibold text-ink">{hatching ? 'Here it comes…' : 'Help your seed sprout'}</h2>
            <p className="mt-1 text-ink-soft">{hatching ? 'Hold on to your leaves!' : 'Tap the seed three times.'}</p>
            <div className="mt-4 flex justify-center gap-2" aria-label={`${hatchProgress} of 3 taps`}>
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  animate={{ scale: i < hatchProgress ? 1.15 : 1, backgroundColor: i < hatchProgress ? '#7bc043' : 'rgba(38,53,45,0.15)' }}
                  className="size-3.5 rounded-full"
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
    }
  }, [step, accepted, goals, name, habitId, custom, settings, profile, hatchProgress, hatching, revealed, petName]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="pointer-events-none fixed inset-0 z-10 flex flex-col">
      <div className="flex items-center justify-between px-4 pt-[calc(var(--safe-top)+12px)]">
        {index > 0 && step !== 'hatch' ? (
          <button type="button" onClick={back} className="glass pointer-events-auto grid size-12 place-items-center rounded-full" aria-label="Back">
            <ArrowLeft size={22} />
          </button>
        ) : (
          <span />
        )}
        {index > 0 && (
          <div className="glass flex gap-1.5 rounded-full px-3 py-2" aria-label={`Step ${index} of ${STEPS.length - 1}`}>
            {STEPS.slice(1).map((s, i) => (
              <span key={s} className={clsx('h-2 rounded-full transition-all', i < index ? 'w-5 bg-leaf' : 'w-2 bg-ink-faint/40')} />
            ))}
          </div>
        )}
      </div>
      <div className="flex-1" />
      <div className="max-h-[70dvh] overflow-y-auto px-3 pb-[max(14px,var(--safe-bottom))]">
        <AnimatePresence mode="wait">
          <motion.div
            key={step + (revealed ? '-r' : '')}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          >
            {body}
          </motion.div>
        </AnimatePresence>
      </div>
    </main>
  );
}
