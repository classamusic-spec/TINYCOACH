/**
 * Touch: what a gesture does (rules/touch.ts), the pat it may count as (the pat cooldown still holds), the trick book
 * (`tc.tricks.v1`), Mallow's lines and the first-find toast (game/services/touch.ts), and the reaction clips' poses
 * (game/pet/touchClips.ts: they start and end at rest, never pop, and a release continues the held pose exactly).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let calm = true;
vi.mock('@/features/home/moments/calm', () => ({ calmNow: () => calm }));

import { gameEvents } from '@/game/core/events';
import { CARE } from '@/game/rules/care';
import { earnsBond, recordCare, emptyBond } from '@/game/rules/bond';
import {
  discoverTrick,
  emptyTricks,
  gentleClip,
  gesturePats,
  planTouch,
  reactionFor,
  TOUCH_CLIPS,
  TOUCH_REACTIONS,
  TRICK_IDS,
  TRICKS,
  trickCount,
  trickOf,
  type TouchGestureKind,
  type TouchMoment,
} from '@/game/rules/touch';
import { createTouchRig, CARRY_S, hugPose, pullPose, TOUCH_ACTIONS, TOUCH_STYLE, touchCarry, touchHold } from '@/game/pet/touchClips';
import type { Pose } from '@/game/pet/PetRig';
import { fewerSurprises, gesturePat, lowStim, murmur, noteTrick, resetTouchMoments, sayTouchLine } from '@/game/services/touch';
import { TOUCH_LINES } from '@/features/home/lines/touch';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { useToasts } from '@/design-system/feedback';
import { usePet } from '@/stores/petStore';
import { useSettings } from '@/stores/settingsStore';
import { normalizeTricks, TRICKS_PERSIST, TRICKS_STORE_KEY, useTricks } from '@/stores/trickStore';
import { knownStoreKeys, persistSpecFor, trialLoad, TrialLoadError } from '@/stores/persistRegistry';
import { syncedStoreKeys } from '@/stores/crossTab';
import { deleteAllLocalData } from '@/features/settings/dataTools';

const AWAKE: TouchMoment = { stage: 1, hatched: true, asleep: false, view: 'home', preview: false, gentle: false };

describe('what a gesture does', () => {
  it('every gesture asks for its reaction, finds its trick, may count as a pat and may bring a line', () => {
    const cases: [TouchGestureKind, -1 | 1, string, string][] = [
      ['flick', -1, 'spin-left', 'spin'],
      ['flick', 1, 'spin-right', 'spin'],
      ['swipe-up', 1, 'jump', 'jump'],
      ['swipe-down', 1, 'squish', 'squish'],
      ['circle', 1, 'dizzy', 'dizzy'],
      ['rub', 1, 'giggle', 'giggle'],
      ['long-press', 1, 'hug', 'hug'],
      ['double-tap', 1, 'boop', 'boop'],
      ['stroke', -1, 'content', 'content'],
      ['pull', 1, 'boing', 'boing'],
    ];
    for (const [kind, dir, clip, trick] of cases) {
      expect(planTouch(kind, dir, AWAKE), kind).toEqual({ kind: 'react', clip, reaction: clip, trick, care: true, line: trick });
    }
    expect(TOUCH_REACTIONS.map((r) => trickOf(r)).filter((t, i, a) => a.indexOf(t) === i)).toEqual([...TRICK_IDS]);
  });

  it('a tap is always the tap it was (pat, wake or a breath on the hatch step)', () => {
    for (const m of [AWAKE, { ...AWAKE, asleep: true }, { ...AWAKE, stage: 0, hatched: false }, { ...AWAKE, view: 'studio' }]) {
      expect(planTouch('tap', 1, m)).toEqual({ kind: 'tap' });
    }
    expect(reactionFor('tap', 1)).toBeNull();
  });

  it('the seed only wobbles (or rolls), with nothing counted; a double tap on it is two taps', () => {
    const seed = { ...AWAKE, stage: 0, hatched: false, view: 'onboarding' };
    for (const k of ['flick', 'swipe-up', 'circle', 'rub', 'long-press', 'pull'] as const) {
      expect(planTouch(k, 1, seed)).toEqual({ kind: 'react', clip: 'wobble', reaction: null, trick: null, care: false, line: null });
    }
    expect(planTouch('double-tap', 1, seed)).toEqual({ kind: 'tap' });
  });

  it('asleep: a sleepy stir and a mumble (only a tap wakes it); a double tap is two taps', () => {
    const asleep = { ...AWAKE, asleep: true };
    expect(planTouch('flick', 1, asleep)).toEqual({ kind: 'react', clip: 'sleepy', reaction: null, trick: null, care: false, line: 'sleepy' });
    expect(planTouch('long-press', 1, asleep)).toMatchObject({ clip: 'sleepy', care: false });
    expect(planTouch('double-tap', 1, asleep)).toEqual({ kind: 'tap' });
  });

  it('reduced motion or low stimulation: a gentle nod, slow blink or lean (still found, still a pat)', () => {
    const gentle = { ...AWAKE, gentle: true };
    expect(planTouch('flick', 1, gentle)).toMatchObject({ clip: 'nod', reaction: 'spin-right', trick: 'spin', care: true });
    expect(planTouch('rub', 1, gentle)).toMatchObject({ clip: 'slow-blink', trick: 'giggle' });
    expect(planTouch('long-press', 1, gentle)).toMatchObject({ clip: 'lean', trick: 'hug' });
    for (const r of TOUCH_REACTIONS) expect(['nod', 'slow-blink', 'lean']).toContain(gentleClip(r));
  });

  it('the Studio keeps its drags for orbiting the camera; a preview reacts but counts nothing', () => {
    const studio = { ...AWAKE, view: 'studio' };
    for (const k of ['flick', 'swipe-up', 'circle', 'rub', 'long-press', 'stroke', 'pull'] as const) expect(planTouch(k, 1, studio)).toBeNull();
    expect(planTouch('double-tap', 1, studio)).toEqual({ kind: 'tap' });
    expect(planTouch('swipe-up', 1, { ...AWAKE, view: 'garden', preview: true })).toMatchObject({ clip: 'jump', trick: null, care: false });
  });
});

describe('the pat cooldown still holds', () => {
  const MIN = 60_000;
  let off: () => void;
  const seen: string[] = [];
  beforeEach(() => {
    seen.length = 0;
    off = gameEvents.on('care:done', (e) => seen.push(`${e.action}:${e.rewarded}`));
    usePet.setState({ lastCare: {}, careCount: 0, joy: 3, joyUpdatedAt: 0 });
  });
  afterEach(() => off());

  it('a gesture counts as the pat at most once per the pat cooldown (10 minutes)', () => {
    expect(CARE.pat.cooldownMinutes).toBe(10);
    const t0 = Date.parse('2026-12-03T10:00:00Z');
    expect(gesturePats(undefined, t0)).toBe(true);
    expect(gesturePats(t0, t0 + 9 * MIN)).toBe(false);
    expect(gesturePats(t0, t0 + 10 * MIN)).toBe(true);
    // a flurry of spins, squishes and boops: care once
    const counted = [0, 1, 2, 3, 5, 8].map((m) => gesturePat(t0 + m * MIN));
    expect(counted).toEqual([true, false, false, false, false, false]);
    expect(seen).toEqual(['pat:true']);
    expect(usePet.getState().careCount).toBe(1);
    expect(usePet.getState().lastCare.pat).toBe(t0);
    // ten minutes on, once more
    expect(gesturePat(t0 + 10 * MIN)).toBe(true);
    expect(seen).toHaveLength(2);
  });

  it('a tap that just patted leaves no pat for the gestures that follow, and the bond grows once', () => {
    const t0 = Date.parse('2026-12-03T10:00:00Z');
    // the tap (as it always has): care('pat') + care:done
    usePet.getState().care('pat', t0);
    let bond = recordCare(emptyBond(), 'pat', true, t0).next;
    expect(bond.points).toBe(1);
    // a double tap's boop and a spin a minute later: no second pat
    expect(gesturePat(t0 + 20_000)).toBe(false);
    expect(gesturePat(t0 + MIN)).toBe(false);
    // and even a care:done inside the cooldown would not grow the bond again
    expect(earnsBond(bond.lastAt.pat, 'pat', true, t0 + MIN)).toBe(false);
    bond = recordCare(bond, 'pat', true, t0 + 11 * MIN).next;
    expect(bond.points).toBe(2);
  });
});

describe('the trick book (tc.tricks.v1)', () => {
  beforeEach(() => useTricks.getState().reset());

  it('each trick once, with the day it was first found; nine in all', () => {
    let d = emptyTricks();
    d = discoverTrick(d, 'spin', '2026-12-01', 1);
    const again = discoverTrick(d, 'spin', '2026-12-03', 2);
    expect(again).toBe(d);
    d = discoverTrick(d, 'hug', '2026-12-03', 3);
    expect(d.found).toEqual([
      { id: 'spin', day: '2026-12-01', at: 1 },
      { id: 'hug', day: '2026-12-03', at: 3 },
    ]);
    expect(trickCount(d)).toEqual({ found: 2, total: 9 });
    expect(Object.keys(TRICKS)).toEqual([...TRICK_IDS]);
  });

  it('the store keeps the first day, saves under its key and refuses a bad day', () => {
    expect(useTricks.getState().discover('jump', '2026-12-02', 5)).toBe(true);
    expect(useTricks.getState().discover('jump', '2026-12-03', 6)).toBe(false);
    expect(useTricks.getState().discover('squish', 'not-a-day')).toBe(false);
    expect(useTricks.getState().found).toEqual([{ id: 'jump', day: '2026-12-02', at: 5 }]);
    const saved = JSON.parse(localStorage.getItem(TRICKS_STORE_KEY)!);
    expect(saved).toEqual({ state: { found: [{ id: 'jump', day: '2026-12-02', at: 5 }] }, version: 1 });
  });

  it('any saved shape becomes a well-formed book: known tricks only, each once, real days', () => {
    expect(normalizeTricks(null)).toEqual({ found: [] });
    expect(normalizeTricks({ found: 'x' })).toEqual({ found: [] });
    expect(
      normalizeTricks({
        found: [
          { id: 'spin', day: '2026-12-01', at: 10 },
          { id: 'spin', day: '2026-12-02', at: 11 },
          { id: 'fly', day: '2026-12-02', at: 12 },
          { id: 'hug', day: '2026-02-30', at: 13 },
          { id: 'boop', day: '2026-12-03', at: -4 },
          'boing',
        ],
        extra: true,
      }),
    ).toEqual({ found: [{ id: 'spin', day: '2026-12-01', at: 10 }, { id: 'boop', day: '2026-12-03', at: 0 }] });
  });

  it('is a known saved store: backups trial-load it, other tabs read it back, and erasing removes it', () => {
    expect(knownStoreKeys()).toContain(TRICKS_STORE_KEY);
    expect(persistSpecFor(TRICKS_STORE_KEY)).toBe(TRICKS_PERSIST);
    expect(syncedStoreKeys()).toContain(TRICKS_STORE_KEY);
    expect(trialLoad(TRICKS_STORE_KEY, JSON.stringify({ state: { found: [{ id: 'dizzy', day: '2026-12-03', at: 1 }] }, version: 1 }))).toEqual({
      found: [{ id: 'dizzy', day: '2026-12-03', at: 1 }],
    });
    expect(() => trialLoad(TRICKS_STORE_KEY, '{nope')).toThrow(TrialLoadError);
    expect(() => trialLoad(TRICKS_STORE_KEY, JSON.stringify({ state: { found: [] }, version: 2 }))).toThrow(TrialLoadError);
    useTricks.getState().discover('boing', '2026-12-03');
    expect(localStorage.getItem(TRICKS_STORE_KEY)).not.toBeNull();
    deleteAllLocalData(localStorage, null);
    expect(localStorage.getItem(TRICKS_STORE_KEY)).toBeNull();
  });
});

describe('lines and the first-find toast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
    calm = true;
    resetTouchMoments();
    useTricks.getState().reset();
    useToasts.getState().clear();
    usePetLineStore.setState({ text: null, ambient: false, sleepTalk: false });
    useSettings.setState({ calm: undefined } as never);
  });
  afterEach(() => {
    resetTouchMoments();
    vi.useRealTimers();
  });

  it('about one gesture in three brings a line', () => {
    expect(sayTouchLine('jump', () => 0.9)).toBe(false);
    expect(usePetLineStore.getState().text).toBeNull();
    expect(sayTouchLine('jump', () => 0.1)).toBe(true);
    expect(TOUCH_LINES.jump).toContain(usePetLineStore.getState().text);
    expect(usePetLineStore.getState().ambient).toBe(false);
  });

  it('never cuts off another line: it waits for it to end, or lets go', () => {
    usePetLineStore.getState().say('A visitor came by!');
    sayTouchLine('giggle', () => 0.1);
    expect(usePetLineStore.getState().text).toBe('A visitor came by!');
    vi.advanceTimersByTime(1000);
    expect(usePetLineStore.getState().text).toBe('A visitor came by!');
    // the visitor's line hides after 4.2 s; the giggle had waited up to 2.5 s and let go
    vi.advanceTimersByTime(4000);
    expect(usePetLineStore.getState().text).toBeNull();
    // ambient chatter doesn't hold it up
    usePetLineStore.getState().say('Hmm, clouds.', undefined, true);
    sayTouchLine('giggle', () => 0.1);
    expect(TOUCH_LINES.giggle).toContain(usePetLineStore.getState().text);
  });

  it('asleep: a sleepy mumble that shows even though it sleeps, at most one every 8 s', () => {
    expect(murmur(() => 0)).toBe(true);
    expect(TOUCH_LINES.sleepy).toContain(usePetLineStore.getState().text);
    expect(usePetLineStore.getState().sleepTalk).toBe(true);
    expect(murmur(() => 0)).toBe(false);
    vi.advanceTimersByTime(8100);
    expect(murmur(() => 0)).toBe(true);
    // the next ordinary line is no sleep talk
    vi.advanceTimersByTime(5000);
    usePetLineStore.getState().say('Good morning!');
    expect(usePetLineStore.getState().sleepTalk).toBe(false);
  });

  it('a first find: kept with its day, then a small toast once Home is calm', () => {
    expect(noteTrick('spin')).toBe(true);
    expect(useTricks.getState().found.map((f) => f.day)).toEqual(['2026-12-03']);
    expect(useToasts.getState().toasts).toHaveLength(0);
    vi.advanceTimersByTime(1200);
    expect(useToasts.getState().toasts.map((t) => t.title)).toEqual(['New way to play: Spin!']);
    // found again: nothing new
    useToasts.getState().clear();
    expect(noteTrick('spin')).toBe(false);
    vi.advanceTimersByTime(2000);
    expect(useToasts.getState().toasts).toHaveLength(0);
  });

  it('waits its turn: never over a dialog, a story, a cinematic or another toast', () => {
    calm = false;
    noteTrick('jump');
    vi.advanceTimersByTime(5000);
    expect(useToasts.getState().toasts).toHaveLength(0);
    calm = true;
    useToasts.getState().push({ title: 'Something else' });
    vi.advanceTimersByTime(1000);
    expect(useToasts.getState().toasts.map((t) => t.title)).toEqual(['Something else']);
    useToasts.getState().clear();
    vi.advanceTimersByTime(1000);
    expect(useToasts.getState().toasts.map((t) => t.title)).toEqual(['New way to play: Big jump!']);
  });

  it('with Calm’s fewer surprises: no toast, it simply appears in the book', () => {
    useSettings.setState({ calm: { lowStim: false, fewerSurprises: true } } as never);
    expect(fewerSurprises()).toBe(true);
    expect(lowStim()).toBe(false);
    expect(noteTrick('hug')).toBe(true);
    vi.advanceTimersByTime(3000);
    expect(useToasts.getState().toasts).toHaveLength(0);
    expect(useTricks.getState().found.map((f) => f.id)).toEqual(['hug']);
  });
});

describe('the reaction clips', () => {
  const rest = (): Pose => ({
    hop: 0, sx: 1, sy: 1, tiltX: 0, tiltZ: 0, yaw: 0, offsetX: 0, armL: 0, armR: 0, armFwd: 0, perk: 0,
    eyes: 'open', mouth: 'smile', mouthScale: 1, blush: 0.9, lookX: 0, lookY: 0, glow: 0, float: 0, swell: 1, cheeks: 0,
  });
  const NUM = ['hop', 'sx', 'sy', 'tiltX', 'tiltZ', 'armL', 'armR', 'armFwd', 'perk', 'float'] as const;
  const wrap = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
  const plain = () => Object.assign(TOUCH_STYLE, { turns: 2, dir: 1, bounce: 1, size: 1.25, after: '', pullX: 0, pullY: 0, stretch: 0, hold: 0, amp: 1 });
  beforeEach(plain);

  it('one per touch clip, each 0.8–1.6 s', () => {
    expect(Object.keys(TOUCH_ACTIONS).sort()).toEqual([...TOUCH_CLIPS].sort());
    for (const turns of [1, 2, 3, 4]) {
      TOUCH_STYLE.turns = turns;
      for (const [name, def] of Object.entries(TOUCH_ACTIONS)) {
        expect(def.duration, `${name} ${turns}`).toBeGreaterThanOrEqual(0.8);
        expect(def.duration, `${name} ${turns}`).toBeLessThanOrEqual(1.6);
      }
    }
  });

  it('start and end at rest (a spin ends on whole turns), never a NaN, and never pop between frames', () => {
    // (plain arithmetic per frame and one assertion per clip and style: a frame-by-frame expect() is far too slow)
    const limit = (key: (typeof NUM)[number]) => (key === 'armL' || key === 'armR' || key === 'perk' ? 0.3 : key === 'hop' || key === 'float' ? 0.06 : 0.1);
    const problems: string[] = [];
    for (const turns of [1, 2, 3, 4]) {
      for (const bounce of [1, 1.3]) {
        for (const after of ['', 'spin-right', 'squish']) {
          plain();
          Object.assign(TOUCH_STYLE, { turns, bounce, after });
          for (const [name, def] of Object.entries(TOUCH_ACTIONS)) {
            const d = def.duration;
            const label = `${name} (turns ${turns}, bounce ${bounce}, after '${after}')`;
            const at = (k: number) => {
              const p = rest();
              def.apply(k, k * d, p, d);
              return p;
            };
            // (the rig's last frame runs a little past the clip's length: s > d at k = 1 must be just as safe)
            const overshoot = rest();
            def.apply(1, d * 1.08 + 0.03, overshoot, d);
            for (const key of NUM) if (!Number.isFinite(overshoot[key])) problems.push(`${label} ${key} is not a number past the end`);
            if (!Number.isFinite(overshoot.yaw) || !Number.isFinite(overshoot.lookX) || !Number.isFinite(overshoot.lookY)) problems.push(`${label} yaw/look not a number past the end`);
            for (const k of [0, 1]) {
              const p = at(k);
              if (Math.abs(p.hop) + Math.abs(p.float) >= 0.012) problems.push(`${label} hop at k=${k}`);
              if (Math.abs(p.sy - 1) >= 0.03) problems.push(`${label} sy at k=${k}`);
              if (Math.abs(p.tiltX) + Math.abs(p.tiltZ) >= 0.03) problems.push(`${label} tilt at k=${k}`);
              if (Math.abs(wrap(p.yaw)) >= 0.02) problems.push(`${label} yaw at k=${k}`);
              if (Math.abs(p.armL) + Math.abs(p.armR) + Math.abs(p.armFwd) >= 0.1) problems.push(`${label} arms at k=${k}`);
              if (Math.abs(p.perk) >= 0.15) problems.push(`${label} perk at k=${k}`);
            }
            let prev = at(0);
            const steps = Math.ceil(d * 120);
            for (let i = 1; i <= steps; i += 1) {
              const p = at(i / steps);
              if (!Number.isFinite(p.yaw) || !Number.isFinite(p.lookX) || !Number.isFinite(p.lookY) || !Number.isFinite(p.glow) || !Number.isFinite(p.mouthScale)) problems.push(`${label} yaw/look/glow/mouth not a number`);
              for (const key of NUM) {
                if (!Number.isFinite(p[key])) problems.push(`${label} ${key} is not a number`);
                else if (Math.abs(p[key] - prev[key]) >= limit(key)) problems.push(`${label} ${key} pops at k=${(i / steps).toFixed(3)}`);
              }
              // (a four-turn spin is fast, about 45 rad/s at its quickest; a pop would jump much further)
              if (Math.abs(wrap(p.yaw - prev.yaw)) >= 0.45) problems.push(`${label} yaw pops at k=${(i / steps).toFixed(3)}`);
              prev = p;
            }
          }
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('a faster flick spins more: 1–4 whole turns', () => {
    for (const turns of [1, 2, 3, 4]) {
      plain();
      TOUCH_STYLE.turns = turns;
      const def = TOUCH_ACTIONS['spin-right'];
      const p = rest();
      def.apply(0.62, 0.62 * def.duration - 1e-6, p, def.duration);
      expect(p.yaw / (Math.PI * 2)).toBeCloseTo(turns, 1);
      const q = rest();
      TOUCH_ACTIONS['spin-left'].apply(0.62, 0.62 * def.duration - 1e-6, q, def.duration);
      expect(q.yaw).toBeCloseTo(-p.yaw, 3);
    }
  });

  it('letting go of a hug or a pull continues the held pose exactly (no pop)', () => {
    Object.assign(TOUCH_STYLE, { hold: 0.8, pullX: 0.4, pullY: -0.2, amp: 1 });
    const hug = rest();
    TOUCH_ACTIONS.hug.apply(0, 0, hug, TOUCH_ACTIONS.hug.duration);
    const held = rest();
    hugPose(held, 0.4, -0.2, 0.8, 1);
    for (const key of NUM) expect(hug[key], `hug ${key}`).toBeCloseTo(held[key], 6);

    plain();
    Object.assign(TOUCH_STYLE, { stretch: 0.7, pullX: 0.5, pullY: 0.3, amp: 1 });
    const boing = rest();
    TOUCH_ACTIONS.boing.apply(0, 0, boing, TOUCH_ACTIONS.boing.duration);
    const pulled = rest();
    pullPose(pulled, 0.5, 0.3, 0.7, 1);
    for (const key of NUM) expect(boing[key], `boing ${key}`).toBeCloseTo(pulled[key], 6);
  });

  it('the held pose eases in toward the finger (smaller with reduced motion)', () => {
    const r = createTouchRig();
    Object.assign(r, { tx: 0.6, ty: 0.2, ts: 0.8, th: 0 });
    let p = rest();
    for (let i = 0; i < 90; i += 1) {
      p = rest();
      touchHold(p, r, 1 / 60, false);
    }
    const want = rest();
    pullPose(want, 0.6, 0.2, 0.8, 1);
    expect(p.tiltZ).toBeCloseTo(want.tiltZ, 3);
    expect(p.sy).toBeCloseTo(want.sy, 3);
    const calmPose = rest();
    touchHold(calmPose, r, 1 / 60, true);
    expect(Math.abs(calmPose.tiltZ)).toBeLessThan(Math.abs(p.tiltZ) * 0.5);
  });

  it('a safety net: a pose channel that is not a number rests instead of poisoning the rig', () => {
    const p = rest();
    Object.assign(p, { tiltZ: Number.NaN, yaw: Number.POSITIVE_INFINITY, lookX: Number.NaN, sy: Number.NaN, glow: Number.NaN });
    touchHold(p, createTouchRig(), 1 / 60, false);
    expect([p.tiltZ, p.yaw, p.lookX, p.sy, p.glow]).toEqual([0, 0, 0, 1, 0]);
  });

  it('a reaction that cuts in eases over from where the body was, the short way round', () => {
    const obj = () => ({ position: { x: 0, y: 0 }, scale: { x: 1, y: 1, z: 1 }, rotation: { x: 0, y: 0, z: 0 } });
    const [hop, squash, body, yaw, armL, armR] = [obj(), obj(), obj(), obj(), obj(), obj()];
    const r = createTouchRig();
    // last frame: mid-spin (three turns and a bit), squashed, tilted
    yaw.rotation.y = Math.PI * 6 + 0.3;
    squash.scale.y = 0.6;
    body.rotation.z = 0.2;
    const call = () => touchCarry(r, 1 / 60, hop as never, squash as never, body as never, yaw as never, armL as never, armR as never);
    call();
    // a new reaction starts from rest
    r.carry = 1;
    const frames: number[] = [];
    for (let i = 0; i < Math.ceil(CARRY_S * 60) + 2; i += 1) {
      yaw.rotation.y = 0;
      squash.scale.y = 1;
      body.rotation.z = 0;
      call();
      frames.push(squash.scale.y);
      // never unwinds three turns: it stays within the last frame's angle
      expect(Math.abs(yaw.rotation.y)).toBeLessThanOrEqual(0.3 + 1e-9);
    }
    expect(frames[0]).toBeCloseTo(0.6, 6);
    expect(frames.at(-1)).toBeCloseTo(1, 6);
    for (let i = 1; i < frames.length; i += 1) expect(frames[i]!).toBeGreaterThanOrEqual(frames[i - 1]! - 1e-9);
    expect(r.carry).toBe(0);
  });
});
