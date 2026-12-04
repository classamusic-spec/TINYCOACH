/**
 * WorldCanvas ↔ the island's permanent marks (batch b7, marks track), kept out of WorldCanvas and WorldDirector so their
 * hooks stay one line each, as the finds' are (findsBridge.ts): the marks layer (world/marks.ts) joins the director's
 * scene on its first frame and is updated from WorldCanvas's frame; its field is memoized from the habits' completions
 * and the place; the monthly time-lapse (features/marks) is read from its store each frame (the day the island shows,
 * the camera's view of the whole island); the QA hooks and the diagnostics block live here too.
 *
 * Hidden during onboarding, like the finds and the islands.
 */
import * as THREE from 'three';
import { dayNumber, dayOfNumber, layMarks, markSteps, MARK_KINDS, monthDays, stepsInMonth, type MarkField, type MarkKind, type MarkStep } from '@/game/rules/marks';
import { markSpots } from '@/game/world/markSpots';
import { MarkLayer } from '@/game/world/marks';
import { todayKey } from '@/game/services/progression';
import { gaitFor } from '@/game/pet/gait';
import { useHabits } from '@/stores/habitStore';
import { useTimelapse } from '@/features/marks/timelapseStore';
import type { DirectorInput, WorldDirector } from './WorldDirector';

let layer: MarkLayer | null = null;
let layerOf: WorldDirector | null = null;

/** QA overrides (cleared by the hooks' `clear()`): a made-up history, a day held still. */
const qa: { steps?: MarkStep[]; day?: number } = {};
let qaVersion = 0;

const stepMemo: { deps: unknown[]; value: MarkStep[] } = { deps: [null, null, -1], value: [] };
const fieldMemo: { steps: MarkStep[] | null; env: string; value: MarkField | null } = { steps: null, env: '', value: null };

/** Every step with its look, memoized on the habit store's completions and habits (an ordinary frame allocates nothing). */
export function marksSteps(): MarkStep[] {
  if (qa.steps) return qa.steps;
  const h = useHabits.getState();
  const d = stepMemo.deps;
  if (d[0] !== h.completions || d[1] !== h.habits || d[2] !== qaVersion) {
    stepMemo.deps = [h.completions, h.habits, qaVersion];
    stepMemo.value = markSteps(h.completions, h.habits);
  }
  return stepMemo.value;
}

/** The laid field for a place (memoized on the steps and the place). */
export function marksField(env: string): MarkField {
  const steps = marksSteps();
  if (fieldMemo.value && fieldMemo.steps === steps && fieldMemo.env === env) return fieldMemo.value;
  fieldMemo.steps = steps;
  fieldMemo.env = env;
  fieldMemo.value = layMarks(steps, env);
  return fieldMemo.value;
}

const clamp01 = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
/** The month the time-lapse plays: its first day (a day number) and length, worked out once. */
const monthMemo = { month: '', d0: 0, count: 30 };
/** The day the time-lapse's counter shows (a day number; -1 before the month's first). */
let shownN = -2;
/** Where the companion stands (reused): mushrooms it walks over duck into the grass. */
const pet = { x: 0, z: 0, r: 0.4 };

/** Once a frame (WorldCanvas, after the director's update): the marks for this place, the replay, the camera. */
/**
 * Where a month's replay is (a day number, fractional while it plays, and its progress 0–1): from just before the 1st
 * (nothing of the month yet) to just past the last day (its marks have popped in), never into the next month — a mark
 * laid on the next month's 1st must not pop in at the end (b7 audit), so the day stops short of it.
 */
export function replayDay(d0: number, count: number, t: { hold: number | null; playFrom: number | null; playS: number }, now: number): { day: number; progress: number } {
  const span = count + 1.2;
  const lastShown = d0 + count - 1 + 0.99;
  if (t.hold !== null) return { day: Math.min(t.hold, lastShown), progress: clamp01((t.hold - (d0 - 0.6)) / span) };
  if (t.playFrom !== null) {
    const progress = clamp01((now - t.playFrom) / (Math.max(0.5, t.playS) * 1000));
    return { day: Math.min(d0 - 0.6 + progress * span, lastShown), progress };
  }
  return { day: d0 - 0.6, progress: 0 };
}

export function marksFrame(director: WorldDirector, dt: number, input: DirectorInput): void {
  let first = false;
  if (!layer || layerOf !== director) {
    layer?.dispose();
    layer = new MarkLayer();
    layerOf = director;
    director.root.add(layer.group);
    first = true;
  }
  const field = marksField(input.environment);
  layer.set(field, !first && !qa.steps);
  // the monthly time-lapse: the island as it was on the day the replay has reached, seen whole
  const t = useTimelapse.getState();
  if (t.month) {
    if (monthMemo.month !== t.month) {
      const md = monthDays(t.month);
      monthMemo.month = t.month;
      monthMemo.count = md.count;
      monthMemo.d0 = dayNumber(md.first);
      shownN = -2;
      // (the month's own tiny steps, for the end card: published once)
      useTimelapse.setState({ steps: stepsInMonth(marksSteps(), t.month) });
    }
    const m = monthMemo;
    const d0 = m.d0;
    const { day, progress } = replayDay(d0, m.count, t, performance.now());
    layer.setDay(day, t.month);
    // (the counter's day, worked out only when it changes)
    const n = day < d0 ? -1 : Math.min(d0 + m.count - 1, Math.floor(day));
    if (n !== shownN || (n >= 0) !== !!t.shown) {
      shownN = n;
      useTimelapse.setState({ shown: n < 0 ? null : dayOfNumber(n) });
    }
    director.timelapse.drive(t.framing, t.snap, progress, !!input.lowStim);
  } else {
    layer.setDay(qa.day ?? null);
    director.timelapse.drive(false, t.snap, 0, false);
  }
  layer.group.visible = layer.count > 0 && input.view !== 'onboarding';
  const P = director.pet.root.position;
  pet.x = P.x;
  pet.z = P.z;
  pet.r = gaitFor(director.pet.stage).body + 0.1;
  layer.update(dt, input.reduced, !!input.lowStim, pet);
}

/** A made-up history for QA: `days` days up to today, one step of each look a day. */
function qaHistory(days: number, kinds: readonly MarkKind[]): MarkStep[] {
  const end = dayNumber(todayKey());
  const out: MarkStep[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const day = dayOfNumber(end - i);
    kinds.forEach((kind, j) => out.push({ key: `qa:${j}:${day}`, habitId: `qa-${kind}`, day, at: `${day}T${String(9 + j).padStart(2, '0')}:00:00.000Z`, kind }));
  }
  return out;
}

/**
 * QA (`__THREE_GAME_TEST_HOOKS__.setState`): `marks=<days>[:<look>+<look>…]|year|none|auto` (a made-up history: that
 * many days up to today, one step of each look a day; every look by default; `year` = 365 days of three looks;
 * `none` = no marks), `marksDay=<YYYY-MM-DD>|auto` (the island as it was that day). Returns true for these keys.
 */
export function marksQa(k: string, v: string | undefined): boolean {
  if (k === 'marks') {
    if (!v || v === 'auto') delete qa.steps;
    else if (v === 'none') qa.steps = [];
    else if (v === 'year') qa.steps = qaHistory(365, ['pebble', 'petal', 'mushroom']);
    else {
      const [n, list] = v.split(':');
      const kinds = (list ? list.split('+') : [...MARK_KINDS]).filter((x): x is MarkKind => (MARK_KINDS as readonly string[]).includes(x));
      qa.steps = qaHistory(Math.max(0, Math.min(2000, Math.floor(Number(n) || 0))), kinds.length ? kinds : [...MARK_KINDS]);
    }
    qaVersion += 1;
    return true;
  }
  if (k === 'marksDay') {
    if (!v || v === 'auto') delete qa.day;
    else qa.day = /^\d{4}-\d{2}-\d{2}$/.test(v) ? dayNumber(v) + 0.99 : Number(v);
    return true;
  }
  return false;
}

export function clearMarksQa(): void {
  delete qa.steps;
  delete qa.day;
  qaVersion += 1;
}

/** Diagnostics: what is drawn (each mark, its look and level on the day shown, where it lands on screen) and the cost. */
export function marksDiagnostics(camera: THREE.Camera, env: string) {
  const v = new THREE.Vector3();
  const info = layer?.info();
  const t = useTimelapse.getState();
  return {
    visible: !!layer?.group.visible,
    version: layer?.version ?? 0,
    steps: marksSteps().length,
    spots: markSpots(env).length,
    count: info?.count ?? 0,
    triangles: info?.triangles ?? 0,
    drawCalls: (layer?.count ? 1 : 0) + (info?.fliesShown ? 1 : 0),
    flies: info?.flies ?? 0,
    fliesShown: !!info?.fliesShown,
    kinds: info?.kinds ?? null,
    day: info?.day ?? null,
    timelapse: { month: t.month, shown: t.shown, framing: t.framing, camera: layerOf?.timelapse.info() ?? null },
    marks: (info?.marks ?? []).map((m) => {
      v.set(m.x, m.y + 0.02, m.z).project(camera);
      return { ...m, screen: { x: +((v.x + 1) / 2).toFixed(4), y: +((1 - v.y) / 2).toFixed(4), z: +v.z.toFixed(4) } };
    }),
  };
}
