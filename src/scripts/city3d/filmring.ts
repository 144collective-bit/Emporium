/*
 * A film's fight drawn (docs/film-plan.md Phase 5; its rules in filmfight.ts): Degen and his opponent in the Fight
 * Club's ring, posed by the fight's own figures (fight-figure.ts) from the bout's state at the film's moment, the
 * ringside crowd round them (an instanced crowd of its own: character.ts `createCrowd()`), the ring's lights up while
 * they're on screen. Its own chunk, fetched by the director when a film has a fight.
 *
 * The figures ease between clips, keep their feet planted and spring their walk, so what they draw depends on the
 * frames before: played on, each frame steps them on from the last (a tick at a time, the block's jolt where the bout
 * has one); sought anywhere else (a scrub, a cut, the film played back from the start), they're let go of and run on
 * from a moment shortly before (`WARM`), so the same moment draws the same however it was come to.
 *
 * The hit effects (films only, the owner's pick of 2026-12-21) are the Fight Club's own look (fight.ts): a glowing
 * burst of sparks and the cartoon starburst where a blow lands (cyan on a guard), the one hit flashing white, stars
 * round a head that's down. Worked out afresh each frame from the bout's clock (filmfight.ts `sparksAt()`,
 * `flashing()`, `downStars()`), so slow motion draws them out and a scrub or an export shows them the same.
 */
import * as THREE from 'three';
import { createCrowd, HIP_HEIGHT, loadHeads, lookOutfit, type Crowd } from './character';
import { crewOutfit } from './crew';
import { cityOutfit, districtAt, seeded } from './crowdlook';
import { secondsOf, type CrowdClip } from './crowdclips';
import { FIGURE_SCALE } from './figure';
import { createFighterFigure, disposeFigure, drawFighter, resetFigure, blocked, type FighterFigure } from './fight-figure';
import { T } from './fight-sim';
import { cameraAt, fightSpan, fightTime, type Film } from './film';
import { CANVAS, CREW_ROOM, DEGEN, FOE, HIT_FX, downStars, fanCheers, fightRun, flashing, RINGSIDE, sparksAt, stateAt, victoryFrame, type FightRun, type Spark } from './filmfight';
import { canvasTex, fx, glowTex } from './kit';
import { FIGHT_VIEW, RING, RING_HALF } from './fightsite';
import { clearings, type Clearing } from './makeway';
import { loadMotion } from './actor';
import type { Motion } from './remote';
import { DEFAULT_LOOK } from '../net/profile-data';

/** A jump further than this (ticks) is a seek: the figures run on afresh from `WARM` ticks before it */
const JUMP = 15;
const WARM = 24;
/** Added to the ticks the figures are told (their guard's loop, the walk's clock), so before the bell they breathe too */
const PRE = 600;
/** The seated fans' hips over the seat (life.ts `SEAT_DROP`) */
const SEAT_DROP = (HIP_HEIGHT - 0.03) * FIGURE_SCALE;
/** The city's crowd keeps this far off the ring's middle while the fight's on screen */
const BERTH = RING_HALF + 1.2;

/** What the figures are made from: who the opponent is and what Degen wears (a new one, new figures) */
export const ringKey = (f: Film) => (f.fight ? `${f.fight.foe}/${JSON.stringify(f.look ?? null)}` : '');

/** The ringside crowd: made once a visit (its wardrobe's rows are the city's for good), shown when a fight has it */
let fans: Crowd | null = null;
function fansIn(scene: THREE.Scene) {
  if (!fans) {
    const r = seeded(0x51f7);
    const where = { district: districtAt(RING.x, RING.z) };
    fans = createCrowd(scene, RINGSIDE.map(() => cityOutfit(r, where)));
  } else for (const m of fans.meshes) if (!m.parent) scene.add(m);
  return fans;
}
const showFans = (c: Crowd, on: boolean) => {
  for (const m of c.meshes) m.visible = on;
};

/** A starburst of radiating lines: the cartoon impact at the point of contact (fight.ts's, drawn the same) */
const impactTex = canvasTex(128, 128, (g) => {
  g.translate(64, 64);
  g.strokeStyle = '#fff';
  g.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + (i % 2 ? 0.12 : 0);
    const len = i % 3 === 0 ? 58 : i % 2 ? 40 : 48;
    g.lineWidth = i % 3 === 0 ? 5 : 3.5;
    g.beginPath();
    g.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
    g.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    g.stroke();
  }
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(0, 0, 9, 0, Math.PI * 2);
  g.fill();
});
/** Each effect's colour, as fight.ts has them */
const FX_COLOUR: Record<Spark['what'], Record<Spark['kind'], string>> = {
  burst: { hit: '#ffe44d', heavy: '#ffe44d', block: '#00eaff' },
  star: { hit: '#fff2a8', heavy: '#ffe44d', block: '#8ff6ff' },
};
/** At most this many sparks and starbursts at once (a chain's three blows' both) */
const FX_POOL = 8;

export interface Ring {
  /** The fight at `t` seconds into the film */
  pose(film: Film, t: number): void;
  dispose(): void;
}

/** The fight's figures and crowd for a film (ready once the heads and, if it comes, the motion capture are in) */
export async function makeRing(scene: THREE.Scene, film: Film): Promise<Ring> {
  const g = film.fight!;
  const look = lookOutfit(film.look ?? DEFAULT_LOOK);
  const foeLook = crewOutfit(g.foe === 'hard' ? 2 : g.foe === 'medium' ? 1 : 0);
  if (look.character) await loadHeads().catch(() => null);
  let motion: Motion | null = null;
  await loadMotion()
    .then((m) => (motion = m))
    .catch(() => null);
  const group = new THREE.Group();
  scene.add(group);
  const figs: Record<typeof DEGEN | typeof FOE, FighterFigure> = {
    [DEGEN]: createFighterFigure(group, look, false, 0, () => motion),
    [FOE]: createFighterFigure(group, foeLook, false, 41, () => motion),
  };
  // (on the canvas, as the Fight Club's own fights stand them: on the yard's level a fighter down was under it)
  figs[DEGEN].y = figs[FOE].y = CANVAS;
  // The hit effects: a pool of sprites for the sparks and starbursts, five stars for each fighter, the white flash
  const sprite = (map: THREE.Texture, additive: boolean) => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    m.visible = false;
    group.add(fx(m));
    return m;
  };
  const glows = Array.from({ length: FX_POOL }, () => sprite(glowTex, true));
  const bursts = Array.from({ length: FX_POOL }, () => sprite(impactTex, false));
  const stars = Object.fromEntries(
    ([DEGEN, FOE] as const).map((id) => [
      id,
      Array.from({ length: 5 }, () => {
        const m = sprite(glowTex, true);
        (m.material as THREE.SpriteMaterial).color.set('#fff3a0');
        m.scale.setScalar(0.16);
        return m;
      }),
    ]),
  ) as Record<typeof DEGEN | typeof FOE, THREE.Sprite[]>;
  const flashMat = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false });
  /** A flashing figure's own materials, put back when it stops */
  const saved = new Map<FighterFigure, { m: THREE.Mesh; mat: THREE.Material | THREE.Material[] }[]>();
  const setFlash = (fg: FighterFigure, on: boolean) => {
    if (on === saved.has(fg)) return;
    if (on) {
      const keep: { m: THREE.Mesh; mat: THREE.Material | THREE.Material[] }[] = [];
      fg.degen.g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        keep.push({ m, mat: m.material });
        m.material = flashMat;
      });
      saved.set(fg, keep);
    } else {
      for (const { m, mat } of saved.get(fg)!) m.material = mat;
      saved.delete(fg);
    }
  };
  const drawFx = (r: FightRun, f: Film, t: number, s: number, u: number) => {
    const g = f.fight!;
    const [cx, cy, cz] = cameraAt(f, t).pos;
    const sparks = sparksAt(r, s, g).filter((k) => Math.hypot(k.x - cx, k.y - cy, k.z - cz) > HIT_FX.near);
    const glow = sparks.filter((k) => k.what === 'burst').slice(-FX_POOL);
    const star = sparks.filter((k) => k.what === 'star').slice(-FX_POOL);
    const put = (pool: THREE.Sprite[], list: Spark[], fade: (age: number) => number) =>
      pool.forEach((m, i) => {
        const k = list[i];
        m.visible = !!k;
        if (!k) return;
        const mat = m.material as THREE.SpriteMaterial;
        m.position.set(k.x, k.y, k.z);
        m.scale.setScalar(k.size);
        mat.color.set(FX_COLOUR[k.what][k.kind]);
        mat.opacity = fade(k.age);
        mat.rotation = k.spin;
      });
    put(glows, glow, (a) => 1 - a);
    put(bursts, star, (a) => 1 - a * a);
    const lit = flashing(r, s, g);
    for (const id of [DEGEN, FOE] as const) {
      setFlash(figs[id], lit.has(id));
      const at = downStars(stateAt(id === DEGEN ? r.degen : r.foe, u), s, g);
      stars[id].forEach((m, i) => {
        m.visible = !!at[i];
        if (at[i]) m.position.set(...at[i]);
      });
    }
  };

  const crowd = fansIn(scene);
  const clear: Clearing = { x: RING.x, z: RING.z, r: BERTH, on: false };
  clearings.push(clear);
  let run: FightRun | null = null;
  /** The ticks into the bout last drawn (null: start afresh) */
  let last: number | null = null;
  let live = false;
  /** The blocks of the bout's run, by tick: who took one on the guard */
  let blocks = new Map<number, string[]>();

  const step = (to: number, dt: number) => {
    // (the winner's arms up once it's over)
    const won = victoryFrame(run!, to * T.tick);
    for (const id of [DEGEN, FOE] as const)
      drawFighter(figs[id], stateAt(id === DEGEN ? run!.degen : run!.foe, to), dt, PRE + to, won >= 0 && run!.winner === id ? { id: 'victory', frame: won } : undefined);
  };
  const setLive = (on: boolean) => {
    if (on === live) return;
    live = on;
    FIGHT_VIEW.setLive(on);
  };

  return {
    pose(f: Film, t: number) {
      const span = fightSpan(f);
      const on = !!span && t >= span[0] - 1e-9 && !!f.fight;
      group.visible = on;
      clear.on = on;
      setLive(on);
      showFans(crowd, on && !!f.fight?.crowd);
      if (!on || !f.fight) {
        last = null;
        return;
      }
      const r = fightRun(f.fight);
      if (r !== run) {
        run = r;
        last = null;
        blocks = new Map();
        for (const { tick, e } of r.events) if (e.kind === 'block') blocks.set(tick, [...(blocks.get(tick) ?? []), e.who]);
      }
      const s = fightTime(f, t);
      const u = s / T.tick;
      if (last === null || u < last - 1e-6 || u - last > JUMP) {
        for (const fg of Object.values(figs)) resetFigure(fg);
        last = Math.max(Math.min(u, 0), u - WARM);
        step(last, 0);
      }
      // (on a tick at a time, stopping at each whole one for the blocks taken there)
      while (u - last > 1e-6) {
        const next = Math.min(u, Math.floor(last + 1e-6) + 1);
        step(next, (next - last) * T.tick);
        if (Number.isInteger(next)) for (const id of blocks.get(next) ?? []) blocked(figs[id as typeof DEGEN | typeof FOE]);
        last = next;
      }
      drawFx(r, f, t, s, u);
      if (f.fight.crowd) {
        const k = Math.max(0, s);
        // (room made for the co-stars at ringside: Phase 4f; those in their way stood out of sight under the yard)
        const crew = (f.props ?? []).filter((p) => p.crew === 'fight' && p.keys.length).map((p) => p.keys[0]);
        RINGSIDE.forEach((fan, i) => {
          if (crew.some((c) => Math.hypot(c.x - fan.x, c.z - fan.z) < CREW_ROOM)) {
            crowd.set(i, fan.x, fan.y - 50, fan.z, fan.yaw, FIGURE_SCALE, 'look', 0);
            return;
          }
          const cheer = fanCheers(r, i, s);
          const clip: CrowdClip = fan.seated ? (cheer ? 'sitcheer' : 'sit') : cheer ? 'cheer' : 'look';
          const len = secondsOf(clip);
          const ph = (k + i * 0.37) / len;
          crowd.set(i, fan.x, fan.seated ? fan.y - SEAT_DROP : fan.y, fan.z, fan.yaw, FIGURE_SCALE, clip, ph - Math.floor(ph));
        });
        crowd.commit();
      }
    },
    dispose() {
      setLive(false);
      showFans(crowd, false);
      const k = clearings.indexOf(clear);
      if (k >= 0) clearings.splice(k, 1);
      for (const fg of Object.values(figs)) {
        setFlash(fg, false);
        disposeFigure(fg);
      }
      for (const m of [...glows, ...bursts, ...stars[DEGEN], ...stars[FOE]]) (m.material as THREE.Material).dispose();
      flashMat.dispose();
      group.removeFromParent();
    },
  };
}
