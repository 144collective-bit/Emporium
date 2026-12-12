// A climb from his eyes (docs/climb-plan.md Phase 4; climbview.ts): the eye in his head through the climb and never
// in the wall or nearer it than the lens's near plane reaches, moving without a jump; the look tipped up to his hands
// as he hangs, down the far side astride the top, level again by the end; his hands in shot as he catches the top
// (an upright phone too) and each in turn up a fence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FIGURE_SCALE, UPPER_ARM, makeSkeleton, newPose, poseSkeleton } from '../src/scripts/city3d/skeleton';
import { OVER } from '../src/scripts/city3d/vault';
import { AT, STAGES, wallAt, wallPlan, wallPose, wallWorld, type WallWay } from '../src/scripts/city3d/wallclimb';
import { CLIMB_CAM, CLIMB_VIEW, aimTip, clearOf, climbAmt, climbBack, climbCamAz, climbDown, climbHands, climbLook, climbSqueeze, climbTip, climbView, tipStep, VAULT_VIEW, vaultEye } from '../src/scripts/city3d/climbview';
import { EYE } from '../src/scripts/city3d/fparm';
import { LENS } from '../src/scripts/city3d/lens';

const K = FIGURE_SCALE;
const R = 0.17;
const way = (h: number, d: number, g1 = 0, sgn: 1 | -1 = 1, dir = 0, mesh = false): WallWay => ({ dir, x0: 3, z0: -2, near: 0.5, far: 0.5 + d, top: h, g0: 0, g1, len: 0.5 + d + OVER.land + R, sgn, mesh });
const CASES: [number, number, number, (1 | -1)?, number?, boolean?][] = [
  [1.0, 0.16, 0],
  [1.2, 0.4, 0],
  [1.6, 0.5, 0.15],
  [1.8, 0.3, 0],
  [1.8, 0.3, -0.4],
  [1.5, 0.3, 0, -1, 2.1],
  [1.03, 0.08, 0, 1, 0, true],
  [1.35, 0.1, 0, 1, 0.7, true],
  [1.6, 0.12, 0, -1, 4, true],
  [2.6, 0.08, 0, 1, 0, true],
  [2.2, 0.2, -0.3, 1, 0, true],
];
const sk = makeSkeleton();
const v = new THREE.Vector3();
const w = new THREE.Vector3();

const mid = new THREE.Vector3();
/**
 * The view at `t` as walk.ts makes it, on a screen of `aspect`: the camera's place (the standing eye blended to the
 * eye in his head, back from it on a narrow screen, kept clear of the wall) and the look's tip (to his hands or the
 * stage's)
 */
function viewAt(o: WallWay, t: number, aspect: number, cam: THREE.Vector3, tipNow = 1) {
  const { at, hold } = eyeAt(o, t, cam);
  const c = climbView(o, t);
  const fx = Math.sin(at.face);
  const fz = Math.cos(at.face);
  // (the standing eye: over where he is)
  w.set(at.x, at.y + 1.2 * K + 0.05, at.z);
  const back = climbBack(aspect, !!o.mesh, tipNow) * c.amt;
  cam.lerpVectors(w, cam, c.amt);
  cam.x -= fx * back;
  cam.z -= fz * back;
  const moved = clearOf(o, cam, cam);
  sk.bones.handL.getWorldPosition(mid).add(sk.bones.handR.getWorldPosition(w)).multiplyScalar(0.5);
  return { at, hold, c, moved, tip: climbLook(c, aimTip(cam, mid)) };
}

/** The whole climb frame by frame at 60 a second, as walk.ts plays it: the camera, and the look's tip following where it's wanted */
function play(o: WallWay, aspect: number) {
  const pl = wallPlan(o);
  const frames: { t: number; stage: string; face: number; amt: number; cam: THREE.Vector3; tip: number; sh: THREE.Vector3[]; hands: { at: THREE.Vector3; planted: boolean }[] }[] = [];
  let tip = 0;
  for (let t = 0; t <= pl.dur; t += 1 / 60) {
    const cam = new THREE.Vector3();
    const f = viewAt(o, t, aspect, cam, tip);
    tip = tipStep(tip, f.tip, 1 / 60);
    frames.push({ t, stage: f.at.stage, face: f.at.face, amt: f.c.amt, cam, tip, sh: [sk.bones.armL.getWorldPosition(new THREE.Vector3()), sk.bones.armR.getWorldPosition(new THREE.Vector3())], hands: f.hold.hands.map((hd) => ({ at: wallWorld(o, hd.at, new THREE.Vector3()), planted: hd.planted && hd.w >= 1 })) });
  }
  return { pl, frames };
}

/** His figure posed at `t`, and the eye in his head (as walk.ts reads it) */
function eyeAt(o: WallWay, t: number, out: THREE.Vector3) {
  const at = wallAt(o, t);
  const p = newPose();
  const hold = wallPose(p, o, t, 1, at.x, at.y, at.z, at.face, K)!;
  poseSkeleton(sk, p);
  sk.root.position.set(at.x, at.y, at.z);
  sk.root.rotation.set(0, at.face, 0);
  sk.root.scale.setScalar(K);
  sk.root.updateMatrixWorld(true);
  const unit = sk.bones.armR.getWorldPosition(v).distanceTo(sk.bones.foreR.getWorldPosition(w)) / UPPER_ARM;
  sk.bones.head.getWorldPosition(out);
  out.y += CLIMB_VIEW.eye.up * unit;
  out.x += Math.sin(at.face) * CLIMB_VIEW.eye.fwd * unit;
  out.z += Math.cos(at.face) * CLIMB_VIEW.eye.fwd * unit;
  return { at, hold };
}
/** How far a point is from the wall (its faces along the way and its top; below 0 inside it) */
function gap(o: WallWay, p: { x: number; y: number; z: number }) {
  const s = (p.x - o.x0) * Math.sin(o.dir) + (p.z - o.z0) * Math.cos(o.dir);
  const ds = Math.max(o.near - s, s - o.far);
  const dy = p.y - o.top;
  return ds > 0 && dy > 0 ? Math.hypot(ds, dy) : Math.max(ds, dy);
}

test('the eye is the arm view\'s (fparm.ts) and clear of the wall by more than the lens\'s nearest near plane reaches', () => {
  assert.deepEqual(CLIMB_VIEW.eye, EYE);
  // (the near plane's corner at first person's widest view: 70 degrees and a wide screen)
  const corner = LENS.min * Math.hypot(1, Math.tan((35 * Math.PI) / 180) * Math.hypot(1, 16 / 9));
  assert.ok(CLIMB_VIEW.clear > corner, `${CLIMB_VIEW.clear} clear, the near plane's corner ${corner.toFixed(3)} out`);
});

test('how much of the view is the climb\'s: none setting off, all of it from the catch to letting go, none by the end; the look to his hands and over the top, never snapping', () => {
  for (const [h, d, g1, sgn, dir, mesh] of CASES) {
    const o = way(h, d, g1, sgn, dir, mesh);
    const pl = wallPlan(o);
    assert.equal(climbAmt(pl, 0), 0);
    assert.equal(climbTip(pl, 0), 0);
    assert.equal(climbHands(pl, 0), 0);
    assert.ok(Math.abs(climbAmt(pl, pl.dur)) < 1e-9 && Math.abs(climbTip(pl, pl.dur)) < 1e-9 && Math.abs(climbHands(pl, pl.dur)) < 1e-9);
    for (let t = 0; t <= pl.dur; t += 1 / 120) {
      const c = climbView(o, t);
      const b = climbView(o, Math.max(0, t - 1 / 120));
      assert.ok(Math.abs(c.amt - b.amt) < 0.06 && Math.abs(c.tip - b.tip) < 0.05 && Math.abs(c.hands - b.hands) < 0.12, `${h} high at ${t.toFixed(2)} (${c.stage}): a jump in the view's shares`);
      if (t >= pl.ends[AT.jump] && t <= pl.ends[AT.drop] - 1e-9) assert.equal(c.amt, 1, `${h} high at ${t.toFixed(2)}`);
      assert.ok(c.amt >= 0 && c.amt <= 1 && c.hands >= 0 && c.hands <= 1);
    }
    for (const aspect of [16 / 9, 390 / 844]) {
      const { frames } = play(o, aspect);
      const pl = wallPlan(o);
      let up = 0;
      let down = 0;
      frames.forEach((f, n) => {
        const where = `${h} high at ${f.t.toFixed(2)} (${f.stage}), aspect ${aspect.toFixed(2)}`;
        // (a frame's turn of the look: never a snap)
        if (n) assert.ok(Math.abs(f.tip - frames[n - 1].tip) < 0.09, `${where}: the look turned ${(f.tip - frames[n - 1].tip).toFixed(3)} in a frame`);
        assert.ok(f.tip >= CLIMB_VIEW.aim[0] - 1e-9 && f.tip <= CLIMB_VIEW.aim[1] + 1e-9, where);
        // (hanging from the top he looks up at his hands; astride it, down the far side)
        if (f.stage === 'catch') up = Math.max(up, f.tip);
        if (f.stage === 'shift') down = Math.min(down, f.tip);
      });
      // (a fence gone up hand over hand is caught lower, in front of him)
      if (!pl.scale) assert.ok(up > 0.3, `${h} high: looks up at the catch (${up})`);
      assert.ok(down < -0.35, `${h} high: looks down astride it (${down})`);
      assert.ok(Math.abs(frames[frames.length - 1].tip) < 0.08, `${h} high: level again by the end (${frames[frames.length - 1].tip})`);
    }
  }
  // (every stage has its tip and its share on his hands)
  assert.deepEqual(Object.keys(CLIMB_VIEW.tip), [...STAGES]);
  assert.deepEqual(Object.keys(CLIMB_VIEW.hands), [...STAGES]);
  // (the eye back from his head: a little at a wall, more at a fence, more again on an upright phone)
  assert.equal(climbBack(16 / 9), CLIMB_VIEW.wallBack);
  assert.equal(climbBack(4 / 3), CLIMB_VIEW.wallBack);
  assert.equal(climbBack(390 / 844), CLIMB_VIEW.back);
  assert.ok(climbBack(0.9) > CLIMB_VIEW.wallBack && climbBack(0.9) < CLIMB_VIEW.back);
  assert.equal(climbBack(16 / 9, true), CLIMB_VIEW.fenceBack);
  assert.equal(climbBack(390 / 844, true), CLIMB_VIEW.back);
  // (less the further down he looks: his shoulders, under his eye, never up in the bottom of the view)
  for (const tip of [-1, -0.6, -0.3, 0, 0.2, 0.5])
    for (const [aspect, mesh] of [[16 / 9, false], [16 / 9, true], [390 / 844, true]] as const) {
      const back = climbBack(aspect, mesh, tip);
      assert.ok(back >= 0 && back <= climbBack(aspect, mesh));
      // (the shoulders' place from the eye: under the bottom edge of a 70 degree view, tipped)
      if (back > 0) assert.ok(-Math.atan2(CLIMB_VIEW.shoulder, back) < tip - (35 * Math.PI) / 180, `${tip}: his shoulders in shot ${back} back`);
    }
  assert.ok(climbBack(390 / 844, true, -0.6) < 0.05 && climbBack(390 / 844, true, 0.5) === CLIMB_VIEW.back);
  assert.equal(climbSqueeze(16 / 9), 1);
  assert.equal(climbSqueeze(390 / 844), CLIMB_VIEW.squeeze);
  assert.equal(climbSqueeze(16 / 9, true), 1);
  assert.ok(Math.abs(climbSqueeze(390 / 844, true) - CLIMB_VIEW.squeezeMesh) < 1e-9);
});

test('kept clear of the wall: a point in it or by it is moved out, round its edge without a jump; one clear of it is left', () => {
  const o = way(1.5, 0.3);
  const p = { x: 0, y: 0, z: 0 };
  const out = { x: 0, y: 0, z: 0 };
  const C = CLIMB_VIEW.clear;
  // (a path up its near face, over its top and down its far face, a few centimetres off it, and one through it)
  for (const off of [0.02, 0.06, -0.03]) {
    let last: { x: number; y: number; z: number } | null = null;
    for (let i = 0; i <= 400; i++) {
      const u = i / 400;
      const s = u < 0.4 ? o.near - off : u < 0.6 ? o.near - off + ((u - 0.4) / 0.2) * (o.far - o.near + 2 * off) : o.far + off;
      const y = u < 0.4 ? 0.9 + (u / 0.4) * (o.top - 0.9 + off) : u < 0.6 ? o.top + off : o.top + off - ((u - 0.6) / 0.4) * 0.6;
      [p.x, p.y, p.z] = [o.x0 + Math.sin(o.dir) * s, y, o.z0 + Math.cos(o.dir) * s];
      const moved = clearOf(o, p, out);
      assert.ok(gap(o, out) >= C - 1e-6, `${off} off at ${u}: ${gap(o, out)}`);
      assert.ok(moved <= C + Math.abs(off) + 0.16, `${moved}`);
      // (through its middle the nearer way out changes sides: only that jumps)
      if (last && off > 0) assert.ok(Math.hypot(out.x - last.x, out.y - last.y, out.z - last.z) < 0.03, `${off} off at ${u}: a jump`);
      last = { ...out };
    }
  }
  [p.x, p.y, p.z] = [o.x0, 1.2, o.z0 + o.near - C - 0.01];
  assert.equal(clearOf(o, p, out), 0);
  assert.deepEqual(out, p);
  [p.x, p.y, p.z] = [o.x0, o.top + C + 0.01, o.z0 + (o.near + o.far) / 2];
  assert.equal(clearOf(o, p, out), 0);
});

test('through every climb: the camera never in the wall, his eye moved little to keep it clear, and without a jump', () => {
  const cam = new THREE.Vector3();
  const last = new THREE.Vector3();
  for (const [h, d, g1, sgn, dir, mesh] of CASES) {
    const o = way(h, d, g1, sgn, dir, mesh);
    const pl = wallPlan(o);
    for (const aspect of [16 / 9, 390 / 844]) {
      for (let t = 0; t <= pl.dur; t += 1 / 120) {
        const { at, moved } = viewAt(o, t, aspect, cam);
        const where = `${h} high, ${d} thick at ${t.toFixed(2)} (${at.stage}), aspect ${aspect.toFixed(2)}`;
        assert.ok(gap(o, cam) >= CLIMB_VIEW.clear - 1e-6, `${where}: ${gap(o, cam).toFixed(3)} from it`);
        assert.ok(moved < 0.16, `${where}: his eye ${moved.toFixed(3)} out of his head`);
        if (t > 0) assert.ok(cam.distanceTo(last) < 0.05, `${where}: the camera jumped ${cam.distanceTo(last).toFixed(3)}`);
        last.copy(cam);
      }
    }
  }
});

test('his hands in shot: both on the top as he catches it (an upright phone too), up and down a fence, and his grip as he lets himself down', () => {
  const cam = new THREE.PerspectiveCamera(70, 1, 0.05, 100);
  const fwd = new THREE.Vector3();
  for (const [h, d, g1, sgn, dir, mesh] of CASES) {
    const o = way(h, d, g1, sgn, dir, mesh);
    for (const aspect of [16 / 9, 390 / 844]) {
      const { pl, frames } = play(o, aspect);
      const name = `${h} high, aspect ${aspect.toFixed(2)}`;
      cam.aspect = aspect;
      cam.updateProjectionMatrix();
      /** Whether each hand's hold is in the view that frame (looking the way he faces, tipped) */
      const inShot = (f: (typeof frames)[number]) => {
        cam.position.copy(f.cam);
        fwd.set(Math.sin(f.face) * Math.cos(f.tip), Math.sin(f.tip), Math.cos(f.face) * Math.cos(f.tip));
        cam.lookAt(v.copy(f.cam).add(fwd));
        cam.updateMatrixWorld(true);
        // (his arms drawn nearer his middle on a narrow screen: fistsview.ts)
        const [rx, rz] = [-Math.cos(f.face), Math.sin(f.face)];
        const k = climbSqueeze(aspect, !!o.mesh) - 1;
        return f.hands.map((hd) => {
          const lat = (hd.at.x - f.cam.x) * rx + (hd.at.z - f.cam.z) * rz;
          const at = w.copy(hd.at);
          at.x += rx * lat * k;
          at.z += rz * lat * k;
          const ahead = v.copy(at).sub(f.cam).dot(fwd) > 0;
          const n = at.project(cam);
          return ahead && Math.abs(n.x) < 1 && Math.abs(n.y) < 1;
        });
      };
      // (hanging from the catch's end, up a fence, into the pull; then off the top, down the far side to letting go:
      // both hands in shot nearly all of it (one passes the view's edge as his face passes the top, or as it moves up
      // a fence on a phone), one or the other always)
      const spans: [string, number, number][] = [
        ['hanging from the top', pl.ends[AT.catch] - 0.04, pl.ends[AT.scale] + 0.1],
        // (off the top his hands are under him at his sides: in shot once he's sunk a little; on an upright phone,
        // too narrow for both while he looks down at them, once he hangs from them)
        ['letting himself down', aspect > 1 ? pl.ends[AT.dismount] + 0.2 : pl.ends[AT.lower] - 0.12, pl.ends[AT.descend] - 0.02],
      ];
      {
        const worst: Record<string, number> = {};
        for (const f of frames) {
          if (f.amt < 0.99) continue;
          inShot(f);
          const [rx, rz] = [-Math.cos(f.face), Math.sin(f.face)];
          const k = climbSqueeze(aspect, !!o.mesh) - 1;
          for (const q of f.sh) {
            const lat = (q.x - f.cam.x) * rx + (q.z - f.cam.z) * rz;
            const at = q.clone();
            at.x += rx * lat * k;
            at.z += rz * lat * k;
            const ahead = at.clone().sub(f.cam).dot(fwd) > 0;
            const n = at.project(cam);
            if (ahead && Math.abs(n.x) < 1.15) worst[f.stage] = Math.max(worst[f.stage] ?? -9, n.y);
          }
        }
        // (his shoulders, where his arms start, never up in the view: under its bottom edge, or just at it)
        for (const [stage, y] of Object.entries(worst)) assert.ok(y < -0.9, `${name}: his shoulders in shot (${stage}, ${y.toFixed(2)})`);
      }
      for (const [what, from, to] of spans) {
        const seen = [0, 0];
        let either = 0;
        let n = 0;
        for (const f of frames) {
          if (f.t < from || f.t > to) continue;
          const ok = inShot(f);
          ok.forEach((k, i) => (seen[i] += k ? 1 : 0));
          if (ok[0] || ok[1]) either++;
          n++;
        }
        assert.ok(n > 3 && seen[0] >= n * 0.8 && seen[1] >= n * 0.8 && either >= n * 0.9, `${name}: ${what}, his hands in shot ${seen} of ${n} (one or other ${either})`);
      }
    }
  }
});

test('the third-person camera past the top (Phase 5): round to the side with room, the nearer one; left alone where it has room', () => {
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  // (a wall across the way `dir`, he lands `gap` past it: how far back a camera can sit along `az` before it meets the wall)
  const roomBy = (dir: number, gap: number, want: number, blocked: (az: number) => boolean = () => false) => (az: number) => {
    if (blocked(az)) return 0.4;
    const back = -Math.cos(az - dir);
    return back > 1e-6 ? Math.min(want, gap / back) : want;
  };
  for (const dir of [0, 1.1, -2.4, 3.1]) {
    const want = 3;
    const room = roomBy(dir, 0.32, want);
    // (behind him, the wall in the way: round to a side, a little clear of the wall, with all its room)
    for (const off of [0, 0.3, -0.5]) {
      const yaw = dir + Math.PI + off;
      const az = climbCamAz(yaw, dir, want, room)!;
      assert.ok(az !== null, `${dir}, ${off}: stays in the wall`);
      assert.ok(Math.abs(Math.abs(wrap(az - dir)) - CLIMB_CAM.side) < 1e-9);
      assert.equal(room(az), want);
      // (the side nearer where it was: looking from his left it goes left)
      if (off) assert.equal(Math.sign(wrap(az - (dir + Math.PI))), Math.sign(off), `${dir}, ${off}: the further side`);
      // (...unless that side's blocked and the other has clearly more room)
      const other = climbCamAz(yaw, dir, want, roomBy(dir, 0.32, want, (a) => Math.abs(wrap(a - az)) < 0.2))!;
      assert.ok(Math.abs(wrap(other - az)) > 2, `${dir}, ${off}: into the blocked side`);
    }
    // (already beside him or ahead of him, with room: left where it is)
    for (const off of [Math.PI / 2, -Math.PI / 2, 0, 0.4]) assert.equal(climbCamAz(dir + off, dir, want, room), null, `${dir}, ${off}: moved`);
    // (zoomed right in, the little room behind him is enough)
    assert.equal(climbCamAz(dir + Math.PI, dir, 0.3, roomBy(dir, 0.32, 0.3)), null);
  }
  // (from getting off the top: never while he's still coming up it)
  assert.deepEqual(STAGES.filter((s) => climbDown(s)), ['dismount', 'lower', 'descend', 'drop', 'land']);
  assert.equal(climbDown(''), false);
});

test("a low vault's eye: in his head over the top, eased in from walk mode's and out again, never snapping", () => {
  assert.equal(vaultEye(0), 0);
  assert.equal(vaultEye(1), 0);
  assert.equal(vaultEye(-1), 0);
  assert.equal(vaultEye(2), 0);
  for (let u = VAULT_VIEW.in; u <= VAULT_VIEW.out + 1e-9; u += 0.02) assert.equal(vaultEye(u), 1, `all of it over the top (${u.toFixed(2)})`);
  let last = 0;
  let most = 0;
  for (let i = 0; i <= 200; i++) {
    const v = vaultEye(i / 200);
    assert.ok(v >= 0 && v <= 1);
    // (up, held, down: never back the other way)
    if (i / 200 < VAULT_VIEW.in) assert.ok(v >= last - 1e-9);
    if (i / 200 > VAULT_VIEW.out) assert.ok(v <= last + 1e-9);
    most = Math.max(most, Math.abs(v - last));
    last = v;
  }
  // (a quick vault is about half a second: 200 steps of it are finer than a frame, and no step is a jump)
  assert.ok(most < 0.05, `the biggest step ${most.toFixed(3)}`);
  assert.ok(VAULT_VIEW.in > 0.1 && VAULT_VIEW.out < 0.9 && VAULT_VIEW.in < VAULT_VIEW.out);
});

