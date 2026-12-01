/*
 * Knob Hill on paper (golfmap.ts, docs/golf-game-plan.md the polish's pass 4): the course's map for the menu and a
 * hole's for its card.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/scripts/city3d/golfbake';
import { courseSvg, fairwayShape, holeSvg, lakeShore } from '../src/scripts/city3d/golfmap';
import { COURSE_RECT, HOLES, LAKES, lakeAt, type Pt } from '../src/scripts/city3d/golf';
import { FURNITURE } from '../src/scripts/city3d/golflife';

const pinOf = (i: number): Pt => FURNITURE[i].pin;
const box = (svg: string) => svg.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);

test("the course's map: every hole a group to pick, the lakes on their shores, the course in view, no broken numbers", () => {
  const svg = courseSvg(pinOf);
  assert.ok(!/NaN|Infinity|undefined/.test(svg), 'every number a number');
  // (each hole once, by its index, with its number on its badge)
  for (let i = 0; i < HOLES.length; i++) {
    assert.equal(svg.split(`data-hole="${i}"`).length - 1, 1, `hole ${i + 1} once`);
    assert.ok(svg.includes(`>${HOLES[i].n}</text>`));
  }
  assert.equal(svg.split('class="gm-water"').length - 1, LAKES.length);
  // (the course's whole box inside the view)
  const [x, y, w, h] = box(svg);
  assert.ok(x <= COURSE_RECT[0] && y <= COURSE_RECT[1] && x + w >= COURSE_RECT[2] && y + h >= COURSE_RECT[3]);
  // A lake's shore is where lakeAt says 1
  for (const l of LAKES) for (const p of lakeShore(l, 12)) assert.ok(Math.abs(lakeAt(l, ...p) - 1) < 1e-6);
  // A par 3 has no fairway; a 4 or a 5 has one, closed round
  for (const hl of HOLES) assert.equal(fairwayShape(hl).length === 0, !hl.fairway);
});

test("a hole's map: cropped to itself, its pin in view, the shots drawn as a line of dots", () => {
  const i = 4;
  const shots: Pt[] = [HOLES[i].line[0], [(HOLES[i].line[0][0] + pinOf(i)[0]) / 2, (HOLES[i].line[0][1] + pinOf(i)[1]) / 2], pinOf(i)];
  const svg = holeSvg(i, pinOf(i), shots);
  assert.ok(!/NaN|Infinity|undefined/.test(svg));
  const [x, y, w, h] = box(svg);
  for (const p of [...HOLES[i].line, pinOf(i)]) assert.ok(p[0] > x && p[0] < x + w && p[1] > y && p[1] < y + h, 'the hole in its own view');
  // (smaller than the course's)
  assert.ok(w * h < box(courseSvg(pinOf))[2] * box(courseSvg(pinOf))[3] * 0.5);
  assert.equal(svg.split('class="gm-shots"').length - 1, 1);
  assert.equal((svg.match(/<circle /g) ?? []).length, shots.length + 1, 'a dot a shot, and the badge');
  // (no shots: no line)
  assert.ok(!holeSvg(i, pinOf(i)).includes('gm-shots'));
});
