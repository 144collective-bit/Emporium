// Degen's arms in first person with empty hands (fparm.ts, the owner's call 2026-11: premium, jointed, not
// deformed): the elbow's reach, the fist's shape and the sleeves' pieces.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ARM, CREASE, FIST, WRIST, aimPiece, cuffGeometry, fistGeometry, merge, paint, paintFist, sleeveGeometry, sleeveRadius, solveArm, stripeGeometry } from '../src/scripts/city3d/fparm';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e;

test('in reach, the hand lands on the target and both bones keep their lengths', () => {
  const s = V(0.2, -0.27, 0.06);
  const t = V(0.12, -0.12, -0.33);
  const e = new THREE.Vector3();
  const h = new THREE.Vector3();
  solveArm(s, t, V(0.45, -1, 0.15), e, h);
  assert.ok(h.distanceTo(t) < 1e-6, 'on the target');
  assert.ok(near(s.distanceTo(e), ARM.upper), 'upper arm');
  assert.ok(near(e.distanceTo(h), ARM.fore), 'forearm');
});

test('the elbow swings towards the pole: down in the guard, up and out for a hook', () => {
  const s = V(0.2, -0.27, 0.06);
  const t = V(0.12, -0.12, -0.33);
  const e = new THREE.Vector3();
  const h = new THREE.Vector3();
  solveArm(s, t, V(0, -1, 0), e, h);
  const mid = s.clone().add(h).multiplyScalar(0.5);
  assert.ok(e.y < mid.y, 'down');
  solveArm(s, t, V(1, 0.5, 0), e, h);
  assert.ok(e.x > mid.x, 'out');
});

test('out of reach, the arm goes straight towards the target and no further; never folded through itself', () => {
  const s = V(0, 0, 0);
  const e = new THREE.Vector3();
  const h = new THREE.Vector3();
  solveArm(s, V(0, 0, -2), V(0, -1, 0), e, h);
  assert.ok(h.length() <= ARM.upper + ARM.fore + 1e-9 && h.length() > (ARM.upper + ARM.fore) * 0.99);
  assert.ok(h.x === 0 && h.y === 0 && h.z < 0, 'straight at it');
  solveArm(s, V(0, 0, -0.001), V(0, -1, 0), e, h);
  assert.ok(h.length() >= Math.abs(ARM.upper - ARM.fore), 'not through itself');
  assert.ok(Number.isFinite(e.x + e.y + e.z));
});

test('a piece is turned along its bone, its +z as near the face asked as it can be', () => {
  const q = new THREE.Quaternion();
  aimPiece(V(0, 0, 0), V(0, 1, -1), V(0, 0, 1), q);
  const y = V(0, 1, 0).applyQuaternion(q);
  const z = V(0, 0, 1).applyQuaternion(q);
  assert.ok(y.distanceTo(V(0, 1, -1).normalize()) < 1e-6);
  assert.ok(near(y.dot(z), 0) && z.z > 0 && z.y > 0, 'square to the bone, facing as near as it can');
  // (a face along the bone itself still gives a turn)
  aimPiece(V(0, 0, 0), V(0, 0, 1), V(0, 0, 1), q);
  assert.ok(Number.isFinite(q.x + q.y + q.z + q.w));
});

test('the fist: closed, its size, the knuckles out front, the thumb on its side, nothing left over', () => {
  for (const thumb of [-1, 1] as const) {
    const g = fistGeometry(thumb);
    g.computeBoundingBox();
    const b = g.boundingBox!;
    const size = b.getSize(new THREE.Vector3());
    assert.ok(size.x > FIST.width * 0.9 && size.x < FIST.width * 1.2, `wide ${size.x}`);
    assert.ok(b.max.y > FIST.length * 0.85 && b.max.y < FIST.length * 1.1, `long ${b.max.y}`);
    assert.ok(size.z > FIST.depth * 0.8 && size.z < FIST.depth * 1.2, `deep ${size.z}`);
    // (the thumb, the furthest under the palm, is on its own side)
    const pos = g.attributes.position as THREE.BufferAttribute;
    let lowX = 0;
    let lowZ = Infinity;
    for (let i = 0; i < pos.count; i++)
      if (pos.getZ(i) < lowZ && pos.getY(i) > 0.06) {
        lowZ = pos.getZ(i);
        lowX = pos.getX(i);
      }
    assert.ok(lowX * thumb > -0.01, `thumb on side ${thumb}`);
    // (its crease shade rides in `tint` until it's painted: paintFist())
    assert.deepEqual(Object.keys(g.attributes).sort(), ['normal', 'position', 'tint']);
  }
});

test('the smooth fist: one shape, every face out, creases drawn in where the fingers and thumb meet', () => {
  for (const thumb of [-1, 1] as const) {
    const g = fistGeometry(thumb);
    const p = g.attributes.position as THREE.BufferAttribute;
    const n = g.attributes.normal as THREE.BufferAttribute;
    const t = g.attributes.tint as THREE.BufferAttribute;
    // Every face turned the way the surface faces (none inside out, the mirrored hand included)
    let wrong = 0;
    const [a, b, c, e1, e2] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i);
      b.fromBufferAttribute(p, i + 1);
      c.fromBufferAttribute(p, i + 2);
      const f = e1.subVectors(b, a).cross(e2.subVectors(c, a));
      const nn = V(n.getX(i) + n.getX(i + 1) + n.getX(i + 2), n.getY(i) + n.getY(i + 1) + n.getY(i + 2), n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
      if (f.dot(nn) < 0) wrong++;
    }
    assert.equal(wrong, 0, 'faces inside out');
    // Creases: some of it deep in one, most of it clear of any
    let deep = 0;
    for (let i = 0; i < t.count; i++) {
      assert.ok(t.getX(i) >= 0 && t.getX(i) <= 1);
      if (t.getX(i) > CREASE.full * 0.8) deep++;
    }
    assert.ok(deep > t.count * 0.01 && deep < t.count * 0.25, `creases ${deep / t.count}`);
    // Painted: the skin, darker in the creases, never lighter
    const painted = paintFist(g.clone(), '#e8c49a');
    const skin = new THREE.Color('#e8c49a');
    const pt = painted.attributes.tint as THREE.BufferAttribute;
    let darkest = 1;
    for (let i = 0; i < pt.count; i++) {
      assert.ok(pt.getX(i) <= skin.r + 1e-6);
      darkest = Math.min(darkest, pt.getX(i) / skin.r);
    }
    assert.ok(near(darkest, 1 - CREASE.dark, 0.02), `darkest ${darkest}`);
  }
});

test('the sleeves and cuffs: their lengths, round both ends; painted pieces merge into one draw', () => {
  const s = sleeveGeometry(0.058, 0.052, ARM.upper);
  s.computeBoundingBox();
  assert.ok(near(s.boundingBox!.min.y, -0.058, 1e-4) && near(s.boundingBox!.max.y, ARM.upper + 0.052, 1e-4));
  const open = sleeveGeometry(0.05, 0.045, 0.2, false);
  open.computeBoundingBox();
  assert.ok(near(open.boundingBox!.max.y, 0.2, 1e-6), 'open-ended for a cuff');
  const c = cuffGeometry(0.04, 0.037, 0.2, 0.25, 3);
  c.computeBoundingBox();
  assert.ok(c.boundingBox!.min.y >= 0.2 - 0.003 && c.boundingBox!.max.y <= 0.25 + 0.003);
  const st = stripeGeometry(Math.PI / 2, 0.058, 0.052, ARM.upper, 0.03, ARM.upper - 0.01);
  st.computeBoundingBox();
  assert.ok(st.boundingBox!.min.z > 0.05, 'a stripe at +z sits out on +z');
  // (on the sleeve all the way along: never sunk into it, never more than a few millimetres off it)
  const sp = st.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) {
    const out = Math.hypot(sp.getX(i), sp.getZ(i)) - sleeveRadius(0.058, 0.052, ARM.upper, sp.getY(i));
    assert.ok(out > 0 && out < 0.006, `stripe ${out} off the sleeve at ${sp.getY(i)}`);
  }
  const g = merge([paint(s, '#ff0000'), paint(fistGeometry(-1).translate(0, ARM.fore, 0), '#00ff00')]);
  const tint = g.attributes.tint as THREE.BufferAttribute;
  assert.equal(tint.count, g.attributes.position.count);
  assert.ok(tint.getX(0) > 0.9 && tint.getY(0) < 0.1);
  assert.ok(tint.getY(tint.count - 1) > 0.9);
});

// His body's arms read from the eye (the owner's call, 2026-11: "use his real body's clips")
import { makeSkeleton, newPose, poseSkeleton, UPPER_ARM } from '../src/scripts/city3d/skeleton';
import { BODY_TO_ARM, EYE, FP_FIX, GUARD_SHOT, KNUCKLES, SWING, VAULT_ARM, armAhead, blendArm, bodyArm, eyeFrame, eyeSide, newLaidArm, reachArm, swingArm, swingCurve, type BodyJoints } from '../src/scripts/city3d/fparm';
import { IDLE, MOMENTS, airAim, airShare } from '../src/scripts/city3d/fpfeel';

/** His skeleton posed (arms by `arms`), scaled `unit` and facing +z: its head and each arm's joints in the world */
function body(unit: number, arms?: (p: ReturnType<typeof newPose>) => void) {
  const sk = makeSkeleton();
  const p = newPose();
  arms?.(p);
  poseSkeleton(sk, p, [1, 1]);
  sk.root.scale.setScalar(unit);
  sk.root.updateMatrixWorld(true);
  const v = () => new THREE.Vector3();
  const side = (S: 'L' | 'R'): BodyJoints => ({
    shoulder: sk.bones[`arm${S}`].getWorldPosition(v()),
    elbow: sk.bones[`fore${S}`].getWorldPosition(v()),
    hand: sk.bones[`hand${S}`].getWorldPosition(v()),
    back: V(S === 'R' ? 1 : -1, 0, 0).applyQuaternion(sk.bones[`hand${S}`].getWorldQuaternion(new THREE.Quaternion())),
  });
  return { head: sk.bones.head.getWorldPosition(v()), L: side('L'), R: side('R') };
}

test('the eye: in his head, up and forward of the head bone, looking the way he faces', () => {
  const head = V(1, 2, 3);
  const m = eyeFrame(head, V(0, 0.3, 1), 0.66, new THREE.Matrix4());
  const at = new THREE.Vector3().setFromMatrixPosition(m);
  assert.ok(near(at.y - head.y, EYE.up * 0.66) && near(at.z - head.z, EYE.fwd * 0.66) && near(at.x, 1));
  // (-z the way he faces, level: a point ahead of him is ahead of the eye)
  const ahead = V(1, 2, 13).applyMatrix4(m.clone().invert());
  assert.ok(ahead.z < -9 && Math.abs(ahead.x) < 1e-6);
});

test('laid on his body: his arm lengths become the arm\'s, the elbow his own, the fist on his forearm', () => {
  for (const unit of [0.66, 1]) {
    const b = body(unit, (p) => {
      p.arms[0].fwd = p.arms[1].fwd = 0.8;
      p.arms[0].bend = p.arms[1].bend = 1.6;
    });
    const eye = eyeFrame(b.head, V(0, 0, 1), unit, new THREE.Matrix4());
    for (const j of [b.L, b.R]) {
      const l = bodyArm(j, eye, unit, newLaidArm());
      assert.ok(near(l.shoulder.distanceTo(l.elbow), ARM.upper, 1e-4), 'the upper arm');
      assert.ok(near(l.elbow.distanceTo(l.wrist), ARM.fore, 1e-4), 'the forearm');
      // (the elbow is his: his elbow read from the eye, in these metres)
      const mine = j.elbow.clone().applyMatrix4(eye.clone().invert()).multiplyScalar(BODY_TO_ARM / unit);
      assert.ok(mine.distanceTo(l.elbow) < 1e-6);
      assert.ok(near(l.face.length(), 1));
    }
    // (his two arms either side of the eye, both below it)
    const L = bodyArm(b.L, eye, unit, newLaidArm());
    const R = bodyArm(b.R, eye, unit, newLaidArm());
    assert.ok(L.shoulder.x * R.shoulder.x < 0 && L.shoulder.y < 0 && R.shoulder.y < 0);
  }
  assert.ok(near(BODY_TO_ARM * UPPER_ARM, ARM.upper));
});

test('the guard\'s first-person correction: the fists up, in and never at the eye; the arm keeps its lengths', () => {
  const unit = 0.66;
  // (a tight guard: the fists by his chin)
  const b = body(unit, (p) => {
    p.arms[0].fwd = p.arms[1].fwd = 0.45;
    p.arms[0].bend = p.arms[1].bend = 2.4;
  });
  const eye = eyeFrame(b.head, V(0, 0, 1), unit, new THREE.Matrix4());
  for (const j of [b.L, b.R]) {
    const raw = bodyArm(j, eye, unit, newLaidArm());
    const fixed = bodyArm(j, eye, unit, newLaidArm(), 1);
    assert.ok(fixed.wrist.y > raw.wrist.y, 'up');
    assert.ok(Math.abs(fixed.wrist.x) < Math.abs(raw.wrist.x), 'in');
    assert.ok(fixed.wrist.z <= -FP_FIX.near + 1e-3, 'not at the eye');
    assert.ok(near(fixed.shoulder.distanceTo(fixed.elbow), ARM.upper, 1e-4) && near(fixed.elbow.distanceTo(fixed.wrist), ARM.fore, 1e-4));
    // (none of it with the guard down)
    assert.ok(bodyArm(j, eye, unit, newLaidArm(), 0).wrist.distanceTo(raw.wrist) < 1e-9);
  }
});

test('the running swing: a loop, driven up and in to its corner, back out of shot below; the elbow always bent', () => {
  const knuckles = (a: ReturnType<typeof newLaidArm>) => a.wrist.clone().addScaledVector(a.wrist.clone().sub(a.elbow).normalize(), KNUCKLES);
  const inView = (w: THREE.Vector3) => w.z < -0.2 && Math.abs(w.y / w.z) < Math.tan((32.5 * Math.PI) / 180) && w.y < 0;
  for (const side of [1, -1]) {
    for (const lead of [0, 1] as const) {
      for (const [sprint, walk] of [
        [0, 0],
        [1, 0],
        [0, 1],
      ]) {
        let last: THREE.Vector3 | null = null;
        let jumps = 0;
        // (a jump: more than a sixth of the way from back to front in one fiftieth of the stride)
        const span = swingArm(side, 0, lead, sprint, newLaidArm(), walk).wrist.distanceTo(swingArm(side, 1, lead, sprint, newLaidArm(), walk).wrist);
        for (let p = 0; p <= 2.0001; p += 0.02) {
          const a = swingArm(side, p, lead, sprint, newLaidArm(), walk);
          // (the arm's lengths, and the elbow bent all the way: an arm that's never straight, never folded shut)
          assert.ok(near(a.shoulder.distanceTo(a.elbow), ARM.upper, 1e-4) && near(a.elbow.distanceTo(a.wrist), ARM.fore, 1e-4));
          const bend = (a.shoulder.clone().sub(a.elbow).angleTo(a.wrist.clone().sub(a.elbow)) * 180) / Math.PI;
          assert.ok(bend > 45 && bend < 130, `elbow ${bend.toFixed(0)}`);
          // (smooth: never a jump; the drive off the back is quick, so a little more there, out of shot)
          if (last && a.wrist.distanceTo(last) > span / 6) jumps++;
          last = a.wrist.clone();
          // (the back of the fist out and the elbow on its own side; where the fist could be seen, its knuckles within 60
          // degrees of level, the elbow below the wrist and behind it: the forearm up; back by his hip it hangs)
          assert.ok(a.face.x * side > 0 && a.elbow.x * side > 0, `p ${p.toFixed(2)}`);
          const k = knuckles(a);
          if (Math.atan2(-k.y, -k.z) < Math.PI / 3) assert.ok(a.elbow.y < a.wrist.y + 0.02 && a.elbow.z > a.wrist.z, `forearm up at ${p.toFixed(2)}`);
        }
        assert.equal(jumps, 0, 'smooth');
        // At the front (his arm forward: the right as his left foot lands), the fist close to him, as a runner's is (the
        // owner's call, 2026-12-07: "too far out in front of him... they don't have to be in shot"): a forearm's length
        // or less ahead of his shoulder and no higher than it, on its own side and in across the body from the back;
        // walking and jogging under the view, the sprint's peeking in at the bottom; at the back, by his hip, out of shot
        const front = swingArm(side, lead === 0 ? 0 : 1 - SWING.lag, lead, sprint, newLaidArm(), walk);
        const back = swingArm(side, lead === 0 ? 1 : 2 - SWING.lag, lead, sprint, newLaidArm(), walk);
        const ahead = front.shoulder.z - front.wrist.z;
        assert.ok(ahead > 0.1 && ahead < 0.33, `ahead of the shoulder ${ahead.toFixed(2)}`);
        assert.ok(front.wrist.y < front.shoulder.y + 0.03 && front.wrist.x * side > 0, `front ${front.wrist.toArray().map((n) => n.toFixed(2))}`);
        if (!sprint) assert.ok(!inView(knuckles(front)), `under the view ${knuckles(front).toArray().map((n) => n.toFixed(2))}`);
        else assert.ok(Math.atan2(-knuckles(front).y, -knuckles(front).z) < (40 * Math.PI) / 180, 'the sprint\'s peeking in');
        assert.ok(back.wrist.z > back.shoulder.z - 0.1, 'back by his hip');
        assert.ok(Math.abs(front.wrist.x) < Math.abs(back.wrist.x), 'in across the body');
        // (up from the back: walking hardly, as a walker's hand)
        assert.ok(front.wrist.y - back.wrist.y > (walk ? 0.02 : 0.08), 'up');
        assert.ok(!inView(knuckles(back)), 'out of shot at the back');
        // The forearm rolls the back of the fist up as it comes forward (walking, less: SWING.walkLoop)
        assert.ok(front.face.y > back.face.y + (walk ? 0.08 : 0.2), 'rolled');
      }
    }
    // Sprinting it goes higher and further across, walking lower
    const at = (sprint: number, walk = 0) => swingArm(side, 0, 0, sprint, newLaidArm(), walk).wrist;
    assert.ok(at(1).y > at(0).y && Math.abs(at(1).x) < Math.abs(at(0).x));
    assert.ok(at(0, 1).y < at(0).y);
  }
  // The two arms are never twins: on the same beat half a cycle apart, the late one a touch smaller
  const right = swingArm(1, 0, 0, 0, newLaidArm());
  const left = swingArm(-1, 1, 1, 0, newLaidArm());
  assert.ok(Math.abs(right.wrist.x + left.wrist.x) > 1e-3 || Math.abs(right.wrist.y - left.wrist.y) > 1e-3, 'not mirrored');
});

test('the swing\'s timing: a quick drive with a touch of pop, a slower fall back, the loop each way', () => {
  // (the front at 0, the back where the fall ends; the fall takes the longer share)
  assert.ok(near(swingCurve(0).s, 1) && near(swingCurve(1 - SWING.drive).s, -1, 1e-9));
  assert.ok(1 - SWING.drive > SWING.drive, 'the drive quicker than the fall');
  // (past the front just before it ends, with pop; never with none)
  let most = -2;
  for (let c = 1 - SWING.drive; c < 1; c += 0.001) most = Math.max(most, swingCurve(c).s);
  assert.ok(most > 1 && most < 1.3, `pop ${most.toFixed(3)}`);
  most = -2;
  for (let c = 1 - SWING.drive; c < 1; c += 0.001) most = Math.max(most, swingCurve(c, SWING.drive, 0).s);
  assert.ok(most <= 1 + 1e-9);
  // (the loop: out on the way back, in on the drive, none at either end)
  assert.ok(swingCurve((1 - SWING.drive) / 2).l > 0.99 && swingCurve(1 - SWING.drive / 2).l < -0.99);
  assert.ok(Math.abs(swingCurve(0).l) < 1e-9);
  // Blended half way from his own arm to the swing, the arm keeps its lengths and the shoulder goes half way
  const own = swingArm(1, 1, 0, 0, newLaidArm());
  own.shoulder.add(V(0, 0.03, 0.12));
  own.elbow.add(V(0, 0.03, 0.12));
  own.wrist.add(V(0, 0.03, 0.12));
  const zOwn = own.shoulder.z;
  const swing = swingArm(1, 0, 0, 0, newLaidArm());
  const mid = blendArm(own, swing, 0.5);
  assert.ok(near(mid.shoulder.z, (zOwn + swing.shoulder.z) / 2, 1e-6), 'the shoulder half way');
  assert.ok(near(mid.shoulder.distanceTo(mid.elbow), ARM.upper, 1e-4) && near(mid.elbow.distanceTo(mid.wrist), ARM.fore, 1e-4));
});

test('the loose fist: the same size as the tight one, its fingers eased open', () => {
  for (const thumb of [-1, 1] as const) {
    const tight = fistGeometry(thumb);
    const loose = fistGeometry(thumb, 1);
    tight.computeBoundingBox();
    loose.computeBoundingBox();
    const a = tight.boundingBox!.getSize(V(0, 0, 0));
    const b = loose.boundingBox!.getSize(V(0, 0, 0));
    assert.ok(Math.abs(a.x - b.x) < 0.01 && b.y < a.y + 0.03, 'about the same size');
    assert.ok(loose.boundingBox!.max.y > tight.boundingBox!.max.y, 'the fingers further out');
  }
});

// A punch's feel in first person (the owner's call, 2026-11: subtle)
import { PUNCH_FEEL, punchEnvelope, softTop } from '../src/scripts/city3d/fparm';
import { MOVES as FIGHT_MOVES } from '../src/scripts/city3d/fight-sim';

test("a punch's feel: up over its start-up, held while it lands, eased back over its recovery; small and the right way", () => {
  for (const id of ['jab', 'cross', 'hook', 'uppercut'] as const) {
    const m = FIGHT_MOVES[id];
    assert.equal(punchEnvelope(0, m.startup, m.active, m.recovery), 0);
    assert.equal(punchEnvelope(m.startup, m.startup, m.active, m.recovery), 1);
    assert.equal(punchEnvelope(m.startup + m.active + m.recovery, m.startup, m.active, m.recovery), 0);
    let last = 0;
    for (let f = 0; f <= m.startup; f++) {
      const e = punchEnvelope(f, m.startup, m.active, m.recovery);
      assert.ok(e >= last && e >= 0 && e <= 1);
      last = e;
    }
    // (subtle: never more than about three degrees)
    assert.ok(Math.abs(PUNCH_FEEL.turn[id]) < 0.06 && Math.abs(PUNCH_FEEL.lean[id]) < 0.03);
  }
  // (a left hand turns him right, a right hand left: the jab and hook the left, with the left lead)
  assert.ok(PUNCH_FEEL.turn.jab < 0 && PUNCH_FEEL.turn.hook < 0 && PUNCH_FEEL.turn.cross > 0 && PUNCH_FEEL.turn.uppercut > 0);
  // (a hit holds the fight about three frames)
  assert.ok(PUNCH_FEEL.stop > 0.03 && PUNCH_FEEL.stop < 0.08);
});

test('the soft top: a fist well under it is left alone, one rising past it eases under it, never a hard edge', () => {
  assert.ok(Math.abs(softTop(-0.3, -0.03, 0.03) - -0.3) < 1e-4);
  assert.ok(softTop(0.2, -0.03, 0.03) <= -0.03 + 1e-9);
  let last = -Infinity;
  for (let y = -0.2; y < 0.3; y += 0.01) {
    const t = softTop(y, -0.03, 0.03);
    assert.ok(t > last && t < -0.03 + 1e-9, 'rising smoothly, never past it');
    last = t;
  }
});

test('the phone tier\'s fist: the same hand, coarser (about half the triangles)', () => {
  for (const thumb of [-1, 1] as const) {
    const hi = fistGeometry(thumb);
    const lo = fistGeometry(thumb, 0, true);
    hi.computeBoundingBox();
    lo.computeBoundingBox();
    const a = hi.boundingBox!.getSize(V(0, 0, 0));
    const b = lo.boundingBox!.getSize(V(0, 0, 0));
    assert.ok(a.distanceTo(b) < 0.006, `same size ${a.toArray()} ${b.toArray()}`);
    const ratio = lo.attributes.position.count / hi.attributes.position.count;
    assert.ok(ratio < 0.6, `fewer triangles ${ratio}`);
  }
});

test('the wrist: inside every cuff with room to spare (nothing flush), no narrower than the hand above it wants', () => {
  // (the suit's shirt cuff is the tightest: 33 mm at its rim, 12 mm short of the fist; fistsview.ts)
  const g = fistGeometry(1);
  const p = g.attributes.position as THREE.BufferAttribute;
  let widest = 0;
  let narrowest = Infinity;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y > -0.016 && y < -0.008) widest = Math.max(widest, Math.hypot(p.getX(i), p.getZ(i) - WRIST.z));
  }
  for (const y of [0.0, 0.01]) {
    let w = 0;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < 0.002) w = Math.max(w, Math.abs(p.getX(i)));
    narrowest = Math.min(narrowest, w);
  }
  assert.ok(widest < 0.033 - 0.002, `inside the suit's cuff ${widest}`);
  assert.ok(narrowest > 0.026, `no neck ${narrowest}`);
});

// Natural motion (the owner's call, 2026-11: "his arm movements... look robotic", subtle, first person only)
import { ARC, LIFE, SWAY, arcBulge, guardLife, nudgeArm, springStep } from '../src/scripts/city3d/fparm';

test('the guard alive: small, slow, and the two hands never in step', () => {
  const a = V(0, 0, 0);
  const b = V(0, 0, 0);
  const prev = V(0, 0, 0);
  let most = 0;
  let fastest = 0;
  const ys: [number, number][] = [];
  for (let t = 0; t < 30; t += 1 / 60) {
    guardLife(t, 1, a);
    guardLife(t, -1, b);
    most = Math.max(most, a.length(), b.length());
    if (t > 0) fastest = Math.max(fastest, a.distanceTo(prev) * 60);
    prev.copy(a);
    ys.push([a.y, b.y]);
  }
  assert.ok(most < 0.012 && most > 0.003, `small ${most}`);
  assert.ok(fastest < 0.03, `slow ${fastest} m/s`);
  // (correlation of the two hands' rise and fall: they share the breath, never move as one)
  const m = ys.reduce((s, [x, y]) => [s[0] + x / ys.length, s[1] + y / ys.length], [0, 0]);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (const [x, y] of ys) {
    sxy += (x - m[0]) * (y - m[1]);
    sxx += (x - m[0]) ** 2;
    syy += (y - m[1]) ** 2;
  }
  const r = sxy / Math.sqrt(sxx * syy);
  assert.ok(r < 0.8, `not in step ${r}`);
  assert.ok(LIFE.breath.period > 3 && LIFE.breath.period < 6, 'a resting breath');
});

test('the arcs: nothing at either end, all of it half way; outward and forward into the guard', () => {
  assert.ok(near(arcBulge(0), 0) && near(arcBulge(1), 0, 1e-9) && near(arcBulge(0.5), 1));
  assert.ok(arcBulge(-1) === 0 && near(arcBulge(2), 0, 1e-9));
  assert.ok(ARC.guard[0] > 0 && ARC.guard[2] > 0 && Math.hypot(...ARC.guard) < 0.08, 'subtle: under a fist and a half');
});

test('a nudged arm: the fist moved, the arm whole, the elbow on its side', () => {
  const a = newLaidArm();
  a.shoulder.set(0.2, -0.2, 0.05);
  solveArm(a.shoulder, V(0.15, -0.12, -0.3), V(0.4, -0.7, 0.6), a.elbow, a.wrist);
  const was = a.wrist.clone();
  const side = a.elbow.x;
  nudgeArm(a, V(0.01, 0.005, -0.004));
  assert.ok(a.wrist.distanceTo(was.add(V(0.01, 0.005, -0.004))) < 1e-4, 'moved');
  assert.ok(near(a.shoulder.distanceTo(a.elbow), ARM.upper, 1e-4) && near(a.elbow.distanceTo(a.wrist), ARM.fore, 1e-4), 'whole');
  assert.ok(Math.abs(a.elbow.x - side) < 0.02, 'the elbow where it was');
});

test('the weighted sway: pushed back, it swings a little past and settles', () => {
  const s = { x: 1, v: 0 };
  let low = 0;
  for (let t = 0; t < 1.2; t += 1 / 60) {
    springStep(s, 1 / 60, SWAY.spring, SWAY.damp);
    low = Math.min(low, s.x);
  }
  assert.ok(low < -0.03 && low > -0.25, `a little past ${low}`);
  assert.ok(Math.abs(s.x) < 0.02 && Math.abs(s.v) < 0.2, 'settled');
});

import { FOLLOW, followStep, newFollow } from '../src/scripts/city3d/fparm';

test('follow-through: a fist sent out arrives a hair late, swings a little past and settles; a cut is taken at once', () => {
  const f = newFollow();
  const face = V(0, 0, 1);
  const off = V(0, 0, 0);
  followStep(f, V(0, 0, 0), face, 1 / 60, off);
  // (a jab: the target out 5 cm at once)
  const target = V(0, 0, -0.05);
  let past = 0;
  let firstFrame = 0;
  for (let i = 0; i < 40; i++) {
    followStep(f, target, face, 1 / 60, off);
    if (i === 0) firstFrame = -f.at.z;
    past = Math.max(past, -f.at.z - 0.05);
  }
  assert.ok(firstFrame < 0.04 && firstFrame > 0.005, `a hair late ${firstFrame}`);
  assert.ok(past > 0.05 * 0.03 && past < 0.05 * 0.25, `a little past ${past}`);
  assert.ok(f.at.distanceTo(target) < 0.002, 'settled');
  // The same spring at 30 frames a second: it still gets there
  const slow = newFollow();
  followStep(slow, V(0, 0, 0), face, 1 / 30, off);
  for (let i = 0; i < 20; i++) followStep(slow, target, face, 1 / 30, off);
  assert.ok(slow.at.distanceTo(target) < 0.002, 'at 30 fps too');
  // A cut: taken at once
  followStep(f, V(1, 0, 0), face, 1 / 60, off);
  assert.ok(off.length() === 0 && f.at.x === 1);
  // Never more than FOLLOW.most off
  for (let i = 0; i < 5; i++) followStep(f, V(1 - 0.2 * (i + 1) * 0.5, 0, 0), face, 1 / 60, off);
  assert.ok(off.length() <= FOLLOW.most + 1e-9);
});

test('overlap: the fist turns after its forearm, catching up within a few frames', () => {
  const f = newFollow();
  const off = V(0, 0, 0);
  followStep(f, V(0, 0, 0), V(0, 0, 1), 1 / 60, off);
  const turned = V(1, 0, 0);
  followStep(f, V(0, 0, 0), turned, 1 / 60, off);
  assert.ok(f.face.angleTo(turned) > 0.5, 'late');
  for (let i = 0; i < 12; i++) followStep(f, V(0, 0, 0), turned, 1 / 60, off);
  assert.ok(f.face.angleTo(turned) < 0.05, 'caught up');
});

import { TURN_LEAN, turnLean } from '../src/scripts/city3d/fparm';

test('running into a turn: the arms lean into it, more the faster, never past the most, none standing', () => {
  let left = 0;
  for (let i = 0; i < 60; i++) left = turnLean(left, 2, 1, 1 / 60);
  assert.ok(left > 0 && near(left, 2 * TURN_LEAN.gain, 0.01), `into a left turn ${left}`);
  let right = 0;
  for (let i = 0; i < 60; i++) right = turnLean(right, -2, 1, 1 / 60);
  assert.ok(near(right, -left, 1e-9), 'the other way for a right turn');
  let hard = 0;
  for (let i = 0; i < 60; i++) hard = turnLean(hard, 40, 1, 1 / 60);
  assert.ok(near(hard, TURN_LEAN.most, 1e-3), 'never past the most');
  let standing = 0;
  for (let i = 0; i < 60; i++) standing = turnLean(standing, 3, 0, 1 / 60);
  assert.equal(standing, 0);
  // (eased: one frame takes only part of the way)
  assert.ok(turnLean(0, 2, 1, 1 / 60) < 0.5 * 2 * TURN_LEAN.gain);
});

test('Phase 2: walking an even, gentle pendulum; a sprint\'s start throws the arm further; the moments\' arms in shot', () => {
  const knuckles = (a: ReturnType<typeof newLaidArm>) => a.wrist.clone().addScaledVector(a.wrist.clone().sub(a.elbow).normalize(), KNUCKLES);
  const inView = (w: THREE.Vector3) => w.z < -0.2 && Math.abs(w.y / w.z) < Math.tan((32.5 * Math.PI) / 180) && w.y < 0 && Math.abs(w.x / w.z) < 1;
  // (walking: no pop past the front, the drive and the fall even)
  let most = -2;
  for (let c = 0; c <= 1; c += 0.001) most = Math.max(most, swingCurve(c, SWING.walkDrive, SWING.walkSnap).s);
  assert.ok(most < 1.02, `walk pop ${most.toFixed(3)}`);
  for (const side of [1, -1]) {
    // (a sprint's start: the front further ahead and up, still close to him, the arm whole; the sprint's front higher
    // and further ahead than the jog's)
    const plain = swingArm(side, 0, 0, 1, newLaidArm());
    const thrown = swingArm(side, 0, 0, 1, newLaidArm(), 0, 1);
    const jog = swingArm(side, 0, 0, 0, newLaidArm());
    assert.ok(thrown.wrist.z < plain.wrist.z - 0.01 && thrown.wrist.y > plain.wrist.y + 0.01, 'thrown');
    assert.ok(plain.wrist.y > jog.wrist.y + 0.04 && plain.wrist.z < jog.wrist.z, 'the sprint higher and further');
    assert.ok(thrown.shoulder.z - thrown.wrist.z < 0.38, `thrown, still close ${thrown.wrist.toArray().map((n) => n.toFixed(2))}`);
    assert.ok(near(thrown.shoulder.distanceTo(thrown.elbow), ARM.upper, 1e-4) && near(thrown.elbow.distanceTo(thrown.wrist), ARM.fore, 1e-4));
    // (in the air, up and falling, and pulled up at the front: close to him, no higher than his shoulder, on their own
    // side, the elbow bent and below the wrist; in the air higher than a jog's front, thrown up for balance; hanging,
    // out of shot)
    for (const at of [MOMENTS.air.up, MOMENTS.air.fall, MOMENTS.stop.ahead]) {
      const a = reachArm(side, at, 0.4, newLaidArm());
      assert.ok(a.shoulder.z - a.wrist.z < 0.33 && a.wrist.y < a.shoulder.y + 0.03 && a.wrist.x * side > 0, `${at}: ${a.wrist.toArray().map((n) => n.toFixed(2))}`);
      if (at !== MOMENTS.stop.ahead) assert.ok(a.wrist.y > jog.wrist.y, `${at} up for balance`);
      assert.ok(near(a.wrist.distanceTo(new THREE.Vector3(at[0] * side, at[1], at[2])), 0, 1e-3), 'reached');
      const bend = (a.shoulder.clone().sub(a.elbow).angleTo(a.wrist.clone().sub(a.elbow)) * 180) / Math.PI;
      assert.ok(bend > 55 && bend < 140 && a.elbow.y < a.wrist.y + 0.02 && a.elbow.x * side > 0, `elbow ${bend.toFixed(0)}`);
    }
    assert.ok(!inView(knuckles(reachArm(side, MOMENTS.stop.hang, 0, newLaidArm()))), 'hanging out of shot');
    // (falling the fists higher and wider than going up)
    const up = reachArm(side, MOMENTS.air.up, 0, newLaidArm()).wrist;
    const fall = reachArm(side, MOMENTS.air.fall, 0, newLaidArm()).wrist;
    assert.ok(fall.y > up.y && Math.abs(fall.x) > Math.abs(up.x));
  }
});

test('Phase 3: the glance at his hands: both fists in the bottom of the view, apart, the elbows bent, turned over to show the knuckles', () => {
  const knuckles = (a: ReturnType<typeof newLaidArm>) => a.wrist.clone().addScaledVector(a.wrist.clone().sub(a.elbow).normalize(), KNUCKLES);
  const inView = (w: THREE.Vector3) => w.z < -0.2 && Math.abs(w.y / w.z) < Math.tan((32.5 * Math.PI) / 180) && w.y < 0 && Math.abs(w.x / w.z) < 1;
  const r = reachArm(1, IDLE.glance.at, 0.3, newLaidArm());
  const l = reachArm(-1, IDLE.glance.at, 0.3, newLaidArm());
  for (const a of [r, l]) {
    assert.ok(inView(knuckles(a)), `in shot ${knuckles(a).toArray().map((n) => n.toFixed(2))}`);
    const bend = (a.shoulder.clone().sub(a.elbow).angleTo(a.wrist.clone().sub(a.elbow)) * 180) / Math.PI;
    assert.ok(bend > 55 && bend < 140, `elbow ${bend.toFixed(0)}`);
  }
  assert.ok(knuckles(r).x - knuckles(l).x > 0.15, 'apart');
  // (on a phone upright, fistsview.ts lays them closer together, higher and further off: still in shot, apart, bent)
  const T = IDLE.glance.tight;
  const at = IDLE.glance.at;
  const tr = reachArm(1, [at[0] * (1 - T[0]), at[1] + T[1], at[2] - T[2]], 0.3, newLaidArm());
  const tl = reachArm(-1, [at[0] * (1 - T[0]), at[1] + T[1], at[2] - T[2]], 0.3, newLaidArm());
  assert.ok(inView(knuckles(tr)) && inView(knuckles(tl)) && knuckles(tr).x - knuckles(tl).x > 0.1 && knuckles(tr).y > knuckles(r).y);
  const tb = (tr.shoulder.clone().sub(tr.elbow).angleTo(tr.wrist.clone().sub(tr.elbow)) * 180) / Math.PI;
  assert.ok(tb > 55 && tb < 150, `phone elbow ${tb.toFixed(0)}`);
  // (turned over: the back of the fist up and towards the eye)
  const over = reachArm(1, IDLE.glance.at, 0.3 + 0.7 * IDLE.glance.turn, newLaidArm());
  assert.ok(over.face.y > r.face.y + 0.2 && over.face.z > r.face.z);
});

// Each arm keeps to its own side of the view (2026-12-12: the moments' reaches were laid on the skeleton's side, the
// other way round from the eye's, so the fists crossed over on the way up into a glance or a jump and back down)
test("his hands come up on their own sides: each of his arms its side of the eye, and the fists never cross on the way up", () => {
  const unit = 0.66;
  const b = body(unit);
  const eye = eyeFrame(b.head, V(0, 0, 1), unit, new THREE.Matrix4());
  for (const S of ['L', 'R'] as const) {
    const hang = () => bodyArm(b[S], eye, unit, newLaidArm());
    const side = eyeSide(S);
    // (his arm hanging: on that side of the eye)
    assert.ok(hang().shoulder.x * side > 0.05 && hang().wrist.x * side > 0, `${S} hangs on the eye's ${side > 0 ? 'right' : 'left'}`);
    for (const [name, at, roll] of [
      ['the glance', IDLE.glance.at, 0.3],
      ['a jump', MOMENTS.air.up, 0.35],
      ['a fall', MOMENTS.air.fall, 0.35],
      ['pulling up', MOMENTS.stop.ahead, 0.4],
    ] as const) {
      let last: THREE.Vector3 | null = null;
      for (let w = 0; w <= 1.0001; w += 0.05) {
        const a = blendArm(hang(), reachArm(side, at, roll, newLaidArm()), w);
        assert.ok(a.shoulder.x * side > 0.05 && a.wrist.x * side > 0.02, `${name}, ${S} at ${w.toFixed(2)}: on its own side (${a.wrist.x.toFixed(3)})`);
        assert.ok(near(a.shoulder.distanceTo(a.elbow), ARM.upper, 1e-4) && a.elbow.distanceTo(a.wrist) < ARM.fore + 1e-4, 'the arm whole');
        if (last) assert.ok(a.wrist.distanceTo(last) < 0.06, `${name}: no jump on the way`);
        last = a.wrist.clone();
      }
      // (laid on the other side, as it was, the fist crosses the middle: this is what the check is for)
      const wrong = [0.25, 0.5, 0.75].map((w) => blendArm(hang(), reachArm(-side, at, roll, newLaidArm()), w).wrist.x * side);
      assert.ok(Math.min(...wrong) < 0.02, `${name}: the other side would cross`);
    }
  }
});

test('over a low vault: an arm shows while its hand could be in the view, not under or behind him', () => {
  const a = newLaidArm();
  const at = (x: number, y: number, z: number, pitch = 0) => armAhead((a.wrist.set(x, y, z), a), pitch);
  assert.ok(at(0.2, -0.2, -0.3), 'reaching for the top');
  assert.ok(at(0.2, -0.3, -0.3), 'on the top, at the bottom of the view');
  assert.ok(!at(0.2, -0.5, -VAULT_ARM.ahead + 0.001), 'beside him');
  assert.ok(!at(0.2, -0.5, 0.2), 'behind him');
  // (under him: more than `under` below the way he looks; looking down brings it back, looking up takes it sooner)
  assert.ok(!at(0.2, -0.5, -0.3), 'under him');
  assert.ok(at(0.2, -0.5, -0.3, -0.5), 'looking down at it');
  assert.ok(!at(0.2, -0.3, -0.3, 0.3), 'looking up, away from it');
  assert.ok(VAULT_ARM.under > 0.61 && VAULT_ARM.under < 1.2, 'past the bottom of the view (half of 70 degrees), short of straight down');
  // (his arms hanging by his sides: nothing of them shows as he lands)
  const b = body(0.66);
  const eye = eyeFrame(b.head, V(0, 0, 1), 0.66, new THREE.Matrix4());
  for (const S of ['L', 'R'] as const) assert.ok(!armAhead(bodyArm(b[S], eye, 0.66, newLaidArm())));
});

// On a phone upright the running arms hang as on any screen (the owner's call, 2026-12-07: natural, not always in
// shot), their front brought in towards the gap between the touch controls; walking and jogging out of shot under
// the buttons, the sprint's fist peeking in at the bottom edge, over a button only briefly
import { centreOf, layoutFor } from '../src/scripts/city3d/touchlayout';

test('on a phone upright, the running fists out of shot or peeking at the bottom, over the buttons only briefly; wide screens untouched', () => {
  // (a wide screen: no change at all)
  for (const phase of [0, 0.5, 1, 1.5])
    for (const sprint of [0, 1]) {
      const a = swingArm(1, phase, 0, sprint, newLaidArm());
      const b = swingArm(1, phase, 0, sprint, newLaidArm(), 0, 0, 0);
      assert.ok(a.wrist.distanceTo(b.wrist) < 1e-9);
    }
  for (const [W, H] of [[375, 667], [320, 568], [390, 844]]) {
    const aspect = W / H;
    const tight = THREE.MathUtils.clamp((1.3 - aspect) / 0.8, 0, 1);
    const L = layoutFor(W, H, 'fists');
    const spots = [...Object.values(L.buttons), L.stick].map((s) => {
      const [x, y] = centreOf(s!, W, H);
      return { x, y, r: (s!.d * L.scale) / 2 };
    });
    // (where the knuckles land on the screen, from the eye: running, the arms aren't held off the eye, fistsview.ts)
    const screen = (a: ReturnType<typeof newLaidArm>, fov: number) => {
      const k = a.wrist.clone().addScaledVector(a.wrist.clone().sub(a.elbow).normalize(), 0.07);
      const t = Math.tan((fov * Math.PI) / 360);
      // (by his hip, level with the eye or behind it: nowhere on the screen)
      if (k.z > -0.05) return { x: W / 2, y: Infinity };
      return { x: ((k.x / -k.z / (t * aspect)) * 0.5 + 0.5) * W, y: (0.5 - (k.y / -k.z / t) * 0.5) * H };
    };
    const covers = (p: { x: number; y: number }) => p.y < H && spots.some((s) => Math.hypot(p.x - s.x, p.y - s.y) < s.r + 12);
    for (const [sprint, walk] of [[0, 1], [0, 0], [1, 0]]) {
      const fov = 72 + 6 * sprint;
      let over = 0;
      let top = Infinity;
      for (let i = 0; i < 80; i++) {
        const p = screen(swingArm(1, (i / 80) * 2, 0, sprint, newLaidArm(), walk, 0, tight), fov);
        if (covers(p)) over++;
        top = Math.min(top, p.y);
      }
      if (!sprint) assert.ok(top > H && over === 0, `${W}x${H} walk ${walk}: out of shot (top ${top.toFixed(0)})`);
      else assert.ok(top < H && top > H * 0.8 && over < 80 * 0.25, `${W}x${H} sprint: peeking at the bottom (top ${top.toFixed(0)}, over a button ${over} of 80)`);
    }
  }
});

// On a phone upright the guard's fists stay inside the view's sides (the owner's call, 2026-12-12: the clips' guard
// holds one fist wider than the other, and it sat half off the screen's edge)
test("on a phone upright the guard's fists stay inside the view's sides: one held wide is brought in, eased; a wide screen untouched", () => {
  const unit = 0.66;
  // (a guard with one fist held wide, as the clips have it)
  const b = body(unit, (p) => {
    p.arms[0].fwd = p.arms[1].fwd = 0.45;
    p.arms[0].bend = p.arms[1].bend = 2.4;
    p.arms[1].out = 0.9;
  });
  const eye = eyeFrame(b.head, V(0, 0, 1), unit, new THREE.Matrix4());
  for (const [W, H] of [[375, 667], [320, 568], [390, 844]]) {
    const shot = { wide: Math.tan((36 * Math.PI) / 180) * (W / H), back: 0.17, tight: 1 };
    const most = (z: number) => shot.wide * GUARD_SHOT.inShot * (shot.back - z);
    let over = 0;
    for (const j of [b.L, b.R]) {
      const plain = bodyArm(j, eye, unit, newLaidArm(), 1);
      const kept = bodyArm(j, eye, unit, newLaidArm(), 1, 1, shot);
      if (Math.abs(plain.wrist.x) > most(plain.wrist.z) + 0.01) over++;
      assert.ok(Math.abs(kept.wrist.x) <= most(kept.wrist.z) + 1e-3, `${W}x${H}: in (${kept.wrist.x.toFixed(3)} of ${most(kept.wrist.z).toFixed(3)})`);
      assert.ok(kept.wrist.x * plain.wrist.x > 0 && Math.abs(kept.wrist.x) <= Math.abs(plain.wrist.x) + 1e-9, 'its own side, never further out');
      assert.ok(near(kept.shoulder.distanceTo(kept.elbow), ARM.upper, 1e-4) && near(kept.elbow.distanceTo(kept.wrist), ARM.fore, 1e-4), 'the arm whole');
      // (the whole fist on the screen: its knuckles' place, and half the fist's width either side)
      const k = kept.wrist.clone().addScaledVector(kept.wrist.clone().sub(kept.elbow).normalize(), KNUCKLES);
      const x = Math.abs(k.x) + 0.045;
      assert.ok(x / (shot.back - k.z) < shot.wide, `${W}x${H}: the fist in shot (${(x / (shot.back - k.z) / shot.wide).toFixed(2)} of the way out)`);
      // (eased in as the guard comes up and as the screen narrows: no jump)
      let last = bodyArm(j, eye, unit, newLaidArm(), 0, 1, shot).wrist.clone();
      assert.ok(last.distanceTo(bodyArm(j, eye, unit, newLaidArm()).wrist) < 1e-9, 'none of it with the guard down');
      for (let g = 0.05; g <= 1.0001; g += 0.05) {
        const w = bodyArm(j, eye, unit, newLaidArm(), g, 1, shot).wrist;
        assert.ok(w.distanceTo(last) < 0.04, `no jump at ${g.toFixed(2)}`);
        last = w.clone();
      }
      last = plain.wrist.clone();
      for (let t = 0; t <= 1.0001; t += 0.1) {
        const w = bodyArm(j, eye, unit, newLaidArm(), 1, 1, { ...shot, tight: t }).wrist;
        if (t === 0) assert.ok(w.distanceTo(plain.wrist) < 1e-9, 'a wide screen: untouched');
        assert.ok(Math.abs(w.x) <= Math.abs(last.x) + 1e-9 && w.distanceTo(last) < 0.04, `the narrower the further in, no jump (${t.toFixed(1)})`);
        last = w.clone();
      }
    }
    assert.ok(over >= 1, `${W}x${H}: the wide fist was out before`);
  }
});

// In the air on a phone upright the fists come up into shot (the owner's call, 2026-12-12: the lower corners they
// rise to on a wide screen are off the sides of an upright phone)
test("a jump on a phone upright: both fists up in shot, apart, on their own sides; a wide screen's as it was", () => {
  const aim = [0, 0, 0];
  for (const rise of [1, 0, -1]) {
    airAim(rise, 0, aim);
    const t = (1 - rise) / 2;
    for (let i = 0; i < 3; i++) assert.ok(near(aim[i], MOMENTS.air.up[i] + (MOMENTS.air.fall[i] - MOMENTS.air.up[i]) * t), 'a wide screen: the corners');
  }
  // (the reach's share: as it is on a wide screen; on a phone all of it sooner, a standing hop being over in a third
  // of a second; never a jump, never past all of it)
  for (let a = 0; a <= 1.0001; a += 0.05) {
    assert.ok(near(airShare(a, 0), a), 'a wide screen: as it was');
    assert.ok(airShare(a, 1) >= a - 1e-9 && airShare(a, 1) <= 1 && airShare(a + 0.05, 1) - airShare(a, 1) < 0.05 * (1 + MOMENTS.air.quick) + 1e-9);
  }
  assert.ok(airShare(0, 1) === 0 && near(airShare(0.7, 1), 1), 'all of it by the time a hop is at its top');
  for (const [W, H] of [[375, 667], [320, 568], [390, 844]]) {
    const aspect = W / H;
    const tight = THREE.MathUtils.clamp((1.3 - aspect) / 0.8, 0, 1);
    const tan = Math.tan((36 * Math.PI) / 180);
    for (const rise of [1, 0, -1]) {
      const at = airAim(rise, tight, aim);
      const seen = [1, -1].map((side) => {
        const a = reachArm(side, at, 0.35, newLaidArm());
        assert.ok(near(a.shoulder.distanceTo(a.elbow), ARM.upper, 1e-4) && near(a.elbow.distanceTo(a.wrist), ARM.fore, 1e-4), 'the arm whole');
        assert.ok(near(a.wrist.distanceTo(new THREE.Vector3(at[0] * side, at[1], at[2])), 0, 1e-3), 'reached');
        const bend = (a.shoulder.clone().sub(a.elbow).angleTo(a.wrist.clone().sub(a.elbow)) * 180) / Math.PI;
        assert.ok(bend > 55 && bend < 150 && a.elbow.x * side > 0 && a.wrist.x * side > 0.03, `elbow ${bend.toFixed(0)}`);
        // (where the fist is on the screen, across and down, each a share of the way from the middle to the edge:
        // its middle, about 0.1 along the forearm past the wrist, and its far end, about 0.2)
        const on = (d: number) => {
          const k = a.wrist.clone().addScaledVector(a.wrist.clone().sub(a.elbow).normalize(), d);
          return { x: (k.x * side) / -k.z / (tan * aspect), y: -k.y / -k.z / tan };
        };
        return { mid: on(0.1), tip: on(0.2) };
      });
      for (const p of seen) {
        assert.ok(p.mid.x > 0.3 && p.mid.x < 0.8 && p.mid.y > 0.3 && p.mid.y < 0.8, `${W}x${H} rise ${rise}: in shot, low (${p.mid.x.toFixed(2)} out, ${p.mid.y.toFixed(2)} down)`);
        // (the forearms upright enough that the fists don't lean in to meet in the middle, or up to eye height)
        assert.ok(p.tip.x > 0.15 && p.tip.y > 0.15, `${W}x${H} rise ${rise}: apart (the far end ${p.tip.x.toFixed(2)} out, ${p.tip.y.toFixed(2)} down)`);
      }
    }
    // (on a wide screen's numbers they'd be off this one's sides: what the change is for)
    const wide = reachArm(1, airAim(1, 0, aim), 0.35, newLaidArm()).wrist;
    assert.ok(wide.x / -wide.z / (tan * aspect) > 1, `${W}x${H}: the corners are off its sides`);
  }
});
