/**
 * The island mailbox with a flag that moves (trips batch): the flag stands up while a story waits in the mailbox
 * (`DirectorInput.mailboxFlag`) and lies flat along the box's side, like a real one, otherwise. Raising it is a little springy swing,
 * and a raised flag gives a small flutter now and then; a tap with nothing waiting gives the mailbox a tiny wiggle.
 * Reduced motion: the flag simply is up or down, nothing swings or wiggles.
 *
 * Self-contained: the mailbox comes from `buildMailbox` without its baked flag, plus `buildMailboxFlag` turning about
 * its pivot. It is its own small group (kept out of static batching, so it can move): two kit draws and the box's
 * shadow, where the batched mailbox cost none extra. The tap target is an invisible box (no draw) that the 3D
 * canvas registers for taps. No allocations per frame.
 */
import * as THREE from 'three';
import { groundHeight } from './island';
import { MAILBOX } from './layout';
import { buildMailbox, buildMailboxFlag, MAILBOX_FLAG_PIVOT } from './props';

/**
 * Flag angle about the pivot: 0 = up (above the box), DOWN = lying along the box's side toward its door (+x), tipped up
 * a little (≈ 79°) so its pennant rests on the side instead of hanging below it.
 */
const DOWN = -1.38;
/** A soft spring with a little overshoot when the flag goes up. */
const STIFFNESS = 70;
const DAMPING = 8.5;
/** While up: a small flutter about every FLUTTER_EVERY seconds. */
const FLUTTER_EVERY = 6.5;
const FLUTTER_S = 0.9;
const WIGGLE_S = 0.55;

export interface MailboxFlag {
  /** The mailbox and its flag (add to the world; flagged dynamic so batching leaves it whole). */
  readonly group: THREE.Group;
  /** Invisible tap target around the mailbox (the canvas registers it for pointer events). */
  readonly hit: THREE.Mesh;
  /** Ease the flag toward up (a story waits) or down; reduced motion snaps it. */
  update(dt: number, raised: boolean, reduced: boolean): void;
  /** A tap with nothing waiting: a tiny wiggle (none under reduced motion). */
  wiggle(reduced: boolean): void;
  /** QA: is the flag up, and its angle (0 = up, DOWN = down). */
  readonly state: { up: boolean; angle: number };
}

export function buildMailboxFlag3D(x: number = MAILBOX.x, z: number = MAILBOX.z): MailboxFlag {
  // The mailbox without its baked flag, re-seated on a pivot at its foot so it can wiggle in place.
  const built = buildMailbox(x, z, { flag: false });
  const body = built.children[0] as THREE.Mesh;
  const pivot = new THREE.Group();
  pivot.name = 'mailbox';
  pivot.position.copy(body.position);
  pivot.rotation.y = body.rotation.y;
  body.position.set(0, 0, 0);
  body.rotation.set(0, 0, 0);
  const flag = new THREE.Mesh(buildMailboxFlag(), body.material);
  flag.name = 'mailbox-flag';
  flag.position.set(MAILBOX_FLAG_PIVOT.x, MAILBOX_FLAG_PIVOT.y, MAILBOX_FLAG_PIVOT.z);
  flag.rotation.z = DOWN;
  pivot.add(body, flag);
  const group = new THREE.Group();
  group.add(pivot);
  group.userData.dynamic = true;

  // A generous tap target (≈ a fingertip on a phone, where the mailbox itself is only a few pixels wide).
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.5), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(x, groundHeight(x, z) + 0.4, z);
  hit.name = 'mailbox-hit';

  let angle = DOWN;
  let velocity = 0;
  let up = false;
  let sinceFlutter = 0;
  let flutter = -1;
  let wiggleT = -1;
  const state = { up: false, angle: DOWN };

  return {
    group,
    hit,
    state,
    update(dt, raised, reduced) {
      const target = raised ? 0 : DOWN;
      if (raised !== up) {
        up = raised;
        sinceFlutter = 0;
      }
      if (reduced) {
        angle = target;
        velocity = 0;
        flutter = -1;
        wiggleT = -1;
      } else {
        velocity += ((target - angle) * STIFFNESS - velocity * DAMPING) * dt;
        angle += velocity * dt;
        if (Math.abs(target - angle) < 1e-4 && Math.abs(velocity) < 1e-3) {
          angle = target;
          velocity = 0;
        }
        // a raised flag flutters a little now and then (a gentle "something's here")
        if (up) {
          sinceFlutter += dt;
          if (flutter < 0 && sinceFlutter > FLUTTER_EVERY) {
            flutter = 0;
            sinceFlutter = 0;
          }
        }
      }
      let wave = 0;
      if (flutter >= 0) {
        flutter += dt;
        const k = flutter / FLUTTER_S;
        wave = k < 1 ? Math.sin(k * Math.PI * 4) * 0.16 * (1 - k) : 0;
        if (k >= 1) flutter = -1;
      }
      flag.rotation.z = angle + wave;
      // the wiggle: a quick side-to-side rock on its foot, settling
      let rock = 0;
      if (wiggleT >= 0) {
        wiggleT += dt;
        const k = wiggleT / WIGGLE_S;
        rock = k < 1 ? Math.sin(k * Math.PI * 5) * 0.09 * (1 - k) : 0;
        if (k >= 1) wiggleT = -1;
      }
      pivot.rotation.z = rock;
      pivot.rotation.x = rock * 0.5;
      state.up = up;
      state.angle = angle;
    },
    wiggle(reduced) {
      if (!reduced) wiggleT = 0;
    },
  };
}
