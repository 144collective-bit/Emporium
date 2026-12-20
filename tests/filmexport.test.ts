// Getting films out (docs/film-plan.md Phase 3d): the MP4 a film is exported to (mp4mux.ts: one H.264 track, its
// index before its pictures, every frame where the index says, key frames marked, a reordering encoder's frames put
// back in their order) and what's drawn over each frame (filmframe.ts: the bars, the black and the cards laid out at the
// export's size as the page lays them out, 720p and 1080p alike).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blackAt, type Film } from '../src/scripts/city3d/film';
import { newFilm, setDur, type CamNow } from '../src/scripts/city3d/filmedit';
import { EXPORT_FPS, EXPORT_SIZES, exportFrames, exportName, frameOverlay, frameTime, wrapLines } from '../src/scripts/city3d/filmframe';
import { boxesIn, mp4, type Mp4Sample } from '../src/scripts/city3d/mp4mux';

const CAM: CamNow = { pos: [10, 20, 30], target: [40, 5, 30], fov: 42 };
const AVCC = Uint8Array.of(1, 0x64, 0, 0x28, 0xff, 0xe1, 0, 4, 0x67, 0x64, 0, 0x28, 1, 0, 2, 0x68, 0xee);
const sample = (i: number, key: boolean, time = frameTime(i)): Mp4Sample => ({ data: Uint8Array.from({ length: 5 + (i % 7) }, (_, j) => (i * 13 + j) & 0xff), key, time });
const u32 = (b: Uint8Array, at: number) => new DataView(b.buffer, b.byteOffset).getUint32(at);
/** A box's place found by its path of four letters (each the first of its kind inside the last) */
function find(b: Uint8Array, ...path: string[]) {
  let from = 0;
  let to = b.length;
  let found: { type: string; start: number; end: number } | undefined;
  for (const t of path) {
    // (a sample description's boxes start after its count; an avc1's after its 78 bytes of picture fields)
    const skip = found?.type === 'stsd' ? 8 : found?.type === 'avc1' ? 78 : found?.type === 'dref' ? 8 : 0;
    found = boxesIn(b, from + skip, to).find((x) => x.type === t);
    if (!found) return undefined;
    from = found.start + 8;
    to = found.end;
  }
  return found;
}

test('an MP4 with its index first: ftyp, moov, mdat, the track as long as its frames', () => {
  const n = 90;
  const samples = Array.from({ length: n }, (_, i) => sample(i, i % 60 === 0));
  const b = mp4({ width: 1920, height: 1080, fps: 30, avcC: AVCC }, samples);
  assert.deepEqual(
    boxesIn(b).map((x) => x.type),
    ['ftyp', 'moov', 'mdat'],
  );
  assert.equal(boxesIn(b).at(-1)!.end, b.length);
  // (the movie three seconds on its clock of a thousand; the track's 30000 a second, a thousand a frame)
  const mvhd = find(b, 'moov', 'mvhd')!;
  assert.equal(u32(b, mvhd.start + 20), 1000);
  assert.equal(u32(b, mvhd.start + 24), 3000);
  const mdhd = find(b, 'moov', 'trak', 'mdia', 'mdhd')!;
  assert.equal(u32(b, mdhd.start + 20), 30000);
  assert.equal(u32(b, mdhd.start + 24), n * 1000);
  // (its picture 1920 by 1080, in 16.16)
  const tkhd = find(b, 'moov', 'trak', 'tkhd')!;
  assert.equal(u32(b, tkhd.end - 8), 1920 * 65536);
  assert.equal(u32(b, tkhd.end - 4), 1080 * 65536);
  const stts = find(b, 'moov', 'trak', 'mdia', 'minf', 'stbl', 'stts')!;
  assert.deepEqual([u32(b, stts.start + 12), u32(b, stts.start + 16), u32(b, stts.start + 20)], [1, n, 1000]);
});

test('every frame where the index says, in order, and the key frames marked', () => {
  const samples = Array.from({ length: 40 }, (_, i) => sample(i, i % 15 === 0));
  const b = mp4({ width: 1280, height: 720, fps: 30, avcC: AVCC }, samples);
  const stbl = ['moov', 'trak', 'mdia', 'minf', 'stbl'];
  const stsz = find(b, ...stbl, 'stsz')!;
  assert.equal(u32(b, stsz.start + 16), 40);
  samples.forEach((s, i) => assert.equal(u32(b, stsz.start + 20 + i * 4), s.data.length));
  const stco = find(b, ...stbl, 'stco')!;
  const mdat = boxesIn(b).find((x) => x.type === 'mdat')!;
  let at = u32(b, stco.start + 16);
  assert.equal(at, mdat.start + 8);
  for (const s of samples) {
    assert.deepEqual(b.subarray(at, at + s.data.length), s.data);
    at += s.data.length;
  }
  assert.equal(at, b.length);
  const stss = find(b, ...stbl, 'stss')!;
  assert.equal(u32(b, stss.start + 12), 3);
  assert.deepEqual([0, 1, 2].map((j) => u32(b, stss.start + 16 + j * 4)), [1, 16, 31]);
  // (the encoder's set-up whole in the sample entry; no reordering, so no ctts or edit)
  const avcC = find(b, ...stbl, 'stsd', 'avc1', 'avcC')!;
  assert.deepEqual(b.subarray(avcC.start + 8, avcC.end), AVCC);
  assert.equal(find(b, ...stbl, 'ctts'), undefined);
  assert.equal(find(b, 'moov', 'trak', 'edts'), undefined);
  // (all key frames: no stss)
  const allKey = mp4({ width: 64, height: 36, fps: 30, avcC: AVCC }, [sample(0, true), sample(1, true)]);
  assert.equal(find(allKey, ...stbl, 'stss'), undefined);
});

test('an encoder that reorders: each frame put back on its time, never before the start', () => {
  // (I P B B, shown I B B P: the P decoded before the two it's shown after)
  const ft = frameTime(1);
  const samples = [sample(0, true, 0), sample(1, false, 3 * ft), sample(2, false, ft), sample(3, false, 2 * ft)];
  const b = mp4({ width: 64, height: 36, fps: 30, avcC: AVCC }, samples);
  const ctts = find(b, 'moov', 'trak', 'mdia', 'minf', 'stbl', 'ctts')!;
  assert.equal(u32(b, ctts.start + 12), 4);
  const offs = [0, 1, 2, 3].map((i) => u32(b, ctts.start + 20 + i * 8));
  // (decoded at 0, 1000, 2000, 3000; shown at 0, 3000, 1000, 2000 less the least: the edit takes that back)
  const least = Math.min(0, 0, 2000, -1000, -1000);
  assert.deepEqual(offs, [0 - least, 2000 - least, -1000 - least, -1000 - least]);
  assert.ok(offs.every((o) => o >= 0));
  const elst = find(b, 'moov', 'trak', 'edts', 'elst')!;
  assert.equal(new DataView(b.buffer).getInt32(elst.start + 20), -least);
});

const film = (bars = true): Film => {
  const f = setDur(newFilm('f', CAM), 0, 10);
  f.bars = bars;
  f.shots[0].cards = [
    { kind: 'title', text: 'Sector seven', sub: 'After dark', from: 1, to: 5, place: 'low' },
    { kind: 'logo', from: 6, to: 9 },
  ];
  f.shots[0].fadeOut = 1;
  return f;
};

test('the bars, the black and the cards at the export\'s size, as the page has them', () => {
  const f = film();
  const [w, h] = EXPORT_SIZES['720p'];
  const o = frameOverlay(f, 3, w, h);
  // (2.39:1 inside the picture)
  assert.equal(o.bar, Math.round((720 - 1280 / 2.39) / 2));
  assert.equal(frameOverlay(film(false), 3, w, h).bar, 0);
  assert.equal(o.black, blackAt(f, 3));
  assert.ok(frameOverlay(f, 9.8, w, h).black > 0.5, 'fading out at the end');
  // (a title card: its words in capitals at the page's sizes at 1280 wide, low in the picture)
  assert.equal(o.cards.length, 1);
  const c = o.cards[0];
  assert.equal(c.alpha, 1);
  assert.equal(c.y, 720 * 0.74);
  assert.equal(c.title?.text, 'SECTOR SEVEN');
  assert.equal(c.title?.px, 5.6 * 16);
  assert.equal(c.sub?.text, 'AFTER DARK');
  assert.equal(c.sub?.px, 1.35 * 16);
  assert.equal(c.maxW, 980);
  // (the logo card in the middle, the logo the page's width)
  const l = frameOverlay(f, 7, w, h).cards[0];
  assert.equal(l.y, 360);
  assert.equal(l.logoW, 620);
  assert.equal(l.title, undefined);
  // (fading in at its start)
  assert.ok(frameOverlay(f, 1.2, w, h).cards[0].alpha < 1);
  assert.equal(frameOverlay(f, 5.5, w, h).cards.length, 0);
});

test('1080p is 720p scaled: the same framing, half as big again', () => {
  const f = film();
  const a = frameOverlay(f, 3, ...EXPORT_SIZES['720p']);
  const b = frameOverlay(f, 3, ...EXPORT_SIZES['1080p']);
  const k = 1.5;
  assert.ok(Math.abs(b.bar - a.bar * k) <= 1);
  const [ca, cb] = [a.cards[0], b.cards[0]];
  for (const [x, y] of [
    [ca.y, cb.y],
    [ca.maxW, cb.maxW],
    [ca.gap, cb.gap],
    [ca.title!.px, cb.title!.px],
    [ca.sub!.px, cb.sub!.px],
  ])
    assert.ok(Math.abs(y - x * k) < 1e-9, `${x} → ${y}`);
  assert.equal(frameOverlay(f, 7, ...EXPORT_SIZES['1080p']).cards[0].logoW, 930);
});

test('words broken into lines that fit; frames, their times and the file\'s name', () => {
  const m = (s: string) => s.length * 10;
  assert.deepEqual(wrapLines('AAA BBB CCC', 75, m), ['AAA BBB', 'CCC']);
  assert.deepEqual(wrapLines('AAA BBB CCC', 200, m), ['AAA BBB CCC']);
  assert.deepEqual(wrapLines('A VERYLONGWORDINDEED B', 60, m), ['A', 'VERYLONGWORDINDEED', 'B']);
  assert.deepEqual(wrapLines('  ', 60, m), []);
  assert.equal(EXPORT_FPS, 30);
  assert.equal(exportFrames(25), 750);
  assert.equal(exportFrames(0.01), 1);
  assert.equal(exportFrames(10 / 30), 10);
  assert.equal(frameTime(0), 0);
  assert.equal(frameTime(30), 1e6);
  assert.equal(exportName('Sector 7 by night!', '1080p'), 'sector-7-by-night-1080p.mp4');
  assert.equal(exportName('***', '720p'), 'film-720p.mp4');
});
