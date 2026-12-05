/*
 * First person's feel on foot, laid on the view (docs/fp-arms-plan.md Phase 1): the rules are fpfeel.ts (his steps'
 * clock, the view's step); this runs them each frame for walk.ts and moves the camera by them. It rides in the
 * fists' chunk (brawl.ts, fetched as walk mode starts), so none of it is in the boot; until it's in, the arms swing
 * on the procedural walk's cycle and the view stands still. The eye's ride on his steps (the hips' bob, `BOB`) is
 * here too, with the step: all of first person's feel on foot out of the boot. With `?fp` in the address it also
 * opens the tuning panel (fptune.ts).
 */
import type * as THREE from 'three';
import { FIGURE_SCALE } from './figure';
import { settings } from './settings-store';
import { newStepCam, newStride, stepCam, stepCamReset, strideFollow, strideStep, type StepOut } from './fpfeel';

/** Walk.ts's `FP_WALK`: the pace (a share of a run) over which the walk's small step grows into the jog's */
const WALK_IN = [0.3, 0.6] as const;
/**
 * The eye riding his steps: how much of the motion capture's hips' rise and fall it takes (`hips`: the head steadies
 * some of it; high-passed, each step's bob and a landing's squash, not the crouch, which lowers the eye itself), the
 * procedural walk's own bob standing in for it (`steps`, tiles: not scaled, as walk.ts always had it), and how fast the hips' mean height
 * follows (a second) and how far off it's snapped to them (body units)
 */
const BOB = { hips: 0.7, steps: 0.025, follow: 2.5, snap: 0.3 };
/** What it reads of the motion capture (animator.ts): his feet as it plants them (0 the left, 1 the right), and his hips */
interface Capture {
  feet: readonly { locked: boolean }[];
  hips: { y: number };
}
const smooth = (x: number, a: number, b: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function createFpStep(root: HTMLElement) {
  const clock = newStride();
  const cam = newStepCam();
  const out: StepOut = { x: 0, y: 0, roll: 0, pitch: 0, fov: 0 };
  let hit = -1;
  let calm = 1;
  /** The capture's hips' height, slowly followed: the eye rides what's left */
  let hipMean = 0;
  if (new URLSearchParams(location.search).has('fp')) void import('./fptune').then(({ createFpTune }) => createFpTune(root));
  return {
    /** Where he is in his stride (steps: 0 his left foot down, 1 his right) */
    get phase() {
      return clock.phase;
    },
    /** A foot came down this frame: 1, else 0 */
    get step() {
      return hit >= 0 ? 1 : 0;
    },
    /** How much wider the view is this frame (degrees: the sprint's punch) */
    get fov() {
      return out.fov;
    },
    /**
     * Each frame, after the camera's placed and before it's turned to look. `capture` the motion capture's animator
     * (or null) and `mocapW` its share (his feet set the clock past half of it; else the procedural walk's `cycle`,
     * 0..1 a pair of steps); with `on` (first person, motion allowed) the eye rides his steps and the view's step is
     * laid on its position. `stride` how far into a run he is (0..1), `sprint` into a sprint, `air` in the air,
     * `aimed` how far he's aiming (calming it), `yaw` the way he looks (a footfall's dip and nod only with
     * Settings > Camera shake on)
     */
    frame(camera: THREE.Camera, dt: number, capture: Capture | null, mocapW: number, cycle: number, on: boolean, stride: number, sprint: number, air: number, aimed: number, yaw: number) {
      const feet = capture && mocapW > 0.5 ? capture.feet : null;
      hit = feet ? strideStep(clock, dt, [feet[0].locked, feet[1].locked]) : strideFollow(clock, cycle);
      calm = 1 - aimed * 0.8;
      if (capture && mocapW > 0) {
        hipMean += (capture.hips.y - hipMean) * (1 - Math.exp(-BOB.follow * dt));
        if (Math.abs(capture.hips.y - hipMean) > BOB.snap) hipMean = capture.hips.y;
      }
      if (!on) {
        stepCamReset(cam);
        out.x = out.y = out.roll = out.pitch = out.fov = 0;
        return;
      }
      const steps = Math.sin(cycle * Math.PI * 4) * BOB.steps * stride * (1 - air);
      const hips = capture ? (capture.hips.y - hipMean) * BOB.hips : 0;
      camera.position.y += (steps * (1 - mocapW) + hips * FIGURE_SCALE * mocapW) * calm;
      stepCam(cam, dt, { phase: clock.phase, hit, move: smooth(stride, 0.05, 0.3), walk: 1 - smooth(stride, WALK_IN[0], WALK_IN[1]), sprint, air, jolts: settings().shake }, out);
      const k = FIGURE_SCALE * calm;
      camera.position.x += Math.cos(yaw) * out.x * k;
      camera.position.z -= Math.sin(yaw) * out.x * k;
      camera.position.y += out.y * k;
    },
    /** After the camera's turned to look: its roll over the foot he's on and a footfall's nod */
    turn(camera: THREE.Camera) {
      if (out.roll || out.pitch) {
        camera.rotateZ(out.roll * calm);
        camera.rotateX(-out.pitch * calm);
      }
    },
  };
}
export type FpStep = ReturnType<typeof createFpStep>;
