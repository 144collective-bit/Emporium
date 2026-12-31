import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filmLength } from '../src/scripts/city3d/film';
import { filmById } from '../src/scripts/city3d/films';
import { filmMusic, filmScore, goingAt } from '../src/scripts/city3d/filmscore';
import { sceneFilm } from '../src/scripts/city3d/scenefilms';
import { RING, scoreOf, trackOf } from '../src/scripts/music/tracks';

const near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) < by, `${what}: ${a}, not ${b}`);

test("the trailer's music follows its cuts, the same on both", () => {
  const f = filmById('trailer')!;
  assert.deepEqual(filmScore(filmById('trailer-phone')!), filmScore(f));
  const cut = (id: string) => f.shots.slice(0, f.shots.findIndex((s) => s.id === id)).reduce((t, s) => t + s.dur, 0);
  const [big, row, back] = filmScore(f);
  const made = (p: typeof big) => scoreOf(trackOf(p.track)!, p.secs);
  // Straight in at its first frame; its last chord on the cut to the caravan, all but rung off as the lamps start
  assert.equal(big.from, 0);
  near(made(big).end, cut('way'), 0.01, 'the last chord');
  assert.ok(big.to < cut('row') + 0.5);
  // The Row's own tune from its cut, gone just after the next, and quieter
  assert.ok(row.track === 'lamplight' && row.from === cut('row') && row.gain < 0.8);
  assert.ok(row.to > cut('club') && row.to < cut('club') + 1);
  // Back outside the club, going from the bell, home on the title at the end
  assert.equal(back.track, big.track);
  assert.equal(back.from, cut('club'));
  assert.ok(back.skip >= 0);
  near(back.from - back.skip + goingAt(made(back)), cut('bell'), 0.05, 'going');
  near(back.from - back.skip + made(back).end, filmLength(f) - RING, 0.05, 'home');
  near(back.from - back.skip + back.secs, filmLength(f), 1e-6, 'its end');
  // (it isn't in the site's: the cut scenes have scenescore.ts)
  assert.deepEqual(filmScore(sceneFilm('row')), []);
});

test("the trailer's music laid together: never too loud, quiet for the Row, up again for the ring, and it ends", () => {
  const f = filmById('trailer')!;
  const RATE = 11025;
  const m = filmMusic(f, 0, filmLength(f), RATE)!;
  assert.equal(m.l.length, Math.round(filmLength(f) * RATE));
  assert.equal(filmMusic(sceneFilm('row')), null);
  const loud = (from: number, to: number) => {
    let s = 0;
    for (let i = Math.floor(from * RATE); i < Math.floor(to * RATE); i++) s += m.l[i] ** 2 + m.r[i] ** 2;
    return Math.sqrt(s / (2 * (to - from) * RATE));
  };
  for (const a of [m.l, m.r]) for (const x of a) assert.ok(Math.abs(x) < 0.98);
  const cut = (id: string) => f.shots.slice(0, f.shots.findIndex((s) => s.id === id)).reduce((t, s) => t + s.dur, 0);
  const [race, quiet, ring] = [loud(cut('passes'), cut('way')), loud(cut('row') + 0.3, cut('club')), loud(cut('bell'), cut('corner'))];
  assert.ok(quiet > 0.02 && quiet < race * 0.75 && quiet < ring * 0.75, `the race ${race}, the Row ${quiet}, the ring ${ring}`);
  assert.ok(loud(filmLength(f) - 0.05, filmLength(f)) < 0.01);
  // (a stretch of it's the same music as all of it there)
  const part = filmMusic(f, 50, 60, RATE)!;
  for (let i = 0; i < part.l.length; i += 97) near(part.l[i], m.l[i + 50 * RATE], 1e-6, `at ${i}`);
});
