/*
 * A film's race drawn (docs/film-plan.md Phase 7; its rules in filmrace.ts): Degen and seven of the grid's regulars in
 * their karts at Riverside Raceway, each placed where the seeded race has it, their wheels turning, the drivers leaning
 * into the bends and looking through them, the boost's flames. Its own chunk, fetched by the director when a film has a
 * race.
 *
 * Everything is worked out from the race's own clock each frame (the karts' roll into a drift and their pitch under
 * the throttle from a few ticks round it, not from the frames before), so a scrub, a jump of the race's clock at a cut
 * and an export all draw the same.
 */
import * as THREE from 'three';
import { createDegen, loadHeads, lookOutfit, type Degen, type Outfit } from './character';
import { playerDegen } from './playerfig';
import { createKart, type Kart } from './karts';
import { actionSpan, CO_STARS, raceClock, type Film } from './film';
import { kartAt, paintOf, raceCrew, raceRivals, raceRun, type RaceRun } from './filmrace';
import { TICK } from './kart-sim';
import { DEFAULT_LOOK as KART_LOOK } from './mykart';
import { fx, glowMat } from './kit';
import { DEFAULT_LOOK } from '../net/profile-data';
import { CHARACTER_LOOKS } from '../net/swatches';

/** What the race's drawing is made from: its karts, paint and what Degen wears (a new one, new karts) */
export const raceKey = (f: Film) => (f.race ? `${f.race.course}/${f.race.kart}/${f.race.paint}/${f.race.seed}/${f.race.costars ? 'co' : ''}/${JSON.stringify(f.look ?? null)}` : '');

export interface RaceScene {
  /** The race at `t` seconds into the film */
  pose(film: Film, t: number): void;
  dispose(): void;
}

/** Degen as a driver (kart.ts's own): the stock helmet and race suit over his look, nothing under the helmet (a
 * co-star's suit in their own top's colour, their own head bare: a character wears no helmet) */
function driverOutfit(o: Outfit, suit = KART_LOOK.suit): Outfit {
  const k = KART_LOOK;
  return { ...o, kind: 'track', top: suit, bottoms: 'trackpants', bottom: suit, helmet: k.helmet, cap: undefined, beanie: undefined, bucket: undefined, hood: false, headphones: undefined, backpack: undefined, crossbody: undefined, board: undefined, duffel: undefined };
}

/** How far either side (seconds) a kart's roll and pitch are taken from, so a drift's flick eases in */
const EASE = 0.12;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

interface View {
  kart: Kart;
  holder: THREE.Group;
  degen: Degen;
  flames: THREE.Mesh[];
}

export async function makeRace(scene: THREE.Scene, film: Film): Promise<RaceScene> {
  const g0 = film.race!;
  const run: RaceRun = raceRun(g0);
  const look = lookOutfit(film.look ?? DEFAULT_LOOK);
  // (the co-stars at the wheel of the two he races most: Phase 4f)
  const crew: number[] = g0.costars ? raceCrew(run) : [];
  if (look.character || crew.length) await loadHeads().catch(() => null);
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const flameGeo = new THREE.ConeGeometry(0.07, 0.34, 7).rotateZ(Math.PI / 2);
  const flameMat = glowMat('#ff9a3d', 0.9, null);
  const trailMat = glowMat(KART_LOOK.trail, 0.9, null);
  const rivals = raceRivals();
  const views: View[] = [];
  for (let i = 0; i < run.karts; i++) {
    const me = i === run.me;
    const r = rivals[i];
    const kart = createKart(me ? g0.kart : r.kart, paintOf(me ? g0.paint : r.paint), { detail: 2 });
    const holder = new THREE.Group();
    holder.add(kart.group);
    group.add(holder);
    kart.setNumber(me ? KART_LOOK.number : i + 1);
    if (me) {
      kart.dress(KART_LOOK);
      kart.glow(film.night);
    }
    const co = crew.indexOf(i);
    const coLook = co >= 0 ? { ...DEFAULT_LOOK, ...CHARACTER_LOOKS[CO_STARS[co]] } : null;
    const degen = (me ? playerDegen : createDegen)(me ? driverOutfit(look) : coLook ? driverOutfit(lookOutfit(coLook), coLook.top) : r.outfit, me || coLook ? 2 : 1);
    kart.seat(degen);
    const flames = kart.exhausts.map(([x, y, z]) => {
      const f = fx(new THREE.Mesh(flameGeo, me ? trailMat : flameMat));
      f.position.set(x - 0.17, y, z);
      f.visible = false;
      kart.group.add(f);
      return f;
    });
    views.push({ kart, holder, degen, flames });
  }
  let last = -1;

  return {
    pose(f: Film, t: number) {
      const span = actionSpan(f, 'race');
      const on = !!span && t >= span[0] - 0.05 && t <= span[1] + 0.05;
      group.visible = on;
      if (!on) return;
      const s = Math.max(0, raceClock(f, t));
      const u = s / TICK;
      // (the wheels turn by the distance since the last frame: none across a jump)
      const dt = last >= 0 && s >= last && s - last < 0.25 ? s - last : 0;
      last = s;
      const e = EASE / TICK;
      views.forEach((v, i) => {
        const k = kartAt(run, i, u);
        v.holder.position.set(k.x, k.y, k.z);
        v.holder.rotation.y = k.yaw;
        // Roll: into the drift, out of a plain corner (kart.ts's), eased over a few ticks
        let roll = 0;
        for (const o of [-e, -e / 2, 0, e / 2, e]) {
          const q = kartAt(run, i, u + o);
          roll += q.drift * 0.13 - clamp(q.steer * q.speed * 0.006, -0.06, 0.06);
        }
        roll /= 5;
        // Pitch: squatting back under the throttle and a boost, dipping under the brakes
        const a = (kartAt(run, i, u + e).speed - kartAt(run, i, u - e).speed) / (2 * EASE);
        const pitch = clamp(a * 0.008, -0.06, 0.06) + (k.boost ? 0.05 : 0);
        v.kart.group.rotation.set(roll - k.roll, 0, pitch);
        v.kart.drive(k.speed * dt, -k.steer * 0.42);
        v.kart.lean(k.drift !== 0 ? k.drift : k.steer * 0.4);
        v.kart.look(-k.steer * 0.45 - k.drift * 0.3);
        // (the flames flicker by the clock, the same each take)
        const flick = 0.8 + 0.5 * (0.5 + 0.5 * Math.sin(s * 53 + i * 1.7));
        for (const fl of v.flames) {
          fl.visible = k.boost;
          if (k.boost) fl.scale.set(flick, flick * 0.8, flick * 0.8);
        }
      });
    },
    dispose() {
      scene.remove(group);
      for (const v of views) {
        v.kart.seat(null);
        v.kart.dispose();
        v.degen.dispose?.();
      }
      flameGeo.dispose();
      flameMat.dispose();
      trailMat.dispose();
    },
  };
}
