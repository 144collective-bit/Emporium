import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { BLAST_CARRIES, SHOT_CARRIES, nextTake, shotHeard } from '../src/scripts/city3d/gunsound';
import { AIR } from '../src/scripts/city3d/airsound';
import { CAR_BANDS } from '../src/scripts/city3d/enginesound';
import { WEAPONS, WEAPON_IDS } from '../src/scripts/city3d/weapons';

const DIR = 'src/assets/audio';
const files = readdirSync(DIR).filter((f) => f.endsWith('.mp3')).map((f) => f.replace('.mp3', ''));

test('a shot is quieter, duller and later the further off it is, and never a step up', () => {
  const here = shotHeard(0);
  assert.deepEqual([here.gain, here.far, here.late], [1, 0, 0]);
  let last = here;
  for (let d = 1; d <= SHOT_CARRIES; d++) {
    const h = shotHeard(d);
    assert.ok(h.gain < last.gain && h.far >= last.far && h.top < last.top && h.late >= last.late, `${d}`);
    assert.ok(last.gain - h.gain < 0.03 && h.late <= 0.2);
    last = h;
  }
  assert.ok(last.gain === 0 && last.far === 1 && last.top < 1000, 'gone by the time it stops being played');
});

test('every gun that can hit you can be heard from where it does', () => {
  for (const id of WEAPON_IDS) assert.ok(WEAPONS[id].range > SHOT_CARRIES || shotHeard(WEAPONS[id].range).gain > 0, id);
});

test('a grenade carries further than a gun, by the same rule', () => {
  for (let d = 1; d < SHOT_CARRIES; d++) assert.ok(shotHeard(d, BLAST_CARRIES).gain > shotHeard(d).gain && shotHeard(d, BLAST_CARRIES).top > shotHeard(d).top, `${d}`);
  assert.equal(shotHeard(BLAST_CARRIES, BLAST_CARRIES).gain, 0);
  assert.ok(['blast-1', 'blast-2', 'blast-3', 'blast-far'].every((f) => files.includes(f)));
});

test('no take plays twice running, and all of them get a turn', () => {
  for (const n of [2, 3, 4]) {
    const seen = new Set<number>();
    for (let last = -1; last < n; last++)
      for (let r = 0; r < 1; r += 0.05) {
        const k = nextTake(n, last, r);
        assert.ok(k >= 0 && k < n && k !== last, `${n} ${last} ${r}`);
        seen.add(k);
      }
    assert.equal(seen.size, n);
  }
  assert.equal(nextTake(1, 0, 0.9), 0);
});

test('every recording sound.ts asks for is there, with takes enough of what comes often', () => {
  const src = readFileSync('src/scripts/city3d/sound.ts', 'utf8');
  const engines = readFileSync('src/scripts/city3d/engines.ts', 'utf8');
  const table = (from: string, to: string) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)));
  const asked = new Set([
    ...[...(table('const RECORDED', '\n};') + table('const TREAD', '\n};')).matchAll(/\['([a-z-]+)'/g)].map((m) => m[1]),
    ...[...src.matchAll(/bank\.play\('([a-z-]+)'/g)].map((m) => m[1]),
    // (the engines': enginesound.ts names a car's loops, engines.ts the rest)
    ...CAR_BANDS.map((b) => `loop-${b.clip}`),
    ...Object.values(AIR).map((a) => `loop-${a.clip}`),
    ...[...engines.matchAll(/'(car-(?:start|stop))'/g)].map((m) => m[1]),
    ...[...engines.matchAll(/bank\.round\('([a-z]+)'/g)].map((m) => `loop-${m[1]}`),
    ...[...src.matchAll(/(?:bed|bank\.loop)\('([a-z]+)'/g)].map((m) => `loop-${m[1]}`),
  ]);
  assert.ok(asked.size > 35, `${asked.size}`);
  const have = new Set(files.map((f) => f.replace(/-\d$/, '')));
  for (const a of asked) assert.ok(have.has(a), a);
  // (and nothing's fetched that nobody plays: the guns' own are by their tables above)
  for (const f of have) if (/^(step|loop)-/.test(f)) assert.ok(asked.has(f), f);
  const takes = (n: string) => files.filter((f) => f.replace(/-\d$/, '') === n).length;
  for (const s of ['stone', 'dirt', 'gravel', 'grass', 'wood', 'metal']) assert.ok(takes(`step-${s}`) >= 4, s);
  for (const v of ['grunt', 'death', 'flesh']) assert.ok(takes(v) >= 4, v);
});

test('every gun has its recordings, close by and far off, all credited, and named for what they are', () => {
  for (const id of WEAPON_IDS) assert.ok(files.filter((f) => new RegExp(`^${id}-\\d$`).test(f)).length >= 2 && files.includes(`${id}-far`), id);
  const credits = readFileSync(`${DIR}/CREDITS.md`, 'utf8');
  for (const f of files) assert.ok(credits.includes(f.replace(/-\d$/, '')), `${f} isn't in CREDITS.md`);
  // Nothing of what they were cut from is left in them (no tags)
  for (const f of files) assert.ok(!/TIT2|TPE1|COMM/.test(readFileSync(`${DIR}/${f}.mp3`).subarray(0, 400).toString('latin1')), f);
});
