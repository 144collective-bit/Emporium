/*
 * Ironside Works' power station drawn (docs/industry-plan.md Phase 2; the data is ironpower.ts), from the quarter's
 * chunk (industry3d.ts `register()`), as sites, a piece each:
 *
 * - the turbine hall: dark brick, a stone plinth and cornice, brick piers between tall windows
 *   down both long sides (lit at night), a pitched roof with a glazed monitor along its ridge, a tall steel door in
 *   its east gable and a round window over it;
 * - the boiler house against its south wall: lower, flat-roofed, plain and dark, a row of steel-framed windows high
 *   in it, its doors and vents, a pipe rack (near);
 * - the two chimneys: a brick plinth, a tapering shaft with banded rings, a dark lip and a small red lamp at the top;
 *   rungs up the shaft near only;
 * - the flue from the boiler house to each chimney, on a leg.
 *
 * Walls, roofs, shafts and windows at every distance; piers' caps, rungs, pipes and louvres near only, and phones leave
 * out the finest. Step 2b: the fuel yard, the conveyor, the switchyard and the pylons come with 2c.
 */
import * as THREE from "three";
import { Batch, lit, neon, siteMat, toon } from "./kit";
import { site } from "./tilework";
import { flatRoof } from "./riversidekit";
import { SLAB } from "./world";
import {
  BOILERS,
  CHIMNEY,
  CHIMNEYS,
  FLUE,
  FLUES,
  FLUE_LEGS,
  HALL,
} from "./ironpower";
import type { Rect } from "./industry";

const S = SLAB;
type Pt = [number, number];

const STONE = toon("#b9b1a2");
const BRICK = toon("#55302f");
const PIER = toon("#432426");
const IND = toon("#4a2f35");
const ROOF = toon("#3b3a45");
const RIDGE = toon("#2b2a33");
const STEEL = toon("#2b2a33");
const GREY = toon("#6b6878");
const DOOR = toon("#3b3f4a");
const RUST = toon("#8a4a32");
const SHAFT = toon("#7a4436");
const BAND = toon("#5e3329");
const LIP = toon("#2a2428");
const DUCT = toon("#77747f");
const GLASS = siteMat(
  "ironside-glass",
  lit(toon("#2b3a52", { emissive: "#ffcf8a" }), 0, 0.85),
);
const WARN = neon("#ff2d3a", 0.8, 2.4);

const box = (
  b: Batch,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  m: THREE.Material,
) =>
  b.box(
    Math.min(x0, x1),
    Math.min(y0, y1),
    Math.min(z0, z1),
    Math.abs(x1 - x0),
    Math.abs(y1 - y0),
    Math.abs(z1 - z0),
    m,
  );
/** A flat plane facing n (x, z), its middle at (x, y, z), w x h, laid `off` proud */
function pane(
  b: Batch,
  x: number,
  y: number,
  z: number,
  n: Pt,
  w: number,
  h: number,
  m: THREE.Material,
  off = 0.008,
) {
  b.add(
    new THREE.PlaneGeometry(w, h)
      .rotateY(Math.atan2(n[0], n[1]))
      .translate(x + n[0] * off, y, z + n[1] * off),
    m,
  );
}

/** The turbine hall */
function drawHall(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = HALL.rect;
  const { eaves, ridge } = HALL;
  const zc = (z0 + z1) / 2;
  // (plain brick: the wall atlas's bricks come with a tenement's windows)
  box(b, x0, S, z0, x1, eaves, z1, BRICK);
  // The gables' brick above the eaves: a triangle each end, the brick's own colour
  for (const [x, n] of [
    [x0, -1],
    [x1, 1],
  ] as const) {
    const g = new THREE.BufferGeometry();
    const pts =
      n < 0
        ? [x, eaves, z1, x, eaves, z0, x, ridge - 0.1, zc]
        : [x, eaves, z0, x, eaves, z1, x, ridge - 0.1, zc];
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    g.computeVertexNormals();
    b.add(g, BRICK);
  }
  // The pitched roof, its ridge along the hall (a hair over the walls' tops), and the glazed monitor along the ridge
  const s = new THREE.Shape([
    new THREE.Vector2(-(z0 - 0.35), eaves),
    new THREE.Vector2(-(z1 + 0.35), eaves),
    new THREE.Vector2(-zc, ridge),
  ]);
  b.add(
    new THREE.ExtrudeGeometry(s, { depth: x1 - x0 + 0.7, bevelEnabled: false })
      .rotateY(Math.PI / 2)
      .translate(x0 - 0.35, 0.004, 0),
    ROOF,
  );
  box(b, x0 + 3, ridge - 0.5, zc - 1.1, x1 - 3, ridge + 0.55, zc + 1.1, RIDGE);
  for (const [z, n] of [
    [zc - 1.1, -1],
    [zc + 1.1, 1],
  ] as const)
    pane(b, (x0 + x1) / 2, ridge + 0.12, z, [0, n], x1 - x0 - 6.6, 0.5, GLASS);
  box(
    b,
    x0 + 2.8,
    ridge + 0.55,
    zc - 1.25,
    x1 - 2.8,
    ridge + 0.66,
    zc + 1.25,
    ROOF,
  );
  // A stone plinth and a cornice under the eaves, all round
  box(b, x0 - 0.06, S, z0 - 0.06, x1 + 0.06, S + 0.7, z1 + 0.06, STONE);
  box(
    b,
    x0 - 0.1,
    eaves - 0.45,
    z0 - 0.1,
    x1 + 0.1,
    eaves - 0.2,
    z1 + 0.1,
    STONE,
  );
  box(b, x0 - 0.04, S + 1.3, z0 - 0.04, x1 + 0.04, S + 1.46, z1 + 0.04, STONE);
  // Down the long sides: brick piers, a tall window in each bay (the south side's from over the boiler house's roof)
  const bays = 8;
  const bay = (x1 - x0) / bays;
  for (const [z, n, sill] of [
    [z0, -1, S + 1.6],
    [z1, 1, BOILERS.h + 0.5],
  ] as const) {
    for (let i = 0; i <= bays; i++) {
      const x = x0 + i * bay;
      const on =
        z1 === z && x > BOILERS.rect[0] - 0.4 && x < BOILERS.rect[2] + 0.4
          ? BOILERS.h
          : S;
      box(b, x - 0.35, on, z + n * 0.22, x + 0.35, eaves - 0.45, z, PIER);
    }
    for (let i = 0; i < bays; i++) {
      const x = x0 + (i + 0.5) * bay;
      const top = eaves - 0.9;
      // (the south side's where the boiler house doesn't cover the wall are tall too)
      const from =
        n > 0 && (x < BOILERS.rect[0] || x > BOILERS.rect[2]) ? S + 1.6 : sill;
      pane(b, x, (from + top) / 2, z, [0, n], bay - 1.5, top - from, GLASS);
      box(
        b,
        x - (bay - 1.5) / 2 - 0.06,
        from - 0.14,
        z,
        x + (bay - 1.5) / 2 + 0.06,
        from,
        z + n * 0.16,
        STONE,
      );
    }
  }
  // The east gable: a tall steel door, a round window over it; the west gable's round window
  // (proud of the plinth and the string course, which stop at it)
  box(b, x1, S, zc - 2.6, x1 + 0.1, S + 5.2, zc + 2.6, DOOR);
  box(b, x1, S + 5.2, zc - 2.8, x1 + 0.14, S + 5.45, zc + 2.8, STEEL);
  for (const [x, n] of [
    [x0, -1],
    [x1, 1],
  ] as const) {
    b.add(
      new THREE.CircleGeometry(1.1, 16)
        .rotateY(Math.atan2(n, 0))
        .translate(x + n * 0.012, eaves - 1.5, zc),
      GLASS,
    );
    b.add(
      new THREE.RingGeometry(1.1, 1.32, 16)
        .rotateY(Math.atan2(n, 0))
        .translate(x + n * 0.016, eaves - 1.5, zc),
      STONE,
    );
  }
  b.detail(() => {
    // The windows' bars, the door's ribs and its track, the piers' caps
    for (const [z, n, sill] of [
      [z0, -1, S + 1.6],
      [z1, 1, BOILERS.h + 0.5],
    ] as const)
      for (let i = 0; i < bays; i++) {
        const x = x0 + (i + 0.5) * bay;
        const from =
          n > 0 && (x < BOILERS.rect[0] || x > BOILERS.rect[2])
            ? S + 1.6
            : sill;
        const top = eaves - 0.9;
        pane(b, x, (from + top) / 2, z, [0, n], 0.07, top - from, STEEL, 0.014);
        // (phones: every other transom)
        for (let y = from + 1.1; y < top - 0.3; y += low ? 2.2 : 1.1)
          pane(b, x, y, z, [0, n], bay - 1.5, 0.06, STEEL, 0.014);
      }
    for (let u = -2.2; u <= 2.21; u += 1.1)
      pane(b, x1 + 0.1, S + 2.6, zc + u, [1, 0], 0.08, 5.2, STEEL, 0.006);
    if (!low)
      for (let i = 0; i <= bays; i++)
        box(
          b,
          x0 + i * bay - 0.42,
          eaves - 0.62,
          z0 - 0.28,
          x0 + i * bay + 0.42,
          eaves - 0.45,
          z0,
          STONE,
        );
  });
}

/** The boiler house against the hall's south wall */
function drawBoilers(b: Batch, low: boolean) {
  const [x0, z0, x1, z1] = BOILERS.rect;
  const top = BOILERS.h;
  // (plain, darker than the hall's brick: a works' wall, a row of steel-framed windows high in it)
  box(b, x0, S, z0 + 0.01, x1, top, z1, IND);
  box(
    b,
    x0 - 0.04,
    top - 0.5,
    z0 + 0.01,
    x1 + 0.04,
    top - 0.32,
    z1 + 0.04,
    STONE,
  );
  for (let x = x0 + 2.3; x < x1 - 2; x += 4.6)
    pane(b, x, top - 1.9, z1, [0, 1], 3.2, 1.7, GLASS);
  flatRoof(b, BOILERS.rect, top, STONE, 0.4, 0.2);
  box(b, x0 - 0.05, S, z0, x1 + 0.05, S + 0.6, z1 + 0.05, STONE);
  // Doors in its south wall, clear of the flues; vents on the roof
  for (const x of [x0 + 3.5, (x0 + x1) / 2 + 4.2, x1 - 3.5])
    pane(b, x, S + 1.5, z1, [0, 1], 2.2, 3.0, DOOR);
  for (let x = x0 + 4; x < x1 - 3; x += 6.5) {
    b.add(
      new THREE.CylinderGeometry(0.45, 0.45, 1.3, low ? 8 : 12).translate(
        x,
        top + 0.65,
        (z0 + z1) / 2 - 1,
      ),
      GREY,
    );
    b.add(
      new THREE.CylinderGeometry(0.62, 0.62, 0.12, low ? 8 : 12).translate(
        x,
        top + 1.36,
        (z0 + z1) / 2 - 1,
      ),
      STEEL,
    );
  }
  b.detail(() => {
    for (let x = x0 + 2.3; x < x1 - 2; x += 4.6) {
      pane(b, x, top - 1.9, z1, [0, 1], 0.07, 1.7, STEEL, 0.014);
      for (const u of [-0.8, 0.8])
        pane(b, x + u, top - 1.9, z1, [0, 1], 0.05, 1.7, STEEL, 0.014);
      pane(b, x, top - 1.9, z1, [0, 1], 3.2, 0.06, STEEL, 0.014);
    }
    // A pipe rack along the south wall over the doors, its brackets; louvres high in the end walls
    box(b, x0 + 0.5, S + 3.5, z1 + 0.12, x1 - 0.5, S + 3.72, z1 + 0.34, RUST);
    box(b, x0 + 0.5, S + 3.86, z1 + 0.12, x1 - 0.5, S + 4.02, z1 + 0.28, GREY);
    if (!low)
      for (let x = x0 + 1; x < x1; x += 3)
        box(b, x - 0.05, S + 3.3, z1, x + 0.05, S + 3.5, z1 + 0.36, STEEL);
    for (const [x, n] of [
      [x0, -1],
      [x1, 1],
    ] as const)
      pane(b, x, top - 1.4, (z0 + z1) / 2, [n, 0], 3.2, 1.1, STEEL);
  });
}

/** A chimney on its plinth, and the flue to it from the boiler house */
function drawChimney(b: Batch, i: number, low: boolean) {
  const [x, z] = CHIMNEYS[i];
  const { plinth: p, plinthH, r0, r1, top, band } = CHIMNEY;
  const r: Rect = [x - p, z - p, x + p, z + p];
  box(b, r[0], S, r[1], r[2], S + plinthH, r[3], BRICK);
  box(
    b,
    x - p - 0.06,
    S + plinthH,
    z - p - 0.06,
    x + p + 0.06,
    S + plinthH + 0.18,
    z + p + 0.06,
    STONE,
  );
  const seg = low ? 10 : 16;
  const y0 = S + plinthH + 0.18;
  const at = (y: number) => r0 + ((r1 - r0) * (y - y0)) / (top - y0);
  b.add(
    new THREE.CylinderGeometry(r1, r0, top - y0, seg, 1).translate(
      x,
      (y0 + top) / 2,
      z,
    ),
    SHAFT,
  );
  // Banded rings up the shaft, a dark lip at the top, and a small red lamp for the aircraft
  for (const t of [0.3, 0.55, 0.8]) {
    const y = y0 + (top - y0) * t;
    b.add(
      new THREE.CylinderGeometry(
        at(y + band / 2) + 0.07,
        at(y - band / 2) + 0.07,
        band,
        seg,
        1,
        true,
      ).translate(x, y, z),
      BAND,
    );
  }
  b.add(
    new THREE.CylinderGeometry(r1 + 0.14, r1 + 0.1, 0.9, seg, 1).translate(
      x,
      top - 0.45,
      z,
    ),
    LIP,
  );
  b.add(
    new THREE.SphereGeometry(0.16, 8, 6).translate(
      x,
      top - 1.4,
      z - at(top - 1.4) - 0.14,
    ),
    WARN,
  );
  // The flue: a duct from the boiler house's south wall into the shaft, on a leg
  const [a, c] = FLUES[i];
  box(
    b,
    a[0] - FLUE.w / 2,
    FLUE.y,
    a[1],
    a[0] + FLUE.w / 2,
    FLUE.y + FLUE.h,
    c[1],
    DUCT,
  );
  const [lx, lz] = FLUE_LEGS[i];
  box(b, lx - 0.16, S, lz - 0.16, lx + 0.16, FLUE.y, lz + 0.16, STEEL);
  b.detail(() => {
    // The duct's flanges; rungs up the shaft's east side
    for (let zz = a[1] + 1; zz < c[1] - 0.3; zz += 1.6)
      box(
        b,
        a[0] - FLUE.w / 2 - 0.05,
        FLUE.y - 0.05,
        zz,
        a[0] + FLUE.w / 2 + 0.05,
        FLUE.y + FLUE.h + 0.05,
        zz + 0.1,
        GREY,
      );
    if (!low)
      for (let y = y0 + 0.6; y < top - 1.2; y += 0.7)
        box(
          b,
          x + at(y),
          y,
          z - 0.22,
          x + at(y) + 0.12,
          y + 0.05,
          z + 0.22,
          STEEL,
        );
  });
}

const pad = (r: Rect, m: number): Rect => [
  r[0] - m,
  r[1] - m,
  r[2] + m,
  r[3] + m,
];
const each = (id: string, rect: Rect, draw: (b: Batch) => void) =>
  site(id, rect, (into) => {
    const b = new Batch();
    draw(b);
    b.build(into, { cast: true, receive: true });
  });

export function registerPower(low: boolean) {
  each("ironside hall", pad(HALL.rect, 1), (b) => drawHall(b, low));
  each("ironside boilers", pad(BOILERS.rect, 1), (b) => drawBoilers(b, low));
  CHIMNEYS.forEach(([x, z], i) =>
    each(
      `ironside chimney ${i}`,
      [
        x - CHIMNEY.plinth - 1,
        BOILERS.rect[3],
        x + CHIMNEY.plinth + 1,
        z + CHIMNEY.plinth + 1,
      ],
      (b) => drawChimney(b, i, low),
    ),
  );
}
