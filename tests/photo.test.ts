// The photo's rules (photo.ts, docs/emporium-plan.md Phase 14): the poses, the crop, the comic look, the page
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BURSTS, CAPTIONS, DOT, LEVELS, PHOTO, POSES, comicPixels, cropFor, photoLayout, starPoints } from '../src/scripts/city3d/photo';
import { isEmote } from '../src/scripts/city3d/emotes';

test('the poses are walk mode\'s emotes, each shot within its clip; the burst words and captions plain and made up', () => {
  for (const p of POSES) assert.ok(isEmote(p.id) && p.at > 0 && p.at < 2);
  for (const w of BURSTS) assert.match(w, /^[A-Z]+!$/);
  for (const c of Object.values(CAPTIONS)) assert.ok(!/\d/.test(c.replace('Sector 7', '')) && c.length < 32, c);
});

test('the crop: the middle of the shot, the panel\'s shape, inside the shot', () => {
  for (const [sw, sh, w, h] of [[1280, 720, 1008, 1092], [720, 1280, 1008, 1092], [1000, 1000, 1000, 500]]) {
    const c = cropFor(sw, sh, w, h);
    assert.ok(Math.abs(c.sw / c.sh - w / h) < 1e-9);
    assert.ok(c.sx >= 0 && c.sy >= 0 && c.sx + c.sw <= sw + 1e-9 && c.sy + c.sh <= sh + 1e-9);
    assert.ok(Math.abs(c.sx - (sw - c.sx - c.sw)) < 1e-9 && Math.abs(c.sy - (sh - c.sy - c.sh)) < 1e-9);
  }
});

test('the comic look: colours stepped to a few levels; the lights clean, dots in the darks', () => {
  const [w, h] = [24, 24];
  const d = new Uint8ClampedArray(w * h * 4);
  for (let k = 0; k < w * h; k++) {
    const light = k % w < w / 2;
    d.set(light ? [235, 220, 120, 255] : [40, 30, 70, 255], k * 4);
  }
  comicPixels(d, w, h);
  // (the darks' plain step, read at a cell's corner, where no dot reaches)
  const darkest = d[w * 4 - 4] + d[w * 4 - 3] + d[w * 4 - 2];
  const levels = new Set<number>();
  let darkDots = 0;
  for (let k = 0; k < w * h; k++) {
    const x = k % w;
    if (x < w / 2) for (const c of d.slice(k * 4, k * 4 + 3)) levels.add(Math.round(c));
    else if (d[k * 4] + d[k * 4 + 1] + d[k * 4 + 2] < darkest) darkDots++;
    assert.equal(d[k * 4 + 3], 255);
  }
  assert.ok(levels.size <= LEVELS);
  assert.ok(darkDots > 0 && darkDots < (w * h) / 2, `${darkDots}`);
  assert.ok(DOT >= 4);
});

test('the page: the panel, the caption under it and the burst in the panel\'s corner, all on the page', () => {
  const L = photoLayout();
  assert.ok(L.img.x >= 0 && L.img.y >= 0 && L.img.x + L.img.w <= PHOTO.w && L.caption.y + L.caption.h <= PHOTO.h);
  assert.ok(L.caption.y > L.img.y + L.img.h);
  assert.ok(L.burst.x + L.burst.r <= PHOTO.w && L.burst.x - L.burst.r >= L.img.x && L.burst.y - L.burst.r >= 0);
  const s = starPoints(0, 0, 10, 12);
  assert.equal(s.length, 24);
  assert.ok(s.every(([x, y], k) => Math.abs(Math.hypot(x, y) - (k % 2 ? 6.8 : 10)) < 1e-9));
});
