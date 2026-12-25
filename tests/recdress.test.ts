// Aldwyn's Green Rec done up (recdress.ts; docs/rec-plan.md, the owner's ask): everything on the rec ground and apart;
// the ways in, the pavilion's door, the tea hatch and the playground's gate kept clear; the sprayed shapes inside their
// panels and apart, the scuffs on the open concrete; its people on the ground or on a seat, the runners round the
// pitch clear of the goals, the kids on the swings under the bar; phones get half.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOWL, FUNBOX, GOALS, PAVILION, PAVILION_DOOR, PITCH, PLAYGROUND, QUARTER, REC_PATH, REC_SOLIDS, REC_SPAWN, SKATE, SLIDE, SWINGS, VERANDA } from '../src/scripts/city3d/rec';
import {
  BIN, CORNER_FLAGS, G, HATCH, KIT_BAG, LEDGE, PANELS, PARENT_BENCH, PLAY_GATE, RAIL_RECT, REC_DRESS_SOLIDS, REC_IDLE, REC_MOVERS, RIDER, ROUNDABOUT, SCUFFS, SKATE_WALL, SPOTS, SPRAYS, SWING_SEATS, VERANDA_BENCH, WEAR, sprayOutline,
} from '../src/scripts/city3d/recdress';
import { REC, type Pt } from '../src/scripts/city3d/south';
import { inside } from '../src/scripts/city3d/streetfaces';
import { moment } from '../src/scripts/city3d/parklife';

type R = readonly number[];
const corners = (r: R): Pt[] => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
const inBox = (b: R, x: number, z: number, m = 0) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m;
const overlap = (a: R, b: R, m = 0) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m;
const ALL = [...REC_SOLIDS, ...REC_DRESS_SOLIDS];
const blocked = (x: number, z: number, m: number) => ALL.some((b) => inBox(b, x, z, m));

test('everything on the rec ground; the playground things apart and clear of the swings and slide', () => {
  for (const b of REC_DRESS_SOLIDS) for (const p of corners(b)) assert.ok(inside(REC, p), `a solid off the rec ground at ${p}`);
  for (const p of [...SPOTS, ...CORNER_FLAGS]) assert.ok(inBox(PITCH, p[0], p[1], 1e-6), 'a spot or flag off the pitch');
  for (const ring of WEAR) for (const p of ring) assert.ok(inBox(PITCH, p[0], p[1], 0.3), 'worn ground off the pitch');
  const things: [string, R][] = [
    ['roundabout', [ROUNDABOUT.at[0] - ROUNDABOUT.r, ROUNDABOUT.at[1] - ROUNDABOUT.r, ROUNDABOUT.at[0] + ROUNDABOUT.r, ROUNDABOUT.at[1] + ROUNDABOUT.r]],
    ['rider', [RIDER[0] - 0.3, RIDER[1] - 0.15, RIDER[0] + 0.3, RIDER[1] + 0.15]],
    ['parent bench', PARENT_BENCH],
  ];
  for (const [k, r] of things) {
    for (const p of corners(r)) assert.ok(inBox(RAIL_RECT, p[0], p[1], -0.05), `the ${k} outside the railing`);
    for (const q of [SWINGS, SLIDE]) assert.ok(!overlap(r, q, 0.3), `the ${k} on the swings or the slide`);
  }
  for (let i = 0; i < things.length; i++) for (let j = i + 1; j < things.length; j++) assert.ok(!overlap(things[i][1], things[j][1], 0.4), `${things[i][0]} on ${things[j][0]}`);
  // (the skate park's things on its concrete, off its ramps and bowl)
  for (const r of [LEDGE, [BIN[0] - 0.3, BIN[1] - 0.3, BIN[0] + 0.3, BIN[1] + 0.3]]) {
    for (const p of corners(r)) assert.ok(inBox(SKATE, p[0], p[1]), 'a skate park thing off its concrete');
    for (const q of [BOWL, QUARTER, FUNBOX]) assert.ok(!overlap(r, q, 0.3), 'on a ramp or the bowl');
  }
  assert.ok(SKATE_WALL[1] > SKATE[3], "the wall behind the skate park's south side");
  // (the veranda's things on the veranda, off the door)
  for (const r of [VERANDA_BENCH, KIT_BAG]) {
    for (const p of corners(r)) assert.ok(inBox([VERANDA[0], VERANDA[1], PAVILION[0], VERANDA[3]], p[0], p[1], 1e-6), 'off the veranda');
    assert.ok(!overlap(r, [PAVILION_DOOR[0] - 1, PAVILION_DOOR[1] - 0.55, PAVILION[0], PAVILION_DOOR[1] + 0.55]), 'in front of the door');
  }
});

test("the ways in kept: the path, where you arrive, the pavilion's door, the tea hatch, the playground's gate", () => {
  for (let i = 1; i < REC_PATH.length; i++)
    for (let k = 0; k <= 10; k++) {
      const [a, c] = [REC_PATH[i - 1], REC_PATH[i]];
      const p: Pt = [a[0] + ((c[0] - a[0]) * k) / 10, a[1] + ((c[1] - a[1]) * k) / 10];
      assert.ok(!REC_DRESS_SOLIDS.some((b) => inBox(b, p[0], p[1], 0.3)), `the path blocked at ${p}`);
    }
  assert.ok(!blocked(REC_SPAWN.x, REC_SPAWN.z, 0.4), 'the arrival blocked');
  assert.ok(!REC_DRESS_SOLIDS.some((b) => inBox(b, PAVILION_DOOR[0] - 0.6, PAVILION_DOOR[1], 0.3)), "the pavilion's door blocked");
  assert.ok(!blocked(HATCH.x, PAVILION[3] + 0.7, 0.2), "the tea hatch's front blocked");
  // (through the gate, from the grass outside to the bark inside)
  const zg = (PLAY_GATE.z0 + PLAY_GATE.z1) / 2;
  for (let x = PLAY_GATE.x + 1; x >= PLAYGROUND[2] - 0.8; x -= 0.1) assert.ok(!blocked(x, zg, 0.25), `the playground's gate shut at ${x.toFixed(1)}`);
  assert.ok(PLAY_GATE.z1 - PLAY_GATE.z0 >= 1.1, 'the gate wide enough');
  // (and the railing closed elsewhere: along its east side but the gate, nothing gets through)
  for (let z = RAIL_RECT[1] + 0.1; z < RAIL_RECT[3]; z += 0.2) if (z < PLAY_GATE.z0 - 0.05 || z > PLAY_GATE.z1 + 0.05) assert.ok(blocked(RAIL_RECT[2], z, 0), `a gap in the railing at ${z.toFixed(1)}`);
});

test('the sprayed shapes inside their panels and apart; the scuffs on the open concrete', () => {
  assert.ok(SPRAYS.length >= 10, `${SPRAYS.length} shapes`);
  for (const p of PANELS) assert.ok(SPRAYS.some((s) => s.panel === p.id), `nothing on ${p.id}`);
  for (const s of SPRAYS) {
    const p = PANELS.find((q) => q.id === s.panel)!;
    const L = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]);
    for (const [u, v] of sprayOutline(s)) assert.ok(u >= -1e-6 && u <= L + 1e-6 && v >= -1e-6 && v <= p.h + 1e-6, `a shape off ${p.id}`);
    for (const o of SPRAYS) if (o !== s && o.panel === s.panel) assert.ok(Math.hypot(o.u - s.u, o.v - s.v) >= o.r + s.r, 'two shapes on each other');
  }
  assert.ok(SCUFFS.length >= 8);
  for (const { at } of SCUFFS) {
    assert.ok(inBox(SKATE, at[0], at[1]), 'a scuff off the concrete');
    for (const q of [BOWL, QUARTER, FUNBOX, LEDGE]) assert.ok(!inBox(q, at[0], at[1]), 'a scuff on a ramp');
  }
});

test('its people: on the rec, standing clear or sitting on a seat; the runners round the pitch; the kids on the swings', () => {
  for (const p of REC_IDLE) {
    assert.ok(inside(REC, [p.x, p.z]), 'someone off the rec ground');
    const y = p.y ?? G;
    if (y > G + 1e-6) assert.ok(REC_DRESS_SOLIDS.some((b) => inBox(b, p.x, p.z) && Math.abs(G + b[4] - y) < 0.01), 'a sitter not on a seat');
    else assert.ok(!blocked(p.x, p.z, 0.15), `someone standing in something at ${p.x}, ${p.z}`);
    assert.ok(p.when!(12) && !p.when!(23), 'out by day only');
  }
  const m = moment();
  for (const pp of REC_MOVERS)
    for (let t = 0; t < 90; t += 0.7) {
      pp.at(t, m);
      if (pp.id.startsWith('rec-run')) {
        assert.ok(inBox(PITCH, m.x, m.z, -1), `${pp.id} off the pitch`);
        for (const g of GOALS) assert.ok(Math.abs(m.x - g.at[0]) > 1.5, `${pp.id} in a goal`);
      } else if (pp.id.startsWith('rec-swing')) {
        assert.ok(inBox(SWINGS, m.x, m.z) && m.y > G + 0.3, `${pp.id} off the swing`);
      } else assert.ok(!blocked(m.x, m.z, 0.15), `${pp.id} in something`);
    }
  for (const [x, z] of SWING_SEATS) assert.ok(inBox(SWINGS, x, z, -0.5), 'a seat off the bar');
  // (phones: half)
  assert.ok(REC_MOVERS.filter((p) => p.trim).length >= 2);
});

// (the loop's H51: every pane, the hatch's glow and the board sat 15 cm over their frames)
test("the pavilion's panes fill their frames, the hatch's glow and the board theirs", async () => {
  const THREE = await import('three');
  const { Batch } = await import('../src/scripts/city3d/kit');
  const { drawRecDress } = await import('../src/scripts/city3d/recdress3d');
  const { BOARD, PAV_WINDOWS } = await import('../src/scripts/city3d/recdress');
  const b = new Batch();
  drawRecDress(b, true);
  const g = new THREE.Group();
  b.build(g, { cast: false, receive: false, lift: false });
  g.updateMatrixWorld(true);
  const ms: InstanceType<typeof THREE.Object3D>[] = [];
  g.traverse((o) => (o as InstanceType<typeof THREE.Mesh>).isMesh && ms.push(o));
  const OUT = { w: [-1, 0], n: [0, -1], e: [1, 0], s: [0, 1] } as const;
  /** What's met first looking straight at a wall at (its along, y): how far off the brick it stands (null: nothing there) */
  const met = (face: keyof typeof OUT, u: number, y: number) => {
    const [nx, nz] = OUT[face];
    const x = face === 'w' ? PAVILION[0] : face === 'e' ? PAVILION[2] : u;
    const z = face === 'n' ? PAVILION[1] : face === 's' ? PAVILION[3] : u;
    const hit = new THREE.Raycaster(new THREE.Vector3(x + nx * 0.3, G + y, z + nz * 0.3), new THREE.Vector3(-nx, 0, -nz), 0, 0.32).intersectObjects(ms, false)[0];
    return hit ? 0.3 - hit.distance : null;
  };
  const filled = (face: keyof typeof OUT, u: number, y0: number, y1: number, what: string) => {
    for (const y of [y0 + 0.03, (y0 + y1) / 2, y1 - 0.03]) assert.ok((met(face, u, y) ?? 0) > 0.005, `${what}: bare brick at ${y.toFixed(2)}`);
    assert.equal(met(face, u, y1 + 0.09), null, `${what}: glass over its frame`);
  };
  for (const w of PAV_WINDOWS) if (w.face !== 'w') filled(w.face, w.u, w.y0, w.y1, `the ${w.face} window at ${w.u}`);
  filled('s', BOARD.x, BOARD.y0, BOARD.y1, 'the board');
});
