/*
 * Larkhill's places (docs/campus-plan.md Phase 7; DOM-free, the boot's, tested in tests/larkplaces.test.ts): Larkhill
 * General (the hospital, at its main entrance), Larkhill University (the Old Quad, at the clock tower's gateway), the
 * Botanic Garden (at its glasshouse's door) and the Boathouse (on its apron by the river). Each has a pin, a panel
 * with Walk in (CityMap.astro, "coming soon"), its pick boxes (index.ts), a door's prompt (walk.ts `ALL_DOORS`) and
 * where you arrive (`LARK_SPAWNS`: the panel's Walk in, places.ts).
 */
import { ENTRANCE, FORECOURT, GENERAL_DOORS, PODIUM, WARD, WARD_TOP } from './larkgeneral';
import { QUADS, TOWER } from './larkquads';
import { BOATHOUSE, BOTANIC, GLASSHOUSE, GREEN_DOORS, WALK } from './larkgreen';

type Rect = [number, number, number, number];

export type LarkPlaceId = 'larkgeneral' | 'larkuni' | 'larkbotanic' | 'larkboat';
export const LARK_PLACE_IDS: LarkPlaceId[] = ['larkgeneral', 'larkuni', 'larkbotanic', 'larkboat'];

/** Each one's pick boxes (over the slab, `h` tall), the land its hover ring goes round, the pin's spot and height, and
 * the side the fly-in comes from where that isn't the south */
export interface LarkSpot {
  id: LarkPlaceId;
  boxes: { rect: Rect; h: number }[];
  land: Rect;
  pin: [number, number];
  pinH: number;
  faces?: 'n';
}
/** The Old Quad's block, and its north gateway under the clock tower */
const OLD = QUADS[0];
const GATE = TOWER.gate;
export const LARK_SPOTS: LarkSpot[] = [
  {
    // The hospital: its podium and ward block, the pin over the main entrance's canopy (clear of the ward block)
    id: 'larkgeneral',
    boxes: [
      { rect: PODIUM.rect, h: PODIUM.h },
      { rect: WARD.rect, h: WARD_TOP },
    ],
    land: [PODIUM.rect[0], PODIUM.rect[1], PODIUM.rect[2], FORECOURT[3]],
    pin: [ENTRANCE.x, ENTRANCE.z + ENTRANCE.reach / 2],
    pinH: PODIUM.h + 3,
  },
  {
    // The university: the Old Quad, the pin over the clock tower, the fly-in from the north (its gate faces the road)
    id: 'larkuni',
    boxes: [
      { rect: OLD.rect, h: 4 },
      { rect: TOWER.rect, h: TOWER.h + TOWER.rise },
    ],
    land: OLD.rect,
    pin: [(TOWER.rect[0] + TOWER.rect[2]) / 2, (TOWER.rect[1] + TOWER.rect[3]) / 2],
    pinH: TOWER.h + TOWER.rise + 2.6,
    faces: 'n',
  },
  {
    // The botanic garden: the glasshouse, the pin over its bay
    id: 'larkbotanic',
    boxes: [{ rect: GLASSHOUSE.rect, h: GLASSHOUSE.h + GLASSHOUSE.rise }],
    land: BOTANIC.rect,
    pin: [(GLASSHOUSE.bay[0] + GLASSHOUSE.bay[2]) / 2, (GLASSHOUSE.bay[1] + GLASSHOUSE.bay[3]) / 2],
    pinH: GLASSHOUSE.bayH + GLASSHOUSE.bayRise + 2.4,
  },
  {
    // The boathouse: the pin over its roof, the fly-in from the north (it faces the river, the walk behind it)
    id: 'larkboat',
    boxes: [{ rect: BOATHOUSE.rect, h: BOATHOUSE.h + BOATHOUSE.rise }],
    land: [BOATHOUSE.rect[0] - 1.5, BOATHOUSE.rect[1] - 1.5, BOATHOUSE.rect[2] + 1.5, BOATHOUSE.rect[3] + 1.5],
    pin: [(BOATHOUSE.rect[0] + BOATHOUSE.rect[2]) / 2, (BOATHOUSE.rect[1] + BOATHOUSE.rect[3]) / 2],
    pinH: BOATHOUSE.h + BOATHOUSE.rise + 2.4,
    faces: 'n',
  },
];

/** The doors (walk prompts that open each panel): the hospital's main entrance, the clock tower's gateway from the
 * road, the glasshouse's door, the boathouse's apron */
export const LARK_PLACE_DOORS: { id: LarkPlaceId; x: number; z: number; label: string }[] = [
  { id: 'larkgeneral', ...GENERAL_DOORS.main, label: 'Larkhill General' },
  { id: 'larkuni', x: GATE.at, z: TOWER.rect[1] - 0.5, label: 'Larkhill University' },
  { id: 'larkbotanic', ...GREEN_DOORS.glasshouse, label: 'The Botanic Garden' },
  // (the boathouse's at the apron's corner by the river walk, in reach of where you arrive on the walk)
  { id: 'larkboat', x: GREEN_DOORS.boathouse.x, z: BOATHOUSE.rect[1] + 0.2, label: 'The Boathouse' },
];

/** Where you arrive (the panels' Walk in, places.ts): a step or two back from each door, in reach of its prompt
 * (walk.ts: 1.7), facing it (yaw 0 faces
 * north, π south, π/2 west, -π/2 east: forward is (-sin yaw, -cos yaw), as in walk.ts) */
export const LARK_SPAWNS: Record<LarkPlaceId, { x: number; z: number; yaw: number }> = {
  // (on the forecourt, the main entrance north of you)
  larkgeneral: { x: GENERAL_DOORS.main.x, z: GENERAL_DOORS.main.z + 1.4, yaw: 0 },
  // (on the sidewalk north of the gateway, the clock tower south of you)
  larkuni: { x: GATE.at, z: TOWER.rect[1] - 1.4, yaw: Math.PI },
  // (on the garden's path, the glasshouse's door north of you)
  larkbotanic: { x: GREEN_DOORS.glasshouse.x, z: GREEN_DOORS.glasshouse.z + 1.4, yaw: 0 },
  // (on the river walk, the boathouse's apron south of you)
  larkboat: { x: GREEN_DOORS.boathouse.x, z: WALK.z1 - 0.6, yaw: Math.PI },
};
