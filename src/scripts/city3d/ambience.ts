/*
 * What the city sounds like where you are (docs/growth-plan.md Phase 8;
 * DOM-free, tested in tests/ambience.test.ts): how much of each ambient layer
 * the sound engine (sound.ts) mixes in round a spot, so the sound follows
 * the district you're in rather than centring on the Emporium: the city's
 * hum in town, fading out past it; the river close to the water; the rush of
 * traffic beside the ring highway and the town's avenues; wind over the open
 * land and the woods; the arcade's beat near the Emporium; and in The
 * Trenches (the grit step) the hood's own: distant sirens and a dog now and
 * then (`hood`), a boombox by a walk-up's stoop (`boombox`), Club PULSE's
 * beat through its walls by the door (`club`); the el's rumble follows the
 * train itself (metro3d.ts `rumbleAt()`). In Westlake Park (step 3) the
 * park's own: birdsong by day and an owl at night (`park`), the lake
 * lapping (`water`). In Uptown (finance plan Phase 6) the hum is quieter
 * (`UPTOWN_HUSH`), the plaza's pool and water wall splash (`fountain`) and the
 * circle's traffic comes round it (`road`). In Crestmont (docs/crestmont-plan.md Phase 8) a quiet hum
 * (`CREST_HUM`) and little wind, birds by day and an owl at night as the park's, the sprinklers by day and the crickets
 * at night (`crest`), and the Drive's and the civic hall's fountains (`fountain`). In Sunridge (docs/suburb-plan.md
 * Phase 5) the same quiet hum (`SUN_HUM`), its sprinklers, crickets and birds as Crestmont's and a lawnmower now and
 * then (`suburb`). On the Neon Mile (docs/strip-plan.md Phase 5) its crowd (`strip`), the slot machines' chimes by
 * the casinos' doors (`casino`) and, round the Gondolier's lake, the fountain show's music while a show is on (`show`).
 *
 * The polish pass's sound phase (docs/polish-plan.md theme 3): the town's hum is the loudest of every built-up
 * part's (`HUMS`: the town itself, The Trenches, Uptown and Uptown North hushed, the mall, the Neon Mile, the
 * Docks, the airport, the kart park and Southfield Yards, each eased out past its land), so no
 * district reads as open country; and the places with a sound of their own have a layer: the waterfront
 * (`waterfront`: gulls by day, a foghorn now and then, along The Trenches' boardwalk, Pier 7 and the Night
 * Market's deck and the town's promenades; the market's murmur after dusk is `market`), Southbank Docks (`docks`:
 * gulls, a crane's hoist whine, a ship's horn now and then), the airport (`jets`: an airliner's roar rising and
 * fading as one takes off or lands, from the timetable, so it's the same for everyone), inside Starlight Mall
 * (`indoor`: a soft indoor hum and murmur; sound.ts damps the outdoor layers by it), Southfield Yards (`yards`: a
 * compressor running, a reversing beep now and then) and the kart park (`karts`: engines idling and a tannoy's
 * murmur, low; a race's own karts are kart.ts's). (The stadium's match nights went with it: removed 2026-11-22.)
 * On Endswood Estate (docs/estate-plan.md Phase 7) its own (`ends`: pigeons by day, a moped now and then, the two-tone
 * siren far off, the ice-cream van's jingle on a summer's day), Bunker Sound's beat out of its garage door (`studio`)
 * and St Aldwyn's bell on the hour, heard across the estate and beyond (`bell`). On the civic square
 * (docs/civic-plan.md Phase 4) footsteps and a murmur by day and the flags in the wind (`civic`), and City Hall's bell
 * on the hour from its tower, deeper than St Aldwyn's (`hallBell`). On the golf course (docs/golf-plan.md Phase 5)
 * the park's birds and owl (`GOLF_BIRDS`) and Crestmont's sprinklers and crickets (`GOLF_LAWNS`), over its land
 * (golflift.ts `golfShare()`), the wind softened as on the lawns. In Larkhill (docs/campus-plan.md Phase 6) a quiet hum
 * (`HUMS.campus`), the park's birds (`CAMPUS_BIRDS`), the union's terrace's murmur (the café's) and the university's
 * clock chiming the hour from its tower, lighter than the bells (`clock`).
 */
import { inHouse } from './home';
import { CITY_EXT, RIVER } from './layout';
import { edgesAt } from './river';
import { PLAN, distToStreet } from './streetplan';
import { fromHighway, insideHighway } from './highway';
import { DOORS } from './solids';
import { TRENCH_RECT, inTrenches } from './trenches';
import { BOOMBOXES } from './grit';
import { CLUB } from './avenue';
import { BANDSTAND, GRAND, LAKEHOUSE, WESTLAKE_RECT, grandAt, inPark, lakeDist } from './westlake';
import { CIRCLE, UPTOWN_RECT, inUptown } from './uptown';
import { NORTH_RECT } from './uptownnorth';
import { CENTRE, POOL, WALL_RUNS, WATER_WALL } from './plaza';
import { CREST_RECT } from './crestmont';
import { golfShare } from './golflift';
import { DRESSED, HOSPITAL } from './larkhill';
import { TOWER } from './larkquads';
import { TERRACE } from './larkcampus';
import { STRIP_RECT, inStrip } from './strip';
import { RESORTS, resortOf } from './resorts';
import { SPHERE_DOOR } from './stripmarks';
import { FOUNTAINS as DRIVE_FOUNTAINS } from './coral';
import { CIVIC } from './crestsites';
import { SUNRIDGE_RECT, inSunridge } from './sunridge';
import { LOT9_RADIO, LOT9_RECT, inLot9 } from './lot9';
import { HALL, MALL_AREA, PAVILION } from './mall';
import { L1, LINK, ROOF as LINK_ROOF } from './malllink';
import { COURT_TALLEST, EAST_X, NORTH, SOUTH, WEST_X } from './courtinside';
import { DOCKS_RECT } from './docks';
import { IRONSIDE_RECT, ironDist } from './industry';
import { FLIGHTS, SITE, poseAt } from './airfield';
import { KART2_PLACE } from './kartswitch';
import { DECKS, MARKET_DECK } from './waterfront';
import { PROMENADE } from './outer';
import { YARDS_RECT, inYards } from './southfield';
import { ENDSWOOD_RECT, inEndswood } from './endswood';
import { FOUNTAIN as CIVIC_FOUNTAIN, FOUNTAINS as CIVIC_FOUNTAINS, HALL_BELL, SQUARE as CIVIC_SQUARE } from './civic';
import { fromWall } from './wall';
import { fromFence, inAirbase } from './airbase';
import { ENDS_DOORS } from './endsplaces';
import { TOWER as ALDWYNS_TOWER } from './aldwyns';
import { zoneAt } from './south';
import { SOUTH_GROUND_RECT } from './southground';
import { SHOPS } from './highroad';
import { carPose, trackOf, trainAt } from './southtrains';

export interface Ambience {
  /** The town's hum, 0-1 */
  city: number;
  /** Water lapping, 0-1 */
  water: number;
  /** Traffic's rush, 0-1 */
  road: number;
  /** Wind over open land, 0-1 */
  open: number;
  /** The Emporium's beat, 0-1 */
  beat: number;
  /** The Trenches: sirens far off, a dog now and then, 0-1 */
  hood: number;
  /** A boombox by a stoop, 0-1 */
  boombox: number;
  /** Club PULSE's beat, muffled by its walls, 0-1 */
  club: number;
  /** Westlake Park: birds by day, an owl at night, 0-1 */
  park: number;
  /** Uptown's plaza: its pool's jets and the water wall; Crestmont's fountains, 0-1 */
  fountain: number;
  /** Crestmont: the sprinklers by day, the crickets at night (and its birds and owl, as the park's), 0-1 */
  crest: number;
  /** Sunridge: the sprinklers and a lawnmower by day, the crickets at night, 0-1 */
  suburb: number;
  /** The Neon Mile: its crowd's hum, 0-1 */
  strip: number;
  /** Slot machines' chimes through a casino's doors, 0-1 */
  casino: number;
  /** By the Gondolier's lake: the fountain show's music (sound.ts plays it while a show is on), 0-1 */
  show: number;
  /** The waterfront (the boardwalk, Pier 7, the market's deck, the town's promenades): gulls by day, a foghorn now and then, 0-1 */
  waterfront: number;
  /** The Night Market's deck: its murmur after dusk, 0-1 */
  market: number;
  /** Southbank Docks: gulls, a crane's hoist whine, a ship's horn now and then, 0-1 */
  docks: number;
  /** The airport: an airliner's roar as one takes off or lands nearby, rising and fading, 0-1 */
  jets: number;
  /** Inside Starlight Mall: a soft indoor hum and murmur (the outdoor layers damped by it), 0-1 */
  indoor: number;
  /** Inside Degen's house (home.ts): the street comes through the walls faintly, a quiet room's hum, 0-1 */
  home: number;
  /** Southfield Yards: a compressor running, a reversing beep now and then, 0-1 */
  yards: number;
  /** Ironside Works (docs/industry-plan.md Phase 6d): a low hum, a far clank, the shift's whistle (sound.ts), 0-1 */
  industry: number;
  /** The kart park: engines idling, a tannoy's murmur, 0-1 */
  karts: number;
  /** Northgate Air Base (docs/military-plan.md Phase 4): far engines across the field, 0-1 (all of it inside its fence,
   * fading over 80 past it) */
  airbase: number;
  /** Endswood Estate: pigeons, mopeds, the two-tone siren far off, the ice-cream van, 0-1 */
  ends: number;
  /** Bunker Sound's beat out of its garage door, 0-1 */
  studio: number;
  /** St Aldwyn's bell (sound.ts tolls it on the hour), 0-1 */
  bell: number;
  /** The civic square (docs/civic-plan.md Phase 4): footsteps and murmur by day, the flag and banners in the wind, 0-1 */
  civic: number;
  /** City Hall's bell in its tower (sound.ts tolls it on the hour, deeper than St Aldwyn's), 0-1 */
  hallBell: number;
  /** Westlake Park's bandstand (docs/westlake-plan.md Phase 7): the band's music while it plays (sound.ts asks parkcrowd.ts whether it is), 0-1 */
  band: number;
  /** The Lakehouse Café's tables: a murmur of talk and cups by day, 0-1 */
  cafe: number;
  /** Larkhill (docs/campus-plan.md Phase 6): its share of the quarter, 0-1: birdsong by day and an owl at night as the
   * park's (`CAMPUS_BIRDS`), a quiet hum (`HUMS.campus`), the union's terrace's murmur in `cafe` */
  campus: number;
  /** Larkhill University's clock in its tower over the Old Quad (sound.ts chimes it on the hour, lighter than the two
   * bells), 0-1 */
  clock: number;
  /** By the wall round the city (docs/wall-plan.md Phase 6): the wind along its face and a low hum off it, 0-1 */
  wall: number;
  /** Below ground by the south's underground line: a tube train's rumble as it passes (index.ts mixes it with the el's), 0-1 */
  tube: number;
}
/** How far from the wall's inner face its sound carries (full at its foot) */
export const WALL_SOUND = 70;
/** How much of the town's hum Crestmont has (a quiet, well-off hum) */
export const CREST_HUM = 0.4;
/** Crestmont's fountains: x, z, the basin's radius */
const CREST_FOUNTAINS: [number, number, number][] = [...DRIVE_FOUNTAINS.map((f): [number, number, number] => [f.x, f.z, f.r]), ...CIVIC.fountains.map(([x, z]): [number, number, number] => [x, z, CIVIC.fountainR])];
/** How much of the town's hum Sunridge has (a suburb's quiet) */
export const SUN_HUM = 0.3;
/** How much quieter the town's hum is deep in Uptown (its offices, glass and the river) */
export const UPTOWN_HUSH = 0.35;
/** The Neon Mile's casino doors (the resorts' and the Sphere's), and the lake the fountain show plays on */
const CASINO_DOORS = [...RESORTS.map((r) => r.door), SPHERE_DOOR];
const SHOW_LAKE = resortOf('gondolier')!.water[0];
/**
 * How much of the town's hum each built-up part has on its land (the town's own is 1 inside `CITY_EXT`), and how
 * far past its edge it fades out: The Trenches (its own `hood` layer over it), Uptown and Uptown North hushed
 * (`UPTOWN_HUSH`), the mall's car parks and forecourt, the Neon Mile (its crowd's `strip` over it), the Docks'
 * yards, the airport's landside, the kart park, Southfield Yards and Ironside Works
 */
export const HUMS = {
  trenches: { level: 0.8, fade: 40 },
  uptown: { level: 1 - UPTOWN_HUSH, fade: 30 },
  mall: { level: 0.7, fade: 40 },
  strip: { level: 0.8, fade: 30 },
  docks: { level: 0.5, fade: 40 },
  airport: { level: 0.45, fade: 50 },
  karts: { level: 0.4, fade: 40 },
  yards: { level: 0.5, fade: 40 },
  works: { level: 0.45, fade: 40 },
  // (Larkhill: a hospital's and a university's quiet streets)
  campus: { level: 0.35, fade: 30 },
} as const;
/** How far past Ironside Works' land its sound carries */
export const WORKS_SOUND = 60;
/** The south (docs/south-plan.md Phase 6e): Bunker Sound's garage door, St Aldwyn's tower, the High Road's shop fronts */
const STUDIO_DOOR = ENDS_DOORS.find((d) => d.id === 'bunker')!;
const BELL_AT: [number, number] = [(ALDWYNS_TOWER[0] + ALDWYNS_TOWER[2]) / 2, (ALDWYNS_TOWER[1] + ALDWYNS_TOWER[3]) / 2];
const HIGH_ROAD_FRONTS = SHOPS.filter((s) => s.name).map((s) => s.at);
/** Below this a walker's under the ground (a subway, an underpass, a station's hall or platform) */
export const BELOW = -1.2;
/** How much of the village's birdsong (and its owl) there is, as the park's */
export const VILLAGE_BIRDS = 0.7;
/** The golf course's birds and its sprinklers and crickets (the park's and Crestmont's layers) */
export const GOLF_BIRDS = 0.85;
export const GOLF_LAWNS = 0.7;
/** How much of the park's birdsong Larkhill has (its quads, its wood's garden, its bank) */
export const CAMPUS_BIRDS = 0.75;
/** Larkhill's quarter for the ear: its rows, the hospital's block and the garden in the wood, down to the water */
const CAMPUS_RECT: Rect = [DRESSED[0], HOSPITAL[1], DRESSED[1], RIVER[0] + 8];
/** The clock tower's middle */
const CLOCK_AT: [number, number] = [(TOWER.rect[0] + TOWER.rect[2]) / 2, (TOWER.rect[1] + TOWER.rect[3]) / 2];
/** How loud the High Road's shoppers' murmur is (the Neon Mile's crowd's sound, quieter) */
export const HIGH_ROAD_MURMUR = 0.4;
/** The village's, the bungalows' and the fields' share round x, z (a few points: no hard edge as you walk out of it) */
function villageShare(x: number, z: number) {
  const [x0, z0, x1, z1] = SOUTH_GROUND_RECT;
  let n = 0;
  const pts: [number, number][] = [[x, z], [x + 12, z], [x - 12, z], [x, z + 12], [x, z - 12]];
  for (const [px, pz] of pts) {
    if (px < x0 || px > x1 || pz < z0 || pz > z1) continue;
    const zone = zoneAt(px, pz);
    if (zone === 'village' || zone === 'bungalow' || zone === 'fields') n++;
  }
  return n / pts.length;
}
/** A tube train's rumble below ground (southtrains.ts: where the timetable has the two trains now), loudest close by */
export function tubeRumbleAt(x: number, z: number, t: number) {
  let r = 0;
  for (const k of [0, 1]) {
    const at = trainAt(k, t);
    const [cx, cz] = carPose(at.s, trackOf(k)).at;
    // (a standing train idles, a running one rumbles)
    r = Math.max(r, (at.stop === null ? 1 : 0.3) * (1 - smooth(6, 50, Math.hypot(x - cx, z - cz))));
  }
  return r;
}
/** How far past the airport's land the jets are listened for (their roar carries) */
export const JETS_REACH = 200;

type Rect = [number, number, number, number];
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** How far x, z is outside a rect (0 inside) */
const past = (r: Rect, x: number, z: number) => Math.hypot(Math.max(r[0] - x, x - r[2], 0), Math.max(r[1] - z, z - r[3], 0));
/** 1 inside a rect, easing to 0 from `a` to `b` past its edge */
const near = (r: Rect, x: number, z: number, a: number, b: number) => 1 - smooth(a, b, past(r, x, z));
const AVENUES = PLAN.streets.filter((s) => s.kind === 'avenue');
const EMPORIUM = DOORS.find((d) => d.id === 'emporium')!;
/** The waterfront's decks (The Trenches' boardwalk, Pier 7's neck and head, the market's deck) and the town's promenades along both banks */
const WATERFRONT: Rect[] = [...DECKS, [PROMENADE.x[0], PROMENADE.north[0], PROMENADE.x[1], PROMENADE.north[1]], [PROMENADE.x[0], PROMENADE.south[0], PROMENADE.x[1], PROMENADE.south[1]]];
const JETS = FLIGHTS.filter((f) => f.kind === 'jet');
const KART_RECT: Rect = KART2_PLACE.site;

/**
 * An airliner's roar at x, z at time `t` (seconds, the timetable's clock): the loudest of the jets rolling fast
 * (taking off or landing) or flying low nearby, by how far off it is; 0 past `JETS_REACH` of the airport's land
 */
export function jetsAt(x: number, z: number, t: number): number {
  if (past(SITE, x, z) > JETS_REACH) return 0;
  let roar = 0;
  for (const f of JETS) {
    const p = poseAt(f, t);
    if (p.power <= 0) continue;
    // Rolling: only at speed (taxiing is quiet); flying: only low
    const state = p.ground ? smooth(8, 20, p.v) : 1 - smooth(6, 40, p.y);
    if (state <= 0) continue;
    roar = Math.max(roar, state * (1 - smooth(20, JETS_REACH, Math.hypot(x - p.x, z - p.z))));
  }
  return roar;
}

/**
 * The layers at x, z; `lift` is how far above it the listener is (the City
 * view's camera): the beat fades with it as before, and the ground's layers
 * soften to a wash of the town; `t` is the clock (seconds) for the jets' timetable; `floor` is the height a walker
 * stands at (the Skywalk's floors over the street, not the street under them)
 */
export function ambienceAt(x: number, z: number, lift = 0, t = Date.now() / 1000, floor = 0): Ambience {
  // Out of town: how far past the town's edge
  const ox = Math.max(CITY_EXT[0] - x, x - CITY_EXT[1], 0);
  const oz = Math.max(CITY_EXT[0] - z, z - CITY_EXT[1], 0);
  const out = Math.hypot(ox, oz);
  const city = 1 - smooth(0, 70, out);
  // (to the water's edges as they curve: river.ts)
  const [rn, rs] = edgesAt(x);
  const river = Math.max(rn - z, z - rs, 0);
  const water = 1 - smooth(3, 28, river);
  // The highway carries traffic all the way round; the avenues only inside it (out past it they're empty)
  let avenue = Infinity;
  if (insideHighway(x, z)) for (const s of AVENUES) avenue = Math.min(avenue, distToStreet(s, [x, z]));
  const road = Math.max(1 - smooth(10, 45, fromHighway(x, z)), 0.6 * (1 - smooth(4, 22, avenue)));
  const beat = 1 - smooth(8, 36, Math.hypot(x - EMPORIUM.x, z - EMPORIUM.z) + lift * 0.4);
  const k = 1 - 0.6 * smooth(20, 160, lift);
  // The Trenches: all of it inside, fading out over 30 past its edge
  const fromHood = inTrenches(x, z) ? 0 : past(TRENCH_RECT, x, z) + 4;
  // (and Endswood south of the highway, and Lot 9 south of it: their dogs, sirens far off; endswood.ts, lot9.ts)
  const fromLot9 = Math.min(inLot9(x, z) ? 0 : past(LOT9_RECT, x, z) + 4, inEndswood(x, z) ? 0 : past(ENDSWOOD_RECT, x, z) + 4);
  const hood = 1 - smooth(0, 30, Math.min(fromHood, fromLot9));
  let box = Infinity;
  for (const b of BOOMBOXES) box = Math.min(box, Math.hypot(x - b.x, z - b.z));
  // (Lot 9's radio by the fire pit, as a boombox's)
  box = Math.min(box, Math.hypot(x - LOT9_RADIO.x, z - LOT9_RADIO.z));
  const boombox = 1 - smooth(2, 20, box + lift * 0.5);
  const club = 1 - smooth(3, 32, Math.hypot(x - CLUB.door.x, z - CLUB.door.z) + lift * 0.5);
  // Westlake Park: all of it on its land, fading out over 30 past it; the lake lapping close by
  const fromPark = inPark([x, z]) ? 0 : past(WESTLAKE_RECT, x, z) + 4;
  const park = 1 - smooth(0, 30, fromPark);
  const fromLake = Math.max(0, lakeDist(x, z));
  const lake = 0.8 * (1 - smooth(2, 22, fromLake + lift * 0.4));
  // Uptown: a quieter hum on its land (fading in over 20 from its edge), the circle's traffic round it, the plaza's water
  const fromUptown = inUptown(x, z) ? 0 : past(UPTOWN_RECT, x, z);
  const hush = 1 - UPTOWN_HUSH * (1 - smooth(0, 20, fromUptown));
  const circle = 0.55 * (1 - smooth(2, 18, Math.abs(Math.hypot(x - CIRCLE.x, z - CIRCLE.z) - CIRCLE.r)));
  let wall = Infinity;
  for (const [a, c] of WALL_RUNS) wall = Math.min(wall, Math.hypot(x - WATER_WALL.x, z - Math.min(c, Math.max(a, z))));
  const pool = Math.max(0, Math.hypot(x - CENTRE[0], z - CENTRE[1]) - POOL.r);
  // Crestmont: all of it on its land, fading out over 30 past it; its fountains close by
  const crest = near(CREST_RECT, x, z, 0, 30);
  let spring = Infinity;
  for (const [fx, fz, r] of CREST_FOUNTAINS) spring = Math.min(spring, Math.max(0, Math.hypot(x - fx, z - fz) - r));
  // (and the civic square's twin fountains in front of City Hall, docs/civic-plan.md Phase 5, and the park's grand
  // terrace's: docs/westlake-plan.md Phase 7)
  let civicJet = Infinity;
  for (const [fx, fz] of CIVIC_FOUNTAINS) civicJet = Math.min(civicJet, Math.max(0, Math.hypot(x - fx, z - fz) - CIVIC_FOUNTAIN.r));
  const [gx, gz] = grandAt(GRAND.fountain.d, 0);
  civicJet = Math.min(civicJet, Math.max(0, Math.hypot(x - gx, z - gz) - GRAND.fountain.r));
  const fountain = Math.max(1 - smooth(1.5, 18, Math.min(pool, wall) + lift * 0.5), 0.8 * (1 - smooth(1, 14, Math.min(spring, civicJet) + lift * 0.5)));
  // Sunridge: all of it on its land, fading out over 30 past its wall
  const suburb = 1 - smooth(0, 30, inSunridge(x, z, 0) ? 0 : past(SUNRIDGE_RECT, x, z) + 2);
  // Knob Hill Golf Club (docs/golf-plan.md Phase 5): on its land (its share, blurred over its edge), less from high
  // over it: birdsong by day and an owl at night as the park's, the sprinklers by day and the crickets at night as
  // Crestmont's, the wind softened as on the lawns
  const course = golfShare(x, z, 1) * (1 - smooth(10, 60, lift));
  // (the gardened districts: their lawns and walls take the wind)
  const lawns = Math.max(crest, suburb, course);
  // The Neon Mile: its crowd all over its land, fading over 25 past it; the casinos' chimes by their doors; the show's
  // music round the Gondolier's lake
  const strip = 1 - smooth(0, 25, inStrip(x, z) ? 0 : past(STRIP_RECT, x, z));
  let door = Infinity;
  for (const d of CASINO_DOORS) door = Math.min(door, Math.hypot(x - d.x, z - d.z));
  const casino = 1 - smooth(2, 16, door + lift * 0.5);
  const show = 1 - smooth(4, 55, past(SHOW_LAKE, x, z) + lift * 0.4);
  // Southfield Yards: on its land, fading out over 30 past it
  const yards = 1 - smooth(0, 30, inYards(x, z) ? 0 : past(YARDS_RECT, x, z));
  // Ironside Works: on its land, fading past it (asked only near it: its edge is a long line)
  const fromWorks = past(IRONSIDE_RECT, x, z) > WORKS_SOUND ? Infinity : ironDist(x, z);
  const industry = 1 - smooth(0, WORKS_SOUND, fromWorks);
  // The hum is the loudest of every built-up part's: the town's (hushed in Uptown and Sunridge, which it reaches),
  // Crestmont's and Sunridge's own, The Trenches', Uptown's and Uptown North's hushed, the mall's, the Neon Mile's,
  // the Docks', the airport's, the kart park's and Southfield Yards'
  const H = HUMS;
  const town = Math.max(
    city * hush * (1 - (1 - SUN_HUM) * suburb),
    CREST_HUM * crest,
    SUN_HUM * suburb,
    H.trenches.level * (inTrenches(x, z) ? 1 : near(TRENCH_RECT, x, z, 0, H.trenches.fade)),
    H.uptown.level * Math.max(near(UPTOWN_RECT, x, z, 0, H.uptown.fade), near(NORTH_RECT, x, z, 0, H.uptown.fade)),
    H.mall.level * near(MALL_AREA, x, z, 0, H.mall.fade),
    H.strip.level * (inStrip(x, z) ? 1 : near(STRIP_RECT, x, z, 0, H.strip.fade)),
    H.docks.level * near(DOCKS_RECT, x, z, 0, H.docks.fade),
    H.airport.level * near(SITE, x, z, 0, H.airport.fade),
    H.karts.level * near(KART_RECT, x, z, 0, H.karts.fade),
    H.yards.level * (inYards(x, z) ? 1 : near(YARDS_RECT, x, z, 0, H.yards.fade)),
    H.works.level * (1 - smooth(0, H.works.fade, fromWorks)),
    H.campus.level * near(CAMPUS_RECT, x, z, 0, H.campus.fade)
  );
  // The waterfront's decks and the promenades (the gulls, the foghorn), the market's deck after dusk
  let waterfront = 0;
  for (const r of WATERFRONT) waterfront = Math.max(waterfront, near(r, x, z, 2, 24));
  const market = near(MARKET_DECK, x, z, 1, 20);
  const docks = near(DOCKS_RECT, x, z, 0, 30);
  const jets = jetsAt(x, z, t);
  // Inside the mall: the hall, the Skywalk and its pavilion, Palm Court's roofed promenade (a little way out of their
  // doors too); the City view's camera over their roofs hears none of it
  const indoor = Math.max(
    near(HALL.rect, x, z, 0, 5) * (1 - smooth(HALL.h, HALL.h + 10, lift)),
    Math.max(floor > L1 - 1 ? near(LINK, x, z, 0, 3) : 0, near(PAVILION, x, z, 0, 3)) * (1 - smooth(LINK_ROOF, LINK_ROOF + 8, lift)),
    near([WEST_X, NORTH, EAST_X, SOUTH], x, z, 0, 4) * (1 - smooth(COURT_TALLEST, COURT_TALLEST + 10, lift))
  );
  // Inside Degen's house (walking: the City view over its roof hears the street)
  const home = inHouse(x, z) && lift < 3 ? 1 : 0;
  const karts = near(KART_RECT, x, z, 0, 40);
  const airbase = inAirbase(x, z) ? 1 : 1 - smooth(0, 80, fromFence(x, z));
  // Endswood: all of it on its land, fading over 25 past it. Bunker Sound's beat and St Aldwyn's bell come back with
  // their buildings (docs/south-plan.md Phases 2 and 3: the south was re-laid, Phase 1b)
  // (how far off its land: its land is its blocks and streets, not the fields inside its bounds)
  const fromEnds = inEndswood(x, z) ? 0 : ([4, 8, 12, 16, 20, 25].find((m) => inEndswood(x, z, m)) ?? 30) - 4;
  const ends = 1 - smooth(0, 25, Math.max(0, fromEnds));
  // (and since the south's Phase 6e: Bunker Sound's beat out of its garage door, St Aldwyn's bell across the estate and beyond)
  const studio = 1 - smooth(2, 26, Math.hypot(x - STUDIO_DOOR.x, z - STUDIO_DOOR.z) + lift * 0.5);
  const bell = 1 - smooth(30, 220, Math.hypot(x - BELL_AT[0], z - BELL_AT[1]) + lift * 0.3);
  // The village, the bungalows and the fields: birdsong by day, an owl at night (the park's); the High Road's shoppers
  const birds = VILLAGE_BIRDS * villageShare(x, z);
  let front = Infinity;
  for (const [fx, fz] of HIGH_ROAD_FRONTS) front = Math.min(front, Math.hypot(x - fx, z - fz));
  const shoppers = HIGH_ROAD_MURMUR * (1 - smooth(3, 24, front + lift * 0.5));
  // Below ground (a subway, an underpass, a station): hushed as indoors, a tube train rumbling by
  const below = floor < BELOW ? 1 : 0;
  const tube = below ? tubeRumbleAt(x, z, t) : 0;
  // The civic square: on it, fading over 22 past it and from high over it; City Hall's bell across the park and Uptown
  const civic = near(CIVIC_SQUARE, x, z, 0, 22) * (1 - smooth(8, 40, lift));
  const hallBell = 1 - smooth(30, 200, Math.hypot(x - HALL_BELL[0], z - HALL_BELL[1]) + lift * 0.3);
  // The park's bandstand: carrying across the Great Lawn and fading over 70; the café's tables close by
  const band = 1 - smooth(4, 70, Math.max(0, Math.hypot(x - BANDSTAND.c[0], z - BANDSTAND.c[1]) - BANDSTAND.r) + lift * 0.4);
  const cafe = Math.max(near(LAKEHOUSE.rect, x, z, 1, 16), near(LAKEHOUSE.deck, x, z, 1, 16)) * (1 - smooth(6, 30, lift));
  // Larkhill: all of it on its land, fading over 30 past it and from high over it; the union's terrace's murmur; the
  // clock's chime across the quarter
  const campus = near(CAMPUS_RECT, x, z, 0, 30) * (1 - smooth(10, 60, lift));
  const terrace = near(TERRACE.rect, x, z, 1, 14) * (1 - smooth(6, 30, lift));
  const clock = 1 - smooth(20, 160, Math.hypot(x - CLOCK_AT[0], z - CLOCK_AT[1]) + lift * 0.3);
  return {
    city: town,
    water: Math.max(water, lake) * k,
    road: Math.max(road, circle) * k,
    open: (1 - town) * (1 - 0.6 * lawns) * k,
    beat,
    hood: hood * k,
    boombox,
    club,
    park: Math.max(park, birds, GOLF_BIRDS * course, CAMPUS_BIRDS * campus) * k,
    fountain,
    crest: Math.max(crest, GOLF_LAWNS * course) * k,
    suburb: suburb * k,
    strip: Math.max(strip, shoppers) * k,
    casino,
    show: show * k,
    waterfront: waterfront * k,
    market: market * k,
    docks: docks * k,
    jets,
    indoor: Math.max(indoor, below * 0.85),
    home,
    yards: yards * k,
    industry: industry * k,
    karts: karts * k,
    airbase: airbase * k,
    ends: ends * k,
    studio,
    bell,
    civic: civic * k,
    hallBell,
    band: band * k,
    cafe: Math.max(cafe, terrace) * k,
    campus: campus * k,
    clock,
    wall: (1 - smooth(0, WALL_SOUND, Math.max(0, fromWall(x, z)))) * k,
    tube,
  };
}
