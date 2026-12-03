/**
 * b4 r4 (home): a check from the open Today sheet makes way for the tiny step's moment for every input, and the moment
 * waits until the sheet has rested — the controller (features/home/sheetRest.ts), the stage store's hold
 * (scene/stageStore.ts `stepHold`), the moment (scene/stepMoment.ts) and the sequencer (moments/sequence.ts) — with
 * fewer bounces while celebrations are queued, and where "make way" rests the sheet and where its list goes.
 */
import * as THREE from 'three';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router';
import { cleanup, render, screen } from '@testing-library/react';
import { Sheet, useDialogPlace } from '@/design-system';
import { TuckNoteOffer } from '@/features/memories/TuckNoteOffer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HOLD_MAX_MS, QUEUE_GAP_MS, QUEUE_MAX_MS, SETTLE_MS, WAY_GAP, focusRow, focusScroll, wayScroll, wayTop, type SheetGeo } from '@/features/home/sheetRest';
import { STEP_HOLD_MS, stepHeld, useStage } from '@/game/scene/stageStore';
import { StepMoment } from '@/game/scene/stepMoment';
import { GLAD_CLIPS } from '@/game/pet/stepClips';
import { WanderBrain } from '@/game/pet/wander';
import { buildWalkMap } from '@/game/world/walkMap';
import { gaitFor } from '@/game/pet/gait';
import { PlantLayer } from '@/game/world/rooted';
import type { VfxSystem } from '@/game/vfx/VfxSystem';
import type { WorldDirector } from '@/game/scene/WorldDirector';
import { GAP_MS, STEP_BEAT_MS, STEP_LONGEST_MS, celebrationQuiet, noteStep } from '@/features/home/moments/sequence';
import { GEO, STEP_MS, rig } from './sheetRestRig';

const NOW = new Date('2026-12-09T15:00:00Z');

/* ------------------------------------------------------------------ the controller */

describe('sheetRest (b4 r4): every input makes way, and the moment waits for the sheet', () => {
  beforeEach(() => vi.useFakeTimers({ now: NOW, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'requestAnimationFrame', 'cancelAnimationFrame'] }));
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('a check in the open sheet holds the moment at once (inside its click), and lets it go once the sheet has rested', () => {
    const r = rig();
    r.tapCheck();
    expect(r.holds).toEqual([true]); // (before habitService's `pet:react` starts the moment)
    vi.advanceTimersByTime(SETTLE_MS + 100);
    expect(r.calls).toEqual([{ rest: 'peek', fade: false }]);
    expect(r.holds).toEqual([true]); // (moving: still held)
    r.ctl.rested();
    expect(r.holds).toEqual([true, false]);
    expect(r.ctl.info()).toMatchObject({ phase: 'resting', held: false });
    r.ctl.stop();
  });

  it('the hold never lasts past HOLD_MAX_MS (a finger kept on the sheet), and stop() lets it go too', () => {
    const r = rig();
    r.tapCheck();
    r.finger();
    vi.advanceTimersByTime(HOLD_MAX_MS - 100);
    expect(r.holds).toEqual([true]);
    vi.advanceTimersByTime(200);
    expect(r.holds).toEqual([true, false]);
    r.ctl.stop();
    const s = rig();
    s.keyCheck();
    s.ctl.stop(); // (Home leaving mid-hold)
    expect(s.holds).toEqual([true, false]);
  });

  it('the moment’s beat counts from the release: it comes back a beat after the sheet rested, not after the check', () => {
    const r = rig();
    r.tapCheck();
    vi.advanceTimersByTime(SETTLE_MS + 100 + 700); // (Calm's slower ease)
    r.ctl.rested();
    expect(r.ctl.info().momentLeft).toBe(STEP_MS);
    vi.advanceTimersByTime(STEP_MS - 100);
    expect(r.calls).toHaveLength(1);
    vi.advanceTimersByTime(QUEUE_GAP_MS + 300);
    expect(r.last()).toBe(null);
    r.ctl.stop();
  });

  it('the keyboard: where "make way" rests is known a frame after the check (the camera frames Mallow above it while the sheet still covers the island), then it moves there after the row’s own mark', () => {
    const r = rig();
    r.keyCheck();
    expect(r.ways).toEqual([]);
    vi.advanceTimersByTime(20);
    expect(r.ways).toEqual([GEO.vh / 2]); // (about half the screen: this layout leaves room for the row and for the moment)
    vi.advanceTimersByTime(SETTLE_MS);
    expect(r.calls).toEqual([{ rest: 'way', fade: false }]);
    expect(r.ways.at(-1)).toBe(GEO.vh / 2);
    r.ctl.rested();
    expect(r.holds).toEqual([true, false]);
    r.ctl.stop();
  });

  it('fewer bounces: a toast between two cards keeps it down, and the time a card, a dialog or a toast shows doesn’t count toward QUEUE_MAX_MS', () => {
    const r = rig();
    r.tapCheck();
    vi.advanceTimersByTime(SETTLE_MS + 100);
    r.ctl.rested();
    r.state.next = true; // (the day's bag in line)
    vi.advanceTimersByTime(STEP_MS + 1000);
    r.state.toast = true; // (a level-up first: its turn, as long as it likes)
    vi.advanceTimersByTime(QUEUE_MAX_MS);
    r.state.toast = false;
    vi.advanceTimersByTime(2000);
    expect(r.calls).toHaveLength(1); // (still down: the bag is next)
    r.state.card = true;
    r.ctl.card(true); // (already resting at its peek: no move)
    r.state.next = false;
    vi.advanceTimersByTime(4000);
    expect(r.calls).toHaveLength(1);
    r.state.card = false;
    r.ctl.card(false);
    vi.advanceTimersByTime(QUEUE_GAP_MS + 300);
    expect(r.calls).toEqual([
      { rest: 'peek', fade: false },
      { rest: null, fade: false },
    ]); // down once, up once
    r.ctl.stop();
  });

  it('the person reopens it during the queue: it stays open for that queue (a card that comes doesn’t rest it); after the queue the card rule is back', () => {
    const r = rig();
    r.tapCheck();
    vi.advanceTimersByTime(SETTLE_MS + 100);
    r.ctl.rested();
    vi.advanceTimersByTime(500);
    r.ctl.cancel(true); // (a tap on the handle or the peek)
    expect(r.ctl.info().kept).toBe(true);
    r.state.card = true;
    r.state.modal = true;
    r.ctl.card(true);
    vi.advanceTimersByTime(3000);
    expect(r.calls).toHaveLength(1); // (no rest under that card)
    r.state.card = false;
    r.state.modal = false;
    r.ctl.card(false);
    vi.advanceTimersByTime(STEP_MS + QUEUE_GAP_MS + 300);
    expect(r.ctl.info().phase).toBe('idle'); // the queue is over
    r.state.card = true;
    r.ctl.card(true); // (a later card over the open sheet: it rests under it again)
    expect(r.last()).toBe('peek');
    r.ctl.stop();
  });

  it('a new check in a sheet kept open makes way again, for its own moment', () => {
    const r = rig();
    r.tapCheck();
    vi.advanceTimersByTime(SETTLE_MS + 100);
    r.ctl.rested();
    r.ctl.cancel(true);
    r.tapCheck('other');
    expect(r.holds).toEqual([true, false, true]);
    vi.advanceTimersByTime(SETTLE_MS + 100);
    expect(r.last()).toBe('peek');
    r.ctl.stop();
  });

  it('a card closes and gives keyboard focus back to a row in the sheet resting under it: the sheet makes way, so the row shows', () => {
    const r = rig();
    r.keyCheck();
    vi.advanceTimersByTime(SETTLE_MS + 100);
    r.ctl.rested();
    r.state.card = true;
    r.state.modal = true;
    r.ctl.card(true); // (the bag's card: it rests at its peek under it)
    expect(r.last()).toBe('peek');
    r.ctl.rested();
    const b = document.getElementById('check')!;
    b.focus(); // (the card gives focus back as it closes)
    vi.spyOn(b, 'matches').mockImplementation((sel: string) => sel === ':focus-visible');
    r.state.card = false;
    r.state.modal = false;
    r.ctl.card(false);
    expect(r.last()).toBe('way');
    expect(document.activeElement).toBe(b);
    r.ctl.stop();
  });

  it('keyboard focus in a sheet resting at its peek makes way (focus untouched); a card over "make way" rests it at its peek', () => {
    const r = rig();
    r.tapCheck();
    vi.advanceTimersByTime(SETTLE_MS + 100);
    r.ctl.rested();
    const b = document.getElementById('other')!;
    b.focus();
    r.state.input = 'keyboard';
    r.ctl.focus();
    expect(r.last()).toBe('way');
    expect(document.activeElement).toBe(b);
    r.ctl.rested();
    r.state.card = true;
    r.ctl.card(true);
    expect(r.last()).toBe('peek');
    expect(r.ways.at(-1)).toBe(null); // (the camera's band: the card's, no longer "make way")
    r.ctl.stop();
  });
});

/* ------------------------------------------------------------------ the stage store's hold */

describe('the stage store’s hold (b4 r4)', () => {
  beforeEach(() => vi.useFakeTimers({ now: NOW }));
  afterEach(() => {
    useStage.setState({ stepHold: 0, stepping: false });
    vi.useRealTimers();
  });

  it('stepHeld(): from `stepHold`, STEP_HOLD_MS at most (the same as the controller’s HOLD_MAX_MS)', () => {
    expect(STEP_HOLD_MS).toBe(HOLD_MAX_MS);
    expect(stepHeld()).toBe(false);
    useStage.setState({ stepHold: Date.now() });
    expect(stepHeld()).toBe(true);
    vi.advanceTimersByTime(STEP_HOLD_MS - 10);
    expect(stepHeld()).toBe(true);
    vi.advanceTimersByTime(20);
    expect(stepHeld()).toBe(false);
    useStage.setState({ stepHold: 0 });
    expect(stepHeld()).toBe(false);
  });
});

/* ------------------------------------------------------------------ the moment waits */

describe('the tiny step’s moment waits for the hold (scene/stepMoment.ts, b4 r4)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['performance', 'Date'] });
    vi.setSystemTime(NOW);
    useStage.setState({ view: 'home', stepHold: 0 });
  });
  afterEach(() => {
    useStage.setState({ stepHold: 0 });
    vi.useRealTimers();
  });

  /** A stand-in director (as moment-step.test.ts): a real brain and plant layer, a rig that records what it plays. */
  function stepRig() {
    const played: string[] = [];
    const g = gaitFor(2);
    const brain = new WanderBrain(buildWalkMap({ env: 'env-meadow', body: g.body, crown: g.crown }), 2, 5);
    const vfx = { burst: () => undefined, emit: () => undefined } as unknown as VfxSystem;
    const layer = new PlantLayer(vfx);
    layer.set([{ habitId: 'h1', name: 'Morning walk', species: 'birch', spot: 0, stage: 'seedling' }], 'env-meadow', [], false);
    const pet = { root: { position: new THREE.Vector3() }, height: 1, getBase: () => 'idle', play: (a: string) => void played.push(a) };
    const d = { pet, wander: brain, islands: { plants: layer }, vfx } as unknown as WorldDirector;
    const camera = new THREE.PerspectiveCamera(30, 390 / 664, 0.1, 200);
    camera.position.set(0, 2.6, 9);
    camera.lookAt(0, 0.6, 0);
    camera.updateMatrixWorld();
    const grew: string[] = [];
    const m = new StepMoment(camera, { release: () => undefined, grew: (id) => void grew.push(id) });
    const cam = { band: { top: 0.2, bottom: 0.48, left: 0, right: 1 }, portrait: true, fov: 30, aspect: 390 / 664, follow: new THREE.Vector3(), pet: pet.root.position, petHeight: 1, petRadius: 0.4, obstacles: [] };
    const target = new THREE.Vector3();
    const offset = new THREE.Vector3();
    const run = (s: number) => {
      for (let t = 0; t < s - 1e-6; t += 1 / 30) {
        vi.advanceTimersByTime(1000 / 30);
        brain.update(1 / 30, { want: 'roam', busy: false, faceHeading: 0, night: 0 });
        m.update(1 / 30, d, { view: 'home', reduced: false, lowStim: false });
        target.set(0, 0.6, 0);
        offset.set(0, 2, 8.4);
        m.shapeCamera(1 / 30, cam, target, offset, 0.5, 0.36);
        layer.update(1 / 30, 0, false);
      }
    };
    return { m, d, played, grew, run };
  }
  const home = { band: { top: 0.2, bottom: 0.48, left: 0, right: 1 }, portrait: true, tour: false, reduced: false, lowStim: false };
  const beatOpts = { reduced: false, lowStim: false, view: 'home', watching: false, cinematic: false };

  it('held: no reaction, no clock and no glance until the sheet has rested; then the glad beat, and the plant grows 1.55 s later', () => {
    const r = stepRig();
    useStage.setState({ stepHold: Date.now() });
    r.m.beat(r.d, beatOpts);
    r.m.plant(r.d, 'h1', false, home);
    expect(r.m.active).toBe(true); // (it counts as playing: the sequencer and the sheet wait for it)
    r.run(1.0);
    expect(r.played).toEqual([]);
    expect(r.m.info()).toMatchObject({ t: 0, held: true, glance: 0 });
    expect(r.grew).toEqual([]);
    useStage.setState({ stepHold: 0 }); // (Home: the sheet has rested)
    r.run(1 / 30);
    expect(GLAD_CLIPS).toContain(r.played[0]);
    expect(r.m.info().held).toBe(false);
    r.run(1.4);
    expect(r.grew).toEqual([]);
    r.run(0.25);
    expect(r.grew).toEqual(['h1']);
    expect(r.m.info().glances).toBe(1);
  });

  it('a hold nobody lets go ends by itself after STEP_HOLD_MS; and without a hold the beat plays at once, as before', () => {
    const r = stepRig();
    useStage.setState({ stepHold: Date.now() });
    r.m.beat(r.d, beatOpts);
    r.run(STEP_HOLD_MS / 1000 - 0.1);
    expect(r.played).toEqual([]);
    r.run(0.2);
    expect(r.played).toHaveLength(1);
    const s = stepRig();
    useStage.setState({ stepHold: 0 });
    s.m.beat(s.d, beatOpts);
    expect(GLAD_CLIPS).toContain(s.played[0]);
  });
});

/* ------------------------------------------------------------------ the sequencer waits for the moment's real end */

describe('one celebration at a time: the moment held, then playing (moments/sequence.ts, b4 r4)', () => {
  beforeEach(() => vi.useFakeTimers({ now: NOW }));
  afterEach(() => {
    useStage.setState({ stepHold: 0, stepping: false });
    vi.useRealTimers();
  });

  it('nothing lands while the moment is held or plays past its beat; the gap counts from its real end', () => {
    noteStep();
    useStage.setState({ stepHold: Date.now(), stepping: true });
    vi.advanceTimersByTime(1400);
    useStage.setState({ stepHold: 0 }); // (the sheet has rested: the moment plays)
    vi.advanceTimersByTime(STEP_BEAT_MS);
    expect(celebrationQuiet()).toBe(false); // (past the beat, still playing)
    useStage.setState({ stepping: false });
    vi.advanceTimersByTime(GAP_MS - 300);
    expect(celebrationQuiet()).toBe(false);
    vi.advanceTimersByTime(600);
    expect(celebrationQuiet()).toBe(true);
  });

  it('a moment the world never finishes holds celebrations up STEP_LONGEST_MS after its check at most', () => {
    noteStep();
    useStage.setState({ stepping: true });
    vi.advanceTimersByTime(STEP_LONGEST_MS + GAP_MS + 500);
    expect(celebrationQuiet()).toBe(true);
  });
});

/* ------------------------------------------------------------------ where "make way" rests, where the list goes */

describe('"make way": where it rests and where its list goes (b4 r4)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  /**
   * A laid-out sheet (jsdom has no layout: the boxes are given): the sheet's top, the list 28 px under it, its sticky
   * header, one row (on screen at `row`), the list's scroll, and maybe a toast resting above the nav.
   */
  function layout(o: { sheetTop: number; head: number; rowH: number; row: number; scroll: number; toastH?: number; vh?: number }) {
    document.body.innerHTML =
      '<section id="sheet"><div id="tc-today-scroll"><div><header class="today-head"></header><ul><li id="row"><button id="b">Uncheck</button></li></ul></div></div></section>' +
      (o.toastH ? '<div data-toast id="toast"></div>' : '');
    const box = (el: Element, top: number, h = 40) => Object.defineProperty(el, 'getBoundingClientRect', { value: () => ({ top, bottom: top + h, left: 0, right: 390, width: 390, height: h }) });
    const sheet = document.getElementById('sheet')!;
    const list = document.getElementById('tc-today-scroll')!;
    const row = document.getElementById('row')!;
    box(sheet, o.sheetTop, 664 - o.sheetTop);
    box(list, o.sheetTop + 28, 664 - o.sheetTop - 28);
    Object.defineProperty(document.querySelector('.today-head')!, 'offsetHeight', { value: o.head });
    Object.defineProperty(row, 'offsetHeight', { value: o.rowH });
    // (restingTop: the row's offset in the sheet with the list's scroll taken out, plus the sheet's own top)
    Object.defineProperty(row, 'offsetParent', { value: sheet });
    Object.defineProperty(row, 'offsetTop', { value: o.row - o.sheetTop + o.scroll });
    Object.defineProperty(sheet, 'offsetParent', { value: null });
    Object.defineProperty(sheet, 'offsetTop', { value: o.sheetTop });
    Object.defineProperty(list, 'scrollTop', { value: o.scroll, writable: true });
    Object.defineProperty(list, 'scrollHeight', { value: 2000 });
    Object.defineProperty(list, 'clientHeight', { value: 664 - o.sheetTop - 28 });
    if (o.toastH) {
      const t = document.getElementById('toast')!;
      box(t, 600, o.toastH); // (still entering, below where it rests)
      Object.defineProperty(t, 'offsetHeight', { value: o.toastH });
    }
    return { sheet, list, row, button: document.getElementById('b')! };
  }
  const g = (o: Partial<SheetGeo> = {}): SheetGeo => ({ ...GEO, ...o });

  it('about half the screen when the row and the moment both have room; with the step’s toast showing, just above where it rests', () => {
    let l = layout({ sheetTop: 72, head: 84, rowH: 64, row: 455, scroll: 100 });
    expect(wayTop(l.sheet, l.row, g())).toBe(332); // (50 % of 664)
    l = layout({ sheetTop: 72, head: 84, rowH: 64, row: 455, scroll: 100, toastH: 68 });
    // the row (64) under the header (84) and the list's inset (28), above the toast's resting top (588 − 12 − 68) less gaps
    expect(wayTop(l.sheet, l.row, g())).toBe(588 - 12 - 68 - WAY_GAP - 64 - 84 - 28 - WAY_GAP);
    // a tall phone: half its height
    l = layout({ sheetTop: 72, head: 84, rowH: 64, row: 455, scroll: 100, toastH: 68 });
    expect(wayTop(l.sheet, l.row, g({ vh: 844, navTop: 768, laneBottom: 166, restTop: 657 }))).toBe(422);
  });

  it('the largest text on a short phone: the focused row wins over the island’s room; never above the open sheet nor below its peek', () => {
    const l = layout({ sheetTop: 72, head: 110, rowH: 80, row: 455, scroll: 100, toastH: 85 });
    const top = wayTop(l.sheet, l.row, g());
    expect(top).toBe(588 - 12 - 85 - WAY_GAP - 80 - 110 - 28 - WAY_GAP);
    expect(top).toBeLessThan(332);
    expect(wayTop(l.sheet, l.row, g({ openTop: 300 }))).toBe(300);
    expect(wayTop(l.sheet, null, g({ restTop: 200, openTop: 72 }))).toBe(200);
  });

  it('its list: the row comes to rest just under the header, so it stays where it is on screen while the sheet’s top slides past it', () => {
    const l = layout({ sheetTop: 72, head: 84, rowH: 64, row: 455, scroll: 100 });
    const to = 316;
    const s = wayScroll(l.sheet, l.row, to);
    // where the row ends up once the sheet's top is at `to` with that scroll: right under the header
    expect(455 + (to - 72) - (s - 100)).toBe(to + 28 + 84 + WAY_GAP);
    expect(wayScroll(l.sheet, null, to)).toBe(100); // (no row: the list stays where it is)
  });

  it('coming back: the list returns exactly to where it was kept, nudged only if the focused row would be hidden (nearest edge)', () => {
    // resting at 316 with the row under the header; the kept place was 100
    let l = layout({ sheetTop: 316, head: 84, rowH: 64, row: 436, scroll: 363 });
    l.button.focus();
    expect(focusScroll(l.sheet, 72, 100, g())).toBe(100); // (back where it was: the row at 455, in view)
    // focus moved to a row lower down while it rested: back to the kept place, but no further than keeps it in view
    l = layout({ sheetTop: 316, head: 84, rowH: 64, row: 560, scroll: 363 });
    l.button.focus();
    const s = focusScroll(l.sheet, 72, 100, g());
    expect(560 + (72 - 316) - (s - 363)).toBe(588 - WAY_GAP - 64); // (its bottom at the nav's edge, less the gap)
    // no focus in the list: the kept place as it is
    l = layout({ sheetTop: 316, head: 84, rowH: 64, row: 560, scroll: 363 });
    expect(focusScroll(l.sheet, 72, 100, g())).toBe(100);
  });

  it('the row is the Today row around the control (or the control itself when its row is open and tall)', () => {
    const l = layout({ sheetTop: 72, head: 84, rowH: 64, row: 455, scroll: 0 });
    expect(focusRow(l.button)).toBe(l.row);
    const tall = layout({ sheetTop: 72, head: 84, rowH: 400, row: 455, scroll: 0 });
    expect(focusRow(tall.button)).toBe(tall.button);
    expect(focusRow(null)).toBe(null);
  });
});

/* ------------------------------------------------------------------ B and D: Home's notes and sheets keep Mallow clear */

describe('notes and sheets over Home (b4 r4)', () => {
  afterEach(() => {
    cleanup();
    useDialogPlace.getState().setPlace(null);
  });

  it('the bedtime note is a Home card (the camera’s band above it on phones) and docks in the right-hand column on wide screens', () => {
    render(createElement(MemoryRouter, null, createElement(TuckNoteOffer, { open: true, onClose: () => undefined })));
    const note = screen.getByRole('region', { name: 'A tiny note about today' });
    expect(note.hasAttribute('data-home-card')).toBe(true);
    expect(note.className).toContain('lg:right-[4%]'); // (like Home's cards: right-aligned, 4 % in)
    expect(note.className).not.toContain('lg:right-[486px]'); // (it sat left of the Today panel, over Mallow and the nav)
  });

  it('a sheet on a wide screen’s Home docks in the right-hand column (D); on a phone it rests as before; elsewhere unchanged', () => {
    const sheet = () => render(createElement(Sheet, { open: true, onClose: () => undefined, title: 'Growth', children: 'details' }));
    useDialogPlace.getState().setPlace('wide');
    let r = sheet();
    let d = screen.getByRole('dialog');
    expect(d.parentElement!.className).toContain('sheet-dock');
    expect(d.hasAttribute('data-home-card')).toBe(true);
    r.unmount();
    useDialogPlace.getState().setPlace('phone');
    r = sheet();
    d = screen.getByRole('dialog');
    expect(d.parentElement!.className).not.toContain('sheet-dock');
    expect(d.hasAttribute('data-home-card')).toBe(true); // (round 2: a phone's Home card)
    r.unmount();
    useDialogPlace.getState().setPlace(null);
    sheet();
    d = screen.getByRole('dialog');
    expect(d.parentElement!.className).not.toContain('sheet-dock');
    expect(d.hasAttribute('data-home-card')).toBe(false);
  });
});
