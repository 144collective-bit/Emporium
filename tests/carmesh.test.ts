// The cars made from a model (carmesh.ts, docs/car-models-plan.md): the Hyper Comet's file, and the Street GT's at the end, read into the game's
// pieces fits the car's own numbers (carspec.ts), stands on the road, has its two halves meet, its doors hang from
// their hinges and its triangles stay within what the plan allows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { MODELS, shapeOf, stripeOn, without } from '../src/scripts/city3d/carmesh';
import { cockpit, whole } from '../src/scripts/city3d/carcockpit';
import { engine, field, seats, sport, steering } from '../src/scripts/city3d/carseats';
import { DRAWN } from '../src/scripts/city3d/carspec';
import { doorPanel, kitFit } from '../src/scripts/city3d/carlook';
import { INTERIORS } from '../src/scripts/city3d/carinside';

const FILE = 'src/assets/models/hyper-comet.glb';
const s = DRAWN.super;
const n = INTERIORS.super;
const file = readFileSync(FILE);
const shape = await shapeOf(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer, { url: '', front: 0.71, rear: -0.826, z: 0.475, r: 0.2185 }, s, n);
const box = (g: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute);
const tris = (g: THREE.BufferGeometry) => g.attributes.position.count / 3;
const near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) < by, `${what}: ${a.toFixed(3)} by ${b}`);

test('the Hyper Comet is as long and as wide as its numbers, over the road and even about its middle', () => {
  const b = shape.body({ wing: true, stripe: '' });
  const all = box(b.paint).union(box(b.detail));
  near(all.max.x - all.min.x, s.L, 0.06, 'length');
  assert.ok(all.max.z - all.min.z < s.W + 0.06 && all.max.z - all.min.z > s.W - 0.12, 'width');
  near(all.max.z, -all.min.z, 1e-3, 'its two sides');
  assert.ok(all.min.y > 0.02 && all.max.y < 0.8, `off the road, under the roofs' height (${all.min.y}, ${all.max.y})`);
});

test('its wheels are round, stand on the road and turn about their middle', () => {
  const w = box(shape.wheel('#ffffff'));
  for (const v of [w.max.x, -w.min.x, w.max.y, -w.min.y]) near(v, 0.2185, 0.004, 'radius');
});

test('its rims take the garage\'s colour', () => {
  const has = (g: THREE.BufferGeometry, hex: string) => {
    const c = new THREE.Color(hex);
    const a = g.attributes.color;
    return Array.from({ length: a.count }, (_, i) => Math.abs(a.getX(i) - c.r) + Math.abs(a.getY(i) - c.g) + Math.abs(a.getZ(i) - c.b) < 0.01).some(Boolean);
  };
  assert.ok(has(shape.wheel('#ff00aa'), '#ff00aa'));
  assert.ok(!has(shape.wheel('#00ff11'), '#ff00aa'));
});

test('every triangle faces the way its normals say, on both sides', () => {
  const [a, b, c, m, q] = Array.from({ length: 5 }, () => new THREE.Vector3());
  for (const g of [shape.body({ wing: true, stripe: '' }).paint, shape.doors('')[0].paint, shape.doors('')[1].paint, shape.glass]) {
    const { position: p, normal } = g.attributes;
    let wrong = 0;
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i), b.fromBufferAttribute(p, i + 1), c.fromBufferAttribute(p, i + 2);
      m.subVectors(b, a).cross(q.subVectors(c, a));
      let dot = 0;
      for (let k = 0; k < 3; k++) dot += m.dot(q.fromBufferAttribute(normal, i + k));
      if (dot < 0) wrong++;
    }
    assert.ok(wrong / tris(g) < 0.03, `${wrong} of ${tris(g)} inside out`);
  }
});

test('the glass over its engine runs right across, its middle included', () => {
  const over = new THREE.Mesh(shape.glass, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const down = new THREE.Vector3(0, -1, 0);
  for (const x of [-0.45, -0.6]) for (const z of [-0.08, -0.03, 0.004, 0.03, 0.08]) assert.ok(new THREE.Raycaster(new THREE.Vector3(x, 2, z), down).intersectObject(over).length, `no glass at ${x}, ${z}`);
});

test('its doors hang from their hinges between the shut lines, one a side', () => {
  const d = n.door!;
  for (const [i, door] of shape.doors('').entries()) {
    const b = box(door.paint);
    const side = i ? 1 : -1;
    near(b.max.x, 0, 0.06, 'the front edge at the hinge');
    near(b.min.x, d.back - d.hinge, 0.06, 'the back edge');
    // (from its hinge on the outside of the skin, inward but for the mirror)
    assert.ok(side * (side > 0 ? b.min.z : b.max.z) < 0, 'the skin is inside the hinge');
  }
});

test('its doors are clean inside: one smooth card, no shreds of the mesh', () => {
  for (const [i, door] of shape.doors('').entries()) {
    // What faces into the car, under the window: its area, and how far its triangles turn from facing as one
    const side = i ? 1 : -1;
    const p = door.detail.attributes.position;
    const [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());
    const faces: THREE.Vector3[] = [];
    for (let t = 0; t < p.count; t += 3) {
      a.fromBufferAttribute(p, t), b.fromBufferAttribute(p, t + 1), c.fromBufferAttribute(p, t + 2);
      if (Math.max(a.y, b.y, c.y) > 0.42) continue;
      const face = new THREE.Vector3().crossVectors(b.sub(a), c.sub(a)).multiplyScalar(0.5);
      if (face.z * side < -0.5 * face.length()) faces.push(face);
    }
    const area = faces.reduce((t, f) => t + f.length(), 0);
    const as = faces.reduce((t, f) => t.add(f), new THREE.Vector3()).normalize();
    const rough = faces.reduce((t, f) => t + f.length() - f.dot(as), 0) / area;
    assert.ok(area > 0.1 && area < 0.2, `${area.toFixed(3)} of card`);
    assert.ok(rough < 0.03, `${rough.toFixed(3)} rough`);
  }
});

test('the garage can take its wing off, and its lamps are at its ends', () => {
  assert.ok(tris(shape.body({ wing: false, stripe: '' }).paint) < tris(shape.body({ wing: true, stripe: '' }).paint));
  assert.ok(box(shape.body({ wing: false, stripe: '' }).detail).max.y <= box(shape.body({ wing: true, stripe: '' }).detail).max.y);
  assert.ok(box(shape.head).min.x > 0.9 && box(shape.tail).max.x < -1);
  assert.ok(box(shape.turn[0]).max.z < 0 && box(shape.turn[1]).min.z > 0, 'an indicator a side, the left first');
});

test('its tail lamps are one smooth blade a side, over the dark between them', () => {
  // The blade's rearmost point at each step out from the middle: no lumps in the line
  const p = shape.tail.attributes.position;
  const back = new Map<number, number>();
  for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) back.set(Math.round(p.getZ(i) * 200), Math.min(back.get(Math.round(p.getZ(i) * 200)) ?? 9, p.getX(i)));
  const line = [...back].sort((a, b) => a[0] - b[0]);
  assert.ok(line.length > 12, 'a blade a side');
  for (let i = 1; i < line.length; i++) assert.ok(line[i][1] > line[i - 1][1] - 0.003, 'wrapping forward, evenly, round the corner');
});

test('it stays light: its triangles and its file', () => {
  const b = shape.body({ wing: true, stripe: '' });
  const total = tris(b.paint) + tris(b.detail) + tris(shape.glass) + tris(shape.head) + tris(shape.tail) + shape.doors('').reduce((t, d) => t + tris(d.paint) + tris(d.detail) + tris(d.glass), 0) + 4 * tris(shape.wheel('#ffffff'));
  assert.ok(total > 25000 && total < 80000, `${total} triangles`);
  assert.ok(statSync(FILE).size < 270 * 1024);
});

test('its seats, wheel and engine are where he, his hands and the glass are', () => {
  const all = (parts: THREE.BufferGeometry[]) => {
    const b = new THREE.Box3();
    for (const g of parts) {
      for (const v of g.getAttribute('position').array) assert.ok(Number.isFinite(v));
      b.union(box(g));
    }
    return b;
  };
  const both = all(seats(n));
  assert.ok(both.min.y > n.floor - 0.01 && both.max.y < box(shape.body({ wing: true, stripe: '' }).paint).max.y - 0.03, 'between the floor and the roof');
  assert.ok(both.max.z < Math.abs(n.hip[2]) + 0.2 && Math.abs(both.max.z + both.min.z) < 0.01, 'a pair, inside the doors');
  assert.ok(both.min.x < n.hip[0] - 0.1 && both.max.x > n.hip[0] + 0.15, 'behind him and under his knees');
  const w = all(steering(n.wheelR));
  assert.ok(Math.abs(w.max.z - n.wheelR) < 0.02 && Math.abs(w.min.z + n.wheelR) < 0.02, 'its rim in his hands');
  assert.ok(w.max.y > n.wheelR && w.min.y > -n.wheelR, 'flat at its foot');
  // (under the glass: over the bay's floor, behind the seats)
  const e = all(engine());
  const over = box(shape.glass);
  assert.ok(e.min.y > 0.23 && e.max.y < over.max.y && e.max.x < both.min.x && e.min.x > -1);
  assert.ok([...seats(n), ...steering(n.wheelR), ...engine()].reduce((t, g) => t + tris(g), 0) < 14000);
});

test('what this body has of its own is left out of the inside', () => {
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const c = new THREE.Color('#c8c3d6');
  const col = new Float32Array(36 * 3);
  for (let i = 0; i < 18; i++) c.toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  assert.equal(tris(without(g, ['#c8c3d6'])), 6);
});

test('the garage\'s kit meets its real nose and sills, and the number fits its door', () => {
  const b = shape.body({ wing: false, stripe: '' });
  const f = kitFit(s);
  const most = (keep: (x: number, y: number, z: number) => boolean, of: 0 | 2) => {
    let out = -9;
    for (const g of [b.paint, b.detail]) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) if (keep(p.getX(i), p.getY(i), p.getZ(i))) out = Math.max(out, p.array[i * 3 + of]);
    }
    return out;
  };
  // The splitter's blade (0.15 long from 0.08 behind its x) starts under the lip at its corner and comes out past it
  const lip = most((_, y, z) => y < 0.14 && Math.abs(Math.abs(z) - f.splitter.w / 2) < 0.04, 0);
  assert.ok(f.splitter.x - 0.08 < lip, `the splitter's back (${(f.splitter.x - 0.08).toFixed(3)}) is under the lip (${lip.toFixed(3)})`);
  const sill = most((x, y) => x > -0.2 && x < f.skirts.x1 && y < f.skirts.y1 + 0.03, 2);
  assert.ok(f.skirts.x1 < 0.71 - 0.2185 && f.skirts.x0 > -0.826 + 0.2185, 'the skirts are clear of the tyres');
  assert.ok(f.skirts.z > sill && f.skirts.z < sill + 0.05, `the skirts (${f.skirts.z}) are on the sills (${sill.toFixed(3)})`);
  const p = doorPanel(s);
  const d = box(shape.doors('')[1].paint);
  assert.ok(p.x > n.door!.back + 0.1 && p.x < n.door!.hinge - 0.1 && p.y - p.h / 2 > d.min.y - 0.05, 'the panel is on the door');
});

test('its dash is fitted to it: between the doors, under the windscreen, the gauges over the wheel\'s rim and under his view of the road', () => {
  const c = cockpit(n);
  const b = box(whole(c));
  assert.ok(b.min.y > n.floor - 0.002, `on the floor (${b.min.y})`);
  // (the windscreen is over all of it)
  const both = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const over = new THREE.Mesh(shape.glass, both);
  const ray = new THREE.Raycaster();
  const p = whole(c).attributes.position;
  const at = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 7) {
    at.fromBufferAttribute(p, i);
    if (at.x < 0.3 || Math.abs(at.z) > 0.25) continue;
    ray.set(new THREE.Vector3(at.x, 2, at.z), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObject(over)[0];
    if (hit) assert.ok(hit.point.y > at.y, `through the glass at ${at.toArray().map((v) => v.toFixed(3))}`);
  }
  // The wheel's rim turns clear of the hood and the lip
  const rim = new THREE.Vector3();
  const rims = Array.from({ length: 24 }, (_, i) => new THREE.Vector3(0, Math.cos((i / 24) * Math.PI * 2), Math.sin((i / 24) * Math.PI * 2)).multiplyScalar(n.wheelR).applyAxisAngle(new THREE.Vector3(0, 0, 1), -n.wheelTilt).add(rim.set(...n.wheel)));
  for (let i = 0; i < p.count; i++) {
    at.fromBufferAttribute(p, i);
    for (const r of rims) assert.ok(at.distanceTo(r) > 0.013, `clear of the wheel's rim (${at.distanceTo(r).toFixed(3)})`);
  }
  // From his eyes: each gauge's middle over the rim's top, and all of it under the line to the bonnet's top
  const eye = new THREE.Vector3(...n.eye);
  const slope = (v: THREE.Vector3) => (v.y - eye.y) / (v.x - eye.x);
  const top = rims[0];
  assert.equal(c.gauges.length, 2);
  for (const g of c.gauges) assert.ok(slope(g) > slope(top), 'a gauge over the rim');
  for (let i = 0; i < p.count; i++) {
    at.fromBufferAttribute(p, i);
    // (its corners stand up behind the windscreen's trim, at the pillars)
    if (at.x > 0.15 && Math.abs(at.z) < 0.28) assert.ok(slope(at) < -0.17, 'under his view of the road');
    assert.ok(at.x < 0.3 || at.y < 0.48 || Math.abs(at.z) < 0.4, 'its corners under the trim');
  }
  const n3 = (g: THREE.BufferGeometry[]) => g.reduce((t, q) => t + tris(q), 0);
  assert.ok(n3(c.parts) + n3(c.lights) < 4500, `${n3(c.parts) + n3(c.lights)} triangles`);
});

/* ---------- The Street GT (scripts/street-gt.mjs) ---------- */

const GT = 'src/assets/models/street-gt.glb';
const gs = DRAWN.coupe;
const gn = INTERIORS.coupe;
const gtFile = readFileSync(GT);
const gt = await shapeOf(gtFile.buffer.slice(gtFile.byteOffset, gtFile.byteOffset + gtFile.byteLength) as ArrayBuffer, { ...MODELS.coupe!, url: '' }, gs, gn);
const plain = { wing: true, stripe: '' };
const holds = (g: THREE.BufferGeometry, hex: string) => {
  const c = new THREE.Color(hex);
  const a = g.attributes.color;
  let t = 0;
  for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) - c.r) + Math.abs(a.getY(i) - c.g) + Math.abs(a.getZ(i) - c.b) < 0.01) t++;
  return t / 3;
};

test('the Street GT is as long and as wide as its numbers, on its wheels and even about its middle', () => {
  const b = gt.body(plain);
  const all = box(b.paint).union(box(b.detail));
  near(all.max.x - all.min.x, gs.L, 0.08, 'length');
  assert.ok(all.max.z - all.min.z < gs.W + 0.09 && all.max.z - all.min.z > gs.W - 0.05, `width ${all.max.z - all.min.z}`);
  near(all.max.z, -all.min.z, 1e-3, 'its two sides');
  assert.ok(all.min.y > 0.02 && all.max.y < 0.8, `off the road, under the roofs' height (${all.min.y}, ${all.max.y})`);
  const w = box(gt.wheel('#ffffff'));
  for (const v of [w.max.x, -w.min.x, w.max.y, -w.min.y]) near(v, MODELS.coupe!.r, 0.004, 'its wheels round');
});

test('its triangles face out, and it stays as light as the Hyper Comet', () => {
  const [a, b, c, m, q] = Array.from({ length: 5 }, () => new THREE.Vector3());
  for (const g of [gt.body(plain).paint, gt.body(plain).detail, ...gt.doors('').map((d) => d.paint), gt.glass, gt.wheel('#ffffff'), gt.head, gt.tail]) {
    const { position: p, normal } = g.attributes;
    let wrong = 0;
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i), b.fromBufferAttribute(p, i + 1), c.fromBufferAttribute(p, i + 2);
      m.subVectors(b, a).cross(q.subVectors(c, a));
      let dot = 0;
      for (let k = 0; k < 3; k++) dot += m.dot(q.fromBufferAttribute(normal, i + k));
      if (dot < 0) wrong++;
    }
    assert.ok(wrong / tris(g) < 0.03, `${wrong} of ${tris(g)} inside out`);
  }
  const { paint, detail } = gt.body(plain);
  const total = [paint, detail, gt.glass, gt.head, gt.tail, ...gt.doors('').flatMap((d) => [d.paint, d.detail, d.glass])].reduce((t, g) => t + tris(g), 0) + 4 * tris(gt.wheel('#ffffff'));
  assert.ok(total > 25000 && total < 80000, `${total} triangles`);
  assert.ok(statSync(GT).size < 270 * 1024);
});

test('its stripes are red on a pale car and white on a bright one, and a livery paints over them', () => {
  const on = (hex: string) => stripeOn({ color: new THREE.Color(hex) });
  for (const hex of ['#f3f2f7', '#9a96b8', '#14121f']) assert.equal(on(hex), '#e0243c');
  for (const hex of ['#e23b3b', '#ffd23f', '#00c2ff', '#2a3b66']) assert.equal(on(hex), '#fffaf0');
  const red = gt.body({ wing: false, stripe: '#e0243c' });
  const off = gt.body({ wing: false, stripe: '' });
  assert.ok(holds(red.detail, '#e0243c') > holds(off.detail, '#e0243c') + 300, 'on the body');
  assert.equal(tris(red.paint) + tris(red.detail), tris(off.paint) + tris(off.detail), 'nothing lost');
  assert.ok(tris(gt.doors('#e0243c')[0].paint) < tris(gt.doors('')[0].paint), 'and along its doors');
  assert.ok(!shape.striped && gt.striped);
});

test('its doors hang from its own lines, and the garage\'s kit meets its nose and its sides', () => {
  const d = gn.door!;
  for (const [i, door] of gt.doors('').entries()) {
    const b = box(door.paint);
    near(b.max.x, 0, 0.01, 'the front edge at the hinge');
    near(b.min.x, d.back - d.hinge, 0.01, 'the back edge');
    assert.ok((i ? 1 : -1) * (i ? b.min.z : b.max.z) < 0, 'the skin is inside the hinge');
  }
  const k = kitFit(gs);
  const all = box(gt.body(plain).detail);
  near(k.splitter.x, all.max.x, 0.03, 'the splitter at its nose');
  assert.ok(k.skirts.x0 > MODELS.coupe!.rear + MODELS.coupe!.r + 0.02 && k.skirts.x1 < MODELS.coupe!.front - MODELS.coupe!.r - 0.02, 'the skirts between its wheels');
});

test('its engine stands low enough to see the road over', () => {
  const { detail } = gt.body(plain);
  const p = detail.attributes.position;
  let top = 0;
  for (let i = 0; i < p.count; i++) if (p.getX(i) > 0.45 && p.getX(i) < 0.9 && Math.abs(p.getZ(i)) < 0.12) top = Math.max(top, p.getY(i));
  assert.ok(top > 0.55 && top < gn.eye[1] + 0.015, `its scoop's top at ${top.toFixed(3)}, his eyes at ${gn.eye[1].toFixed(3)}`);
});

test('its cabin is red and black, its dash inside its sides and under his view', () => {
  const list = [...sport(seats(gn)), ...sport(steering(gn.wheelR)), ...sport(cockpit(gn).parts)];
  assert.ok(list.every((g) => !holds(g, '#f1e4c8')), 'no cream');
  assert.ok(list.some((g) => holds(g, '#c4263a')), 'red');
  for (const g of cockpit(gn).parts) assert.ok(box(g).max.z < 0.425 && box(g).max.x < 0.41, 'inside its skin, behind its bulkhead');
});

/* ---------- The Mud Buster (scripts/mud-buster.mjs) ---------- */

const MB = 'src/assets/models/mud-buster.glb';
const ms = DRAWN.offroad;
const mn = INTERIORS.offroad;
const mbFile = readFileSync(MB);
const mb = await shapeOf(mbFile.buffer.slice(mbFile.byteOffset, mbFile.byteOffset + mbFile.byteLength) as ArrayBuffer, { ...MODELS.offroad!, url: '' }, ms, mn);

test('the Mud Buster is its numbers\' size, on round wheels, its two sides alike but for its spotlight and short aerial', () => {
  const b = mb.body(plain);
  const all = box(b.paint).union(box(b.detail));
  near(all.max.x - all.min.x, ms.L, 0.08, 'length');
  assert.ok(all.max.z - all.min.z < ms.W + 0.09 && all.max.z - all.min.z > ms.W - 0.05, `width ${all.max.z - all.min.z}`);
  near(all.max.z, -all.min.z, 1e-3, 'its two sides');
  near(box(b.paint).max.z, -box(b.paint).min.z, 1e-3, 'its paint');
  assert.ok(all.min.y > 0.1 && all.max.y > 1.4 && all.max.y < 1.6, `lifted, its aerial up (${all.min.y}, ${all.max.y})`);
  const w = box(mb.wheel('#ffffff'));
  for (const v of [w.max.x, -w.min.x, w.max.y, -w.min.y]) near(v, MODELS.offroad!.r, 0.005, 'its wheels round');
  // (the spotlight: over the roof on the driver's side only)
  const p = b.detail.attributes.position;
  const up = (side: number) => Array.from({ length: p.count }, (_, i) => i).filter((i) => p.getY(i) > 1.21 && p.getX(i) > -0.1 && p.getX(i) < 0.1 && p.getZ(i) * side > 0.1).length;
  assert.ok(up(-1) > 100 && up(1) === 0);
});

test('its triangles face out, and it stays as light as the others', () => {
  const [a, b, c, m, q] = Array.from({ length: 5 }, () => new THREE.Vector3());
  for (const g of [mb.body(plain).paint, mb.body(plain).detail, ...mb.doors('').map((d) => d.paint), mb.glass, mb.wheel('#ffffff'), mb.head, mb.tail, ...mb.turn]) {
    const { position: p, normal } = g.attributes;
    let wrong = 0;
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i), b.fromBufferAttribute(p, i + 1), c.fromBufferAttribute(p, i + 2);
      m.subVectors(b, a).cross(q.subVectors(c, a));
      let dot = 0;
      for (let k = 0; k < 3; k++) dot += m.dot(q.fromBufferAttribute(normal, i + k));
      if (dot < 0) wrong++;
    }
    assert.ok(wrong / tris(g) < 0.03, `${wrong} of ${tris(g)} inside out`);
  }
  const { paint, detail } = mb.body(plain);
  const total = [paint, detail, mb.glass, mb.head, mb.tail, ...mb.doors('').flatMap((d) => [d.paint, d.detail, d.glass])].reduce((t, g) => t + tris(g), 0) + 4 * tris(mb.wheel('#ffffff'));
  assert.ok(total > 25000 && total < 80000, `${total} triangles`);
  assert.ok(statSync(MB).size < 270 * 1024);
});

test('it has no wing to take off, and amber lamps of its own for its indicators', () => {
  assert.equal(tris(mb.body({ wing: false, stripe: '' }).paint), tris(mb.body(plain).paint));
  assert.ok(box(mb.turn[0]).max.z < 0 && box(mb.turn[1]).min.z > 0, 'the left first');
  assert.ok(box(mb.turn[1]).max.x > 1 && box(mb.turn[1]).min.x < -1.2, 'at both ends');
  assert.ok(box(mb.head).min.x > 0.2 && box(mb.tail).max.x < -1.2);
});

test('its doors hang from its own lines, his head is under its roof and its cabin is olive', () => {
  const d = mn.door!;
  for (const [i, door] of mb.doors('').entries()) {
    const b = box(door.paint);
    near(b.max.x, 0, 0.01, 'the front edge at the hinge');
    near(b.min.x, d.back - d.hinge, 0.01, 'the back edge');
    assert.ok((i ? 1 : -1) * (i ? b.min.z : b.max.z) < 0, 'the skin is inside the hinge');
  }
  const crown = mn.hip[1] + Math.cos(mn.recline) * 0.495;
  assert.ok(crown < 1.14 - 0.03, `his crown at ${crown.toFixed(3)}`);
  const list = [...field(seats(mn)), ...field(steering(mn.wheelR)), ...field(cockpit(mn, false).parts)];
  assert.ok(list.every((g) => !holds(g, '#f1e4c8')), 'no cream');
  assert.ok(list.some((g) => holds(g, '#5d6148')), 'olive');
  // (its dash runs on a little under the bonnet, out of sight)
  for (const g of cockpit(mn, false).parts) assert.ok(box(g).max.z < 0.47 && box(g).max.x < 0.51 && box(g).max.y < 0.84, `its dash inside its skin (${box(g).max.toArray()})`);
});
