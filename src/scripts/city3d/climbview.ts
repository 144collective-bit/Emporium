/*
 * A climb from his eyes (docs/climb-plan.md Phase 4): what first person
 * does while he goes over a high wall or a fence (wallclimb.ts).
 *
 * - **The eye is in his head**, where the climb's pose puts it: up with
 *   the jump, hanging under his hands, up over the top with the pull, low
 *   astride it, down the far side, into the landing's crouch. `climbAmt()`
 *   is how much of that the view takes: none as he sets off, all of it by
 *   the catch, none again by the end of the landing (walk.ts blends the
 *   standing eye to it).
 * - **Never in the wall**: `clearOf()` keeps the eye `CLIMB_VIEW.clear`
 *   from its faces and its top (round its edge, not jumping across it), so
 *   the lens's near plane never cuts into it.
 * - **The look turns with him** (walk.ts adds his body's turn to the
 *   view's, `wallAt().face`: round along the top, to face the wall going
 *   down, on round to the way he was going) **and tips**: to his hands
 *   while they're what he's watching (`climbHands()`, `aimTip()`: up to
 *   the top as he jumps and hangs, up a fence hand over hand, down to his
 *   grip as he gets off the top and up to it as he lets himself down),
 *   else by the stage (`climbTip()`: level as he comes up over it, down
 *   the far side astride it, a glance down for the ground as he lets go).
 *   The player's own look is laid on top. Under reduced motion neither:
 *   only the eye moves.
 * - **The eye stands back from his head a little** (`climbBack()`: more
 *   at a fence, more again on a phone upright, where his arms are also
 *   drawn nearer his middle, `climbSqueeze()`), as the fists are held
 *   further off on a narrow screen: both hands on the top, or in the mesh,
 *   fit in the view. Less the further down he looks: his shoulders are
 *   never up in the bottom of the view (his arms would start in mid-air).
 * - **His arms are his body's** (fistsview.ts, the `climb` share): each
 *   hand where the pose holds it on the top or in the mesh, seen from the
 *   eye, so first and third person agree.
 *
 * In third person (Phase 5): once he's off the top the wall is between him
 * and a camera behind him, which would squeeze into his head. `climbCamAz()`
 * says where it goes instead: round to the side with room, looking along
 * the wall at him (walk.ts eases it there from the dismount, and back
 * behind him as he runs on; stood still it stays till he moves or looks).
 *
 * No DOM and no scene: the tests pose a skeleton and look through this.
 */
import { AT, STAGES, stageAt, wallPlan, type WallPlan, type WallWay } from './wallclimb';

type Stage = (typeof STAGES)[number];

export const CLIMB_VIEW = {
  /** The eye's least distance from the wall's faces and top (tiles): past the lens's nearest near plane's corners (lens.ts) */
  clear: 0.1,
  /** Where the look has tipped to by the end of each stage when it isn't on his hands (radians, up) */
  tip: { run: 0.2, jump: 0.5, catch: 0.5, scale: 0.4, pull: -0.08, mount: -0.5, shift: -0.5, dismount: -0.4, lower: 0.3, descend: 0.3, drop: 0.1, land: 0 } satisfies Record<Stage, number>,
  /** How much the look is on his hands by the end of each stage (0..1) */
  hands: { run: 0, jump: 1, catch: 1, scale: 1, pull: 0, mount: 0, shift: 0, dismount: 1, lower: 1, descend: 1, drop: 0, land: 0 } satisfies Record<Stage, number>,
  /** The look at his hands: no lower and no higher than this (radians), and they're never taken as nearer than this (tiles: as his face passes between them the angle would whip round) */
  aim: [-1.05, 0.62, 0.3],
  /** How quickly the look follows where it's wanted (a second), and the fastest it turns (radians a second) */
  follow: 16,
  turn: 4.5,
  /**
   * On an upright phone: how far back from his head the eye stands (tiles) and how much nearer his middle his arms are
   * drawn (their share of the way out, fistsview.ts), and the aspects they ease in over (none, all)
   */
  back: 0.22,
  squeeze: 0.55,
  /** ...and at a fence, where his hands in its mesh are level with his eye and near it (the eye can't stand back from them: his shoulders) */
  squeezeMesh: 0.34,
  /** ...and on any screen: a little at a wall (his hands on the top out of the view's corners), more at a fence (his hands in its mesh are too near and too wide for an eye pressed to it) */
  wallBack: 0.1,
  fenceBack: 0.2,
  /**
   * ...but never so far that his own shoulders come up into the bottom of the view (the arms would start in mid-air):
   * how far under the eye they are (tiles) and how far under the look's middle the view's bottom edge is taken to be
   * (radians: half of first person's 70 degrees and a margin)
   */
  shoulder: 0.13,
  under: 0.68,
  narrow: [1.3, 0.5],
  /** The landing's dip (0..1, as a fall's: walk.ts `landDip`) */
  land: 0.4,
  /** The eye over his head bone and ahead of it (his body's units, as fparm.ts `EYE`) */
  eye: { up: 0.07, fwd: 0.06 },
} as const;

const ease = (v: number) => v * v * (3 - 2 * v);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * The third-person camera past the top (docs/climb-plan.md Phase 5): how far round from the way over it sits
 * (radians: to his side and a little clear of the wall), how much room behind him counts as enough to stay
 * (tiles), how much more room the further side needs to be picked, and how quickly it goes round and comes back (a
 * second)
 */
export const CLIMB_CAM = { side: 1.42, clear: 1.1, better: 0.3, ease: 3.5, back: 2.5 } as const;
/** The stages with the wall between him and a camera that was behind him */
const DOWN: ReadonlySet<string> = new Set<Stage>(['dismount', 'lower', 'descend', 'drop', 'land']);
export const climbDown = (stage: string): boolean => DOWN.has(stage);

/**
 * Where the third-person camera goes for the far side of a wall: the way from him to it (radians, as walk.ts's
 * `yaw`), or null to stay where it is. `yaw` where it is, `dir` the way over, `want` how far back it sits, and
 * `room(az)` how far back it can sit that way from where he'll land. The side nearer where it is, unless the other
 * has clearly more room.
 */
export function climbCamAz(yaw: number, dir: number, want: number, room: (az: number) => number): number | null {
  if (room(yaw) >= Math.min(want, CLIMB_CAM.clear) - 0.05) return null;
  const a = dir + CLIMB_CAM.side;
  const b = dir - CLIMB_CAM.side;
  const [near, far] = Math.abs(wrap(a - yaw)) <= Math.abs(wrap(b - yaw)) ? [a, b] : [b, a];
  return room(far) > room(near) + CLIMB_CAM.better ? far : near;
}

/** A value keyed at each stage's end, at `t`: eased from the stage before's to this one's (a stage that takes no time is skipped; 0 before the first) */
function keyed(pl: WallPlan, t: number, keys: Record<Stage, number>): number {
  const { k, v } = stageAt(pl, t);
  const e = pl.ends;
  let j = k - 1;
  while (j >= 0 && e[j] - (j ? e[j - 1] : 0) < 1e-6) j--;
  const from = j >= 0 ? keys[STAGES[j]] : 0;
  return from + (keys[STAGES[k]] - from) * ease(v);
}

/** How much of the climb's own eye the view takes at `t` (0..1): in over the run and the jump, out over the landing */
export function climbAmt(pl: WallPlan, t: number): number {
  const e = pl.ends;
  if (t <= e[AT.jump]) return ease(clamp(t / Math.max(1e-6, e[AT.jump]), 0, 1));
  if (t <= e[AT.drop]) return 1;
  return 1 - ease(clamp((t - e[AT.drop]) / Math.max(1e-6, e[AT.land] - e[AT.drop]), 0, 1));
}

/** How far up the look has tipped at `t` when it isn't on his hands (radians) */
export const climbTip = (pl: WallPlan, t: number): number => keyed(pl, t, CLIMB_VIEW.tip);
/** How much the look is on his hands at `t` (0..1) */
export const climbHands = (pl: WallPlan, t: number): number => keyed(pl, t, CLIMB_VIEW.hands);

/** The climb's view at `t` seconds in: the eye's share, the look's tip by the stage, and how much it's on his hands instead */
export function climbView(o: WallWay, t: number): { amt: number; tip: number; hands: number; stage: Stage } {
  const pl = wallPlan(o);
  return { amt: climbAmt(pl, t), tip: climbTip(pl, t), hands: climbHands(pl, t), stage: STAGES[stageAt(pl, t).k] };
}

/**
 * Over a low vault in first person (the polish pass, 2026-12-12): the eye's share in his head at `u` (0..1 of the
 * way through): in as he goes for the top (`in`), all of it over it, out again as he lands (`out`). His body dives
 * forward over the thing: left at standing height the camera would be behind his own shoulders
 */
export const VAULT_VIEW = { in: 0.22, out: 0.7 } as const;
export const vaultEye = (u: number): number => ease(clamp(u / VAULT_VIEW.in, 0, 1)) * (1 - ease(clamp((u - VAULT_VIEW.out) / (1 - VAULT_VIEW.out), 0, 1)));

/** How far up from level the look is to see a point (his hands' middle) from the eye (radians, within `CLIMB_VIEW.aim`) */
export function aimTip(eye: { x: number; y: number; z: number }, at: { x: number; y: number; z: number }): number {
  const [lo, hi, near] = CLIMB_VIEW.aim;
  return clamp(Math.atan2(at.y - eye.y, Math.max(near, Math.hypot(at.x - eye.x, at.z - eye.z))), lo, hi);
}

/** The look's tip: the stage's, or the look at his hands (`aim`, from `aimTip()`), by how much it's on them */
export const climbLook = (v: { tip: number; hands: number }, aim: number): number => v.tip + (aim - v.tip) * v.hands;

/** The look's tip a frame on: following where it's wanted, never snapping (his hands swing past his face as he throws them up) */
export const tipStep = (now: number, want: number, dt: number): number => now + clamp((want - now) * (1 - Math.exp(-CLIMB_VIEW.follow * dt)), -CLIMB_VIEW.turn * dt, CLIMB_VIEW.turn * dt);

/**
 * How far back from his head the eye stands (tiles): on a screen of this aspect (`back` on a phone upright), at a
 * wall or a fence, with the look tipped `tip` (none looking down)
 */
export function climbBack(aspect: number, mesh = false, tip = 1): number {
  const want = Math.max(CLIMB_VIEW.back * narrow(aspect), mesh ? CLIMB_VIEW.fenceBack : CLIMB_VIEW.wallBack);
  // (his shoulders stay under the view's bottom edge: the further down he looks, the less the eye can stand back)
  const down = CLIMB_VIEW.under - tip;
  return down <= 0.05 ? want : down >= 1.5 ? 0 : Math.min(want, CLIMB_VIEW.shoulder / Math.tan(down));
}
/** How far out from his middle his arms are drawn on a screen of this aspect (their share: all on a wide one, `squeeze` on a phone upright, `squeezeMesh` at a fence) */
export const climbSqueeze = (aspect: number, mesh = false): number => 1 - (1 - (mesh ? CLIMB_VIEW.squeezeMesh : CLIMB_VIEW.squeeze)) * narrow(aspect);
const narrow = (aspect: number) => ease(clamp((CLIMB_VIEW.narrow[0] - aspect) / (CLIMB_VIEW.narrow[0] - CLIMB_VIEW.narrow[1]), 0, 1));

/**
 * A point (the eye) kept `clear` of the wall: of its near and far faces and
 * its top, round its edges. Into `out` (may be `p`); returns how far it
 * was moved.
 */
export function clearOf<T extends { x: number; y: number; z: number }>(o: WallWay, p: { x: number; y: number; z: number }, out: T, clear: number = CLIMB_VIEW.clear): number {
  const dx = Math.sin(o.dir);
  const dz = Math.cos(o.dir);
  const s = (p.x - o.x0) * dx + (p.z - o.z0) * dz;
  // (out from its faces along the way, positive outside; over its top, positive above)
  const mid = (o.near + o.far) / 2;
  const side = s < mid ? -1 : 1;
  const ds = side < 0 ? o.near - s : s - o.far;
  const dy = p.y - o.top;
  let ms = 0;
  let my = 0;
  if (ds > 0 && dy > 0) {
    // (off its edge: out from the edge)
    const d = Math.hypot(ds, dy);
    if (d < clear) {
      ms = (ds / d) * (clear - d);
      my = (dy / d) * (clear - d);
    }
  } else if (ds > 0) {
    if (ds < clear) ms = clear - ds;
  } else if (dy > 0) {
    if (dy < clear) my = clear - dy;
  } else if (ds > dy) {
    // (in it: out by the nearer of its face and its top)
    ms = clear - ds;
  } else my = clear - dy;
  out.x = p.x + dx * ms * side;
  out.z = p.z + dz * ms * side;
  out.y = p.y + my;
  return Math.hypot(ms, my);
}
