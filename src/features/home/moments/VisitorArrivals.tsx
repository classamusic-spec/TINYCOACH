/**
 * Visitors' first arrivals. The first time each garden visitor comes to the island (stores/visitorStore.ts records
 * the day; the 3D world draws it), the companion notices: a line ("A frog hopped by! It likes your water days.") and
 * a toast with the visitor's drawn sticker and a pointer to the Visitor book. It waits for a calm moment on Home
 * with the world on screen (no dialog, no toast, the companion awake); a visitor that already left by then is let go
 * quietly. Later arrivals stay quiet, apart from a line now and then (at most one a day, on some days).
 */
import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { toast, useToasts } from '@/design-system';
import { storyIcon } from '@/design-system/stickers/storyLazy';
import { useWorldStatus } from '@/app/worldStatus';
import { gameEvents } from '@/game/core/events';
import { companionAsleep } from '@/game/rules/care';
import { pickVisitors, VISITOR_IDS, visitorById, type VisitorId } from '@/game/rules/visitors';
import { useStage } from '@/game/scene/stageStore';
import { todayKey } from '@/game/services/progression';
import { useFocus } from '@/stores/focusStore';
import { useHabits } from '@/stores/habitStore';
import { useMood } from '@/stores/moodStore';
import { usePet } from '@/stores/petStore';
import { useSettings } from '@/stores/settingsStore';
import { useVisitors } from '@/stores/visitorStore';
import { sound } from '@/sound/soundEngine';
import { localHour } from '@/utils/time';
import { VISITOR_AGAIN, VISITOR_FIRST } from '@/features/home/lines/moments';
import { pickLine } from '@/features/home/petLines';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { useWhenCalm } from './calm';

/** Who is on the island today (the same pure rule the world draws from). */
export function visitorsToday(): VisitorId[] {
  const h = useHabits.getState();
  return pickVisitors({
    today: todayKey(),
    habits: h.habits,
    completions: h.completions,
    restDays: h.restDays,
    focusSessions: useFocus.getState().sessions,
    moodDays: useMood.getState().entries.map((e) => e.dateKey),
  });
}

/** First visits that haven't had their hello yet, in the visitors' order. */
export function pendingArrivals(firstVisits: Partial<Record<VisitorId, string>>, greeted: readonly VisitorId[]): VisitorId[] {
  return VISITOR_IDS.filter((id) => !!firstVisits[id] && !greeted.includes(id));
}

function awake(): boolean {
  const now = Date.now();
  const s = useSettings.getState();
  return !companionAsleep(usePet.getState(), s, localHour(new Date(now), s.timeZone), now);
}

/** The world is on screen to show the visitor (without WebGL there's nobody to see). */
const worldShowing = () => useStage.getState().ready && !useWorldStatus.getState().failed;

/** Garden → Keepsakes, scrolled to the Visitor book once it's there. */
export function openVisitorBook(navigate: (to: string) => void): void {
  navigate('/garden?tab=keepsakes');
  let tries = 0;
  const id = window.setInterval(() => {
    const el = document.getElementById('visitor-book-title');
    tries += 1;
    if (el || tries > 40) window.clearInterval(id);
    el?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, 100);
}

/** The hello: the companion's line, a little reaction, and the toast. `preview` (QA) changes nothing saved. */
export function greetVisitor(id: VisitorId, navigate: (to: string) => void, preview = false): void {
  const v = visitorById(id);
  if (!v) return;
  const copy = VISITOR_FIRST[id];
  if (!preview) {
    useVisitors.getState().markGreeted(id);
    gameEvents.emit('moment:shown', { kind: 'first-time' });
  }
  usePetLineStore.getState().say(copy.line);
  if (awake()) useStage.getState().trigger('curious');
  sound.play('ambient_soft_chime');
  toast({
    icon: storyIcon(v.sticker),
    iconOnNarrow: true,
    title: copy.title,
    body: 'Say hi in the Visitor book.',
    actionLabel: 'Visitor book',
    onAction: () => openVisitorBook(navigate),
    durationMs: 6500,
  });
}

/** Hash of a day key: which days get a "they're back" line (about one in three). */
const dayRoll = (day: string) => [...day].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
let againSaidOn = '';

export function VisitorArrivals() {
  const navigate = useNavigate();
  const firstVisits = useVisitors((s) => s.firstVisits);
  const greeted = useVisitors((s) => s.greeted);
  const next = pendingArrivals(firstVisits, greeted)[0] ?? null;

  // A first visitor who isn't on the island any more (it came while Home wasn't open) passes quietly.
  useEffect(() => {
    if (next && !visitorsToday().includes(next)) useVisitors.getState().markGreeted(next);
  }, [next]);

  useWhenCalm(next !== null, () => greetVisitor(next!, navigate), {
    afterMs: 4500,
    settleMs: 1500,
    extra: () => useToasts.getState().toasts.length === 0 && awake() && worldShowing() && visitorsToday().includes(next!),
  });

  // Now and then, a visitor met before is mentioned (ambient, so idle chatter rules apply).
  const today = todayKey();
  useWhenCalm(next === null && againSaidOn !== today && dayRoll(today) % 3 === 0, () => {
    const met = visitorsToday().filter((id) => greeted.includes(id));
    againSaidOn = today;
    if (met.length) usePetLineStore.getState().say(pickLine(VISITOR_AGAIN[met[dayRoll(today) % met.length]!]), undefined, true);
  }, { afterMs: 40_000, settleMs: 2000, extra: () => awake() && worldShowing() && useToasts.getState().toasts.length === 0 });
  return null;
}
