/*
 * The inside of the homes' office (docs/estate-agent-plan.md step 2c; this branch's experiment only): one room under the
 * shop, reached by the fade as the homes' rooms are (sealed.ts), open to everyone and safe by the server's own rule
 * (deeddoors.ts `homeInside()`). DOM-free; officeroom3d.ts draws it, office-ui.ts walks him in and out.
 *
 * In its own frame: the middle of its floor is 0, 0, square to the map. The door's in its north wall (-z), under the
 * shop's; the homes hang on the walls either side of him as he comes in, the first eight on his left (+x); ahead, a table
 * with a model of Endswood on his left, the desk on his right.
 */
import type { DeedDoor } from './deeddoors';
import { SLAB } from './groundheight';
import { OFFICE, officeAt } from './homeoffice';
import type { SealedRect, SealedSeat } from './sealed';
import type { SealedRoom } from './sealedroom';
import { OFFICE_MID as MID, OFFICE_ROOM as ROOM } from './officerect';

/** Its door's half width and height; how far in the prompt stands, and where he comes in */
export const DOOR = { half: 0.36, h: 1.2, prompt: 0.35, stand: 1.5 } as const;

/** The homes' pictures: four across, two down, on each side wall (their middles along it and up, their size) */
export const PICS = { across: 4, z0: -1.52, gap: 0.72, ys: [1.08, 0.5], w: 0.62, h: 0.523 } as const;
export interface Pic {
  /** The home's place in the list, from 0 */
  i: number;
  side: 1 | -1;
  y: number;
  z: number;
}
/** Every picture, the homes in their NFTs' order: read left to right by somebody facing that wall, the top row first */
export const pics = (): Pic[] =>
  Array.from({ length: 16 }, (_, i) => {
    const side = i < 8 ? 1 : -1;
    const col = i % PICS.across;
    // (facing east, north's on the left; facing west, south is)
    return { i, side, y: PICS.ys[Math.floor((i % 8) / PICS.across)], z: PICS.z0 + PICS.gap * (side > 0 ? col : PICS.across - 1 - col) };
  });

/** The model of Endswood: the table it stands on, its top's height, and what of the city it shows, a hundredth of its size, lying the way the streets do */
export const TABLE = { rect: [1.05, 0.95, 2.15, 2.15] as SealedRect, h: 0.46 } as const;
export const MODEL = { x: -239, z: 394, k: 0.01 } as const;
const tableMid = [(TABLE.rect[0] + TABLE.rect[2]) / 2, (TABLE.rect[1] + TABLE.rect[3]) / 2] as const;
/** A place in the city on the model */
export const onModel = (x: number, z: number): [number, number] => [tableMid[0] + (x - MODEL.x) * MODEL.k, tableMid[1] + (z - MODEL.z) * MODEL.k];

export const DESK = { rect: [-2.1, 1.05, -0.7, 1.45] as SealedRect, h: 0.42 } as const;
/** Who's behind it: made up */
export const AGENT = { name: 'Marnie', x: -1.4, z: 1.88 } as const;
/** What Marnie says: as he comes in, a different one each visit; then for what he's done, each once a visit. Short enough for one line on a phone */
export const MARNIE = {
  hello: ["Have a look round, they're on the walls", "Pick one on the table, I'll mark it", 'Take your time, nobody can hurt you here', "The show home's through the back"],
  back: "Any others you'd like to see?",
  looking: 'Use it to see more of that one',
  marked: "It's marked on your map",
} as const;
/** Come to see inside a home he picked in the menu */
export const readyFor = (home: string) => `Through the back for ${home}`;
export const says = (line: string) => `${AGENT.name} · ${line}`;
/** A visit's lines: each said the first time it's asked for, null after */
export function visitLines() {
  const said = new Set<string>();
  return (what: 'back' | 'looking' | 'marked') => (said.has(what) ? null : (said.add(what), says(MARNIE[what])));
}
/** How near he has to be for Marnie to turn to him, and how far round */
const TURNS = { near: 2.6, far: 0.85 } as const;
/** The way Marnie faces (0 south): at whoever's near, no further round than a turn of the shoulders; down the room otherwise */
export function agentFaces(p: { x: number; z: number }) {
  const [x, z] = [p.x - MID[0] - AGENT.x, p.z - MID[1] - AGENT.z];
  if (Math.hypot(x, z) > TURNS.near || z > -0.1) return Math.PI;
  return Math.PI + Math.max(-TURNS.far, Math.min(TURNS.far, Math.atan2(-x, -z)));
}

export type ThingKind = 'desk' | 'agent' | 'model' | 'sofa' | 'plant';
export interface Thing {
  kind: ThingKind;
  rect: SealedRect;
  h: number;
}
export const THINGS: readonly Thing[] = [
  { kind: 'desk', rect: DESK.rect, h: DESK.h },
  { kind: 'agent', rect: [AGENT.x - 0.16, AGENT.z - 0.14, AGENT.x + 0.16, AGENT.z + 0.14], h: 0.7 },
  { kind: 'model', rect: TABLE.rect, h: TABLE.h },
  { kind: 'sofa', rect: [-2.3, -2.45, -0.8, -1.95], h: 0.46 },
  { kind: 'plant', rect: [-2.75, 2.05, -2.45, 2.35], h: 0.7 },
];
export const SEATS: readonly SealedSeat[] = [
  { id: 'office-sofa', x: -1.9, z: -2.15, ry: 0, h: 0.29, back: 0 },
  { id: 'office-sofa2', x: -1.2, z: -2.15, ry: 0, h: 0.29, back: 0 },
];

/** The room, for walking (sealedroom.ts) */
export function officeRoom(): SealedRoom {
  const [x, z] = MID;
  const move = (r: SealedRect): SealedRect => [r[0] + x, r[1] + z, r[2] + x, r[3] + z];
  return {
    rect: move([-ROOM.x, -ROOM.z, ROOM.x, ROOM.z]),
    floor: ROOM.floor,
    ceil: ROOM.ceil,
    things: THINGS.map((t) => ({ rect: move(t.rect), h: t.h })),
    seats: SEATS.map((s) => ({ ...s, x: s.x + x, z: s.z + z })),
  };
}

/** Where the fade puts him: just inside, looking down the room; back out on the sidewalk, looking at the street */
export const comingIn = () => ({ x: MID[0], z: MID[1] - ROOM.z + DOOR.stand, y: ROOM.floor - SLAB, yaw: Math.PI });
export const comingOut = () => {
  const [x, z] = officeAt(-0.05, 0.75);
  return { x, z, y: 0, yaw: Math.atan2(-OFFICE.face[0], -OFFICE.face[1]) };
};

/** The show home's door in the wall across from the front one, between the model and the desk (showhome.ts): its middle, half width and height */
export const SHOW_DOOR = { x: 0.15, half: 0.34, h: 1.12 } as const;
/** Back from the show home: by its door, looking up the room */
export const comingBack = () => ({ x: MID[0] + SHOW_DOOR.x, z: MID[1] + ROOM.z - 0.95, y: ROOM.floor - SLAB, yaw: 0 });

export const SHOW_IN = 'homes:show:in';
export const OUT_ID = 'homes:out';
export const DESK_ID = 'homes:desk';
export const PIN_ID = 'homes:pin:';

interface P3 {
  x: number;
  y: number;
  z: number;
}
/** What he's looking at, stood near it: a home's picture on the wall, or the house nearest his gaze on the model (the home's place in the list, from 0); or null */
export function lookedAt(p: P3, eye: P3, to: P3, homes: readonly DeedDoor[]): { on: 'wall' | 'model'; i: number } | null {
  const [px, pz] = [p.x - MID[0], p.z - MID[1]];
  if (Math.hypot(px, pz + ROOM.z - DOOR.prompt) < 0.6 || Math.hypot(px - SHOW_DOOR.x, pz - ROOM.z + 0.3) < 0.5) return null;
  const [ex, ey, ez] = [eye.x - MID[0], eye.y - ROOM.floor, eye.z - MID[1]];
  const [x0, z0, x1, z1] = TABLE.rect;
  if (to.y < 0.15 && Math.hypot(Math.max(x0 - px, 0, px - x1), Math.max(z0 - pz, 0, pz - z1)) < 0.75) {
    // Where he's looking crosses the table, seen from above: from `t0` to `t1` along it
    let [t0, t1] = [0, Infinity];
    for (const [p0, d, lo, hi] of [[ex, to.x, x0, x1], [ez, to.z, z0, z1]]) {
      const [a, b] = Math.abs(d) < 1e-6 ? (p0 > lo && p0 < hi ? [-Infinity, Infinity] : [1, 0]) : [(lo - p0) / d, (hi - p0) / d].sort((m, n) => m - n);
      [t0, t1] = [Math.max(t0, a), Math.min(t1, b)];
    }
    if (t1 - t0 > 0.25) {
      // (looking straight ahead, over it: the far side of it, so facing it is enough)
      const t = Math.min(t1, to.y < -0.01 ? Math.max(t0, (TABLE.h - ey) / to.y) : t1);
      const [hx, hz] = [ex + to.x * t, ez + to.z * t];
      let [i, best] = [-1, Infinity];
      homes.forEach((h, k) => {
        const [mx, mz] = onModel(h.mid[0], h.mid[1]);
        const e = Math.hypot(mx - hx, mz - hz);
        if (e < best) [i, best] = [k, e];
      });
      return { on: 'model', i };
    }
  }
  const side = to.x > 0 ? 1 : -1;
  if (Math.abs(to.x) < 0.3 || ROOM.x - px * side > 1.8) return null;
  const t = (side * ROOM.x - ex) / to.x;
  const [hy, hz] = [ey + to.y * t, ez + to.z * t];
  const near = pics()
    .filter((q) => q.side === side)
    .map((q) => ({ q, up: Math.abs(q.y - hy), along: Math.abs(q.z - hz) }))
    .sort((a, b) => Math.hypot(a.up, a.along) - Math.hypot(b.up, b.along))[0];
  return near.up < 0.6 && near.along < 0.5 ? { on: 'wall', i: near.q.i } : null;
}

/** Its prompts where nothing's looked at: the way out, the desk, the show home */
export const officePrompts = () => [
  { id: OUT_ID, x: MID[0], z: MID[1] - ROOM.z + DOOR.prompt, label: 'Go out' },
  { id: DESK_ID, x: MID[0] + AGENT.x, z: MID[1] + DESK.rect[1] - 0.3, label: 'See all homes' },
  { id: SHOW_IN, x: MID[0] + SHOW_DOOR.x, z: MID[1] + ROOM.z - 0.3, label: 'Show home' },
];
