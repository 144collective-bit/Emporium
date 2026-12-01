/*
 * Knob Hill on paper (docs/golf-game-plan.md, the polish's pass 4): the course drawn top-down as SVG from its own
 * data (golf.ts), for the clubhouse's menu (a hole picked on it) and a hole's card (its shots drawn on it). DOM-free
 * (on `DOM_FREE`): it only writes strings; golfgame.ts puts them in the page and lights the hole picked.
 *
 * - `courseSvg()`: the course's land, its lakes, each hole (its fairway, its tee, its green, its bunkers, its pin, its
 *   number) in a group of its own (`data-hole`, its index), north up, the whole course in view.
 * - `holeSvg()`: one hole cropped to itself, the shots played on it as a line of dots from the tee to where it ended.
 *
 * Points are rounded to a tenth of a tile; a hole's shapes are worked out once (`HOLE_PARTS`).
 */
import { COURSE, COURSE_RECT, HOLES, LAKES, along, bunkersOf, fairwayEnd, fairwayHalf, greenOutline, lengthOf, shapeOutline, teeOutline, type Hole, type Lake, type Pt } from './golf';

/** The map's colours: the land, the rough round the holes, fairway, green, sand, water, tee, ink */
export const MAP_COLOURS = { land: '#24502f', fairway: '#5cbf5c', green: '#7ee08e', sand: '#efdca2', water: '#3a8fd8', tee: '#a6e57c', ink: '#0c0d10', pin: '#ffc531' };

const n1 = (v: number) => Math.round(v * 10) / 10;
const pts = (p: readonly Pt[]) => p.map(([x, z]) => `${n1(x)},${n1(z)}`).join(' ');

/** A lake's shore (where `lakeAt()` is 1), `n` points round */
export function lakeShore(l: Lake, n = 48): Pt[] {
  const [c, s] = [Math.cos(l.turn), Math.sin(l.turn)];
  const seed = l.at[0] * 0.013 + l.at[1] * 0.007;
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + 0.1 * Math.sin(3 * a + seed * 7) + 0.06 * Math.sin(5 * a + seed * 13);
    const [u, v] = [Math.cos(a) * k * l.r[0], Math.sin(a) * k * l.r[1]];
    out.push([l.at[0] + u * c - v * s, l.at[1] + u * s + v * c]);
  }
  return out;
}

/** A hole's fairway as a shape: its line from the fairway's start to its end, its half width either side */
export function fairwayShape(h: Hole): Pt[] {
  if (!h.fairway) return [];
  const [a, b] = [h.fairway.from, Math.min(lengthOf(h) - 1, fairwayEnd(h))];
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let s = a; s <= b + 0.01; s += Math.max(2, (b - a) / 40)) {
    const p = along(h, Math.min(s, b));
    const w = fairwayHalf(h, Math.min(s, b));
    const [cx, cz] = [-p.dir[1], p.dir[0]];
    left.push([p.at[0] + cx * w, p.at[1] + cz * w]);
    right.push([p.at[0] - cx * w, p.at[1] - cz * w]);
  }
  return [...left, ...right.reverse()];
}

interface Parts {
  fairway: string;
  tee: string;
  green: string;
  bunkers: string[];
  /** The hole's line (tee to green), its tee and green, its box */
  line: string;
  tee0: Pt;
  green0: Pt;
  box: [number, number, number, number];
}
const HOLE_PARTS = new Map<Hole, Parts>();
function partsOf(h: Hole): Parts {
  let p = HOLE_PARTS.get(h);
  if (p) return p;
  const fw = fairwayShape(h);
  const g = greenOutline(h, 0, 32);
  const t = teeOutline(h, 0, 3);
  const bs = bunkersOf(h).map((b) => shapeOutline(b.at, b.dir, b.r, b.lobes, 0, 20));
  const all = [...fw, ...g, ...t, ...bs.flat(), ...h.line];
  const xs = all.map((q) => q[0]);
  const zs = all.map((q) => q[1]);
  p = {
    fairway: fw.length ? pts(fw) : '',
    tee: pts(t),
    green: pts(g),
    bunkers: bs.map(pts),
    line: pts(h.line),
    tee0: h.line[0],
    green0: h.line.at(-1)!,
    box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)],
  };
  HOLE_PARTS.set(h, p);
  return p;
}

/** One hole's shapes (its fairway, tee, green, bunkers; its line faint, so a par 3's carry reads) */
function holeShapes(h: Hole): string {
  const p = partsOf(h);
  const C = MAP_COLOURS;
  return (
    `<polyline class="gm-line" points="${p.line}" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="1.2" stroke-dasharray="3 3"/>` +
    (p.fairway ? `<polygon class="gm-fairway" points="${p.fairway}" fill="${C.fairway}"/>` : '') +
    p.bunkers.map((b) => `<polygon points="${b}" fill="${C.sand}"/>`).join('') +
    `<polygon class="gm-tee" points="${p.tee}" fill="${C.tee}" stroke="${C.ink}" stroke-width="0.6"/>` +
    `<polygon class="gm-green" points="${p.green}" fill="${C.green}" stroke="${C.ink}" stroke-width="0.6"/>`
  );
}
/** A hole's pin (a flag) and its number (a badge by its tee) */
function holeMarks(h: Hole, pin: Pt, badge: number): string {
  const p = partsOf(h);
  const C = MAP_COLOURS;
  // (the badge set back off the tee, the way away from the green)
  const d = along(h, 0).dir;
  const [bx, bz] = [p.tee0[0] - d[0] * 9, p.tee0[1] - d[1] * 9];
  return (
    `<g class="gm-pin"><line x1="${n1(pin[0])}" y1="${n1(pin[1])}" x2="${n1(pin[0])}" y2="${n1(pin[1] - 7)}" stroke="${C.ink}" stroke-width="0.9"/><polygon points="${n1(pin[0])},${n1(pin[1] - 7)} ${n1(pin[0] + 4.5)},${n1(pin[1] - 5.6)} ${n1(pin[0])},${n1(pin[1] - 4.2)}" fill="${C.pin}" stroke="${C.ink}" stroke-width="0.4"/></g>` +
    `<g class="gm-badge"><circle cx="${n1(bx)}" cy="${n1(bz)}" r="${badge}" fill="${C.ink}" stroke="#ffffff" stroke-width="0.9"/><text x="${n1(bx)}" y="${n1(bz)}" fill="#ffffff" font-size="${n1(badge * 1.15)}" font-weight="800" text-anchor="middle" dominant-baseline="central">${h.n}</text></g>`
  );
}

/** The whole course: its land, lakes and holes, each hole a group (`data-hole`: its index in `HOLES`) to pick */
export function courseSvg(pinOf: (i: number) => Pt): string {
  const [x0, z0, x1, z1] = COURSE_RECT;
  const pad = 12;
  const C = MAP_COLOURS;
  const vb = `${n1(x0 - pad)} ${n1(z0 - pad)} ${n1(x1 - x0 + pad * 2)} ${n1(z1 - z0 + pad * 2)}`;
  const holes = HOLES.map((h, i) => `<g class="gm-hole" data-hole="${i}">${holeShapes(h)}${holeMarks(h, pinOf(i), 7)}<polyline class="gm-hit" points="${partsOf(h).line}" fill="none" stroke="transparent" stroke-width="22"/></g>`).join('');
  return (
    `<svg class="gm" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Knob Hill, its eighteen holes">` +
    `<polygon class="gm-land" points="${pts(COURSE)}" fill="${C.land}" stroke="${C.ink}" stroke-width="1.4"/>` +
    LAKES.map((l) => `<polygon class="gm-water" points="${pts(lakeShore(l))}" fill="${C.water}" stroke="${C.ink}" stroke-width="0.8"/>`).join('') +
    holes +
    `</svg>`
  );
}

/** One hole cropped to itself, the shots played on it (`shots`: where each was played from, then where it ended) */
export function holeSvg(i: number, pin: Pt, shots: readonly Pt[] = []): string {
  const h = HOLES[i];
  const p = partsOf(h);
  const C = MAP_COLOURS;
  const all = [p.box[0], p.box[1], p.box[2], p.box[3]];
  const [x0, z0, x1, z1] = [Math.min(all[0], ...shots.map((s) => s[0])), Math.min(all[1], ...shots.map((s) => s[1])), Math.max(all[2], ...shots.map((s) => s[0])), Math.max(all[3], ...shots.map((s) => s[1]))];
  const pad = 14;
  const vb = `${n1(x0 - pad)} ${n1(z0 - pad)} ${n1(x1 - x0 + pad * 2)} ${n1(z1 - z0 + pad * 2)}`;
  // (the land behind it the course's own, the lakes near it)
  const near = LAKES.filter((l) => l.at[0] > x0 - 60 && l.at[0] < x1 + 60 && l.at[1] > z0 - 60 && l.at[1] < z1 + 60);
  const shotLine = shots.length > 1 ? `<polyline class="gm-shots" points="${pts(shots)}" fill="none" stroke="${C.pin}" stroke-width="1.6" stroke-linejoin="round"/>` + shots.map((s, k) => `<circle cx="${n1(s[0])}" cy="${n1(s[1])}" r="${k === 0 ? 2 : 1.7}" fill="${k === shots.length - 1 ? '#ffffff' : C.pin}" stroke="${C.ink}" stroke-width="0.5"/>`).join('') : '';
  return (
    `<svg class="gm gm-one" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Hole ${h.n}${shots.length > 1 ? ' and your shots' : ''}">` +
    `<polygon points="${pts(COURSE)}" fill="${C.land}" stroke="${C.ink}" stroke-width="1"/>` +
    near.map((l) => `<polygon points="${pts(lakeShore(l))}" fill="${C.water}" stroke="${C.ink}" stroke-width="0.6"/>`).join('') +
    holeShapes(h) +
    holeMarks(h, pin, 6) +
    shotLine +
    `</svg>`
  );
}
