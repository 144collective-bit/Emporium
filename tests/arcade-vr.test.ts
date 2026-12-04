// Far Worlds' rules (arcade-vr.ts): creatures spread round, looking and tagging, a bot finds all six quick, a still one none
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT, STEP, TIERS, cabinet, type ArcadeInput } from '../src/scripts/city3d/arcade';
import { draw } from '../src/scripts/city3d/arcade-vr-view';
import { CREATURES, FIND, LIMIT, PITCH, SIGHT, creatureAt, inSights, rulesFor, type State } from '../src/scripts/city3d/arcade-vr';
import { VR_WORLDS } from '../src/scripts/city3d/eastfloors';

const SEEDS = [1, 2, 3, 42, 777, 2026];
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** A player who turns to the nearest hidden creature and tags it once it's in the sights */
function hunt(s: State, rules: ReturnType<typeof rulesFor>, slow = 1) {
  let press = false;
  for (let i = 0; i < (LIMIT + 5) / STEP && !rules.over(s); i++) {
    const left = s.things.filter((c) => !c.found);
    const inp: ArcadeInput = { ...NO_INPUT };
    if (left.length) {
      const p = left.map((c) => creatureAt(c, s.t)).sort((a, b) => Math.abs(wrap(a.yaw - s.yaw)) - Math.abs(wrap(b.yaw - s.yaw)))[0];
      const dy = wrap(p.yaw - s.yaw);
      const dp = p.pitch - s.pitch;
      if (i % slow === 0) {
        if (Math.abs(dy) > 0.03) inp[dy > 0 ? 'right' : 'left'] = true;
        if (Math.abs(dp) > 0.03) inp[dp > 0 ? 'up' : 'down'] = true;
      }
      press = !press && !!inSights(s);
      inp.action = press;
    }
    rules.step(s, inp, STEP);
  }
}

test('each world: six creatures spread all the way round, within the look up and down, the same from the same seed', () => {
  for (const w of VR_WORLDS)
    for (const seed of SEEDS) {
      const r = rulesFor(w);
      const s = r.create(seed);
      assert.deepEqual(s, r.create(seed));
      assert.equal(s.things.length, CREATURES);
      for (const c of s.things) for (let t = 0; t < LIMIT; t += 0.5) assert.ok(Math.abs(creatureAt(c, t).pitch) <= PITCH);
      const yaws = s.things.map((c) => c.yaw).sort((a, b) => a - b);
      for (let k = 0; k < yaws.length; k++) assert.ok(Math.abs(wrap(yaws[(k + 1) % yaws.length] - yaws[k])) > 0.3, "spread round");
      // (none in the sights at the start: you have to look)
      assert.equal(inSights(s), null, `${w} ${seed}`);
    }
});

test('the button tags only what is in the sights; a bot finds all six and passes the gold; a slow one the mark; a still one none', () => {
  for (const w of VR_WORLDS)
    for (const seed of SEEDS) {
      const r = rulesFor(w);
      const s = r.create(seed);
      r.step(s, NO_INPUT, STEP);
      r.step(s, { ...NO_INPUT, action: true }, STEP);
      assert.equal(s.found, 0, 'nothing in the sights, nothing tagged');
      hunt(s, r);
      assert.equal(s.found, CREATURES, `${w} ${seed}`);
      assert.ok(r.score(s) >= TIERS.vr[2], `${w} ${seed}: ${r.score(s)}`);
      const slow = r.create(seed);
      hunt(slow, r, 3);
      assert.ok(r.score(slow) >= cabinet('vr').mark && r.score(slow) <= r.score(s), `${w} ${seed} slow: ${r.score(slow)}`);
      const still = r.create(seed);
      for (let i = 0; i < (LIMIT + 2) / STEP && !r.over(still); i++) r.step(still, NO_INPUT, STEP);
      assert.ok(r.over(still) && r.score(still) === 0);
    }
  assert.ok(SIGHT > 0.05 && FIND === 1000);
});

test('the drawing paints every world without throwing', () => {
  let calls = 0;
  const c = new Proxy({}, { get: (_, k) => (typeof k === 'string' && k.startsWith('create') ? () => ({ addColorStop() {} }) : () => void calls++), set: () => true }) as unknown as CanvasRenderingContext2D;
  for (const w of VR_WORLDS) {
    const r = rulesFor(w);
    const s = r.create(5);
    for (let k = 0; k < 2400; k++) r.step(s, { ...NO_INPUT, right: k % 3 === 0, up: k < 60 }, STEP), k % 20 === 0 && draw(c, s, k * STEP);
  }
  assert.ok(calls > 0);
});
