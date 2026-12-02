import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import clsx from 'clsx';
import { ChevronLeft, Coffee, HeartHandshake, ListChecks, Phone, Play, Plus, SendHorizontal, Trash2, Globe, Check } from 'lucide-react';
import { Button, Dialog, IconButton, ProgressRing, ctaGreen, toast } from '@/design-system';
import { useCoach, type CoachCard, type CoachMessage } from '@/stores/coachStore';
import { useHabits, completionKey, isExpectedOn } from '@/stores/habitStore';
import { useProgress } from '@/stores/progressStore';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { stageDef } from '@/game/rules/evolution';
import { HABIT_XP } from '@/game/rules/economy';
import {
  COACH_INTRO,
  defaultCoachProvider,
  isRateLimited,
  type CoachContext,
} from '@/game/services/coachService';
import { completeFocus, startBreak } from '@/game/services/focusService';
import { useFocus } from '@/stores/focusStore';
import { todayKey } from '@/game/services/progression';
import { sound } from '@/sound/soundEngine';
import { uid } from '@/utils/id';
import { localHour } from '@/utils/time';
import { TIME_OF_DAY_LABEL } from '@/stores/habitStore';
import { BREAKDOWN_EMOJI, addBreakdownAsHabit, addSuggestedHabit, existingHabit, freshSuggestion } from './coachActions';
import { NO_NEW_HABIT_REPLY } from '@/game/services/coachService';
import { Badge, Portal, useGoBack } from '@/features/settings/chrome';
import { HabitIcon, habitToastIcon } from '@/design-system/stickers/HabitIcon';
import { StagePortrait } from '@/features/home/StagePortrait';

const QUICK = [
  { label: 'Break down a task', prefill: 'Help me break down ' },
  { label: 'Suggest a tiny habit', send: 'Suggest a tiny habit for me' },
  { label: 'How am I doing?', send: 'How am I doing today?' },
  { label: 'I need a break', send: 'I’m tired and need a break' },
] as const;

function buildContext(): CoachContext {
  const day = todayKey();
  const hs = useHabits.getState();
  // Due today, like Home's count: a weekly habit whose goal is already met this week isn't expected today.
  const scheduled = hs.habits.filter((h) => isExpectedOn(h, day, hs.completions));
  return {
    habitsToday: scheduled.length,
    completedToday: scheduled.filter((h) => hs.completions[completionKey(h.id, day)]).length,
    stageName: stageDef(useProgress.getState().stage).name,
    petName: useProfile.getState().petName,
    hour: localHour(new Date(), useSettings.getState().timeZone),
  };
}

/**
 * "Talk it through" (flavor pass, shell): the demo coach, with Mallow as the speaker. It left the tab bar: Settings →
 * Help and Today's brain dump lead here, and Back returns. Still a labelled demo (offline, no AI); the crisis reply
 * and its numbers are unchanged (coachService.ts `CRISIS_TEXT`).
 */
export default function CoachScreen() {
  const messages = useCoach((s) => s.messages);
  const add = useCoach((s) => s.add);
  const recordSend = useCoach((s) => s.recordSend);
  const clear = useCoach((s) => s.clear);
  const petName = useProfile((s) => s.petName);
  const speaker = petName || 'Mallow';
  const goBack = useGoBack('/');
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
  }, [messages.length, typing, reduce]);

  const send = async (raw: string) => {
    const text = raw.trim().slice(0, 600);
    if (!text || typing) return;
    const now = Date.now();
    if (isRateLimited(useCoach.getState().sentAt, now)) {
      sound.play('ui_error_gentle');
      toast({ title: 'Let’s take a breath', body: 'You can send another message in a minute.', icon: habitToastIcon('🫧') });
      return;
    }
    recordSend(now);
    add({ id: uid('msg'), role: 'user', text, at: new Date().toISOString() });
    setInput('');
    setTyping(true);
    sound.play('ui_tap_soft');
    const res = await defaultCoachProvider.reply({ message: text, context: buildContext() });
    await new Promise((r) => window.setTimeout(r, res.intent === 'crisis' ? 250 : 650));
    setTyping(false);
    // A habit idea is never one they already have, and asking again brings a different one (bug audit).
    let card = res.card;
    let reply = res.text;
    if (card?.type === 'habit') {
      const shown = useCoach.getState().messages.flatMap((m) => (m.card?.type === 'habit' ? [m.card.suggestion.title] : []));
      const fresh = freshSuggestion(card.suggestion, shown);
      if (fresh) card = { ...card, suggestion: fresh };
      else {
        card = undefined;
        reply = NO_NEW_HABIT_REPLY; // (voice: Mallow's words, in the voice lint)
      }
    }
    add({ id: uid('msg'), role: 'coach', text: reply, at: new Date().toISOString(), ...(card ? { card } : {}) });
    if (res.intent !== 'crisis') sound.play('ui_tap_confirm');
  };

  return (
    <main className="relative z-10 flex h-dvh flex-col bg-bg">
      <header className="safe-px border-b border-line bg-bg/90 pt-[calc(var(--safe-top)+12px)] pb-3 backdrop-blur-md">
        {/* (Back, Mallow, the title and the demo label share a phone's width: the label stays on one line at 390 px) */}
        <div className="mx-auto flex w-full max-w-2xl items-center gap-2 sm:gap-3">
          <IconButton label="Back" tone="surface" size="sm" onClick={goBack}>
            <ChevronLeft size={24} />
          </IconButton>
          <CoachAvatar size={44} />
          <div className="min-w-0 flex-1">
            <h1 className="text-[1.6rem] leading-tight font-semibold text-ink">Talk it through</h1>
            <Badge tone="lavender">Demo coach · offline, no AI</Badge>
          </div>
          <IconButton
            label="Delete conversation"
            tone="surface"
            disabled={messages.length === 0}
            className="disabled:opacity-40"
            onClick={() => setConfirmClear(true)}
          >
            <Trash2 size={20} />
          </IconButton>
        </div>
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto safe-px py-5" role="log" aria-live="polite" aria-label="Conversation">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-3">
          <CoachBubble>
            <p>{COACH_INTRO}</p>
          </CoachBubble>
          {messages.map((m) => (
            <MessageView key={m.id} message={m} />
          ))}
          <AnimatePresence>
            {typing && (
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <CoachBubble>
                  <span className="flex gap-1.5 py-1" aria-label={`${speaker} is typing`}>
                    {[0, 1, 2].map((i) => (
                      <motion.span
                        key={i}
                        className="size-2 rounded-full bg-ink-faint"
                        animate={reduce ? {} : { y: [0, -4, 0] }}
                        transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }}
                      />
                    ))}
                  </span>
                </CoachBubble>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="safe-px pt-2 pb-[calc(var(--nav-h)+var(--safe-bottom)+16px)]">
        <div className="mx-auto w-full max-w-2xl">
          <div className="-mx-[16px] mb-2 flex gap-2 overflow-x-auto px-[16px] pb-1 no-scrollbar">
            {QUICK.map((q) => (
              <button
                key={q.label}
                type="button"
                disabled={typing}
                onClick={() => {
                  if ('send' in q) void send(q.send);
                  else {
                    setInput(q.prefill);
                    sound.play('ui_tap_soft');
                    window.setTimeout(() => inputRef.current?.focus(), 10);
                  }
                }}
                className="min-h-10 shrink-0 rounded-full bg-surface px-4 text-sm font-bold text-ink ring-1 ring-line transition hover:bg-surface-2 active:scale-95 disabled:opacity-50"
              >
                {q.label}
              </button>
            ))}
          </div>
          <form
            className="glass flex items-center gap-2 rounded-full p-1.5 pl-5 transition focus-within:ring-2 focus-within:ring-primary"
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
          >
            <label htmlFor="coach-input" className="sr-only">
              {`Message ${speaker}`}
            </label>
            <input
              id="coach-input"
              ref={inputRef}
              value={input}
              maxLength={600}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Write a task or a question…"
              autoComplete="off"
              style={{ outline: 'none' }}
              className="min-h-11 min-w-0 flex-1 bg-transparent text-ink placeholder:text-ink-faint"
            />
            <button
              type="submit"
              aria-label="Send"
              disabled={!input.trim() || typing}
              className={clsx('grid size-11 shrink-0 place-items-center rounded-full shadow-md transition active:scale-90 disabled:opacity-40', ctaGreen)}
            >
              <SendHorizontal size={20} />
            </button>
          </form>
          <p className="mt-2 text-center text-[0.72rem] text-ink-faint">
            Not a therapist or emergency service. Chats stay on this device.
          </p>
        </div>
      </div>

      <Portal><Dialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Delete this conversation?"
        actions={
          <>
            <Button
              variant="danger"
              block
              onClick={() => {
                clear();
                setConfirmClear(false);
                toast({ title: 'Conversation deleted', icon: habitToastIcon('🍃') });
              }}
            >
              Delete conversation
            </Button>
            <Button variant="ghost" block onClick={() => setConfirmClear(false)}>
              Keep it
            </Button>
          </>
        }
      >
        Every message here will be erased from this device. Habits you added stay.
      </Dialog></Portal>
    </main>
  );
}

/** The speaker: Mallow itself, in its current form (flavor pass; was the brand's sprout mark). */
function CoachAvatar({ size = 36 }: { size?: number }) {
  const stage = useProgress((s) => s.stage);
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffffff,#e4f5cf_45%,#c5e89b)] shadow-[0_6px_16px_-8px_rgba(36,75,58,0.7)] dark:bg-[radial-gradient(circle_at_35%_30%,#4a6b4f,#2b4630)]"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <StagePortrait stage={Math.max(1, stage)} size={Math.round(size * 0.82)} />
    </span>
  );
}

function CoachBubble({ children }: { children: ReactNode }) {
  return (
    <div className="flex max-w-[92%] items-end gap-2 self-start">
      <CoachAvatar size={32} />
      <div className="rounded-[1.4rem] rounded-bl-md bg-surface px-4 py-3 text-[0.98rem] leading-relaxed text-ink shadow-[0_8px_22px_-18px_rgba(36,75,58,0.6)] ring-1 ring-line">
        {children}
      </div>
    </div>
  );
}

function MessageView({ message }: { message: CoachMessage }) {
  if (message.role === 'user') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="max-w-[85%] self-end rounded-[1.4rem] rounded-br-md bg-forest px-4 py-3 text-[0.98rem] leading-relaxed text-cream shadow-[0_8px_22px_-14px_rgba(36,75,58,0.8)] dark:bg-[#3b6a45]"
      >
        {message.text}
      </motion.div>
    );
  }
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="self-start">
      <CoachBubble>
        <p className={clsx(message.card?.type === 'crisis' && 'font-semibold')}>{message.text}</p>
        {message.card && <CardView messageId={message.id} card={message.card} />}
      </CoachBubble>
    </motion.div>
  );
}

/**
 * "Start a break" never silently throws away a focus session that's running (bug audit): it asks first, and ending
 * the session keeps its minutes (the same early finish as the Focus screen's "I'm done").
 */
function BreakCard({ minutes }: { minutes: number }) {
  const navigate = useNavigate();
  const [ask, setAsk] = useState(false);
  const begin = () => {
    startBreak(minutes);
    navigate('/focus');
  };
  return (
    <div className="mt-3">
      <Button
        size="sm"
        variant="sun"
        icon={<Coffee size={16} />}
        onClick={() => {
          const active = useFocus.getState().active;
          if (active?.kind === 'focus') setAsk(true);
          else if (active?.kind === 'break') navigate('/focus');
          else begin();
        }}
      >
        Start a {minutes}-minute break
      </Button>
      <Dialog
        open={ask}
        onClose={() => setAsk(false)}
        title="Finish your focus session first?"
        actions={
          <>
            <Button
              block
              onClick={() => {
                setAsk(false);
                const session = completeFocus({ now: Date.now(), early: true });
                if (!session) toast({ title: 'No worries', body: 'Starting counts. Enjoy your break.', icon: habitToastIcon('🫧') });
                begin();
              }}
            >
              End it and take the break
            </Button>
            <Button
              block
              variant="secondary"
              onClick={() => {
                setAsk(false);
                navigate('/focus');
              }}
            >
              Keep focusing
            </Button>
          </>
        }
      >
        <p>A focus session is still running. Ending it now keeps the minutes you’ve focused.</p>
      </Dialog>
    </div>
  );
}

function CardView({ messageId, card }: { messageId: string; card: CoachCard }) {
  const navigate = useNavigate();
  const updateCard = useCoach((s) => s.updateCard);

  switch (card.type) {
    case 'breakdown':
      return (
        <div className="mt-3 rounded-2xl bg-surface-2 p-3.5">
          <ol className="space-y-2">
            {card.steps.map((s, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className={clsx('grid size-7 shrink-0 place-items-center rounded-full text-xs font-extrabold', ctaGreen)}>
                  {i + 1}
                </span>
                <span className="pt-0.5 text-ink">{s}</span>
              </li>
            ))}
          </ol>
          <div className="mt-3.5 flex flex-wrap gap-2">
            <Button
              size="sm"
              icon={<Play size={16} fill="currentColor" />}
              onClick={() => navigate(`/focus?minutes=2&task=${encodeURIComponent(card.steps[0] ?? card.task)}`)}
            >
              Start step 1 · 2 min
            </Button>
            {card.saved ? (
              <Badge tone="leaf" className="h-10 px-3">
                <Check size={14} /> Saved to habits
              </Badge>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                icon={<ListChecks size={16} />}
                onClick={() => {
                  addBreakdownAsHabit(card.task, card.steps);
                  updateCard(messageId, { ...card, saved: true });
                  sound.play('success_soft_chime');
                  toast({ title: 'Saved as a habit', body: 'Steps included. Find it in Habits.', icon: habitToastIcon(BREAKDOWN_EMOJI) });
                }}
              >
                Save as habit
              </Button>
            )}
          </div>
        </div>
      );
    case 'habit': {
      const s = card.suggestion;
      return (
        <div className="mt-3 rounded-2xl bg-surface-2 p-3.5">
          <div className="flex items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-surface shadow-sm" aria-hidden>
              <HabitIcon emoji={s.emoji} size={38} />
            </span>
            <div className="min-w-0">
              <p className="font-display font-semibold text-ink">{s.title}</p>
              <p className="text-sm text-ink-soft">
                {TIME_OF_DAY_LABEL[s.timeOfDay]} · Tiny · +{HABIT_XP[s.size]} XP
              </p>
            </div>
          </div>
          <p className="mt-2 text-sm text-ink-soft">Tiny version: “{s.lowEnergy}”</p>
          {card.status === 'pending' && (
            <div className="mt-3 flex gap-2">
              <Button
                size="sm"
                className="whitespace-nowrap"
                icon={<Plus size={16} />}
                onClick={() => {
                  const had = !!existingHabit(s.title);
                  addSuggestedHabit(s);
                  updateCard(messageId, { ...card, status: 'added' });
                  if (had) {
                    toast({ title: 'Already in your habits', body: s.title, icon: habitToastIcon(s.emoji) });
                    return;
                  }
                  sound.play('success_soft_chime');
                  toast({ title: 'Habit planted!', body: s.title, icon: habitToastIcon(s.emoji) });
                }}
              >
                Add habit
              </Button>
              <Button size="sm" variant="ghost" className="whitespace-nowrap" onClick={() => updateCard(messageId, { ...card, status: 'dismissed' })}>
                Not now
              </Button>
            </div>
          )}
          {card.status === 'added' && (
            <p className="mt-3 flex items-center gap-2 text-sm font-bold text-[#3f7a2e] dark:text-lime">
              <Check size={16} /> Added to your habits ·{' '}
              <Link to="/habits" className="underline">
                open
              </Link>
            </p>
          )}
          {card.status === 'dismissed' && <p className="mt-3 text-sm text-ink-soft">No problem — maybe another time.</p>}
        </div>
      );
    }
    case 'crisis':
      return (
        <div className="mt-3 space-y-2 rounded-2xl bg-[#eeeafc] p-3.5 dark:bg-[#2a2742]">
          <p className="flex items-center gap-2 font-bold text-[#3f347d] dark:text-lavender">
            <HeartHandshake size={18} /> Reach a real person now
          </p>
          <a
            href="tel:988"
            className="flex min-h-12 items-center gap-3 rounded-2xl bg-surface px-4 font-semibold text-ink ring-1 ring-line"
          >
            <Phone size={18} /> Call or text 988 (US & Canada)
          </a>
          <a
            href="https://findahelpline.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-12 items-center gap-3 rounded-2xl bg-surface px-4 font-semibold text-ink ring-1 ring-line"
          >
            <Globe size={18} /> Find a free helpline in your country
          </a>
          <p className="px-1 text-sm text-[#3f347d] dark:text-lavender">
            In immediate danger? Call your local emergency number (911 in the US, 112 in the EU, 999 in the UK).
          </p>
        </div>
      );
    case 'break':
      return <BreakCard minutes={card.minutes} />;
    case 'progress':
      return (
        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
          <ProgressRing
            value={card.habitsToday ? card.completedToday / card.habitsToday : 0}
            size={48}
            stroke={6}
            track="rgba(127,140,130,0.24)"
            label="Habits done today"
          >
            <span className="text-xs font-extrabold text-ink tabular">
              {card.completedToday}/{card.habitsToday}
            </span>
          </ProgressRing>
          <div className="text-sm">
            <p className="font-bold text-ink">Today’s tiny steps</p>
            <p className="text-ink-soft">Companion stage: {card.stageName}</p>
          </div>
        </div>
      );
  }
}
