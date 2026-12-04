/*
 * The daily challenge board and the hall of fame, drawn (docs/emporium-plan.md Phase 7; where they stand and what
 * they show is halloffame.ts): built into the inside's batch (complexinside3d.ts), in its chunk. The faces are one
 * painted sheet (`liveTex`): the seven games' boards and the daily board, painted again from the save when what they
 * show changes (`fameKey()`, looked at once a second while the inside's shown); the trophy cases' stars one instanced
 * mesh, coloured by tier. Names and bars only, no numbers. Nothing moves.
 */
import * as THREE from 'three';
import { Batch, FONT_DISPLAY, canvasTex, lit, liveTex, toon } from './kit';
import { ALL_GAMES, cabinet, type ArcadeId } from './arcade';
import { cxFloor, podY, toWorld } from './complexinside';
import { cxSave } from './complexplan';
import { TOWERS } from './complex';
import { dayKey, emptyArcade, type ArcadeSave } from './tycoon';
import { DAILY_BOARD, FAME_BOARD, FAME_BOARDS, FAME_CASE, FAME_CASES, FAME_FLOORS, STAR_COLOURS, dailyBoard, fameKey, fameTable, starOf, yoursAt } from './halloffame';

/** The sheet: six cells across, as many down as the games' boards and the daily board need */
const CW = 256;
const CH = 160;
const COLS = 6;
const ROWS = Math.ceil((ALL_GAMES.length + 1) / COLS);
const W = CW * COLS;
const H = CH * ROWS;
const DAILY_CELL = ALL_GAMES.length;

/** A plane `w` by `h` facing +z, its uv on cell `k` of a sheet `cols` by `rows` */
function cellPlane(w: number, h: number, k: number, cols: number, rows: number) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const [c, r] = [k % cols, Math.floor(k / cols)];
  for (let v = 0; v < uv.count; v++) uv.setXY(v, (c + uv.getX(v)) / cols, 1 - (r + 1 - uv.getY(v)) / rows);
  return g;
}

/** A game's board on the sheet: its name in its colours, the table's names and bars, yours lit */
function paintBoard(c: CanvasRenderingContext2D, x0: number, y0: number, id: ArcadeId, a: ArcadeSave | null) {
  const g = cabinet(id);
  const bg = c.createLinearGradient(0, y0, 0, y0 + CH);
  bg.addColorStop(0, '#0b0918');
  bg.addColorStop(1, '#171036');
  c.fillStyle = bg;
  c.fillRect(x0, y0, CW, CH);
  c.fillStyle = g.colours[0];
  c.fillRect(x0 + 6, y0 + 6, CW - 12, 26);
  c.fillStyle = '#07060f';
  c.font = `bold 20px ${FONT_DISPLAY}`;
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.fillText(g.name.toUpperCase(), x0 + CW / 2, y0 + 20);
  c.textAlign = 'left';
  c.font = 'bold 13px monospace';
  fameTable(id, a ? yoursAt(a, id) : 0).forEach((r, k) => {
    const y = y0 + 44 + k * 16.5;
    if (r.you) {
      c.fillStyle = 'rgba(255, 211, 106, 0.18)';
      c.fillRect(x0 + 6, y - 7, CW - 12, 15);
    }
    c.fillStyle = r.you ? '#ffd36a' : '#f1efe6';
    c.fillText(r.name, x0 + 12, y + 1);
    // (a bar for its standing, the board's best the whole width: no numbers on a sign)
    c.fillStyle = '#231d44';
    c.fillRect(x0 + 66, y - 4, CW - 80, 8);
    c.fillStyle = r.you ? '#ffd36a' : k % 2 ? g.colours[1] : g.colours[0];
    c.fillRect(x0 + 66, y - 4, Math.round((CW - 80) * r.bar), 8);
  });
}
/** The daily board: today's challenge, its game lit, the target a bar your best today fills, a tick when beaten */
function paintDaily(c: CanvasRenderingContext2D, x0: number, y0: number, a: ArcadeSave | null, day: string) {
  const d = dailyBoard(a ?? emptyArcade(), day);
  const g = cabinet(d.id);
  c.fillStyle = '#0b0918';
  c.fillRect(x0, y0, CW, CH);
  c.strokeStyle = g.colours[0];
  c.lineWidth = 4;
  c.strokeRect(x0 + 4, y0 + 4, CW - 8, CH - 8);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#f1efe6';
  c.font = `bold 18px ${FONT_DISPLAY}`;
  c.fillText("TODAY'S CHALLENGE", x0 + CW / 2, y0 + 26);
  c.fillStyle = g.colours[0];
  c.font = `bold 34px ${FONT_DISPLAY}`;
  c.fillText(g.name.toUpperCase(), x0 + CW / 2, y0 + 68);
  // (the target: the bar's whole width; your best today fills it)
  const [bx, by, bw, bh] = [x0 + 24, y0 + 104, CW - 48, 18];
  c.fillStyle = '#231d44';
  c.fillRect(bx, by, bw, bh);
  c.fillStyle = d.done ? '#7cf4a0' : g.colours[1];
  c.fillRect(bx, by, Math.round(bw * d.bar), bh);
  c.strokeStyle = '#f1efe6';
  c.lineWidth = 2;
  c.strokeRect(bx, by, bw, bh);
  c.font = `bold 15px ${FONT_DISPLAY}`;
  c.fillStyle = d.done ? '#7cf4a0' : '#b9b4d6';
  c.fillText(d.done ? 'BEATEN ✓' : 'BEAT IT', x0 + CW / 2, y0 + 140);
  c.textAlign = 'left';
}

/** The boards' backs, legs and lights, the cases, into `b`; the sheet and the stars into `g`; returns its update (once a second's enough) */
export function hallOfFame(b: Batch, g: THREE.Group, low: boolean, steel: THREE.Material, glass: THREE.Material, light: (c: string) => THREE.Material): () => void {
  const back = toon('#14121c');
  const plinthMat = toon('#1f2230');
  const sheet = liveTex(W, H, () => {});
  const faceMat = lit(new THREE.MeshBasicMaterial({ map: sheet }), 0.95, 1.1);
  const main = TOWERS.find((t) => t.id === 'main')!;
  /** A piece built facing +z, turned `ry`, at the plate's lx, y, lz, on a floor turned `th` */
  const onPlate = (geo: THREE.BufferGeometry, th: number, lx: number, y: number, lz: number, ry: number) => geo.rotateY(ry).translate(lx, y, lz).rotateY(th).translate(main.cx, 0, main.cz);

  /** A board on two legs: its back, its face 5 mm proud of it, a thin light along its top */
  const board = (place: (geo: THREE.BufferGeometry, y: number) => THREE.BufferGeometry, w: number, h: number, y0: number, d: number, cell: number, colour: string) => {
    b.add(place(new THREE.BoxGeometry(w + 0.06, h + 0.06, d), y0 + h / 2), back);
    b.add(place(cellPlane(w, h, cell, COLS, ROWS).translate(0, 0, d / 2 + 0.005), y0 + h / 2), faceMat);
    for (const s of [-1, 1]) b.add(place(new THREE.BoxGeometry(0.05, y0, 0.05).translate(s * (w / 2 - 0.12), 0, 0), y0 / 2), steel);
    if (!low) b.add(place(new THREE.BoxGeometry(w + 0.06, 0.025, 0.03).translate(0, 0, d / 2 - 0.01), y0 + h + 0.045), light(colour));
  };

  // Floor 14: a board a game round the glass
  const f14 = cxFloor(`main:t${FAME_FLOORS.boards + 1}`);
  FAME_BOARDS.forEach((s, k) =>
    board((geo, y) => onPlate(geo, f14.turn, s.lx, f14.y + y, s.lz, s.ry), FAME_BOARD.w, FAME_BOARD.h, FAME_BOARD.y0, FAME_BOARD.d, k, cabinet(s.id).colours[0])
  );
  // The grand hall: the daily board inside the front
  const DB = DAILY_BOARD;
  board((geo, y) => geo.rotateY(DB.ry).translate(DB.x, podY(0) + y, DB.z), DB.w, DB.h, DB.y0, DB.d, DAILY_CELL, '#00eaff');

  // Floor 15: the trophy cases, a plinth, its glass, a stand in it and the game's name on its front
  const f15 = cxFloor(`main:t${FAME_FLOORS.cases + 1}`);
  const C = FAME_CASE;
  const plates = canvasTex(256, 32 * ALL_GAMES.length, (c) => {
    c.fillStyle = '#0b0918';
    c.fillRect(0, 0, 256, 32 * ALL_GAMES.length);
    c.font = `bold 22px ${FONT_DISPLAY}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    ALL_GAMES.forEach((gm, k) => {
      c.fillStyle = gm.colours[0];
      c.fillText(gm.name.toUpperCase(), 128, 32 * k + 17);
    });
  });
  const plateMat = lit(new THREE.MeshBasicMaterial({ map: plates }), 0.9, 1.05);
  for (const [k, s] of FAME_CASES.entries()) {
    const at = (geo: THREE.BufferGeometry, y: number) => onPlate(geo, f15.turn, s.lx, f15.y + y, s.lz, s.ry);
    b.add(at(new THREE.BoxGeometry(C.p, C.ph, C.p), C.ph / 2), plinthMat);
    b.add(at(new THREE.BoxGeometry(C.g, C.gh, C.g), C.ph + C.gh / 2 + 0.005), glass);
    b.add(at(new THREE.BoxGeometry(C.g + 0.03, 0.03, C.g + 0.03), C.ph + C.gh + 0.02), plinthMat);
    b.add(at(new THREE.CylinderGeometry(0.06, 0.07, 0.05, low ? 8 : 14), C.ph + 0.03), steel);
    b.add(at(cellPlane(C.p - 0.06, 0.07, k, 1, ALL_GAMES.length).translate(0, 0, C.p / 2 + 0.005), C.ph - 0.09), plateMat);
  }
  // The stars: one mesh, a star a case, coloured by its tier (none: hidden)
  const shape = new THREE.Shape();
  for (let k = 0; k < 10; k++) {
    const r = k % 2 ? 0.045 : 0.11;
    const a = (k * Math.PI) / 5;
    if (k) shape.lineTo(Math.sin(a) * r, Math.cos(a) * r);
    else shape.moveTo(Math.sin(a) * r, Math.cos(a) * r);
  }
  const starGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false }).translate(0, 0, -0.0125);
  const stars = new THREE.InstancedMesh(starGeo, toon('#ffffff'), FAME_CASES.length);
  stars.frustumCulled = false;
  g.add(stars);
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  const v = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const none = new THREE.Vector3(0, 0, 0);

  let key = '';
  let next = 0;
  const paint = (a: ArcadeSave | null, day: string) => {
    const cv = sheet.image as HTMLCanvasElement | undefined;
    const c = typeof HTMLCanvasElement !== 'undefined' && cv instanceof HTMLCanvasElement ? cv.getContext('2d') : null;
    if (c) {
      c.setTransform(cv!.width / W, 0, 0, cv!.height / H, 0, 0);
      c.clearRect(0, 0, W, H);
      ALL_GAMES.forEach((gm, k) => paintBoard(c, (k % COLS) * CW, Math.floor(k / COLS) * CH, gm.id, a));
      paintDaily(c, (DAILY_CELL % COLS) * CW, Math.floor(DAILY_CELL / COLS) * CH, a, day);
      sheet.needsUpdate = true;
    }
    FAME_CASES.forEach((s, k) => {
      const tier = a ? starOf(a, s.id) : 0;
      const [x, z] = toWorld(main.cx, main.cz, f15.turn, s.lx, s.lz);
      q.setFromAxisAngle(v.set(0, 1, 0), s.ry + f15.turn);
      m4.compose(v.set(x, f15.y + C.ph + 0.2, z), q, tier ? one : none);
      stars.setMatrixAt(k, m4);
      stars.setColorAt(k, col.set(STAR_COLOURS[tier] || '#000000'));
    });
    stars.instanceMatrix.needsUpdate = true;
    if (stars.instanceColor) stars.instanceColor.needsUpdate = true;
  };
  const update = () => {
    const now = performance.now();
    if (now < next) return;
    next = now + 1000;
    const a = cxSave();
    const day = dayKey(Date.now());
    const k = a ? fameKey(a, day) : `none|${day}`;
    if (k === key) return;
    key = k;
    paint(a, day);
  };
  update();
  return update;
}
