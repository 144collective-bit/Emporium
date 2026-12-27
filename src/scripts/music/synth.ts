/*
 * The synthesiser the city's own music is played on (docs/editor-plan.md Phase 4): every sound worked out here, sample
 * by sample, from a list of notes. No recordings, nobody else's music. DOM-free and the same every time, so a track is
 * tested as numbers and sounds alike in every browser. `play()` is a generator: it hands back how far it's got (0 to 1)
 * every few hundredths of a second, so whoever's asking can let the page breathe.
 */

/** A note: when (s), how long it's held, on what, how high (MIDI: 69 is A at 440) and how loud. `pan`: -1 left, 1 right */
export interface Note {
  at: number;
  len: number;
  on: Voice;
  key: number;
  gain: number;
  pan: number;
}

/** A keyboard sound: waves, a low pass that closes, a shape in time */
interface Patch {
  wave: 'saw' | 'square' | 'tri' | 'sine';
  /** How many waves, how far apart (semitones), and how wide they're spread */
  n: number;
  detune: number;
  width: number;
  /** An octave-down sine under it */
  sub: number;
  /** The low pass: where it opens to and settles at (Hz), how fast (s), its edge (more is sharper) */
  open: number;
  shut: number;
  fall: number;
  q: number;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  /** Pushed till it growls */
  drive: number;
  /** How much goes to the room, and to the echo */
  room: number;
  echo: number;
  gain: number;
}
const patch = (p: Partial<Patch>): Patch => ({ wave: 'saw', n: 1, detune: 0, width: 0, sub: 0, open: 6000, shut: 6000, fall: 0.2, q: 0.8, attack: 0.004, decay: 0.2, sustain: 0.7, release: 0.12, drive: 0, room: 0.1, echo: 0, gain: 0.3, ...p });
const PATCHES = {
  bass: patch({ sub: 0.6, open: 1100, shut: 260, fall: 0.14, q: 1.3, decay: 0.18, sustain: 0.6, release: 0.05, room: 0, gain: 0.42 }),
  /** Two saws beating against each other, for the fast one */
  reese: patch({ n: 2, detune: 0.24, sub: 0.8, open: 700, shut: 420, fall: 0.5, q: 1, sustain: 0.95, release: 0.06, drive: 1.2, room: 0, gain: 0.34 }),
  /** The long low boom under the fight */
  low: patch({ wave: 'sine', open: 9000, shut: 9000, attack: 0.002, decay: 0.9, sustain: 0.25, release: 0.1, drive: 2.2, room: 0, gain: 0.5 }),
  grit: patch({ n: 2, detune: 0.12, width: 0.4, open: 2600, shut: 500, fall: 0.09, q: 1.6, decay: 0.12, sustain: 0.25, release: 0.05, drive: 3, room: 0.08, gain: 0.2 }),
  pluck: patch({ n: 2, detune: 0.14, width: 0.5, open: 4200, shut: 500, fall: 0.09, q: 1.5, decay: 0.16, sustain: 0.12, release: 0.12, room: 0.2, echo: 0.35, gain: 0.17 }),
  pad: patch({ n: 4, detune: 0.17, width: 0.9, open: 900, shut: 1500, fall: 0.9, attack: 0.18, decay: 0.5, sustain: 0.85, release: 0.45, room: 0.45, gain: 0.085 }),
  wide: patch({ n: 5, detune: 0.2, width: 1, open: 7000, shut: 2600, fall: 0.18, attack: 0.004, decay: 0.2, sustain: 0.55, release: 0.12, room: 0.3, echo: 0.1, gain: 0.085 }),
  lead: patch({ wave: 'square', n: 2, detune: 0.09, width: 0.35, open: 5200, shut: 2400, fall: 0.25, attack: 0.012, decay: 0.3, sustain: 0.7, release: 0.16, room: 0.25, echo: 0.4, gain: 0.12 }),
  brass: patch({ n: 4, detune: 0.13, width: 0.7, open: 700, shut: 2400, fall: 0.25, attack: 0.05, decay: 0.4, sustain: 0.85, release: 0.3, drive: 0.8, room: 0.4, gain: 0.1 }),
  bow: patch({ n: 3, detune: 0.1, width: 0.6, open: 2600, shut: 1400, fall: 0.1, attack: 0.012, decay: 0.12, sustain: 0.45, release: 0.08, room: 0.35, gain: 0.12 }),
  round: patch({ wave: 'tri', sub: 0.4, open: 700, shut: 400, fall: 0.2, attack: 0.008, decay: 0.3, sustain: 0.7, release: 0.08, room: 0, gain: 0.5 }),
} as const;
/** Struck sounds: one sine bending another */
const STRUCK = {
  keys: { ratio: 1, bend: 1.7, bendFall: 0.35, fall: 1.1, release: 0.18, room: 0.25, echo: 0.08, gain: 0.17 },
  bell: { ratio: 3.5, bend: 1.8, bendFall: 0.5, fall: 1.4, release: 0.6, room: 0.4, echo: 0.35, gain: 0.1 },
  ring: { ratio: 2.76, bend: 2.6, bendFall: 1.1, fall: 1.5, release: 1.2, room: 0.35, echo: 0, gain: 0.26 },
} as const;
const DRUMS = ['kick', 'soft', 'snare', 'rim', 'clap', 'hat', 'open', 'tom', 'crash', 'boom', 'rise'] as const;
type Drum = (typeof DRUMS)[number];
export type Voice = keyof typeof PATCHES | keyof typeof STRUCK | Drum;
export const isDrum = (v: Voice): v is Drum => (DRUMS as readonly string[]).includes(v);

const hz = (key: number) => 440 * 2 ** ((key - 69) / 12);
/** A saw and a square with their corners rounded, so they don't ring falsely up high */
const corner = (p: number, d: number) => (p < d ? (p / d) * (2 - p / d) - 1 : p > 1 - d ? ((p - 1) / d) * ((p - 1) / d + 2) + 1 : 0);
const saw = (p: number, d: number) => 2 * p - 1 - corner(p, d);
const square = (p: number, d: number) => (p < 0.5 ? 1 : -1) + corner(p, d) - corner((p + 0.5) % 1, d);

/** Where it all goes: the instruments (which dip under the kick), the drums, and what's sent to the room and the echo */
interface Mix {
  rate: number;
  n: number;
  l: Float32Array;
  r: Float32Array;
  dl: Float32Array;
  dr: Float32Array;
  room: Float32Array;
  echo: Float32Array;
  /** Hiss, the same every time */
  hiss(): number;
}
const sides = (pan: number) => [Math.cos(((pan + 1) * Math.PI) / 4) * Math.SQRT2, Math.sin(((pan + 1) * Math.PI) / 4) * Math.SQRT2] as const;

function playPatch(m: Mix, note: Note, p: Patch) {
  const { rate } = m;
  const from = Math.round(note.at * rate);
  const held = Math.round(note.len * rate);
  const release = Math.round(p.release * rate);
  const to = Math.min(m.n, from + held + release);
  const f = hz(note.key);
  const [gl, gr] = sides(note.pan);
  const dt = new Float64Array(p.n);
  const ph = new Float64Array(p.n);
  const [wl, wr] = [new Float64Array(p.n), new Float64Array(p.n)];
  for (let i = 0; i < p.n; i++) {
    const s = p.n > 1 ? (i / (p.n - 1)) * 2 - 1 : 0;
    dt[i] = (f * 2 ** ((s * p.detune) / 12)) / rate;
    ph[i] = (i * 0.37 + note.key * 0.13) % 1;
    // (every other one to the other side)
    const [a, b] = sides((i % 2 ? -1 : 1) * Math.abs(s) * p.width);
    wl[i] = a / Math.sqrt(p.n);
    wr[i] = b / Math.sqrt(p.n);
  }
  const sub = f / 2 / rate;
  let sp = 0;
  let [l1, l2, r1, r2] = [0, 0, 0, 0];
  let [a1, a2, a3] = [0, 0, 0];
  const attack = Math.max(1, p.attack * rate);
  const decay = Math.exp(-1 / (p.decay * rate));
  const k = 1 / p.q;
  const push = 1 + p.drive;
  let body = 1;
  for (let i = from, t = 0; i < to; i++, t++) {
    if (t % 32 === 0) {
      const c = Math.min(rate * 0.42, p.shut + (p.open - p.shut) * Math.exp(-t / (p.fall * rate)));
      const g = Math.tan((Math.PI * c) / rate);
      a1 = 1 / (1 + g * (g + k));
      a2 = g * a1;
      a3 = g * a2;
    }
    let [x, y] = [0, 0];
    for (let v = 0; v < p.n; v++) {
      const q = (ph[v] += dt[v]) >= 1 ? (ph[v] -= 1) : ph[v];
      const w = p.wave === 'saw' ? saw(q, dt[v]) : p.wave === 'square' ? 0.7 * square(q, dt[v]) : p.wave === 'tri' ? 1 - 4 * Math.abs(q - 0.5) : Math.sin(2 * Math.PI * q);
      x += w * wl[v];
      y += w * wr[v];
    }
    let v3 = x - l2;
    let v1 = a1 * l1 + a2 * v3;
    let v2 = l2 + a2 * l1 + a3 * v3;
    l1 = 2 * v1 - l1;
    l2 = 2 * v2 - l2;
    x = v2;
    v3 = y - r2;
    v1 = a1 * r1 + a2 * v3;
    v2 = r2 + a2 * r1 + a3 * v3;
    r1 = 2 * v1 - r1;
    r2 = 2 * v2 - r2;
    y = v2;
    if (p.sub) {
      sp += sub;
      const s = Math.sin(2 * Math.PI * sp) * p.sub;
      x += s;
      y += s;
    }
    if (p.drive) {
      x = Math.tanh(x * push) / Math.sqrt(push);
      y = Math.tanh(y * push) / Math.sqrt(push);
    }
    if (t >= attack) body = p.sustain + (body - p.sustain) * decay;
    const off = t < held ? 1 : (1 - (t - held) / release) ** 2;
    const e = (t < attack ? t / attack : body) * off * note.gain * p.gain;
    x *= e * gl;
    y *= e * gr;
    m.l[i] += x;
    m.r[i] += y;
    m.room[i] += (x + y) * 0.5 * p.room;
    m.echo[i] += (x + y) * 0.5 * p.echo;
  }
}
function playStruck(m: Mix, note: Note, p: (typeof STRUCK)[keyof typeof STRUCK]) {
  const { rate } = m;
  const from = Math.round(note.at * rate);
  const held = Math.round(note.len * rate);
  const release = Math.round(p.release * rate);
  const to = Math.min(m.n, from + held + release);
  const w = (2 * Math.PI * hz(note.key)) / rate;
  const [gl, gr] = sides(note.pan);
  // (higher ones die away sooner, as they do)
  const fall = p.fall * 2 ** ((60 - note.key) / 24);
  for (let i = from, t = 0; i < to; i++, t++) {
    const s = t / rate;
    const e = Math.min(1, t / (0.002 * rate)) * Math.exp(-s / fall) * (t < held ? 1 : (1 - (t - held) / release) ** 2) * note.gain * p.gain;
    const v = Math.sin(w * t + p.bend * note.gain * Math.exp(-s / p.bendFall) * Math.sin(w * p.ratio * t)) * e;
    m.l[i] += v * gl;
    m.r[i] += v * gr;
    m.room[i] += v * p.room;
    m.echo[i] += v * p.echo;
  }
}
function playDrum(m: Mix, note: Note, on: Drum) {
  const { rate } = m;
  const from = Math.round(note.at * rate);
  const [gl, gr] = sides(note.pan);
  const long = { kick: 0.4, soft: 0.35, snare: 0.32, rim: 0.12, clap: 0.35, hat: 0.07, open: 0.32, tom: 0.45, crash: 2.4, boom: 2.2, rise: note.len }[on];
  const to = Math.min(m.n, from + Math.round(long * rate));
  let ph = 0;
  let low = 0;
  let band = 0;
  const room = { kick: 0, soft: 0, snare: 0.2, rim: 0.2, clap: 0.3, hat: 0.03, open: 0.08, tom: 0.25, crash: 0.25, boom: 0.35, rise: 0.3 }[on];
  /** A pass that lets through what's round `f` */
  const near = (x: number, f: number, q: number) => {
    const g = 2 * Math.sin((Math.PI * Math.min(f, rate * 0.16)) / rate);
    low += g * band;
    band += g * (x - low - q * band);
    return band;
  };
  let was = 0;
  for (let i = from, t = 0; i < to; i++, t++) {
    const s = t / rate;
    let v = 0;
    if (on === 'kick' || on === 'soft') {
      ph += (on === 'kick' ? 47 + 170 * Math.exp(-s * 32) : 50 + 70 * Math.exp(-s * 26)) / rate;
      v = Math.sin(2 * Math.PI * ph) * Math.exp(-s * (on === 'kick' ? 9 : 12)) * (on === 'kick' ? 0.95 : 0.7) + (on === 'kick' && t < rate * 0.004 ? m.hiss() * 0.25 : 0);
    } else if (on === 'snare') {
      ph += (185 + 60 * Math.exp(-s * 40)) / rate;
      const h = m.hiss();
      v = 0.35 * Math.sin(2 * Math.PI * ph) * Math.exp(-s * 24) + 0.42 * (h - 0.6 * was) * Math.exp(-s * 17);
      was = h;
    } else if (on === 'rim') v = near(m.hiss(), 1700, 0.18) * Math.exp(-s * 55) * 0.5;
    else if (on === 'clap') {
      // (a few hands, not quite together)
      const hand = s < 0.03 ? Math.exp(-(s % 0.01) * 220) : Math.exp(-(s - 0.03) * 18);
      v = near(m.hiss(), 1300, 0.5) * hand * 0.62;
    } else if (on === 'hat' || on === 'open') {
      const h = m.hiss();
      v = (h - was) * 0.13 * Math.exp(-s * (on === 'hat' ? 70 : 13));
      was = h;
    } else if (on === 'tom') {
      ph += (hz(note.key) * (1 + 0.7 * Math.exp(-s * 22))) / rate;
      v = Math.sin(2 * Math.PI * ph) * Math.exp(-s * 8) * 0.7;
    } else if (on === 'crash') {
      const h = m.hiss();
      v = (h - 0.85 * was) * 0.15 * Math.exp(-s * 2.2);
      was = h;
    } else if (on === 'boom') {
      ph += (34 + 46 * Math.exp(-s * 6)) / rate;
      v = Math.tanh(1.8 * Math.sin(2 * Math.PI * ph)) * Math.exp(-s * 2.1) * 0.75 + near(m.hiss(), 240, 0.8) * Math.exp(-s * 7) * 0.35;
    } else {
      // (a rush of air, climbing to where it stops)
      const p = s / Math.max(0.01, note.len);
      v = near(m.hiss(), 300 + 6500 * p * p, 0.35) * p * p * 0.3;
    }
    v *= note.gain * Math.min(1, (to - i) / (0.004 * rate));
    m.dl[i] += v * gl;
    m.dr[i] += v * gr;
    m.room[i] += v * room;
  }
}

export interface Played {
  rate: number;
  l: Float32Array;
  r: Float32Array;
}
/** How far the instruments dip as the kick lands, and how fast they're back (s) */
const DIP = { by: 0.5, back: 0.11 };
/** How loud a track is on the whole, and the most any of it is */
const LOUD = 0.15;
const PEAK = 0.82;
/** Everything above `from` (Hz) lifted, the instruments more than the drums, so it's clear on a phone's speaker */
const LIFT = { from: 900, notes: 1.7, drums: 0.45 };
const STEP = 24;

/** A list of notes played: `secs` long, silent by its end. `beat`: how long a beat is (s), for the echo */
export function* play(notes: readonly Note[], secs: number, beat: number, rate = 44100): Generator<number, Played, void> {
  const n = Math.round(secs * rate);
  const arr = () => new Float32Array(n);
  let seed = 20260;
  const m: Mix = { rate, n, l: arr(), r: arr(), dl: arr(), dr: arr(), room: arr(), echo: arr(), hiss: () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1 };
  let done = 0;
  for (const note of notes) {
    if (note.at >= 0 && note.at < secs) {
      if (isDrum(note.on)) playDrum(m, note, note.on);
      else if (note.on in STRUCK) playStruck(m, note, STRUCK[note.on as keyof typeof STRUCK]);
      else playPatch(m, note, PATCHES[note.on as keyof typeof PATCHES]);
    }
    if (++done % STEP === 0) yield (done / notes.length) * 0.8;
  }
  // The dip under each kick
  const dip = arr().fill(1);
  const back = Math.round(DIP.back * 5 * rate);
  for (const k of notes) {
    if (k.on !== 'kick') continue;
    const from = Math.round(k.at * rate);
    for (let t = 0; t < back && from + t < n; t++) dip[from + t] = Math.min(dip[from + t], 1 - DIP.by * k.gain * Math.min(1, t / (0.004 * rate)) * Math.exp(-t / (DIP.back * rate)));
  }
  yield 0.84;
  // The echo: three quarters of a beat, side to side
  const gap = Math.round(beat * 0.75 * rate);
  const [el, er] = [arr(), arr()];
  for (let i = gap; i < n; i++) {
    el[i] = m.echo[i - gap] + er[i - gap] * 0.42;
    er[i] = el[i - gap] * 0.42;
  }
  yield 0.88;
  // The room: combs and all-passes (Schroeder's), a little different each side
  const wet = (spread: number) => {
    const out = arr();
    for (const c of [1557, 1617, 1491, 1422]) {
      const len = Math.round(((c + spread) * rate) / 44100);
      const buf = new Float32Array(len);
      let [at, damp] = [0, 0];
      for (let i = 0; i < n; i++) {
        const y = buf[at];
        damp = y * 0.72 + damp * 0.28;
        buf[at] = m.room[i] + damp * 0.82;
        at = at + 1 === len ? 0 : at + 1;
        out[i] += y * 0.25;
      }
    }
    for (const a of [225, 556]) {
      const len = Math.round(((a + spread) * rate) / 44100);
      const buf = new Float32Array(len);
      let at = 0;
      for (let i = 0; i < n; i++) {
        const y = buf[at];
        buf[at] = out[i] + y * 0.5;
        out[i] = y - out[i] * 0.5;
        at = at + 1 === len ? 0 : at + 1;
      }
    }
    return out;
  };
  const wl = wet(0);
  yield 0.92;
  const wr = wet(23);
  yield 0.96;
  // All of it together: anything too low to hear taken off, brought to one loudness, and its peaks rounded
  let sum = 0;
  for (const [out, dry, drum, room, echo] of [[m.l, m.l, m.dl, wl, el], [m.r, m.r, m.dr, wr, er]]) {
    let [x1, y1, a, b] = [0, 0, 0, 0];
    const under = 1 - Math.exp((-2 * Math.PI * LIFT.from) / rate);
    const keep = 1 - (2 * Math.PI * 24) / rate;
    for (let i = 0; i < n; i++) {
      const inst = (dry[i] + room[i] * 0.9 + echo[i] * 0.8) * dip[i];
      a += (inst - a) * under;
      b += (drum[i] - b) * under;
      const x = inst + (inst - a) * LIFT.notes + drum[i] + (drum[i] - b) * LIFT.drums;
      y1 = x - x1 + keep * y1;
      x1 = x;
      out[i] = y1;
      sum += y1 * y1;
    }
  }
  const up = LOUD / Math.max(1e-6, Math.sqrt(sum / (2 * n)));
  // (the last of it let down to nothing, so it never stops dead)
  const tail = Math.min(n, Math.round(0.6 * rate));
  for (const out of [m.l, m.r])
    for (let i = 0; i < n; i++) {
      const x = out[i] * up;
      const a = Math.abs(x);
      out[i] = (a < 0.6 ? x : Math.sign(x) * (0.6 + (PEAK - 0.6) * Math.tanh((a - 0.6) / (PEAK - 0.6)))) * Math.min(1, (n - 1 - i) / tail);
    }
  // (the very top eased, so nothing between two samples goes past full once it's played)
  for (const out of [m.l, m.r]) {
    let was = 0;
    for (let i = 0; i < n - 1; i++) {
      const x = out[i];
      out[i] = x * 0.7 + (was + out[i + 1]) * 0.15;
      was = x;
    }
  }
  return { rate, l: m.l, r: m.r };
}

/** Played, as a WAV file's bytes (16 bits, both sides) */
export function wavOf(p: Played): Uint8Array<ArrayBuffer> {
  const n = p.l.length;
  const out = new Uint8Array(44 + n * 4);
  const v = new DataView(out.buffer);
  const text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  v.setUint32(4, 36 + n * 4, true);
  text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 2, true);
  v.setUint32(24, p.rate, true);
  v.setUint32(28, p.rate * 4, true);
  v.setUint16(32, 4, true);
  v.setUint16(34, 16, true);
  text(36, 'data');
  v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) {
    v.setInt16(44 + i * 4, Math.round(p.l[i] * 32767), true);
    v.setInt16(46 + i * 4, Math.round(p.r[i] * 32767), true);
  }
  return out;
}
