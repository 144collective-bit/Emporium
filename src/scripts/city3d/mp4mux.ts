/**
 * An MP4 for posting (docs/film-plan.md Phase 3d): one H.264 video track, the encoder's frames (WebCodecs'
 * `EncodedVideoChunk`s in AVC form, each a frame's NAL units with their lengths) put into the file whole, the index
 * (`moov`) before the pictures (`mdat`) so a site can start playing it before it's all in ("faststart", as X and
 * Telegram want). No sound: the city's own stays off.
 *
 * DOM-free: it takes bytes and gives bytes. The boxes are ISO/IEC 14496-12's, the sample entry 14496-15's (`avc1` with
 * the encoder's `avcC`, `decoderConfig.description`).
 */

/** A frame as the encoder gave it: its bytes, whether a key frame, its time (microseconds, as WebCodecs') */
export interface Mp4Sample {
  data: Uint8Array;
  key: boolean;
  /** When it's shown (µs from the start) */
  time: number;
}

export interface Mp4Track {
  width: number;
  height: number;
  /** Frames a second */
  fps: number;
  /** The encoder's `decoderConfig.description`: the avcC record (its SPS and PPS) */
  avcC: Uint8Array;
}

const enc = new TextEncoder();

/** A box: its size, its four letters, what's in it */
function box(type: string, ...parts: Uint8Array[]): Uint8Array {
  const n = 8 + parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(n);
  new DataView(out.buffer).setUint32(0, n);
  out.set(enc.encode(type), 4);
  let at = 8;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
/** A full box: a box with its version and flags first */
const full = (type: string, version: number, flags: number, ...parts: Uint8Array[]) => box(type, u8(version), u24(flags), ...parts);

const u8 = (v: number) => Uint8Array.of(v & 0xff);
const u16 = (v: number) => Uint8Array.of((v >>> 8) & 0xff, v & 0xff);
const u24 = (v: number) => Uint8Array.of((v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
function u32(v: number) {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, v >>> 0);
  return b;
}
const i32 = (v: number) => u32(v | 0);
const zeros = (n: number) => new Uint8Array(n);
const cat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};
/** The unit matrix (16.16 and 2.30 fixed point), as every track and the movie have it */
const MATRIX = cat(u32(0x10000), u32(0), u32(0), u32(0), u32(0x10000), u32(0), u32(0), u32(0), u32(0x40000000));

/** The movie's clock (ticks a second) */
const MOVIE_SCALE = 1000;

/**
 * The file. The frames in the order the encoder gave them (their decoding order); their times give each its place
 * on the screen (`ctts` and an edit only where the encoder put any out of order).
 */
export function mp4(track: Mp4Track, samples: readonly Mp4Sample[]): Uint8Array {
  const { width, height, fps } = track;
  // (the track's clock: a whole number of ticks a frame)
  const scale = Math.round(fps * 1000);
  const tick = 1000;
  const n = samples.length;
  const mediaDur = n * tick;
  const movieDur = Math.round((n / fps) * MOVIE_SCALE);
  // (each frame's time on the track's clock against its decoding slot: an offset where the encoder reordered any)
  const pts = samples.map((s) => Math.round((s.time / 1e6) * scale));
  const offs = pts.map((p, i) => p - (pts[0] ?? 0) - i * tick);
  const least = Math.min(0, ...offs);
  const reordered = offs.some((o) => o !== 0);

  const ftyp = box('ftyp', enc.encode('isom'), u32(0x200), enc.encode('isom'), enc.encode('iso2'), enc.encode('avc1'), enc.encode('mp41'));

  const mvhd = full('mvhd', 0, 0, u32(0), u32(0), u32(MOVIE_SCALE), u32(movieDur), u32(0x10000), u16(0x100), zeros(10), MATRIX, zeros(24), u32(2));
  const tkhd = full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(movieDur), zeros(8), u16(0), u16(0), u16(0), u16(0), MATRIX, u32(width * 0x10000), u32(height * 0x10000));
  // (an edit putting its first frame at the start, where the encoder's reordering held it back)
  const edts = reordered ? box('edts', full('elst', 0, 0, u32(1), u32(movieDur), i32(-least), u16(1), u16(0))) : new Uint8Array(0);
  const mdhd = full('mdhd', 0, 0, u32(0), u32(0), u32(scale), u32(mediaDur), u16(0x55c4 /* 'und' */), u16(0));
  const hdlr = full('hdlr', 0, 0, u32(0), enc.encode('vide'), zeros(12), enc.encode('Video\0'));
  const vmhd = full('vmhd', 0, 1, zeros(8));
  const dinf = box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1)));
  const avc1 = box(
    'avc1',
    zeros(6),
    u16(1),
    zeros(16),
    u16(width),
    u16(height),
    u32(0x480000),
    u32(0x480000),
    u32(0),
    u16(1),
    zeros(32),
    u16(0x18),
    u16(0xffff),
    box('avcC', track.avcC),
    box('pasp', u32(1), u32(1)),
  );
  const stsd = full('stsd', 0, 0, u32(1), avc1);
  const stts = full('stts', 0, 0, u32(n ? 1 : 0), ...(n ? [u32(n), u32(tick)] : []));
  const keys = samples.map((s, i) => (s.key ? i + 1 : 0)).filter(Boolean);
  // (no stss: every frame a key frame)
  const stss = keys.length === n ? new Uint8Array(0) : full('stss', 0, 0, u32(keys.length), ...keys.map(u32));
  const ctts = reordered ? full('ctts', 0, 0, u32(n), ...offs.flatMap((o) => [u32(1), u32(o - least)])) : new Uint8Array(0);
  const stsc = full('stsc', 0, 0, u32(n ? 1 : 0), ...(n ? [u32(1), u32(n), u32(1)] : []));
  const stsz = full('stsz', 0, 0, u32(0), u32(n), ...samples.map((s) => u32(s.data.length)));
  // (the pictures are one chunk, right after the index: where it starts is known once the index is laid, its size
  // fixed whatever the number, so it's laid with a stand-in and then put right)
  const stco = (at: number) => full('stco', 0, 0, u32(n ? 1 : 0), ...(n ? [u32(at)] : []));
  const moov = (at: number) =>
    box('moov', mvhd, box('trak', tkhd, edts, box('mdia', mdhd, hdlr, box('minf', vmhd, dinf, box('stbl', stsd, stts, stss, ctts, stsc, stsz, stco(at))))));
  const head = ftyp.length + moov(0).length;
  const payload = samples.reduce((s, x) => s + x.data.length, 0);
  // (an mdat's size in 32 bits: a film for posting is far under 4 GB)
  const mdatHead = cat(u32(8 + payload), enc.encode('mdat'));
  const out = new Uint8Array(head + 8 + payload);
  out.set(ftyp, 0);
  out.set(moov(head + 8), ftyp.length);
  out.set(mdatHead, head);
  let at = head + 8;
  for (const s of samples) {
    out.set(s.data, at);
    at += s.data.length;
  }
  return out;
}

/** The boxes in some bytes (their four letters, where they start and end): for the tests and a quick look */
export function boxesIn(b: Uint8Array, from = 0, to = b.length): { type: string; start: number; end: number }[] {
  const out: { type: string; start: number; end: number }[] = [];
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let at = from;
  while (at + 8 <= to) {
    const size = dv.getUint32(at);
    if (size < 8 || at + size > to) break;
    out.push({ type: String.fromCharCode(...b.subarray(at + 4, at + 8)), start: at, end: at + size });
    at += size;
  }
  return out;
}
