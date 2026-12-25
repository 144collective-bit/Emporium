// The video editor's rules (docs/editor-plan.md): the cut, the sound, the project file
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addChannel, addClip, addMedia, channelName, cleanCut, clipOf, clipsOn, clock, closeGaps, copyClip, dropChannel, dropMedia, edgeFrom, end, FPS, framed, lengthOf, MAX_CHANNELS, MAX_LEN, moveClip, newCut, picturesAt, removeClip, setChannel, setClip, sizeOf, snap, soundsIn, splitClip, splitSound, STILL, trimClip, type Cut } from '../src/scripts/editor/cut';
import { addPeaks, limit, limitCurve, PEAKS, pieceOf, SHAPE_IN } from '../src/scripts/editor/mix';
import { fileName, openProject, packProject } from '../src/scripts/editor/project';

/** A cut with a 10 s video (with sound), a 100 s song, a picture and a silent 5 s video: m1 to m4 */
function kit(): Cut {
  let cut = newCut();
  for (const m of [
    { name: 'a.mp4', kind: 'video', len: 300, w: 1280, h: 720, sound: true },
    { name: 'song.mp3', kind: 'audio', len: 3000, w: 0, h: 0, sound: true },
    { name: 'p.png', kind: 'image', len: 0, w: 500, h: 500, sound: false },
    { name: 'b.webm', kind: 'video', len: 150, w: 720, h: 1280, sound: false },
  ] as const)
    cut = addMedia(cut, m).cut;
  return cut;
}
const spans = (cut: Cut, ch: string) => clipsOn(cut, ch).map((c) => [c.id, c.at, end(c)]);
const apart = (cut: Cut) => {
  for (const ch of cut.channels) clipsOn(cut, ch.id).reduce((e, c) => (assert.ok(c.at >= e, `${c.id} overlaps on ${ch.id}`), end(c)), 0);
};

test('a file goes on the first channel that can take it', () => {
  let cut = kit();
  ({ cut } = addClip(cut, 'm1', 0));
  ({ cut } = addClip(cut, 'm2', 10));
  ({ cut } = addClip(cut, 'm3', 400));
  assert.deepEqual(['c1', 'c2', 'c3'].map((id) => clipOf(cut, id)!).map((c) => [c.ch, c.at, c.len]), [['v1', 0, 300], ['a1', 10, 3000], ['v1', 400, STILL]]);
  // (a video with sound can go on a sound channel; a picture, or a silent video, can't)
  assert.equal(clipOf(addClip(cut, 'm1', 0, 'a2').cut, 'c4')!.ch, 'a2');
  assert.equal(clipOf(addClip(cut, 'm3', 0, 'a2').cut, 'c4')!.ch, 'v1');
  assert.equal(clipOf(addClip(cut, 'm4', 0, 'a2').cut, 'c4')!.ch, 'v1');
  assert.equal(addClip(cut, 'nope', 0).id, '');
  assert.equal(channelName(cut, 'v1'), 'V1');
  assert.equal(channelName(cut, 'v2'), 'V2');
  assert.equal(channelName(cut, 'a2'), 'A2');
});

test('clips never overlap: one dropped on another goes in beside it and pushes the rest', () => {
  let cut = kit();
  for (const at of [0, 300]) ({ cut } = addClip(cut, 'm1', at));
  ({ cut } = addClip(cut, 'm4', 700));
  assert.deepEqual(spans(cut, 'v1'), [['c1', 0, 300], ['c2', 300, 600], ['c3', 700, 850]]);
  // onto the first half of c2: before it, c2 pushed; onto the second half: after it
  assert.deepEqual(spans(moveClip(cut, 'c3', 350), 'v1'), [['c1', 0, 300], ['c3', 300, 450], ['c2', 450, 750]]);
  assert.deepEqual(spans(moveClip(cut, 'c3', 550), 'v1'), [['c1', 0, 300], ['c2', 300, 600], ['c3', 600, 750]]);
  // two swapped by dragging the second to the start
  assert.deepEqual(spans(moveClip(cut, 'c2', 0), 'v1'), [['c2', 0, 300], ['c1', 300, 600], ['c3', 700, 850]]);
  // to a clear channel, and never to one that can't take it
  assert.deepEqual(spans(moveClip(cut, 'c3', 20, 'v2'), 'v2'), [['c3', 20, 170]]);
  assert.equal(clipOf(moveClip(cut, 'c3', 20, 'a1'), 'c3')!.ch, 'v1');
  // any order of any moves leaves them apart
  let s = 7;
  const r = (n: number) => (s = (s * 16807) % 2147483647) % n;
  for (let i = 0; i < 400; i++) {
    const c = cut.clips[r(cut.clips.length)];
    const k = r(6);
    if (k === 0) cut = splitClip(cut, c.id, c.at + r(c.len + 1)).cut;
    else if (k === 1) cut = trimClip(cut, c.id, r(2) ? 'start' : 'end', r(1200));
    else if (k === 2) cut = copyClip(cut, c.id).cut;
    else if (k === 3 && cut.clips.length > 3) cut = removeClip(cut, c.id, !!r(2));
    else cut = moveClip(cut, c.id, r(1200), ['v1', 'v2'][r(2)]);
    apart(cut);
    for (const x of cut.clips) {
      const m = cut.media.find((y) => y.id === x.media)!;
      assert.ok(x.len >= 1 && x.from >= 0 && x.from + x.len <= m.len && Number.isInteger(x.at), JSON.stringify(x));
    }
    assert.ok(lengthOf(cut) <= MAX_LEN);
    assert.equal(new Set(cut.clips.map((x) => x.id)).size, cut.clips.length);
  }
});

test('trimming keeps the picture where it was, and stops at the file, the neighbours and one frame', () => {
  let cut = kit();
  ({ cut } = addClip(cut, 'm1', 100));
  const t = trimClip(cut, 'c1', 'start', 160);
  assert.deepEqual([clipOf(t, 'c1')!.at, clipOf(t, 'c1')!.from, clipOf(t, 'c1')!.len], [160, 60, 240]);
  assert.equal(picturesAt(t, 200)[0].frame, picturesAt(cut, 200)[0].frame);
  assert.equal(clipOf(trimClip(t, 'c1', 'start', 0), 'c1')!.at, 100, "no further than the file's start");
  assert.equal(clipOf(trimClip(cut, 'c1', 'end', 9999), 'c1')!.len, 300);
  assert.equal(clipOf(trimClip(cut, 'c1', 'end', 0), 'c1')!.len, 1);
  assert.equal(clipOf(trimClip(cut, 'c1', 'start', 9999), 'c1')!.len, 1);
  ({ cut } = addClip(trimClip(cut, 'c1', 'end', 200), 'm4', 250));
  assert.equal(clipOf(trimClip(cut, 'c1', 'end', 300), 'c1')!.len, 150, 'no further than the next clip');
  ({ cut } = addClip(cut, 'm3', 1000));
  assert.equal(clipOf(trimClip(cut, 'c3', 'end', 2000), 'c3')!.len, 1000, 'a picture as long as you like');
});

test('split, copied, removed, gaps closed', () => {
  let cut = addClip(kit(), 'm1', 30).cut;
  const s = splitClip(cut, 'c1', 130);
  assert.equal(s.id, 'c2');
  assert.deepEqual(s.cut.clips.map((c) => [c.at, c.from, c.len]), [[30, 0, 100], [130, 100, 200]]);
  for (const f of [30, 129, 130, 329]) assert.equal(picturesAt(s.cut, f)[0].frame, picturesAt(cut, f)[0].frame, 'the same picture throughout');
  for (const f of [30, 330, 0]) assert.equal(splitClip(cut, 'c1', f).id, '', 'nothing to split at its ends');
  assert.deepEqual(spans(removeClip(s.cut, 'c1'), 'v1'), [['c2', 130, 330]]);
  assert.deepEqual(spans(removeClip(s.cut, 'c1', true), 'v1'), [['c2', 30, 230]]);
  assert.deepEqual(spans(closeGaps(removeClip(s.cut, 'c1'), 'v1'), 'v1'), [['c2', 0, 200]]);
  cut = copyClip(s.cut, 'c1').cut;
  assert.deepEqual(spans(cut, 'v1'), [['c1', 30, 130], ['c3', 130, 230], ['c2', 230, 430]]);
  assert.equal(dropMedia(cut, 'm1').clips.length, 0);
});

test("a video's sound split off to its own clip", () => {
  const cut = setClip(addClip(kit(), 'm1', 30).cut, 'c1', { vol: 0.5 });
  const s = splitSound(cut, 'c1');
  assert.deepEqual(soundsIn(cut).map((x) => [x.clip.id, x.gain]), [['c1', 0.5]]);
  assert.deepEqual(soundsIn(s.cut).map((x) => [x.clip.id, x.clip.ch, x.clip.at, x.gain]), [['c2', 'a1', 30, 0.5]]);
  assert.equal(splitSound(s.cut, 'c1').id, '', 'once only');
  // both sound channels busy there: one of its own
  let busy = cut;
  for (const ch of ['a1', 'a2']) ({ cut: busy } = addClip(busy, 'm2', 0, ch));
  const t = splitSound(busy, 'c1');
  assert.equal(clipOf(t.cut, t.id)!.ch, 'a3');
  apart(t.cut);
});

test('channels: in front, muted, hidden, added and taken out', () => {
  let cut = kit();
  ({ cut } = addClip(cut, 'm1', 0, 'v1'));
  ({ cut } = addClip(cut, 'm3', 0, 'v2'));
  assert.deepEqual(picturesAt(cut, 10).map((p) => p.clip.ch), ['v1', 'v2'], 'back to front');
  assert.deepEqual(picturesAt(setChannel(cut, 'v2', { hide: true }), 10).map((p) => p.clip.ch), ['v1']);
  assert.equal(soundsIn(setChannel(cut, 'v1', { mute: true })).length, 0);
  assert.equal(soundsIn(setChannel(cut, 'v1', { vol: 9 }))[0].gain, 2, 'no louder than it goes');
  for (let i = 0; i < 9; i++) cut = addChannel(cut, 'video');
  assert.equal(cut.channels.filter((c) => c.kind === 'video').length, MAX_CHANNELS);
  assert.equal(channelName(cut, cut.channels[0].id), `V${MAX_CHANNELS}`);
  assert.equal(dropChannel(cut, 'v1').clips.length, 1);
  const one = dropChannel(kit(), 'a1');
  assert.equal(dropChannel(one, 'a2'), one, 'the last of its kind stays');
});

test('snapping, by either end, and never when nothing is near', () => {
  const cut = addClip(kit(), 'm1', 100).cut;
  assert.equal(snap(cut, 104, 6), 100);
  assert.equal(snap(cut, 396, 6), 400);
  assert.equal(snap(cut, 48, 6, { len: 50 }), 50, 'its end to the next one\'s start');
  assert.equal(snap(cut, 104, 6, { not: 'c1' }), 104);
  assert.equal(snap(cut, 253, 6, { also: [250] }), 250);
  assert.equal(snap(cut, 200, 6), 200);
  assert.equal(edgeFrom(cut, 100, 1), 400);
  assert.equal(edgeFrom(cut, 100, -1), 0);
  assert.equal(edgeFrom(cut, 400, 1), 400);
});

test('the frame: shapes, sizes, fits, the clock', () => {
  assert.deepEqual([sizeOf('16:9', '1080p'), sizeOf('9:16', '720p'), sizeOf('1:1', '720p')], [[1920, 1080], [720, 1280], [720, 720]]);
  assert.deepEqual(framed(720, 1280, 1280, 720, 'whole'), { x: 437.5, y: 0, w: 405, h: 720 });
  const f = framed(720, 1280, 1280, 720, 'fill');
  assert.ok(f.x === 0 && f.w === 1280 && f.y < 0 && f.h > 720);
  assert.equal(clock(61 * FPS + 7), '1:01.07');
});

test('the longest cut holds', () => {
  let cut = addMedia(kit(), { name: 'long.mp3', kind: 'audio', len: MAX_LEN * 2, w: 0, h: 0, sound: true }).cut;
  ({ cut } = addClip(cut, 'm5', 0));
  assert.equal(lengthOf(cut), MAX_LEN);
  assert.equal(addClip(cut, 'm2', 0, 'a1').id, '', 'nothing pushed past it');
  assert.equal(copyClip(cut, 'c1').id, '');
});

test('read back: what is sound in it kept, the rest left out', () => {
  let cut = kit();
  ({ cut } = addClip(cut, 'm1', 0));
  ({ cut } = addClip(cut, 'm2', 30));
  assert.deepEqual(cleanCut(JSON.parse(JSON.stringify(cut))), { ...cut, clips: cut.clips });
  for (const bad of [null, 4, 'x', {}, { v: 2 }, { v: 1, media: [], channels: [], clips: 0 }]) assert.equal(cleanCut(bad), null);
  const odd = cleanCut({
    v: 1, name: 5, shape: '4:3',
    media: [{ ...cut.media[0], name: '<b>' }, { id: 'm1', kind: 'video', len: 5 }, { id: '../x', kind: 'video', len: 5 }, { id: 'm9', kind: 'audio', len: NaN }],
    channels: [{ id: 'v1', kind: 'video', vol: Infinity }, { id: 'v1', kind: 'audio' }, null],
    clips: [{ id: 'c1', ch: 'v1', media: 'm1', at: -5, from: 200, len: 9999, vol: -3 }, { id: 'c2', ch: 'v1', media: 'm1', at: 50, from: 0, len: 10 }, { id: 'c3', ch: 'zz', media: 'm1' }, null],
  })!;
  assert.deepEqual([odd.shape, odd.media.length, odd.channels.map((c) => c.kind)], ['16:9', 1, ['video', 'audio']]);
  assert.deepEqual(clipOf(odd, 'c1'), { id: 'c1', ch: 'v1', media: 'm1', at: 0, from: 200, len: 100, vol: 0, mute: false, fit: 'whole' });
  apart(odd);
  assert.equal(odd.clips.length, 2);
});

test('what of a decoded piece is heard, and when', () => {
  // a clip at 2 s, from 1 s into its file, 3 s long
  const c = { ...addClip(kit(), 'm1', 60).cut.clips[0], from: 30, len: 90 };
  assert.deepEqual(pieceOf(c, 0, 0.5), null);
  assert.deepEqual(pieceOf(c, 0.75, 0.5), { when: 2, offset: 0.25, dur: 0.25 });
  assert.deepEqual(pieceOf(c, 2, 0.5), { when: 3, offset: 0, dur: 0.5 });
  assert.deepEqual(pieceOf(c, 3.75, 0.5), { when: 4.75, offset: 0, dur: 0.25 });
  assert.equal(pieceOf(c, 4, 1), null);
  // played from 3.25 s: the piece picked up part way
  assert.deepEqual(pieceOf(c, 2, 0.5, 3.25), { when: 3.25, offset: 0.25, dur: 0.25 });
  // end to end pieces cover the clip once
  let t = 2;
  for (let ts = 0; ts < 6; ts += 0.128) {
    const p = pieceOf(c, ts, 0.128);
    if (!p) continue;
    assert.ok(Math.abs(p.when - t) < 1e-9);
    t += p.dur;
  }
  assert.ok(Math.abs(t - 5) < 1e-9);
});

test('the limiter leaves quiet sound be and never passes full', () => {
  for (const x of [0, 0.3, -0.9]) assert.equal(limit(x), x);
  let last = -2;
  for (let x = -8; x <= 8; x += 0.05) {
    const y = limit(x);
    assert.ok(Math.abs(y) <= 1 && y >= last - 1e-12);
    last = y;
  }
  const curve = limitCurve();
  assert.equal(curve[(curve.length - 1) / 2], 0);
  assert.ok(Math.abs(curve[Math.round(((0.5 / SHAPE_IN + 1) / 2) * (curve.length - 1))] - 0.5) < 1e-3);
  const peaks = new Uint8Array(PEAKS);
  addPeaks(peaks, Float32Array.from({ length: 480 }, (_, i) => (i === 5 ? -0.5 : 0)), 48000, 0.5);
  assert.equal(peaks[25], 128);
  assert.equal(peaks.reduce((a, b) => a + b), 128);
});

test('a project file opens as it was saved, media and all; anything else is refused', async () => {
  let cut = kit();
  ({ cut } = addClip(cut, 'm1', 0));
  ({ cut } = addClip(cut, 'm2', 30));
  const files = new Map([['m1', new Blob([Uint8Array.of(1, 2, 3)], { type: 'video/mp4' })], ['m2', new Blob(['song'], { type: 'audio/mpeg' })]]);
  const b = packProject(cut, files);
  const back = (await openProject(b))!;
  assert.deepEqual(back.cut.clips, cut.clips);
  assert.deepEqual(back.cut.media.map((m) => m.id), ['m1', 'm2'], 'the files it has');
  assert.deepEqual([...new Uint8Array(await back.files.get('m1')!.arrayBuffer())], [1, 2, 3]);
  assert.equal(await back.files.get('m2')!.text(), 'song');
  assert.equal(back.files.get('m1')!.type, 'video/mp4');
  for (const bad of [new Blob([]), new Blob(['hello there, not one']), b.slice(0, 30), b.slice(0, b.size - 1), new Blob(['S7CUT001', Uint8Array.of(255, 255, 255, 255), '{}'])]) assert.equal(await openProject(bad), null);
  assert.equal(fileName('  My "Big" Cut! ', '.mp4'), 'my-big-cut.mp4');
  assert.equal(fileName('***', '.mp4'), 'my-cut.mp4');
});
