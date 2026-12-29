// Cuts the footsteps, the fights' hits and voices, the doors and cars and the city's background out of public domain
// recordings (all CC0 1.0: src/assets/audio/CREDITS.md). Run by hand, only to change them:
//   node scripts/make-citysounds.mjs <packs from github.com/zuujis-cc0/opengameart-sound-effect(-N)> <the npm package game-sound-effects's public/sounds>
// Needs ffmpeg. The files are kept in the repo: a build never runs this.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const RATE = 44100;
const OUT = 'src/assets/audio';
/** A layer: the file, its speed, gain, low and high cuts (Hz), when it comes in (s), the share of its peak it starts at */
const L = (file, o = {}) => ({ file, speed: 1, gain: 1, hp: 30, lp: 16000, at: 0, on: 0.08, ...o });
const n = (from, to, f) => Array.from({ length: to - from + 1 }, (_, i) => f(from + i));
const two = (i) => String(i).padStart(2, '0');

/** name: [its longest (s), how loud its loudest 50 ms is (dB), kbps, its takes, each one file or a few laid over each other] */
const CLIPS = {
  'step-stone': [0.36, -13, 80, ['L1', 'R1', 'L2', 'R2', 'L3', 'R3'].map((s) => [L(`Fantozzi-Stone${s}.flac`)])],
  'step-dirt': [0.36, -13, 80, ['L1', 'R1', 'L2', 'R2', 'L3', 'R3'].map((s) => [L(`Fantozzi-Sand${s}.flac`, { lp: 9000 })])],
  'step-gravel': [0.5, -13, 80, ['04', '10', '12', 'and_ice_04', 'and_ice_17', 'and_ice_24'].map((s) => [L(`Corsica_S-Walking_on_snow_covered_gravel_${s}.flac`, { hp: 90 })])],
  'step-grass': [0.42, -13, 80, n(0, 4, (i) => [L(`footstep_grass_00${i}.mp3`, { lp: 9000 }), L(`leaves0${1 + (i % 2)}.ogg`, { gain: 0.5, speed: 0.92 + i * 0.05 })])],
  'step-wood': [0.34, -13, 80, [...n(1, 4, (i) => [L(`sfx100v2_footstep_wood_0${i}.ogg`)]), [L('wood01.ogg')], [L('wood03.ogg')]]],
  'step-metal': [0.5, -13, 80, n(0, 3, (i) => [L(`Fantozzi-Stone${['L1', 'R2', 'L3', 'R3'][i]}.flac`, { lp: 5000 }), L(`impactMetal_light_00${i}.mp3`, { gain: 0.35, speed: 0.8, lp: 7000 })])],
  'step-wet': [0.35, -15, 80, n(1, 3, (i) => [L(`sfx100v2_footstep_wet_0${i}.ogg`, { hp: 300 })])],
  grab: [0.2, -14, 64, n(0, 2, (i) => [L(`impactSoft_medium_00${i}.mp3`), L(`thwack-0${2 + (i % 2)}.wav`, { gain: 0.3 })])],
  fence: [0.6, -17, 80, n(2, 3, (i) => [L(`chain-${i}.mp3`, { hp: 250 })])],
  // A round going in; a body coming apart (the wet, the bones, the weight); a neck
  flesh: [0.4, -11, 96, [[L('qubodupImpactMeat01.flac')], [L('qubodupImpactMeat02.flac')], [L('impactsplat07.mp3.flac', { on: 0.2 })], [L('impactsplat03.mp3.flac', { on: 0.2 })]]],
  gib: [1, -9, 96, [['01', '2', '02'], ['02', '4', '03'], ['04', '7', '04']].map(([a, b, c]) => [L(`impactsplat${a}.mp3.flac`, { on: 0.2 }), L(`Deep Break ${b}.wav`, { gain: 0.7, at: 0.03 }), L(`qubodupPunch${c}.flac`, { gain: 0.8, speed: 0.7 })])],
  neck: [0.6, -11, 96, [[L('Deep Break 9.wav', { on: 0.2 }), L('qubodupImpactMeat01.flac', { gain: 0.3 })], [L('Deep Break 1.wav', { on: 0.2 }), L('qubodupImpactMeat02.flac', { gain: 0.3 })]]],
  punch: [0.35, -11, 96, [['28'], ['30'], ['33'], ['35']].map(([i]) => [L(`hit${i}.mp3.flac`, { on: 0.3 })])],
  kick: [0.4, -11, 96, ['02', '03', '04'].map((i) => [L(`qubodupPunch${i}.flac`, { speed: 0.85 })])],
  fall: [0.6, -11, 80, n(0, 2, (i) => [L(`impactSoft_heavy_00${i}.mp3`), L(`qubodupPunch0${2 + i}.flac`, { gain: 0.35, speed: 0.7, at: 0.05 })])],
  air: [0.3, -19, 80, [[L('sfx100v2_air_03.ogg')], [L('sfx100v2_air_02.ogg', { on: 0.3, speed: 1.2 })]]],
  grunt: [0.5, -13, 80, ['02', '04', '06', '07', '09', '12'].map((i) => [L(`slightscream-${i}.flac`, { hp: 80 })])],
  death: [1.4, -12, 80, ['3yell2', '3yell10', '2yell11', '1yell4', 'yell8', '3yell5'].map((f) => [L(`${f}.wav`, { hp: 80 })])],
  casing: [1.1, -20, 80, n(1, 3, (i) => [L(`casing-${i}.mp3`, { hp: 500 })])],
  clang: [0.5, -15, 80, ['01', '03', '04'].map((i) => [L(`metal_hit_${i}.ogg`)])],
  clank: [1.2, -14, 64, [[L('metal_slam_01.ogg', { speed: 0.7 })], [L('metal_falling_01.ogg', { speed: 0.8 })], [L('bfh1_metal_falling_01.ogg', { speed: 0.7 })]]],
  // Cars, doors, water
  'car-door': [0.6, -11, 80, [[L('Car_Door_Close.ogg')], [L('Car_Door_Close.ogg', { speed: 0.93 }), L('Car_Hood_Close.ogg', { gain: 0.3 })]]],
  'house-door': [0.7, -13, 80, [2, 3, 9].map((i) => [L(`qubodup-DoorClose${two(i)}.flac`)])],
  horn: [0.45, -14, 80, [[L('Car_Horn.ogg')]]],
  bump: [0.5, -11, 80, [[L('Car_Hood_Close.ogg', { speed: 0.8 }), L('impactSoft_heavy_003.mp3')], [L('Car_Trunk_Open.ogg', { speed: 0.8 }), L('impactSoft_heavy_004.mp3')]]],
  splash: [1.1, -13, 80, [[L('water_splash-01.flac')], [L('water_splash-04.flac')], [L('splash_01.ogg')], [L('splash_02.ogg')]]],
  // Overhead and in the trees
  thunder: [4, -12, 64, [[L('sfx100v2_thunder_01.ogg', { lp: 6000 })], [L('sfx100v2_thunder_01.ogg', { speed: 0.72, lp: 4000 })]]],
  bird: [3.4, -16, 64, [1, 2, 3, 4, 5].map((i) => [L(`bird-${i}.mp3`, { hp: 900, on: 0.2 })])],
  owl: [4.8, -16, 48, [1, 3].map((i) => [L(`owl-${i}.mp3`, { hp: 150, lp: 4000 })])],
};
/**
 * name: [its length (s, whole), how loud it is (dB), kbps, how long each part runs into the next (s), low and high cuts,
 * its parts: file, from (s), for (s)]. The last part runs into the first, so it goes round without a join.
 */
const LOOPS = {
  'loop-rain': [24, -20, 96, 2, 60, 16000, [['1.ogg', 0, 26]]],
  'loop-traffic': [22, -20, 80, 2, 40, 9000, [['traffic-1.mp3', 0.5, 13], ['traffic-3.mp3', 0.5, 13]]],
  'loop-road': [22, -20, 80, 2, 40, 9000, [['traffic-2.mp3', 0.5, 13], ['traffic-4.mp3', 1.5, 13]]],
  'loop-water': [15, -20, 80, 0.6, 60, 14000, [[1, 3.4], [4, 3.2], [2, 1.9], [3, 2.2], [4, 3.2], [2, 1.9], [1, 3.4]].map(([i, long]) => [`ocean_wave-${i}.mp3`, 0, long])],
  'loop-fountain': [5, -20, 80, 1, 80, 16000, [['sfx100v2_loop_water_01.ogg', 0.1, 6]]],
  'loop-crickets': [12, -20, 64, 1.5, 1200, 16000, [['crickets-2.mp3', 0.5, 13.5]]],
  'loop-generator': [12, -20, 64, 2, 40, 8000, [['generator-2.mp3', 0.5, 14]]],
  'loop-skid': [4, -18, 80, 0.8, 200, 14000, [['tire_skid-4.mp3', 0.1, 4.8]]],
};

const dirs = process.argv.slice(2);
if (dirs.length < 2) throw new Error('node scripts/make-citysounds.mjs <the packs> <the npm package\'s public/sounds>');
const all = dirs.flatMap((d) => readdirSync(d, { recursive: true }).map((p) => join(d, String(p)))).sort();
const find = (name) => all.find((p) => p.endsWith(`/${name}`)) ?? (() => { throw new Error(`no ${name}`); })();
const tmp = mkdtempSync(join(tmpdir(), 'city-'));
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { maxBuffer: 1 << 28 });
const db = (d) => 10 ** (d / 20);

function read(file, { speed = 1, hp, lp }) {
  const raw = ff(['-i', find(file), '-af', `aresample=${RATE},aformat=channel_layouts=mono,asetrate=${Math.round(RATE * speed)},aresample=${RATE},highpass=f=${hp},lowpass=f=${lp}`, '-f', 'f32le', '-']);
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~3)));
}
/** The loudest stretch of `w` samples, as its RMS */
function loudest(a, w) {
  let sum = 0;
  let most = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i] ** 2 - (i >= w ? a[i - w] ** 2 : 0);
    most = Math.max(most, sum);
  }
  return Math.sqrt(most / Math.min(w, a.length));
}
/** At its level, whatever sticks out past 0.7 bent over so nothing goes past 0.95 */
function level(a, to) {
  const g = to;
  return a.map((v) => {
    const x = v * g;
    const m = Math.abs(x);
    return m < 0.7 ? x : Math.sign(x) * (0.7 + 0.25 * Math.tanh((m - 0.7) / 0.25));
  });
}
function write(name, a, kbps) {
  const pcm = join(tmp, 'a.f32');
  writeFileSync(pcm, Buffer.from(a.buffer, a.byteOffset, a.byteLength));
  ff(['-f', 'f32le', '-ar', `${RATE}`, '-ac', '1', '-i', pcm, '-map_metadata', '-1', '-id3v2_version', '0', '-c:a', 'libmp3lame', '-b:a', `${kbps}k`, join(OUT, `${name}.mp3`)]);
}

for (const [name, [long, loud, kbps, takes]] of Object.entries(CLIPS))
  takes.forEach((layers, i) => {
    const out = new Float32Array(Math.round(long * RATE));
    let end = 0;
    for (const l of layers) {
      const a = read(l.file, l);
      const top = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      const from = Math.max(0, a.findIndex((v) => Math.abs(v) > top * l.on) - Math.round(0.003 * RATE));
      const at = Math.round(l.at * RATE);
      for (let k = 0; at + k < out.length && from + k < a.length; k++) out[at + k] += (a[from + k] / top) * l.gain;
      end = Math.max(end, Math.min(out.length, at + a.length - from));
    }
    const cut = out.slice(0, end);
    const tail = Math.min(cut.length * 0.4, 0.4 * RATE);
    for (let k = 0; k < cut.length; k++) cut[k] *= Math.min(1, k / (0.002 * RATE)) * Math.min(1, (cut.length - 1 - k) / tail) ** 1.5;
    write(takes.length > 1 ? `${name}-${i + 1}` : name, level(cut, db(loud) / loudest(cut, 0.05 * RATE)), kbps);
  });

for (const [name, [long, loud, kbps, over, hp, lp, parts]] of Object.entries(LOOPS)) {
  const size = long * RATE;
  const ring = new Float32Array(size);
  const x = Math.round(over * RATE);
  // (parts as loud as each other, however they were recorded)
  const cuts = parts.map(([file, from, secs]) => {
    const a = read(file, { hp, lp }).slice(Math.round(from * RATE), Math.round((from + secs) * RATE));
    const r = Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
    return a.map((v) => v / r);
  });
  const sum = cuts.reduce((s, a) => s + a.length - x, 0);
  if (sum < size) throw new Error(`${name}: ${(sum / RATE).toFixed(2)} s of it, not ${long}`);
  let at = 0;
  cuts.forEach((a, i) => {
    // (the last one stops short, so that all of it's exactly `long`)
    const len = i === cuts.length - 1 ? size - at + x : a.length;
    for (let k = 0; k < len; k++) {
      const into = Math.sin((Math.min(1, k / x) * Math.PI) / 2);
      const out = Math.sin((Math.min(1, (len - 1 - k) / x) * Math.PI) / 2);
      ring[(at + k) % size] += a[k] * into * out;
    }
    at += len - x;
  });
  const flat = level(ring, db(loud) / Math.sqrt(ring.reduce((s, v) => s + v * v, 0) / size));
  // (and round again for a third of a second: soundbank.ts turns back inside it, clear of what the MP3 adds at its ends)
  const file = new Float32Array(size + Math.round(0.3 * RATE));
  for (let k = 0; k < file.length; k++) file[k] = flat[k % size];
  write(name, file, kbps);
}
rmSync(tmp, { recursive: true });
