/*
 * Cuts the engines' recordings (docs/sound-plan.md Phase 3) into src/assets/audio, by hand:
 *   node scripts/make-engines.mjs <packs from github.com/zuujis-cc0/opengameart-sound-effect(-N)> [more of them]
 *     <the aircraft's clips (AIR) from github.com/karolpiczak/ESC-50 audio/>
 * An engine's note wanders as it's recorded, so a stretch is followed (`track()`), played back faster or slower to hold
 * one note and one level, and joined to itself a whole number of beats round: a loop with no wobble and no join.
 * Where they come from is in src/assets/audio/CREDITS.md.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const RATE = 44100;
const OUT = 'src/assets/audio';
/** The recording, from and to (s), between which notes (Hz) to look, the note to hold, how long (s), the join (s), its tone */
const LOOPS = {
  // (two notes that ring in the recording taken down: sped up they whistle)
  'loop-idle': ['Car_Engine_Loop.ogg', 0, 2.25, 32, 52, 41, 2, 0.12, 'equalizer=f=413:t=h:w=30:g=-10,equalizer=f=537:t=h:w=36:g=-7,lowpass=f=8000'],
  // (recorded from the pavement, all hum: brighter, with the idling car's rasp over it at twice its speed, the same note)
  'loop-revs': ['car1.wav', 7.02, 9.25, 60, 130, 82, 2, 0.12, 'highshelf=f=220:g=12,lowpass=f=9000'],
  'loop-cycle': ['bicycle_spokes-1.wav', 0, 1.158, 0, 0, 0, 1, 0.12, 'lowpass=f=12000'],
};
/**
 * An aircraft's, from a recording five seconds long: from and to (s), how long (s), its tone. Joined where it matches
 * itself best (a rotor on its beat), one level all through
 */
const AIR = {
  'loop-prop': ['5-251971-A-47.wav', 2.2, 4.95, 2, 'highpass=f=60'],
  'loop-jet': ['5-235956-A-47.wav', 0.1, 4.95, 4, 'highpass=f=45,highshelf=f=900:g=7'],
  'loop-heli': ['1-172649-E-40.wav', 0.05, 4.95, 4, 'highpass=f=30'],
  'loop-chopper': ['4-175000-B-40.wav', 0.05, 4.95, 4, 'highpass=f=30,highshelf=f=250:g=12'],
};
const CLIPS = { 'car-start': ['Car_Engine_Start_Up.ogg', 1.9], 'car-stop': ['Car_Engine_Turning_Off.ogg', 1.2] };

const dirs = process.argv.slice(2);
if (!dirs.length) throw new Error('node scripts/make-engines.mjs <the packs>');
const all = dirs.flatMap((d) => readdirSync(d, { recursive: true }).map((p) => join(d, String(p)))).sort();
const find = (name) => all.find((p) => p.endsWith(`/${name}`)) ?? (() => { throw new Error(`no ${name}`); })();
const tmp = mkdtempSync(join(tmpdir(), 'engines-'));
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { maxBuffer: 1 << 28 });
function read(file, rate, af) {
  const raw = ff(['-i', find(file), '-ac', '1', '-af', `aresample=${rate},${af}`, '-f', 'f32le', '-']);
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~3)));
}
const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
function write(name, a, loud, kbps) {
  const g = 10 ** (loud / 20) / rms(a);
  const pcm = join(tmp, 'a.f32');
  const b = a.map((v) => { const x = v * g, m = Math.abs(x); return m < 0.7 ? x : Math.sign(x) * (0.7 + 0.25 * Math.tanh((m - 0.7) / 0.25)); });
  writeFileSync(pcm, Buffer.from(b.buffer, b.byteOffset, b.byteLength));
  ff(['-f', 'f32le', '-ar', `${RATE}`, '-ac', '1', '-i', pcm, '-map_metadata', '-1', '-id3v2_version', '0', '-c:a', 'libmp3lame', '-b:a', `${kbps}k`, join(OUT, `${name}.mp3`)]);
}

/** The note through a stretch, every 10 ms: the smoothest way through how well it matches itself a beat later */
function track(file, from, to, lo, hi) {
  const sr = 8000;
  const a = read(file, sr, 'highpass=f=25,lowpass=f=900');
  const [W, H, L0, L1] = [0.1 * sr, 0.01 * sr, Math.floor(sr / hi), Math.ceil(sr / lo)];
  const frames = [];
  for (let s = Math.round(from * sr) - W / 2; s < to * sr - W / 2; s += H) {
    const at = (i) => a[Math.max(0, Math.min(a.length - 1, s + i))];
    let e0 = 0;
    for (let i = 0; i < W; i++) e0 += at(i) ** 2;
    const c = [];
    for (let l = L0; l <= L1; l++) {
      let [x, e] = [0, 0];
      for (let i = 0; i < W; i++) { x += at(i) * at(i + l); e += at(i + l) ** 2; }
      c.push(x / Math.sqrt(e * e0 + 1e-12));
    }
    frames.push(c);
  }
  let best = frames[0];
  const back = [];
  for (const c of frames.slice(1)) {
    const b = [];
    best = c.map((v, j) => {
      let [m, k0] = [-Infinity, 0];
      for (let k = Math.max(0, j - 4); k <= Math.min(c.length - 1, j + 4); k++) {
        const s = best[k] - (3 * Math.abs(k - j)) / (j + L0);
        if (s > m) [m, k0] = [s, k];
      }
      b.push(k0);
      return m + v;
    });
    back.push(b);
  }
  let j = best.indexOf(Math.max(...best));
  const path = [j];
  for (const b of back.reverse()) path.unshift((j = b[j]));
  // (between whole samples, then smoothed)
  const hz = path.map((l, i) => {
    const c = frames[i];
    const [p, q, r] = [c[l - 1] ?? c[l], c[l], c[l + 1] ?? c[l]];
    return sr / (l + L0 + (p - 2 * q + r ? (p - r) / (2 * (p - 2 * q + r)) : 0));
  });
  const smooth = hz.map((_, i) => { const w = hz.slice(Math.max(0, i - 4), i + 5); return w.reduce((s, v) => s + v, 0) / w.length; });
  return (t) => { const f = Math.max(0, Math.min(smooth.length - 1.001, (t - from) / 0.01)); const i = Math.floor(f); return smooth[i] + (smooth[i + 1] - smooth[i]) * (f - i); };
}

let idle = null;
for (const [name, [file, from, to, lo, hi, note, long, over, tone]] of Object.entries(LOOPS)) {
  const a = read(file, RATE, `highpass=f=30,${tone}`);
  const hz = note ? track(file, from, to, lo, hi) : null;
  const need = Math.round((long + over) * RATE);
  const held = new Float32Array(need);
  let p = from * RATE;
  for (let i = 0; i < need; i++) {
    if (p > to * RATE + 1) throw new Error(`${name}: only ${(i / RATE).toFixed(2)} s of it`);
    const k = Math.floor(p), f = p - k;
    const [x0, x1, x2, x3] = [a[k - 1] ?? 0, a[k] ?? 0, a[k + 1] ?? 0, a[k + 2] ?? 0];
    held[i] = x1 + 0.5 * f * (x2 - x0 + f * (2 * x0 - 5 * x1 + 4 * x2 - x3 + f * (3 * (x1 - x2) + x3 - x0)));
    p += hz ? note / hz(p / RATE) : 1;
  }
  // (one level all through)
  if (hz) {
    const w = Math.round(0.12 * RATE);
    const sum = new Float64Array(need + 1);
    held.forEach((v, i) => (sum[i + 1] = sum[i] + v * v));
    held.set(held.map((v, i) => { const [s, e] = [Math.max(0, i - w), Math.min(need, i + w)]; return v / Math.sqrt((sum[e] - sum[s]) / (e - s) + 1e-9); }));
  }
  const size = long * RATE;
  const x = need - size;
  const ring = held.slice(0, size);
  // (the same beat on both sides of the join, so they add up straight; the wheel's ticks don't, so in power)
  for (let k = 0; k < x; k++) {
    const u = hz ? k / x : Math.sin(((k / x) * Math.PI) / 2);
    ring[k] = held[k] * u + held[size + k] * (hz ? 1 - u : Math.cos(((k / x) * Math.PI) / 2));
  }
  if (name === 'loop-idle') idle = ring;
  if (name === 'loop-revs') {
    // (what's over about 500 Hz brought up: it's all a small speaker has of an engine)
    const lift = new Float32Array(size);
    let low = 0;
    for (let k = -RATE / 2; k < size; k++) {
      const v = idle[(k * 2 + 2 * size) % size];
      low += (v - low) * (1 - Math.exp((-2 * Math.PI * 500) / RATE));
      if (k >= 0) lift[k] = v + 2.5 * (v - low);
    }
    const [a, b] = [rms(ring), rms(lift)];
    ring.forEach((v, k) => (ring[k] = v / a + (1.2 * lift[k]) / b));
  }
  const out = new Float32Array(size + Math.round(0.3 * RATE));
  for (let k = 0; k < out.length; k++) out[k] = ring[k % size];
  write(name, out, -20, 96);
  if (hz) console.log(name, [0, 0.25, 0.5, 0.75, 1].map((k) => hz(from + (to - from) * k).toFixed(1)).join(' '), 'Hz held at', note, `used ${(p / RATE - from).toFixed(2)} s`);
}
for (const [name, [file, from, to, long, tone]] of Object.entries(AIR)) {
  const a = read(file, RATE, tone).slice(from * RATE, to * RATE);
  // (one level: over a third of a second, longer than a blade's beat)
  const w = Math.round(0.17 * RATE);
  const sum = new Float64Array(a.length + 1);
  a.forEach((v, i) => (sum[i + 1] = sum[i] + v * v));
  const flat = a.map((v, i) => { const [s, e] = [Math.max(0, i - w), Math.min(a.length, i + w)]; return v / Math.sqrt((sum[e] - sum[s]) / (e - s) + 1e-9); });
  const x = Math.round(0.25 * RATE);
  let [best, len] = [-Infinity, 0];
  for (let l = Math.round((long - 0.15) * RATE); l <= Math.min(flat.length - x, (long + 0.55) * RATE); l += 4) {
    let c = 0;
    for (let k = 0; k < x; k += 4) c += flat[k] * flat[l + k];
    if (c > best) [best, len] = [c, l];
  }
  const alike = best / (x / 4);
  const ring = flat.slice(0, len);
  for (let k = 0; k < x; k++) {
    // (in step, they add up straight; the less alike, the nearer to in power)
    const u = k / x;
    const g = 1 / Math.sqrt(u * u + (1 - u) ** 2 + 2 * u * (1 - u) * Math.max(0, alike));
    ring[k] = (flat[k] * u + flat[len + k] * (1 - u)) * g;
  }
  const size = long * RATE;
  const out = new Float32Array(size + Math.round(0.3 * RATE));
  for (let k = 0; k < out.length; k++) { const p = ((k * len) / size) % len, i = Math.floor(p); out[k] = ring[i] + (ring[(i + 1) % len] - ring[i]) * (p - i); }
  write(name, out, -20, 96);
  console.log(name, (len / RATE).toFixed(3), 's round, alike at the join', alike.toFixed(2));
}
for (const [name, [file, long]] of Object.entries(CLIPS)) {
  const a = read(file, RATE, 'highpass=f=40,lowpass=f=10000').slice(0, long * RATE);
  const tail = 0.35 * RATE;
  write(name, a.map((v, k) => v * Math.min(1, k / 200) * Math.min(1, (a.length - 1 - k) / tail)), -20, 80);
}
rmSync(tmp, { recursive: true });
