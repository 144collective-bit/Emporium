/*
 * Golf's challenges and its caddie (golfmodes.ts; docs/golf-game-plan.md Phase 5, the polish's pass 5), and what they
 * pay (golfscore.ts `finishChallenge()`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/scripts/city3d/golfbake';
import { GREAT, greatShot, CHALLENGES, DRIVE_HOLE, PAR3S, PUTT_DISTS, better, caddieTip, challengeHole, challengeResult, dayHole, daySeed, puttSpot, scoreShot, startBall, type TipIn } from '../src/scripts/city3d/golfmodes';
import { HOLES, onGreen, surfaceAt, type Pt } from '../src/scripts/city3d/golf';
import { FURNITURE } from '../src/scripts/city3d/golflife';
import { strike, teeBall, type Wind } from '../src/scripts/city3d/golfgame-sim';
import { CHALLENGE_XP, closestPrize, finishChallenge } from '../src/scripts/city3d/golfscore';
import { cleanSave, newSave } from '../src/scripts/city3d/tycoon';

const pinOf = (i: number): Pt => FURNITURE[i].pin;
const still: Wind = { dir: 0, speed: 0 };

test("the challenges: the day's par 3 and wind the same for everyone that day, the drive's long opening stretch, the putts on the green", () => {
  assert.equal(daySeed('2026-12-02'), daySeed('2026-12-02'));
  assert.notEqual(daySeed('2026-12-02'), daySeed('2026-12-03'));
  assert.ok(PAR3S.length >= 3);
  // (a par 3 every day; over a month, more than one of them)
  const days = Array.from({ length: 30 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
  for (const d of days) assert.equal(HOLES[dayHole(d)].par, 3);
  assert.ok(new Set(days.map(dayHole)).size > 1);
  // Long drive: a hole with a fairway
  assert.ok(HOLES[DRIVE_HOLE].fairway);
  assert.equal(challengeHole('drive', '2026-12-02'), DRIVE_HOLE);
  // Putting: five balls, each on the green, further out each time
  const day = '2026-12-02';
  const h = dayHole(day);
  const pin = pinOf(h);
  let last = 0;
  for (let k = 0; k < CHALLENGES.putts.balls; k++) {
    const b = puttSpot(h, k, pin, daySeed(day));
    assert.equal(surfaceAt(b.x, b.z), 'green', `putt ${k + 1} on the green`);
    assert.ok(onGreen(HOLES[h], b.x, b.z) < 1);
    const d = Math.hypot(b.x - pin[0], b.z - pin[1]);
    assert.ok(d <= PUTT_DISTS[k] + 1e-6 && d >= last - 0.5, `putt ${k + 1} at ${d.toFixed(2)}`);
    last = d;
  }
  // The others from their tees
  assert.deepEqual(startBall('closest', day, 0, pinOf), teeBall(HOLES[h]));
  assert.deepEqual(startBall('drive', day, 2, pinOf), teeBall(HOLES[DRIVE_HOLE]));
});

test('a challenge scored: Closest by the distance to the pin, Long drive only in play, Putting by the holed; the result and better', () => {
  const day = '2026-12-02';
  const h = dayHole(day);
  const pin = pinOf(h);
  const from = teeBall(HOLES[h]);
  const aim = Math.atan2(pin[0] - from.x, pin[1] - from.z);
  const r = strike(from, { club: 'iron9', aim, power: 0.8, accuracy: 0 }, still, pin);
  const s = scoreShot('closest', r, from, h, pin);
  if (r.holed) assert.equal(s.score, 0);
  else if (r.penalty) assert.equal(s.score, null);
  else assert.ok(Math.abs((s.score ?? -1) - Math.hypot(r.at.x - pin[0], r.at.z - pin[1])) < 1e-9);
  // Long drive: down the hole's line from the tee, nothing if it's off the short grass
  const t = teeBall(HOLES[DRIVE_HOLE]);
  const line = HOLES[DRIVE_HOLE].line;
  const da = Math.atan2(line[1][0] - t.x, line[1][1] - t.z);
  const drive = strike(t, { club: 'driver', aim: da, power: 1, accuracy: 0 }, still, null);
  const ds = scoreShot('drive', drive, t, DRIVE_HOLE, pinOf(DRIVE_HOLE));
  if (['fairway', 'cut', 'fringe', 'green', 'tee'].includes(drive.lie ?? '')) assert.ok((ds.score ?? 0) > 50, `a full drive counts ${ds.score}`);
  else assert.equal(ds.score, null);
  const wild = strike(t, { club: 'driver', aim: da + 0.9, power: 1, accuracy: 1 }, still, null);
  const ws = scoreShot('drive', wild, t, DRIVE_HOLE, pinOf(DRIVE_HOLE));
  if (!['fairway', 'cut', 'fringe', 'green', 'tee'].includes(wild.lie ?? '')) assert.equal(ws.score, null);
  // The result: the nearest, the longest, the holed; null when nothing counted
  assert.equal(challengeResult('closest', [5, null, 2.5]), 2.5);
  assert.equal(challengeResult('closest', [null, null]), null);
  assert.equal(challengeResult('drive', [120, null, 140]), 140);
  assert.equal(challengeResult('putts', [1, 0, 1, 1, 0]), 3);
  assert.ok(better('closest', 1, 2) && !better('closest', 3, 2) && better('closest', 4, null) && !better('closest', null, 4));
  assert.ok(better('drive', 150, 140) && better('putts', 3, 2) && !better('putts', 2, 2));
});

test("a challenge's pay: Closest's best for the day and ever, its Dorras once a day by how near, XP every time; the save's migration", () => {
  const now = Date.UTC(2026, 11, 2, 12);
  const s = newSave(now);
  const before = s.dorras;
  const a = finishChallenge(s, { id: 'closest', result: 2.5, day: '2026-12-02', now });
  assert.ok(a.best && a.bestEver);
  assert.equal(a.prize, closestPrize(2.5));
  assert.ok(a.prize > 0);
  assert.equal(s.dorras, before + a.prize);
  assert.equal(a.xp, CHALLENGE_XP.closest);
  // (again the same day: a better one kept, no more Dorras)
  const b = finishChallenge(s, { id: 'closest', result: 0.6, day: '2026-12-02', now });
  assert.ok(b.best && b.bestEver);
  assert.equal(b.prize, 0);
  assert.equal(s.golf.modes.closest, 0.6);
  const c = finishChallenge(s, { id: 'closest', result: 4, day: '2026-12-02', now });
  assert.ok(!c.best);
  // (the next day: a new day's best, the ever best kept)
  const d = finishChallenge(s, { id: 'closest', result: 4, day: '2026-12-03', now: now + 86400000 });
  assert.ok(d.best && !d.bestEver && d.prize > 0);
  assert.equal(s.golf.modes.closestBest, 0.6);
  // Closest's prizes: an ace most, nearer more, far none
  assert.ok(closestPrize(0) > closestPrize(0.5) && closestPrize(0.5) > closestPrize(2) && closestPrize(2) > closestPrize(5) && closestPrize(40) === 0 && closestPrize(null) === 0);
  // The prizes' switch closed: none
  const z = newSave(now);
  assert.equal(finishChallenge(z, { id: 'closest', result: 1, day: '2026-12-02', now, prizes: false }).prize, 0);
  // Long drive and Putting: their bests, XP only
  const e = finishChallenge(s, { id: 'drive', result: 130, day: '2026-12-02', now });
  assert.ok(e.best && e.prize === 0 && e.xp === CHALLENGE_XP.drive + CHALLENGE_XP.perDrive * 6);
  assert.ok(!finishChallenge(s, { id: 'drive', result: 100, day: '2026-12-02', now }).best);
  const f = finishChallenge(s, { id: 'putts', result: 3, day: '2026-12-02', now });
  assert.ok(f.best && f.xp === CHALLENGE_XP.putts + 3 * CHALLENGE_XP.made);
  // The save: kept through cleanSave; an older save without them gets none
  const back = cleanSave(JSON.parse(JSON.stringify(s)), now);
  assert.deepEqual(back.golf.modes, s.golf.modes);
  const old = JSON.parse(JSON.stringify(s));
  delete old.golf.modes;
  assert.deepEqual(cleanSave(old, now).golf.modes, { day: '', closest: -1, closestBest: -1, paid: '', drive: 0, putts: -1 });
});

test("the caddie: the most useful thing first", () => {
  const base: TipIn = { lie: 'fairway', club: 'iron7', putting: false, pinD: 50, reachFull: 54, land: 'green', windAlong: 0, windAcross: 0, breakRight: 0 };
  assert.equal(caddieTip(base), 'Good number: swing easy');
  assert.equal(caddieTip({ ...base, lie: 'bunker' }), 'Sand: take the sand wedge');
  assert.equal(caddieTip({ ...base, lie: 'rough' }), 'Long grass: it comes out short');
  assert.equal(caddieTip({ ...base, land: 'water' }), 'Careful: that lands in the water');
  assert.equal(caddieTip({ ...base, land: 'out' }), 'Careful: that goes out of bounds');
  assert.equal(caddieTip({ ...base, reachFull: 30, lie: 'tee' }), 'Out of reach: find the fairway');
  assert.equal(caddieTip({ ...base, windAlong: -3 }), 'Into the wind: a club more');
  assert.equal(caddieTip({ ...base, windAlong: 3 }), 'Wind behind: it will fly');
  assert.equal(caddieTip({ ...base, windAcross: 3 }), 'Wind from the right: aim right');
  assert.equal(caddieTip({ ...base, windAcross: -3 }), 'Wind from the left: aim left');
  // (the sand before the water, the water before the wind)
  assert.equal(caddieTip({ ...base, lie: 'bunker', land: 'water', windAlong: -4 }), 'Sand: take the sand wedge');
  assert.equal(caddieTip({ ...base, land: 'water', windAlong: -4 }), 'Careful: that lands in the water');
  // A putt: its break
  const putt: TipIn = { ...base, putting: true, club: 'putter', pinD: 4, breakRight: 0.3 };
  assert.equal(caddieTip(putt), 'Breaks right: start it left');
  assert.equal(caddieTip({ ...putt, breakRight: -0.3 }), 'Breaks left: start it right');
  assert.equal(caddieTip({ ...putt, breakRight: 0 }), 'Straight putt');
  assert.equal(caddieTip({ ...putt, pinD: 0.5 }), 'Firm and straight');
});

test("a great shot: an ace, a chip-in, a long putt holed, an approach stiff to the pin; nothing for the ordinary", () => {
  const pin: Pt = [100, 100];
  const at = (x: number, z: number) => ({ x, y: 0, z });
  const shot = (end: { x: number; y: number; z: number }, holed: boolean, penalty: 'water' | 'out' | null = null) => ({ at: end, path: [end], lie: 'green' as const, holed, penalty, tree: false, time: 1, carry: 0, land: null, fall: 0, plugged: false, lipOut: false });
  assert.equal(greatShot(shot(at(100, 100), true), at(100, 20), pin, 1, false), 'Hole in one!');
  assert.equal(greatShot(shot(at(100, 100), true), at(100, 90), pin, 3, false), 'Chip in!');
  assert.equal(greatShot(shot(at(100, 100), true), at(100, 50), pin, 3, false), 'Holed out!');
  assert.equal(greatShot(shot(at(100, 100), true), at(100, 100 - GREAT.putt - 1), pin, 3, true), 'What a putt!');
  assert.equal(greatShot(shot(at(100, 100), true), at(100, 101), pin, 3, true), null);
  assert.equal(greatShot(shot(at(100, 101), false), at(100, 100 - GREAT.approach - 5), pin, 2, false), 'Stiff!');
  assert.equal(greatShot(shot(at(100, 105), false), at(100, 40), pin, 2, false), null);
  assert.equal(greatShot(shot(at(100, 101), false, 'water'), at(100, 40), pin, 2, false), null);
});
