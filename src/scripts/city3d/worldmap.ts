/*
 * The world map (docs/growth-plan.md Phase 8): a full-screen map of the whole
 * city from the ☰ Menu (and M, or the Map tab, while walking), drawn from the
 * street plan's data on a canvas: the roads, the highway, the river and its
 * bridges, the blocks and squares, the airport, the kart park's circuit, the
 * metro line and its stations, the tube under the south (dashed), every place (places.ts), you, your car and
 * your aircraft, and your waypoint. Drag (or two fingers) to pan, scroll or
 * pinch to zoom. Tapping a place opens a card: open its panel (City view),
 * set a waypoint, take a taxi there, or fast travel (places you've walked
 * to); tapping your car: bring it to you; tapping open ground: drop a
 * waypoint there. × or Esc closes it.
 */
import { WORLD_BOUNDS } from './layout';
import { EXIT_SIGNS, exitBadge } from './exitsigns';
import { WALL_INNER, WALL_OUTER } from './wall';
import { edgeSamples } from './river';
import { BASIN, CHANNEL, DRY_DOCK } from './docks';
import { SHIP } from './docksport';
import { PLAN, type Pt } from './streetplan';
import { PLACES, placeName, type Place } from './places';
import { BANDSTAND, LAKEHOUSE, PATHS, WESTLAKE_BLOCKS, lakeLine } from './westlake';
import { TRACKS } from './metro';
import { LINE, LINE_COLOUR } from './southline';
import { MONO } from './monorail';
import { AIRPORT_AREAS, APRON, CARGO_APRON, CARGO_OFFICE, CARGO_SHED, CONCOURSES, CONNECTORS, DEPARTURES, GA_APRON, HALL, HOTEL, MSCP, RUNWAY, TAXILANE, TAXIWAY, YARD } from './airfield';
import { ROUTE } from './riverroute';
import { CIRCUIT2, SITE2 } from './kartcircuit2';
import { BX, WALKWAY } from './liberty';
import { DECKS } from './waterfront';
import { ESPLANADE_DECKS } from './boulevard';
import { HIGHRISES } from './highrise';
import { COURT_BODY, COURT_PORTICO, FRONT_RANGE, HALL as CITY_HALL, POLICE_HQ, PORTICO, SQUARE as CIVIC_SQUARE } from './civic';
import { HIGHWAY_BOX } from './highway';
import { ROAD_AREA as STADIUM_ROAD_AREA } from './stadiumroad';
import { RESORTS } from './resorts';
import { HARBOUR_MASTER, SHED, STACK_BLOCKS, WAREHOUSES } from './docksport';
import { BOILERS, CHIMNEY, CHIMNEYS, HALL as TURBINE_HALL } from './ironpower';
import { PUMP_HOUSE, TANK, TANKS } from './ironwater';
import { WORKS } from './ironworks';
import { CIVIC, HOTEL as CREST_HOTEL } from './crestsites';
import { GOLF_CLUBHOUSE } from './golflift';
import { LAUNDRY as LOT9_LAUNDRY, LOT9_FENCE, OFFICE as LOT9_OFFICE } from './lot9';
import { CLUBHOUSE as SUN_CLUBHOUSE, SCHOOL as SUN_SCHOOL } from './sunplaces';
import { ANCHORS as MALL_ANCHORS, CINEMA as MALL_CINEMA, HALL as MALL_HALL, MSCP as MALL_MSCP, PAVILION as MALL_PAVILION, SHOPS as MALL_SHOPS } from './mall';
import { LINK as SKYWALK } from './malllink';
import { EAST_X as COURT_EAST, NORTH as COURT_NORTH, SOUTH as COURT_SOUTH, WEST_X as COURT_WEST } from './courtinside';
import { TERRAIN_RECT, heightAt } from './terrain';
import { AVENUE, AVENUE_HALF, FENCE, GATES, GATE_DRIVE, ROAD_HALF, SERVICE_ROAD, VISITORS, VISITOR_CENTRE, WALL_ROAD, guardhouseOf } from './airbase';

export interface WorldMapDeps {
  /** Where you are and which way you face (walking), else where the camera looks */
  you(): { x: number; z: number; yaw: number; walking: boolean };
  car(): { x: number; z: number } | null;
  plane(): { x: number; z: number } | null;
  waypoint(): { x: number; z: number } | null;
  setWaypoint(at: { x: number; z: number } | null, name?: string): void;
  visited(): readonly string[];
  /** Walking on foot (free to take a taxi or travel), walking but busy (driving...), or not walking */
  state(): 'foot' | 'busy' | 'city';
  openSpot(id: string): void;
  /** From the City view: start walking there (places you've been) */
  walkHere(p: Place): void;
  travel(p: Place): void;
  taxi(p: Place): void;
  bringCar(): boolean;
  toast(text: string): void;
}

type Pick = { kind: 'place'; place: Place } | { kind: 'car' } | { kind: 'plane' } | { kind: 'you' } | { kind: 'ground'; x: number; z: number };

/** The map's colours: dark land, neon roads, PulseChain cyan for you and magenta for the metro */
const C = {
  land: '#12222c',
  edge: '#0a0a14',
  /** The wall round the city (wall.ts): cold blue-grey, as it's drawn */
  wall: '#5d6672',
  river: '#1d4f7c',
  slab: '#262249',
  tower: '#4a4580',
  park: '#1d4e3a',
  path: '#3f6f5a',
  road: '#3a3866',
  highway: '#4d4a86',
  exit: '#1f7a46',
  airport: '#202c40',
  runway: '#57537f',
  circuit: '#ff5aa5',
  metro: '#e219e5',
  riverbus: '#1fb5d6',
  mono: '#ffb21e',
  /** The south's underground line, the tube (southline.ts): its own teal, dashed on a dark casing (under the streets) */
  tube: LINE_COLOUR,
  place: '#00eaff',
  placeDim: '#4f8fa0',
  you: '#00eaff',
  car: '#ffc23d',
  plane: '#a8b2ff',
  waypoint: '#f10e7d',
  label: '#f3f2f7',
  boardwalk: '#7a6250',
};


export function createWorldMap(root: HTMLElement, d: WorldMapDeps) {
  const el = root.querySelector<HTMLElement>('[data-worldmap]')!;
  const canvas = el.querySelector<HTMLCanvasElement>('[data-wm-canvas]')!;
  const card = el.querySelector<HTMLElement>('[data-wm-card]')!;
  const ctx = canvas.getContext('2d')!;
  const nameOf = (p: Place) => placeName(root, p);

  /** The view: the world point at the middle and how many pixels a tile is */
  const view = { x: 30, z: 40, s: 1 };
  let w = 0;
  let h = 0;
  let dpr = 1;
  let open = false;
  let pick: Pick | null = null;
  let raf = 0;
  let refresh = 0;
  let lastFocus: HTMLElement | null = null;

  const toScreen = (x: number, z: number): Pt => [(x - view.x) * view.s + w / 2, (z - view.z) * view.s + h / 2];
  const toWorld = (sx: number, sy: number): Pt => [(sx - w / 2) / view.s + view.x, (sy - h / 2) / view.s + view.z];
  /** Fit the city (the highway and all inside it, and Stadium Road north of it) on screen */
  const fit = () => {
    const [x0, , x1, z1] = HIGHWAY_BOX;
    const z0 = Math.min(HIGHWAY_BOX[1], STADIUM_ROAD_AREA[1]);
    view.s = Math.min(w / (x1 - x0 + 40), h / (z1 - z0 + 40));
    view.x = (x0 + x1) / 2;
    view.z = (z0 + z1) / 2;
  };
  const clampView = () => {
    // (out to the wall all round: docs/wall-plan.md Phase 3)
    const [o0, p0, o1, p1] = WALL_OUTER;
    view.s = Math.min(24, Math.max(Math.min(w, h) / (o1 - o0), view.s));
    view.x = Math.min(o1, Math.max(o0, view.x));
    view.z = Math.min(p1, Math.max(p0, view.z));
  };

  /** The hills' shading, worked out once: a pixel every HILL_PX tiles over their land */
  let shade: HTMLCanvasElement | null = null;
  const HILL_PX = 1.5;
  const hillShade = () => {
    if (shade) return shade;
    const [x0, z0, x1, z1] = TERRAIN_RECT;
    const [nw, nh] = [Math.ceil((x1 - x0) / HILL_PX), Math.ceil((z1 - z0) / HILL_PX)];
    shade = document.createElement('canvas');
    [shade.width, shade.height] = [nw, nh];
    const c = shade.getContext('2d')!;
    const img = c.createImageData(nw, nh);
    for (let j = 0; j < nh; j++)
      for (let i = 0; i < nw; i++) {
        const [x, z] = [x0 + (i + 0.5) * HILL_PX, z0 + (j + 0.5) * HILL_PX];
        const h = heightAt(x, z);
        if (h <= 0.05) continue;
        // (a contour where the height crosses a multiple of 5 between this pixel and the next)
        const contour = Math.floor(h / 5) !== Math.floor(heightAt(x + HILL_PX, z) / 5) || Math.floor(h / 5) !== Math.floor(heightAt(x, z + HILL_PX) / 5);
        const k = (j * nw + i) * 4;
        const f = Math.min(1, h / 32);
        [img.data[k], img.data[k + 1], img.data[k + 2], img.data[k + 3]] = contour ? [24, 30, 40, 120] : [196, 186, 118, Math.round(30 + f * 90)];
      }
    c.putImageData(img, 0, 0);
    return shade;
  };

  /* ---------- Drawing ---------- */
  const poly = (pts: Pt[]) => {
    ctx.beginPath();
    pts.forEach((p, i) => {
      const [x, y] = toScreen(p[0], p[1]);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
  };
  function draw() {
    raf = 0;
    if (!open) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = C.edge;
    ctx.fillRect(0, 0, w, h);
    // The wall round it all (wall.ts, docs/wall-plan.md Phase 3), the land inside it, and the river across it
    const [wx0, wy0] = toScreen(WALL_OUTER[0], WALL_OUTER[1]);
    const [wx1, wy1] = toScreen(WALL_OUTER[2], WALL_OUTER[3]);
    ctx.fillStyle = C.wall;
    ctx.fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
    const [ax, ay] = toScreen(WALL_INNER[0], WALL_INNER[1]);
    const [bx, by] = toScreen(WALL_INNER[2], WALL_INNER[3]);
    ctx.fillStyle = C.land;
    ctx.fillRect(ax, ay, bx - ax, by - ay);
    // (its edges as they curve: river.ts; on to the wall)
    const banks = edgeSamples(WALL_INNER[0], WALL_INNER[2], 4);
    ctx.fillStyle = C.river;
    ctx.beginPath();
    banks.forEach((e, i) => {
      const [sx, sy] = toScreen(e.x, e.n);
      if (i) ctx.lineTo(sx, sy);
      else ctx.moveTo(sx, sy);
    });
    for (let i = banks.length - 1; i >= 0; i--) ctx.lineTo(...toScreen(banks[i].x, banks[i].s));
    ctx.closePath();
    ctx.fill();
    // Crestmont's hills (terrain.ts): shaded by height, a contour every 5 tiles
    const [hx0, hy0] = toScreen(TERRAIN_RECT[0], TERRAIN_RECT[1]);
    const [hx1, hy1] = toScreen(TERRAIN_RECT[2], TERRAIN_RECT[3]);
    ctx.imageSmoothingEnabled = true;
    // (only over the land: the hills carry on a little past the world's edge, under the skyline)
    ctx.save();
    ctx.beginPath();
    ctx.rect(ax, ay, bx - ax, by - ay);
    ctx.clip();
    ctx.drawImage(hillShade(), hx0, hy0, hx1 - hx0, hy1 - hy0);
    ctx.restore();
    // The airport and the kart park's grounds
    const rect = (r: number[], fill: string) => {
      const [x0, y0] = toScreen(r[0], r[1]);
      const [x1, y1] = toScreen(r[2], r[3]);
      ctx.fillStyle = fill;
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    };
    // The airport (docs/airport-plan.md Phase 3): its grounds, the aprons and taxiways, the terminal, the runway
    for (const r of AIRPORT_AREAS) rect(r, C.airport);
    for (const r of [APRON, GA_APRON, CARGO_APRON, YARD]) rect(r, C.slab);
    rect([TAXIWAY.x0, TAXIWAY.z - TAXIWAY.half, TAXIWAY.x1, TAXIWAY.z + TAXIWAY.half], C.road);
    rect([TAXILANE.x0, TAXILANE.z - TAXILANE.half, TAXILANE.x1, TAXILANE.z + TAXILANE.half], C.road);
    for (const x of CONNECTORS) rect([x - TAXIWAY.half, TAXILANE.z, x + TAXIWAY.half, RUNWAY.z], C.road);
    for (const f of [HALL, ...CONCOURSES, MSCP.rect, HOTEL.rect, CARGO_SHED, CARGO_OFFICE]) rect(f, C.tower);
    rect([DEPARTURES.x0, DEPARTURES.z0, DEPARTURES.x1, DEPARTURES.z1], C.slab);
    rect([RUNWAY.x0, RUNWAY.z - RUNWAY.half, RUNWAY.x1, RUNWAY.z + RUNWAY.half], C.runway);
    rect([SITE2.x0, SITE2.z0, SITE2.x1, SITE2.z1], C.airport);
    // The blocks (their slabs) and the squares and parks
    ctx.fillStyle = C.slab;
    for (const s of PLAN.slabs) {
      poly(s);
      ctx.fill();
    }
    ctx.fillStyle = C.park;
    for (const p of PLAN.plazas) {
      poly(p.poly);
      ctx.fill();
    }
    // The Docks' basin and its mouth from the river (docks.ts; the avenue's bridge drawn over it with the roads)
    for (const r of [CHANNEL, BASIN]) rect(r, C.river);
    // ...the dry dock cut into the east quay, and the ship at the berth (docksport.ts)
    rect(DRY_DOCK, C.edge);
    rect(SHIP.rect, C.tower);
    // The Trenches' boardwalk and Pier 7 out over the water, and Uptown's esplanade, its overlooks and marina (boulevard.ts)
    for (const d of DECKS) rect(d, C.boardwalk);
    for (const d of ESPLANADE_DECKS) rect(d, C.slab);
    // Uptown's towers (highrise.ts): each one's footprint, Sector 7 Tower's too
    ctx.fillStyle = C.tower;
    for (const t of HIGHRISES) {
      const p = t.parts[0];
      if (p.poly) {
        poly(p.poly);
        ctx.fill();
      } else rect(p.rect, C.tower);
    }
    // Palm Court's shops, cinema and roofed promenade, Starlight Mall and its anchors, the multi-storey, the Skywalk and
    // its pavilion joining them (mall.ts, malllink.ts, courtinside.ts): one mall on the map
    const court = [COURT_WEST, COURT_NORTH, COURT_EAST, COURT_SOUTH] as const;
    for (const r of [MALL_CINEMA.rect, MALL_HALL.rect, MALL_MSCP.rect, ...MALL_ANCHORS.map((a) => a.rect), ...MALL_SHOPS.map((s) => s.rect), court, MALL_PAVILION, SKYWALK]) rect([...r], C.tower);
    // The places that had no footprint (the polish plan's Phase 7), in the same muted tone: the Neon Mile's resorts, the Docks' sheds, warehouses and stacks, Crestmont's landmarks, Sunridge's club and school,
    // Lot 9's huts inside its fence
    ctx.fillStyle = C.tower;
    for (const r of RESORTS)
      for (const p of r.parts) {
        if (p.solid === false) continue;
        if (p.poly) {
          poly(p.poly);
          ctx.fill();
        } else rect(p.rect, C.tower);
      }
    for (const r of [SHED.rect, HARBOUR_MASTER.rect, ...WAREHOUSES.map((w) => w.rect), ...STACK_BLOCKS]) rect(r, C.tower);
    // (Ironside Works: the turbine hall and the boiler house, the pump house, the five works' sheds; its tanks and chimneys)
    for (const r of [TURBINE_HALL.rect, BOILERS.rect, PUMP_HOUSE.rect, ...WORKS.flatMap((w) => w.sheds.map((h) => h.rect)), ...CHIMNEYS.map(([x, z]) => [x - CHIMNEY.plinth, z - CHIMNEY.plinth, x + CHIMNEY.plinth, z + CHIMNEY.plinth] as const)]) rect([...r], C.tower);
    for (const [x, z] of TANKS) rect([x - TANK.r * 0.88, z - TANK.r * 0.88, x + TANK.r * 0.88, z + TANK.r * 0.88], C.tower);
    for (const r of [CREST_HOTEL.body, CREST_HOTEL.tower, CIVIC.hall, CIVIC.tower, GOLF_CLUBHOUSE.house, SUN_CLUBHOUSE.rect, ...SUN_SCHOOL.wings, LOT9_OFFICE.rect, LOT9_LAUNDRY.rect]) rect([...r], C.tower);
    // (Lot 9's fence, wandering round the park and its camp: lot9.ts)
    poly(LOT9_FENCE);
    ctx.closePath();
    ctx.strokeStyle = C.tower;
    ctx.lineWidth = 1;
    ctx.stroke();
    // (Northgate Air Base, airbase.ts: its wall round the north-west (a heavier line than a fence's, Phase 6), its
    // avenue, the visitors' car park and centre, the gate's drive and guardhouse)
    rect(VISITORS, C.slab);
    rect(GATE_DRIVE, C.road);
    for (const r of [VISITOR_CENTRE, ...GATES.map(guardhouseOf)]) rect(r, C.tower);
    poly(AVENUE);
    ctx.strokeStyle = C.road;
    ctx.lineWidth = Math.max(1, AVENUE_HALF * 2 * view.s);
    ctx.stroke();
    for (const road of [WALL_ROAD, SERVICE_ROAD]) {
      poly(road);
      ctx.lineWidth = Math.max(1, ROAD_HALF * 2 * view.s);
      ctx.stroke();
    }
    poly(FENCE);
    ctx.closePath();
    ctx.strokeStyle = C.tower;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = C.park;
    // Westlake Park (westlake.ts): its lawns, the lake and its paths
    for (const b of WESTLAKE_BLOCKS) {
      poly(b.poly);
      ctx.fill();
    }
    ctx.fillStyle = C.river;
    poly(lakeLine(0, 72));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = C.path;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const q of PATHS) {
      ctx.lineWidth = Math.max(1, q.half * 2 * view.s);
      poly(q.pts);
      if (q.loop) ctx.closePath();
      ctx.stroke();
    }
    // (its places: the Lakehouse Café's pavilion and the bandstand, docs/westlake-plan.md Phase 6)
    rect(LAKEHOUSE.rect, C.tower);
    rect([BANDSTAND.c[0] - BANDSTAND.r, BANDSTAND.c[1] - BANDSTAND.r, BANDSTAND.c[0] + BANDSTAND.r, BANDSTAND.c[1] + BANDSTAND.r], C.tower);
    // The civic square, paved, and City Hall's footprint at its head (civic.ts)
    rect(CIVIC_SQUARE, C.path);
    for (const r of [FRONT_RANGE, PORTICO, CITY_HALL.back, POLICE_HQ, COURT_BODY, COURT_PORTICO]) rect(r, C.tower);
    // The roads, the highway widest, their real width (at least a hairline)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of PLAN.streets) {
      if (s.kind === 'alley') continue;
      ctx.strokeStyle = s.kind === 'highway' || s.kind === 'ramp' ? C.highway : C.road;
      ctx.lineWidth = Math.max(s.kind === 'highway' ? 2.5 : 1, s.half * 2 * view.s);
      poly(s.pts);
      ctx.stroke();
    }
    // Liberty Bridge, Riverside Raceway's circuit
    ctx.strokeStyle = '#d6b88a';
    ctx.lineWidth = Math.max(1, 1.6 * view.s);
    poly([
      [BX, WALKWAY[0]],
      [BX, WALKWAY[1]],
    ]);
    ctx.stroke();
    ctx.strokeStyle = C.circuit;
    ctx.lineWidth = Math.max(1, 2 * view.s);
    poly(Array.from({ length: Math.ceil(CIRCUIT2.x.length / 4) }, (_, i): Pt => [CIRCUIT2.x[i * 4], CIRCUIT2.z[i * 4]]));
    ctx.closePath();
    ctx.stroke();
    // The metro line and its stations
    ctx.strokeStyle = C.metro;
    ctx.lineWidth = Math.max(2, 1.2 * view.s);
    for (const t of Object.values(TRACKS)) {
      poly(t.pts);
      ctx.stroke();
    }
    // The Neon Mile's monorail
    ctx.strokeStyle = C.mono;
    ctx.lineWidth = Math.max(2, 1 * view.s);
    poly([
      [MONO.x0, MONO.z],
      [MONO.x1, MONO.z],
    ]);
    ctx.stroke();
    // The raised highway's exits: a green badge with its letters beside each off-ramp (docs/exits-plan.md Phase 7b1)
    ctx.font = '700 10px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const e of EXIT_SIGNS) {
      const [x, y] = toScreen(...exitBadge(e));
      if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
      ctx.fillStyle = C.exit;
      ctx.strokeStyle = C.edge;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const bw = 10 + 6 * e.label.length;
      ctx.roundRect(x - bw / 2, y - 7, bw, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.fillText(e.label, x, y + 0.5);
    }
    ctx.textAlign = 'start';
    // The river bus's loop, dashed
    ctx.strokeStyle = C.riverbus;
    ctx.lineWidth = Math.max(1.5, 0.6 * view.s);
    ctx.setLineDash([6, 5]);
    poly(ROUTE.pts);
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    // The tube, under the south's streets (docs/south-plan.md Phase 4h): a dark casing, its teal dashed along it
    ctx.strokeStyle = C.edge;
    ctx.lineWidth = Math.max(3.5, 1.4 * view.s);
    poly(LINE);
    ctx.stroke();
    ctx.strokeStyle = C.tube;
    ctx.lineWidth = Math.max(2, 0.9 * view.s);
    ctx.setLineDash([4, 3]);
    poly(LINE);
    ctx.stroke();
    ctx.setLineDash([]);
    // The places: a dot each (bright where you can fast travel), with its name
    const visited = d.visited();
    const foot = d.state() === 'foot';
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    const labels: { x: number; y: number; w: number }[] = [];
    for (const p of PLACES) {
      const [x, y] = toScreen(p.at.x, p.at.z);
      if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
      const lit = !foot || visited.includes(p.id);
      const metro = p.kind === 'metro';
      const bus = p.kind === 'riverbus';
      const mono = p.kind === 'mono' || p.kind === 'cable';
      const tube = p.kind === 'tube';
      ctx.beginPath();
      ctx.arc(x, y, metro || bus || mono || tube ? 5 : 6, 0, Math.PI * 2);
      ctx.fillStyle = metro ? C.metro : bus ? C.riverbus : mono ? C.mono : tube ? C.tube : lit ? C.place : C.placeDim;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = C.edge;
      ctx.stroke();
      if (pick?.kind === 'place' && pick.place === p) {
        ctx.beginPath();
        ctx.arc(x, y, 11, 0, Math.PI * 2);
        ctx.strokeStyle = '#fff';
        ctx.stroke();
      }
      // Names where they fit (the selected one always)
      const name = nameOf(p).name;
      const tw = ctx.measureText(name).width;
      const lx = x + 10;
      if (!(pick?.kind === 'place' && pick.place === p) && labels.some((o) => Math.abs(o.y - y) < 14 && lx < o.x + o.w + 8 && lx + tw + 8 > o.x)) continue;
      labels.push({ x: lx, y, w: tw });
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#05050acc';
      ctx.strokeText(name, lx, y);
      ctx.fillStyle = C.label;
      ctx.fillText(name, lx, y);
    }
    // Your aircraft, your car, the waypoint, then you on top
    const plane = d.plane();
    if (plane) glyph(plane.x, plane.z, C.plane, 'plane');
    const car = d.car();
    if (car) glyph(car.x, car.z, C.car, 'car');
    const wp = d.waypoint();
    if (wp) {
      const [x, y] = toScreen(wp.x, wp.z);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = C.waypoint;
      ctx.fillRect(-6, -6, 12, 12);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.strokeRect(-6, -6, 12, 12);
      ctx.restore();
    }
    const you = d.you();
    {
      const [x, y] = toScreen(you.x, you.z);
      ctx.save();
      ctx.translate(x, y);
      // Facing (-sin yaw, -cos yaw) on the ground, so on screen too
      ctx.rotate(Math.atan2(-Math.cos(you.yaw), -Math.sin(you.yaw)) + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(7, 7);
      ctx.lineTo(0, 3);
      ctx.lineTo(-7, 7);
      ctx.closePath();
      ctx.fillStyle = C.you;
      ctx.fill();
      ctx.strokeStyle = C.edge;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    if (pick?.kind === 'ground') {
      const [x, y] = toScreen(pick.x, pick.z);
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.strokeStyle = C.waypoint;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Keep you and your car moving on the map while it's open, a few times a second
    clearTimeout(refresh);
    refresh = window.setTimeout(redraw, 120);
  }
  function glyph(x: number, z: number, color: string, kind: 'car' | 'plane') {
    const [sx, sy] = toScreen(x, z);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = color;
    ctx.strokeStyle = C.edge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (kind === 'car') ctx.roundRect(-7, -4.5, 14, 9, 3);
    else {
      ctx.moveTo(0, -9);
      ctx.lineTo(2, -2);
      ctx.lineTo(9, 1);
      ctx.lineTo(2, 2);
      ctx.lineTo(1.5, 6);
      ctx.lineTo(4, 8);
      ctx.lineTo(-4, 8);
      ctx.lineTo(-1.5, 6);
      ctx.lineTo(-2, 2);
      ctx.lineTo(-9, 1);
      ctx.lineTo(-2, -2);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  const redraw = () => {
    if (open && !raf) raf = requestAnimationFrame(draw);
  };

  /* ---------- The card for what's picked ---------- */
  function showCard() {
    if (!pick) {
      card.hidden = true;
      return;
    }
    const st = d.state();
    const btn = (act: string, label: string, disabled = false, note = '') =>
      `<button type="button" class="wm-act" data-wm-act="${act}"${disabled ? ' disabled' : ''}>${label}</button>${note ? `<span class="wm-note">${note}</span>` : ''}`;
    let title = '';
    let sub = '';
    let acts = '';
    if (pick.kind === 'place') {
      const p = pick.place;
      ({ name: title, sub } = nameOf(p));
      const been = d.visited().includes(p.id);
      if (st === 'city') {
        if (p.spot) acts += btn('open', 'Open');
        acts += btn('walkhere', 'Walk here', !been, been ? '' : 'Visit it first');
        acts += btn('waypoint', 'Set waypoint');
      } else {
        acts += btn('waypoint', 'Set waypoint');
        acts += btn('taxi', 'Taxi here', st !== 'foot');
        acts += btn('travel', 'Fast travel', st !== 'foot' || !been, st === 'foot' && !been ? 'Visit it first' : st === 'busy' ? 'Get out first' : '');
      }
    } else if (pick.kind === 'car') {
      title = 'Your car';
      acts += btn('waypoint', 'Set waypoint');
      if (st !== 'city') acts += btn('bring', 'Bring my car', st !== 'foot');
    } else if (pick.kind === 'plane') {
      title = 'Your aircraft';
      acts += btn('waypoint', 'Set waypoint');
    } else if (pick.kind === 'you') {
      title = 'You';
      sub = st === 'city' ? 'Where the view looks' : 'Where you stand';
      if (st !== 'city') acts += btn('bring', 'Bring my car', st !== 'foot', st === 'busy' ? 'Get out first' : '');
    } else {
      title = 'Here';
      sub = 'Open ground';
      acts += btn('waypoint', 'Drop a waypoint');
    }
    if (d.waypoint()) acts += btn('clear', 'Clear waypoint');
    card.innerHTML = `<div class="wm-card-head"><p class="wm-card-title">${title}</p>${sub ? `<p class="wm-card-sub">${sub}</p>` : ''}</div><div class="wm-acts">${acts}</div>`;
    card.hidden = false;
  }
  card.addEventListener('click', (e) => {
    const act = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-wm-act]')?.dataset.wmAct;
    if (!act || !pick) return;
    const at = pick.kind === 'place' ? { x: pick.place.at.x, z: pick.place.at.z } : pick.kind === 'car' ? d.car() : pick.kind === 'plane' ? d.plane() : pick.kind === 'you' ? null : { x: pick.x, z: pick.z };
    const name = pick.kind === 'place' ? nameOf(pick.place).name : pick.kind === 'car' ? 'Your car' : pick.kind === 'plane' ? 'Your aircraft' : 'Waypoint';
    if (act === 'waypoint' && at) {
      d.setWaypoint({ x: at.x, z: at.z }, name);
      showCard();
    } else if (act === 'clear') {
      d.setWaypoint(null);
      showCard();
    } else if (act === 'open' && pick.kind === 'place' && pick.place.spot) {
      close();
      d.openSpot(pick.place.spot);
    } else if (act === 'walkhere' && pick.kind === 'place') {
      const p = pick.place;
      close();
      d.walkHere(p);
    } else if (act === 'taxi' && pick.kind === 'place') {
      const p = pick.place;
      close();
      d.taxi(p);
    } else if (act === 'travel' && pick.kind === 'place') {
      const p = pick.place;
      close();
      d.travel(p);
    } else if (act === 'bring') {
      if (d.bringCar()) {
        d.toast('Your car is on the road near you');
        close();
      } else d.toast('No road near here');
    }
    redraw();
  });

  /* ---------- Pan, zoom, tap ---------- */
  const pointers = new Map<number, { x: number; y: number }>();
  let moved = 0;
  let pinch = 0;
  const zoomAt = (sx: number, sy: number, k: number) => {
    const [wx, wz] = toWorld(sx, sy);
    view.s *= k;
    clampView();
    // Keep the point under the finger where it was
    view.x = wx - (sx - w / 2) / view.s;
    view.z = wz - (sy - h / 2) / view.s;
    clampView();
    redraw();
  };
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    moved = 0;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.offsetX - p.x;
    const dy = e.offsetY - p.y;
    moved += Math.abs(dx) + Math.abs(dy);
    p.x = e.offsetX;
    p.y = e.offsetY;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0) zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, dist / pinch);
      pinch = dist;
      return;
    }
    view.x -= dx / view.s;
    view.z -= dy / view.s;
    clampView();
    redraw();
  });
  const up = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size) return;
    pinch = 0;
    if (moved > 6) return;
    tap(e.offsetX, e.offsetY);
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', (e) => pointers.delete(e.pointerId));
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0015));
    },
    { passive: false }
  );
  el.querySelectorAll<HTMLButtonElement>('[data-wm-zoom]').forEach((b) =>
    b.addEventListener('click', () => {
      const k = +b.dataset.wmZoom!;
      if (k === 0) {
        fit();
        redraw();
      } else zoomAt(w / 2, h / 2, k > 0 ? 1.6 : 1 / 1.6);
    })
  );
  el.querySelector('[data-wm-you]')?.addEventListener('click', () => {
    const you = d.you();
    view.x = you.x;
    view.z = you.z;
    view.s = Math.max(view.s, 3);
    clampView();
    redraw();
  });
  function tap(sx: number, sy: number) {
    const near = (x: number, z: number, r: number) => {
      const [px, py] = toScreen(x, z);
      return Math.hypot(px - sx, py - sy) < r;
    };
    const car = d.car();
    const plane = d.plane();
    const place = PLACES.map((p) => ({ p, dd: Math.hypot(...((([px, py]) => [px - sx, py - sy])(toScreen(p.at.x, p.at.z)) as [number, number])) }))
      .filter((o) => o.dd < 18)
      .sort((a, b) => a.dd - b.dd)[0]?.p;
    const you = d.you();
    if (car && near(car.x, car.z, 14)) pick = { kind: 'car' };
    else if (you.walking && near(you.x, you.z, 10)) pick = { kind: 'you' };
    else if (place) pick = { kind: 'place', place };
    else if (plane && near(plane.x, plane.z, 14)) pick = { kind: 'plane' };
    else {
      const [x, z] = toWorld(sx, sy);
      pick = x > WORLD_BOUNDS[0] && x < WORLD_BOUNDS[2] && z > WORLD_BOUNDS[1] && z < WORLD_BOUNDS[3] ? { kind: 'ground', x, z } : null;
    }
    showCard();
    redraw();
  }

  // Find a place (the keyboard's way in too): centre on it and open its card
  const find = el.querySelector<HTMLSelectElement>('[data-wm-find]');
  if (find) {
    // (the tube's stations named as the metro's: its line said, The Trenches' two apart)
    for (const p of PLACES) find.add(new Option(nameOf(p).name + (p.kind === 'tube' ? ' · Tube' : ''), p.id));
    find.addEventListener('change', () => {
      const p = PLACES.find((o) => o.id === find.value);
      find.value = '';
      if (!p) return;
      view.x = p.at.x;
      view.z = p.at.z;
      view.s = Math.max(view.s, 3);
      clampView();
      pick = { kind: 'place', place: p };
      showCard();
      redraw();
      card.querySelector<HTMLButtonElement>('.wm-act:not(:disabled)')?.focus({ preventScroll: true });
    });
  }

  /* ---------- Open and close ---------- */
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = r.width;
    h = r.height;
    el.style.setProperty('--wm-head', `${el.querySelector<HTMLElement>('.wm-head')?.offsetHeight ?? 60}px`);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    clampView();
    redraw();
  };
  window.addEventListener('resize', () => open && resize());
  function show() {
    if (open) return;
    open = true;
    lastFocus = document.activeElement as HTMLElement;
    el.hidden = false;
    root.classList.add('has-worldmap');
    pick = null;
    card.hidden = true;
    resize();
    // Round you, near enough to read the streets (or the whole city from City view)
    if (d.state() === 'city') fit();
    else {
      const you = d.you();
      fit();
      view.x = you.x;
      view.z = you.z;
      view.s *= 2.2;
    }
    clampView();
    redraw();
    el.querySelector<HTMLButtonElement>('[data-wm-close]')?.focus({ preventScroll: true });
  }
  function close() {
    if (!open) return false;
    open = false;
    el.hidden = true;
    root.classList.remove('has-worldmap');
    cancelAnimationFrame(raf);
    clearTimeout(refresh);
    raf = 0;
    lastFocus?.focus({ preventScroll: true });
    return true;
  }
  el.querySelector('[data-wm-close]')?.addEventListener('click', () => close());
  return {
    get isOpen() {
      return open;
    },
    show,
    close,
    toggle() {
      if (open) close();
      else show();
    },
  };
}
export type WorldMap = ReturnType<typeof createWorldMap>;
