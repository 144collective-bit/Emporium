/*
 * Crestmont's streets drawn (docs/crestmont-plan.md Phase 2; the data is crestmont.ts), a district loaded as you
 * approach (districts.ts `LAZY_DISTRICTS`), as sites (tilework.ts): the Flats' streets (asphalt, a yellow centre
 * line down each, the boulevard's planted median broken at its junctions, zebras on every arm of the lit junctions
 * at the avenues, Foothill Road), and the hill roads following their beds up the hills (terrain.ts: the asphalt
 * laid on the ground's own height, white edge lines, a yellow centre line). Clean, like Uptown's: no wear. Its
 * lamps are placed at the boot (index.ts, `CREST_LAMPS`).
 */
import * as THREE from 'three';
import type { Tick } from './world';
import { Batch, neon, toon } from './kit';
import { site } from './tilework';
import { offsetLine, type Pt } from './streetplan';
import { along, dashes, pieces, ribbon, unit } from './roads3d';
import { EW_ROADS, MEDIAN } from './layout';
import { SLAB } from './world';
import { heightAt } from './terrain';
import { drawnAt } from './drawn';
import { ROAD_LIFT, STEP, resample } from './crestdrape';
import { registerLandscape } from './landscape3d';
import { registerCoral } from './coral3d';
import { registerEstates } from './estates3d';
import { registerMansions } from './mansions3d';
import { registerSites } from './crestsites3d';
import { registerLife } from './crestlife3d';
import { registerCover, registerGardens, registerLand } from './crestgardens3d';
import { LAND_SOLIDS } from './crestland';
import { TERRACE_SOLIDS } from './crestbanks';
import { GARDEN_SOLIDS } from './crestgardens';
import { addSolids } from './solids';
import { GATEWAY_SOLIDS, WING_SOLIDS } from './crestgate';
import { tagClimb } from './climbable';
import { MANSION_PIERS } from './crestgrand';
import { registerGate } from './crestgate3d';
import { registerCable } from './cablecar3d';
import { registerWalk } from './crestwalk3d';
import { registerLeisure } from './crestleisure3d';
import { CABLE_SOLIDS } from './cableline';
import { CREST_CROSSINGS, FLATS_STREETS, FOOTHILL_Z, HILL_ROADS } from './crestmont';
import { COVER, KERB, ROAD } from './palette';

export const SELF = import.meta.url;

/** The Flats' asphalt, level with the city's other district streets */
const Y = 0.031;
/** How far over the hills' ground the hill roads' asphalt lies */
const ON = ROAD_LIFT;
export function register({ low, scene, tick }: { low: boolean; scene: THREE.Scene | null; tick?: (f: Tick) => void }) {
  // The palms, jacarandas, oaks and scrub, the hill roads' walls and rails (Phase 3: landscape3d.ts)
  registerLandscape(low);
  // The Drive: the boutiques, Via Coral, the bays and their cars (Phase 4: coral3d.ts)
  registerCoral(low, scene);
  // The Flats' estates (Phase 5: estates3d.ts)
  registerEstates(low, scene);
  // The hills' mansions (Phase 6: mansions3d.ts)
  registerMansions(low, scene);
  // The landmarks: the grand hotel, the civic hall, the country club, the overlook, the reservoir (Phase 7: crestsites3d.ts)
  registerSites(low, scene);
  // Its life: the dogs on their leads, the gardeners' wheelbarrows (Phase 8: crestlife3d.ts)
  registerLife(scene, tick, low);
  // The gardens round the estates and the mansions (the polish pass: crestgardens3d.ts); on the main thread, what of
  // them is solid joins the grids
  registerGardens(low);
  registerLand(low);
  // The open slopes' drifts, outcrops and footpaths (crestcover.ts)
  registerCover(low);
  // The gateway where the boulevard leaves the bank avenue (the premium upgrade's Phase 1: crestgate3d.ts)
  registerGate(low);
  // Highcrest's cable car (the premium upgrade's Phase 4b: cablecar3d.ts)
  registerCable(low, scene, tick);
  // The Ridgeline Walk, the Belvedere and the Crestmont Glasshouse (the premium upgrade's Phase 5: crestwalk3d.ts)
  registerWalk(low);
  // Its residents at leisure and Ridge Road's cyclists (the premium upgrade's Phase 6: crestleisure3d.ts)
  registerLeisure(scene, tick, low);
  if (scene) addSolids([...GARDEN_SOLIDS, ...LAND_SOLIDS, ...TERRACE_SOLIDS, ...GATEWAY_SOLIDS, ...MANSION_PIERS, ...CABLE_SOLIDS]);
  if (scene) tagClimb(WING_SOLIDS, 'wall');
  const asphalt = toon(ROAD.asphalt);
  const kerbTop = toon(KERB.town);
  const grass = toon(COVER.planted);
  const yellow = neon(ROAD.yellow, 0.9, 1.1);
  const white = toon(ROAD.line);
  const zebra = toon(ROAD.zebra);

  // Where the Flats' streets cross the east-west roads (z) and the boulevard's kerb stops short of them
  const crossZ = EW_ROADS.filter((r) => r.c <= EW_ROADS[3].c).map((r) => ({ z: r.c, half: r.half }));
  const inJunction = (x: number, z: number) =>
    crossZ.some((c) => Math.abs(z - c.z) < c.half + 0.6) ||
    (Math.abs(z - FOOTHILL_Z) < 2.4 && FLATS_STREETS.some((s) => s.id !== 'crest-foothill' && Math.abs(x - s.pts[0][0]) < s.half + 0.6));

  /* ---------- The Flats' streets and Foothill Road ---------- */
  for (const s of FLATS_STREETS) {
    const line = along(s.pts[0], s.pts[1]);
    pieces(line, s.half + 0.5).forEach((pc, k) =>
      site(`crestmont street ${s.id} ${k}`, pc.rect, (into) => {
        const b = new Batch();
        b.add(ribbon(pc.pts, -s.half, s.half, () => Y), asphalt);
        // The boulevard's median, planted, broken at its junctions
        if (s.median) {
          const runs: Pt[][] = [];
          let run: Pt[] = [];
          for (const p of along(pc.pts[0], pc.pts[pc.pts.length - 1], 0.5)) {
            if (inJunction(p[0], p[1]) || Math.abs(p[1] - FOOTHILL_Z) < 3) {
              if (run.length > 1) runs.push(run);
              run = [];
            } else run.push(p);
          }
          if (run.length > 1) runs.push(run);
          for (const r of runs) {
            const [a, c] = [r[0], r[r.length - 1]];
            const mid = [a, c];
            b.add(ribbon(mid, -s.median / 2, s.median / 2, () => SLAB), kerbTop);
            b.add(ribbon(mid, -s.median / 2 + 0.08, s.median / 2 - 0.08, () => SLAB + 0.006), grass);
            // (its kerb's sides down to the asphalt)
            for (const side of [-1, 1]) {
              const [p, q] = offsetLine(mid, (side * s.median) / 2);
              // (wound to face out from the median: west on its west side, east on its east)
              const quad = [p[0], Y, p[1], q[0], Y, q[1], q[0], SLAB, q[1], p[0], Y, p[1], q[0], SLAB, q[1], p[0], SLAB, p[1]];
              const out = (q[1] - p[1]) * side < 0;
              const g = new THREE.BufferGeometry();
              g.setAttribute('position', new THREE.Float32BufferAttribute(out ? quad : [...quad.slice(0, 3), ...quad.slice(6, 9), ...quad.slice(3, 6), ...quad.slice(9, 12), ...quad.slice(15, 18), ...quad.slice(12, 15)], 3));
              g.computeVertexNormals();
              b.add(g, kerbTop);
            }
          }
        }
        // A dashed yellow centre line down a street without a median, clear of its junctions
        const ys: THREE.Matrix4[] = [];
        if (!s.median) dashes(ys, pc.pts, 0, 1.1, 0.55, 0.07, () => Y + 0.006, inJunction);
        b.instances(unit, yellow, ys);
        b.build(into, { cast: false, receive: true });
      })
    );
  }

  // Zebras across every arm of the lit junctions (the Flats' streets at the avenues)
  for (const c of CREST_CROSSINGS) {
    if (!c.lights) continue;
    const ns = FLATS_STREETS.find((s) => c.streets.includes(s.id))!;
    const ew = EW_ROADS.find((r) => r.c === c.at[1])!;
    const zs: THREE.Matrix4[] = [];
    const stripe = (x: number, z: number, w: number, d: number) => zs.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0.04, z), new THREE.Quaternion(), new THREE.Vector3(w, 1, d)));
    // Across the Flats' street (north and south of the avenue), not its median
    for (const dir of [-1, 1]) {
      const z = c.at[1] + dir * (ew.half + 0.75);
      for (let w = -ns.half + 0.16; w < ns.half - 0.1; w += 0.32) if (!ns.median || Math.abs(w) > ns.median / 2 + 0.05) stripe(c.at[0] + w, z, 0.17, 0.55);
    }
    // Across the avenue (east and west of the street), not its median
    for (const dir of [-1, 1]) {
      const x = c.at[0] + dir * (ns.half + 0.75);
      for (let w = -ew.half + 0.16; w < ew.half - 0.1; w += 0.32) if (Math.abs(w) > MEDIAN / 2 + 0.1) stripe(x, c.at[1] + w, 0.55, 0.17);
    }
    const r = 9;
    site(`crestmont crossing ${c.id}`, [c.at[0] - r, c.at[1] - r, c.at[0] + r, c.at[1] + r], (into) => {
      const b = new Batch();
      b.instances(unit, zebra, zs);
      b.build(into, { cast: false, receive: true });
    });
  }

  /* ---------- The hill roads, on their beds ---------- */
  // (over the higher of its bed and the grass as drawn, laid densely: tests/crestdrape.test.ts)
  const ground = (x: number, z: number) => Math.max(heightAt(x, z), drawnAt(x, z)) + ON;
  const atFoot = (_x: number, z: number) => z > FOOTHILL_Z - 3;
  for (const r of HILL_ROADS)
    pieces(resample(r.pts, STEP), r.half + 0.5).forEach((pc, k) =>
      site(`crestmont hill road ${r.id} ${k}`, pc.rect, (into) => {
        const b = new Batch();
        b.add(ribbon(pc.pts, -r.half, r.half, ground), asphalt);
        // White edge lines, a little in from each side, and a dashed yellow centre line (none where it leaves Foothill Road)
        for (const side of [-1, 1]) b.add(ribbon(pc.pts, side * (r.half - 0.2) - 0.05, side * (r.half - 0.2) + 0.05, (x, z) => ground(x, z) + 0.006), white);
        const ys: THREE.Matrix4[] = [];
        dashes(ys, pc.pts, 0, 1.1, 0.55, 0.07, (x, z) => ground(x, z) + 0.008, atFoot);
        b.instances(unit, yellow, ys);
        b.build(into, { cast: false, receive: true });
      })
    );
}
