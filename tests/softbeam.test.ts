// The city's beams of light (softbeam.ts: the pyramid's, the searchlights'): soft at their sides and their ends (the
// loop's hunt, H43 and H46); and the uplit palms' light falling away up their trunks (landscape3d.ts, H44).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SHELLS, STEPS, softBeam } from '../src/scripts/city3d/softbeam';
import { UPLIGHT_ROWS, uplightRamp } from '../src/scripts/city3d/landscape3d';

test('a beam is brighter down its middle than at its sides, and fades to nothing at its end', () => {
  const H = 40;
  const g = softBeam({ h: H, r0: 0.22, r1: 2.1 });
  const pos = g.getAttribute('position');
  const col = g.getAttribute('color');
  assert.equal(col.itemSize, 4, 'its fade is in the vertices');
  // The light of each shell at a height
  const at = (y: number) => {
    const a = new Map<string, number>();
    for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getY(i) - y) < 1e-3) a.set(Math.hypot(pos.getX(i), pos.getZ(i)).toFixed(3), col.getW(i));
    return a;
  };
  const foot = at(0);
  assert.equal(foot.size, SHELLS.length, 'a ring for each shell');
  assert.ok(Math.abs([...foot.values()].reduce((n, v) => n + v, 0) - 1) < 1e-6, 'the middle keeps the whole light');
  assert.ok(Math.max(...foot.values()) < 0.4, 'its side is a fraction of its middle');
  let last = Infinity;
  for (let k = 0; k <= STEPS; k++) {
    const v = Math.max(...at((H * k) / STEPS).values());
    assert.ok(v < last, 'fainter the further it goes');
    last = v;
  }
  assert.ok(last < 1e-6, 'nothing left at its end, so no edge there');
});

test('every searchlight and the pyramid use it', () => {
  const dir = new URL('../src/scripts/city3d/', import.meta.url);
  const users = readdirSync(dir).filter((f) => f.endsWith('.ts') && readFileSync(new URL(f, dir), 'utf8').includes("from './softbeam'"));
  assert.deepEqual(users.sort(), ['airbase3d.ts', 'avenue3d.ts', 'resorts3d.ts', 'stripmarks3d.ts']);
});

test("the uplit palms' light falls away up the trunk", () => {
  const a = uplightRamp();
  assert.equal(a[0], 255, 'whole at the foot');
  for (let i = 1; i < UPLIGHT_ROWS; i++) assert.ok(a[i * 4] < a[(i - 1) * 4], 'less the higher it goes');
  assert.ok(a[(UPLIGHT_ROWS - 1) * 4] < 32, 'next to none at the top');
});
