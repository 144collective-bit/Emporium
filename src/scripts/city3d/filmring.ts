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
 */
import * as THREE from 'three';
import { createCrowd, HIP_HEIGHT, loadHeads, lookOutfit, type Crowd } from './character';
import { crewOutfit } from './crew';
import { cityOutfit, districtAt, seeded } from './crowdlook';
import { secondsOf, type CrowdClip } from './crowdclips';
import { FIGURE_SCALE } from './figure';
import { createFighterFigure, disposeFigure, drawFighter, resetFigure, blocked, type FighterFigure } from './fight-figure';
import { T } from './fight-sim';
import { fightSpan, fightTime, type Film } from './film';
import { CANVAS, DEGEN, FOE, fanCheers, fightRun, RINGSIDE, stateAt, type FightRun } from './filmfight';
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
    for (const id of [DEGEN, FOE] as const) drawFighter(figs[id], stateAt(id === DEGEN ? run!.degen : run!.foe, to), dt, PRE + to);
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
      if (f.fight.crowd) {
        const k = Math.max(0, s);
        RINGSIDE.forEach((fan, i) => {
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
      for (const fg of Object.values(figs)) disposeFigure(fg);
      group.removeFromParent();
    },
  };
}
