// The go-karts' measurements and their driver (kartframe.ts, vehicle plan Phase 9): seated low on every model, his
// hands on the wheel's grips as it turns and his feet on the pedals under the nose, within 1.5 cm.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DRIVER_SCALE, KART_SHAPES, SEAT_X, driverRoot, eyeOf, gripOf, kartPose, pedalsOf, seatOf, wheelOf } from '../src/scripts/city3d/kartframe';
import { KART_SIZE, PLAYER_KARTS } from '../src/scripts/city3d/mykart';
import { KART_BODY, KART_L, KART_W } from '../src/scripts/city3d/kartpark';
import { ANKLE_H, HIP_HEIGHT, makeSkeleton, newPose, poseSkeleton } from '../src/scripts/city3d/skeleton';

const CM = 180;
const sk = makeSkeleton();
/** A bone's place in kart space with the driver sat in it (facing +x) */
function boneAt(p: ReturnType<typeof newPose>, id: (typeof PLAYER_KARTS)[number], name: 'handL' | 'handR' | 'footL' | 'footR' | 'hips') {
  poseSkeleton(sk, p);
  sk.root.position.set(...driverRoot(id));
  sk.root.rotation.set(0, Math.PI / 2, 0);
  sk.root.scale.setScalar(DRIVER_SCALE);
  sk.root.updateMatrixWorld(true);
  return sk.bones[name].getWorldPosition(new THREE.Vector3());
}

test('the driver sits on the seat, both hands on the grips however the wheel turns, on every kart', () => {
  for (const id of PLAYER_KARTS) {
    for (const turn of [0, 0.6, -0.9]) {
      const p = newPose();
      kartPose(p, id, 0, 0, turn);
      // (arm 0, the rig's -x and its left hand, is on the kart's right)
      for (const [name, side] of [['handL', 1], ['handR', -1]] as const) {
        const d = boneAt(p, id, name).distanceTo(gripOf(id, side, turn));
        assert.ok(d < 0.015, `${id} turn ${turn}: ${name} on its grip (${(d * CM).toFixed(1)} cm)`);
      }
    }
    const p = newPose();
    kartPose(p, id);
    const hips = boneAt(p, id, 'hips');
    const [sx, sy] = seatOf(id);
    assert.ok(Math.abs(hips.x - sx) < 0.02 && Math.abs(hips.y - (sy + 0.01)) < 0.03, `${id}: hips on the seat (${hips.x.toFixed(3)}, ${hips.y.toFixed(3)})`);
    assert.ok(Math.abs(driverRoot(id)[1] + HIP_HEIGHT * DRIVER_SCALE - sy - 0.01) < 1e-9);
  }
});

test('his feet rest on the pedals, tucked under the nose; the wheel sits ahead of him, close enough for his elbows to bend', () => {
  for (const id of PLAYER_KARTS) {
    const s = KART_SHAPES[id];
    const p = newPose();
    kartPose(p, id, 0.6, 0.3);
    const pedals = pedalsOf(id);
    for (const [name, i] of [['footL', 1], ['footR', 0]] as const) {
      const [px, py, pz] = pedals[i];
      const want = new THREE.Vector3(px - 0.04, py + ANKLE_H * DRIVER_SCALE, pz);
      const d = boneAt(p, id, name).distanceTo(want);
      assert.ok(d < 0.015, `${id}: ${name} on its pedal (${(d * CM).toFixed(1)} cm)`);
      // In the footwell: ahead of the seat, short of the front axle, low (brought back with his size from under
      // the nose, docs/scale-plan.md)
      assert.ok(px > SEAT_X + 0.2 && px < s.axles[1] && py + 0.12 < s.floor + 0.22, `${id}: the pedal in the footwell`);
    }
    const [wx, wy] = wheelOf(id);
    const [sx, sy] = seatOf(id);
    assert.ok(wx > sx + 0.25 && wx < s.axles[1], `${id}: the wheel ahead of the seat, behind the front axle`);
    assert.ok(wy > sy + 0.15, `${id}: the wheel over his knees`);
  }
});

test('real-size karts (docs/vehicles-more-plan.md Phase 2): a kart about 1.8 m long, the wheels small, the seat low, inside its footprint', () => {
  const M = 1 / 1.8;
  assert.ok(Math.abs(KART_L - 1.8 * M) < 0.05 && Math.abs(KART_W - 1.45 * M) < 0.05, 'about 1.8 m by 1.45');
  assert.equal(KART_SIZE.L, KART_L);
  assert.equal(KART_SIZE.W, KART_W);
  for (const id of PLAYER_KARTS) {
    const s = KART_SHAPES[id];
    const base = s.axles[1] - s.axles[0];
    assert.ok(base > 0.95 * M && base < 1.1 * M, `${id}: a real wheelbase (${(base * 180).toFixed(0)} cm)`);
    assert.ok(Math.abs(base - KART_SIZE.wheelbase) < 0.04, `${id}: the street kart's wheelbase`);
    // Back wheels 22-36 cm across (the Zip a cadet kart's), the front smaller and narrower
    assert.ok(s.r * 2 > 0.22 * M && s.r * 2 < 0.37 * M, `${id}: back wheels ${(s.r * 360).toFixed(0)} cm across`);
    assert.ok(s.fr < s.r && s.ftw < s.tw, `${id}: smaller front wheels`);
    assert.ok(s.seat < 0.2 * M, `${id}: the seat a hand off the ground`);
    // Inside the footprint the bumping and the barriers' clearances use (kartpark.ts)
    assert.ok(s.track + s.tw / 2 + 0.01 <= KART_W / 2 && s.pod.z + 0.03 <= KART_W / 2, `${id}: inside its width`);
    assert.ok(s.axles[1] + s.nose + (s.bullbar ? 0.045 : 0) <= KART_L / 2 + 0.01, `${id}: the nose inside its length`);
    assert.ok(s.axles[0] - s.r - 0.075 >= -KART_L / 2 - 0.01, `${id}: the bumper inside its length`);
  }
  // The two bumping circles cover it nose to tail and side to side
  assert.ok(KART_BODY.front + KART_BODY.r >= KART_L / 2 - 0.01 && KART_BODY.rear - KART_BODY.r <= -KART_L / 2 + 0.01 && KART_BODY.r * 2 >= KART_W - 0.01);
});

test("the seat camera is at his eyes: over his head's joint, under his crown, just ahead of his face", () => {
  for (const id of PLAYER_KARTS) {
    const p = newPose();
    kartPose(p, id);
    poseSkeleton(sk, p);
    sk.root.position.set(...driverRoot(id));
    sk.root.rotation.set(0, Math.PI / 2, 0);
    sk.root.scale.setScalar(DRIVER_SCALE);
    sk.root.updateMatrixWorld(true);
    const head = sk.bones.head.getWorldPosition(new THREE.Vector3());
    const [ex, ey, ez] = eyeOf(id);
    assert.ok(ey > head.y + 0.02 && ey < head.y + 0.12, `${id}: eyes ${((ey - head.y) * CM).toFixed(0)} cm over the head's joint`);
    assert.ok(ex > head.x && ex < head.x + 0.12 && ez === 0, `${id}: just ahead of his face (${((ex - head.x) * CM).toFixed(0)} cm)`);
  }
});

test('the parks\' stand-in karts are a real kart\'s size, sat on their wheels or on a real stand (kartmock.ts)', async () => {
  const { HIRE_KART, KART_STAND, mockHireKart, mockKart } = await import('../src/scripts/city3d/kartmock');
  const bounds = (draw: (put: (g: THREE.BufferGeometry) => void) => void) => {
    const box = new THREE.Box3();
    draw((g) => {
      g.computeBoundingBox();
      box.union(g.boundingBox!);
    });
    return box;
  };
  const racer = bounds((put) => mockKart(put, KART_STAND.h));
  assert.ok(racer.max.x - racer.min.x <= KART_L + 0.01 && racer.max.x - racer.min.x > KART_L * 0.85, 'as long as a kart');
  assert.ok(racer.max.z - racer.min.z <= KART_W + 0.01 && racer.max.z - racer.min.z > KART_W * 0.85, 'as wide');
  assert.ok(Math.abs(racer.min.y - KART_STAND.h) < 0.01, 'sat on the stand, nothing through it');
  assert.ok(KART_STAND.h * 180 > 40 && KART_STAND.h * 180 < 60, 'a stand about 50 cm high');
  const hire = bounds(mockHireKart);
  assert.ok(Math.abs(hire.max.x - hire.min.x - HIRE_KART.l) < 0.01 && Math.abs(hire.max.z - hire.min.z - HIRE_KART.w) < 0.01 && Math.abs(hire.min.y) < 1e-6, 'a hire kart on the ground, bumper to bumper');
  // (the hire karts' solids, kartvenue2.ts, cover them: their length along v, ±0.57 by ±0.45)
  assert.ok(HIRE_KART.l / 2 <= 0.57 && HIRE_KART.w / 2 <= 0.45);
});
