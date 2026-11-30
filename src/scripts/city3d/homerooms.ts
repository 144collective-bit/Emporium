/*
 * What stands in Degen's house, floor by floor (DOM-free; docs/compound-plan.md, docs/interior-plan.md): the room on
 * the ground floor (`FURNITURE`), upstairs (`UPSTAIRS`) and the basement (`BASEMENT`). Out of the boot in its own small
 * chunk (the owner's call, 2026-11-19: the first download was full). It imports nothing (a module the boot shares with
 * a chunk of its own is split off the boot's, which costs more than it saves): the house's measurements come in as
 * `HOUSE_GEO` (home.ts), and `houseRooms()` lays the lists out from them. index.ts fetches it as the city starts and
 * hands the lists to home.ts's `homeWall()` (`setRooms()`); home3d.ts draws from them. The house's shell, its floors'
 * heights, its doors and its prompts stay in home.ts, in the boot.
 */
import type { HouseGeo } from './home';
import type { Rect } from './endswood';

export interface Furniture {
  kind: FurnitureKind;
  rect: Rect;
  h: number;
}

export interface UpThing {
  kind: UpKind;
  rect: Rect;
  h: number;
}

export interface BaseThing {
  kind: BaseKind;
  rect: Rect;
  h: number;
}

/** A thing in the room: its footprint, how tall, and what it is (home3d.ts draws each kind) */
export type FurnitureKind =
  | 'sofa'
  | 'chaise'
  | 'armchair'
  | 'table'
  | 'media'
  | 'lamp'
  | 'plant'
  | 'trophies'
  | 'side'
  | 'basket'
  | 'counter'
  | 'fridge'
  | 'island'
  | 'stools'
  | 'console'
  | 'boots'
  | 'laundry'
  | 'oven'
  | 'dining'
  | 'chair';

export type UpKind =
  | 'wall'
  | 'bed'
  | 'bedside'
  | 'bench'
  | 'tv'
  | 'rails'
  | 'drawers'
  | 'shoes'
  | 'caps'
  | 'mirror'
  | 'desk'
  | 'chair'
  | 'shelf'
  | 'plant'
  | 'vanity'
  | 'toilet'
  | 'shower'
  | 'towels';

export type BaseKind = 'vault' | 'tv' | 'table' | 'sofa' | 'beanbag' | 'arcade' | 'desk' | 'chair' | 'tower' | 'cage' | 'rack' | 'bench' | 'stool' | 'fridge';


/** The way through the room from the front door to the side door, kept clear: this wide */
export const HALL_W = 1.25;

/** The house's rooms laid out on its measurements (worked out once) */
export type HouseRooms = ReturnType<typeof layOut>;
let made: HouseRooms | undefined;
export const houseRooms = (g: HouseGeo) => (made ??= layOut(g));

function layOut(g: HouseGeo) {
  const { ROOM, CEIL, UP_Y, UP_CEIL, BASE_Y, BASE_CEIL, HOME, WARDROBE_RECT, VAULT_RECT, DESK_CHAIR_RECT, DEN_CHAIR_RECT } = g;
  const [rx0, rz0, rx1, rz1] = ROOM;

  /** The front door's place along the front wall */
  const DX = HOME.door[0];
  /**
   * The room, refitted (docs/compound-plan.md Phase 2) and fitted out (docs/interior-plan.md Phase 1, the owner's
   * call: the telly on the wall, not in the middle): **the lounge** in its west half (the media wall on the west wall,
   * the telly mounted on it over a long low fire between lit niches; the corner sofa facing it, its long run with its
   * back to the hall and a chaise at its south end; an armchair under the front window, an arc lamp by it, a coffee
   * table on a rug; **the trophy wall** along the west wall past the media wall); **the kitchen** along the back wall
   * (the counter, the fridge at its end, a plant at its west end, an island with its stools on the lounge's side);
   * **the hall** from the front door to the side door, clear (a console table and its mirror on the east wall at the
   * stair's foot, a radiator under the front window east of the door); the stair hall in the front east corner is the stair's, clear (home.ts `STAIR`,
   * docs/house-plan.md Phase 2: walked, drawn by home3d.ts `stair()`). The stash is the den's vault now (`BASEMENT`)
   */
  const FURNITURE: Furniture[] = [
    { kind: 'media', rect: [rx0, rz0 + 0.85, rx0 + 0.16, rz0 + 3.95], h: CEIL },
    // (the sofa's run facing west at the media wall, the chaise turning its south end toward it; he wakes in front of
    // the run, `HOME_WAKE`)
    { kind: 'sofa', rect: [rx0 + 3.1, rz0 + 1.15, rx0 + 3.84, rz0 + 3.95], h: 0.42 },
    { kind: 'chaise', rect: [rx0 + 2.2, rz0 + 3.23, rx0 + 3.1, rz0 + 3.95], h: 0.42 },
    { kind: 'armchair', rect: [rx0 + 1.0, rz0 + 0.08, rx0 + 1.7, rz0 + 0.78], h: 0.44 },
    { kind: 'lamp', rect: [rx0 + 0.65, rz0 + 0.1, rx0 + 0.9, rz0 + 0.35], h: 1.05 },
    { kind: 'table', rect: [rx0 + 1.45, rz0 + 2.0, rx0 + 2.3, rz0 + 3.0], h: 0.2 },
    // (docs/house-detail-plan.md Phase 2: a side table with its lamp at the sofa's north arm, a basket of blankets by
    // the chaise's arm)
    { kind: 'side', rect: [rx0 + 3.22, rz0 + 0.8, rx0 + 3.52, rz0 + 1.1], h: 0.3 },
    { kind: 'basket', rect: [rx0 + 1.82, rz0 + 3.55, rx0 + 2.12, rz0 + 3.9], h: 0.22 },
    { kind: 'trophies', rect: [rx0, rz0 + 4.15, rx0 + 0.22, rz0 + 5.25], h: 1.1 },
    { kind: 'plant', rect: [rx0 + 0.06, rz0 + 5.32, rx0 + 0.36, rz0 + 5.62], h: 0.75 },
    // (a tall one in the lounge's front corner, by the armchair: docs/interior-plan.md Phase 5)
    { kind: 'plant', rect: [rx0 + 0.06, rz0 + 0.14, rx0 + 0.4, rz0 + 0.48], h: 1.1 },
    // (the hall's console at the stair's foot, against the east wall, its mirror over it: docs/house-plan.md Phase 5;
    // slim, clear of the way up the first flight)
    { kind: 'console', rect: [rx1 - 0.2, rz0 + 3.12, rx1, rz0 + 3.95], h: 0.36 },
    { kind: 'island', rect: [rx0 + 1.0, rz1 - 1.85, rx0 + 3.2, rz1 - 1.25], h: 0.48 },
    { kind: 'stools', rect: [rx0 + 1.15, rz1 - 2.25, rx0 + 3.05, rz1 - 1.88], h: 0.3 },
    // The kitchen (docs/interior-plan.md Phase 2): the oven's tall unit at the back wall's west end, the run with its sink
    // under the window, the fridge's tall unit at its east end (the island with its hob and stools, above)
    { kind: 'oven', rect: [rx0, rz1 - 0.6, rx0 + 0.7, rz1], h: 1.12 },
    { kind: 'counter', rect: [rx0 + 0.75, rz1 - 0.6, rx0 + 4.6, rz1], h: 0.52 },
    { kind: 'fridge', rect: [rx0 + 4.66, rz1 - 0.66, rx0 + 5.26, rz1], h: 1.12 },
    // Dining for four in the corner east of the hall, clear of the way to the side door and to the stairs
    { kind: 'dining', rect: [DX + 1.4, rz0 + 3.55, DX + 2.8, rz0 + 4.2], h: 0.4 },
    { kind: 'chair', rect: [DX + 1.55, rz0 + 3.15, DX + 1.9, rz0 + 3.5], h: 0.5 },
    { kind: 'chair', rect: [DX + 2.25, rz0 + 3.15, DX + 2.6, rz0 + 3.5], h: 0.5 },
    { kind: 'chair', rect: [DX + 1.55, rz0 + 4.25, DX + 1.9, rz0 + 4.55], h: 0.5 },
    { kind: 'chair', rect: [DX + 2.25, rz0 + 4.25, DX + 2.6, rz0 + 4.55], h: 0.5 },
    // The boot room by the side door (docs/interior-plan.md Phase 4): the bench under his coats north of it, the laundry's
    // tall unit in the corner south of it; both clear of the way out
    { kind: 'boots', rect: [rx1 - 0.45, rz0 + 4.05, rx1, rz0 + 5.15], h: 0.24 },
    { kind: 'laundry', rect: [rx1 - 0.65, rz1 - 0.9, rx1, rz1], h: 1.12 },
  ];

  /* ---------- Upstairs (Phase 3) ---------- */

  /** The partition between the landing (east, by the stairs) and his two rooms, and between the bedroom (front) and the office (back) */
  const LAND_X = rx1 - 2.6;
  const SPLIT_Z = rz0 + 3.5;
  const PART = 0.05;
  /**
   * Upstairs (docs/compound-plan.md Phase 3; fitted out, docs/interior-plan.md Phase 3), on the slab over the room:
   * **the landing** along the east wall (the stair's well at its front, home.ts `STAIR`, railed, the steep steps on up
   * to the roof's hatch rising over its first flight; the bathroom's doorway at its back end, a pocket door slid away), **the dressing room** off it at
   * the front (walked through to the bedroom: lit rails along its back, an island of drawers before the window, his
   * shoe wall, his caps, a tall mirror; the wardrobe's prompt is here now), **the bedroom** past it at the front (the
   * bed's head on the green wall, bedside tables, a bench at its foot, the telly on the wall facing it), **the office**
   * at the back (the desk against the back wall with its screens and chair: its prompt opens the business card; a
   * bookshelf, a plant), **the bathroom** behind the landing (a toilet, a double basin under a lit mirror, a walk-in
   * shower behind a steel-framed screen, a towel rail). Partitions to the ceiling with a doorway into each room. Its
   * own list, asked by `homeWall()` up there
   */
  /** The doorways in the landing's partition, into the dressing room and into the office (from, to along z) */
  const UP_DOORS: [number, number][] = [
    [rz0 + 1.2, rz0 + 2.1],
    [rz0 + 4.55, rz0 + 5.45],
  ];
  const UH = UP_CEIL - UP_Y;
  /** The partition between the dressing room (east) and the bedroom (west), clear of the middle front window, and its doorway (z from, to) */
  const DRESS_X = rx0 + 3.15;
  const BED_DOOR: [number, number] = [rz0 + 2.4, rz0 + 3.25];
  /** The bathroom's doorway in its wall at the landing's back (x from, to) */
  const BATH_DOOR: [number, number] = [rx1 - 1.8, rx1 - 1.1];
  const BATH_Z = rz0 + 5.55;
  const UPSTAIRS: UpThing[] = [
    // The partitions: the landing's (but for its two doorways), the one between the rooms, the dressing room's from the
    // bedroom (but for its doorway), the bathroom's at the landing's back (but for its doorway)
    { kind: 'wall', rect: [LAND_X - PART, rz0, LAND_X + PART, UP_DOORS[0][0]], h: UH },
    { kind: 'wall', rect: [LAND_X - PART, UP_DOORS[0][1], LAND_X + PART, UP_DOORS[1][0]], h: UH },
    { kind: 'wall', rect: [LAND_X - PART, UP_DOORS[1][1], LAND_X + PART, rz1], h: UH },
    { kind: 'wall', rect: [rx0, SPLIT_Z - PART, LAND_X - PART, SPLIT_Z + PART], h: UH },
    { kind: 'wall', rect: [DRESS_X - PART, rz0, DRESS_X + PART, BED_DOOR[0]], h: UH },
    { kind: 'wall', rect: [DRESS_X - PART, BED_DOOR[1], DRESS_X + PART, SPLIT_Z - PART], h: UH },
    { kind: 'wall', rect: [LAND_X + PART, BATH_Z, BATH_DOOR[0], BATH_Z + 0.1], h: UH },
    { kind: 'wall', rect: [BATH_DOOR[1], BATH_Z, rx1, BATH_Z + 0.1], h: UH },
    // The bedroom: the bed's head on the west wall, a bedside table each side, a bench at its foot, the telly facing it
    { kind: 'bed', rect: [rx0, rz0 + 1.0, rx0 + 1.45, rz0 + 2.3], h: 0.3 },
    { kind: 'bedside', rect: [rx0, rz0 + 0.55, rx0 + 0.34, rz0 + 0.92], h: 0.24 },
    { kind: 'bedside', rect: [rx0, rz0 + 2.38, rx0 + 0.34, rz0 + 2.75], h: 0.24 },
    { kind: 'bench', rect: [rx0 + 1.6, rz0 + 1.15, rx0 + 1.9, rz0 + 2.15], h: 0.2 },
    { kind: 'tv', rect: [DRESS_X - PART - 0.05, rz0 + 1.15, DRESS_X - PART, rz0 + 2.15], h: 0.9 },
    // (a tall plant in its corner by the window: docs/interior-plan.md Phase 5)
    { kind: 'plant', rect: [DRESS_X - PART - 0.4, rz0 + 0.08, DRESS_X - PART - 0.08, rz0 + 0.4], h: 0.95 },
    // The dressing room: the rails along its back (the wardrobe's prompt), the drawers, the shoe wall, the caps, the mirror
    { kind: 'rails', rect: WARDROBE_RECT, h: 1.05 },
    { kind: 'drawers', rect: [rx0 + 4.6, rz0 + 1.25, rx0 + 5.8, rz0 + 1.65], h: 0.42 },
    { kind: 'shoes', rect: [LAND_X - PART - 0.32, rz0 + 0.08, LAND_X - PART, rz0 + 1.1], h: 1.05 },
    { kind: 'caps', rect: [DRESS_X + PART, rz0 + 0.25, DRESS_X + PART + 0.12, rz0 + 1.85], h: 0.95 },
    { kind: 'mirror', rect: [LAND_X - PART - 0.05, rz0 + 2.55, LAND_X - PART, rz0 + 2.9], h: 1.1 },
    // The office
    { kind: 'desk', rect: [rx0 + 2.4, rz1 - 0.55, rx0 + 4.4, rz1], h: 0.38 },
    { kind: 'chair', rect: DESK_CHAIR_RECT, h: 0.5 },
    { kind: 'shelf', rect: [rx0, SPLIT_Z + PART + 0.3, rx0 + 0.3, SPLIT_Z + PART + 1.7], h: 1.0 },
    { kind: 'plant', rect: [LAND_X - PART - 0.4, rz1 - 0.4, LAND_X - PART - 0.1, rz1 - 0.1], h: 0.7 },
    // The landing's plant, tall, in its corner by the bathroom's wall (Phase 5)
    { kind: 'plant', rect: [rx1 - 0.42, BATH_Z - 0.42, rx1 - 0.1, BATH_Z - 0.1], h: 1.0 },
    // The bathroom: the toilet and the double basin along its back wall, the shower's screen, the towel rail
    { kind: 'toilet', rect: [LAND_X + PART + 0.05, rz1 - 0.4, LAND_X + PART + 0.35, rz1], h: 0.28 },
    { kind: 'vanity', rect: [rx1 - 2.2, rz1 - 0.4, rx1 - 0.95, rz1], h: 0.42 },
    { kind: 'shower', rect: [rx1 - 0.9, rz1 - 0.7, rx1 - 0.86, rz1], h: 1.1 },
    { kind: 'towels', rect: [LAND_X + PART + 0.1, BATH_Z + 0.1, LAND_X + PART + 0.6, BATH_Z + 0.16], h: 0.8 },
  ];

  /* ---------- The basement (docs/compound-plan.md Phase 4) ---------- */

  /**
   * His basement, his trading den (the owner's call: "a basement that he uses to trade in. A real degen man cave"):
   * under the house, a room's height (`BASE_Y` to `BASE_CEIL`), down the den's steps under the stair (home.ts
   * `DEN_STEPS`: walked, docs/house-plan.md Phase 3; nothing here stands in the stair's well). **The trading desk**
   * along the back wall: six screens on arms (made-up charts, no words, numbers or names: home3d.ts `denCharts()`), his
   * chair, the tower with its lit side; **the cave**: a wall-hung telly on the front
   * wall, a low sofa facing it across a table, a beanbag, an arcade cabinet on the west wall. Made a degen dungeon
   * (docs/den-plan.md Phase 1, the owner's call, 2026-11-29): the bar gone, **the CPU cage** in the south-west corner
   * (two open racks behind steel mesh), **the hardware bench** along the east wall with its stool, the old fridge in the
   * corner. Looks only: nothing in it does anything in the game. Its own list, asked by `homeWall()` down there
   */
  // (the CPU cage's corner: from the west wall to x, from z to the back wall; its door this wide at its north side's east end)
  const [CAGE_X, CAGE_Z, CAGE_DOOR] = [rx0 + 1.7, rz1 - 2.1, 0.7];
  const BASEMENT: BaseThing[] = [
    // The cave: the telly on the front wall, the table, the sofa facing it, a beanbag
    { kind: 'tv', rect: [rx0 + 1.4, rz0, rx0 + 3.4, rz0 + 0.12], h: 0.9 },
    // The stash's vault (docs/interior-plan.md Phase 1, the owner's pick): a round steel door in the north wall
    { kind: 'vault', rect: VAULT_RECT, h: 0.95 },
    { kind: 'table', rect: [rx0 + 1.95, rz0 + 1.0, rx0 + 2.85, rz0 + 1.45], h: 0.2 },
    { kind: 'sofa', rect: [rx0 + 1.2, rz0 + 1.9, rx0 + 3.6, rz0 + 2.6], h: 0.42 },
    { kind: 'beanbag', rect: [rx0 + 4.0, rz0 + 1.2, rx0 + 4.5, rz0 + 1.7], h: 0.25 },
    { kind: 'arcade', rect: [rx0, rz0 + 3.8, rx0 + 0.5, rz0 + 4.35], h: 1.0 },
    // The trading desk along the back wall, his chair, the tower
    { kind: 'desk', rect: [rx0 + 2.2, rz1 - 0.6, rx0 + 5.4, rz1], h: 0.38 },
    // (where every visit starts, sat in it: home.ts `DEN_SEAT`)
    { kind: 'chair', rect: DEN_CHAIR_RECT, h: 0.55 },
    { kind: 'tower', rect: [rx0 + 5.5, rz1 - 0.5, rx0 + 5.75, rz1 - 0.05], h: 0.4 },
    // The CPU cage in the south-west corner (docs/den-plan.md Phase 1): steel mesh along its north side (the way in at
    // its east end) and its east side, two open racks against the west wall inside
    { kind: 'cage', rect: [rx0, CAGE_Z, CAGE_X - CAGE_DOOR, CAGE_Z + 0.04], h: BASE_CEIL - BASE_Y - 0.04 },
    { kind: 'cage', rect: [CAGE_X - 0.04, CAGE_Z, CAGE_X, rz1], h: BASE_CEIL - BASE_Y - 0.04 },
    { kind: 'rack', rect: [rx0 + 0.04, CAGE_Z + 0.2, rx0 + 0.68, CAGE_Z + 0.95], h: 1.0 },
    { kind: 'rack', rect: [rx0 + 0.04, CAGE_Z + 1.15, rx0 + 0.68, rz1 - 0.05], h: 1.0 },
    // The hardware bench along the east wall where the bar was, south of the den's steps' foot, its stool; the old
    // fridge in the corner
    { kind: 'bench', rect: [rx1 - 0.55, rz0 + 3.9, rx1, rz0 + 6.25], h: 0.42 },
    { kind: 'stool', rect: [rx1 - 1.05, rz0 + 4.85, rx1 - 0.75, rz0 + 5.15], h: 0.32 },
    { kind: 'fridge', rect: [rx1 - 0.55, rz1 - 0.55, rx1, rz1], h: 0.62 },
  ];
  return { FURNITURE, UPSTAIRS, BASEMENT, UP_DOORS, DRESS_X, BED_DOOR, BATH_DOOR, BATH_Z, SPLIT_Z, LAND_X, PART };
}
