/*
 * The homes worked out from the city's own data (docs/deeds-plan.md Phase 1), to write the list (scripts/deedhomes.mjs)
 * and to hold the city to it (tests/deedhomes.test.ts). It reads every district's houses, so nothing the site or the
 * server loads imports it: they read the list (deedhomes.ts). DOM-free.
 */
import { at as onBungalow, SPOT } from './bungalowdress';
import { CREST_STREETS } from './crestmont';
import { BUNGALOWS } from './council';
import type { DeedHome, HomeKind } from './deedhomes';
import { ESTATES, toWorld as onEstate } from './estates';
import { MANSIONS, outOf, toWorld as onMansion } from './mansions';
import { SEMIS } from './council';
import { at as onSemi, FRONT } from './semidress';
import { SOUTH_STREETS } from './south';
import { DOOR_U, houseFoot, HOUSES as TERRACES } from './southterraces';
import { HOUSES as SUN_HOUSES, toWorld as onSun } from './sunhouses';
import { SUN_STREETS } from './sunridge';
import { LOTS as SUN_LOTS } from './sunridgelots';
import { HOMES as VILLAGE } from './villageplots';

type Pt = [number, number];
type Street = { id: string; name: string; pts: Pt[] };
type Found = Omit<DeedHome, 'no' | 'street'> & { street: Street };

const mm = (n: number) => Math.round(n * 1000) / 1000 + 0;
const pt = (p: readonly number[]): Pt => [mm(p[0]), mm(p[1])];
const boxOf = (pts: Pt[]): DeedHome['box'] => [mm(Math.min(...pts.map((p) => p[0]))), mm(Math.min(...pts.map((p) => p[1]))), mm(Math.max(...pts.map((p) => p[0]))), mm(Math.max(...pts.map((p) => p[1])))];
/** A house's parts (boxes in its own frame), as points in the world */
const corners = (parts: { u0: number; v0: number; u1: number; v1: number }[], to: (u: number, v: number) => Pt): Pt[] => parts.flatMap((p) => [to(p.u0, p.v0), to(p.u1, p.v0), to(p.u1, p.v1), to(p.u0, p.v1)]);

const STREETS: Street[] = [...SOUTH_STREETS, ...SUN_STREETS, ...CREST_STREETS];
const streetOf = (id: string): Street => {
  const s = STREETS.find((q) => q.id === id);
  if (!s?.name) throw new Error(`No street called ${id}`);
  return s;
};
/** How far off a street's line a point is, and how far along it the nearest place is */
function along(s: Street, [x, z]: Pt): { d: number; t: number } {
  let best = { d: Infinity, t: 0 };
  let t = 0;
  for (let i = 1; i < s.pts.length; i++) {
    const [[ax, az], [bx, bz]] = [s.pts[i - 1], s.pts[i]];
    const l = Math.hypot(bx - ax, bz - az);
    const k = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (l * l))) : 0;
    const d = Math.hypot(x - ax - (bx - ax) * k, z - az - (bz - az) * k);
    if (d < best.d) best = { d, t: t + k * l };
    t += l;
  }
  return best;
}
/** The street a house faces, for the houses that don't say: the first met going straight out of its front door */
function faces(streets: Street[], door: Pt, out: Pt): Street {
  for (let r = 1; r < 60; r += 0.5) {
    const s = streets.find((q) => along(q, [door[0] + out[0] * r, door[1] + out[1] * r]).d < 1);
    if (s) return s;
  }
  throw new Error(`No street in front of ${door}`);
}

export function cityHomes(): DeedHome[] {
  const found: Found[] = [];
  const add = (id: string, kind: HomeKind, area: string, street: Street, door: Pt, out: readonly number[], pts: Pt[]) => found.push({ id, kind, area, street, door: pt(door), out: pt(out), box: boxOf(pts) });

  for (const h of VILLAGE) {
    if (h.kind === 'bungalow') {
      const b = BUNGALOWS.find((q) => q.id === h.id)!;
      add(h.id, 'bungalow', 'Endswood', streetOf(b.street), onBungalow(b, SPOT.door, 0), b.face, h.foot);
    } else {
      // (its pair's left half as you face it is `-a`, the right `-b`: villageplots.ts, semidress.ts)
      const s = SEMIS.find((q) => h.id.startsWith(`${q.id}-`))!;
      add(h.id, 'semi', 'Endswood', streetOf(s.street), onSemi(s, (h.id.endsWith('a') ? -1 : 1) * FRONT.door, 0), s.face, h.foot);
    }
  }
  for (const h of TERRACES) add(h.id, 'terrace', "Aldwyn's Green", streetOf(h.street), [h.at[0] - h.face[1] * DOOR_U, h.at[1] + h.face[0] * DOOR_U], h.face, houseFoot(h));
  for (const h of SUN_HOUSES) {
    const lot = SUN_LOTS.find((l) => l.id === h.lot)!;
    add(h.id, 'suburb', 'Sunridge', streetOf(lot.street), onSun(h, h.door.u, h.door.v), [-h.v[0], -h.v[1]], corners(h.parts, (u, v) => onSun(h, u, v)));
  }
  for (const e of ESTATES) {
    const { main, wing, tower } = e.house;
    const door = onEstate(e, e.hc, main.v0) as Pt;
    const front = onEstate(e, e.hc, main.v0 + 1);
    const out: Pt = [front[0] - door[0], front[1] - door[1]];
    add(e.id, 'estate', 'Crestmont', faces(CREST_STREETS, door, out), door, out, corners([main, ...(wing ? [wing] : []), ...(tower ? [tower] : [])], (u, v) => onEstate(e, u, v) as Pt));
  }
  for (const m of MANSIONS) {
    const main = m.parts[0];
    add(m.id, 'mansion', 'Crestmont', streetOf(m.road), onMansion(m, (main.u0 + main.u1) / 2, main.v0) as Pt, outOf(m.face), corners(m.parts, (u, v) => onMansion(m, u, v) as Pt));
  }

  // Numbered along each street, from its start (two abreast: in the order found)
  const no = new Map<string, number>();
  const byStreet = new Map<Street, Found[]>();
  for (const h of found) byStreet.set(h.street, [...(byStreet.get(h.street) ?? []), h]);
  for (const [s, homes] of byStreet)
    homes
      .map((h) => ({ h, t: along(s, h.door).t }))
      .sort((a, b) => a.t - b.t)
      .forEach(({ h }, i) => no.set(h.id, i + 1));
  return found.map(({ id, kind, area, street, door, out, box }) => ({ id, kind, area, street: street.name, no: no.get(id)!, door, out, box }));
}
