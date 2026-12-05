/**
 * Persistent 3D world canvas (mounted once, behind every adult screen).
 * Pauses rendering entirely when the current screen hides the world.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette, ToneMapping, HueSaturation } from '@react-three/postprocessing';
import { ToneMappingMode, type BloomEffect, type HueSaturationEffect } from 'postprocessing';
import { OrbitControls, PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import clsx from 'clsx';
import { WorldDirector, type DirectorInput } from './WorldDirector';
import type { DecorInput } from '@/game/world/decor';
import { useStage, type StageView } from './stageStore';
import { useDecorFocus } from './decorFocus';
import { useSettings, prefersReducedMotion, type GraphicsQuality } from '@/stores/settingsStore';
import { useProgress } from '@/stores/progressStore';
import { usePet } from '@/stores/petStore';
// b11 looks: the look the companion wears (rules/looks.ts lookNow; classic without the Supporter pack)
import { FORM_LOOKS, lookNow, type FormLook } from '@/game/rules/looks';
import { selectHasSupporter, useSupporter } from '@/stores/supporterStore';
import { useProfile } from '@/stores/profileStore';
import { companionAsleep } from '@/game/rules/care';
// b10 (Mallow's house): where it sleeps (the person's choice), handed to the director
import { sleepsInside } from '@/game/rules/house';
import { useHabits } from '@/stores/habitStore';
import { useFocus } from '@/stores/focusStore';
// b7 together: the "Do it together" session (Mallow mimics your task) and the day's energy (a low day is slower)
import { useTogether } from '@/stores/togetherStore';
import { energyOn } from '@/stores/energyStore';
import { mimicWant, type MimicWant } from '@/game/rules/together';
import { useMood } from '@/stores/moodStore';
import { useVisitors } from '@/stores/visitorStore';
import { pickVisitors, VISITOR_IDS, type VisitorId } from '@/game/rules/visitors';
import { weekBloom } from '@/game/world/weeklyBed';
import { hemisphereForTimeZone, islandSeason, parseSeasonOverride, seasonalDay, seasonFor, setSeasonDayOverride, setSeasonOverride, type Season } from '@/game/world/seasons';
import { fullMoonAt, groveFor, solsticeKey, TREE_STEPS, type GroveTree, type YearTree } from '@/game/rules/calendarMoments';
import { useSeasons } from '@/stores/seasonStore';
import type { DatedInput } from '@/game/world/datedMoments';
import { dayKey } from '@/stores/shape';
import { gameEvents, type PetAction } from '@/game/core/events';
// trips: a story waiting in the mailbox raises the island mailbox's flag; a tap on it opens the story
import { useExpeditions } from '@/stores/expeditionStore';
import { openMailbox } from '@/game/services/expeditions';
import { sound } from '@/sound/soundEngine';
import { haptic } from '@/design-system/haptics';
import { dateKey, localHour } from '@/utils/time';
import { clearIslandsQa, islandsDiagnostics, islandsInput, islandsQa, pollIslandMoments } from './islandsBridge';
// explore: finds on the island (one merged mesh) — its frame, QA keys and diagnostics live in findsBridge.ts
import { clearFindsQa, findsDiagnostics, findsFrame, findsQa } from './findsBridge';
// (b7 marks) every tiny step's permanent mark on the island, and the monthly time-lapse (marksBridge.ts)
import { clearMarksQa, marksDiagnostics, marksFrame, marksQa } from './marksBridge';
// calm: low stimulation (features/calm) — the share of sky particles drawn, for diagnostics
import { FACE_CLEAR, particleDensity } from '@/game/world/atmosphere';
// care: the feed's sounds and QA (a snack tossed to the companion, the toy ball)
import { CARE_RIG_SOUNDS } from '@/game/world/careProps';
import { cueSnack } from '@/game/world/careCue';
import { isSnackId, type SnackId } from '@/game/rules/snacks';
// touch: gestures on the companion (swipes, circles, a hug…) replace the plain tap; taps still pat, wake and hatch
import { createTouchBridge } from './touchBridge';
// (b8 stories) a tap on a plant on the island opens its story
import { plantTapsFor } from './plantTaps';
// b10 (Mallow's house): the knock (a tap on the cottage), the "inside" flag, QA and diagnostics
import { bindHouse, cottageTapsFor, houseDiagnostics, houseFrame, houseQa } from './houseBridge';
// b11 (Mallow's house): a peek inside — the camera, the lid, the room, QA and diagnostics (peekBridge.ts)
import { clearPeekQa, peekDiagnostics, peekFrame, peekQa } from './peekBridge';
// flavor pass (watch): Watch mode (features/watch): the drift, the pottering, and what the companion is doing
import { isWatching, setWatchDoing, setWatching, WATCH_LINE_EVENT } from '@/features/watch/watchStore';
// world (batch 4): the world material kit's QA switches (outlines, the toon ramp) and diagnostics
import { KIT, KIT_LEAF_DEFAULTS, KIT_RAMP_OK, KIT_TOON_DEFAULT } from '@/game/world/kit';
// b4 light: the grade's post (saturation, bloom) follows the hour and the season (game/world/grade.ts)
import { GRADE_POST, LOW_STIM_BLOOM, LOW_STIM_SATURATION } from '@/game/world/grade';
// (b7 morning) the island's weather (rules/weather.ts by way of services/islandWeather.ts: this save's schedule, QA)
import { pinWeather, setWeatherOverride, weatherToday } from '@/game/services/islandWeather';
import { isWeatherKind, type IslandWeather } from '@/game/rules/weather';

/**
 * (b4 integrate, round 2) React Three Fiber 9 builds its frame clock with `THREE.Clock`, which three deprecated in r183,
 * so every load printed one deprecation warning that isn't ours to fix. Three's own console hook drops exactly that
 * notice and passes everything else through unchanged. Remove when R3F moves to `THREE.Timer`.
 */
const R3F_CLOCK_NOTICE = 'THREE.Clock: This module has been deprecated. Please use THREE.Timer instead.';
THREE.setConsoleFunction((type, message, ...params) => {
  if (type === 'warn' && message === R3F_CLOCK_NOTICE) return;
  console[type](message, ...params);
});

interface Quality {
  dpr: [number, number];
  post: boolean;
  shadows: boolean;
  msaa: number;
  shadowSize: number;
}

function resolveQuality(pref: GraphicsQuality): Quality {
  const max = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
  const mobile = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 700);
  switch (pref) {
    case 'low':
      return { dpr: [1, 1], post: false, shadows: false, msaa: 0, shadowSize: 512 };
    case 'balanced':
      return { dpr: [1, Math.min(max, 1.5)], post: true, shadows: true, msaa: 0, shadowSize: 1024 };
    case 'high':
      return { dpr: [1, max], post: true, shadows: true, msaa: 4, shadowSize: 2048 };
    default:
      return mobile
        ? { dpr: [1, Math.min(max, 1.75)], post: true, shadows: true, msaa: 4, shadowSize: 1024 }
        : { dpr: [1, max], post: true, shadows: true, msaa: 4, shadowSize: 2048 };
  }
}

const RIG_SOUNDS: Record<string, Parameters<typeof sound.play>[0]> = {
  giggle: 'pet_giggle_soft',
  chime: 'pet_happy_chime',
  cheer: 'pet_giggle_soft',
  burst: 'reward_confetti_pop',
  water: 'pet_water',
  shake: 'pet_leaf_rustle',
  sun: 'pet_sunlight',
  hearts: 'pet_happy_chime',
  wake: 'pet_wake',
  yawn: 'ambient_sleep_soft',
  ...CARE_RIG_SOUNDS,
};

/** Completion count, recomputed only when the completions object changes (not every frame). */
let countedCompletions: object | null = null;
let completionTotal = 0;
function completionCount(c: Record<string, unknown>): number {
  if (c !== countedCompletions) {
    countedCompletions = c;
    completionTotal = Object.keys(c).length;
  }
  return completionTotal;
}

/** This week's flower bed (Monday first), recomputed only when the days showed up or the date change. */
let weekMemo: { days: readonly string[] | null; today: string; week: boolean[] } = { days: null, today: '', week: [] };
function weekFor(days: readonly string[], today: string): boolean[] {
  if (days !== weekMemo.days || today !== weekMemo.today) weekMemo = { days, today, week: weekBloom(today, days) };
  return weekMemo.week;
}

/** Today's garden visitors, recomputed only when the user's own data or the date change (read-only). */
const visitorMemo: { deps: unknown[]; ids: VisitorId[] } = { deps: [], ids: [] };
function visitorsFor(today: string): VisitorId[] {
  const h = useHabits.getState();
  const f = useFocus.getState();
  const m = useMood.getState();
  const d = visitorMemo.deps;
  if (d[0] !== today || d[1] !== h.habits || d[2] !== h.completions || d[3] !== h.restDays || d[4] !== f.sessions || d[5] !== m.entries) {
    visitorMemo.deps = [today, h.habits, h.completions, h.restDays, f.sessions, m.entries];
    visitorMemo.ids = pickVisitors({
      today,
      habits: h.habits,
      completions: h.completions,
      restDays: h.restDays,
      focusSessions: f.sessions,
      moodDays: m.entries.map((e) => e.dateKey),
    });
  }
  return visitorMemo.ids;
}

/** Focus batch: a focus timer is running (not paused, not a break, time not up), e.g. a quick timer from Today. */
function focusRunning(): boolean {
  const a = useFocus.getState().active;
  return !!a && a.kind === 'focus' && a.pausedAt === null && Date.now() < a.startedAt + a.pausedTotalMs + a.plannedMs;
}

/**
 * b7 together: what Mallow mimics for the running session (rules/together.ts), worked out again only when something it
 * depends on changes (no allocation per frame). `forced`: QA's `together=<category>` (null: off).
 */
const togetherMemo = {
  session: null as unknown,
  habits: null as unknown,
  category: null as string | null,
  args: [] as unknown[],
  want: null as MimicWant | null,
};
function togetherFor(forced: string | null | undefined, view: string, watching: boolean, tour: boolean, asleep: boolean, reduced: boolean, lowStim: boolean, lowEnergy: boolean, stage: number): MimicWant | null {
  const m = togetherMemo;
  let category: string | null;
  if (forced !== undefined) category = forced;
  else {
    const session = useTogether.getState().session;
    const habits = useHabits.getState().habits;
    if (session !== m.session || habits !== m.habits) {
      m.session = session;
      m.habits = habits;
      m.category = session ? (habits.find((h) => h.id === session.habitId)?.category ?? null) : null;
    }
    category = m.category;
  }
  const a = m.args;
  if (a[0] !== category || a[1] !== view || a[2] !== watching || a[3] !== tour || a[4] !== asleep || a[5] !== reduced || a[6] !== lowStim || a[7] !== lowEnergy || a[8] !== stage) {
    a[0] = category;
    a[1] = view;
    a[2] = watching;
    a[3] = tour;
    a[4] = asleep;
    a[5] = reduced;
    a[6] = lowStim;
    a[7] = lowEnergy;
    a[8] = stage;
    m.want = mimicWant({ category, view, watching, tour, asleep, reduced, lowStim, lowEnergy, stage });
  }
  return m.want;
}

/** The year trees for a day, recomputed only when the saved trees or the day change. */
let groveMemo: { trees: readonly YearTree[] | null; day: string; grove: GroveTree[] } = { trees: null, day: '', grove: [] };
function groveOn(trees: readonly YearTree[], day: string): GroveTree[] {
  if (trees !== groveMemo.trees || day !== groveMemo.day) groveMemo = { trees, day, grove: groveFor(trees, day) };
  return groveMemo.grove;
}

/** QA: the year trees forced by `grove=N;sapling=S` (N trees, the last at growth step S, the earlier ones grown). */
function qaGrove(count: number, step: number, day: string): GroveTree[] {
  const year = Number(day.slice(0, 4));
  return Array.from({ length: Math.max(0, Math.min(3, count)) }, (_, i) => {
    const last = i === count - 1;
    return { spot: i, year: year - (count - 1 - i), step: last ? step : TREE_STEPS, ribbons: last ? 0 : 1 };
  });
}

/** QA: "1010100" (Mon→Sun) or a count of days from Monday. */
function parseWeek(v: string): boolean[] {
  if (/^[01]{7}$/.test(v)) return [...v].map((c) => c === '1');
  const n = Math.max(0, Math.min(7, Math.floor(Number(v) || 0)));
  return Array.from({ length: 7 }, (_, i) => i < n);
}

/** Island decor for the director: the saved pieces (or QA's), and the slot the Garden's Island shelf looks at. */
const decorInput: DecorInput = { placed: [], focus: null };

/** QA overrides (window.__THREE_GAME_TEST_HOOKS__.setState). */
const testState: {
  hour?: number;
  stage?: number;
  env?: string;
  hat?: string | null;
  asleep?: boolean;
  /** b10 (Mallow's house): "sleepInside=1|0" — sleep inside the cottage (or outside) whatever the person chose. */
  sleepInside?: boolean;
  view?: StageView;
  week?: boolean[];
  visitors?: VisitorId[];
  wander?: 'on' | 'off';
  /** Trips: the mailbox flag forced up or down. */
  mailbox?: boolean;
  /** Island decor shown instead of the saved pieces (QA `decor=`). */
  decor?: string[];
  decorFocus?: string | null;
  /** Dated moments forced on (`moment=solstice+fullmoon+newyear`), or all off (`moment=none`). */
  moments?: { solstice: boolean; fullMoon: boolean; newYear: boolean };
  /** Year trees forced: how many, and this year's growth step. */
  grove?: { count: number; step: number };
  /** Care QA: the snack `action=feed` tosses (`snack=dew-drops`), and whether it's a favorite (`snackFav=1`). */
  snack?: SnackId;
  snackFav?: boolean;
  /** Focus batch: working alongside a timer forced on or off (`along=1|0|auto`). */
  focusAlong?: boolean;
  /** b7 together: Mallow mimics this category's task (`together=household`), or nothing (`together=off`). */
  together?: string | null;
  /** b11 looks: the look worn, forced (`look=spring`; `look=auto` follows the person's choice again). */
  look?: FormLook;
} = {};

/**
 * b4 light: the grade's post (grade.ts GRADE_POST, which the director writes each frame) into the post chain. Calm's
 * low stimulation stays softer than any grade (saturation −0.2 from the grade, the glow ×0.62: D-102's −0.14 / 0.35
 * at a neutral grade). Mounted after SceneRoot, so it reads this frame's grade before the composer renders.
 */
function GradeSync({ sat, bloom, lowStim }: { sat: React.RefObject<HueSaturationEffect | null>; bloom: React.RefObject<BloomEffect | null>; lowStim: boolean }) {
  useFrame(() => {
    postApplied.saturation = GRADE_POST.saturation + (lowStim ? LOW_STIM_SATURATION : 0);
    postApplied.bloom = GRADE_POST.bloom * (lowStim ? LOW_STIM_BLOOM : 1);
    if (sat.current) sat.current.saturation = postApplied.saturation;
    if (bloom.current) bloom.current.intensity = postApplied.bloom;
  });
  return null;
}
/** b4 light: the post values GradeSync applied last frame (null without post: Low graphics), for diagnostics. */
const postApplied: { saturation: number | null; bloom: number | null } = { saturation: null, bloom: null };

function SceneRoot({ quality, onReady }: { quality: Quality; onReady: () => void }) {
  const { camera, scene, gl, size } = useThree();
  const controls = useThree((s) => s.controls);
  const director = useMemo(() => {
    const p = useProgress.getState();
    return new WorldDirector(camera as THREE.PerspectiveCamera, p.hatched ? p.stage : 0);
  }, [camera]);
  // touch: the companion's pointer handling, its reactions and their effects (touchBridge.ts)
  const touch = useMemo(() => createTouchBridge(director, camera), [director, camera]);
  useEffect(() => touch.install(), [touch]);
  // (b7 morning) the morning reveal's spots ("Show me on the island" kind `spot`), from the director that is drawn
  useEffect(() => director.morning.install(), [director]);
  useEffect(() => {
    director.controls = (controls as unknown as { target: THREE.Vector3; update: () => void } | null) ?? null;
    // Re-fit next frame so a freshly mounted studio camera aims at this evolution's centre.
    director.refitStudio();
  }, [controls, director]);
  const hour = useRef(12);
  const today = useRef(dateKey(new Date(), useSettings.getState().timeZone, useSettings.getState().dayStartHour));
  const calendarSeason = useRef<Season>('winter');
  const moments = useRef<DatedInput>({ solstice: false, fullMoon: false, grove: [] });
  // (b7 morning) today's island weather, read once a second with the hour
  const weather = useRef<IslandWeather | null>(null);
  const lastInput = useRef<DirectorInput | null>(null);
  const recorded = useRef<{ ids: readonly VisitorId[] | null; day: string }>({ ids: null, day: '' });
  const hourTick = useRef(0);
  const screenTick = useRef(0);
  const fps = useRef({ frames: 0, acc: 0, value: 60 });
  const readyOnce = useRef(false);

  useEffect(() => {
    scene.add(director.root);
    director.onEvent = (e) => {
      if (e.type === 'rig') {
        const key = RIG_SOUNDS[e.name];
        if (key) sound.play(key);
        touch.rigEvent(e.name);
      } else if (e.type === 'cinematic-phase') {
        const st = useStage.getState();
        st.setCinematicPhase(e.phase);
        if (e.phase === 'swap') {
          // a new form is wide awake, even at bedtime (starts the after-wake grace)
          usePet.getState().setAsleep(false);
          sound.play(st.cinematic?.kind === 'hatch' ? 'pet_hatch' : 'evolution_levelup_chime', { force: true });
          haptic('celebrate');
        }
      } else if (e.type === 'woke') {
        usePet.getState().setAsleep(false);
      }
    };
    const offReact = gameEvents.on('pet:react', ({ action }) => director.play(action));
    return () => {
      offReact();
      scene.remove(director.root);
      director.dispose();
    };
  }, [director, scene, touch]);

  useEffect(() => {
    gl.shadowMap.enabled = quality.shadows;
    gl.shadowMap.type = THREE.PCFShadowMap;
    director.root.traverse((o) => {
      const l = o as THREE.DirectionalLight;
      if (l.isDirectionalLight && l.castShadow) {
        l.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
        l.shadow.map?.dispose();
        (l.shadow as unknown as { map: THREE.WebGLRenderTarget | null }).map = null;
      }
    });
    gl.toneMapping = quality.post ? THREE.NoToneMapping : THREE.NeutralToneMapping;
  }, [gl, quality, director]);
  // calm: low stimulation without post-processing (Low graphics) softens the exposure instead of the saturation
  const lowStim = useSettings((s) => s.calm?.lowStim ?? false);
  useEffect(() => {
    gl.toneMappingExposure = lowStim && !quality.post ? 0.9 : 1;
  }, [gl, lowStim, quality.post]);

  // QA hooks + diagnostics (consumed by scripts/inspect-threejs-canvas.mjs)
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__THREE_GAME_DIAGNOSTICS__ = {
      get renderer() {
        return {
          calls: gl.info.render.calls,
          triangles: gl.info.render.triangles,
          geometries: gl.info.memory.geometries,
          textures: gl.info.memory.textures,
          programs: gl.info.programs?.length ?? null,
          pixelRatio: gl.getPixelRatio(),
          fps: Math.round(fps.current.value),
          post: quality.post,
          shadows: quality.shadows,
          shadowMap: quality.shadowSize,
        };
      },
      get vfx() {
        return { activeParticles: director.vfx.activeCount };
      },
      /** calm: low stimulation — whether it's on, and the share of sky particles (motes, fall, rain) drawn. */
      get calm() {
        return { lowStim: director.vfx.lowStim, density: particleDensity() };
      },
      /** The companion's stroll: want, state, spot, position, heading, the clip playing, this place's spots. */
      get wander() {
        return director.wanderInfo();
      },
      /** (opening) The first-run establishing shot or the returning settle: phase, progress, where the camera is. */
      get intro() {
        return director.intro.info(camera);
      },
      /** The companion's silhouette on screen (0..1, y down) and the free band the UI leaves (QA: band fit). */
      petBox: () => ({ ...director.petBox(), band: useStage.getState().band }),
      // ---- b4/home (hook): the phone Home shot in use (cameraFit.ts phoneHomeShot) — distance, turn, companion's spot;
      // and the draw sources inside the camera's view right now (name, kind, shadow caster), for draw-call budgets
      get homeShot() {
        return director.phoneShotInfo();
      },
      inView: () => {
        const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        const out: { name: string; kind: string; cast: boolean }[] = [];
        scene.traverseVisible((o) => {
          const m = o as THREE.Mesh;
          if (!(m.isMesh || (o as THREE.Points).isPoints)) return;
          if (m.frustumCulled && !frustum.intersectsObject(m)) return;
          let named: THREE.Object3D | null = o;
          while (named && !named.name) named = named.parent;
          const wp = o.getWorldPosition(new THREE.Vector3());
          out.push({ name: named?.name || `${(m.material as THREE.Material | undefined)?.type ?? o.type}@${wp.x.toFixed(1)},${wp.y.toFixed(1)},${wp.z.toFixed(1)}`, kind: o.type, cast: o.castShadow });
        });
        return out;
      },
      /**
       * b4 r2 (home) QA: how much of a screen band shows only sky — the share of a grid of points in it (0..1, y down;
       * the camera's free band by default) whose view ray meets nothing solid. The sky dome, clouds, particles and the
       * rest of the atmosphere are see-through; far islets, trees and the island are solid. Also the sky's share of each
       * row, top to bottom. Slow (raycasts): QA only, never called by the app.
       */
      skyShare: (b?: { top: number; bottom: number; left: number; right: number }, cols = 16, rows = 32) => {
        const band = b ?? useStage.getState().band ?? { top: 0, bottom: 1, left: 0, right: 1 };
        const solid: THREE.Object3D[] = [];
        scene.traverseVisible((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh || !m.geometry) return;
          if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
          if ((m.geometry.boundingSphere?.radius ?? 0) > 60) return; // the sky dome
          for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.name === 'atmosphere') return;
          solid.push(o);
        });
        const ray = new THREE.Raycaster();
        const inv = camera.projectionMatrix.clone().invert();
        const near = new THREE.Vector3();
        const far = new THREE.Vector3();
        let sky = 0;
        const perRow: number[] = [];
        for (let j = 0; j < rows; j += 1) {
          let rowSky = 0;
          for (let i = 0; i < cols; i += 1) {
            const x = band.left + ((band.right - band.left) * (i + 0.5)) / cols;
            const y = band.top + ((band.bottom - band.top) * (j + 0.5)) / rows;
            near.set(x * 2 - 1, 1 - y * 2, -1).applyMatrix4(inv).applyMatrix4(camera.matrixWorld);
            far.set(x * 2 - 1, 1 - y * 2, 1).applyMatrix4(inv).applyMatrix4(camera.matrixWorld);
            ray.set(near, far.sub(near).normalize());
            if (ray.intersectObjects(solid, false).length === 0) rowSky += 1;
          }
          sky += rowSky;
          perRow.push(+(rowSky / cols).toFixed(2));
        }
        return { share: +(sky / (cols * rows)).toFixed(3), perRow };
      },
      /**
       * QA: a point on the companion's forehead (between the eyes and the top of the head, on the skin) projected to
       * the screen (0..1, y down) — where its body colour is sampled.
       */
      petForehead: () => {
        const pet = director.pet;
        const y = (pet.faceY + pet.headTop.y) / 2;
        const v = pet.root.localToWorld(new THREE.Vector3(0, y, pet.body.radiusAt(y) * 0.98)).project(camera);
        return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
      },
      /** Where a visitor is right now (world x/z) — QA for the visitors' little outings. */
      visitorAt: (id: VisitorId) => director.visitors.where(id),
      /** Trips: the mailbox flag (up while a story waits) and where the mailbox is on screen (0..1, y down). */
      get mailbox() {
        const m = director.mailbox;
        const v = m.hit.getWorldPosition(new THREE.Vector3()).project(camera);
        return { up: m.state.up, angle: Number(m.state.angle.toFixed(3)), screen: { x: (v.x + 1) / 2, y: (1 - v.y) / 2, z: v.z } };
      },
      /** Island decor: the placed pieces and what stands in this place (world/decor.ts). */
      get decor() {
        return { ...director.decorInfo(), focus: lastInput.current?.decor?.focus ?? null };
      },
      /** Focus batch: working alongside a timer on Home, and the companion's base pose (idle / sleep / focus). */
      get focus() {
        return { along: !!lastInput.current?.focusAlong, base: director.pet.getBase() };
      },
      /** b10 (Mallow's house): whether it sleeps inside this frame (`input.sleepInside`: asleep, and inside was chosen). */
      get sleepInside() {
        return !!lastInput.current?.sleepInside;
      },
      /**
       * b7 together: what the session wants Mallow to mimic (clip, variant, still, amp, pace), the clip playing, how many
       * plays, and the props out now with their triangles and draws (world/mimicProps.ts).
       */
      get together() {
        return { ...director.mimic.info(), playing: director.pet.clip, base: director.pet.getBase() };
      },
      /** Islets (after Prism) and rooted plants: where each is and where it lands on screen (islandsBridge.ts). */
      get islands() {
        return islandsDiagnostics(director, camera);
      },
      /** explore: finds on the island — where each stands, on screen, and the "Show me where" focus (findsBridge.ts). */
      get finds() {
        return findsDiagnostics(camera, lastInput.current?.environment ?? 'env-meadow');
      },
      /** (b7 marks) the island's marks: each one, its look and level on the day shown, the cost, the time-lapse. */
      get marks() {
        return marksDiagnostics(camera, lastInput.current?.environment ?? 'env-meadow');
      },
      /**
       * Seasonal dressing (the season the island wears, null when seasons are off), the dated moments, this week's
       * bed (Mon→Sun) and who is visiting.
       */
      get world() {
        const i = lastInput.current;
        const m = i?.moments;
        return {
          season: i?.season ?? null,
          calendarSeason: calendarSeason.current,
          moments: { solstice: !!m?.solstice, fullMoon: !!m?.fullMoon, grove: (m?.grove ?? []).map((t) => ({ ...t })) },
          week: i?.week ?? [],
          visitors: [...director.visitors.shown],
        };
      },
      /**
       * Care: the toy ball (visible, kind, tilt, spin), the watering can and the snack (id, state, bites, calm, favorite);
       * (b6) each with the view's prop scale it started at (carePropScale: phones grow them).
       */
      get care() {
        return director.care.info();
      },
      /** (b6 care) The tuck-in quilt: its state (off / in / on / out), how far in, fading, the form it fits, triangles. */
      get quilt() {
        return director.quilt.info();
      },
      /**
       * b10 (Mallow's house): inside or not, the phase (out, going-in, inside, coming-out) and why, the door's angle, the
       * windows’ glow, a knock’s dozing door under way, the rig hidden or squished, knocks heard and the last answer.
       */
      get house() {
        return houseDiagnostics(director);
      },
      /**
       * b11 (Mallow's house): the peek inside — open, the roof's lift (0…1) and the lid's pose, the room style, the kept
       * things on the shelf, Mallow drawn and where (bed / shelf / none), the camera, and the room's cost.
       */
      get peek() {
        return peekDiagnostics(director);
      },
      /**
       * b4 light: the grade this frame — the first morning (1 on onboarding, easing to 0 on day one's first Home), the
       * hour shown, its bands, the post (saturation, bloom), lamps, frost, and the key, fill, rim, sky light and fog.
       */
      get grade() {
        return { ...director.gradeInfo(), post: quality.post ? { saturation: +(postApplied.saturation ?? 0).toFixed(3), bloom: +(postApplied.bloom ?? 0).toFixed(3) } : null };
      },
      /**
       * (b7 morning) The island's weather: the day's kind and strength, each kind's weight now (it eases in and out and
       * follows the hour: mist lifts by late morning, a rainbow by day, the night events after dark), the sky's share,
       * the reveal's beat (sky, reaction, the small change) and Mallow's last reaction.
       */
      get weather() {
        return { ...director.weatherInfo(), day: weather.current?.day ?? null };
      },
      /**
       * b11 looks: the look the companion wears now and whether it is still cross-fading; what the person chose (the
       * Wardrobe's Looks), the night look, the Supporter pack, the island's season and the world's night that decided it.
       */
      get look() {
        const pet = usePet.getState();
        return {
          worn: director.pet.formLook,
          fading: director.pet.lookFading,
          forced: testState.look ?? useStage.getState().override?.look ?? null,
          choice: pet.look,
          nightLook: pet.nightLook,
          supporter: selectHasSupporter(useSupporter.getState()),
          season: lastInput.current?.season ?? null,
          night: +director.nightNow.toFixed(3),
        };
      },
      /** b4 light: the Sunshine care moment (active, time, glow) and the face kept clear of falling particles. */
      get sunshine() {
        return director.sunshine.info();
      },
      get faceClear() {
        const f = FACE_CLEAR.value;
        return { x: +f.x.toFixed(3), y: +f.y.toFixed(3), z: +f.z.toFixed(3), r: +f.w.toFixed(3) };
      },
      /** QA: every visible draw source (name, kind, shadow caster) — for draw-call budgeting. */
      drawList: () => {
        const out: { name: string; kind: string; cast: boolean }[] = [];
        scene.traverseVisible((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh || (o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite || (o as THREE.Line).isLine) {
            out.push({ name: o.name || o.parent?.name || '', kind: o.type, cast: o.castShadow });
          }
        });
        return out;
      },
      /**
       * QA (b4 integrate): triangles per visible mesh inside the camera's view this frame (instances counted), and
       * whether it casts a shadow (the shadow pass draws it again) — for the phone triangle budget.
       */
      triList: () => {
        const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        const out: { name: string; tris: number; cast: boolean; inView: boolean }[] = [];
        scene.traverseVisible((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh || !m.geometry) return;
          const g = m.geometry;
          let n = g.index ? g.index.count : (g.attributes.position?.count ?? 0);
          if (Number.isFinite(g.drawRange.count)) n = Math.min(n, g.drawRange.count);
          const inst = (o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh).count : 1;
          const path: string[] = [];
          for (let p: THREE.Object3D | null = o; p && p !== scene && path.length < 3; p = p.parent) if (p.name) path.unshift(p.name);
          out.push({ name: path.join('/') || o.type, tris: Math.floor(n / 3) * inst, cast: o.castShadow, inView: !o.frustumCulled || frustum.intersectsObject(o) });
        });
        return out;
      },
      /** flavor pass (watch): Watch mode — the drift (weight, loop time, pose), the camera, naps, what it's doing. */
      get watch() {
        return { watching: isWatching(), ...director.watchInfo() };
      },
      /** world (batch 4): the material kit — the toon ramp's lean (props, lawn), the ink width, whether the ramp applied. */
      get kit() {
        // (b4 r2: the face fade — meshes that can fade, how many wear their twin now, twins compiled ahead)
        return { toon: KIT.uKitToon.value, toonGround: KIT.uKitToonGround.value, ink: KIT.uKitInkW.value, ramp: KIT_RAMP_OK, fade: { on: KIT.uKitFaceK.value, ...director.faceFade.info() } };
      },
      /** touch: the last gesture recognized on the companion, and whether a finger holds it now (touchBridge.ts). */
      get touch() {
        return touch.info();
      },
      /**
       * moment batch: the tiny-step moment (stepMoment.ts) — its time, clip, mode, glance and pops — and how far the
       * companion faces away from the camera right now (`yaw`, degrees; 0 = straight at you); (b4 r2) the moment's
       * plant on screen now (`plant.share`: its height as a share of the screen's, the pop included).
       */
      get step() {
        const P = director.pet.root.position;
        const c = camera.position;
        const off = Math.atan2(Math.sin(director.pet.getHeading() - Math.atan2(c.x - P.x, c.z - P.z)), Math.cos(director.pet.getHeading() - Math.atan2(c.x - P.x, c.z - P.z)));
        return { ...director.step.info(), yaw: +Math.abs((off * 180) / Math.PI).toFixed(1), plant: director.step.measure(director) };
      },
      /** touch: where the companion's body is on screen right now (centre 0..1, y down; radius in CSS px). */
      petScreen: () => touch.petScreen(),
      /** QA: where a world point lands on screen (0..1, y down; z > 1 = behind the camera). */
      project: (x: number, y: number, z: number) => {
        const v = new THREE.Vector3(x, y, z).project(camera);
        return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, z: v.z };
      },
    };
    w.__THREE_GAME_TEST_HOOKS__ = {
      /** Reseed the companion's strolls (deterministic QA). */
      seed: (n: number) => {
        director.seedStrolls(Number(n) || 1);
        return true;
      },
      /** Trips: the same as a tap on the island mailbox (opens a waiting story, or wiggles). */
      tapMailbox: () => tapMailbox(),
      /**
       * e.g. "view=home;stage=3;hour=19.5;env=env-meadow;hat=hat-straw;action=celebrate;asleep=0"
       * World features: "season=spring|summer|autumn|winter|off|auto" (also drives the shop's seasonal shelf; off = the
       * plain island), "date=2027-01-02|auto" (the day for everything seasonal), "moment=solstice+fullmoon+newyear|none|auto"
       * (the solstice's lanterns, a full moon, this year's seed), "grove=0..3;sapling=1..12|auto" (year trees: how many,
       * this year's growth step), "bed=1010100|3|auto", "visitors=frog+owl+bunny|none|auto" (`+` between ids).
       * Strolls: "wander=on|off|auto" (on also strolls before the first-run tour and in the Studio), "walkTo=pond"
       * (a spot id or its start: pond, flowers, path, door, week-bed, mailbox, bench, greet-bunny, piece-0, home),
       * "wanderSeed=42".
       * Trips: "mailbox=up|down|auto" (the mailbox flag). Focus batch: "along=1|0|auto" (working alongside a timer).
       * b7 together: "together=<category>|off|auto" (Mallow does a small version of a task of that category: hydration,
       * household, creative…; screenshots of every clip without a session), "mimicK=<0..1>|play" (each play held there).
       * Island decor: "decor=bench-swing,lantern-star,bed-tulip,paint-sage,decor-birdbath,frame-meadow" (commas or `+`;
       * "none" = nothing placed, "auto" = the saved pieces), "decorFocus=bench|lantern|bed|paint|decor-birdbath|none".
       * Islands (islandsBridge.ts): "islets=0…6|auto", "isletReveal=<slot>", "isletSlots=x:z:top:r/…",
       * "plants=<n>|<n>:bloom|<n>:rooted|auto", "plantGrow=<spot>".
       * Touch (touchBridge.ts): "gesture=spin-left|spin-right|jump|squish|dizzy|giggle|hug|boop|content|boing".
       * Watch mode (flavor pass): "watch=on|off" (the real mode: the interface hides), "watchT=<seconds into the drift's
       * loop>|play" (stills), "nap=on|off|auto", "potterSeed=<n>", "watchLine=now" (its next line, now).
       * (b7 morning) Weather: "weather=clear|mist|rain|rainbow|snow|shooting-stars|aurora|auto". A QA still is
       * reproducible: once these hooks have pinned the world (any key but `weather` alone), the weather is clear unless
       * `weather=` names a kind, and the morning reveal stands down unless asked for (`__TC_MOMENTS__.morning()`).
       * b11 looks: "look=classic|spring|summer|autumn|winter|night|auto" (the look worn, whatever was chosen; auto follows it).
       */
      setState: (spec: string) => {
        if (spec.split(/[;,]/).some((part) => (part.split('=')[0] ?? '').trim() && (part.split('=')[0] ?? '').trim() !== 'weather')) pinWeather(true);
        // (the decor list may use commas, so it is read before the rest is split)
        const decor = /(?:^|;)\s*decor\s*=\s*([^;]*)/.exec(spec);
        if (decor) {
          const v = decor[1]!.trim();
          testState.decor = !v || v === 'auto' ? undefined : v === 'none' ? [] : v.split(/[,+\s]+/).filter(Boolean);
          spec = spec.replace(decor[0], '');
        }
        for (const part of spec.split(/[;,]/)) {
          const [k, v] = part.split('=').map((x) => x?.trim());
          if (!k) continue;
          if (islandsQa(director, k, v, prefersReducedMotion(useSettings.getState().motion))) continue;
          // explore: "finds=<n>|all|auto", "findStage=0…3", "findGrow" (findsBridge.ts)
          if (findsQa(k, v, prefersReducedMotion(useSettings.getState().motion))) continue;
          // (b7 marks) "marks=<days>[:<look>+…]|year|none|auto", "marksDay=<YYYY-MM-DD>|auto" (marksBridge.ts)
          if (marksQa(k, v)) continue;
          // b10 (Mallow's house): "house=in|out" (a visit now, or out again), "knock" (as if the cottage were tapped)
          if (houseQa(director, k, v)) continue;
          // b11 (Mallow's house): "peek=1|0" (look inside, or close), "room=<id>|auto" (a room style shown)
          if (peekQa(k, v)) continue;
          if (touch.qa(k, v)) continue;
          if (k === 'hour') testState.hour = Number(v);
          if (k === 'stage') testState.stage = Number(v);
          if (k === 'env') testState.env = v;
          if (k === 'hat') testState.hat = v === 'none' ? null : (v ?? null);
          if (k === 'asleep') testState.asleep = v === '1';
          if (k === 'sleepInside') testState.sleepInside = v === '1';
          if (k === 'view') testState.view = v as StageView;
          if (k === 'action') director.play(v as PetAction);
          // care: "snack=berry;snackFav=1;action=feed" tosses that snack and plays the eat clip (nibble when calm)
          if (k === 'snack') testState.snack = isSnackId(v) ? v : undefined;
          if (k === 'snackFav') testState.snackFav = v === '1';
          if (k === 'action' && v === 'feed') {
            const calm = prefersReducedMotion(useSettings.getState().motion);
            cueSnack({ snack: testState.snack ?? 'berry', favorite: !!testState.snackFav, found: !!testState.snackFav, calm });
            director.play(calm ? 'nibble' : 'eat');
          }
          if (k === 'evolve') useStage.getState().startCinematic('evolve', Number(v) - 1, Number(v));
          if (k === 'season') setSeasonOverride(parseSeasonOverride(v));
          if (k === 'date') setSeasonDayOverride(dayKey(v));
          if (k === 'moment') {
            const on = (v ?? '').split('+');
            testState.moments = !v || v === 'auto' ? undefined : { solstice: on.includes('solstice'), fullMoon: on.includes('fullmoon'), newYear: on.includes('newyear') };
          }
          if (k === 'grove') testState.grove = !v || v === 'auto' ? undefined : { count: Math.max(0, Math.min(3, Number(v) || 0)), step: testState.grove?.step ?? TREE_STEPS };
          if (k === 'sapling') testState.grove = !v || v === 'auto' ? undefined : { count: testState.grove?.count ?? 1, step: Math.max(1, Math.min(TREE_STEPS, Number(v) || 1)) };
          if (k === 'bed') testState.week = !v || v === 'auto' ? undefined : parseWeek(v);
          if (k === 'wander') testState.wander = v === 'on' || v === 'off' ? v : undefined;
          // (b10: the house's dice too, so a QA stroll's knock at the door goes the same way every run)
          if (k === 'wanderSeed') director.seedStrolls(Number(v) || 1);
          if (k === 'decorFocus') testState.decorFocus = !v || v === 'auto' ? undefined : v === 'none' ? null : v;
          // (b10: a scripted walk: its knock at the door never turns into a visit)
          if (k === 'walkTo' && v) director.walkTo(v);
          // (opening) "intro=replay|hold|0..1|off": the first-run establishing shot, on the onboarding view
          if (k === 'intro') director.intro.qa(v);
          if (k === 'mailbox') testState.mailbox = v === 'up' ? true : v === 'down' ? false : undefined;
          if (k === 'along') testState.focusAlong = v === '1' ? true : v === '0' ? false : undefined;
          if (k === 'together') testState.together = !v || v === 'auto' ? undefined : v === 'off' || v === 'none' ? null : v;
          if (k === 'mimicK') director.mimic.hold = !v || v === 'play' ? null : Math.max(0, Math.min(0.999, Number(v) || 0));
          // b4 light: "firstLight=on|off|auto" — the first morning forced on or off (auto: onboarding shows it)
          if (k === 'firstLight') director.forceFirstLight(v);
          // flavor pass (watch): Watch mode itself, the drift held at a moment, a nap, the pottering's seed
          if (k === 'watch') setWatching(v === 'on' || v === '1');
          if (k === 'watchT') director.watchCam.hold(!v || v === 'play' ? null : Number(v));
          if (k === 'nap') director.watchPotter.force(v === 'on' || v === '1' ? true : v === 'off' || v === '0' ? false : null);
          if (k === 'potterSeed') director.watchPotter.seed(Number(v) || 1);
          if (k === 'watchLine') window.dispatchEvent(new Event(WATCH_LINE_EVENT));
          // world (batch 4): "ink=0|1" hides or shows every world outline; "toon=<0..1>" sets the props' ramp lean
          if (k === 'ink') KIT.uKitInkW.value = v === '0' ? 0 : 1;
          if (k === 'toon') KIT.uKitToon.value = v === 'auto' || v === undefined ? KIT_TOON_DEFAULT : Math.max(0, Math.min(1, Number(v) || 0));
          // world (b4 r2): "fade=0|1" turns the face fade off or on (props in front of the companion's face dither away)
          if (k === 'fade') director.faceFade.setEnabled(v !== '0');
          // world (b4 r2): the leaf clusters' ramp lean ("leafToon=<0..1>"; "auto" restores)
          if (k === 'leafToon') KIT.uKitToonLeaf.value = v === 'auto' || v === undefined ? KIT_LEAF_DEFAULTS.toon : Math.max(0, Math.min(1, Number(v) || 0));
          // world (b4 r2): "faceAt=x:y:z:r" tests the fade against a face placed anywhere ("faceAt=" the companion's)
          if (k === 'faceAt') director.faceFade.setOverride(v ? v.split(/[:/\s]+/).map(Number) : null);
          if (k === 'visitors') {
            testState.visitors = !v || v === 'auto' ? undefined : v === 'none' ? [] : (v.split('+').filter((x) => (VISITOR_IDS as readonly string[]).includes(x)) as VisitorId[]);
          }
          // (b7 morning) the weather: a kind, or `auto` (the schedule; clear while the world is pinned)
          if (k === 'weather') setWeatherOverride(isWeatherKind(v) ? v : null);
          // b11 looks: the look worn, forced (or `auto`)
          if (k === 'look') testState.look = (FORM_LOOKS as readonly string[]).includes(v ?? '') ? (v as FormLook) : undefined;
        }
        return true;
      },
      clear: () => {
        for (const k of Object.keys(testState)) delete (testState as Record<string, unknown>)[k];
        setSeasonOverride(null);
        // (b7 morning) the weather follows the schedule again
        setWeatherOverride(null);
        pinWeather(false);
        clearIslandsQa();
        clearFindsQa(); // explore
        clearMarksQa(); // (b7 marks)
        clearPeekQa(); // b11 (Mallow's house)
        setSeasonDayOverride(null);
        // flavor pass (watch)
        director.watchCam.hold(null);
        director.watchPotter.force(null);
        // world (batch 4)
        KIT.uKitInkW.value = 1;
        KIT.uKitToon.value = KIT_TOON_DEFAULT;
        director.faceFade.setEnabled(true); // world (b4 r2)
        KIT.uKitToonLeaf.value = KIT_LEAF_DEFAULTS.toon;
        director.faceFade.setOverride(null);
        director.mimic.hold = null; // b7 together
      },
    };
    return () => {
      delete w.__THREE_GAME_TEST_HOOKS__;
      delete w.__THREE_GAME_DIAGNOSTICS__;
    };
  }, [gl, director, quality, touch]);

  // Look-at: the companion follows the pointer / finger.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const v = director.petScreen();
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -((e.clientY / window.innerHeight) * 2 - 1);
      director.pet.setLook((nx - v.x) * 1.4, (ny - v.y) * 1.2);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [director]);

  useEffect(() => {
    gl.info.autoReset = false;
  }, [gl]);

  // b10 (Mallow's house): every knock (a tap on the cottage, the app's Knock button, QA) gets the world's answer
  useEffect(() => bindHouse(director), [director]);

  useFrame((_s, dtRaw) => {
    gl.info.reset();
    const dt = Math.min(dtRaw, 0.1);
    const stage = useStage.getState();
    for (const a of stage.drain()) director.play(a);
    const settings = useSettings.getState();
    hourTick.current -= dt;
    if (hourTick.current <= 0) {
      hourTick.current = 1;
      const now = new Date();
      hour.current = localHour(now, settings.timeZone);
      today.current = dateKey(now, settings.timeZone, settings.dayStartHour);
      // seasons and dated moments (a QA date or moment can force them): the season, the longest night, a full
      // moon (now, wherever you are), this year's trees
      const day = seasonalDay(now);
      calendarSeason.current = seasonFor(day, settings.timeZone);
      const forced = testState.moments;
      const trees = useSeasons.getState().trees;
      const grove = testState.grove ? qaGrove(testState.grove.count, testState.grove.step, day) : forced?.newYear && !trees.some((t) => t.year === Number(day.slice(0, 4))) ? groveOn([...trees, { year: Number(day.slice(0, 4)), planted: day }], day) : groveOn(trees, day);
      moments.current = {
        solstice: forced ? forced.solstice : solsticeKey(day, hemisphereForTimeZone(settings.timeZone)) !== null,
        fullMoon: forced ? forced.fullMoon : fullMoonAt(now.getTime()) !== null,
        grove,
      };
      // (b7 morning) today's island weather (worked out once a day; QA can force a kind)
      weather.current = weatherToday(now);
    }
    const progress = useProgress.getState();
    const pet = usePet.getState();
    const override = stage.override ?? {};
    const completions = completionCount(useHabits.getState().completions);
    const shownHour = testState.hour ?? override.hour ?? hour.current;
    const input: DirectorInput = {
      view: testState.view ?? stage.view,
      hour: shownHour,
      environment: testState.env ?? override.environment ?? pet.environment,
      stage: testState.stage ?? override.stage ?? (progress.hatched ? progress.stage : 0),
      hat: testState.hat !== undefined ? testState.hat : override.hat !== undefined ? override.hat : pet.equippedHat,
      asleep: testState.asleep ?? override.asleep ?? companionAsleep(pet, settings, shownHour, Date.now()),
      // b10 (Mallow's house): where it sleeps (rules/house.ts; filled in below, once `asleep` is known)
      sleepInside: false,
      // Hatching is the first tiny step, so it plants the first bloom too.
      bloom: 36 + (completions + (progress.hatched ? 1 : 0)) * 2,
      reduced: prefersReducedMotion(settings.motion),
      aspect: size.width / Math.max(1, size.height),
      viewH: size.height,
      cinematic: stage.cinematic,
      hatchProgress: stage.hatchProgress,
      band: stage.band,
      cameraHint: stage.cameraHint,
      onboardingProgress: stage.onboardingProgress,
      hatchBreath: stage.hatchBreath,
      week: testState.week ?? weekFor(progress.showedUpDays, today.current),
      visitors: testState.visitors ?? visitorsFor(today.current),
      season: islandSeason(calendarSeason.current, useSeasons.getState().island),
      moments: moments.current,
      // strolls wait for the first-run tour (it spotlights the companion where it stands)
      roam: useProfile.getState().tutorialDone,
      wander: testState.wander ?? null,
      preview: override.stage !== undefined,
      // trips: a story waiting in the mailbox
      mailboxFlag: testState.mailbox ?? useExpeditions.getState().stories.length > 0,
      decor: decorInput,
      islands: islandsInput(),
      // calm: Calm mode's low stimulation (features/calm)
      lowStim: settings.calm?.lowStim ?? false,
      // focus batch: a focus timer running (not paused) while Home shows: the companion works alongside
      focusAlong: testState.focusAlong ?? focusRunning(),
      // b7 together: a "Do it together" session: Mallow does a small version of the task (filled in below)
      together: null,
      // flavor pass (watch): Watch mode (features/watch)
      watching: isWatching(),
      // b7 energy: today's energy is low: Mallow takes it slow (pet/slowDay.ts)
      lowEnergy: energyOn(today.current) === 'low',
      // (b7 morning) today's island weather
      weather: weather.current,
    };
    // b11 looks: the look worn — QA's or the studio's, or what rules/looks.ts `lookNow` makes of the person's choice, the
    // night look (the world's night, last frame), the island's season and the Supporter pack (classic without it)
    input.look =
      testState.look ??
      override.look ??
      lookNow({ choice: pet.look, nightLook: pet.nightLook, season: input.season ?? null, night: director.nightNow, supporter: selectHasSupporter(useSupporter.getState()) });
    // b10 (Mallow's house): it sleeps inside when the person chose it (Settings / the tuck-in's question: settingsStore
    // `sleepPlace`; outside until chosen), or as QA's `sleepInside=1|0` says
    input.sleepInside = testState.sleepInside !== undefined ? input.asleep && testState.sleepInside : sleepsInside(input.asleep, settings.sleepPlace);
    // b7 together (after the rest of the input: it reads the view, the stage and whether it sleeps)
    input.together = togetherFor(
      testState.together,
      input.view,
      !!input.watching,
      input.roam === false,
      input.asleep,
      input.reduced,
      !!input.lowStim,
      energyOn(today.current) === 'low',
      input.stage,
    );
    // (one reused object: no allocation per frame)
    decorInput.placed = testState.decor ?? pet.decor;
    decorInput.focus = testState.decorFocus !== undefined ? testState.decorFocus : useDecorFocus.getState().focus;
    lastInput.current = input;
    // First visits for the Visitor book: once a visitor has actually been on the island (home / garden).
    const seen = input.visitors!;
    if (!testState.visitors && progress.hatched && (input.view === 'home' || input.view === 'garden') && (seen !== recorded.current.ids || today.current !== recorded.current.day)) {
      recorded.current = { ids: seen, day: today.current };
      useVisitors.getState().recordVisits(seen, today.current);
    }
    if (stage.renderedStage !== input.stage) useStage.setState({ renderedStage: input.stage });
    // (b4 r2, light) the hour the world shows — while the first morning or its ease shows (onboarding, day one's first
    // Home), the eased hour, so the greeting ("Good morning" … "Good evening") matches the sky (it said "Good evening"
    // under a morning sky); otherwise the clock's hour, exactly as before (the smoothed hour only creeps toward it)
    const worldHour = director.firstLightActive && director.shownHour >= 0 ? director.shownHour : input.hour;
    if (stage.renderedHour === null || Math.abs(stage.renderedHour - worldHour) > 0.25) useStage.setState({ renderedHour: worldHour });
    director.setOrbit(input.view === 'studio');
    director.setViewport(size.height * gl.getPixelRatio());
    director.update(dt, input);
    houseFrame(director); // b10 (Mallow's house): useStage.inside
    // home (b4 r3): whether the tiny step's moment is playing, for the open Today sheet, which rests at its peek until
    // the moment is over (features/home/sheetRest.ts); published only when it changes
    if (stage.stepping !== director.step.active) useStage.setState({ stepping: director.step.active });
    // whether the first-run opening shot still plays, for the welcome-back offers, which wait until it has landed
    // (features/safety/openingClear.ts); published only when it changes
    const opening = director.intro.playing;
    if (stage.opening !== opening) useStage.setState({ opening });
    director.faceFade.warm(gl, scene, camera); // world (b4 r2): the face fade's twins compile ahead of their first use
    director.care.warm(gl, scene, camera, [director.quilt.mesh.material as THREE.Material, director.mimic.material]); // (b6 care) the props' programs, ahead (b7: the mimic props')
    findsFrame(director, dt, input); // explore: finds on the island
    marksFrame(director, dt, input); // (b7 marks) every step's mark, and the monthly time-lapse
    peekFrame(director, camera, input); // b11 (Mallow's house): a peek inside
    // flavor pass (watch): what the companion is doing while watched (Watch mode's lines follow it)
    setWatchDoing(input.watching ? director.watchDoing() : null);
    touch.update(dt, input.reduced);
    pollIslandMoments(director);

    screenTick.current -= dt;
    if (screenTick.current <= 0) {
      // (thought bubbles keep up with it while it strolls)
      screenTick.current = director.wander.frame.atHome ? 0.1 : 1 / 30;
      const p = director.petScreen();
      const prev = stage.petScreen;
      const next = { x: (p.x + 1) / 2, y: (1 - p.y) / 2, visible: p.z < 1 };
      if (Math.abs(prev.x - next.x) > 0.004 || Math.abs(prev.y - next.y) > 0.004 || prev.visible !== next.visible) {
        useStage.setState({ petScreen: next });
      }
    }
    const f = fps.current;
    f.frames += 1;
    f.acc += dtRaw;
    if (f.acc >= 1) {
      f.value = f.frames / f.acc;
      f.frames = 0;
      f.acc = 0;
    }
    if (!readyOnce.current) {
      readyOnce.current = true;
      onReady();
    }
  });

  // trips: a tap on the island mailbox on Home opens a waiting story; with nothing waiting it just wiggles.
  function tapMailbox(): boolean {
    const st = useStage.getState();
    if (st.view !== 'home' || st.cinematic) return false;
    haptic('light');
    if (openMailbox()) return true;
    director.mailbox.wiggle(prefersReducedMotion(useSettings.getState().motion));
    return false;
  }
  const onMailboxTap = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    tapMailbox();
  };

  return (
    <>
      {/* touch: gestures start only on the companion; the capture keeps the rest of the drag (touchBridge.ts) */}
      <primitive object={director.hitTarget} onPointerDown={touch.down} onPointerMove={touch.move} onPointerUp={touch.up} />
      <primitive object={director.mailbox.hit} onPointerDown={onMailboxTap} />
      <primitive object={plantTapsFor(director).group} onPointerDown={plantTapsFor(director).down} />
      <primitive object={cottageTapsFor(director).group} onPointerDown={cottageTapsFor(director).down} />
    </>
  );
}

export default function WorldCanvas() {
  const view = useStage((s) => s.view);
  // (opening) while the splash covers the canvas it appears at once, so the splash's hand-off reveals the world itself,
  // never a canvas still fading in over the flat sky
  const splashUp = useStage((s) => s.splashUp);
  const graphics = useSettings((s) => s.graphics);
  // calm: low stimulation — a modest desaturation and a softer glow in the post chain
  const lowStim = useSettings((s) => s.calm?.lowStim ?? false);
  // b4 light: the grade drives the post chain each frame (GradeSync)
  const satRef = useRef<HueSaturationEffect>(null);
  const bloomRef = useRef<BloomEffect>(null);
  const [ready, setReady] = useState(false);
  const [dprScale, setDprScale] = useState(1);
  const quality = useMemo(() => resolveQuality(graphics), [graphics]);
  const visible = view !== 'hidden';
  const dpr: [number, number] = [quality.dpr[0], Math.max(1, quality.dpr[1] * dprScale)];

  useEffect(() => {
    useStage.setState({ ready });
  }, [ready]);

  return (
    <div
      className={clsx(
        'fixed inset-0 z-0 transition-opacity',
        splashUp ? 'duration-0' : 'duration-700',
        visible && ready ? 'opacity-100' : 'pointer-events-none opacity-0',
      )}
      data-testid="world-canvas"
      aria-hidden="true"
      // touch: a swipe that starts on the companion is a gesture, never a browser pan or pull-to-refresh (Home, Garden
      // and onboarding never scroll the page through the world); pinch-zoom still works, and a long press is a hug, not
      // a callout. Focus's page can scroll on a short phone, so there the browser keeps its pans.
      style={{
        background: 'linear-gradient(180deg,#bfe3f7 0%,#fff1dc 60%,#f6d9c8 100%)',
        touchAction: view === 'focus' ? 'auto' : 'pinch-zoom',
        WebkitTouchCallout: 'none',
        userSelect: 'none',
      }}
    >
      <Canvas
        frameloop={visible ? 'always' : 'never'}
        dpr={dpr}
        shadows={quality.shadows}
        gl={{ antialias: !quality.post, powerPreference: 'high-performance', alpha: false, stencil: false }}
        camera={{ fov: 30, near: 0.1, far: 200, position: [0, 1.6, 5.4] }}
        onCreated={({ gl }) => {
          gl.toneMapping = quality.post ? THREE.NoToneMapping : THREE.NeutralToneMapping;
          gl.outputColorSpace = THREE.SRGBColorSpace;
        }}
      >
        {graphics === 'auto' && (
          <PerformanceMonitor
            onDecline={() => setDprScale((s) => Math.max(0.6, s - 0.15))}
            onIncline={() => setDprScale((s) => Math.min(1, s + 0.1))}
          />
        )}
        <SceneRoot quality={quality} onReady={() => setReady(true)} />
        {quality.post && <GradeSync sat={satRef} bloom={bloomRef} lowStim={lowStim} />}
        {/* (b4 r3, arc: the studio may step back to 26, so a tall form fits above the evolution's card on a phone) */}
        {view === 'studio' && <OrbitControls makeDefault target={[0, 0.66, 0]} enablePan={false} minDistance={2.2} maxDistance={26} maxPolarAngle={Math.PI * 0.62} />}
        {quality.post && (
          <EffectComposer multisampling={quality.msaa} enableNormalPass={false}>
            <Bloom ref={bloomRef} mipmapBlur intensity={lowStim ? 0.35 : 0.55} luminanceThreshold={0.9} luminanceSmoothing={0.15} radius={0.7} />
            <HueSaturation ref={satRef} saturation={lowStim ? -0.14 : 0.06} />
            <Vignette offset={0.3} darkness={0.36} />
            <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
