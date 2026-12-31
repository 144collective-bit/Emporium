// Cuts the guns' recordings (src/assets/audio/*.mp3) out of the Free Firearm Sound Library, CC0 1.0
// (src/assets/audio/CREDITS.md says which take each comes from). Run by hand, only to change them:
//   node scripts/make-gunsounds.mjs <a clone of github.com/buddingmonkey/FreeFirearmsSFXLibrary>
// Needs ffmpeg. The files are kept in the repo: a build never runs this.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const RATE = 48000;
/** How much of a shot's fall is taken back (0 none, 1 all), and how fast its level is followed down (a sample) */
const BODY = 0.45;
const FALL = Math.exp(-1 / (0.03 * RATE));
const OUT = 'src/assets/audio';
/** name: [the take, which of its two microphones, where each cut looks for its sound (seconds), how long a cut is, kbps] */
const CUTS = {
  // Close by, in front of the gun: its bang (soundbank.ts puts the game's own punch under it)
  rifle: ['C_28P', 0, [0.6, 3.24, 9.14], 1.0, 96],
  smg: ['G_31P', 0, [0.3, 3.5, 6.72], 0.7, 96],
  shotgun: ['H_21P', 0, [0.46, 3.06], 1.4, 96],
  dmr: ['W_29P', 1, [0.56, 5.66], 1.5, 96],
  revolver: ['V_27P', 0, [0.8, 6.2], 1.2, 96],
  burst: ['D_32P', 0, [0.7, 5.64], 0.9, 96],
  lmg: ['M_21P', 0, [1.02, 5.02, 9.14], 0.9, 96],
  // From a long way off: a duller thump and what the land sends back
  'rifle-far': ['C_17', 0, [0.34], 1.8, 64],
  'smg-far': ['G_13', 0, [3.0], 1.4, 64],
  'shotgun-far': ['H_15', 0, [0.42], 2.0, 64],
  'dmr-far': ['W_23', 0, [0.92], 2.0, 64],
  'revolver-far': ['V_21', 0, [0.82], 1.8, 64],
  'burst-far': ['D_25', 0, [0.76], 1.6, 64],
  'lmg-far': ['M_23', 0, [1.0], 1.8, 64],
  // Handling: a magazine out and in, the bolt, a click on nothing
  magout: ['D_5', 0, [1.22], 0.55, 64],
  magin: ['D_4', 0, [0.94], 0.65, 64],
  bolt: ['D_14', 0, [0.56], 0.6, 64],
  empty: ['D_16', 0, [0.36], 0.3, 64],
  // The shotgun's: a shell pushed in, the pump. The revolver's: the cylinder out, its cases, new rounds, shut
  shell: ['H_3', 0, [7.24], 0.55, 64],
  pump: ['H_6', 0, [1.34], 0.55, 64],
  cylout: ['V_11', 0, [1.5], 0.4, 64],
  cylempty: ['V_3', 0, [1.16], 0.5, 64],
  cylin: ['V_18', 0, [3.48], 0.35, 64],
  cylshut: ['V_12', 0, [0.88], 0.4, 64],
};

const lib = process.argv[2];
if (!lib) throw new Error('Where is the library? node scripts/make-gunsounds.mjs <folder>');
const all = readdirSync(lib, { recursive: true }).map(String);
const tmp = mkdtempSync(join(tmpdir(), 'gunsounds-'));
const ff = (args, input) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 28 });
for (const [name, [take, mic, at, long, kbps]] of Object.entries(CUTS)) {
  const file = all.find((f) => f.endsWith(`/${take}.wav`));
  if (!file) throw new Error(`no ${take}.wav in ${lib}`);
  // The microphones clipped at the bang: their rumble off the bottom only
  const raw = ff(['-i', join(lib, file), '-af', `pan=mono|c0=c${mic},highpass=f=30`, '-ar', `${RATE}`, '-f', 'f32le', '-']);
  const a = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~3)));
  at.forEach((s, i) => {
    // Its first sound: the first sample over a tenth of the loudest near where the table says
    const from = Math.round((s - 0.03) * RATE);
    const near = a.subarray(from, from + Math.round(0.25 * RATE));
    const loud = near.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    const start = Math.max(0, from + near.findIndex((v) => Math.abs(v) > loud * 0.1) - Math.round(0.002 * RATE));
    const cut = a.slice(start, start + Math.round(long * RATE));
    // A shot in an open field is a snap and next to nothing after: what follows the bang is brought up (its fall in
    // decibels nearly halved), so it has a body and a tail. The handling's left as it is.
    if (long > 0.65) {
      let env = 0;
      for (let k = 0; k < cut.length; k++) {
        env = Math.max(Math.abs(cut[k]), env * FALL);
        if (env > 0) cut[k] *= env ** -BODY;
      }
    }
    const peak = cut.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    // Every cut as loud as the next at its loudest, faded in over a hair and out over its last half
    for (let k = 0; k < cut.length; k++) {
      const out = Math.min(1, (cut.length - k) / (cut.length * 0.5));
      cut[k] *= (0.89 / peak) * Math.min(1, k / 48) * out * out;
    }
    const pcm = join(tmp, 'cut.f32');
    writeFileSync(pcm, Buffer.from(cut.buffer));
    const to = join(OUT, `${at.length > 1 ? `${name}-${i + 1}` : name}.mp3`);
    ff(['-f', 'f32le', '-ar', `${RATE}`, '-ac', '1', '-i', pcm, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', `${kbps}k`, to]);
  });
}
rmSync(tmp, { recursive: true });
