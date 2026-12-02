import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import clsx from 'clsx';
import { Portal } from '@/features/settings/chrome';
import { Coffee, Hourglass, Music2, Pause, Play, Sparkles, VolumeX, X } from 'lucide-react';
import { Button, Dialog, DewdropIcon, IconButton, LeafXpIcon, SproutMark, toast } from '@/design-system';
import { isUnlocked } from '@/features/disclosure/unlocks';
import { UiArt } from '@/design-system/stickers/ui';
import { useStage, useStageView } from '@/game/scene/stageStore';
import { useFocus, type ActiveFocus, type FocusSession } from '@/stores/focusStore';
import { useSettings } from '@/stores/settingsStore';
import { useProgress } from '@/stores/progressStore';
import { FOCUS_MIN_MINUTES_FOR_REWARD, FOCUS_XP_DAILY_CAP } from '@/game/rules/economy';
import { todayKey } from '@/game/services/progression';
import {
  cancelFocus,
  completeFocus,
  elapsedMs,
  finishBreak,
  focusMinutesToday,
  formatClock,
  FOCUS_PRESETS,
  MAX_FOCUS_MINUTES,
  pauseFocus,
  remainingMs,
  resumeFocus,
  startBreak,
  startFocus,
} from '@/game/services/focusService';
import { sound } from '@/sound/soundEngine';
import { openTool } from './todayTools';
import { NotepadIcon, TodayToolsHost } from './TodaySlots';

const PRESET_HINT: Record<number, string> = { 2: 'Tiny start', 5: 'Warm-up', 10: 'Steady', 25: 'Deep' };

const BREAK_IDEAS = ['Sip some water', 'Roll your shoulders', 'Look at something far away', 'Stretch your arms up high', 'Take three slow breaths'];

export default function FocusScreen() {
  useStageView('focus', 0.3);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const active = useFocus((s) => s.active);
  const [now, setNow] = useState(() => Date.now());
  const [result, setResult] = useState<FocusSession | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const ambient = useSettings((s) => s.sound.ambient);
  const setSound = useSettings((s) => s.setSound);
  const worldReady = useStage((s) => s.ready);
  // Tell the camera where the open sky is (above the panel on phones, left of it on desktop), so the
  // companion stays clear of the card at any text size.
  const panelRef = useRef<HTMLElement>(null);
  const setBand = useStage((s) => s.setBand);
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const publish = () => {
      const r = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setBand(
        vw >= 1024
          ? { top: 0.08, bottom: 0.94, left: 0.02, right: Math.max(0.4, r.left / vw) }
          : { top: Math.min(0.3, 76 / vh), bottom: Math.max(0.3, r.top / vh), left: 0, right: 1 },
      );
    };
    publish();
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    window.addEventListener('resize', publish);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', publish);
      setBand(null);
    };
  }, [setBand]);

  // Wall-clock tick: cheap, and correct after tab switches.
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 250);
    const onVis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [active]);

  useEffect(() => {
    if (!active || active.pausedAt !== null) return;
    if (remainingMs(active, now) > 0) return;
    if (active.kind === 'focus') {
      const s = completeFocus({ now });
      if (s) setResult(s);
    } else {
      finishBreak();
      toast({ title: 'Break’s over', body: 'Welcome back. Gently does it.', icon: <UiArt name="sprig" /> });
    }
  }, [active, now]);

  const close = () => {
    if (active?.kind === 'focus') {
      toast({ title: 'Your timer keeps running', body: 'Come back to Focus any time to see it.', icon: <Hourglass size={22} className="block" /> });
    }
    sound.play('ui_back_soft');
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate('/');
  };

  const phase: 'setup' | 'running' | 'break' | 'done' = active
    ? active.kind === 'break'
      ? 'break'
      : 'running'
    : result
      ? 'done'
      : 'setup';

  return (
    // Taps on the open sky reach the 3D canvas behind (the companion can be patted mid-focus); the header controls
    // and the panel opt back in.
    <main className="pointer-events-none relative z-10 flex min-h-dvh flex-col" aria-label="Focus timer">
      <div className="safe-px pt-[calc(var(--safe-top)+10px)]">
        <header className="mx-auto grid w-full max-w-md grid-cols-[1fr_auto_1fr] items-center [&>*]:pointer-events-auto">
          <IconButton label="Close focus" tone="glass" onClick={close} className="justify-self-start">
            <X size={22} />
          </IconButton>
          <span className="glass inline-flex h-11 items-center gap-2 rounded-full px-4 font-display font-semibold text-ink">
            {phase === 'break' ? <Coffee size={18} /> : <Sparkles size={18} />}
            {phase === 'break' ? 'Break' : 'Focus'}
          </span>
          <span className="flex gap-2 justify-self-end">
            {/* focus batch: park a thought without leaving the timer */}
            <IconButton label="Brain dump: write down what’s in your head" tone="glass" onClick={() => openTool({ kind: 'dump' })}>
              <NotepadIcon size={20} />
            </IconButton>
            <IconButton
              label={ambient ? 'Turn ambient garden sound off' : 'Turn ambient garden sound on'}
              tone="glass"
              aria-pressed={ambient}
              onClick={() => setSound({ ambient: !ambient })}
            >
              {ambient ? <Music2 size={20} /> : <VolumeX size={20} />}
            </IconButton>
          </span>
        </header>
      </div>

      {/* Open sky for the companion (rendered by the 3D world behind). */}
      <div className="relative min-h-[30dvh] flex-1" aria-hidden>
        {!worldReady && <CalmSky />}
      </div>

      <div className="safe-px pb-[calc(var(--safe-bottom)+16px)] lg:pointer-events-none lg:fixed lg:inset-y-0 lg:right-0 lg:flex lg:items-center lg:pr-[max(48px,var(--safe-right))] lg:pb-0">
        <motion.section
          ref={panelRef}
          layout
          className="glass pointer-events-auto mx-auto w-full max-w-md rounded-[2rem] p-5 sm:p-6 lg:w-[400px]"
          transition={{ type: 'spring', stiffness: 220, damping: 28 }}
        >
          <AnimatePresence mode="wait" initial={false}>
            {phase === 'setup' && (
              <Fade key="setup">
                <Setup initialMinutes={Number(params.get('minutes')) || undefined} initialTask={params.get('task') ?? ''} />
              </Fade>
            )}
            {phase === 'running' && active && (
              <Fade key="running">
                <Running
                  active={active}
                  now={now}
                  onDone={() => {
                    const s = completeFocus({ now: Date.now(), early: true });
                    if (s) setResult(s);
                    else toast({ title: 'No worries', body: 'Starting counts. Try again whenever you like.', icon: <UiArt name="sprout" /> });
                  }}
                  onCancel={() => {
                    if (elapsedMs(active, Date.now()) >= FOCUS_MIN_MINUTES_FOR_REWARD * 60_000) setConfirmCancel(true);
                    else cancelFocus();
                  }}
                />
              </Fade>
            )}
            {phase === 'break' && active && (
              <Fade key="break">
                <BreakView active={active} now={now} />
              </Fade>
            )}
            {phase === 'done' && result && (
              <Fade key="done">
                <Done result={result} onAgain={() => setResult(null)} onHome={() => navigate('/')} />
              </Fade>
            )}
          </AnimatePresence>
        </motion.section>
      </div>

      <Portal><Dialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        title="Stop without saving?"
        actions={
          <>
            <Button
              block
              onClick={() => {
                setConfirmCancel(false);
                const s = completeFocus({ now: Date.now(), early: true });
                if (s) setResult(s);
              }}
            >
              Keep my minutes
            </Button>
            <Button
              variant="ghost"
              block
              onClick={() => {
                setConfirmCancel(false);
                cancelFocus();
              }}
            >
              Discard this session
            </Button>
          </>
        }
      >
        You’ve already focused for a bit — those minutes can still count.
      </Dialog></Portal>
      <TodayToolsHost where="focus" />
    </main>
  );
}

function Fade({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
      transition={{ duration: 0.22 }}
    >
      {children}
    </motion.div>
  );
}

function Setup({ initialMinutes, initialTask }: { initialMinutes?: number | undefined; initialTask: string }) {
  const lastMinutes = useFocus((s) => s.lastMinutes);
  const offerBreak = useFocus((s) => s.offerBreak);
  const setPrefs = useFocus((s) => s.setPrefs);
  const [task, setTask] = useState(initialTask);
  const [minutes, setMinutes] = useState(() =>
    Math.max(1, Math.min(MAX_FOCUS_MINUTES, initialMinutes ?? lastMinutes)),
  );
  const [custom, setCustom] = useState(() => !FOCUS_PRESETS.includes(minutes as (typeof FOCUS_PRESETS)[number]));
  const taskId = useId();
  const day = todayKey();
  const focusXpToday = useProgress((s) => s.xpEarnedToday(day, 'focus'));
  const sessions = useFocus((s) => s.sessions);
  const minutesToday = sessions.filter((x) => x.dateKey === day).reduce((a, b) => a + b.focusedMinutes, 0);

  return (
    <div>
      <h1 className="text-[1.3rem] leading-tight font-semibold text-ink">What’s your one thing?</h1>
      <label htmlFor={taskId} className="sr-only">
        Task to focus on
      </label>
      <input
        id={taskId}
        value={task}
        maxLength={120}
        onChange={(e) => setTask(e.target.value)}
        placeholder="One task, e.g. reply to Sam’s email"
        className="mt-3 min-h-12 w-full rounded-2xl bg-surface/80 px-4 text-base text-ink ring-1 ring-line outline-none placeholder:text-ink-faint focus:ring-2 focus:ring-primary"
      />

      <div className="mt-3 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Focus length in minutes">
        {FOCUS_PRESETS.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={!custom && minutes === m}
            aria-label={`${m} minutes — ${PRESET_HINT[m]}`}
            onClick={() => {
              setMinutes(m);
              setCustom(false);
              sound.play('ui_tap_soft');
            }}
            className={clsx(
              'flex min-h-16 flex-col items-center justify-center rounded-2xl transition active:scale-95',
              !custom && minutes === m
                ? 'bg-[linear-gradient(180deg,#f0f9e4,#d9efbf)] ring-2 ring-leaf dark:bg-[linear-gradient(180deg,#2f4a37,#263d2e)]'
                : 'bg-surface/80 ring-1 ring-line',
            )}
          >
            <span className="font-display text-[1.4rem] leading-none font-semibold text-ink tabular">{m}</span>
            <span className="mt-0.5 text-[0.68rem] font-bold text-ink-soft">{PRESET_HINT[m]}</span>
          </button>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div
          className={clsx(
            'flex items-center rounded-full bg-surface/70 ring-1 ring-line',
            custom && 'ring-2 ring-leaf',
          )}
          role="group"
          aria-label="Custom length"
        >
          <IconButton
            label="One minute less"
            tone="plain"
            size="sm"
            onClick={() => {
              setCustom(true);
              setMinutes((m) => Math.max(1, m - 1));
            }}
          >
            −
          </IconButton>
          <span className="min-w-14 px-1 text-center font-display font-semibold whitespace-nowrap text-ink tabular">{minutes} min</span>
          <IconButton
            label="One minute more"
            tone="plain"
            size="sm"
            onClick={() => {
              setCustom(true);
              setMinutes((m) => Math.min(MAX_FOCUS_MINUTES, m + 1));
            }}
          >
            +
          </IconButton>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={offerBreak}
          onClick={() => {
            sound.play(offerBreak ? 'ui_toggle_off' : 'ui_toggle_on');
            setPrefs({ offerBreak: !offerBreak });
          }}
          className={clsx(
            'inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold whitespace-nowrap transition',
            offerBreak ? 'bg-[#e4f5d2] text-[#2f6a2a] dark:bg-[#2b4630] dark:text-lime' : 'bg-surface/70 text-ink-soft ring-1 ring-line',
          )}
        >
          <Coffee size={16} /> Break after {offerBreak ? '✓' : ''}
        </button>
      </div>

      <Button
        size="lg"
        block
        className="mt-3"
        sfx={false}
        icon={<Play size={20} fill="currentColor" />}
        onClick={() => startFocus(task, minutes)}
      >
        Start focusing
      </Button>
      <p className="mt-2 text-center text-[0.8rem] text-ink-soft tabular">
        Today: {minutesToday} min · Focus XP {focusXpToday}/{FOCUS_XP_DAILY_CAP}
      </p>
    </div>
  );
}

function Ring({
  progress,
  colors,
  dim,
  children,
}: {
  progress: number;
  colors: [string, string];
  dim?: boolean;
  children: ReactNode;
}) {
  const size = 204;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  const gid = useId().replace(/:/g, '');
  const angle = p * Math.PI * 2 - Math.PI / 2;
  const kx = size / 2 + Math.cos(angle) * r;
  const ky = size / 2 + Math.sin(angle) * r;
  return (
    <div className={clsx('relative mx-auto transition-opacity', dim && 'opacity-60')} style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={colors[0]} />
            <stop offset="1" stopColor={colors[1]} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(127,140,130,0.24)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${gid})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 260ms linear' }}
        />
        {p > 0.005 && <circle cx={kx} cy={ky} r={stroke / 2 + 3} fill="#fff" stroke={colors[1]} strokeWidth={3} />}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

function Running({
  active,
  now,
  onDone,
  onCancel,
}: {
  active: ActiveFocus;
  now: number;
  onDone: () => void;
  onCancel: () => void;
}) {
  const remaining = remainingMs(active, now);
  const progress = 1 - remaining / active.plannedMs;
  const paused = active.pausedAt !== null;
  return (
    <div className="text-center">
      <Ring progress={progress} colors={['#b8e986', '#4c9a5e']} dim={paused}>
        <div>
          <p
            className="font-display text-[2.8rem] leading-none font-semibold text-ink tabular"
            role="timer"
            aria-live="off"
            aria-label={`${Math.ceil(remaining / 60000)} minutes remaining`}
          >
            {formatClock(remaining)}
          </p>
          <p className="mt-1 text-sm font-bold text-ink-soft">{paused ? 'Paused' : 'remaining'}</p>
        </div>
      </Ring>
      <p className="mx-auto mt-2 max-w-xs truncate font-display text-lg font-semibold text-ink">
        {active.task || 'Just focusing'}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Button
          variant="secondary"
          size="lg"
          sfx={false}
          icon={paused ? <Play size={20} fill="currentColor" /> : <Pause size={20} fill="currentColor" />}
          onClick={() => (paused ? resumeFocus() : pauseFocus())}
        >
          {paused ? 'Resume' : 'Pause'}
        </Button>
        <Button variant="sun" size="lg" sfx={false} onClick={onDone}>
          I’m done
        </Button>
      </div>
      <button
        type="button"
        onClick={onCancel}
        className="mt-1.5 min-h-11 rounded-full px-4 text-sm font-bold text-ink-soft hover:bg-surface-2"
      >
        Cancel session
      </button>
    </div>
  );
}

function BreakView({ active, now }: { active: ActiveFocus; now: number }) {
  const remaining = remainingMs(active, now);
  const progress = 1 - remaining / active.plannedMs;
  const idea = BREAK_IDEAS[Math.floor((active.startedAt / 1000) % BREAK_IDEAS.length)]!;
  return (
    <div className="text-center">
      <Ring progress={progress} colors={['#bfe6ff', '#4fb3e8']}>
        <div>
          <p className="font-display text-[2.8rem] leading-none font-semibold text-ink tabular" role="timer">
            {formatClock(remaining)}
          </p>
          <p className="mt-1 text-sm font-bold text-ink-soft">break</p>
        </div>
      </Ring>
      <p className="mt-3 font-display text-lg font-semibold text-ink">Rest counts too.</p>
      <p className="text-ink-soft">Idea: {idea.toLowerCase()}.</p>
      <Button variant="secondary" size="lg" block className="mt-4" onClick={() => finishBreak()}>
        I’m ready — end break
      </Button>
    </div>
  );
}

function Done({ result, onAgain, onHome }: { result: FocusSession; onAgain: () => void; onHome: () => void }) {
  const reduce = useReducedMotion();
  const offerBreak = useFocus((s) => s.offerBreak);
  const breakMinutes = useFocus((s) => s.breakMinutes);
  const minutesToday = focusMinutesToday(result.dateKey);
  return (
    <div className="text-center">
      <motion.div
        className="mx-auto grid size-20 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#fffbe8,#ffe27e_55%,#f5b829)] shadow-[0_14px_30px_-14px_rgba(197,138,18,0.9)] [@media(max-height:700px)]:size-14"
        initial={reduce ? false : { scale: 0.4, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 14 }}
        aria-hidden
      >
        <UiArt name="sprout" size={54} className="block [@media(max-height:700px)]:size-10" />
      </motion.div>
      <h1 className="mt-3 text-[1.6rem] font-semibold text-ink [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:text-[1.35rem]">
        {result.status === 'completed' ? 'Lovely focus!' : 'That counts!'}
      </h1>
      <p className="mt-1 text-ink-soft">
        You focused for <strong className="text-ink">{result.focusedMinutes} minutes</strong>
        {result.task ? (
          <>
            {' '}
            on <strong className="text-ink">{result.task}</strong>
          </>
        ) : null}
        .
      </p>
      <div className="mt-4 flex justify-center gap-2">
        {result.xp > 0 ? (
          <>
            <RewardPill icon={<LeafXpIcon size={20} />}>+{result.xp} XP</RewardPill>
            {/* (Dewdrops appear with the wardrobe) */}
            {isUnlocked('wardrobe') && <RewardPill icon={<DewdropIcon size={20} />}>+{result.dew}</RewardPill>}
          </>
        ) : (
          <p className="max-w-xs text-sm text-ink-soft">You’ve collected today’s focus XP — this one was just for you.</p>
        )}
      </div>
      <p className="mt-3 text-sm text-ink-soft tabular">{minutesToday} minutes focused today</p>
      <div className="mt-5 grid gap-2.5 [@media(max-height:700px)]:mt-3">
        {offerBreak && (
          <Button variant="sun" size="lg" block className="whitespace-nowrap max-[360px]:min-h-12 max-[360px]:px-4 max-[360px]:text-base" icon={<Coffee size={20} />} onClick={() => startBreak(breakMinutes)}>
            Take a {breakMinutes}-minute break
          </Button>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="secondary" className="whitespace-nowrap px-3" onClick={onAgain}>
            Focus again
          </Button>
          <Button variant="ghost" className="whitespace-nowrap px-3" onClick={onHome}>
            Back home
          </Button>
        </div>
      </div>
    </div>
  );
}

function RewardPill({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <motion.span
      initial={{ y: 8, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.15, type: 'spring', stiffness: 300, damping: 20 }}
      className="inline-flex h-11 items-center gap-1.5 rounded-full bg-surface px-4 font-display text-lg font-semibold text-ink shadow-sm ring-1 ring-line tabular"
    >
      {icon}
      {children}
    </motion.span>
  );
}

/** Shown only until the 3D world is ready (or if WebGL is unavailable). */
function CalmSky() {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <div className="relative">
        <div className="absolute -inset-12 rounded-full bg-[radial-gradient(circle,rgba(201,236,138,0.6),transparent_65%)]" />
        <div className="relative animate-[tc-float_4.5s_ease-in-out_infinite]">
          <SproutMark size={112} />
        </div>
      </div>
    </div>
  );
}
