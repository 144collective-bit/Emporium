/*
 * Vault Run's drawing (its rules: arcade-vault.ts): the whole field at one pixel a pixel, `fillRect()` in whole pixels
 * only, for arcade-ui.ts to scale up crisp and put the score and the vault over. An 8-bit look in a small fixed
 * palette: the vault's walls in slate with their lit edges, the rooms' floor tiles and the corridors darker, safes and
 * deposit stacks as steel boxes, the bots' routes as faint marks on the floor, the coins twinkling, the door lit green,
 * the patrol bots (boxy, on treads, a scanning red eye) and the courier (a cap, a jacket, a satchel). No words.
 */
import { COLS, DOOR, FIXTURE, H, ROOM, ROWS, TILE, W, WALL, botAt, idx, type State } from './arcade-vault';

/** The palette: thirteen colours */
const INK = '#0b0a14';
const SLATE = '#2a2f4a';
const SLATE_LIT = '#4a5280';
const FLOOR = '#171b2e';
const SEAM = '#20253f';
const MARK = '#3a2a55';
const STEEL = '#8a90b0';
const LIGHT = '#e8ecff';
const GOLD = '#ffd36a';
const GOLD_DARK = '#9a6a10';
const GREEN = '#7cf4a0';
const CYAN = '#00eaff';
const PINK = '#ff3ea5';

function rect(c: CanvasRenderingContext2D, colour: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = colour;
  c.fillRect(x, y, w, h);
}

/** A sprite from rows of letters, each a colour (`.` none), its top-left at (x, y), mirrored if `flip` */
function sprite(c: CanvasRenderingContext2D, rows: string[], paint: Record<string, string>, x: number, y: number, flip = false) {
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < rows[j].length; i++) {
      const p = paint[rows[j][flip ? rows[j].length - 1 - i : i]];
      if (p) rect(c, p, x + i, y + j, 1, 1);
    }
}

/** The courier from above-front: facing down, up, or side on (`k` ink, `c` cap, `s` skin, `j` jacket, `b` satchel) */
const COURIER_DOWN = ['..kkkk..', '.kccccK.', '.kcccck.', '.kssssk.', 'kjjbbjjk', 'kjjbbjjk', '.kjkkjk.', '.kk..kk.'];
const COURIER_UP = ['..kkkk..', '.kccccK.', '.kcccck.', '.kccccK.', 'kjjjjjjk', 'kbbjjjjk', '.kjkkjk.', '.kk..kk.'];
const COURIER_SIDE = ['..kkkk..', '.kcccccc', '.kcccck.', '.ksssks.', '.kjjjbk.', '.kjjjbk.', '..kjjk..', '..kkkk..'];
const COURIER_PAINT: Record<string, string> = { k: INK, K: CYAN, c: CYAN, s: LIGHT, j: PINK, b: GOLD };

/** A patrol bot: a boxy dome on treads (`k` ink, `m` metal, `d` its shade, `e` the eye's slot, `t` treads) */
const PATROL = ['.kkkkkk.', 'kmmmmmmk', 'keeeeeek', 'kmmmmmmk', 'kddddddk', 'kmmmmmmk', 'tktktktk', '.kkkkkk.'];
const PATROL_PAINT: Record<string, string> = { k: INK, m: LIGHT, d: STEEL, e: INK, t: SLATE_LIT };

/** A tile of the vault */
function tile(c: CanvasRenderingContext2D, s: State, x: number, y: number) {
  const k = s.map[idx(x, y)];
  const px = x * TILE;
  const py = y * TILE;
  const at = (dx: number, dy: number) => (x + dx >= 0 && y + dy >= 0 && x + dx < COLS && y + dy < ROWS ? s.map[idx(x + dx, y + dy)] : WALL);
  if (k === WALL) {
    const open = (n: number) => n !== WALL;
    // A block of the vault's stone: its top lit where a floor's above, its face shown where a floor's below
    rect(c, SLATE, px, py, TILE, TILE);
    if (!open(at(0, 1)) && (x + 2 * y) % 5 === 0) rect(c, SEAM, px + 2, py + 4, 3, 1);
    if (open(at(0, 1))) rect(c, SEAM, px, py + TILE - 3, TILE, 3);
    if (open(at(0, -1))) rect(c, SLATE_LIT, px, py, TILE, 1);
    if (open(at(-1, 0))) rect(c, SLATE_LIT, px, py, 1, TILE - (open(at(0, 1)) ? 3 : 0));
    if (open(at(1, 0))) rect(c, SEAM, px + TILE - 1, py, 1, TILE);
    // Rivets along the wall's face
    if (open(at(0, 1))) rect(c, SLATE_LIT, px + 3, py + TILE - 2, 2, 1);
    return;
  }
  // The rooms' floor in checks, the corridors' plain
  rect(c, k === ROOM && ((x + y) & 1) === 1 ? SEAM : FLOOR, px, py, TILE, TILE);
  if (k === FIXTURE) {
    // A safe or a deposit stack: a steel box, its door's seam, a gold dial
    rect(c, INK, px, py, TILE, TILE);
    rect(c, STEEL, px + 1, py, TILE - 2, TILE - 2);
    rect(c, SLATE_LIT, px + 1, py, TILE - 2, 1);
    rect(c, SLATE, px + 2, py + 2, TILE - 4, TILE - 5);
    rect(c, GOLD, px + 3, py + 3, 2, 2);
  }
  if (k === DOOR) {
    // The vault's door: lit green posts and a sill
    rect(c, GREEN, px, py, 1, TILE);
    rect(c, GREEN, px + TILE - 1, py, 1, TILE);
    rect(c, SLATE, px + 1, py + TILE - 2, TILE - 2, 2);
  }
}

/** A coin, twinkling now and then */
function coin(c: CanvasRenderingContext2D, x: number, y: number, t: number) {
  const px = x * TILE + 3;
  const py = y * TILE + 3;
  rect(c, GOLD_DARK, px - 1, py, 4, 2);
  rect(c, GOLD_DARK, px, py - 1, 2, 4);
  rect(c, GOLD, px, py, 2, 2);
  if ((Math.floor(t * 3) + x * 7 + y * 3) % 11 === 0) rect(c, LIGHT, px, py, 1, 1);
}

/** The whole field, at one pixel a pixel in [0, W] × [0, H]; `t` the time in seconds (the twinkle, the eyes, the blinks) */
export function draw(c: CanvasRenderingContext2D, s: State, t: number): void {
  rect(c, INK, 0, 0, W, H);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) tile(c, s, x, y);
  // The routes' faint marks: a line painted along each, tile centre to tile centre
  for (const b of s.bots)
    b.route.forEach((r, k) => {
      const o = b.route[k + 1] ?? (b.loop ? b.route[0] : -1);
      if (o < 0) return;
      const [ax, ay, bx, by] = [r % COLS, Math.floor(r / COLS), o % COLS, Math.floor(o / COLS)];
      rect(c, MARK, Math.min(ax, bx) * TILE + 3, Math.min(ay, by) * TILE + 3, Math.abs(bx - ax) * TILE + 2, Math.abs(by - ay) * TILE + 2);
    });
  for (let r = 0; r < s.coins.length; r++) if (s.coins[r]) coin(c, r % COLS, Math.floor(r / COLS), t);
  // Cleared: the door flashes
  if (s.phase === 'clear' && Math.floor(t * 8) % 2 === 0) rect(c, GREEN, s.doorX * TILE + 1, s.doorY * TILE, TILE - 2, TILE - 2);
  // The bots, their eyes scanning
  for (const b of s.bots) {
    const p = botAt(b);
    const bx = Math.round(p.x * TILE);
    const by = Math.round(p.y * TILE);
    sprite(c, PATROL, PATROL_PAINT, bx, by);
    const e = Math.floor(t * 6 + b.p0) % 10;
    rect(c, PINK, bx + 1 + (e < 5 ? e : 9 - e), by + 2, 2, 1);
  }
  // The courier: blinking while caught
  const blink = s.phase === 'caught' && Math.floor(t * 10) % 2 === 0;
  if (!blink && !s.done) {
    const cx = Math.round(s.x * TILE);
    const cy = Math.round(s.y * TILE);
    const step = s.dir >= 0 && Math.floor(t * 10) % 2 === 0 ? 1 : 0;
    if (s.face === 2) sprite(c, COURIER_DOWN, COURIER_PAINT, cx, cy - step);
    else if (s.face === 0) sprite(c, COURIER_UP, COURIER_PAINT, cx, cy - step);
    else sprite(c, COURIER_SIDE, COURIER_PAINT, cx, cy - step, s.face === 3);
  }
  // The flash of a catch, or of a vault cleared
  const flash = s.phase === 'caught' ? PINK : s.phase === 'clear' ? GOLD : '';
  if (flash && s.pauseT < 0.3) {
    c.globalAlpha = 0.45 * (1 - s.pauseT / 0.3);
    rect(c, flash, 0, 0, W, H);
    c.globalAlpha = 1;
  }
}
