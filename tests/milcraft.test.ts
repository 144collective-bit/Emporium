// Northgate Air Base's own aircraft (milcraft.ts, docs/airbase-aircraft-plan.md): made-up, unarmed, in the base's
// grey, under the Emporium's old roof, standing on the ground, their cockpits glowing at night and every light lit
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BASE_KINDS, aircraftModel } from '../src/scripts/city3d/aircraft';
import { legLength, legMatrix } from '../src/scripts/city3d/airframe';

/** Every vertex of a model's parts, spinners and gear (down) */
function bounds(kind: (typeof BASE_KINDS)[number]) {
  const m = aircraftModel(kind);
  const box = new THREE.Box3();
  for (const p of m.parts) {
    p.geo.computeBoundingBox();
    box.union(p.geo.boundingBox!);
  }
  for (const s of m.spinners) {
    s.blades.computeBoundingBox();
    box.union(s.blades.boundingBox!);
  }
  for (const k of m.legs)
    for (const l of k.legs) {
      const g = k.geo.clone().applyMatrix4(legMatrix(l, 1));
      g.computeBoundingBox();
      box.union(g.boundingBox!);
    }
  return box;
}

test('each base model stands on the ground, under the Emporium\'s old roof, about its length and span', () => {
  for (const kind of BASE_KINDS) {
    const m = aircraftModel(kind);
    const b = bounds(kind);
    assert.ok(b.min.y > -0.02 && b.min.y < 0.02, `${kind} stands on the ground (${b.min.y.toFixed(3)})`);
    assert.ok(b.max.y < 12.5, `${kind} under the roof (${b.max.y.toFixed(2)})`);
    const L = b.max.x - b.min.x;
    const S = b.max.z - b.min.z;
    assert.ok(Math.abs(L - m.length) < 0.6, `${kind} is ${L.toFixed(2)} long, said ${m.length}`);
    assert.ok(Math.abs(S - m.span) < 0.6, `${kind} spans ${S.toFixed(2)}, said ${m.span}`);
  }
});

test('the base\'s models carry no titles, glow in the cockpit at night and have every light lit', () => {
  for (const kind of BASE_KINDS) {
    const m = aircraftModel(kind);
    assert.ok(!m.parts.some((p) => p.role === 'decal'), `${kind} has titles`);
    for (const role of ['neon', 'strobe'] as const) {
      const p = m.parts.find((q) => q.role === role);
      assert.ok(p, `${kind} has no ${role}`);
      const lit = p!.geo.getAttribute('lit');
      assert.ok(lit && lit.count === p!.geo.getAttribute('position').count, `${kind} ${role} has its brightness a vertex`);
      for (let i = 0; i < lit.count; i++) assert.ok(lit.getY(i) > lit.getX(i) && lit.getY(i) >= 0.9, `${kind} ${role} brighter at night`);
    }
    // (the cockpit: dimmer by day than the nav lights, so it reads as glass)
    const n = m.parts.find((q) => q.role === 'neon')!.geo.getAttribute('lit');
    let glass = 0;
    for (let i = 0; i < n.count; i++) if (n.getX(i) < 0.3 && n.getY(i) <= 1.0) glass++;
    assert.ok(glass > 30, `${kind}: its cockpit glass (${glass} vertices)`);
  }
});

test('the airport\'s aircraft\'s lights are lit too (their brightness a vertex)', () => {
  for (const kind of ['jet', 'freighter', 'prop', 'heli', 'bizjet'] as const) {
    for (const p of aircraftModel(kind).parts.filter((q) => q.role === 'neon' || q.role === 'strobe')) assert.ok(p.geo.getAttribute('lit'), `${kind} ${p.role}`);
  }
});

test('the base\'s models are grey (bar the lights, the glass, the emblem and the livery)', () => {
  for (const kind of BASE_KINDS) {
    const body = aircraftModel(kind).parts.find((p) => p.role === 'body')!.geo.getAttribute('color');
    let grey = 0;
    for (let i = 0; i < body.count; i++) {
      const [r, g, b] = [body.getX(i), body.getY(i), body.getZ(i)];
      if (Math.max(r, g, b) - Math.min(r, g, b) < 0.12) grey++;
    }
    assert.ok(grey / body.count > 0.9, `${kind}: ${((grey / body.count) * 100).toFixed(0)}% grey`);
  }
});

test('the folding gear is on the ground when down', () => {
  for (const kind of ['trainer', 'fighter'] as const)
    for (const k of aircraftModel(kind).legs)
      for (const l of k.legs) assert.ok(Math.abs(l.pivot[1] - legLength(l) - l.r) < 1e-9 && legMatrix(l, 1).elements[13] === l.pivot[1], kind);
});
