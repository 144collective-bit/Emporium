// Northgate Air Base (docs/military-plan.md, made smaller by docs/airbase-shrink-plan.md): its land, its fence (its wall
// since Phase 6) and its gate, where the plans' signed-off lines put them (docs/airbase-shrink-map.png)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AIRBASE_RECT, AIRBASE_SOLIDS, AVENUE, FENCE, FENCE_H, FENCE_RUNS, FENCE_T, PIER, PIER_H, VISITOR_CENTRE_H, VISITOR_LANDING, VISITOR_STAIR, VISITOR_TERRACE, piersOf, stairY, visitorsFloorAt, visitorsUp, visitorsWall, GATES, AIRBASE_LAND, airbaseKeep, GATE_DRIVE, GATE_ROAD_ENDS, KEPT, MAIN_GATE, WALL_ROAD, eastFenceX, gatePt, VISITORS, VISITORS_DRIVE, VISITOR_CENTRE, VISITOR_SPAWN, WALL_GATE, barrierOf, guardhouseOf, inAirbase, southFenceZ } from '../src/scripts/city3d/airbase';
import { CAMERAS, FLOODS, WALL_INNER } from '../src/scripts/city3d/wall';
import { RURAL, RURAL_RUNS } from '../src/scripts/city3d/rural';
import { PLAN, distToStreet, type Pt } from '../src/scripts/city3d/streetplan';
import { FENCES } from '../src/scripts/city3d/ruralfence';

const inRect = (r: readonly number[], x: number, z: number, m = 0) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
const distSeg = ([px, pz]: Pt, [a, b]: [Pt, Pt]) => {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t));
};
const fenceDist = (p: Pt) => Math.min(...FENCE_RUNS.map((r) => distSeg(p, r)));

test('the fence: a closed line that wanders, round the north-west only, inside the wall and clear of its floodlights', () => {
  // (its runs never square to each other along a side: no straight rectangle of land)
  let square = 0;
  for (let i = 0; i < FENCE.length; i++) {
    const [a, b] = [FENCE[i], FENCE[(i + 1) % FENCE.length]];
    if (a[0] === b[0] || a[1] === b[1]) square++;
  }
  // (the wall gate's yard is square to the wall: its two sides and its face; everything else slants)
  assert.ok(square <= 3, `${square} runs square to the axes`);
  // From the west wall to just past the runway's east approach lights (they reach x -60), well west of the north
  // avenue's country road (x -4.5): the north-west only (the owner's call, 2026-12-03); north of where the stadium
  // stood (its block's north edge, z -262: removed 2026-11-22, the south side stays where it was)
  assert.ok(AIRBASE_RECT[0] < -720 && AIRBASE_RECT[2] < -30 && AIRBASE_RECT[2] > -60, `the east side at ${AIRBASE_RECT[2]}`);
  for (let z = -310; z >= -725; z -= 5) assert.ok(eastFenceX(z) < -30 && eastFenceX(z) > -56, `the east side at z ${z}: ${eastFenceX(z)}`);
  const stadiumN = -262;
  for (let x = FENCE[0][0]; x <= -52; x += 4) assert.ok(southFenceZ(x) < stadiumN - 40, `the fence at x ${x} is too near where the stadium stood`);
  // About two thirds of what it was (416,600 square tiles, the whole north)
  let n = 0;
  for (let x = AIRBASE_RECT[0]; x < AIRBASE_RECT[2]; x += 2) for (let z = AIRBASE_RECT[1]; z < AIRBASE_RECT[3]; z += 2) if (inAirbase(x, z)) n += 4;
  // (on the site's own world: a wider one's wall is further off, and the wall gate's yard runs on to it)
  assert.ok(n > 260000 && (WALL_INNER[1] !== -760 || n < 300000), `${n} square tiles`);
  // Inside the wall, with grass to its foot all round (but the yard, which meets it)
  for (const p of FENCE) {
    assert.ok(p[0] > WALL_INNER[0] + 20 && p[0] < WALL_INNER[2] && p[1] >= WALL_INNER[1]);
    if (p[1] > WALL_INNER[1]) assert.ok(p[1] > WALL_INNER[1] + 20 || (p[0] >= WALL_GATE[0] - 25 && p[0] <= WALL_GATE[2] + 25), `the fence at ${p} by the wall`);
  }
  for (const f of FLOODS) assert.ok(fenceDist([f.x, f.z]) > 15 || inRect(WALL_GATE, f.x, f.z, 25), `a floodlight at ${f.x}, ${f.z} by the fence`);
});

test('the wall gate stands in a gap between the floodlights, with no camera on it, inside the base, and the wall road reaches it', () => {
  // (on the site's own world, where the owner signed it off)
  if (WALL_INNER[1] === -760) assert.deepEqual(WALL_GATE, [-121, -758, -91, -746]);
  for (const f of FLOODS.filter((q) => q.side === 'n')) assert.ok(f.x < WALL_GATE[0] || f.x > WALL_GATE[2], `a floodlight at x ${f.x} on the gate`);
  for (const c of CAMERAS.filter((q) => q.side === 'n')) assert.ok(c.x < WALL_GATE[0] || c.x > WALL_GATE[2], `a camera at x ${c.x} on the gate`);
  assert.equal(WALL_GATE[1], WALL_INNER[1] + 2);
  assert.ok(inAirbase((WALL_GATE[0] + WALL_GATE[2]) / 2, WALL_GATE[3] + 2), 'the wall gate outside the base');
  // The avenue: in from the main gate, to the apron's east side; the wall road north off it to the wall gate
  assert.ok(Math.hypot(AVENUE[0][0] - gatePt(MAIN_GATE, 0, -10)[0], AVENUE[0][1] - gatePt(MAIN_GATE, 0, -10)[1]) < 1e-9);
  assert.ok(Math.abs(WALL_ROAD[0][1] - AVENUE[0][1]) <= 5.01 && WALL_ROAD[0][0] < AVENUE[0][0] && WALL_ROAD[0][0] > AVENUE[1][0]);
  const end = WALL_ROAD[WALL_ROAD.length - 1];
  assert.ok(inRect(WALL_GATE, end[0], end[1], 0.01));
  for (const road of [AVENUE, WALL_ROAD])
    for (let i = 1; i < road.length; i++) for (let k = 0; k <= 10; k++) {
      const [a, b] = [road[i - 1], road[i]];
      const p: Pt = [a[0] + ((b[0] - a[0]) * k) / 10, a[1] + ((b[1] - a[1]) * k) / 10];
      assert.ok((inAirbase(...p) && fenceDist(p) > 5) || p[1] < -735, `a road of the base's outside the fence at ${p}`);
    }
});

test("one gate, in the east side, facing east: its drive out to the north avenue's country road; both country roads run to their own loops again", () => {
  assert.equal(GATES.length, 1);
  const g = MAIN_GATE;
  // On the wall's east side, facing east (the wall stops at the piers either side of the opening)
  assert.ok(Math.abs(g.x - eastFenceX(g.z)) < 1e-9 && g.ry === Math.PI / 2);
  for (const s of [-1, 1]) assert.ok(fenceDist(gatePt(g, s * (g.half + PIER + 0.01), 0)) < 0.5);
  assert.ok(inAirbase(...gatePt(g, 0, -3)) && !inAirbase(...gatePt(g, 0, 3)));
  // The guardhouse inside the fence, the barrier outside it
  const gh = guardhouseOf(g);
  assert.ok(inAirbase(gh[0], gh[1]) && inAirbase(gh[2], gh[3]) && fenceDist([gh[2], gh[1]]) > 0.5 && fenceDist([gh[2], gh[3]]) > 0.5);
  for (const p of barrierOf(g)) assert.ok(!inAirbase(...p));
  // Its drive: from the apron outside the barrier to the country road's edge, clear of the fence
  const ns0n = PLAN.streets.find((s) => s.id === 'ns0-n')!;
  assert.ok(GATE_DRIVE[0] > barrierOf(g)[0][0] + 2 && distToStreet(ns0n, [GATE_DRIVE[2] + 0.1, g.z]) < ns0n.half + 0.1);
  for (let x = GATE_DRIVE[0]; x <= GATE_DRIVE[2]; x += 2) for (const z of [GATE_DRIVE[1], GATE_DRIVE[3]]) assert.ok(!inAirbase(x, z));
  // (the road's own fence opens for it, as for the visitors' drive)
  for (const f of FENCES.filter((q) => q.run === 'ns0-n'))
    for (let i = 1; i < f.pts.length; i++) for (let k = 0; k <= 20; k++) {
      const p: Pt = [f.pts[i - 1][0] + ((f.pts[i][0] - f.pts[i - 1][0]) * k) / 20, f.pts[i - 1][1] + ((f.pts[i][1] - f.pts[i - 1][1]) * k) / 20];
      for (const d of [GATE_DRIVE, VISITORS_DRIVE]) assert.ok(!inRect(d, p[0], p[1], -0.6), `ns0-n's fence across a drive at ${p}`);
    }
  // All the base's land (the chunk's and the kept land's box) reaches the car park and both drives' ends
  for (const r of [VISITORS, VISITORS_DRIVE, GATE_DRIVE]) assert.ok(r[0] >= AIRBASE_LAND[0] && r[2] <= AIRBASE_LAND[2] && r[1] >= AIRBASE_LAND[1] && r[3] <= AIRBASE_LAND[3]);
  for (let x = GATE_DRIVE[0]; x <= GATE_DRIVE[2]; x += 2) assert.ok(airbaseKeep(x, MAIN_GATE.z), `trees on the gate's drive at x ${x}`);
  // No country road ends at a gate: the two that did run to their own turning loops again, north of the gate's drive
  assert.deepEqual(GATE_ROAD_ENDS, {});
  for (const id of ['ns0-n', 'ns3-n']) {
    const r = RURAL_RUNS.find((q) => q.id === id);
    assert.ok(r && !r.gated, `${id} still gated`);
    if (WALL_INNER[1] === -760) assert.ok(Math.abs(r.centre[1] - -660) < 1, `${id}'s loop at ${r.centre}`);
    assert.ok(r.to < g.z - 50);
  }
  // Nothing of the town's streets inside the base
  for (const id of ['ns0', 'ns3']) for (const p of PLAN.streets.find((s) => s.id === id)!.pts) assert.ok(p[1] > -250, `${id} runs on to ${p}`);
  for (const s of PLAN.streets) for (const p of s.pts) assert.ok(!inAirbase(...p), `${s.id} inside the base at ${p}`);
});

test('the wall and its shut gates are solid, over a truck (Phase 6); a pier each side of each gate; nothing in town stands on it', () => {
  assert.ok(FENCE_H >= 4.5, 'the wall stands over a truck');
  const fence = AIRBASE_SOLIDS.filter((b) => b[4] === FENCE_H);
  assert.ok(fence.length > 350);
  // (as thick as the wall's panels: a slanting run's pieces at most 0.3 wider)
  for (const b of fence) assert.ok(Math.min(b[2] - b[0], b[3] - b[1]) < FENCE_T + 0.31 && Math.max(b[2] - b[0], b[3] - b[1]) > FENCE_T - 0.01, `a wall box ${b}`);
  // Each gate's opening is closed (a box across it at the wall's height), between its two piers
  for (const g of GATES) {
    assert.ok(fence.some((b) => b[0] <= g.x + 0.01 && b[2] >= g.x - 0.01 && b[1] <= g.z && b[3] >= g.z), `the ${g.name} open`);
    for (const [x, z] of piersOf(g)) assert.ok(AIRBASE_SOLIDS.some((b) => b[4] === PIER_H && b[0] <= x && b[2] >= x && b[1] <= z && b[3] >= z), `no pier at ${x}, ${z}`);
  }
  // (and the wall meets each pier: no gap either side of a gate's opening)
  for (const g of GATES)
    for (const s of [-1, 1]) {
      const [x, z] = gatePt(g, s * (g.half + 1.15), 0);
      assert.ok(fence.some((b) => b[0] <= x + 0.5 && b[2] >= x - 0.5 && b[1] <= z + 0.5 && b[3] >= z - 0.5), `a gap by the ${g.name} at ${x}, ${z}`);
    }
  // A walk along every country road keeps off the fence
  for (const r of RURAL_RUNS) for (let v = Math.min(r.from, r.to); v <= Math.max(r.from, r.to); v += 2) {
    const p: Pt = r.axis === 'x' ? [v, r.c] : [r.c, v];
    assert.ok(fenceDist(p) > RURAL.half + 1, `${r.id} on the fence at ${p}`);
  }
  for (const s of PLAN.streets.filter((q) => q.kind !== 'rural')) for (const p of s.pts) assert.ok(fenceDist(p) > s.half + 1, `${s.id} on the fence at ${p}`);
});

test("the visitors' car park and centre outside the base's south-east corner, off the road, where they stood", () => {
  for (const r of [VISITORS, VISITOR_CENTRE, VISITORS_DRIVE]) for (const [x, z] of [[r[0], r[1]], [r[2], r[3]], [r[0], r[3]], [r[2], r[1]]] as Pt[]) assert.ok(!inAirbase(x, z) && fenceDist([x, z]) > 5);
  assert.ok(inRect(VISITORS, VISITOR_CENTRE[0], VISITOR_CENTRE[1], 0.01) && inRect(VISITORS, VISITOR_CENTRE[2], VISITOR_CENTRE[3], 0.01));
  // (where the stadium's car park's loop reached, z -251, before the stadium was removed)
  assert.ok(VISITORS[3] < -255);
  for (const s of PLAN.streets) for (let x = VISITORS[0]; x <= VISITORS[2]; x += 2) for (let z = VISITORS[1]; z <= VISITORS[3]; z += 2) assert.ok(distToStreet(s, [x, z]) > s.half, `${s.id} through the car park at ${x}, ${z}`);
  // Its drive meets the north avenue's road
  const ns0n = PLAN.streets.find((s) => s.id === 'ns0-n')!;
  assert.ok(distToStreet(ns0n, [VISITORS_DRIVE[2] + 0.1, (VISITORS_DRIVE[1] + VISITORS_DRIVE[3]) / 2]) < ns0n.half + 0.1);
  assert.ok(!inRect(VISITOR_CENTRE, VISITOR_SPAWN.x, VISITOR_SPAWN.z, 0.5) && inRect(VISITORS, VISITOR_SPAWN.x, VISITOR_SPAWN.z));
});

test("the visitors' centre's stair (Phase 6): climbed from the car park a step at a time to the terrace over the wall, its rails stopping you", () => {
  // Over the wall's top up there: someone standing on the terrace sees over it
  assert.ok(VISITOR_CENTRE_H > FENCE_H + 1);
  const [x0, z0, x1, z1] = VISITOR_STAIR.rect;
  const x = (x0 + x1) / 2;
  // Up the flight from its foot, a hand's breadth at a time: each floor within a step of the last, never up at the
  // foot, up from the first steps on
  let y = visitorsFloorAt(x, z1 - 0.05, 0.035);
  assert.ok(y !== null && y < 0.2, `the foot at ${y}`);
  for (let z = z1 - 0.05; z > z0 - 0.5; z -= 0.1) {
    const f = visitorsFloorAt(x, z, y!);
    assert.ok(f !== null && Math.abs(f - y!) < 0.15, `a step of ${f! - y!} at ${z.toFixed(2)}`);
    y = f;
    // (walking asks the rails only once you're up: off the ground)
    if (visitorsUp(x, z, y!)) assert.ok(!visitorsWall(x, z, y!, 0.3), `a rail across the flight at ${z.toFixed(2)}`);
  }
  assert.ok(Math.abs(y! - VISITOR_CENTRE_H) < 0.05);
  // (a climb no steeper than a stair's: under 40 degrees)
  assert.ok((VISITOR_CENTRE_H - 0.035) / (z1 - z0) < Math.tan((40 * Math.PI) / 180));
  // Across the landing and onto the terrace, and all round it, never off its edges
  const [lx0, lz0, lx1, lz1] = VISITOR_LANDING;
  assert.equal(visitorsFloorAt((lx0 + lx1) / 2, (lz0 + lz1) / 2, VISITOR_CENTRE_H), VISITOR_CENTRE_H);
  for (let xx = lx0 + 0.4; xx < VISITOR_TERRACE[2] - 0.4; xx += 0.5) assert.ok(!visitorsWall(xx, (lz0 + lz1) / 2, VISITOR_CENTRE_H, 0.3), `walled at ${xx}`);
  const T = VISITOR_TERRACE;
  assert.ok(visitorsUp((T[0] + T[2]) / 2, (T[1] + T[3]) / 2, VISITOR_CENTRE_H));
  for (const [px, pz] of [[T[0] - 0.4, (T[1] + T[3]) / 2], [T[2] + 0.4, (T[1] + T[3]) / 2], [(T[0] + T[2]) / 2, T[1] - 0.4], [(T[0] + T[2]) / 2, T[3] + 0.4], [x0 - 0.5, (z0 + z1) / 2]] as Pt[])
    assert.ok(visitorsWall(px, pz, VISITOR_CENTRE_H - (px < x1 ? VISITOR_CENTRE_H / 2 : 0), 0.3), `no rail at ${px}, ${pz}`);
  // From the ground: the foot's open to step on, the flight past it solid (nobody walks under it), nothing up there
  // for someone on the ground beside it
  const under = AIRBASE_SOLIDS.filter((b) => b[0] <= x && b[2] >= x && b[4] === VISITOR_CENTRE_H);
  assert.ok(!under.some((b) => b[1] <= z1 - 0.3 && b[3] >= z1 - 0.3), 'the foot walled off');
  assert.ok(under.some((b) => b[1] <= (z0 + z1) / 2 && b[3] >= (z0 + z1) / 2), 'walked under the flight');
  assert.equal(visitorsFloorAt(x, (z0 + z1) / 2, 0.035), null);
  assert.ok(stairY(z1) < 0.05 && Math.abs(stairY(z0) - VISITOR_CENTRE_H) < 1e-9);
});

test('the lots kept for the airfield and the base are inside the fence', () => {
  for (const k of KEPT) for (const [x, z] of [[k.rect[0], k.rect[1]], [k.rect[2], k.rect[3]], [k.rect[0], k.rect[3]], [k.rect[2], k.rect[1]]] as Pt[]) assert.ok(inAirbase(x, z), `${k.id} outside at ${x}, ${z}`);
});

test("the airfield (Phase 2): the runway, taxiways, apron and buildings inside the fence, clear of each other, under the Emporium", async () => {
  const { APPROACH, APRON, CONNECTORS, FIRE_STATION, FUEL_FARM, HANGARS, HANGAR_H, NORTH_LINKS, NORTH_TAXI, RUNWAY, SHELTER, SHELTERS, TAXIWAY, TOWER, TOWER_TOP } = ({ ...(await import('../src/scripts/city3d/airbase')), ...(await import('../src/scripts/city3d/airbasedress')) });
  const corners = (r: readonly number[]): Pt[] => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
  const runway = [RUNWAY.x0, RUNWAY.z - RUNWAY.half, RUNWAY.x1, RUNWAY.z + RUNWAY.half];
  const taxi = [TAXIWAY.x0, TAXIWAY.z - TAXIWAY.half, TAXIWAY.x1, TAXIWAY.z + TAXIWAY.half];
  const north = [NORTH_TAXI.x0, NORTH_TAXI.z - NORTH_TAXI.half, NORTH_TAXI.x1, NORTH_TAXI.z + NORTH_TAXI.half];
  const shelters = SHELTERS.map(([x, z]) => [x - SHELTER.w / 2, z - SHELTER.d, x + SHELTER.w / 2, z]);
  const parts: [string, readonly number[]][] = [['runway', runway], ['taxiway', taxi], ['north taxiway', north], ['apron', APRON], ['fire station', FIRE_STATION], ['fuel farm', FUEL_FARM], ...HANGARS.map((h, i): [string, readonly number[]] => [`hangar ${i}`, h]), ...shelters.map((s, i): [string, readonly number[]] => [`shelter ${i}`, s])];
  // Inside the fence, 15 or more from it (the approach lights too)
  for (const [id, r] of parts) for (const p of corners(r)) assert.ok(inAirbase(...p) && fenceDist(p) > 15, `${id} at ${p}`);
  for (const [x0, x1] of APPROACH) for (const x of [x0, x1]) assert.ok(inAirbase(x, RUNWAY.z) && fenceDist([x, RUNWAY.z]) > 10);
  // The runway's west end 140 from the wall (the base's flights come and go over the east)
  assert.ok(RUNWAY.x0 - WALL_INNER[0] >= 140);
  // Nothing built overlaps anything else (the hangars face the apron, the shelters the north taxiway)
  const overlap = (a: readonly number[], b: readonly number[]) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) assert.ok(!overlap(parts[i][1], parts[j][1]), `${parts[i][0]} on ${parts[j][0]}`);
  // The connectors and links run between the taxiways and the runway
  for (const x of CONNECTORS) assert.ok(x > TAXIWAY.x0 && x < TAXIWAY.x1 && x > RUNWAY.x0 && x < RUNWAY.x1);
  for (const x of NORTH_LINKS) assert.ok(x >= NORTH_TAXI.x0 && x <= NORTH_TAXI.x1);
  // The tower on its own, its top under the Emporium's roof (12.5); the hangars too
  assert.ok(TOWER_TOP < 12.5 && HANGAR_H < 12.5);
  for (const [id, r] of parts) assert.ok(!inRect(r, TOWER[0], TOWER[1], 3), `the tower in the ${id}`);
  // The avenue ends on the apron's east side; the wall road crosses the approach lights' line between two of them
  // (they stand every 15 out from the runway's end)
  const last = AVENUE[AVENUE.length - 1];
  assert.ok(Math.abs(last[0] - APRON[2]) < 0.01 && last[1] > APRON[1] && last[1] < APRON[3]);
  for (let x = APPROACH[1][0]; x <= APPROACH[1][1]; x += 15) assert.ok(Math.abs(x - WALL_ROAD[0][0]) > 3.5 + 2, `an approach light at x ${x} on the wall road`);
});

test("what's parked (Phase 2): on the apron or in the open hangar, clear of each other and of the buildings", async () => {
  const { APRON, APRON_VEHICLES, AIRFIELD_SOLIDS, HANGARS, NORTH_TAXI, OPEN_HANGAR, PARKED, RUNWAY, SHELTER, SHELTERS, TAXIWAY, WINDSOCK } = ({ ...(await import('../src/scripts/city3d/airbase')), ...(await import('../src/scripts/city3d/airbasedress')) });
  // (each one's reach: the transport 11, a trainer 4, a helicopter 5 (its rotor), a fighter 5.5)
  const reach = { transport: 11, trainer: 4, utility: 5, fighter: 5.5 } as const;
  const hangar = HANGARS[OPEN_HANGAR];
  for (const p of PARKED) {
    const [x, z] = p.at;
    const inHangar = inRect(hangar, x, z);
    // (or a fighter on the stub before its shelter, clear of the north taxiway)
    const stub = SHELTERS.find(([sx, sz]) => Math.abs(x - sx) < 0.01 && z > sz && z < NORTH_TAXI.z);
    if (stub) {
      assert.equal(p.kind, 'fighter');
      assert.ok(z - reach.fighter > stub[1] - 1 && z + reach.fighter < NORTH_TAXI.z - NORTH_TAXI.half - 1 && SHELTER.w / 2 > 3.4, `a fighter off its stub at ${x}, ${z}`);
    }
    assert.ok(inHangar || stub || (x - reach[p.kind] > APRON[0] && x + reach[p.kind] < APRON[2] && z - reach[p.kind] > TAXIWAY.z + TAXIWAY.half && z + reach[p.kind] < HANGARS[0][1]), `a ${p.kind} off the apron at ${x}, ${z}`);
    for (const b of AIRFIELD_SOLIDS) if (!(inHangar && b[0] === hangar[0] && b[1] === hangar[1])) assert.ok(!inRect(b, x, z, reach[p.kind] - 2), `a ${p.kind} in a building at ${x}, ${z}`);
  }
  for (let i = 0; i < PARKED.length; i++)
    for (let j = i + 1; j < PARKED.length; j++) {
      const [a, b] = [PARKED[i], PARKED[j]];
      assert.ok(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) > Math.max(reach[a.kind], reach[b.kind]) + 2, `${a.kind} on ${b.kind}`);
    }
  for (const v of APRON_VEHICLES) assert.ok(inRect(APRON, v.at[0], v.at[1], -4));
  // The windsock between the runway's lights and the taxiway
  assert.ok(WINDSOCK[1] > RUNWAY.z + RUNWAY.half + 2 && WINDSOCK[1] < TAXIWAY.z - TAXIWAY.half - 2);
});

test("the base's aircraft all grey (the owner's call): as light as they were, no colour left", async () => {
  const { baseGrey, BASE_GREY } = ({ ...(await import('../src/scripts/city3d/airbase')), ...(await import('../src/scripts/city3d/airbasedress')) });
  const ratio = (c: [number, number, number]) => c.map((v, i) => v / BASE_GREY[i]);
  for (const c of [[1, 1, 1], [0.9, 0.1, 0.4], [0.1, 0.5, 0.9], [0.05, 0.05, 0.08], [0.95, 0.42, 0.24]] as [number, number, number][]) {
    const g = baseGrey(...c);
    // (one grey: each channel the same share of the base's grey)
    const r = ratio(g);
    assert.ok(Math.abs(r[0] - r[1]) < 1e-9 && Math.abs(r[1] - r[2]) < 1e-9);
    assert.ok(g.every((v) => v >= 0 && v <= 1));
  }
  // (lighter stays lighter: the white body over the dark glass)
  assert.ok(baseGrey(1, 1, 1)[0] > baseGrey(0.1, 0.1, 0.15)[0] * 3);
});

test('the base itself (Phase 3): inside the fence, clear of each other, the airfield and the roads, under the Emporium', async () => {
  const A = ({ ...(await import('../src/scripts/city3d/airbase')), ...(await import('../src/scripts/city3d/airbasedress')) });
  const parts: [string, readonly number[]][] = [
    ['parade', A.PARADE],
    ['hq', A.HQ],
    ...A.BARRACKS.map((r, i): [string, readonly number[]] => [`barracks ${i}`, r]),
    ...A.SERVICES.map((s): [string, readonly number[]] => [s.id, s.rect]),
    ['motor pool', A.MOTOR_POOL],
    ['water tower', [A.WATER_TOWER.x - A.WATER_TOWER.r, A.WATER_TOWER.z - A.WATER_TOWER.r, A.WATER_TOWER.x + A.WATER_TOWER.r, A.WATER_TOWER.z + A.WATER_TOWER.r]],
    ['range', A.RANGE],
    ...A.WATCHTOWERS.map(([x, z], i): [string, readonly number[]] => [`watchtower ${i}`, [x - 1.6, z - 1.6, x + 1.6, z + 1.6]]),
  ];
  const airfield: [string, readonly number[]][] = [
    ['runway', [A.RUNWAY.x0, A.RUNWAY.z - A.RUNWAY.half, A.RUNWAY.x1, A.RUNWAY.z + A.RUNWAY.half]],
    ['taxiway', [A.TAXIWAY.x0, A.TAXIWAY.z - A.TAXIWAY.half, A.TAXIWAY.x1, A.TAXIWAY.z + A.TAXIWAY.half]],
    ['apron', A.APRON],
    ['fire station', A.FIRE_STATION],
    ['fuel farm', A.FUEL_FARM],
    ...A.HANGARS.map((h, i): [string, readonly number[]] => [`hangar ${i}`, h]),
    ["avenue's straight", [A.AVENUE[1][0], A.AVENUE[0][1] - A.AVENUE_HALF, A.AVENUE[0][0], A.AVENUE[0][1] + A.AVENUE_HALF]],
    ['wall road', [A.WALL_ROAD[0][0] - A.ROAD_HALF, A.WALL_ROAD[1][1], A.WALL_ROAD[0][0] + A.ROAD_HALF, A.WALL_ROAD[0][1]]],
  ];
  // (the base's roads' slanting runs: sampled, clear of everything built by their half width and a little)
  const slanting: [Pt[], number][] = [[A.AVENUE.slice(1), A.AVENUE_HALF], [A.WALL_ROAD.slice(1), A.ROAD_HALF], [A.SERVICE_ROAD, A.ROAD_HALF]];
  const overlap = (a: readonly number[], b: readonly number[]) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  for (const [id, r] of parts) {
    for (const p of [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]] as Pt[]) assert.ok(inAirbase(...p) && fenceDist(p) > 4, `${id} at ${p}`);
    for (const [other, q] of airfield) assert.ok(!overlap(r, q), `${id} on the ${other}`);
  }
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) assert.ok(!overlap(parts[i][1], parts[j][1]), `${parts[i][0]} on ${parts[j][0]}`);
  for (const [road, half] of slanting)
    for (let i = 1; i < road.length; i++) for (let k = 0; k <= 40; k++) {
      const p: Pt = [road[i - 1][0] + ((road[i][0] - road[i - 1][0]) * k) / 40, road[i - 1][1] + ((road[i][1] - road[i - 1][1]) * k) / 40];
      assert.ok(inAirbase(...p) || p[1] < -735, `a road outside at ${p}`);
      // (the service road ends at the motor pool's yard: it's its way in)
      for (const [id, r] of [...parts, ...airfield.slice(3, -2)]) if (id !== 'motor pool') assert.ok(!inRect(r, p[0], p[1], half + 0.5), `a road through the ${id} at ${p}`);
    }
  // What went with the base's east: no gym, medical centre, heliport or radar
  assert.deepEqual(A.SERVICES.map((q) => q.id), ['mess']);
  assert.ok(!('HELI_PADS' in A) && !('RADAR' in A));
  // Each in the plan's kept lot for it (Phase 3's)
  const kept = (id: string) => A.KEPT.find((k) => k.id === id)!.rect;
  assert.ok(inRect(kept('parade'), A.PARADE[0] + 0.5, A.PARADE[1] + 0.5) && inRect(kept('hq'), A.HQ[0] + 0.5, A.HQ[1] + 0.5));
  for (const b of A.BARRACKS) assert.ok(inRect(kept('barracks'), b[0] + 0.1, b[1] + 0.1, 0.01) && inRect(kept('barracks'), b[2] - 0.1, b[3] - 0.1, 0.01));
  // Under the Emporium (12.5): the water tower, the HQ, the flags
  assert.ok(A.WATER_TOWER.top < 12.5 && A.HQ_H < 12.5 && A.FLAG_H < 12.5 && A.GATEHOUSE_H < 12.5);
  for (const b of A.BASE_SOLIDS) assert.ok(b[4] < 12.5 && b[0] < b[2] && b[1] < b[3]);
  // The watchtowers round the fence, a handful, none by a gate
  assert.ok(A.WATCHTOWERS.length >= 5 && A.WATCHTOWERS.length <= 12);
  for (const [x, z] of A.WATCHTOWERS) assert.ok(fenceDist([x, z]) > 5 && fenceDist([x, z]) < 7 && A.GATES.every((g) => Math.hypot(x - g.x, z - g.z) > 25));
  // The other roads' lamps (the polish): beside the wall road and the gate's drive, off their asphalt, clear of
  // everything built and of the runway's line
  assert.ok(A.ROAD_LAMPS.length >= 4);
  for (const [x, z] of A.ROAD_LAMPS) {
    assert.ok(Math.abs(z - A.RUNWAY.z) > A.RUNWAY_CLEAR || x > A.GATE_DRIVE[0], `a road lamp by the runway's line at ${z}`);
    assert.ok(!inRect(A.GATE_DRIVE, x, z, 0.5), 'a road lamp on the drive');
    assert.ok(Math.abs(x - A.WALL_ROAD[0][0]) > A.ROAD_HALF + 1 || z > A.WALL_ROAD[0][1], 'a road lamp on the wall road');
    assert.ok(Math.abs(z - A.AVENUE[0][1]) > A.AVENUE_HALF + 1 || x > A.MAIN_GATE.x, 'a road lamp on the avenue');
    for (const [id, r] of parts) assert.ok(!inRect(r, x, z, 0.5), `a road lamp in the ${id}`);
    assert.ok(inRect(A.AIRBASE_LAND, x, z, 0), 'a road lamp off the base\'s land');
    assert.ok(A.airbaseKeep(x, z, 0), 'a tree could stand on a road lamp');
  }
  // The airfield's polish (the loop, 2026-12-05): the hose tower on the fire station, the pump house inside the fuel
  // farm's bund and clear of its tanks, both solid and under the Emporium; the field's pools inside the base
  {
    const F = await import('../src/scripts/city3d/airbasedress');
    const [f, t, p, ff] = [A.FIRE_STATION, F.FIRE_TOWER, F.PUMP_HOUSE, A.FUEL_FARM];
    assert.ok(t[0] >= f[0] && t[1] >= f[1] && t[2] <= f[2] && t[3] <= f[3] && F.FIRE_TOWER_H > A.FIRE_H && F.FIRE_TOWER_H < 12.5);
    assert.ok(p[0] > ff[0] + 0.4 && p[1] > ff[1] + 0.4 && p[2] < ff[2] - 0.4 && p[3] < ff[3] - 0.4);
    for (const [x, z, r] of A.FUEL_TANKS) assert.ok(!inRect(p, x, z, r + 0.5), 'the pump house in a tank');
    for (const r of [t, p]) assert.ok(F.FIELD_SOLIDS.some((b) => b[0] === r[0] && b[1] === r[1] && b[2] === r[2] && b[3] === r[3]));
  }
  // The visitors' car park's dressing (the loop): the forecourt before the centre's door, the islands and cars inside
  // the car park, the cars in the bays' rows, clear of the islands, the forecourt, the drive, the lamps and where you
  // stand, apart from each other
  {
    const D = await import('../src/scripts/city3d/airbasedress');
    const [f, v, c] = [D.VISITOR_FORECOURT, A.VISITORS, A.VISITOR_CENTRE];
    assert.ok(f[1] === c[3] && f[0] >= v[0] && f[2] <= v[2] && f[3] < Math.min(...D.VISITOR_BAY_ROWS) - 2.4);
    assert.ok(inRect(f, A.VISITOR_SPAWN.x, A.VISITOR_SPAWN.z));
    for (const i of D.VISITOR_ISLANDS) assert.ok(i[0] >= v[0] && i[2] <= v[2] && i[1] >= v[1] && i[3] <= v[3]);
    assert.ok(D.VISITOR_CARS.length >= 6 && D.VISITOR_CARS.length <= 24);
    D.VISITOR_CARS.forEach(([x, z], i) => {
      assert.ok(D.VISITOR_BAY_ROWS.includes(z as never) && x > v[0] + 3 && x < v[2] - 3, `a car off the bays at ${x}, ${z}`);
      // (in a bay: half way between two of its lines, every 2.6 from 3 in)
      assert.ok(Math.abs(((x - v[0] - 3) % 2.6) - 1.3) < 0.01, `a car across a bay's line at ${x}`);
      for (const r of [...D.VISITOR_ISLANDS, f, A.VISITORS_DRIVE]) assert.ok(!inRect(r, x, z, 0.9), `a car on something at ${x}`);
      for (const [lx, lz] of A.AIRBASE_LAMPS) assert.ok(Math.hypot(x - lx, z - lz) > 1.5, `a car on a lamp at ${x}`);
      assert.ok(Math.hypot(x - A.VISITOR_SPAWN.x, z - A.VISITOR_SPAWN.z) > 4);
      D.VISITOR_CARS.forEach(([x2, z2], j) => assert.ok(i === j || Math.hypot(x - x2, z - z2) > 2.5));
    });
    // (the islands' trees, written out in the boot, one on each island; the cars' solids, the chunk's, one a car)
    assert.equal(A.VISITOR_TREES.length, D.VISITOR_ISLANDS.length);
    A.VISITOR_TREES.forEach(([x, z], i) => assert.ok(Math.abs(x - (v[0] + 1.45)) < 0.01 && z === D.VISITOR_BAY_ROWS[i] && inRect(D.VISITOR_ISLANDS[i], x, z)));
    assert.equal(D.VISITOR_CAR_SOLIDS.length, D.VISITOR_CARS.length);
  }
  // The camp's lamps (the lit camp): inside the wall, clear of everything solid, off the roads and the paved lots,
  // apart from each other; the doors' pools inside the wall too
  assert.ok(A.CAMP_LAMPS.length >= 10 && A.CAMP_LAMPS.length <= 20);
  A.CAMP_LAMPS.forEach(([x, z], i) => {
    assert.ok(A.inAirbase(x, z) && fenceDist([x, z]) > 4, `a camp lamp at the wall: ${x}, ${z}`);
    for (const b of [...A.AIRBASE_SOLIDS, ...A.BASE_SOLIDS]) assert.ok(!inRect([b[0], b[1], b[2], b[3]], x, z, 0.8), `a camp lamp in something solid at ${x}, ${z}`);
    for (const r of [A.PARADE, A.MOTOR_POOL]) assert.ok(!inRect(r, x, z, 0.5), `a camp lamp on a paved lot at ${x}, ${z}`);
    assert.ok(Math.abs(z - A.AVENUE[0][1]) > A.AVENUE_HALF + 1, `a camp lamp on the avenue at ${x}`);
    A.CAMP_LAMPS.forEach(([x2, z2], j) => assert.ok(i === j || Math.hypot(x - x2, z - z2) > 8, `two camp lamps together at ${x}, ${z}`));
  });
  // The pools of light at the doors (written out): each where it was worked out from what it lights
  {
    const at = (x: number, z: number, size: number) => A.DOOR_POOLS.some((p) => Math.abs(p[0] - x) < 0.1 && Math.abs(p[1] - z) < 0.1 && p[2] === size);
    const mid = (r: readonly number[]) => (r[0] + r[2]) / 2;
    const g = A.gatePt(A.MAIN_GATE, 0, (A.CANOPY.out[0] + A.CANOPY.out[1]) / 2);
    assert.ok(at(g[0], g[1], 11), 'the gate');
    assert.ok(at(mid(A.HQ), A.HQ[3] + 4.5, 8) && at(mid(A.SERVICES[0].rect), A.SERVICES[0].rect[3] + 2, 7), 'the HQ, the mess');
    for (const x of [A.MOTOR_SHED[0] + 18, A.MOTOR_SHED[2] - 18]) assert.ok(at(x, A.MOTOR_SHED[3] + 2.5, 9), 'the motor shed');
    assert.ok(at(mid(A.RANGE_HOUSE), A.RANGE_HOUSE[3] + 2, 5), 'the range house');
    for (const s of [-1, 1]) assert.ok(at(mid(A.WALL_GATE) + s * 9.6, A.WALL_GATE[3] + 2.2, 6), 'the wall gate');
    assert.ok(at(mid(A.FIRE_STATION), A.FIRE_STATION[1] - 3, 9) && at(A.TOWER[0], A.TOWER_BASE[1] - 2, 6), 'the fire station, the tower');
    assert.ok(at(mid(A.HANGARS[A.OPEN_HANGAR]), A.HANGARS[A.OPEN_HANGAR][1] - 3, 11), 'the open hangar');
    {
      const { PUMP_HOUSE } = await import('../src/scripts/city3d/airbasedress');
      assert.ok(at(mid(PUMP_HOUSE), PUMP_HOUSE[3] + 1.4, 4), 'the pump house');
    }
    assert.ok(at(mid(A.VISITOR_CENTRE), A.VISITOR_CENTRE[3] + 2, 7), "the visitors' centre");
    for (const [x, z] of A.SHELTERS) assert.ok(at(x, z + 4, 7), 'a shelter');
    for (const [x, z] of A.DOOR_POOLS) assert.ok(A.inAirbase(x, z) || inRect(A.AIRBASE_LAND, x, z), `a pool off the base at ${x}, ${z}`);
  }
  // The camp's planted trees (the second polish): inside the wall, well clear of everything solid, off the roads,
  // the paved lots, the lamps and each other
  assert.ok(A.BASE_TREES.length >= 12);
  const lamps = [...A.AIRBASE_LAMPS, ...A.AVENUE_LAMPS, ...A.ROAD_LAMPS, ...A.CAMP_LAMPS];
  A.BASE_TREES.forEach(([x, z], i) => {
    assert.ok(A.inAirbase(x, z) && fenceDist([x, z]) > 6, `a tree at the wall: ${x}, ${z}`);
    for (const b of [...A.AIRBASE_SOLIDS, ...A.BASE_SOLIDS]) assert.ok(!inRect([b[0], b[1], b[2], b[3]], x, z, 2), `a tree in something solid at ${x}, ${z}`);
    for (const r of [A.PARADE, A.MOTOR_POOL]) assert.ok(!inRect(r, x, z, 1), `a tree on a paved lot at ${x}, ${z}`);
    assert.ok(Math.abs(z - A.AVENUE[0][1]) > A.AVENUE_HALF + 1.5 || x < A.AVENUE[1][0], `a tree on the avenue at ${x}`);
    assert.ok(Math.abs(x - A.WALL_ROAD[0][0]) > A.ROAD_HALF + 1.5 || z > A.WALL_ROAD[0][1], `a tree on the wall road at ${x}`);
    for (const [lx, lz] of lamps) assert.ok(Math.hypot(x - lx, z - lz) > 4, `a tree on a lamp at ${x}, ${z}`);
    A.BASE_TREES.forEach(([x2, z2], j) => assert.ok(i === j || Math.hypot(x - x2, z - z2) > 6, `two trees together at ${x}, ${z}`));
  });
  // The checkpoint's canopy: over the piers, under the Emporium's old roof, its posts outside the gate, clear of the
  // way in, solid; the gate's lamp out past it; the jeeps behind the HQ, off the avenue, solid
  assert.ok(A.CANOPY.h > A.PIER_H && A.CANOPY.top < 12.5);
  for (const g of A.GATES) {
    const posts = A.canopyPostsOf(g);
    assert.equal(posts.length, 4);
    for (const [x, z] of posts) {
      assert.ok(!A.inAirbase(x, z), 'a canopy post inside the wall');
      assert.ok(Math.abs(z - g.z) > g.half + 0.5 || Math.abs(x - g.x) > g.half + 0.5, 'a canopy post in the way in');
      assert.ok(A.AIRBASE_SOLIDS.some((b) => inRect([b[0], b[1], b[2], b[3]], x, z, 0)), 'a canopy post that isn\'t solid');
    }
  }
  for (const j of A.PARKED_JEEPS) {
    assert.ok(j[3] < A.HQ[1] - 1 && j[1] > A.AVENUE[0][1] + A.AVENUE_HALF + 0.3, 'a parked jeep on the avenue or in the HQ');
    // (soft since they can be taken for a joyride, docs/airbase-breakin-plan.md: no solid box where one stands)
    assert.ok(!A.BASE_SOLIDS.some((b) => b[0] === j[0] && b[1] === j[1] && b[4] === A.JEEP_H));
  }
  // East of the east side: 0 at the wall, growing out, none inside or past its ends
  assert.equal(A.eastOfFence(A.eastFenceX(-500) + 12, -500), 12);
  assert.equal(A.eastOfFence(A.eastFenceX(-500) - 30, -500), -1);
  assert.equal(A.eastOfFence(0, -200), -1);
  // The avenue's lamps beside it, clear of everything built
  assert.ok(A.AVENUE_LAMPS.length >= 4);
  for (const [x, z] of A.AVENUE_LAMPS) {
    assert.ok(Math.abs(z - A.AVENUE[0][1]) > A.AVENUE_HALF && Math.abs(z - A.AVENUE[0][1]) < A.AVENUE_HALF + 2 && x < A.AVENUE[0][0] && x > A.AVENUE[1][0]);
    assert.ok(Math.abs(x - A.WALL_ROAD[0][0]) > A.ROAD_HALF + 1, 'an avenue lamp in the wall road');
    for (const [id, r] of parts) assert.ok(!inRect(r, x, z, 0.5), `an avenue lamp in the ${id}`);
  }
  // The service road from the avenue's bend to the motor pool's yard, inside the fence
  for (const p of A.SERVICE_ROAD) assert.ok(inAirbase(...p));
  assert.deepEqual(A.SERVICE_ROAD[0], A.AVENUE[1]);
  assert.ok(Math.abs(A.SERVICE_ROAD[A.SERVICE_ROAD.length - 1][0] - A.MOTOR_POOL[2]) < 0.01);
});

test('at night (Phase 4): the apron\'s masts and their pools, the searchlights turned in towards the base', async () => {
  const A = ({ ...(await import('../src/scripts/city3d/airbase')), ...(await import('../src/scripts/city3d/airbasedress')) });
  for (const [x, z] of A.APRON_MASTS) {
    // (at the apron's south edge, between the hangars, clear of what's parked, under the Emporium)
    assert.ok(z > A.APRON[3] - 8 && z < A.HANGARS[0][1] && A.HANGARS.every((h) => x < h[0] - 1 || x > h[2] + 1), `a mast at ${x}, ${z}`);
    for (const p of A.PARKED) assert.ok(Math.hypot(x - p.at[0], z - p.at[1]) > 12, `a mast on a parked ${p.kind}`);
  }
  assert.ok(A.MAST_H < 12.5);
  for (const [x, z] of A.BASE_POOLS) assert.ok(inRect(A.APRON, x, z), `a pool off the apron at ${x}, ${z}`);
  // Each searchlight at rest looks in: 15 along its way, and all its sweep, inside the fence
  for (const w of A.WATCHTOWERS)
    for (const d of [-A.SWEEP, 0, A.SWEEP]) {
      const a = A.searchRest(w) + d;
      const p: Pt = [w[0] + Math.cos(a) * 15, w[1] - Math.sin(a) * 15];
      assert.ok(inAirbase(...p), `the searchlight at ${w} looks out at ${p}`);
    }
});

test("the crack in the fence (docs/airbase-breakin-plan.md): open through on foot and wide enough for a tank, the fence solid either side", async () => {
  const { BREACH, FENCE_RUNS, inAirbase, southFenceZ, TANK } = await import('../src/scripts/city3d/airbase');
  const { SOLIDS } = await import('../src/scripts/city3d/solids');
  const { x, z, half } = BREACH;
  assert.ok(Math.abs(z - southFenceZ(x)) < 1e-9, 'on the fence line');
  assert.ok(half * 2 > TANK.W + 2, 'too narrow for a tank');
  // Nothing solid in a lane through it, from the fields outside to the grass inside
  const lane = (s: number) => [x - TANK.W / 2 - 0.3 + s, z - 12, x + TANK.W / 2 + 0.3 + s, z + 12];
  const hit = SOLIDS.filter((b) => { const [x0, z0, x1, z1] = lane(0); return b[2] > x0 && b[0] < x1 && b[3] > z0 && b[1] < z1; });
  assert.deepEqual(hit, [], 'something solid in the way');
  assert.ok(inAirbase(x, z - 6) && !inAirbase(x, z + 6), 'in from outside');
  // The fence stands either side of it: its runs stop at the gap's edges and the solids along it carry on beyond
  const ends = FENCE_RUNS.flat().filter((p) => Math.abs(Math.hypot(p[0] - x, p[1] - z) - half) < 0.05);
  assert.equal(ends.length, 2, 'the fence breaks either side of the crack');
  for (const s of [-1, 1]) {
    const px = x + s * (half + 4);
    const pz = southFenceZ(px);
    assert.ok(SOLIDS.some((b) => px > b[0] - 0.3 && px < b[2] + 0.3 && pz > b[1] - 0.3 && pz < b[3] + 0.3 && b[4] > 3), `no fence ${s < 0 ? 'west' : 'east'} of the crack`);
  }
});

test("the vehicles you can take (docs/airbase-breakin-plan.md): inside the fence, clear of each other and of every solid, soft not solid", async () => {
  const { LOANS, loanCircles, loanSize, nearestLoan, setTaken, taken } = await import('../src/scripts/city3d/airbaseloans');
  const { SOLIDS } = await import('../src/scripts/city3d/solids');
  const kinds = new Set(LOANS.map((l) => l.kind));
  for (const k of ['tank', 'atv', 'jeep', 'truck'] as const) assert.ok(kinds.has(k), `no ${k} to take`);
  assert.equal(new Set(LOANS.map((l) => l.id)).size, LOANS.length, 'two share an id');
  // (the Mud Buster in its three: army green, camouflaged, midnight black)
  const jeeps = LOANS.filter((l) => l.kind === 'jeep');
  assert.deepEqual(jeeps.map((l) => !!l.camo), [false, true, false]);
  assert.equal(new Set(jeeps.map((l) => `${l.paint}${l.camo ?? ''}`)).size, 3);
  for (const l of LOANS) {
    assert.ok(inAirbase(l.x, l.z), `${l.id} outside the fence`);
    const { L, W } = loanSize(l.kind);
    // Its footprint clear of every solid (a taken one starts where it stands)
    const [fx, fz] = [Math.cos(l.yaw), -Math.sin(l.yaw)];
    for (const s of [-0.5, 0, 0.5]) for (const w of [-0.5, 0.5]) {
      const [px, pz] = [l.x + fx * s * L - fz * w * W, l.z + fz * s * L + fx * w * W];
      assert.ok(!SOLIDS.some((b) => px > b[0] && px < b[2] && pz > b[1] && pz < b[3]), `${l.id} stands in something solid`);
    }
    for (const o of LOANS) if (o !== l) for (const a of loanCircles(l)) for (const c of loanCircles(o)) assert.ok(Math.hypot(a.x - c.x, a.z - c.z) > a.r + c.r + 0.2, `${l.id} touches ${o.id}`);
  }
  // Taken, its spot is empty: the next nearest is offered
  const first = LOANS[0];
  assert.equal(nearestLoan(first.x, first.z)?.loan.id, first.id);
  setTaken(first.id, true);
  assert.notEqual(nearestLoan(first.x, first.z)?.loan.id, first.id);
  setTaken(first.id, false);
  assert.equal(taken.size, 0);
});

test("the joyrides drive as they should (docs/airbase-breakin-plan.md): the tank slowest, the jeep quickest; a tank and a truck out through the crack", async () => {
  const { LOAN_DRIVE } = await import('../src/scripts/city3d/airbaseloans');
  const { BREACH } = await import('../src/scripts/city3d/airbase');
  const { newCar, stepCar, tune } = await import('../src/scripts/city3d/drive-sim');
  const { SOLIDS } = await import('../src/scripts/city3d/solids');
  const T = (k: keyof typeof LOAN_DRIVE) => tune(LOAN_DRIVE[k].stats, LOAN_DRIVE[k].size, LOAN_DRIVE[k].feel);
  assert.ok(T('tank').top < T('truck').top && T('truck').top < T('jeep').top, 'the tank should be slowest, the jeep quickest');
  const boxes = SOLIDS.filter((b) => Math.abs((b[0] + b[2]) / 2 - BREACH.x) < 30 && Math.abs((b[1] + b[3]) / 2 - BREACH.z) < 30);
  for (const k of ['tank', 'truck'] as const) {
    // From inside, nose south through the gap and out into the fields
    const c = newCar(BREACH.x, BREACH.z - 9, -Math.PI / 2);
    let hit = 0;
    for (let i = 0; i < 6 * 60; i++) hit = Math.max(hit, stepCar(c, { throttle: 1, steer: 0, handbrake: false }, T(k), 1 / 60, { boxes, soft: [] }, [-2000, -2000, 2000, 2000, 99]));
    assert.ok(c.z > BREACH.z + 4 && !inAirbase(c.x, c.z), `the ${k} didn't get out (${c.x.toFixed(1)}, ${c.z.toFixed(1)}, hit ${hit.toFixed(2)})`);
    assert.ok(hit === 0, `the ${k} hit the fence (${hit.toFixed(2)})`);
  }
});

test("the jets and the helicopters you can take (the break-in's Phase 3): the shelters' three and the apron's two, not the open hangar's", async () => {
  const { AIR_LOANS, setTaken, taken } = await import('../src/scripts/city3d/airbaseloans');
  const { PARKED } = await import('../src/scripts/city3d/airbasedress');
  const { TUNES } = await import('../src/scripts/city3d/flight-sim');
  assert.equal(AIR_LOANS.filter((a) => a.plane === 'fighter').length, 3);
  assert.equal(AIR_LOANS.filter((a) => a.plane === 'chopper').length, 2);
  assert.equal(new Set(AIR_LOANS.map((a) => a.id)).size, AIR_LOANS.length);
  for (const a of AIR_LOANS) {
    const p = PARKED[a.index];
    assert.deepEqual(p.at, [a.x, a.z, a.yaw], `${a.id} isn't where its stand is`);
    assert.equal(p.kind, a.plane === 'fighter' ? 'fighter' : 'utility');
    assert.ok(inAirbase(a.x, a.z), `${a.id} is outside the fence`);
    assert.ok(TUNES[a.plane], `${a.plane} has no handling`);
  }
  // (the open hangar's fighter stays: your own Arcwing shares that hangar)
  assert.equal(PARKED.filter((p) => p.kind === 'fighter').length - 3, 1);
  setTaken(AIR_LOANS[0].id, true);
  assert.ok(taken.has(AIR_LOANS[0].id));
  setTaken(AIR_LOANS[0].id, false);
  assert.ok(!taken.has(AIR_LOANS[0].id));
});
