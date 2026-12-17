// Over a high wall (docs/climb-plan.md Phase 1; climbable.ts, wallclimb.ts, vault.ts's `wall` kind): which walls
// are marked to climb (and that nothing forbidden is), when Jump at one climbs it, and the climb itself: where he
// is stage by stage, his hands held on the top and his feet on its faces where they're planted, nothing of him
// inside it, from where he set off to the far side facing the way he was going.
import { FENCE2_BOXES, VENUE2_SOLIDS } from '../src/scripts/city3d/kartvenue2';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FIGURE_SCALE, makeSkeleton, newPose, poseSkeleton, type BoneName } from '../src/scripts/city3d/skeleton';
import { climbKind, climbRun, climbTags, tagClimb, tagRun, tagSegs } from '../src/scripts/city3d/climbable';
import { FENCE_RUNS, HIGH_FENCES, HIGH_WALLS, LOW_THINGS, LOW_WALLS, OVER, isLow, isWall, overAhead, overAt, overLand, overPose, staged, type Over } from '../src/scripts/city3d/vault';
import { FENCE, STAGES, WALL, climbCues, newCues, stageAt, wallAt, wallPlan, wallPose, wallWorld, type ClimbCue, type WallWay } from '../src/scripts/city3d/wallclimb';
import { PROJECT_SOLIDS, THE_BLOCK } from '../src/scripts/city3d/projects';
import { FRINGE_SOLIDS } from '../src/scripts/city3d/fringes';
import { SITE_SOLIDS } from '../src/scripts/city3d/crestsites';
import { AMENITY_SOLIDS, CLUB_FENCES } from '../src/scripts/city3d/sunamenities';
import { plotRuns, plotSolids } from '../src/scripts/city3d/villageplots';
import { YARD_RUNS as TERRACE_RUNS, YARD_SOLIDS as TERRACE_SOLIDS } from '../src/scripts/city3d/terracedress';
import { SOLIDS, type Box } from '../src/scripts/city3d/solids';
import { WALL_SOLIDS, FLOOD_SOLIDS } from '../src/scripts/city3d/wall';
import { AIRBASE_SOLIDS } from '../src/scripts/city3d/airbase';
import { YARD_WALL_RUNS, YARD_SOLIDS, BLOCK } from '../src/scripts/city3d/sunyards';
import { COMPOUND_WALLS, WALL_H } from '../src/scripts/city3d/home';
import { YARD_WALL_RUNS as CHURCH_RUNS, CHURCHYARD_SOLIDS, YARD_WALL_H } from '../src/scripts/city3d/churchyard';
import { LYCHGATE } from '../src/scripts/city3d/aldwyns';
import { DRESS_OF, FRONT_RUNS as TERRACE_FRONTS, FRONT_TOP } from '../src/scripts/city3d/terracedress';
import { FRONT_WALL_RUNS, TERRACE_GROUND_SOLIDS } from '../src/scripts/city3d/southterraces';
import { FRONT_RUNS as SEMI_FRONTS, FRONT_SOLIDS as SEMI_SOLIDS } from '../src/scripts/city3d/semidress';
import { PUB_SOLIDS, PUB_WALL_RUNS } from '../src/scripts/city3d/pubdress';
import { GREEN_WALL_RUNS, STREET_SOLIDS } from '../src/scripts/city3d/highroaddress';
import { GATEWAY_SOLIDS, WING_SOLIDS } from '../src/scripts/city3d/crestgate';
import { PORT_SOLIDS } from '../src/scripts/city3d/docksport';

const K = FIGURE_SCALE;
const R = 0.17;
const all = () => true;
const none = () => false;
const asWall = () => 'wall' as const;
const asFence = () => 'fence' as const;
const notHigh = () => null;

test('the walls marked to climb: real walls among the solids, thin enough to go over, and nothing forbidden', () => {
  assert.ok(HIGH_WALLS.length >= 25, `${HIGH_WALLS.length}`);
  for (const b of HIGH_WALLS) {
    assert.equal(climbKind(b), 'wall');
    assert.ok(Math.min(b[2] - b[0], b[3] - b[1]) <= OVER.wallDeep, `${b.join(',')}: too thick to go over`);
    assert.ok(Math.max(b[2] - b[0], b[3] - b[1]) > 0.6, `${b.join(',')}: a post, not a wall`);
    assert.ok(!isLow(b), `${b.join(',')}: a low thing too`);
  }
  // (every one is a solid walking meets: the grids' copies are known by their plan numbers, lifted or not)
  assert.equal(SOLIDS.filter((b) => climbKind(b) === 'wall').length, HIGH_WALLS.length + LOW_WALLS.length);
  assert.equal(COMPOUND_WALLS.length, 6);
  assert.ok(COMPOUND_WALLS.every((b) => b[4] - 0.15 <= OVER.wall && b[4] - 0.15 >= WALL_H - 1e-6), 'the compound wall is in reach of the climb from its yard');
  // (never the city's wall, the flood wall or the air base's)
  for (const b of [...WALL_SOLIDS, ...FLOOD_SOLIDS, ...AIRBASE_SOLIDS]) assert.equal(climbKind(b), null, `${b.join(',')}`);
  // (a lazy district marks its own as it loads: Sunridge's block walls, each by its run, the slanted ones too)
  const before = climbTags().size;
  tagSegs(YARD_WALL_RUNS);
  assert.ok(climbTags().size >= before + 60, `${climbTags().size - before} block walls' boxes`);
  assert.ok(YARD_WALL_RUNS.some((r) => r.boxes.length > 1), 'slanted runs, in pieces');
  for (const r of YARD_WALL_RUNS)
    for (const b of r.boxes) {
      assert.ok(YARD_SOLIDS.includes(b) && Math.abs(b[4] - 0.15 - BLOCK.h) < 1e-6);
      assert.deepEqual(climbRun(b), { a: r.a, b: r.b, t: BLOCK.t });
    }
  assert.ok(YARD_SOLIDS.some((b) => !isWall(b)), 'the sheds, trees and beds are not');
});

test('the fences marked to climb (Phase 2): the courts\' and cages\', Lot 9\'s, the airport\'s, the gardens\'; never the forbidden', () => {
  const keyOf = (b: readonly number[]) => b.slice(0, 4).map((n) => n.toFixed(3)).join(',');
  const solid = new Set(SOLIDS.map(keyOf));
  assert.ok(HIGH_FENCES.length >= 20 && FENCE_RUNS.length >= 20, `${HIGH_FENCES.length} boxes, ${FENCE_RUNS.length} runs`);
  for (const b of [...HIGH_FENCES, ...FENCE_RUNS.flatMap((r) => r.boxes as Box[])]) {
    assert.equal(climbKind(b), 'fence');
    assert.ok(solid.has(keyOf(b)), `${b.join(',')}: not among the solids`);
    assert.ok(!isLow(b));
  }
  // (a run is its line: as thick as the fence, not as its boxes; its boxes stand on it)
  for (const r of FENCE_RUNS) {
    assert.ok(r.t <= 0.15 && Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]) > 0.3);
    for (const b of r.boxes) {
      const [cx, cz] = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
      const L = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]);
      const off = Math.abs(-(cx - r.a[0]) * (r.b[1] - r.a[1]) + (cz - r.a[1]) * (r.b[0] - r.a[0])) / L;
      assert.ok(off < 0.02, `${b.join(',')}: ${off.toFixed(3)} off its run's line`);
      assert.ok(b[4] - 0.15 <= OVER.fence, 'in reach of the climb');
    }
  }
  assert.ok(FENCE_RUNS.some((r) => Math.abs(r.a[0] - r.b[0]) > 0.5 && Math.abs(r.a[1] - r.b[1]) > 0.5), 'slanted runs among them (Lot 9\'s)');
  // (never: the handball wall, the substation's palisade, the reservoir's fence, the air base, the city's wall; nor a building, a car or a post)
  const handball = PROJECT_SOLIDS.find((b) => Math.abs(b[0] - THE_BLOCK.handball[0]) < 1e-6 && Math.abs(b[1] - THE_BLOCK.handball[1]) < 1e-6)!;
  assert.ok(handball && climbKind(handball) === null, 'the handball wall');
  for (const b of [...FRINGE_SOLIDS, ...SITE_SOLIDS, ...WALL_SOLIDS, ...FLOOD_SOLIDS, ...AIRBASE_SOLIDS]) assert.equal(climbKind(b), null, `${b.join(',')}`);
  const marked = SOLIDS.filter(isWall).length;
  assert.ok(marked < SOLIDS.length * 0.2, `${marked} of ${SOLIDS.length} solids marked`);
  // (the lazy districts' own, marked as their chunks join them: the club's courts, the council estate's gardens, the terraces' yards)
  tagClimb(CLUB_FENCES, 'fence');
  assert.ok(CLUB_FENCES.length === 10 && CLUB_FENCES.every((b) => AMENITY_SOLIDS.includes(b)));
  const plots = plotSolids();
  tagSegs(plotRuns());
  assert.ok(plotRuns().length > 100 && plotRuns().every((r) => r.boxes.every((b) => plots.includes(b))));
  assert.ok(plots.some((b) => climbKind(b) === 'fence') && plots.some((b) => climbKind(b) === 'wall') && plots.some((b) => climbKind(b) === null), 'fences, front walls; not the pillars');
  // (Riverside Raceway's fence, marked as its venue's solids join the city's: one box a run, as thin as the fence, in reach)
  tagClimb(FENCE2_BOXES, 'fence');
  assert.ok(FENCE2_BOXES.length === 6 && FENCE2_BOXES.every((b) => VENUE2_SOLIDS.includes(b) && climbKind(b) === 'fence' && Math.min(b[2] - b[0], b[3] - b[1]) <= 0.15 && b[4] <= OVER.fence));
  assert.ok(VENUE2_SOLIDS.filter((b) => climbKind(b) !== null).length === 6, 'only the fence: not the sheds, the stand or the arch');
  tagSegs(TERRACE_RUNS);
  assert.ok(TERRACE_RUNS.length > 50 && TERRACE_SOLIDS.every((b) => climbKind(b) === 'fence'));
});

test('the low walls the vault missed (Phase 3): marked by their lines, gone over by their real tops; a low thing is known by its plan', () => {
  // (a low thing on the south's rolling ground has its top lifted with it: known all the same)
  const low = LOW_THINGS[0];
  assert.ok(isLow(low) && isLow([low[0], low[1], low[2], low[3], low[4] + 3]));
  assert.ok(!isLow([low[0] + 0.01, low[1], low[2], low[3], low[4]]));
  // (the Docks' fuel bund: in the boot)
  assert.equal(LOW_WALLS.length, 5);
  for (const b of LOW_WALLS) assert.ok(climbKind(b) === 'wall' && PORT_SOLIDS.includes(b) && !climbRun(b));
  // (the lazy districts' own, as their chunks do: the churchyard's wall, the terraces' and semis' front boundaries, the pub's yard walls, the High Road green's, Crestmont's wings)
  tagSegs([...CHURCH_RUNS, ...TERRACE_FRONTS, ...SEMI_FRONTS, ...PUB_WALL_RUNS, ...GREEN_WALL_RUNS]);
  tagClimb(WING_SOLIDS, 'wall');
  const within = (runs: { boxes: readonly (readonly number[])[] }[], solids: Box[], name: string) => {
    assert.ok(runs.length > 0, name);
    // (by their numbers: the green's are worked out again for its runs)
    const have = new Set(solids.map((b) => b.join(',')));
    for (const r of runs) {
      assert.ok(r.boxes.length > 0, `${name}: a run with no boxes`);
      for (const b of r.boxes) assert.ok(have.has(b.join(',')) && climbKind(b) === 'wall' && climbRun(b), `${name}: ${b.join(',')}`);
    }
  };
  within(CHURCH_RUNS, CHURCHYARD_SOLIDS, 'the churchyard');
  within(TERRACE_FRONTS, TERRACE_GROUND_SOLIDS, 'the terraces');
  within(SEMI_FRONTS, SEMI_SOLIDS, 'the semis');
  within(PUB_WALL_RUNS, PUB_SOLIDS, 'the pub');
  within(GREEN_WALL_RUNS, STREET_SOLIDS, 'the green');
  assert.ok(WING_SOLIDS.length === 2 && WING_SOLIDS.every((b) => GATEWAY_SOLIDS.includes(b) && climbKind(b) === 'wall'));
  // (every front boundary's box is in a run; the pub's hedge and piers, the green's benches are not)
  assert.equal(SEMI_FRONTS.reduce((n, r) => n + r.boxes.length, 0), SEMI_SOLIDS.length);
  assert.equal(TERRACE_FRONTS.length, FRONT_WALL_RUNS.length);
  assert.ok(PUB_SOLIDS.some((b) => !isWall(b)) && STREET_SOLIDS.some((b) => !isWall(b)));
  // (the terraces' walls' boxes are in the boot's solids, known there by their plan)
  assert.ok(SOLIDS.filter((b) => climbRun(b)?.rise).length >= TERRACE_GROUND_SOLIDS.length);
  // (the lychgate's way in stays open: no piece of the wall across it)
  for (const r of CHURCH_RUNS) for (const b of r.boxes) assert.ok(Math.hypot((b[0] + b[2]) / 2 - LYCHGATE.at[0], (b[1] + b[3]) / 2 - LYCHGATE.at[1]) > LYCHGATE.w / 2 - 0.15);

  // Jump at one, square on from either side, its middle: over it, by its line and its real top
  const at = (r: { a: readonly number[]; b: readonly number[]; t: number }, f: number, side: 1 | -1, back = 0.3) => {
    const len = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]);
    const [tx, tz] = [(r.b[0] - r.a[0]) / len, (r.b[1] - r.a[1]) / len];
    const [nx, nz] = [-tz * side, tx * side];
    const d = r.t / 2 + back;
    return { x: r.a[0] + (r.b[0] - r.a[0]) * f + nx * d, z: r.a[1] + (r.b[1] - r.a[1]) * f + nz * d, dir: Math.atan2(-nx, -nz), len };
  };
  const over = (r: Parameters<typeof at>[0], solids: Box[], ground: number, side: 1 | -1 = 1, f = 0.5) => {
    const p = at(r, f, side);
    return overAhead(p.x, p.z, p.dir, ground, solids, R);
  };
  // (a terrace's front wall: its solid's top is too low over the sidewalk to count; its coping's, railings' or hedge's isn't)
  const frontOf = (r: (typeof TERRACE_FRONTS)[number]) => DRESS_OF.get(FRONT_WALL_RUNS[TERRACE_FRONTS.indexOf(r)].house)!.front;
  for (const front of ['plain', 'railings', 'hedge'] as const) {
    const runs = TERRACE_FRONTS.filter((r) => frontOf(r) === front && Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]) > 0.8);
    assert.ok(runs.length > 0, front);
    for (const r of runs.slice(0, 6))
      for (const side of [1, -1] as const) {
        const o = over(r, TERRACE_GROUND_SOLIDS, 0.15, side);
        assert.ok(o, `${front} from side ${side}`);
        assert.equal(o.kind, front === 'railings' ? 'climb' : 'vault', front);
        assert.ok(Math.abs(o.h - FRONT_TOP[front]) < 1e-6 && Math.abs(o.top - 0.15 - FRONT_TOP[front]) < 1e-6, `${front}: ${o.h}`);
        assert.ok(Math.abs(o.far - o.near - r.t) < 1e-6, `${front}: as deep as it's drawn`);
        assert.ok(Math.abs(o.near - (0.3)) < 1e-6);
      }
    // (unmarked, the same wall is nothing: too low)
    const p = at(runs[0], 0.5, 1);
    assert.equal(overAhead(p.x, p.z, p.dir, 0.15, TERRACE_GROUND_SOLIDS, R, none, notHigh), null);
  }
  // (the churchyard's wall, the semis' boundaries, the pub's and the green's walls, the wings, the bund: a vault or a climb, never the staged one)
  const lowWay = (o: Over | null, name: string) => {
    assert.ok(o, name);
    assert.ok((o.kind === 'vault' || o.kind === 'climb') && !staged(o), `${name}: ${o.kind}`);
    assert.ok(o.h >= OVER.min && o.h <= OVER.climb, `${name}: ${o.h}`);
  };
  for (const r of CHURCH_RUNS.filter((q) => q.boxes.length > 2)) {
    // (at a piece's middle, clear of the corners)
    const b = r.boxes[1];
    const len = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]);
    const f = (((b[0] + b[2]) / 2 - r.a[0]) * (r.b[0] - r.a[0]) + ((b[1] + b[3]) / 2 - r.a[1]) * (r.b[1] - r.a[1])) / len / len;
    for (const side of [1, -1] as const) {
      // (from where he can stand: a slanting piece's box reaches out past its wall)
      let back = 0.3;
      const inBox = (q: { x: number; z: number }) => r.boxes.some((c) => q.x > c[0] - R && q.x < c[2] + R && q.z > c[1] - R && q.z < c[3] + R);
      while (inBox(at(r, f, side, back))) back += 0.02;
      assert.ok(back < OVER.reach + R, `${back}`);
      const p = at(r, f, side, back);
      const o = overAhead(p.x, p.z, p.dir, 0, CHURCHYARD_SOLIDS, R);
      lowWay(o, 'the churchyard wall');
      assert.ok(Math.abs(o!.h - YARD_WALL_H) < 1e-6 && Math.abs(o!.far - o!.near - 0.24) < 1e-6);
    }
  }
  let semis = 0;
  for (const r of SEMI_FRONTS.filter((q) => Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) > 1).slice(0, 40))
    for (const side of [1, -1] as const) {
      lowWay(over(r, SEMI_SOLIDS, 0.15, side), 'a semi\'s front boundary');
      semis++;
    }
  assert.ok(semis >= 20);
  assert.ok(SEMI_FRONTS.some((r) => r.t === 0.5) && SEMI_FRONTS.some((r) => r.t === 0.14), 'hedges as thick as drawn, walls and pickets as their solids');
  for (const r of PUB_WALL_RUNS.filter((q) => Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) > 1.2)) lowWay(over(r, PUB_WALL_RUNS.flatMap((q) => q.boxes), 0.15), 'the pub\'s yard wall');
  for (const r of GREEN_WALL_RUNS.filter((q) => Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) > 1.2)) lowWay(over(r, GREEN_WALL_RUNS.flatMap((q) => q.boxes as Box[]), 0.15), 'the green\'s railings');
  for (const b of [...WING_SOLIDS, ...LOW_WALLS]) {
    const ew = b[2] - b[0] > b[3] - b[1];
    const [x, z] = ew ? [(b[0] + b[2]) / 2, b[1] - 0.3] : [b[0] - 0.3, (b[1] + b[3]) / 2];
    lowWay(overAhead(x, z, ew ? 0 : Math.PI / 2, WING_SOLIDS.includes(b) ? b[4] - 0.95 : 0, [b], R), 'a wing or the bund');
  }
});

test('a run that slants, a chain of small boxes, a box wider than its fence: gone over by its line (Phase 2)', () => {
  // A fence from (-3, 5) to (3, -1), in pieces: come at from the south-west, square to it
  const pieces: Box[] = [];
  for (let k = 0; k < 12; k++) pieces.push([-3 + k * 0.5 - 0.05, 5 - (k + 1) * 0.5 - 0.05, -3 + (k + 1) * 0.5 + 0.05, 5 - k * 0.5 + 0.05, 1.5]);
  tagRun(pieces, 'fence', [-3, 5], [3, -1], 0.1);
  const dir = Math.PI / 4;
  // (he stands 0.5 from its line, going at it along its normal: (1, 1) / root 2)
  const [x, z] = [1 - 0.5 * Math.SQRT1_2, 1 - 0.5 * Math.SQRT1_2];
  const o = overAhead(x, z, dir, 0, pieces, R, none)!;
  assert.equal(o.kind, 'fence');
  assert.ok(o.mesh && staged(o));
  assert.ok(Math.abs(o.dir - dir) < 1e-9 && Math.abs(o.near - 0.45) < 1e-9 && Math.abs(o.far - 0.55) < 1e-9, `${o.dir} ${o.near} ${o.far}: its line's faces, not a piece's box`);
  // (come at along x: turned square to it, straight through)
  const sx = overAhead(x, z, Math.PI / 2 - 0.2, 0, pieces, R, none)!;
  assert.ok(Math.abs(sx.dir - dir) < 1e-9 && Math.abs(sx.near - 0.45) < 1e-9 && Math.abs(sx.x1 - sx.z1 - (x - z)) < 1e-9);
  // (from the other side: the other way)
  const back = overAhead(1 + 0.5 * Math.SQRT1_2, 1 + 0.5 * Math.SQRT1_2, dir + Math.PI, 0, pieces, R, none)!;
  assert.ok(Math.abs(Math.abs(back.dir - dir) - Math.PI) < 1e-9 && Math.abs(back.near - 0.45) < 1e-9);
  // (past its end, where only the last piece's corner is in the way: nothing)
  assert.equal(overAhead(3.2 - 0.3, -1.2 - 0.3, dir, 0, pieces, R, none), null);
  // A chain of small boxes along x with gaps between them: the way between two of them still meets the fence
  const chain: Box[] = [];
  for (let k = 0; k <= 24; k++) chain.push([10 + k * 0.25 - 0.08, 2 - 0.08, 10 + k * 0.25 + 0.08, 2 + 0.08, 1.18]);
  tagRun(chain, 'fence', [10, 2], [16, 2], 0.08);
  const gap = overAhead(13.125, 1.5, 0, 0, chain, R, none)!;
  assert.equal(gap.kind, 'fence');
  assert.ok(Math.abs(gap.near - 0.46) < 1e-9 && Math.abs(gap.far - 0.54) < 1e-9);
  assert.equal(overAhead(16.3, 1.5, 0, 0, chain, R, none), null, 'past its end');
  assert.equal(overAhead(15.97, 1.5, 0, 0, chain, R, none), null, 'at its end: no room for a hand');
  // (a low one of the same, a front wall: vaulted by its line)
  const front: Box[] = chain.map((b): Box => [b[0], b[1] + 10, b[2], b[3] + 10, 0.65]);
  tagRun(front, 'wall', [10, 12], [16, 12], 0.08);
  const v = overAhead(13.125, 11.5, 0, 0.15, front, R, none)!;
  assert.equal(v.kind, 'vault');
  assert.ok(Math.abs(v.near - 0.46) < 1e-9 && Math.abs(v.far - 0.54) < 1e-9);
  // A box wider than the fence in it (the kart park's): his hands on the fence, not the box's edge
  const wide: Box = [20, 2 - 0.25, 26, 2 + 0.25, 1.2];
  tagRun([wide], 'fence', [20, 2], [26, 2], 0.1);
  const k = overAhead(23, 1.4, 0, 0, [wide], R, none)!;
  assert.ok(k.kind === 'fence' && Math.abs(k.near - 0.55) < 1e-9 && Math.abs(k.far - 0.65) < 1e-9);
});

test('a fence: up to three times his height; one too high to jump for is gone up hand over hand and down again (Phase 2)', () => {
  const f = (h: number) => overAhead(0, 1.3, 0, 0, [wall(h, 0.08)], R, none, asFence);
  assert.equal(f(2.6)?.kind, 'fence');
  assert.equal(f(OVER.fence + 0.1), null, 'too high');
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(2.6, 0.08)], R, none, asWall), null, 'a wall that high has no holds');
  assert.equal(f(0.5)?.kind, 'vault');
  // (a garden fence: caught by its top from a jump, as a wall is; no faster or slower)
  const low = f(1.0)!;
  const lp = wallPlan(low);
  assert.ok(low.mesh && !lp.scale && !lp.descend && Math.abs(lp.dur - wallPlan({ ...low, mesh: false }).dur) < 1e-9);
  // (a court's: up it from where a jump takes him; let go on the far side from where the drop's short)
  const high = f(2.6)!;
  assert.ok(overLand(high, 0));
  const hp = wallPlan(high);
  assert.ok(hp.scale && hp.descend);
  assert.ok(Math.abs(hp.grab[1] - FENCE.rise) < 1e-9 && Math.abs(hp.low1[1] - FENCE.drop) < 1e-9);
  assert.ok(hp.dur > 5 && hp.dur < 8, `${hp.dur.toFixed(2)} s`);
  assert.ok(Math.abs(high.dur - hp.dur) < 1e-9);
  const mid = wallPlan(f(1.6)!);
  assert.ok(mid.scale && mid.dur < hp.dur - 1.5 && mid.dur > lp.dur, 'the higher, the longer');
});

const wall = (h: number, d = 0.3, x0 = -3, x1 = 3): Box => [x0, 2, x1, 2 + d, h];

test('Jump at a wall marked to climb: climbed up to twice his height, square on, where its top has room for his hands', () => {
  const o = overAhead(0, 1.3, 0, 0, [wall(1.8)], R, none, asWall)!;
  assert.equal(o.kind, 'wall');
  assert.ok(Math.abs(o.near - 0.7) < 1e-9 && Math.abs(o.far - 1.0) < 1e-9 && o.top === 1.8);
  assert.ok(o.dur > 2.5 && o.dur < 5, `${o.dur} s`);
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(1.8)], R, all, notHigh), null, 'not marked: too high to go over');
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(1.8)], R), null, 'nor by default, unless the city marks it');
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(OVER.wall + 0.1)], R, none, asWall), null, 'too high even so');
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(1.5, 0.8)], R, none, asWall), null, 'too thick');
  assert.equal(overAhead(0, 1.3, Math.PI, 0, [wall(1.5)], R, none, asWall), null, 'going the other way');
  assert.equal(overAhead(0, 0.2, 0, 0, [wall(1.5)], R, none, asWall), null, 'out of reach');
  // (a marked wall no higher than a low thing is gone over as one)
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(0.5)], R, none, asWall)?.kind, 'vault');
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(0.9)], R, none, asWall)?.kind, 'climb');
  // (come at on the slant: he turns square to it, and goes straight through)
  const s = overAhead(0, 1.5, 0.6, 0, [wall(1.5)], R, none, asWall)!;
  assert.equal(s.kind, 'wall');
  assert.ok(Math.abs(s.dir) < 1e-9 && s.from === 0.6 && Math.abs(s.x1) < 1e-9 && s.z1 > 2.3 + R, 'square on');
  assert.ok(Math.abs(s.near - 0.5) < 1e-9, `${s.near}: its face straight ahead of him, not along the slant`);
  assert.ok(Math.abs(wallAt(s, 0).face - 0.6) < 1e-6 && Math.abs(wallAt(s, wallPlan(s).ends[0]).face) < 1e-6, 'turned square by the take-off');
  // (at its end: no room for a hand; unless the wall carries on in another box)
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(1.5, 0.3, -3, 0.1)], R, none, asWall), null, "its top stops beside him");
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(1.5, 0.3, -3, 0.1), wall(1.5, 0.3, 0.1, 3)], R, none, asWall)?.kind, 'wall');
  assert.equal(overAhead(0, 1.3, 0, 0, [wall(1.5, 0.3, -3, 0.1), wall(1.2, 0.3, 0.1, 3)], R, none, asWall), null, 'a lower run beside it is not its top');
});

test('the landing: a wall from the far side too, and not too far down', () => {
  const o = overAhead(0, 1.3, 0, 0, [wall(1.6)], R, none, asWall)!;
  assert.ok(overLand(o, 0) && o.g1 === 0);
  const flat = o.dur;
  assert.ok(overLand(o, -0.4) && o.dur > flat, 'further to drop takes longer');
  assert.ok(!overLand(o, -OVER.wallDrop - 0.1), 'too far down');
  assert.ok(!overLand(o, 1.6 - OVER.wallFar + 0.1), 'the ground over there nearly at its top');
  const low = overAhead(0, 1.3, 0, 0, [wall(0.5)], R, all)!;
  assert.ok(overLand(low, 0.2) && !overLand(low, OVER.drop + 0.1), 'a vault lands near his own ground, as ever');
});

const way = (h: number, d: number, g1 = 0, sgn: 1 | -1 = 1, dir = 0, mesh = false): WallWay => ({ dir, x0: 3, z0: -2, near: 0.5, far: 0.5 + d, top: h, g0: 0, g1, len: 0.5 + d + OVER.land + R, sgn, mesh });
const CASES: [number, number, number, (1 | -1)?, number?, boolean?][] = [
  [1.0, 0.16, 0],
  [1.2, 0.4, 0],
  [1.6, 0.5, 0.15],
  [1.8, 0.3, 0],
  [1.8, 0.3, -0.4],
  [1.5, 0.3, 0, -1, 2.1],
  // (fences: a garden's, Lot 9's, a court's mirrored, the cage, one onto lower ground)
  [1.03, 0.08, 0, 1, 0, true],
  [1.35, 0.1, 0, 1, 0.7, true],
  [1.6, 0.12, 0, -1, 4, true],
  [2.6, 0.08, 0, 1, 0, true],
  [2.2, 0.2, -0.3, 1, 0, true],
];

test('the climb, stage by stage: from where he set off, up to hang, pushed up, astride, down the far side, to the landing', () => {
  for (const [h, d, g1, sgn, dir, mesh] of CASES) {
    const o = way(h, d, g1, sgn, dir, mesh);
    const pl = wallPlan(o);
    assert.equal(pl.ends.length, STAGES.length);
    // (each stage takes time; going up and down a face hand over hand only where a fence is too high to jump for)
    assert.ok(pl.ends.every((e, k) => e > (k ? pl.ends[k - 1] : 0) || (STAGES[k] === 'scale' && !pl.scale) || (STAGES[k] === 'descend' && !pl.descend)), 'each stage takes time');
    assert.equal(!!pl.scale, !!mesh && h > 1.3);
    assert.ok(pl.dur > 2.4 && pl.dur < (pl.scale ? 8 : 4.8), `${h} high: ${pl.dur.toFixed(2)} s`);
    // (hanging: under its top by his reach, never under the ground; astride: his hips over its top)
    assert.ok(pl.hang[1] >= o.g0 && pl.hang1[1] >= o.g1 && pl.hang[1] <= h - WALL.hang + 1e-9);
    assert.ok(pl.seat0[0] >= o.near && pl.seat1[0] <= o.far && pl.seat0[0] <= pl.seat1[0] + 1e-9);
    const a = wallAt(o, 0);
    assert.ok(Math.abs(a.x - o.x0) < 1e-9 && Math.abs(a.z - o.z0) < 1e-9 && a.y === 0 && a.stage === 'run');
    const b = wallAt(o, pl.dur);
    assert.ok(Math.abs(b.x - (o.x0 + Math.sin(o.dir) * o.len)) < 1e-9 && Math.abs(b.z - (o.z0 + Math.cos(o.dir) * o.len)) < 1e-9 && Math.abs(b.y - g1) < 1e-9);
    // (round once on the way: facing the way he was going again)
    assert.ok(Math.abs(Math.abs(b.face - o.dir) - Math.PI * 2) < 1e-6, `${b.face - o.dir}`);
    // No jumps: he never moves or turns faster than a body can
    let last = a;
    let k = 0;
    let top = -Infinity;
    for (let t = 1 / 120; t <= pl.dur; t += 1 / 120) {
      const at = wallAt(o, t);
      const moved = Math.hypot(at.x - last.x, at.y - last.y, at.z - last.z) * 120;
      assert.ok(moved < 5.5, `${h} high at ${t.toFixed(2)} (${at.stage}): ${moved.toFixed(1)} tiles/s`);
      assert.ok(Math.abs(at.face - last.face) * 120 < 11, `${h} high at ${t.toFixed(2)} (${at.stage}): turning ${(Math.abs(at.face - last.face) * 120).toFixed(1)} rad/s`);
      const st = stageAt(pl, t).k;
      assert.ok(st >= k, 'the stages in order');
      k = st;
      top = Math.max(top, at.y);
      last = at;
    }
    assert.ok(top < h - 0.2, 'his feet never over its top: over it astride, not stood on it');
  }
});

const sk = makeSkeleton();
const v = new THREE.Vector3();
const w = new THREE.Vector3();
const JOINTS: BoneName[] = ['hips', 'head', 'foreL', 'foreR', 'handL', 'handR', 'shinL', 'shinR', 'footL', 'footR', 'toeL', 'toeR'];

test('the pose: his hands held on its top and his feet on its faces where planted, nothing of him inside it', () => {
  for (const [h, d, g1, sgn, dir, mesh] of CASES) {
    const o = way(h, d, g1, sgn, dir, mesh);
    const pl = wallPlan(o);
    let rungs = 0;
    const dx = Math.sin(o.dir);
    const dz = Math.cos(o.dir);
    let held = 0;
    let stepped = 0;
    let astride = false;
    const was: ({ x: number; y: number; z: number } | null)[] = [null, null, null, null];
    for (let t = 0; t <= pl.dur; t += 1 / 60) {
      const at = wallAt(o, t);
      const p = newPose();
      const hold = wallPose(p, o, t, 1, at.x, at.y, at.z, at.face, K)!;
      poseSkeleton(sk, p);
      sk.root.position.set(at.x, at.y, at.z);
      sk.root.rotation.set(0, at.face, 0);
      sk.root.scale.setScalar(K);
      sk.root.updateMatrixWorld(true);
      const where = `${h} high, ${d} thick at ${t.toFixed(2)} (${at.stage})`;
      // (nothing of him in it: along his way between its faces, under its top)
      for (const n of JOINTS) {
        sk.bones[n].getWorldPosition(v);
        const s = (v.x - o.x0) * dx + (v.z - o.z0) * dz;
        const deep = Math.min(s - o.near, o.far - s, h - v.y);
        assert.ok(deep < 0.05, `${where}: his ${n} ${deep.toFixed(3)} into it`);
      }
      for (const i of [0, 1] as const) {
        const S = i === 0 ? 'L' : 'R';
        for (const [j, part, bone, tol] of [
          [i, hold.hands[i], `hand${S}`, 0.04],
          [2 + i, hold.feet[i], `foot${S}`, 0.045],
        ] as const) {
          if (!part.planted || part.w < 1) {
            was[j] = null;
            continue;
          }
          wallWorld(o, part.at, w);
          sk.bones[bone].getWorldPosition(v);
          assert.ok(v.distanceTo(w) < tol, `${where}: his ${bone} ${v.distanceTo(w).toFixed(3)} off its spot`);
          // (planted is planted: a spot doesn't slide while it's held, but for the step to the next)
          const b = was[j];
          if (b && j < 2) assert.ok(Math.hypot(b.x - w.x, b.y - w.y, b.z - w.z) < 1e-6 || at.stage === 'mount' || at.stage === 'dismount' || at.stage === 'scale' || at.stage === 'descend', `${where}: a planted hand slid`);
          was[j] = { x: w.x, y: w.y, z: w.z };
          if (j < 2) held++;
          else if (at.stage !== 'run' && at.stage !== 'land') stepped++;
          // (a hand on its top is on its top: a foot on a face is on that face)
          // (...or, up and down a fence, in its face under the top)
          const onTop = Math.abs(part.at.y - h) < 0.03 && part.at.s > o.near && part.at.s < o.far;
          const inFace = !!pl.scale && part.at.y < h && Math.min(Math.abs(part.at.s - o.near), Math.abs(part.at.s - o.far)) < FENCE.palm + 1e-6;
          if (j < 2) assert.ok(onTop || inFace, `${where}: a hand's spot off its top`);
          if (j < 2 && inFace) rungs++;
        }
      }
      if (at.stage === 'shift') {
        sk.bones.hips.getWorldPosition(v);
        const s = (v.x - o.x0) * dx + (v.z - o.z0) * dz;
        astride ||= v.y > h && s > o.near && s < o.far;
      }
    }
    assert.ok(held > 150, `${h} high: his hands on it ${held} samples`);
    assert.ok(stepped > 20, `${h} high: his feet on its faces ${stepped} samples`);
    assert.ok(astride, `${h} high: his hips over its top astride it`);
    if (pl.scale && h > 2) assert.ok(rungs > 80, `${h} high: his hands in its face ${rungs} samples`);
  }
});

test('vault.ts hands a wall on: the same place, pose and facing through `overAt()` and `overPose()`', () => {
  const o = overAhead(0, 1.3, 0, 0, [wall(1.8)], R, none, asWall) as Over;
  assert.ok(overLand(o, 0));
  for (const u of [0, 0.2, 0.5, 0.8, 1]) {
    const a = overAt(o, u, 0, 0);
    const b = wallAt(o, u * o.dur);
    assert.deepEqual([a.x, a.y, a.z, a.face], [b.x, b.y, b.z, b.face]);
    const p = newPose();
    const q = newPose();
    overPose(p, o, u, 1, a.x, a.y, a.z, a.face, K);
    wallPose(q, o, u * o.dur, 1, a.x, a.y, a.z, a.face, K);
    assert.deepEqual(p, q);
  }
  // (a low thing's facing is its way, as ever)
  const low = overAhead(0, 1.3, 0.3, 0, [wall(0.5)], R, all)!;
  assert.equal(overAt(low, 0.5, 0, 0).face, 0.3);
});

test('the climb\'s sounds (Phase 5): each hand on the top, his feet on its face, the mesh up and down a fence, one landing', () => {
  /** Every cue through a climb at 60 frames a second, with its time and stage */
  const cuesOf = (o: WallWay) => {
    const pl = wallPlan(o);
    const st = newCues();
    const out: ClimbCue[] = [];
    const all: { t: number; stage: string; cue: ClimbCue }[] = [];
    for (let t = 0; t <= pl.dur + 1e-9; t += 1 / 60) {
      const at = wallAt(o, t);
      const stage = STAGES[stageAt(pl, t).k];
      const hold = wallPose(newPose(), o, t, 1, at.x, at.y, at.z, at.face, K);
      for (const cue of climbCues(st, hold, stage, !!o.mesh, out)) all.push({ t, stage, cue });
    }
    return { pl, all };
  };
  for (const [h, d, mesh] of [[1.1, 0.2, false], [1.8, 0.3, false], [1.35, 0.1, true], [2.6, 0.08, true]] as const) {
    const { pl, all } = cuesOf(way(h, d, 0, 1, 0, mesh));
    const n = (c: ClimbCue) => all.filter((e) => e.cue === c).length;
    const name = `${h} high${mesh ? ' (a fence)' : ''}`;
    // (one landing, as he comes down, and nothing after it)
    assert.equal(n('land'), 1, `${name}: ${n('land')} landings`);
    const land = all.find((e) => e.cue === 'land')!;
    assert.ok(Math.abs(land.t - pl.ends[STAGES.indexOf('drop')]) < 0.03, `${name}: the landing at ${land.t}`);
    assert.equal(all[all.length - 1].cue, 'land');
    // (nothing before his hands reach it)
    assert.ok(all[0].t >= pl.ends[STAGES.indexOf('jump')] - 0.03, `${name}: a sound at ${all[0].t}, before the catch`);
    if (mesh) {
      // (a fence rattles and nothing else: both hands at the catch, then each reach up and down it)
      assert.equal(n('grab') + n('scuff'), 0);
      assert.ok(n('mesh') >= (h > 2 ? 10 : 3), `${name}: ${n('mesh')} rattles`);
    } else {
      // (a wall: both hands on the top going up and again getting off it, and his feet on its face)
      assert.equal(n('mesh'), 0);
      assert.ok(n('grab') >= 3 && n('grab') <= 8, `${name}: ${n('grab')} grabs`);
      assert.ok(n('scuff') >= 2 && n('scuff') <= 16, `${name}: ${n('scuff')} scuffs`);
    }
    // (never a burst: at most two the same in a frame (both hands at once), and not many a second)
    for (const e of all) assert.ok(all.filter((f) => f.t === e.t && f.cue === e.cue).length <= 2, `${name}: a burst at ${e.t}`);
    assert.ok(all.length <= pl.dur * 5 + 4, `${name}: ${all.length} sounds in ${pl.dur.toFixed(1)} s`);
  }
  // (no pose, no sounds but the landing; the state starts with nothing planted)
  const st = newCues();
  assert.deepEqual(climbCues(st, null, 'pull', false, []), []);
  assert.deepEqual(climbCues(st, null, 'land', false, []), ['land']);
  assert.deepEqual(climbCues(st, null, 'land', false, []), []);
});
