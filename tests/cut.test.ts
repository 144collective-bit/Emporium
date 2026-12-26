// The video editor's rules (docs/editor-plan.md): the cut, the sound, the project file
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanLook, LOOK_KEYS, lookOf, moveIn, presetOf, PRESETS, shakeAt, washIn, type Preset } from '../src/scripts/editor/effects';
import { addMusic, beatsIn, beatsOn, joinAs, JOINS, lookAll, picturesEnd, type JoinKind } from '../src/scripts/editor/cut';
import { addChannel, addClip, addMedia, addTitle, channelName, cleanCut, clipOf, clipsOn, clock, closeGaps, copyClip, dropChannel, dropMedia, DUCK, edgeFrom, end, FPS, framed, JOIN, joinAll, joinOf, lengthOf, MAX_CHANNELS, MAX_LEN, mediaOf, moveClip, nameOf, newCut, picturesAt, removeClip, setChannel, setClip, sizeOf, snap, soundsIn, spanOf, splitClip, splitSound, STILL, TITLE_LEN, trimClip, type Cut } from '../src/scripts/editor/cut';
import { addPeaks, levelsFrom, limit, limitCurve, PEAKS, pieceOf, SHAPE_IN } from '../src/scripts/editor/mix';
import { cleanTitle, layTitle, newTitle } from '../src/scripts/editor/title';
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
/** The frame of its file that's shown, back channel first */
const shown = (cut: Cut, f: number) => picturesAt(cut, f)[0].parts[0].frame;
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
  assert.equal(shown(t, 200), shown(cut, 200));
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
  for (const f of [30, 129, 130, 329]) assert.equal(shown(s.cut, f), shown(cut, f), 'the same picture throughout');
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
  assert.deepEqual(picturesAt(cut, 10).map((p) => p.parts[0].clip.ch), ['v1', 'v2'], 'back to front');
  assert.deepEqual(picturesAt(setChannel(cut, 'v2', { hide: true }), 10).map((p) => p.parts[0].clip.ch), ['v1']);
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
  assert.deepEqual(clipOf(odd, 'c1'), { id: 'c1', ch: 'v1', media: 'm1', at: 0, from: 200, len: 100, vol: 0, mute: false, fit: 'whole', fadeIn: 0, fadeOut: 0, join: null, title: null, look: null, beats: false });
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

/** Two clips that touch: the video's first 5 s, then the silent one's middle 3 s */
function pair(kind: JoinKind | null, len = 20): Cut {
  let cut = trimClip(addClip(kit(), 'm1', 0).cut, 'c1', 'end', 150);
  cut = addClip(cut, 'm1', 150).cut;
  cut = trimClip(trimClip(cut, 'c2', 'start', 180), 'c2', 'end', 270);
  cut = moveClip(cut, 'c2', 150);
  return setClip(cut, 'c2', { join: kind && { kind, len } });
}
const near = (a: number, b: number, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);

test('a fade: from nothing to all of it, and back', () => {
  const cut = setClip(addClip(kit(), 'm1', 30).cut, 'c1', { fadeIn: 10, fadeOut: 20 });
  const k = (f: number) => picturesAt(cut, f)[0].parts[0].k;
  near(k(30), 0.05);
  near(k(39), 0.95);
  assert.equal(k(40), 1);
  assert.equal(k(309), 1);
  near(k(329), 0.025);
  const [s] = soundsIn(cut);
  assert.deepEqual([s.points[0], s.points[s.points.length - 1]], [[30, 0], [330, 0]]);
  near(s.points.find((p) => p[0] === 36)![1], 0.6);
  // (longer than the clip has room for: it only never gets all the way)
  const short = setClip(trimClip(cut, 'c1', 'end', 40), 'c1', { fadeIn: 10, fadeOut: 10 });
  assert.ok(Math.max(...soundsIn(short)[0].points.map((p) => p[1])) < 0.6);
  assert.equal(clipOf(setClip(cut, 'c1', { fadeIn: 1e9, fadeOut: -4 }), 'c1')!.fadeOut, 0);
  // split: the start's fade stays with the start, the end's with the end
  const two = splitClip(cut, 'c1', 100);
  assert.deepEqual(two.cut.clips.map((c) => [c.fadeIn, c.fadeOut]), [[10, 0], [0, 20]]);
});

test('a crossfade: both clips on across the cut, running on into their files, nothing moved', () => {
  const cut = pair('cross');
  assert.equal(lengthOf(cut), lengthOf(pair(null)));
  assert.deepEqual(spanOf(cut, clipOf(cut, 'c1')!), [0, 160]);
  assert.deepEqual(spanOf(cut, clipOf(cut, 'c2')!), [140, 240]);
  assert.equal(picturesAt(cut, 139)[0].parts.length, 1);
  let last = 0;
  for (let f = 140; f < 160; f++) {
    const [l] = picturesAt(cut, f);
    assert.deepEqual(l.parts.map((p) => p.clip.id), ['c1', 'c2']);
    near(l.parts[0].k + l.parts[1].k, 1);
    assert.ok(l.parts[1].k > last);
    last = l.parts[1].k;
    assert.deepEqual(l.parts.map((p) => p.frame), [f, 30 + f - 150], 'each at its own frame');
  }
  assert.deepEqual(picturesAt(cut, 160)[0].parts.map((p) => [p.clip.id, p.k]), [['c2', 1]]);
  // the sound runs on with it, as loud together as either alone
  const [a, b] = soundsIn(cut);
  assert.deepEqual([a.clip.at, a.clip.len, b.clip.at, b.clip.from, b.clip.len], [0, 160, 140, 20, 100]);
  for (const f of [144, 150, 156]) near(a.points.find((p) => p[0] === f)![1] ** 2 + b.points.find((p) => p[0] === f)![1] ** 2, 1);
  // a file with no more to give holds its last frame, and is heard only as far as it goes
  let end_ = addClip(addClip(kit(), 'm1', 0).cut, 'm1', 300).cut;
  end_ = setClip(end_, 'c2', { join: { kind: 'cross', len: 20 } });
  assert.deepEqual(picturesAt(end_, 305)[0].parts.map((p) => p.frame), [299, 5]);
  assert.deepEqual(picturesAt(end_, 295)[0].parts.map((p) => p.frame), [295, 0]);
  assert.deepEqual(soundsIn(end_).map((s) => [s.clip.at, s.clip.from, s.clip.len]), [[0, 0, 300], [300, 0, 300]]);
});

test('a dip: down to the colour at the cut, and up out of it', () => {
  const cut = pair('white');
  const at = (f: number) => picturesAt(cut, f)[0];
  near(at(140).wash!.k, 0.05);
  near(at(149).wash!.k, 0.95);
  assert.deepEqual([at(149).parts[0].clip.id, at(150).parts[0].clip.id, at(150).wash!.white], ['c1', 'c2', true]);
  assert.equal(at(160).wash, null);
  const [a, b] = soundsIn(cut);
  assert.deepEqual([a.points[a.points.length - 1], b.points[0]], [[150, 0], [150, 0]]);
  assert.equal(picturesAt(pair('black'), 150)[0].wash!.white, false);
});

test('a join only where two clips touch, never past either one\'s middle', () => {
  const cut = pair('cross', 60);
  assert.equal(joinOf(moveClip(cut, 'c2', 200), clipOf(moveClip(cut, 'c2', 200), 'c2')!), null, 'a gap: cut straight');
  assert.equal(joinOf(cut, clipOf(cut, 'c2')!)!.half, 30);
  const tiny = trimClip(cut, 'c2', 'end', 162);
  assert.equal(joinOf(tiny, clipOf(tiny, 'c2')!)!.half, 6);
  assert.equal(clipOf(setClip(cut, 'c2', { join: { kind: 'white', len: 1 } }), 'c2')!.join!.len, JOIN.min, 'no quicker flash');
  const all = joinAll(copyClip(pair(null), 'c2').cut, 'v1', 'black');
  assert.deepEqual(clipsOn(all, 'v1').map((c) => c.join?.kind ?? null), [null, 'black', 'black']);
  assert.ok(clipsOn(joinAll(all, 'v1', null), 'v1').every((c) => !c.join));
  // dips on every cut of a fast run: never more than three flashes in a second
  let fast = kit();
  for (let i = 0; i < 40; i++) {
    const at = lengthOf(fast);
    const r = addClip(fast, 'm1', at, 'v1');
    fast = trimClip(r.cut, r.id, 'end', at + 4 + (i % 4) * 3);
  }
  fast = joinAll(fast, 'v1', 'white');
  const peaks = clipsOn(fast, 'v1').filter((c) => joinOf(fast, c)).map((c) => c.at);
  assert.ok(peaks.length > 5);
  peaks.forEach((p, i) => assert.ok(i < 3 || p - peaks[i - 3] >= FPS, 'four flashes in a second'));
  // (a fade at a joined end is left to the join)
  const both = setClip(setClip(cut, 'c1', { fadeOut: 90 }), 'c2', { fadeIn: 90 });
  assert.equal(picturesAt(both, 100)[0].parts[0].k, 1);
});

test('music drops under other sound, and comes back', () => {
  let cut = addClip(kit(), 'm2', 0).cut;
  cut = trimClip(cut, 'c1', 'end', 900);
  cut = trimClip(addClip(cut, 'm1', 300).cut, 'c2', 'end', 400);
  cut = trimClip(addClip(cut, 'm1', 420).cut, 'c3', 'end', 500);
  const level = (c: Cut, f: number) => {
    const p = levelsFrom(soundsIn(c).find((s) => s.clip.id === 'c1')!.points, f / FPS);
    return p[0].level;
  };
  assert.equal(level(cut, 350), 1, 'only when asked');
  cut = setChannel(cut, 'a1', { duck: true });
  assert.equal(level(cut, 200), 1);
  near(level(cut, 300), DUCK.to);
  near(level(cut, 410), DUCK.to, 1e-6);
  near(level(cut, 294), (1 + DUCK.to) / 2);
  assert.equal(level(cut, 600), 1);
  assert.equal(level(setChannel(cut, 'v1', { mute: true }), 350), 1, 'nothing heard: nothing to drop under');
  assert.ok(soundsIn(cut).filter((s) => s.clip.id !== 'c1').every((s) => s.points.every((p) => p[1] === 1)));
  assert.equal(soundsIn(cut), soundsIn(cut), 'worked out once');
});

test('levels picked up part way', () => {
  const p = [[0, 0], [30, 1], [90, 1], [120, 0]] as const;
  assert.deepEqual(levelsFrom(p, 0), [{ at: 0, level: 0 }, { at: 1, level: 1 }, { at: 3, level: 1 }, { at: 4, level: 0 }]);
  assert.deepEqual(levelsFrom(p, 0.5), [{ at: 0, level: 0.5 }, { at: 0.5, level: 1 }, { at: 2.5, level: 1 }, { at: 3.5, level: 0 }]);
  assert.deepEqual(levelsFrom(p, 9), [{ at: 0, level: 0 }]);
  assert.deepEqual(levelsFrom([[30, 1], [60, 0]], 0.5), [{ at: 0.5, level: 1 }, { at: 1.5, level: 0 }]);
});

test('a title: in front of what is there, moved and trimmed like a clip, kept off sound', () => {
  const base = addClip(kit(), 'm1', 0).cut;
  const a = addTitle(base, 60);
  assert.deepEqual([clipOf(a.cut, a.id)!.ch, clipOf(a.cut, a.id)!.at, clipOf(a.cut, a.id)!.len], ['v2', 60, TITLE_LEN]);
  assert.equal(nameOf(a.cut, clipOf(a.cut, a.id)!), 'Your title');
  assert.equal(nameOf(a.cut, { ...clipOf(a.cut, a.id)!, title: { ...newTitle(), look: 'logo' } }), 'Logo');
  // V2 busy there: a channel of its own in front
  const b = addTitle(addClip(base, 'm3', 0, 'v2').cut, 60);
  assert.equal(b.cut.channels.length, 5);
  assert.equal(clipOf(b.cut, b.id)!.ch, b.cut.channels[0].id);
  assert.deepEqual(picturesAt(b.cut, 100).map((l) => l.parts[0].clip.id), ['c1', 'c2', 'c3']);
  // nothing there: on the back channel
  assert.equal(clipOf(addTitle(kit(), 0).cut, 'c1')!.ch, 'v1');
  assert.equal(clipOf(moveClip(a.cut, a.id, 0, 'a1'), a.id)!.ch, 'v2');
  assert.equal(clipOf(trimClip(a.cut, a.id, 'end', 5000), a.id)!.len, 4940);
  assert.equal(soundsIn(a.cut).length, 1);
  assert.deepEqual(cleanCut(JSON.parse(JSON.stringify(a.cut)))!.clips.find((c) => c.id === a.id), clipOf(a.cut, a.id));
  assert.equal(dropMedia(a.cut, 'm1').clips.length, 1);
  assert.deepEqual(cleanTitle({ text: 5, look: 'constructor', size: 99, colour: '#fff' }), { ...newTitle(), text: '', size: 2 });
  assert.equal(cleanTitle(null), null);
});

test("a title's words stay in the frame, in every shape", () => {
  const measure = (s: string, _f: string, px: number, sp: number) => s.length * (px * 0.5 + sp);
  for (const [w, h] of [[1280, 720], [720, 1280], [1080, 1080]])
    for (const look of ['film', 'arcade', 'plain', 'logo'] as const)
      for (const place of ['top', 'middle', 'low'] as const)
        for (const text of ['Go', 'The city that never closes its books', 'Supercalifragilisticexpialidociously long', 'Two\nlines'])
          for (const size of [0.5, 1, 2]) {
            const l = layTitle({ ...newTitle(), text, sub: 'Coming soon to Sector 7', look, place, size }, w, h, 2.4, measure);
            assert.equal(!!l.logo, look === 'logo');
            let top = l.logo ? l.logo.y + l.logo.h : -1;
            if (l.logo) assert.ok(l.logo.y >= 0 && l.logo.w <= w);
            for (const line of l.lines) {
              assert.ok(measure(line.text, '', line.px, line.spacing) <= w * 0.9, `${line.text} too wide`);
              assert.ok(line.y > top && line.y > 0 && line.y < h, `${text} ${look} ${place} ${size} off the frame`);
              top = line.y;
            }
          }
  const same = (w: number, h: number) => layTitle(newTitle(), w, h, 2, measure).lines[0].px / Math.min(w, h);
  near(same(1280, 720), same(1920, 1080));
});

test('action joins: both pictures on through a slide and a whip, side by side with no gap; cut in the middle of the rest', () => {
  for (const kind of ['slide', 'whip'] as const) {
    const cut = pair(kind);
    assert.deepEqual(spanOf(cut, clipOf(cut, 'c1')!), [0, 160]);
    let was = 0;
    for (let f = 140; f < 160; f++) {
      const [l] = picturesAt(cut, f);
      const [a, b] = l.parts.map((p) => p.move!);
      assert.deepEqual(l.parts.map((p) => [p.clip.id, p.k]), [['c1', 1], ['c2', 1]]);
      near(b.x - a.x, 1);
      assert.equal(a.blur, b.blur);
      assert.ok(a.x <= was && a.x > -1 && a.blur < 0.5, 'always the same way');
      was = a.x;
    }
    // (as loud together as either alone, as a crossfade)
    const [a, b] = soundsIn(cut);
    near(a.points.find((p) => p[0] === 150)![1] ** 2 + b.points.find((p) => p[0] === 150)![1] ** 2, 1);
  }
  for (const kind of ['zoom', 'flash', 'glitch'] as const) {
    const cut = pair(kind);
    assert.deepEqual(spanOf(cut, clipOf(cut, 'c1')!), [0, 150]);
    assert.deepEqual([149, 150].map((f) => picturesAt(cut, f)[0].parts.map((p) => p.clip.id)), [['c1'], ['c2']]);
    assert.ok(soundsIn(cut).every((s) => s.points.every((p) => p[1] === 1)), 'its sound cut straight');
  }
  // each starts and ends as the clips are without it, near enough not to jump
  for (const kind of Object.keys(JOINS)) {
    const [a, b] = [moveIn(kind, false, 0.02, 20), moveIn(kind, true, 0.98, 20)];
    for (const m of [a, b]) if (m) assert.ok(Math.abs(m.x) < 0.01 && Math.abs(m.scale - 1) < 0.01 && m.blur < 0.02 && m.zoom < 0.01 && m.glitch < 0.05, kind);
    for (const p of [0.001, 0.999]) assert.ok((washIn(kind, p)?.k ?? 0) < 0.01);
  }
  assert.ok(washIn('flash', 0.5)!.k < 1);
  // another kind: as long as that one begins, unless its length was set by hand
  const c = clipOf(pair('cross', JOINS.cross.first), 'c2')!;
  assert.equal(joinAs(c, 'flash')!.len, JOINS.flash.first);
  assert.equal(joinAs({ ...c, join: { kind: 'cross', len: 45 } }, 'whip')!.len, 45);
  assert.equal(joinAs(c, null), null);
});

test('never more than three flashes in a second, whatever is between them and on whichever channel', () => {
  let cut = newCut();
  const m = addMedia(cut, { name: 'v', kind: 'video', len: 900, w: 16, h: 9, sound: false });
  cut = m.cut;
  const kinds: JoinKind[] = ['flash', 'zoom', 'white', 'cross', 'flash', 'black', 'glitch'];
  for (const [ch, from] of [['v1', 0], ['v2', 3]] as const)
    for (let i = 0, at = from; i < 60; i++) {
      const len = 3 + ((i * 7) % 9);
      const r = addClip(cut, m.id, at, ch);
      cut = setClip(trimClip(r.cut, r.id, 'end', at + len), r.id, { join: { kind: kinds[i % 7], len: 8 } });
      at += len;
    }
  const at = [...new Set(cut.clips.filter((c) => c.join && JOINS[c.join.kind].flash && joinOf(cut, c)).map((c) => c.at))].sort((a, b) => a - b);
  assert.ok(at.length > 8, `${at.length} kept`);
  at.forEach((f, i) => assert.ok(i < 3 || f - at[i - 3] >= FPS, `four by ${f}`));
});

test('looks: within their ranges, the ready-made ones known again, on a whole channel at once', () => {
  assert.equal(cleanLook({}), null);
  assert.equal(cleanLook({ glow: 0, shake: Number.NaN }), null);
  assert.deepEqual(LOOK_KEYS.map((k) => cleanLook(Object.fromEntries(LOOK_KEYS.map((x) => [x, -9])))![k]), [-1, -1, -1, 0, 0, 0, 0, 0, 0, 0]);
  for (const p of Object.keys(PRESETS) as Preset[]) assert.equal(presetOf(lookOf(p)), p);
  assert.equal(presetOf(cleanLook({ glow: 0.33 })), '');
  const cut = lookAll(pair('whip'), 'v1', lookOf('neon'));
  assert.ok(cut.clips.every((c) => presetOf(c.look) === 'neon'));
  assert.deepEqual(cleanCut(JSON.parse(JSON.stringify(cut)))!.clips, cut.clips);
  assert.equal(presetOf(clipOf(splitClip(cut, 'c1', 60).cut, 'c1')!.look), 'neon');
  assert.equal(cleanCut({ ...cut, clips: [{ ...cut.clips[0], look: { glow: 'x' }, join: { kind: 'toString', len: 9 } }] })!.clips[0].look, null);
  // a shake never lets an edge in
  for (let f = 0; f < 400; f++) {
    const s = shakeAt(f, 1);
    assert.ok(Math.max(Math.abs(s.x), Math.abs(s.y)) + Math.abs(s.turn) <= (s.scale - 1) / 2 + 1e-9, `frame ${f}`);
  }
});

test('beats marked where the music is, and snapped to', () => {
  let cut = addClip(kit(), 'm2', 100).cut;
  cut = trimClip(cut, 'c1', 'start', 130);
  const of = (m: string) => (m === 'm2' ? [0.5, 1, 1.5, 2, 9999] : []);
  assert.deepEqual(beatsOn(cut, of), [], 'only when asked');
  cut = setClip(cut, 'c1', { beats: true });
  assert.deepEqual(beatsOn(cut, of), [130, 145, 160]);
  assert.equal(snap(cut, 147, 5, { also: beatsOn(cut, of) }), 145);
  assert.deepEqual(beatsOn(setChannel(cut, 'a1', { mute: true }), of), []);
});

test('our own music goes under it from the start, beats marked: the first clear sound channel, else one of its own, else after the rest', () => {
  let cut = addClip(kit(), 'm1', 0).cut;
  assert.equal(picturesEnd(cut), 300);
  const m = addMedia(cut, { name: 'Night Drive.wav', kind: 'audio', len: 300, w: 0, h: 0, sound: true, beat: 0.5 });
  let r = addMusic(m.cut, m.id);
  const first = clipOf(r.cut, r.id)!;
  assert.deepEqual([first.ch, first.at, first.len, first.beats], ['a1', 0, 300, true]);
  assert.equal(picturesEnd(r.cut), 300, "sound doesn't count");
  // its beats come from how it's written: twenty in ten seconds
  assert.deepEqual(beatsIn(mediaOf(r.cut, m.id))!.slice(0, 3), [0, 0.5, 1]);
  assert.equal(beatsIn(mediaOf(r.cut, m.id))!.length, 20);
  assert.equal(beatsIn(mediaOf(r.cut, 'm2')), null, "a file's are listened for");
  // more of them: a channel each, and then after what's there
  const on: string[] = [];
  for (let i = 0; i < 12; i++) {
    r = addMusic(r.cut, m.id);
    on.push(clipOf(r.cut, r.id)!.ch);
  }
  cut = r.cut;
  assert.equal(on[0], 'a2');
  assert.equal(cut.channels.filter((c) => c.kind === 'audio').length, MAX_CHANNELS);
  assert.ok(clipsOn(cut, 'a1').length > 1);
  assert.equal(clipsOn(cut, 'a1')[1].at, 300);
  // kept in a project; a beat that can't be isn't
  assert.equal(mediaOf(cleanCut(JSON.parse(JSON.stringify(cut)))!, m.id)!.beat, 0.5);
  for (const beat of [0, -1, 99, 'x', null]) assert.equal(mediaOf(cleanCut({ ...cut, media: cut.media.map((x) => ({ ...x, beat })) })!, m.id)!.beat, undefined);
});
