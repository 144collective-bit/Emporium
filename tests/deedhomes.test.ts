/*
 * The deeds' list of homes (docs/deeds-plan.md Phase 1): the city held to the list (nothing in it moves, turns, changes
 * size or is renumbered), and the list itself (every ID and name once, every front door on its house and in the open).
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { deedHome, DEED_HOMES, HOME_KINDS, homeAddress, type DeedHome } from '../src/scripts/city3d/deedhomes';
import { cityHomes } from '../src/scripts/city3d/deedhomesfrom';
import { EXT } from '../src/scripts/city3d/layout';
import { SEMIS } from '../src/scripts/city3d/council';
import { frontRuns } from '../src/scripts/city3d/semidress';
import { frontWalls, HOUSES } from '../src/scripts/city3d/southterraces';

const near = (a: readonly number[], b: readonly number[], m = 0.002) => a.length === b.length && a.every((n, i) => Math.abs(n - b[i]) <= m);

test("the city agrees with the list: every home where it was, facing as it did, the same size, by the same ID", () => {
  const now = new Map(cityHomes().map((h) => [h.id, h]));
  const wrong = DEED_HOMES.flatMap((h) => {
    const c = now.get(h.id);
    if (!c) return [`${h.id} is gone`];
    if (c.kind !== h.kind || c.area !== h.area || c.street !== h.street) return [`${h.id} is another kind or on another street`];
    return near(c.door, h.door) && near(c.out, h.out) && near(c.box, h.box) ? [] : [`${h.id} moved, turned or changed size`];
  });
  assert.deepEqual(wrong, [], 'a home a deed can hold never moves (docs/deeds-plan.md)');
  const listed = new Set(DEED_HOMES.map((h) => h.id));
  assert.deepEqual([...now.keys()].filter((id) => !listed.has(id)), [], 'new houses in the city: add them with `npm run deedhomes`');
});

test('the list: every ID and every name once, all six kinds, nothing outside the wall', () => {
  assert.equal(new Set(DEED_HOMES.map((h) => h.id)).size, DEED_HOMES.length);
  const names = new Map<string, string>();
  for (const h of DEED_HOMES) {
    assert.match(h.id, /^[a-z]+(-[a-z0-9]+)+$/);
    assert.ok(h.street && h.area, h.id);
    assert.ok(Number.isInteger(h.no) && h.no > 0, h.id);
    assert.equal(names.get(homeAddress(h)), undefined, `${homeAddress(h)}: ${h.id} and ${names.get(homeAddress(h))}`);
    names.set(homeAddress(h), h.id);
    assert.ok(h.box[0] > EXT[0] && h.box[2] < EXT[1] && h.box[1] > EXT[0] && h.box[3] < EXT[1], h.id);
  }
  assert.deepEqual([...new Set(DEED_HOMES.map((h) => h.kind))].sort(), [...HOME_KINDS].sort());
});

test('every front door is on its own house, a step in from it inside, and no two in one place', () => {
  const inBox = (b: DeedHome['box'], [x, z]: [number, number], m: number) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m;
  for (const h of DEED_HOMES) {
    assert.ok(Math.abs(Math.hypot(...h.out) - 1) < 0.002, `${h.id}: its way out is a unit`);
    assert.ok(inBox(h.box, h.door, 0.01), `${h.id}: its door is on its house`);
    assert.ok(inBox(h.box, [h.door[0] - h.out[0] * 0.5, h.door[1] - h.out[1] * 0.5], 0), `${h.id}: a step in is in the house`);
    const other = DEED_HOMES.find((o) => o !== h && Math.hypot(o.door[0] - h.door[0], o.door[1] - h.door[1]) < 1);
    assert.equal(other, undefined, `${h.id} and ${other?.id}: two doors in one place`);
  }
});

test("the terraces' and semis' doors stand behind their own front gates (left and right the right way round)", () => {
  const home = (id: string) => deedHome(id)!;
  /** How far the middle of a gate is from the line straight out of a door */
  const off = (h: DeedHome, a: readonly number[], b: readonly number[]) => {
    const [dx, dz] = [(a[0] + b[0]) / 2 - h.door[0], (a[1] + b[1]) / 2 - h.door[1]];
    return Math.abs(dx * h.out[1] - dz * h.out[0]);
  };
  for (const h of HOUSES) {
    const [left, right] = frontWalls(h);
    assert.ok(off(home(h.id), left[1], right[0]) < 0.01, h.id);
  }
  for (const s of SEMIS)
    for (const [side, half] of [[-1, 'a'], [1, 'b']] as const) {
      const [outer, inner] = frontRuns(s, side);
      assert.ok(off(home(`${s.id}-${half}`), outer[1], inner[0]) < 0.05, `${s.id}-${half}`);
    }
});

test('a home by its ID, and nothing for anything else', () => {
  assert.equal(deedHome('bungalow-0')?.kind, 'bungalow');
  for (const bad of ['', 'bungalow-999', '__proto__', 'constructor', null, 7, {}, ['bungalow-0']]) assert.equal(deedHome(bad), undefined);
});

test('lean: the list reads no city code (the server loads it), and nothing the site loads reads the finder', () => {
  const imports = readFileSync('src/scripts/city3d/deedhomes.ts', 'utf8').match(/from '.*'/g);
  assert.deepEqual(imports, ["from '../../data/deed-homes.json'"]);
  const dir = 'src/scripts/city3d';
  const readers = readdirSync(dir).filter((f) => f.endsWith('.ts') && /['/]deedhomesfrom['"]/.test(readFileSync(`${dir}/${f}`, 'utf8')));
  assert.deepEqual(readers, []);
});
