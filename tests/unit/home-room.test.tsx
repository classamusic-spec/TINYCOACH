/**
 * b4/home (retention 4, "give the island room on phones"): Home's phone composition in numbers (homeLayout.ts), the
 * phone camera that keeps the place's landmark in view (cameraFit.ts phoneHomeShot), the one care button that fans
 * out (CareFan.tsx), the Today sheet's one-row peek (TodayPanel / SimplifiedToday `peek`), and fewer numbers on rows.
 */
import { createElement } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { FAN, LANE_GAP, PEEK_MAX_SHARE, PEEK_MIN, fanOffsets, laneHeight, peekRestTop, phoneBand } from '@/features/home/homeLayout';
import { PHONE_CARD, PHONE_HOME, phoneHomeDir, phoneHomeShot, phoneProject } from '@/game/scene/cameraFit';
import { CARD_BAND_MIN, CARD_GAP, HOME_CARD, cardBand, homeCardTop, restingTop } from '@/features/home/cardWatch';
import { Dialog, useDialogPlace } from '@/design-system';
import { LANDMARK as LAYOUT_LANDMARK } from '@/game/world/layout';
import { CareFan } from '@/features/home/CareFan';
import { TodayPanel } from '@/features/home/TodayPanel';
import { SimplifiedToday } from '@/features/home/SimplifiedToday';
import { HabitRow } from '@/features/home/HabitRow';
import { NowNextBar } from '@/features/focus/NowNextBar';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { __resetLayers, useToasts } from '@/design-system';
import { useStage } from '@/game/scene/stageStore';
import { todayKey } from '@/game/services/progression';
import { useHabits } from '@/stores/habitStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { __resetDisclosure } from '@/features/disclosure/unlocks';

/* ------------------------------------------------------------------ the layout numbers */

describe('homeLayout: the phone composition', () => {
  it('the lane is a chip’s two lines on short phones and a bubble’s three on tall ones, taller with larger text', () => {
    expect(laneHeight(true)).toBe(64);
    expect(laneHeight(false)).toBe(96);
    expect(laneHeight(true, 1.3)).toBe(83);
    expect(laneHeight(false, 0.9)).toBe(96); // (never smaller than at 100 %)
  });

  it('the sheet rests with its peek right above the nav: at least one row, at most half the screen', () => {
    expect(peekRestTop({ vh: 664, navTop: 588, peek: 118 })).toBe(470);
    expect(peekRestTop({ vh: 664, navTop: 588, peek: 40 })).toBe(588 - PEEK_MIN);
    expect(peekRestTop({ vh: 664, navTop: 588, peek: 900 })).toBe(Math.round(588 - 664 * PEEK_MAX_SHARE));
    expect(peekRestTop({ vh: 664, navTop: 588, peek: Number.NaN })).toBe(588 - PEEK_MIN);
  });

  it('the camera’s band runs from under the lane to the resting sheet, and is never too thin', () => {
    expect(phoneBand({ vh: 844, laneBottom: 164, restTop: 668 })).toEqual({ top: 164 / 844, bottom: 668 / 844, left: 0, right: 1 });
    const squeezed = phoneBand({ vh: 400, laneBottom: 190, restTop: 200 });
    expect(squeezed.top).toBeLessThanOrEqual(0.45);
    expect(squeezed.bottom - squeezed.top).toBeGreaterThanOrEqual(0.2 - 1e-9);
  });

  it('the fan: five 44 px+ buttons pop straight up the right edge from the care button, evenly apart, on a 320 px phone too', () => {
    const offs = fanOffsets(5);
    expect(offs).toHaveLength(5);
    expect(FAN.item).toBeGreaterThanOrEqual(44);
    expect(FAN.trigger).toBeGreaterThanOrEqual(44);
    for (const vw of [320, 360, 390, 430]) {
      const cx = vw - FAN.edge - FAN.trigger / 2;
      for (const o of offs) {
        // inside the screen's edges, and along its right side (Mallow stands left of centre)
        expect(cx + o.x - FAN.item / 2).toBeGreaterThanOrEqual(8);
        expect(cx + o.x + FAN.item / 2).toBeLessThanOrEqual(vw - 4);
        expect(o.x).toBeGreaterThanOrEqual(-60);
        // always above the care button (never down onto the sheet) and never over it
        expect(o.y).toBeLessThan(-FAN.trigger / 2);
        expect(Math.hypot(o.x, o.y)).toBeGreaterThanOrEqual(FAN.trigger / 2 + FAN.item / 2 + 4);
      }
    }
    for (let i = 1; i < offs.length; i += 1) {
      expect(Math.hypot(offs[i]!.x - offs[i - 1]!.x, offs[i]!.y - offs[i - 1]!.y)).toBeGreaterThanOrEqual(FAN.item + 4);
      // each one higher than the last, in one straight column, evenly spaced (owner: "straight up, cleanly spaced")
      expect(offs[i]!.y).toBeLessThan(offs[i - 1]!.y);
      expect(offs[i]!.x).toBe(0);
      expect(offs[i - 1]!.y - offs[i]!.y).toBeCloseTo(FAN.item + FAN.space, 6);
    }
    expect(offs[0]!.x).toBe(0);
    expect(-offs[0]!.y).toBeCloseTo(FAN.trigger / 2 + FAN.space + FAN.item / 2, 6);
  });

  it('a little tighter when it nearly fits (a small phone); to the left when there is no room above (held sideways)', () => {
    const apart = (offs: { x: number; y: number }[]) => {
      for (let i = 1; i < offs.length; i += 1) expect(Math.hypot(offs[i]!.x - offs[i - 1]!.x, offs[i]!.y - offs[i - 1]!.y)).toBeGreaterThanOrEqual(FAN.item + FAN.minSpace - 1e-6);
    };
    expect(fanOffsets(5, 400, 400)).toEqual(fanOffsets(5));
    // a 320 × 568 phone: 264 px above the button's centre, 268 to its left — still straight up, evenly a little tighter
    const small = fanOffsets(5, 264, 268);
    for (const o of small) {
      expect(o.y).toBeLessThan(0);
      expect(o.x).toBe(0);
      // (up to 6 px of the 8 px margin under the HUD may go)
      expect(-o.y + FAN.item / 2).toBeLessThanOrEqual(264 + 6);
      expect(-o.x + FAN.item / 2).toBeLessThanOrEqual(268);
    }
    apart(small);
    // held sideways (844 × 390): 128 px above, 772 to the left — one straight row to the left, inside the room
    const side = fanOffsets(5, 128, 772);
    for (const o of side) {
      expect(o.x).toBeLessThan(-FAN.trigger / 2);
      expect(o.y).toBe(0);
      expect(-o.y + FAN.item / 2).toBeLessThanOrEqual(128);
    }
    apart(side);
  });
});

/* ------------------------------------------------------------------ the phone camera */

describe('phoneHomeShot: the landmark in view with Mallow', () => {
  const fov = 30;
  // (b10, Mallow's house: the landmark point is on the bigger cottage's door side, at its eaves — layout.ts LANDMARK)
  const LANDMARK = LAYOUT_LANDMARK;
  const dir = phoneHomeDir();

  it('its projection matches the director’s camera (lookAt + the lens shift in the projection matrix)', () => {
    const o = { dist: 13.2, yawDeg: -9, fx: 0.43, fy: 0.55, aimY: 0.6, aspect: 390 / 844, fovDeg: fov, dir };
    const cam = new THREE.PerspectiveCamera(fov, o.aspect, 0.1, 200);
    const off = new THREE.Vector3(dir.x, dir.y, dir.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(o.yawDeg)).setLength(o.dist);
    const target = new THREE.Vector3(0, o.aimY, 0);
    cam.position.copy(target).add(off);
    cam.lookAt(target);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    const e = cam.projectionMatrix.elements;
    e[8] = 1 - 2 * o.fx;
    e[9] = -(1 - 2 * o.fy);
    for (const p of [LANDMARK, { x: 0, y: 0, z: 0 }, { x: -1.85, y: 0, z: 0.95 }, { x: 1.25, y: 0.45, z: 1.75 }, { x: 0, y: 0.6, z: 0 }]) {
      const v = new THREE.Vector3(p.x, p.y, p.z).project(cam);
      const mine = phoneProject(p, o);
      expect(mine.x).toBeCloseTo((v.x + 1) / 2, 6);
      expect(mine.y).toBeCloseTo((1 - v.y) / 2, 6);
    }
    // the aim point lands where it is shifted to
    const aim = phoneProject({ x: 0, y: o.aimY, z: 0 }, o);
    expect(aim.x).toBeCloseTo(o.fx, 6);
    expect(aim.y).toBeCloseTo(o.fy, 6);
  });

  // phones from 320 to 430 wide, short and tall, with the one-row peek; the Sprout (≈1.2 framed), the Budling (≈1.54) and
  // a taller crowned form
  const phones = [
    { vw: 390, vh: 844, laneBottom: 164, restTop: 668 },
    { vw: 390, vh: 664, laneBottom: 132, restTop: 470 },
    { vw: 375, vh: 667, laneBottom: 132, restTop: 473 },
    { vw: 360, vh: 780, laneBottom: 164, restTop: 586 },
    { vw: 430, vh: 932, laneBottom: 164, restTop: 738 },
    { vw: 320, vh: 568, laneBottom: 132, restTop: 374 },
  ];
  for (const p of phones) {
    for (const petH of [1.2, 1.54, 2.0]) {
      it(`${p.vw}×${p.vh}, a form ${petH} tall: the landmark’s middle is on screen, right of Mallow, and Mallow stays in the band`, () => {
        const band = phoneBand(p);
        const aspect = p.vw / p.vh;
        const s = phoneHomeShot({ band, aspect, fovDeg: fov, petH, aimY: petH * 0.46, dir, landmark: LANDMARK });
        const o = { ...s, aimY: petH * 0.46, aspect, fovDeg: fov, dir };
        const lm = phoneProject(LANDMARK, o);
        expect(lm.x).toBeLessThanOrEqual(PHONE_HOME.landmarkX + 0.08); // (the step back is capped, so a tiny phone may sit a little past)
        expect(lm.x).toBeGreaterThan(s.fx);
        expect(lm.y).toBeGreaterThan(0);
        expect(lm.y).toBeLessThan(band.bottom);
        // Mallow: a little left of centre at most, its crown under the band's top and its feet above the sheet
        expect(s.fx).toBeGreaterThanOrEqual(PHONE_HOME.fxMin - 1e-9);
        expect(s.fx).toBeLessThanOrEqual(0.5 + 1e-9);
        expect(s.yawDeg).toBeLessThanOrEqual(0);
        expect(s.yawDeg).toBeGreaterThanOrEqual(-PHONE_HOME.yawMax);
        const crown = phoneProject({ x: 0, y: petH, z: 0 }, o);
        const feet = phoneProject({ x: 0, y: 0, z: 0 }, o);
        expect(crown.y).toBeGreaterThan(band.top + 0.02);
        expect(feet.y).toBeLessThan(band.bottom - 0.02);
        // about 42 % of the screen's width tall, never more than 42 % of the band nor 22 % of the screen's height
        const tall = (feet.y - crown.y) * p.vh;
        const want = Math.min(PHONE_HOME.petWidth * p.vw, PHONE_HOME.petBand * (band.bottom - band.top) * p.vh, PHONE_HOME.petMax * p.vh);
        expect(tall).toBeLessThanOrEqual(want * 1.08);
        expect(tall).toBeGreaterThan(want / PHONE_HOME.pullBack / 1.08);
      });
    }
  }

  it('is deterministic (the framing never wanders); a tablet held upright keeps Mallow at 22 % of its height', () => {
    const band = phoneBand({ vh: 1024, laneBottom: 180, restTop: 830 });
    const a = phoneHomeShot({ band, aspect: 768 / 1024, fovDeg: fov, petH: 1.2, aimY: 0.55, dir, landmark: LANDMARK });
    const b = phoneHomeShot({ band, aspect: 768 / 1024, fovDeg: fov, petH: 1.2, aimY: 0.55, dir, landmark: LANDMARK });
    expect(a).toEqual(b);
    const o = { ...a, aimY: 0.55, aspect: 768 / 1024, fovDeg: fov, dir };
    const tall = phoneProject({ x: 0, y: 0, z: 0 }, o).y - phoneProject({ x: 0, y: 1.2, z: 0 }, o).y;
    expect(tall).toBeLessThanOrEqual(PHONE_HOME.petMax * 1.08);
    expect(phoneProject(LANDMARK, o).x).toBeLessThanOrEqual(PHONE_HOME.landmarkX + 1e-3);
  });
});

/* ------------------------------------------------------------------ the care fan */

const NOW = new Date('2026-12-03T10:00:00Z');

function freshCare() {
  localStorage.clear();
  __resetLayers();
  usePet.getState().reset();
  usePet.setState({ joy: 3, joyUpdatedAt: NOW.getTime(), asleep: false, wokeAt: 0 });
  useProgress.setState({ deckSeed: 'home-room', hatched: true, stage: 2 });
  useProfile.setState({ petName: 'Mallow', tutorialDone: true });
  useSettings.setState({ motion: 'full', timeZone: 'UTC', dayStartHour: 0, bedtimeHour: 22, wakeHour: 7, calm: undefined } as never);
  useStage.setState({ cinematic: null, queued: [], view: 'home' });
  useToasts.getState().clear();
  usePetLineStore.setState({ text: null, ambient: false });
}

const fan = (props: { hidden?: boolean } = {}) => render(createElement(MemoryRouter, null, createElement(CareFan, props)));

describe('CareFan: one care button that fans out', () => {
  beforeAll(async () => {
    await import('@/features/care');
  }, 20_000);
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    freshCare();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('is one real button with aria-expanded; the five appear with their names when it opens', async () => {
    fan();
    const trigger = screen.getByRole('button', { name: 'Care for Mallow' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAttribute('aria-controls', 'tc-care-fan');
    expect(screen.queryByRole('button', { name: 'Water Mallow' })).toBeNull();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const group = screen.getByRole('group', { name: 'Care for Mallow' });
    expect(group.id).toBe('tc-care-fan');
    const names = within(group).getAllByRole('button').map((b) => b.getAttribute('aria-label'));
    expect(names).toEqual(['Water Mallow', 'Sunshine Mallow', 'Feed Mallow', 'Play Mallow', 'Tuck in Mallow']);
    expect(within(group).getAllByRole('button').map((b) => b.getAttribute('title'))).toEqual(['Water', 'Sunshine', 'Feed', 'Play', 'Tuck in']);
    expect(document.getElementById('tc-care-dock')).toHaveAttribute('data-layout', 'fan');
  });

  it('Escape closes it and focus goes back to the button', async () => {
    fan();
    const trigger = screen.getByRole('button', { name: 'Care for Mallow' });
    fireEvent.click(trigger);
    screen.getByRole('button', { name: 'Water Mallow' }).focus();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Water Mallow' })).toBeNull());
    expect(document.activeElement).toBe(trigger);
  });

  it('a tap elsewhere closes it; choosing a care gives it and folds the fan away', async () => {
    fan();
    const trigger = screen.getByRole('button', { name: 'Care for Mallow' });
    fireEvent.click(trigger);
    fireEvent.pointerDown(document.body);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: 'Water Mallow' }));
    expect(usePet.getState().lastCare.water).toBeDefined();
    expect(useStage.getState().queued).toContain('water');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('asleep, the fifth one wakes; hidden (the sheet is up, a cinematic) closes it', () => {
    usePet.setState({ asleep: true });
    const { unmount } = fan();
    fireEvent.click(screen.getByRole('button', { name: 'Care for Mallow' }));
    expect(screen.getByRole('button', { name: 'Wake Mallow' })).toHaveAttribute('title', 'Wake');
    unmount();
    usePet.setState({ asleep: false });
    const r = fan();
    fireEvent.click(screen.getByRole('button', { name: 'Care for Mallow' }));
    r.rerender(createElement(MemoryRouter, null, createElement(CareFan, { hidden: true })));
    expect(screen.getByRole('button', { name: 'Care for Mallow' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('Feed folds the fan and opens the snack tray; Escape returns focus to the care button', async () => {
    fan();
    const trigger = screen.getByRole('button', { name: 'Care for Mallow' });
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: 'Feed Mallow' }));
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    const tray = await screen.findByRole('dialog', { name: 'A snack for Mallow' }, { timeout: 5000 });
    expect(tray).toHaveAttribute('aria-modal', 'false');
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'A snack for Mallow' })).toBeNull());
    expect(document.activeElement).toBe(trigger);
  });
});

/* ------------------------------------------------------------------ the one-row peek and fewer numbers */

const addHabit = (title: string, extra: Partial<Parameters<ReturnType<typeof useHabits.getState>['addHabit']>[0]> = {}) =>
  useHabits.getState().addHabit({ title, emoji: '🌱', category: 'other', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' }, ...extra });

describe('the Today sheet’s one-row peek', () => {
  beforeAll(() => {
    (Element.prototype as unknown as { scrollTo: () => void }).scrollTo = () => {};
    (Element.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {};
  });
  beforeEach(() => {
    localStorage.clear();
    __resetDisclosure();
    useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
    useProgress.getState().reset();
    useProgress.getState().hatch();
    useHabits.getState().reset();
    useProfile.getState().reset();
    useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
    useToasts.getState().clear();
    document.documentElement.dataset.motion = 'reduced';
  });
  afterEach(cleanup);
  const peek = (el: ReturnType<typeof createElement>) => render(createElement(MemoryRouter, null, el));

  it('shows only the next step as one row, checkable in one tap, with no header and no numbers', () => {
    addHabit('Drink water', { lowEnergy: 'Take one sip' });
    addHabit('Make the bed');
    peek(createElement(TodayPanel, { peek: true }));
    const region = document.querySelector('[data-peek-region]')!;
    const row = within(region as HTMLElement).getByRole('region', { name: 'Your next tiny step' });
    expect(row).toHaveTextContent('Next tiny step');
    expect(row).toHaveTextContent('Drink water');
    expect(row).not.toHaveTextContent(/XP|Tiny version/);
    expect(region.querySelector('#tc-today-notice')).not.toBeNull(); // a waiting note shows in the peek
    // (the header waits after the peek, under the nav, until the sheet opens)
    expect(screen.getByRole('heading', { name: 'Today' }).closest('header')).toHaveClass('order-last');
    fireEvent.click(within(row).getByRole('button', { name: 'Complete Drink water' }));
    expect(Object.keys(useHabits.getState().completions)).toHaveLength(1);
  });

  it('says plainly when nothing is left, and offers the first habit when there is none', () => {
    peek(createElement(TodayPanel, { peek: true }));
    expect(screen.getByText('Plant your first tiny habit')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add' })).toHaveAttribute('href', '/habits/new');
    cleanup();
    const h = addHabit('Drink water');
    useHabits.setState((s) => ({ completions: { ...s.completions, [`habit:${h.id}:${todayKey()}`]: { key: `habit:${h.id}:${todayKey()}`, habitId: h.id, dateKey: todayKey(), at: new Date().toISOString(), xp: 10, lowEnergy: false } } }));
    peek(createElement(TodayPanel, { peek: true }));
    expect(screen.getByText('Everything bloomed today')).toBeInTheDocument();
  });

  it('Simplified mode peeks the one thing the same way (Done!, Tiny version and Not now wait in the open sheet)', () => {
    addHabit('Drink water', { lowEnergy: 'Take one sip' });
    peek(createElement(SimplifiedToday, { peek: true }));
    const row = screen.getByRole('region', { name: 'Your next tiny step' });
    expect(within(row).getByRole('button', { name: 'Complete Drink water' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Done!' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Not now/ })).toBeNull();
  });

  it('the open sheet’s card shows no rewards until it is done', () => {
    addHabit('Drink water', { lowEnergy: 'Take one sip' });
    peek(createElement(TodayPanel));
    const card = screen.getByRole('region', { name: 'Your next tiny step' });
    expect(card).toHaveTextContent('Low energy? Tiny version: Take one sip');
    expect(card).not.toHaveTextContent(/XP/);
  });
});

describe('fewer numbers on Home rows', () => {
  beforeEach(() => {
    localStorage.clear();
    __resetDisclosure();
    useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
    useHabits.getState().reset();
    document.documentElement.dataset.motion = 'reduced';
  });
  afterEach(cleanup);
  const row = (done: boolean) =>
    render(
      createElement(MemoryRouter, null, createElement('ul', null, createElement(HabitRow, { habit: useHabits.getState().habits[0]!, done, day: todayKey() }))),
    );

  it('a row at rest shows no reward and no "0/3"; done, it shows what it gave', () => {
    addHabit('Tidy one surface', { steps: ['Pick a surface', 'Clear it', 'Wipe it'] });
    row(false);
    expect(screen.queryByText(/XP/)).toBeNull();
    expect(screen.queryByText(/\d\/\d/)).toBeNull();
    expect(screen.queryByRole('img', { name: /steps done/ })).toBeNull();
    cleanup();
    row(true);
    expect(screen.getByText(/\+10 XP/)).toBeInTheDocument();
  });

  it('ticked steps show as dots (the count for screen readers); the options say what it gives', () => {
    const h = addHabit('Tidy one surface', { steps: ['Pick a surface', 'Clear it', 'Wipe it'] });
    const first = useHabits.getState().habits[0]!.steps[0]!;
    useHabits.setState((s) => ({ stepChecks: { ...s.stepChecks, [`${h.id}:${todayKey()}`]: [first.id] } }));
    row(false);
    expect(screen.getByRole('img', { name: '1 of 3 steps done' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Tidy one surface — show options/ }));
    expect(screen.getByText(/When it’s done/)).toHaveTextContent('+10 XP');
  });

  it('Now / Next / Later never shows a zero (screen readers still hear it)', () => {
    render(createElement(NowNextBar, { value: 'all', counts: { now: 2, next: 0, later: 1, anytime: 0 }, onChange: () => {} }));
    const bar = screen.getByRole('radiogroup', { name: 'Show tasks for' });
    expect(within(bar).queryByText('0')).toBeNull();
    expect(within(bar).getByText('2')).toBeInTheDocument();
    expect(within(bar).getByRole('radio', { name: 'Next part of the day: 0 to do' })).toBeInTheDocument();
  });
});

/* ------------------------------------------------------------------ b4 r2: no card ever covers Mallow's face */

describe('b4 r2: Home cards rest low and the camera frames Mallow above them', () => {
  afterEach(() => {
    cleanup();
    useDialogPlace.getState().setPlace(null);
    __resetLayers();
  });

  it('the band while a card rests runs from under the lane down to just above the card', () => {
    const b = cardBand({ vh: 844, hudBottom: 66, laneBottom: 66 + LANE_GAP + 96, cardTop: 480 });
    expect(b).toEqual({ top: 170 / 844, bottom: (480 - CARD_GAP) / 844, left: 0, right: 1, card: true });
  });

  it('a tall card on a short phone takes the lane’s room for Mallow (from just under the HUD), never less than a sliver', () => {
    const b = cardBand({ vh: 664, hudBottom: 66, laneBottom: 66 + LANE_GAP + 64, cardTop: 230 });
    expect(b.top).toBeCloseTo((66 + LANE_GAP) / 664, 6);
    expect(b.bottom).toBeCloseTo((230 - CARD_GAP) / 664, 6);
    // with room to spare under the lane, the lane stays the lane's
    expect(cardBand({ vh: 664, hudBottom: 66, laneBottom: 138, cardTop: 138 + CARD_GAP + CARD_BAND_MIN * 664 + 2 }).top).toBeCloseTo(138 / 664, 6);
    // a card reaching the HUD still leaves a sliver (the camera keeps Mallow's whole body in it)
    const tiny = cardBand({ vh: 664, hudBottom: 66, laneBottom: 138, cardTop: 60 });
    expect(tiny.bottom - tiny.top).toBeGreaterThanOrEqual(0.08 - 1e-9);
  });

  it('the card shot puts Mallow alone, centred, bigger in the band (no landmark, no turn)', () => {
    const band = { top: 0.2, bottom: 0.5, left: 0, right: 1 };
    const o = { band, aspect: 390 / 844, fovDeg: 30, petH: 1, aimY: 0.46, dir: phoneHomeDir(), landmark: LAYOUT_LANDMARK };
    const card = phoneHomeShot(o, PHONE_CARD);
    const home = phoneHomeShot(o);
    expect(card.yawDeg).toBe(0);
    expect(card.fx).toBeCloseTo(0.5, 6);
    expect(card.fy).toBeCloseTo(0.2 + 0.3 * PHONE_CARD.at, 6);
    // closer than the Home shot for the same band: Mallow fills about two thirds of it
    expect(card.dist).toBeLessThan(home.dist);
    const t = Math.tan((30 * Math.PI) / 360);
    expect(1 / (2 * card.dist * t)).toBeCloseTo(Math.min(PHONE_CARD.petWidth * (390 / 844), PHONE_CARD.petBand * 0.3, PHONE_CARD.petMax), 6);
  });

  it('a card’s resting top is its layout box (a card still sliding in counts where it will stop)', () => {
    const frame = document.createElement('div');
    const grid = document.createElement('div');
    const card = document.createElement('section');
    card.setAttribute(HOME_CARD, '');
    grid.appendChild(card);
    frame.appendChild(grid);
    document.body.appendChild(frame);
    const def = (el: HTMLElement, props: Record<string, unknown>) => {
      for (const [k, v] of Object.entries(props)) Object.defineProperty(el, k, { configurable: true, get: () => v });
    };
    def(card, { offsetTop: 420, offsetHeight: 300, offsetParent: grid });
    def(grid, { offsetTop: 0, offsetParent: frame });
    def(frame, { offsetTop: 0, offsetParent: null, scrollTop: 0 });
    card.style.transform = 'translateY(60px)';
    expect(restingTop(card)).toBe(420);
    expect(homeCardTop()).toBe(420);
    // scrolled inside its layer, it rests higher; leaving (inside an inert layer) it no longer counts
    def(frame, { offsetTop: 0, offsetParent: null, scrollTop: 30 });
    expect(restingTop(card)).toBe(390);
    frame.setAttribute('inert', '');
    expect(homeCardTop()).toBeNull();
    frame.remove();
  });

  it('on Home a dialog is one of its cards: it rests low, marked for the camera, its scrim lighter above it', () => {
    useDialogPlace.getState().setPlace('phone');
    render(createElement(Dialog, { open: true, onClose: () => {}, title: 'Week in bloom', children: createElement('p', null, 'Hi') }));
    const card = screen.getByRole('alertdialog', { name: 'Week in bloom' });
    expect(card).toHaveAttribute(HOME_CARD, '');
    expect(card.parentElement!.className).toContain('home-card-rest');
    expect(card.previousElementSibling!.className).toContain('home-card-scrim');
    cleanup();
    __resetLayers();
    useDialogPlace.getState().setPlace(null);
    render(createElement(Dialog, { open: true, onClose: () => {}, title: 'Elsewhere', children: createElement('p', null, 'Hi') }));
    const plain = screen.getByRole('alertdialog', { name: 'Elsewhere' });
    expect(plain).not.toHaveAttribute(HOME_CARD);
    expect(plain.parentElement!.className).toContain('place-items-center');
  });
});

// (keeps `act` in use for the timers some of these components start)
void act;
