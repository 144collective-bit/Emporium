/*
 * The golf game's play (golfplay.ts, read by golfgame-sim.ts `strike()`; the upgrade's Phase 3, docs/golf-game-plan.md
 * "The upgrade"): the shot's shape and spin, the stance, the greens' speed and grain, the lip-outs, the landing's burst.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/scripts/city3d/golfbake';
import { FEELS, GREENS, LIP, PLUG, SHAPES, SHAPE_IDS, burstOf, greenFeel, greenWords, lipOut, shapesFor, spinRun, stanceAt, type ShapeId } from '../src/scripts/city3d/golfplay';
import { HOLES, surfaceAt, type Pt } from '../src/scripts/city3d/golf';
import { golfLift } from '../src/scripts/city3d/golflift';
import { FURNITURE } from '../src/scripts/city3d/golflife';
import { cleanRound } from '../src/scripts/city3d/tycoon';
import { groundAt, newRound, playShot, slopeAt, strike, teeBall, type ClubId, type ShotResult, type Wind } from '../src/scripts/city3d/golfgame-sim';

test("the shapes: none with the putter, the punch with the irons, the flop with the wedges, a draw and fade with any", () => {
  assert.deepEqual(shapesFor('putter'), ['straight']);
  assert.deepEqual(shapesFor('driver'), ['straight', 'draw', 'fade']);
  assert.ok(shapesFor('iron7').includes('punch') && !shapesFor('iron7').includes('flop'));
  assert.ok(shapesFor('sw').includes('flop') && !shapesFor('sw').includes('punch'));
  assert.ok(shapesFor('pw').includes('flop') && shapesFor('pw').includes('punch'));
  for (const id of SHAPE_IDS) assert.ok(SHAPES[id].name.length <= 8, 'a short label');
  // (a draw curls left and runs on, a fade curls right and stops sooner; a punch is low, a flop high)
  assert.ok(SHAPES.draw.curl < 0 && SHAPES.fade.curl > 0 && SHAPES.draw.run > 1 && SHAPES.fade.run < 1);
  assert.ok(SHAPES.punch.loft < 1 && SHAPES.flop.loft > 1 && SHAPES.flop.run < SHAPES.straight.run);
});

test('the spin: back checks it up (a wedge on the green spins back), top runs it on', () => {
  const sw = (56 * Math.PI) / 180;
  const iron5 = (22 * Math.PI) / 180;
  assert.equal(spinRun(0, sw, 'green'), 1);
  assert.ok(spinRun(-1, iron5, 'fairway') > 1);
  assert.ok(spinRun(1, sw, 'green') < 0, 'spins back');
  const long = spinRun(1, iron5, 'green');
  assert.ok(long > 0 && long < 1, 'a long iron checks, never spins back');
  assert.ok(spinRun(1, sw, 'fairway') < spinRun(1, iron5, 'fairway'), 'the more loft the more it holds');
  assert.ok(spinRun(1, sw, 'rough') > spinRun(1, sw, 'fairway'), 'the long grass takes the spin off');
});

test('the stance: flat ground says nothing; a rise ahead is uphill; a rise to his right puts the ball above his feet', () => {
  const flat = stanceAt([0, 0], 0.7);
  assert.deepEqual(flat.words, []);
  assert.equal(flat.up, 0);
  // Aimed down +z (aim 0): ground rising south is uphill, rising toward -x (the aim's right) lifts the ball
  const up = stanceAt([0, 0.04], 0);
  assert.equal(up.up, 1);
  assert.deepEqual(up.words, ['Uphill']);
  assert.deepEqual(stanceAt([0, -0.03], 0).words, ['Downhill']);
  const above = stanceAt([-0.04, 0], 0);
  assert.equal(above.above, 1);
  assert.deepEqual(above.words, ['Above feet']);
  assert.deepEqual(stanceAt([0.04, 0.04], 0).words, ['Uphill', 'Below feet']);
  // (turning the aim turns the stance with it)
  assert.ok(Math.abs(stanceAt([0.04, 0], Math.PI / 2).up - 1) < 1e-9);
});

test("the greens: each its own speed and grain, fixed; off the greens none; the HUD's words", () => {
  assert.equal(FEELS.length, HOLES.length);
  for (const [i, h] of HOLES.entries()) {
    const f = FEELS[i];
    assert.ok(f.speed >= GREENS.speed[0] && f.speed <= GREENS.speed[1]);
    assert.ok(f.pull > 0 && f.pull <= GREENS.grain);
    const g = h.line.at(-1)!;
    assert.equal(greenFeel(g[0], g[1]), f, `hole ${h.n}'s green`);
  }
  assert.ok(new Set(FEELS.map((f) => f.speed.toFixed(2))).size > 6, 'greens differ');
  assert.equal(greenFeel(HOLES[0].line[0][0], HOLES[0].line[0][1]), null, 'the tee is no green');
  assert.match(greenWords({ speed: 1.2, grain: 0, pull: 0.05 }, 0), /^Fast · grain with you$/);
  assert.match(greenWords({ speed: 0.85, grain: Math.PI, pull: 0.05 }, 0), /^Slow · grain into you$/);
  // (aimed down +z, its right is -x: a grain heading -x, π·3/2, runs right)
  assert.match(greenWords({ speed: 1, grain: (3 * Math.PI) / 2, pull: 0.05 }, 0), /^Medium · grain right$/);
});

test('a lip-out: turned round the lip toward the side it passes, slowed', () => {
  const v: [number, number] = [0, 2];
  const right = lipOut(v, 0.05, 0.13);
  assert.ok(Math.abs(Math.hypot(...right) - 2 * LIP.keep) < 1e-9);
  // (heading +z, its right is -x)
  assert.ok(right[0] < 0);
  assert.ok(lipOut(v, -0.05, 0.13)[0] > 0);
  // (nearer the middle, turned more)
  const a = (u: [number, number]) => Math.abs(Math.atan2(u[0], u[1]));
  assert.ok(a(lipOut(v, 0.01, 0.13)) > a(lipOut(v, 0.12, 0.13)));
});

test("the landing's burst: sand, a splash, a little turf; a pitch mark on the green; harder lands throw more", () => {
  assert.ok(burstOf('bunker', 12)!.n > 0);
  assert.ok(burstOf('water', 12)!.up > burstOf('fairway', 12)!.up);
  assert.equal(burstOf('green', 10)!.mark, true);
  assert.equal(burstOf('green', 10)!.n, 0);
  assert.ok(burstOf('bunker', 12)!.n > burstOf('bunker', 2)!.n);
  assert.equal(burstOf(null, 10), null);
});

/* ---------- In the sim (golfgame-sim.ts `strike()`) ---------- */

const still: Wind = { dir: 0, speed: 0 };
const pinOf = (i: number): Pt => FURNITURE[i].pin;
/** The 1st tee, aimed at the pin, and the aim's way and right */
function fromTee(i = 0) {
  const t = teeBall(HOLES[i]);
  const pin = pinOf(i);
  const aim = Math.atan2(pin[0] - t.x, pin[1] - t.z);
  const [dx, dz] = [Math.sin(aim), Math.cos(aim)];
  const lat = (p: { x: number; z: number }) => (p.x - t.x) * -dz + (p.z - t.z) * dx;
  const along = (p: { x: number; z: number }) => (p.x - t.x) * dx + (p.z - t.z) * dz;
  return { t, aim, lat, along };
}

test('the shapes in the air: a draw starts right and comes back to its line, running on; a fade the other way; a punch low, a flop high and dead', () => {
  const { t, aim, lat, along } = fromTee();
  for (const club of ['driver', 'iron7', 'pw'] as ClubId[]) {
    const shot = (shape: ShapeId) => strike(t, { club, aim, power: 1, accuracy: 0, shape }, still, null);
    const [st, dr, fa] = [shot('straight'), shot('draw'), shot('fade')];
    const early = (r: ShotResult) => lat(r.path[Math.floor(r.path.length * 0.2)]);
    assert.ok(early(dr) > 0.3 && early(fa) < -0.3, `${club}: a draw out right, a fade out left`);
    assert.ok(Math.abs(lat(dr.land!)) < dr.carry * 0.04 && Math.abs(lat(fa.land!)) < fa.carry * 0.04, `${club}: both come back to land about on the line`);
    // (where both come down on grass: hole 1's fairway bunker can catch one)
    const grass = (r: ShotResult) => ['fairway', 'rough', 'cut', 'fringe', 'green'].includes(surfaceAt(r.land!.x, r.land!.z) ?? '');
    if (grass(dr) && grass(fa)) assert.ok(along(dr.at) - along(dr.land!) > along(fa.at) - along(fa.land!), `${club}: the draw runs on further`);
    assert.ok(Math.abs(st.carry - dr.carry) < st.carry * 0.06);
  }
  const top = (r: ShotResult) => Math.max(...r.path.map((p) => p.y)) - t.y;
  const iron = (shape: ShapeId) => strike(t, { club: 'iron7', aim, power: 1, accuracy: 0, shape }, still, null);
  assert.ok(top(iron('punch')) < top(iron('straight')) * 0.6, 'a punch flies low');
  assert.ok(along(iron('punch').at) - iron('punch').carry > along(iron('straight').at) - iron('straight').carry, '…and runs out');
  const wedge = (shape: ShapeId) => strike(t, { club: 'pw', aim, power: 1, accuracy: 0, shape }, still, null);
  assert.ok(top(wedge('flop')) > top(wedge('straight')), 'a flop flies high');
  assert.ok(along(wedge('flop').at) - wedge('flop').carry < 1, '…and stops dead');
  // (a shape its club can't play is played straight; the putter has none)
  assert.deepEqual(strike(t, { club: 'driver', aim, power: 1, accuracy: 0, shape: 'flop' }, still, null).at, strike(t, { club: 'driver', aim, power: 1, accuracy: 0 }, still, null).at);
  // (a punch under the wind: blown about less)
  const wind: Wind = { dir: aim + Math.PI / 2, speed: 4 };
  const blown = (shape: ShapeId) => Math.abs(lat(strike(t, { club: 'iron7', aim, power: 1, accuracy: 0, shape }, wind, null).land!) - lat(iron(shape).land!));
  assert.ok(blown('punch') < blown('straight'));
});

test('the spin: back checks it up, top runs it on; a wedge with back spin onto the green spins back', () => {
  const { t, aim, along } = fromTee();
  const run = (spin: number, club: ClubId = 'iron7') => {
    const r = strike(t, { club, aim, power: 1, accuracy: 0, spin }, still, null);
    return along(r.at) - along(r.land!);
  };
  assert.ok(run(1) < run(0) && run(0) < run(-1));
  // A wedge pitched onto a green from short of it
  const i = HOLES.findIndex((h) => h.par === 3);
  const h = HOLES[i];
  const pin = pinOf(i);
  const g = h.line.at(-1)!;
  const back = h.line.at(-2)!;
  const L = Math.hypot(g[0] - back[0], g[1] - back[1]);
  const [ux, uz] = [(g[0] - back[0]) / L, (g[1] - back[1]) / L];
  // (from short of the green, the sand wedge's carry out, on to the green's middle)
  let from = { x: g[0] - ux * 20, y: 0, z: g[1] - uz * 20 };
  from = { ...from, y: groundAt(from.x, from.z) + 0.03 };
  const a = Math.atan2(g[0] - from.x, g[1] - from.z);
  let found = false;
  for (const power of [0.85, 0.9, 0.95, 1, 1.05]) {
    const r = strike(from, { club: 'sw', aim: a, power, accuracy: 0, spin: 1 }, still, pin);
    if (r.land && surfaceAt(r.land.x, r.land.z) === 'green') {
      const past = (r.at.x - r.land.x) * Math.sin(a) + (r.at.z - r.land.z) * Math.cos(a);
      assert.ok(past < 0, `spun back (${past.toFixed(2)})`);
      found = true;
      break;
    }
  }
  assert.ok(found, 'a wedge reaches the green');
});

test("the greens: the same putt runs further on a fast green than a slow one; a ball too quick over the cup lips out", () => {
  // The fastest green and the slowest: a putt on each across its middle
  const byFeel = FEELS.map((f, i) => ({ f, i })).sort((a, b) => a.f.speed - b.f.speed);
  const roll = (i: number) => {
    const g = HOLES[i].line.at(-1)!;
    const from = { x: g[0] - 1.5, y: golfLift(g[0] - 1.5, g[1]) + 0.03, z: g[1] };
    const r = strike(from, { club: 'putter', aim: Math.PI / 2, power: 0.12, accuracy: 0 }, still, null);
    return Math.hypot(r.at.x - from.x, r.at.z - from.z);
  };
  assert.ok(roll(byFeel.at(-1)!.i) > roll(byFeel[0].i) * 1.12, 'faster green, longer roll');
  // A putt straight at the cup: a touch too firm lips out (not every one: it turns round the lip)
  let lips = 0;
  let drops = 0;
  for (const i of HOLES.keys()) {
    const pin = pinOf(i);
    for (const off of [0.03, 0.08]) {
      const from = { x: pin[0] - 3, y: golfLift(pin[0] - 3, pin[1] + off) + 0.03, z: pin[1] + off };
      if (surfaceAt(from.x, from.z) !== 'green') continue;
      for (const power of [0.16, 0.2, 0.24]) {
        const r = strike(from, { club: 'putter', aim: Math.atan2(pin[0] - from.x, pin[1] - from.z), power, accuracy: 0 }, still, pin);
        if (r.lipOut) {
          lips++;
          assert.equal(r.holed, false);
          assert.ok(Math.hypot(r.at.x - pin[0], r.at.z - pin[1]) > 0.05, 'out of the cup');
        }
        if (r.holed) drops++;
      }
    }
  }
  assert.ok(lips > 0 && drops > 0, `lip-outs ${lips}, drops ${drops}`);
});

test('the stance: off an upslope it flies higher and shorter than off a downslope; the ball above his feet goes left', () => {
  const p = { x: 500, y: 0, z: -400 };
  const ball = { ...p, y: golfLift(p.x, p.z) + 0.03 };
  // (the sim reads the ground's own slope: the same spot played up the slope and down it)
  const [gx, gz] = slopeAt(ball.x, ball.z);
  if (Math.hypot(gx, gz) < 0.01) return;
  const upAim = Math.atan2(gx, gz);
  const top = (r: ShotResult) => Math.max(...r.path.map((q) => q.y)) - ball.y;
  const up = strike(ball, { club: 'iron7', aim: upAim, power: 1, accuracy: 0 }, still, null);
  const down = strike(ball, { club: 'iron7', aim: upAim + Math.PI, power: 1, accuracy: 0 }, still, null);
  assert.ok(stanceAt([gx, gz], upAim).up > 0 && stanceAt([gx, gz], upAim + Math.PI).up < 0);
  assert.ok(top(up) > top(down));
  // Above his feet: aimed across the slope with the rise to his right
  const across = upAim + Math.PI / 2;
  const st = stanceAt([gx, gz], across);
  const shot = strike(ball, { club: 'iron7', aim: across, power: 1, accuracy: 0 }, still, null);
  const [dx, dz] = [Math.sin(across), Math.cos(across)];
  const lat = (shot.land!.x - ball.x) * -dz + (shot.land!.z - ball.z) * dx;
  assert.ok(Math.sign(lat) === -Math.sign(st.above), 'above the feet pulls it left, below pushes it right');
});

test('a plugged ball: a steep fall into a bunker plugs (a full flop, not a plain wedge); the next shot out goes shorter', () => {
  // A full flop with the pitching wedge into every bunker it can reach (from its carry short of the sand, aimed east)
  const { t, aim } = fromTee();
  const flop = strike(t, { club: 'pw', aim, power: 1, accuracy: 0, shape: 'flop' }, still, null).carry;
  let plugged: ShotResult | null = null;
  let plain = 0;
  for (let x = 200; x < 900 && !plugged; x += 2)
    for (let z = -800; z < 0 && !plugged; z += 2)
      if (surfaceAt(x, z) === 'bunker') {
        const from = { x: x - flop, y: golfLift(x - flop, z) + 0.03, z };
        const shot = (shape: ShapeId) => strike(from, { club: 'pw', aim: Math.PI / 2, power: 1, accuracy: 0, shape }, still, null);
        const r = shot('flop');
        if (r.lie === 'bunker' && r.plugged) plugged = r;
        const s = shot('straight');
        if (s.lie === 'bunker' && s.plugged) plain++;
      }
  assert.equal(plain, 0, 'a plain wedge into the sand never plugs');
  assert.ok(plugged, 'something plugs');
  assert.ok(plugged.fall > PLUG.fall);
  const out = (p: boolean) => strike(plugged!.at, { club: 'sw', aim: Math.PI / 2, power: 1, accuracy: 0 }, still, null, 0, { plugged: p }).carry;
  assert.ok(out(true) < out(false) * 0.85);
  // (in a round: the next shot knows it's plugged)
  const r = newRound([0], 1);
  r.play.ball = { ...plugged.at };
  r.play.plugged = true;
  const res = playShot(r, { club: 'sw', aim: Math.PI / 2, power: 1, accuracy: 0 }, pinOf)!;
  assert.ok(Math.abs(res.carry - out(true)) < 1.5);
});

test("the save keeps a plugged ball (and a save from before it reads as not plugged)", () => {
  const r = newRound([2], 1);
  r.play.plugged = true;
  const kept = cleanRound(JSON.parse(JSON.stringify(r)));
  assert.equal(kept?.play.plugged, true);
  delete r.play.plugged;
  assert.equal(cleanRound(JSON.parse(JSON.stringify(r)))?.play.plugged, undefined);
  assert.equal(cleanRound({ ...JSON.parse(JSON.stringify(r)), play: { ...r.play, plugged: 'yes' } })?.play.plugged, undefined);
});
