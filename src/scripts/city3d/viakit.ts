/*
 * The motorway's high-tech kit (docs/exits-plan.md Phase 7b2; DOM-free, tested in tests/viakit.test.ts; read by
 * viaduct3d.ts, the highway drawing's chunk only, like viasigns.ts):
 *
 * - `SMART_GANTRIES`: a gantry over each carriageway ahead of every interchange's advance sign, a lane signal over each
 *   of its three lanes (`LANE_SIGNALS`: a green arrow down; the heads can show a red X or a diagonal arrow to move
 *   over, never a number), kept off the metro overhead, the deck's lamps, the parapet's openings and the signs'
 *   gantries.
 * - `STUDS`: LED road studs along the deck's lane lines and edges every `STUD.gap` and down each gore's edges, small
 *   and glowing at night (minimal bloom: tiny), near only.
 * - `CCTV_MASTS`: a camera mast on the median at each interchange and on each corner, clear of the lamps, the
 *   gantries and the metro.
 * - `CHEVRONS`: black-and-yellow curve chevrons round the ring's four corners (radius 70, tight for its speed: docs/
 *   exits-plan.md "The ring's corners"), on each carriageway's outside edge of the bend (the inner carriageway's on the
 *   median, the outer's on the parapet), facing its traffic, pointing into the turn.
 */
import { DECK_HALF, RING_CORNERS, ringAt, ringPoint, ringS, sGap, wrapS, type Pt } from './viaduct';
import { DECK_LAMPS } from './viapiers';
import { deckOpen } from './viaground';
import { DECK3, SIDE_MID } from './exits2';
import { EXIT_SIGNS, EXIT_XS } from './exitsigns';
import { GANTRIES, GANTRY, METRO_S } from './viasigns';

const nearMetro = (s: number, m: number) => METRO_S.some((ms) => Math.abs(sGap(s, ms)) < m);
const nearLamp = (s: number, m: number) => DECK_LAMPS.some(([x, z]) => Math.abs(sGap(ringS(x, z).s, s)) < m);
const nearGantry = (s: number, m: number) => GANTRIES.some((g) => Math.abs(sGap(g.s, s)) < m);

/* ---------- Smart gantries ---------- */

/** How far ahead of an exit's advance gantry its smart gantry stands, and the clear it keeps from the signs' gantries */
export const SMART = { ahead: 70, clear: 25 };
export type Aspect = 'arrow' | 'cross' | 'diagonal';
export interface SmartGantry {
  id: string;
  /** The exit it stands ahead of */
  exit: string;
  q: 1 | -1;
  dir: 1 | -1;
  s: number;
}
export const SMART_GANTRIES: SmartGantry[] = EXIT_SIGNS.flatMap((e): SmartGantry[] => {
  const adv = GANTRIES.find((g) => g.exit === e.label && g.kind === 'advance');
  if (!adv) return [];
  const want = adv.s - e.dir * SMART.ahead;
  for (let k = 0; k < 80; k++)
    for (const sg of k ? [1, -1] : [1]) {
      const s = wrapS(want - e.dir * k * sg);
      if (!nearMetro(s, GANTRY.metro) && !nearLamp(s, GANTRY.lamp) && !deckOpen(e.q, s) && !nearGantry(s, SMART.clear)) return [{ id: `smart-${e.label}`, exit: e.label, q: e.q, dir: e.dir, s }];
    }
  return [];
});
/** The lane signals over a smart gantry's lanes, the inner first (where each head hangs across the ring, its aspect) */
export const LANE_SIGNALS = (g: SmartGantry): { o: number; aspect: Aspect }[] => DECK3.laneMids.map((m) => ({ o: g.q * m, aspect: 'arrow' }));

/* ---------- LED road studs ---------- */

/** Between the studs along a line, their size, and the lines they run along (across the ring, each carriageway) */
export const STUD = { gap: 6, gore: 2.5, w: 0.2, d: 0.14, h: 0.025 };
/** Where across the ring the studs run on each carriageway: by the median, between the lanes and by the edge */
export const STUD_LINES: number[] = [0.12 + DECK3.laneMids[0] - (DECK3.laneMids[1] - DECK3.laneMids[0]) / 2, ...DECK3.laneMids.slice(0, -1).map((m, i) => (m + DECK3.laneMids[i + 1]) / 2), DECK3.laneMids.at(-1)! + (DECK3.laneMids[1] - DECK3.laneMids[0]) / 2];
/** The studs along the ring between `s0` and `s1` (s, o) */
export function studsAlong(s0: number, s1: number): [number, number][] {
  const out: [number, number][] = [];
  for (let s = Math.ceil(s0 / STUD.gap) * STUD.gap; s < s1; s += STUD.gap) for (const q of [-1, 1]) for (const o of STUD_LINES) out.push([s, q * o]);
  return out;
}

/** Studs down each gore's two long edges, from its nose (x, z), every `STUD.gore` */
export const GORE_STUDS: Pt[] = EXIT_XS.flatMap((x) =>
  x.gores.flatMap((g) => {
    const [nose, a, b] = g.wedge;
    return [a, b].flatMap((c) => {
      const len = Math.hypot(c[0] - nose[0], c[1] - nose[1]);
      const n = Math.floor(len / STUD.gore);
      return Array.from({ length: n }, (_, k): Pt => [nose[0] + ((c[0] - nose[0]) * (k + 0.5)) / n, nose[1] + ((c[1] - nose[1]) * (k + 0.5)) / n]);
    });
  })
);

/* ---------- CCTV masts ---------- */

/** A mast's height over the deck and the clear it keeps along the ring from the lamps, the gantries and the metro */
export const MAST = { h: 7.5, lamp: 3, gantry: 10, metro: 12 };
export const CCTV_MASTS: { id: string; s: number }[] = (() => {
  const wants = [...Object.entries(SIDE_MID).map(([k, s]) => [`cctv-${k}`, s] as const), ...RING_CORNERS.map(([a, b], i) => [`cctv-corner-${i}`, (a + b) / 2] as const)];
  return wants.flatMap(([id, want]) => {
    for (let k = 0; k < 60; k++)
      for (const sg of k ? [1, -1] : [1]) {
        const s = wrapS(want + k * sg);
        if (!nearLamp(s, MAST.lamp) && !nearGantry(s, MAST.gantry) && !SMART_GANTRIES.some((g) => Math.abs(sGap(g.s, s)) < MAST.gantry) && !nearMetro(s, MAST.metro)) return [{ id, s }];
      }
    return [];
  });
})();

/* ---------- Curve chevrons ---------- */

/** Between the chevrons round a corner, their board, the height of its middle over the deck, and the lamps' clear */
export const CHEVRON = { gap: 9, w: 0.75, h: 0.9, up: 1.35, lamp: 1.2, ends: 4 };
export interface Chevron {
  s: number;
  /** Its carriageway, where across the ring it stands, the way it faces (its traffic coming) and where it points */
  q: 1 | -1;
  o: number;
  face: Pt;
  into: Pt;
}
export const CHEVRONS: Chevron[] = RING_CORNERS.flatMap(([a, b]) => {
  const out: Chevron[] = [];
  for (let s = a + CHEVRON.ends; s <= b - CHEVRON.ends; s += CHEVRON.gap)
    for (const q of [-1, 1] as const) {
      // (the inner carriageway's on the median's edge on its side, the outer's on the parapet: both the bend's outside)
      const o = q < 0 ? -0.3 : DECK_HALF - 0.2;
      if (q < 0 && nearLamp(s, CHEVRON.lamp)) continue;
      if (q > 0 && deckOpen(q, s)) continue;
      const r = ringAt(s);
      const dir = q < 0 ? 1 : -1;
      out.push({ s: wrapS(s), q, o, face: [-r.tx * dir, -r.tz * dir], into: [-r.nx, -r.nz] });
    }
  return out;
});
/** Where a chevron's board stands (x, z) */
export const chevronAt = (c: Chevron): Pt => ringPoint(c.s, c.o);
