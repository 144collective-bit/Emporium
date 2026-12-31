// Makes the grenade's recordings (src/assets/audio/blast-*.mp3) from real fireworks slowed down until they're the size
// of a grenade, over the roll of a real shotgun heard from a long way off, slowed too. Both CC0 1.0
// (src/assets/audio/CREDITS.md). Run by hand, only to change them:
//   node scripts/make-blasts.mjs <clone of github.com/zuujis-cc0/opengameart-sound-effect-9> <clone of github.com/buddingmonkey/FreeFirearmsSFXLibrary>
// Needs ffmpeg. The files are kept in the repo: a build never runs this.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const RATE = 48000;
const OUT = 'src/assets/audio';
/** How much of its fall is taken back (0 none, 1 all), and how fast its level is followed down (a sample) */
const BODY = 0.4;
const FALL = Math.exp(-1 / (0.06 * RATE));
const ROLL = 'H_15.wav';
/** name: [the firework, its speed, its top in Hz, the roll's speed, the roll's top, how loud the roll is, seconds, kbps] */
const BLASTS = {
  'blast-1': ['cannon_02.ogg', 0.62, 14000, 0.5, 2500, 0.5, 2.6, 96],
  'blast-2': ['bang_09.ogg', 0.55, 14000, 0.46, 2500, 0.5, 2.6, 96],
  'blast-3': ['bang_01.ogg', 0.58, 14000, 0.54, 2500, 0.5, 2.6, 96],
  'blast-far': ['cannon_02.ogg', 0.45, 1200, 0.4, 900, 1, 3.4, 64],
};

const [fireworks, guns] = process.argv.slice(2);
if (!guns) throw new Error('node scripts/make-blasts.mjs <the fireworks> <the guns>');
const find = (dir, name) => {
  const f = readdirSync(dir, { recursive: true }).map(String).find((p) => p.endsWith(`/${name}`));
  if (!f) throw new Error(`no ${name} in ${dir}`);
  return join(dir, f);
};
const tmp = mkdtempSync(join(tmpdir(), 'blasts-'));
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { maxBuffer: 1 << 28 });
/** A recording slowed, dulled and from its first sound, at its loudest 1 */
function take(file, speed, top) {
  const raw = ff(['-i', file, '-af', `aresample=${RATE},pan=mono|c0=c0,asetrate=${Math.round(RATE * speed)},aresample=${RATE},highpass=f=24,lowpass=f=${top}`, '-f', 'f32le', '-']);
  const a = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~3)));
  const first = a.subarray(0, RATE * 3);
  const loud = first.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return a.slice(Math.max(0, first.findIndex((v) => Math.abs(v) > loud * 0.1) - 96)).map((v) => v / loud);
}
for (const [name, [file, speed, top, rollSpeed, rollTop, rollGain, long, kbps]] of Object.entries(BLASTS)) {
  const bang = take(find(fireworks, file), speed, top);
  const roll = take(find(guns, ROLL), rollSpeed, rollTop);
  const out = new Float32Array(Math.round(long * RATE));
  let env = 0;
  let peak = 0;
  for (let k = 0; k < out.length; k++) {
    out[k] = (bang[k] ?? 0) + (roll[k] ?? 0) * rollGain;
    env = Math.max(Math.abs(out[k]), env * FALL);
    if (env > 0) out[k] *= env ** -BODY;
    const fade = Math.min(1, (out.length - k) / (out.length * 0.6));
    out[k] *= Math.min(1, k / 48) * fade * fade;
    peak = Math.max(peak, Math.abs(out[k]));
  }
  const pcm = join(tmp, 'blast.f32');
  writeFileSync(pcm, Buffer.from(out.map((v) => (v * 0.89) / peak).buffer));
  ff(['-f', 'f32le', '-ar', `${RATE}`, '-ac', '1', '-i', pcm, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', `${kbps}k`, join(OUT, `${name}.mp3`)]);
}
rmSync(tmp, { recursive: true });
