/*
 * Darts in first person (docs/table-fp-plan.md Phase 3, the owner's call, 2026-12-08): from his eyes at the oche, the
 * dart in his right hand before the board, drawn back and thrown. DOM-free, tested in tests/dartstance.test.ts; the
 * camera is walk.ts's (through the arcade's view), the arm darthands.ts's, the dart in the air tablegame3d.ts's.
 *
 * - **His metres.** Everything here is life-size metres on him (`DART_FP`), made the world's by his figure's scale
 *   (`FIGURE_SCALE`), as cuestance.ts's are.
 * - **The eye** is his own first person's (walk.ts: `DART_FP.eye` up, and the world's 0.05 more) over his feet at the
 *   oche, leant in towards the board a little (`lean`), looking at the board's middle.
 * - **The view's frame:** `fwd` from the eye to the board's middle, `right`, and `up` square to them.
 * - **His hand** before his eye, a little right and down (`hand`), the dart held at his fingertips over the fist
 *   (`grip`) pointing at the sight (where it'll go), its tip `tip` on. His shoulder (`shoulder`) behind and below the
 *   eye to the right.
 * - **The throw**, over the dart's flight (`f`, 0 to 1, the rules' `flying.f`): drawn back towards the eye and up a
 *   little to `cock`, snapped forward, let go at `release` (the dart leaves his fingers there, `from`, and flies the
 *   rest of the way to the board), and on through to `follow`, the hand dropping.
 * - **Between darts**, on the house's turn and between visits, the hand's down out of view (`hand` null): only your
 *   throws are in his hand.
 */
import { FIGURE_SCALE } from './figure';

export type V3 = { x: number; y: number; z: number };

export const DART_FP = {
  /** His eye over his feet (his metres; walk.ts's first person, the world's 0.05 on top), and leant in towards the board */
  eye: 1.2,
  lean: 0.12,
  /** His hand from the eye: ahead, to the right, down */
  hand: { ahead: 0.32, right: 0.08, down: 0.14 },
  /** His right shoulder from the eye: ahead (− behind), to the right, down */
  shoulder: { ahead: -0.06, right: 0.19, down: 0.24 },
  /** Where the dart's held: his fingertips at the top of his fist from the wrist (up, ahead, to the left, in the view's
   * frame), and its tip on from there along the dart */
  grip: { up: 0.08, ahead: 0.04, left: 0.03 },
  tip: 0.07,
  /** The throw: drawn back (towards the eye) and up at `cock`, let go at `release`; on through `follow` ahead and `drop`
   * down at the end; the shares of the flight each is reached at */
  throw: { back: 0.11, up: 0.04, cock: 0.2, release: 0.35, ahead: 0.08, follow: 0.15, drop: 0.12 },
};

export interface DartStance {
  eye: V3;
  at: V3;
  /** His right shoulder, and his hand (the wrist) with the back of the hand's way; null while it's not his throw */
  shoulder: V3;
  hand: { wrist: V3; back: V3 } | null;
  /** The dart in his hand: its tip and its way (unit, tail to tip); null once it's thrown */
  dart: { tip: V3; dir: V3 } | null;
  /** Where the dart leaves his fingers (the world), and the share of the flight at which it does */
  from: V3;
  release: number;
  /** The world's length of one of his metres */
  scale: number;
}

const add = (a: V3, b: V3, k = 1): V3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const unit = (a: V3): V3 => {
  const l = Math.hypot(a.x, a.y, a.z) || 1;
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};
const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** The hand's move through the throw at `f`: along the view (+ towards the board) and up, his metres */
export function throwOffset(f: number): { ahead: number; up: number } {
  const t = DART_FP.throw;
  if (f <= t.cock) {
    const k = smooth(f / t.cock);
    return { ahead: -t.back * k, up: t.up * k };
  }
  if (f <= t.release) {
    const k = smooth((f - t.cock) / (t.release - t.cock));
    return { ahead: -t.back + (t.back + t.ahead) * k, up: t.up * (1 - k) };
  }
  const k = smooth((f - t.release) / (1 - t.release));
  return { ahead: t.ahead + (t.follow - t.ahead) * k, up: -t.drop * k };
}

/**
 * His stance at the oche: `feet` where he stands (the world, on the floor), `board` its middle and `into` (a dart's
 * way into it: (sin, cos) on the floor), `sight` where the dart will go (null: the board's middle); `f` how far into
 * his throw (null: not throwing), `hand` whether it's his dart to throw at all; `scale` his figure's
 */
export function dartStance(feet: V3, board: V3, into: number, sight: V3 | null, f: number | null, hand = true, scale = FIGURE_SCALE): DartStance {
  const s = scale;
  const fx = Math.sin(into);
  const fz = Math.cos(into);
  const eye = { x: feet.x + fx * DART_FP.lean * s, y: feet.y + DART_FP.eye * s + 0.05, z: feet.z + fz * DART_FP.lean * s };
  const fwd = unit(sub(board, eye));
  const right = unit(cross(fwd, { x: 0, y: 1, z: 0 }));
  const up = cross(right, fwd);
  const at = (o: { ahead: number; right: number; down: number }): V3 => add(add(add(eye, fwd, o.ahead * s), right, o.right * s), up, -o.down * s);
  const rest = at(DART_FP.hand);
  const shoulder = at(DART_FP.shoulder);
  const t = DART_FP.throw;
  const moved = (k: number) => {
    const o = throwOffset(k);
    return add(add(rest, fwd, o.ahead * s), up, o.up * s);
  };
  // (the dart points from his hand at where it'll go, tipped up as it's cocked back)
  const aimOf = (w: V3, cock: number) => unit(add(unit(sub(sight ?? board, w)), up, 0.35 * cock));
  const g = DART_FP.grip;
  const held = (w: V3) => add(add(add(w, up, g.up * s), fwd, g.ahead * s), right, -g.left * s);
  const r = held(moved(t.release));
  const from = add(r, aimOf(r, 0), DART_FP.tip * s);
  if (!hand) return { eye, at: board, shoulder, hand: null, dart: null, from, release: t.release, scale: s };
  const k = f ?? 0;
  const wrist = moved(k);
  const cock = k < t.release ? (k <= t.cock ? smooth(k / t.cock) : 1 - smooth((k - t.cock) / (t.release - t.cock))) : 0;
  const fingers = held(wrist);
  const dir = aimOf(fingers, cock);
  return {
    eye,
    at: board,
    shoulder,
    hand: { wrist, back: right },
    dart: k < t.release ? { tip: add(fingers, dir, DART_FP.tip * s), dir } : null,
    from,
    release: t.release,
    scale: s,
  };
}
