// The exits plan's Phase 8: a ?bench view over each of the four interchanges (bench.ts), from high outside the ring,
// looking down on the interchange's middle, as hw-exit was framed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BENCH_VIEWS } from '../src/scripts/city3d/bench';
import { SIDE_MID } from '../src/scripts/city3d/exits2';
import { DECK_HALF, DECK_Y, ringS, sGap } from '../src/scripts/city3d/viaduct';

test('a bench view over each interchange: from outside the ring and high above the deck, looking at its middle', () => {
  const sides = ['north', 'east', 'south', 'west'] as const;
  assert.equal(new Set(BENCH_VIEWS.map((v) => v.id)).size, BENCH_VIEWS.length, 'bench view ids unique');
  sides.forEach((side, k) => {
    const v = BENCH_VIEWS.find((b) => b.id === `hw-x${k + 1}`)!;
    assert.ok(v, `hw-x${k + 1}`);
    const from = ringS(v.pos[0], v.pos[2]);
    const at = ringS(v.target[0], v.target[2]);
    assert.ok(from.o > DECK_HALF + 20, `${v.id} from outside the ring`);
    assert.ok(v.pos[1] > DECK_Y + 20, `${v.id} high over the deck`);
    assert.ok(Math.abs(at.o) < 0.5 && Math.abs(sGap(at.s, SIDE_MID[side])) < 0.5, `${v.id} looking at its interchange's middle`);
  });
});
