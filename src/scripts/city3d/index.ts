/*
 * Sector 7 in 3D. Boots behind the start menu (CityMap.astro), then takes
 * over: camera fly-in, buildings you can hover and click, glass panels, time
 * of day, weather and sound. Where it can't start, `bootCity()` returns null
 * and the page says the city needs 3D graphics.
 */
import { tagClimb } from './climbable';
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { BAKING_TEXTURES, PICK, bootTexturesPainted, builtTexturesDone, consolidate, glName, loadBuiltTextures, loadImage, loadTex, setGroundLift, texSources, updateLights, updateWind } from './kit';
import { SOUTH_GROUND_RECT, southLift } from './southground';
import { CROWD_PACK, loadMocap } from './mocap-load';
import type { MoData } from './mocap';
import { setCrowdCapture } from './crowdclips';
import { refreshCrowdTexture } from './crowdskin';
import { SWAY, windStrength } from './dusk';
import { buildBusStops } from './transit3d';
import { SHELTER_IDLES } from './transit';
import { buildOuterDress } from './outerdress3d';
import type { LifeSfx } from './life';
import { createPost } from './post';
import { buildWall } from './wall3d';
import { CENTER, SLAB, addLamp, addPool, addTree, buildGround, buildLamps, buildTrees, placed as everyPlaced, puddleMat, scatterOutskirts, waterMat, type Env, type Tick, snapLamps } from './world';
import { LAKEHOUSE, LAKEHOUSE_SPAWN, PARK_LAMPS } from './westlake';
import { CITYHALL_LAND, CITYHALL_PICK, CITYHALL_SPAWN, CITYHALL_TIP, COURT as COURT_LOT, COURT_PICK, COURTHOUSE_SPAWN, POLICE as POLICE_LOT, POLICE_PICK, POLICE_SPAWN, SQUARE_LAMPS, SQUARE_TREES, TOWER_C as CITYHALL_TOWER, CIVIC_IDLE, FLOOD_POOLS, civicDay, flagCeremony } from './civic';
import { CREST_LAMPS } from './crestmont';
import { SUN_LAMPS } from './sunridge';
import { CLUBHOUSE, CLUB_LAND, PARK_LAND, SCHOOL, SCHOOL_LAND, SUN_PLACE_LAMPS, SUN_SPAWNS } from './sunplaces';
import { DOCK_LAMPS } from './docks';
import { IRON_LAMPS } from './industry';
import { BOILERS, CHIMNEY, CHIMNEYS, HALL, HALL_DOOR, IRON_SPAWN } from './ironpower';
import { FLOOD as IRON_FLOOD, FLOODS as IRON_FLOODS } from './ironlamps';
import { LARK_LAMPS } from './larkhill';
import { STRIP_LAMPS } from './strip';
import { DECK_LAMPS } from './viapiers';
import { RAMP_LAMPS, UNDER_LIGHTS } from './viadress';
import { CORNER_LAMPS } from './cornerroad';
import { SOUTH_PEOPLE } from './southpeople';
import { PUB_PLACES, pubPeople } from './pubroom';
import { SWING_LAMPS } from './swingbridge';
import { ENDS_LAMPS, SLAB_Y as ENDS_SLAB } from './endswood';
import { RURAL_LAMPS } from './ruraldress';
import { AIRBASE_LAMPS, AVENUE_LAMPS, ROAD_LAMPS, BASE_POOLS, BASE_TREES, CAMP_LAMPS, DOOR_POOLS, VISITOR_TREES, VISITORS, VISITOR_CENTRE, VISITOR_CENTRE_H, VISITOR_SPAWN, BASE_HANGAR_SPAWN } from './airbase';
import { FENCE as LOT9_FENCE, GROUND_Y as LOT9_Y, LOT9_IDLE, LOT9_LAMPS, LOT9_PIN, LOT9_SPAWN, LOT9_TREES, inLot9, OFFICE as LOT9_OFFICE } from './lot9';
import { PARK_LAMPS as SF_PARK_LAMPS, PARK_TREES as SF_PARK_TREES, SF_LAMPS, SF_PEOPLE, SF_POOLS, STRIP_TREES as SF_STRIP_TREES } from './southfield';
import { GARDEN_LAMPS, GARDEN_PEOPLE } from './gardens';
import { DEEP } from './underground';
import { LAMPS as PLAZA_LAMPS, PLAZA_PEOPLE, TERRACE_LAMPS, TERRACE_TREES, TREES as PLAZA_TREES } from './plaza';
import { BOULEVARD_PEOPLE, EDGE_LAMPS, LAND_TREES, WATER_TREES } from './boulevard';
import { STREET_PEOPLE } from './streetlevel';
import { STREETLIFE_PEOPLE } from './streetlife';
import { GARDEN_TREES as UPTOWN_GARDEN_TREES, SITE_PEOPLE } from './uptownsites';
import { DECK_Y as BOARDWALK_Y } from './waterfront';
import { LAZY_DISTRICTS, createDistricts } from './districts';
import { buildTower } from './tower3d';
import { buildMallSpots } from './mallspot';
import { buildCrestSpots, spot as pickSpot } from './crestspots';
import { ENDS_PLACE_IDS, ENDS_SPAWNS, ENDS_SPOTS, type EndsPlaceId } from './endsplaces';
import { LARK_PLACE_IDS, LARK_SPAWNS, LARK_SPOTS, type LarkPlaceId } from './larkplaces';
import { LOOK_FEED } from './garments';
import { DEN_SEAT, DEN_WAKE, HOME_LAND, HOME_PICK, HOME_PIN, HOME_PIN_H, HOME_PORTALS, HOME_SLAB, HOME_WAITS, HOME_WAKE, HOUSE_GEO, homePlaces, setRooms, HOME_SPAWN, inHouse, STAIR_GATE, toggleHomeLights } from './home';
import { SOLO } from '../net/solo';
import { myStart } from './trenchstart';
import { READY_AT, READY_REACH, curtains, dueDistricts, streetReady, wakesAt } from './spawn';
import { HARBOUR_MASTER, HM_SPAWN, MASTS as PORT_MASTS } from './docksport';
import { RESORTS, SPHERE_LOT, resortOf } from './resorts';
import { SPHERE, SPHERE_SPAWN, SPHERE_TOP, volcanoRumble } from './stripmarks';
import { SITE_SPAWNS } from './crestsites';
import { GOLF_CLUBHOUSE } from './golflift';
import { CORAL_SPAWNS } from './coral';
import { COURT_SPAWN, MALL_LAMPS, MALL_PEOPLE, MALL_TREES } from './mall';
import { NORTH_LAMPS, NORTH_PEOPLE, NORTH_TREES } from './uptownnorth';
import { EDGE_LAMPS as PARK_EDGE_LAMPS, EDGE_TREES as PARK_EDGE_TREES } from './parkedge';
import { CREST_IDLE } from './crestlife';
import { INSIDE_SPAWN, MALL_INSIDE_PEOPLE, MALL_LIFT, UP as MALL_UP } from './mallinside';
import { LINK_PEOPLE, stationLiftDoors } from './malllink';
import { COURT_INSIDE_PEOPLE } from './courtinside';
import { STATIONS } from './metro';
import { LIFT, TOWER_SPAWN } from './skydeck';
import { STADIUM_LAMPS } from './stadiumroad';
import { buildLandmarks, type Spot } from './landmarks';
import { buildInfill } from './infill';
import { buildNeighbourhoods } from './neighbourhoods';
import { addTrafficBikes, bodies, buildLife, crowdLook, walker } from './life';
import { createWalk } from './walk';
import { stayedPut } from './moments';
import { buildGarage } from './garage';
import { buildAirport } from './airport';
import { CAMERA_FAR, PAN_BOUNDS } from './bounds';
import { FLY, POLAR, anyHeld, clampCam, easeVel, groundUnder, keyDir, noKeys, reach, turn, wish, type V3 } from './freecam';
import { LENS, cityNear, nearFor } from './lens';
import { loadCar } from './mycar';
import { loadBike } from './mybike';
import { createProfileUI } from './profile-ui';
import { createSky, type TimeMode, type WeatherMode } from './sky';
import { createStillTicks } from './stillticks';
import { createSound } from './soundlazy';
import type { Account } from './account';
import type { AccountHooks, AccountUI } from './account-ui';
import type { Hub } from './hub';
import type { Fitting } from './fitting';
import { createCityHead } from './head';
import { buildMarket } from './market';
import { createTycoonUI, type TycoonUI } from './tycoon-boot';
import { lazy, setLazyToast } from './lazy';
import { buildUnits } from './units';
import { buildBigLots } from './biglots';
import { buildCornerShops } from './cornershops';
import { buildBeacons } from './beacons';
import { createTravelUI } from './travel-ui';
import type { Ambience, ambienceAt as AmbienceAt } from './ambience';
import type { createTaxis } from './taxi';
import { buildMetro } from './metro3d';
import type { MetroUI } from './metro-ui';
import type { RiverBusUI } from './riverbus-ui';
import type { StashUI } from './stash-ui';
import { STOPS as BUS_STOPS_RIVER } from './riverbus';
import type { MonoUI } from './monorail-ui';
import type { CableUI } from './cablecar-ui';
import type { TubeUI } from './tube-ui';
import type { Tube } from './tube3d';
import { HALL_Y, PLAT_DOOR, PLAT_Y, SOUTH_STATIONS, lineAt } from './southline';
import type { SkyLiftUI } from './skylift-ui';
import { flatDoors, setFlatOpen, skyLiftDoors } from './southsky';
import type { Doors } from './netparts';
import { LOAD_PAD, inComplex, setComplexOpen, setCxSave } from './complexplan';
import { FLAT, setDeckLook } from './southblocks';
import type { Lot9Story } from './lot9story3d';
import type { FlatUI } from './flat-ui';
import { deckLook, wakeAt } from './tycoon';
import { YARD_TREES } from './southyard';
import { FLOOR, PLANTERS, PLANTER_H, PLAZA, PLAZA_LAMPS as CIRCUS_LAMPS } from './circus';
const CIRCUS_MID = [PLAZA.x, PLAZA.z] as const;
import { MONO_STATIONS } from './monorail';
import { CABLE_DOORS } from './cablecar';
import { PLACES } from './places';
import { placeName } from './places';
import { hubHooks } from './hubhooks';
import { buildKartPark } from './kartpark3d';
import { KARTS2, KART2_LAND, KART2_PLACE } from './kartswitch';
import { EXITS_NEW } from './exitswitch';
import { flattenRolls } from './rolls';
import { AIR_SPAWN } from './airfield';
import { BLEACHERS, FIGHT_CLUB, FIGHT_SPAWN, FIGHT_VIEW, RING, RING_H, RING_HALF, SHED, SIGN } from './fightsite';
import { HIGH_Y as LIBERTY_HIGH, LIBERTY_SPAWN, LIFTS as LIBERTY_LIFTS, LOW_Y as LIBERTY_LOW } from './liberty';
import { harbourPlace, libertyPlace } from './bridges';
import { HARBOUR_SPAWN } from './harbour';
import { placeTrenches } from './trenchplaced';
import { buildTheBlock } from './theblock';
import { buildAvenue } from './avenue3d';
import { placeRiverside } from './riversideplaced';
import { buildPier } from './waterfront3d';
import { BOARDWALK, MARKET_DECK, PIER_SPAWN } from './waterfront';
import { DINERS, FLOOR_Y as MARKET_Y, GANTRY, HEATERS, MARKET_SPAWN, MX as MARKET_X, MY_STALL, QUEUE, STALLS, VENDORS, showNight } from './nightmarket';
import { BLOCK_SPAWN } from './projects';
import { AVENUE_SPAWNS } from './avenue';
import { count, destAt } from './tycoon';
import type { ArcadeId } from './tycoon';
import { guideAt } from './guide';
import { CARS, initFarCars } from './cars';
import { CROWD_VIEW, figureDetail, headsReady, loadHeads } from './character';
import { setPlayer } from './playerfig';
import type { Outfit } from './wardrobe';
import type { GameDeps } from './ui';
import type { Bench } from './bench';
import type { Shots } from './shots';
import type { Director, DirectorDeps } from './director';
import { antialias } from './targets';
import { PACKED, TILE_SHADOWS, UV, tileBatch } from './tilebatch';
import { hazeHorizon } from './tileplan';
import { createTileWork } from './tilework';
// (the site worker imports this module, the city's chunk, and starts with sitework.ts's `serveSites()`)
import { meshesOf, startSiteWorker } from './sitework';
import { addSolids } from './solids';
import { buildTrenches } from './trenches3d';
import { buildUptownStreets } from './streets3d';
import { tilesInView, type Plane } from './tiles';
import { FAR_LATER, FAR_PHONE, farForm, freedNear, primeAverages, updateLods } from './lod';
import { live } from './live-client';
import { closedLine } from './live';
import { createCutscenes } from './cutscenes';
import { directorOpen } from './directorgate';
import { SCENES } from './scenes';
import { createQuality, type QualityStep } from './quality';
import { flyScale, fpsCap, masterGain, pixelRatio } from './settings';
import { actions, acted, boot, onSettings, settings } from './settings-store';
import { GPU_KEY, RELOAD_KEY, pickTier, reloadOnRestore, type Device, type Lost, type Picked } from './gputier';

// The south's rolling ground under everything drawn there (docs/south-plan.md Phase 1c): set as this module loads, so
// the site worker, which loads it too, lifts what it builds the same way
setGroundLift(southLift, SOUTH_GROUND_RECT);

type Tier = 'high' | 'medium' | 'low';

const TIERS = {
  high: { dpr: 2, shadows: 2048, msaa: 4, bloomScale: 0.5, cars: 38, buses: 3, trucks: 4, police: 3, bikes: 6, crest: 6, sun: 3, strip: 7, reserve: 590, walkers: 100, trees: 250, rain: 6000, clouds: 12, far: 120, nearBudget: 64 },
  medium: { dpr: 1.5, shadows: 768, msaa: 0, bloomScale: 0.5, cars: 27, buses: 2, trucks: 3, police: 3, bikes: 6, crest: 5, sun: 2, strip: 6, reserve: 590, walkers: 62, trees: 150, rain: 3500, clouds: 9, far: 110, nearBudget: 48 },
  low: { dpr: 1.25, shadows: 0, msaa: 0, bloomScale: 0.3, cars: 16, buses: 2, trucks: 2, police: 2, bikes: 3, crest: 3, sun: 1, strip: 4, reserve: 300, walkers: 15, trees: 90, rain: 1200, clouds: 4, far: 90, nearBudget: 32 },
};

/** The device as the tier's rules (gputier.ts) read it; `gpu`, the graphics' name, once there's a renderer */
function device(gpu = ''): Device {
  const nav = navigator as Navigator & { deviceMemory?: number };
  let lost: unknown = null;
  try {
    lost = JSON.parse(localStorage.getItem(GPU_KEY) ?? 'null');
  } catch {
    /* none kept */
  }
  return { small: Math.min(innerWidth, innerHeight) < 700, coarse: matchMedia('(pointer: coarse)').matches, memory: nav.deviceMemory, cores: navigator.hardwareConcurrency, gpu, lost: lost as Lost | null, now: Date.now() };
}

/** The graphics' name as WebGL gives it ('' when the browser hides it): Firefox says it plainly, Chrome behind an extension */
function gpuName(renderer: THREE.WebGLRenderer): string {
  return glName(renderer.getContext());
}
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** `wallet`: Connect wallet and the profile card, made with the page (CityMap.astro); the city plugs its parts into `hooks` */
export async function bootCity(root: HTMLElement, wallet?: { account: Account; hooks: AccountHooks; ui: AccountUI } | null, hub?: Hub) {
  const host = root.querySelector<HTMLElement>('[data-city3d]')!;
  const loader = root.querySelector<HTMLElement>('[data-loader]')!;
  const bar = loader.querySelector<HTMLElement>('[data-loader-bar]')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const progress = (k: number) => bar.style.setProperty('--p', String(k));
  // (the raised highway's banking, its own chunk, there before anyone drives: banking.ts, docs/exits-plan.md 6c2)
  void import('./banking').then((b) => (EXITS_NEW.bank = b.useBanking()));
  // (its land's rolls levelled before anything's built on them: rolls.ts)
  // (Riverside Raceway's: kartswitch.ts, docs/kart-harbour-plan.md)
  flattenRolls([KART2_LAND]);
  // ?anim: the animation lab on its own, over the page (no city behind it)
  if (new URLSearchParams(location.search).has('anim')) {
    await (await import('./anim-lab')).openLab(root, { reduced, low: ((root.dataset.tier as Tier) || pickTier(device()).tier) === 'low' });
    return null;
  }
  // ?made (with ?fps): each unnamed thing added to the scene tagged with the code that added it (drawrows.ts)
  if (new URLSearchParams(location.search).has('made')) (await import('./drawrows')).tagMakers();
  // When each part of the boot finished (the ?fps readout and the benchmark)
  const bootAt = { start: performance.now(), art: 0, scene: 0, tiled: 0, built: 0, compiled: 0, first: 0, waits: 0 };
  // Building, apart from waiting on the browser (a frame drawn between steps, the canvas sized): the city's own work
  const waited = async <T,>(p: Promise<T> | T) => {
    const t0 = performance.now();
    const r = await p;
    bootAt.waits += performance.now() - t0;
    return r;
  };

  // Renderer first: if WebGL is missing, give up (the page says the city needs 3D graphics)
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false });
  } catch {
    return null;
  }
  // The tier (gputier.ts): the screen, memory and cores as before, graphics built into the processor a step down, and
  // a step down after the 3D graphics stopped here lately; or Settings > Graphics > Quality (docs/settings-plan.md:
  // a change takes a reload, which the tab offers). `data-tier` on the page overrides both.
  const gpu = gpuName(renderer);
  const quality0 = settings().quality;
  boot.quality = quality0;
  const picked: Picked = root.dataset.tier ? { tier: root.dataset.tier as Tier, why: 'set by the page' } : pickTier(device(gpu), quality0 === 'auto' ? undefined : quality0);
  const tier = picked.tier;
  const Q = TIERS[tier];
  // Phones draw the far city in fewer pieces: the far forms, aircraft, small signs (lod.ts, docs/phone-far-plan.md)
  FAR_PHONE.on = tier === 'low';
  // Phones' trees don't sway (`low ? 0 : SWAY`): their tile pieces in the shared paint carry no uv (tilebatch.ts)
  UV.sway = tier !== 'low';
  // (single figures: the desktop's finer clothes, docs/clothing-plan.md; phones as they were)
  figureDetail(tier === 'low' ? 2 : 3);
  loader.hidden = false;
  progress(0.05);

  // (the screen's pixels up to the tier's, at Settings > Graphics > Resolution's share)
  renderer.setPixelRatio(pixelRatio(devicePixelRatio, Q.dpr, settings(), false));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = Q.shadows > 0;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.prepend(renderer.domElement);
  // Textures made at build time (kit.ts): the atlases made as the modules loaded start downloading now,
  // the rest once the builders below have asked for theirs; the boot waits for them before it's ready
  void loadBuiltTextures(renderer);
  // The Armoury's and the two landmark bridges' drawing (landmarks-draw.ts): asked for now, with the art, drawn once
  // the city's tiles are made (below), in by the reveal
  const landmarksDraw = lazy(() => import('./landmarks-draw'), 'the landmarks')();
  landmarksDraw.catch(() => {});
  // The crowd's captured moves (crowdclips.ts, the animation revamp's Phase 5): a small pack, swapped into
  // every crowd's rows as it comes in (the recorded walk and the formula idle stand in until then)
  // (it usually lands while the boot is still building: it's applied once the city draws, below)
  let crowdPack: MoData | null = null;
  let crowdPackOn = false;
  const applyCrowdPack = () => {
    if (!crowdPack || crowdPackOn) return;
    crowdPackOn = true;
    setCrowdCapture(crowdPack);
    refreshCrowdTexture();
  };
  if (!BAKING_TEXTURES)
    // (and everyone's arms at the length they're drawn: degenarms.ts)
    Promise.all([loadMocap(CROWD_PACK), import('./degenarms')]).then(
      ([d]) => {
        crowdPack = d;
        if (crowdPackLate) {
          applyCrowdPack();
          crowdPackLate();
        }
      },
      () => {},
    );
  /** Set once the city draws: a pack arriving after that asks for a frame itself */
  let crowdPackLate: (() => void) | null = null;

  // Fonts and art for the signs
  // (the build's own run for the textures never paints with stand-in fonts: scripts/bake-textures.mjs)
  await Promise.race([
    Promise.all([document.fonts.load('900 64px "Big Shoulders Display"'), document.fonts.load('700 32px "JetBrains Mono"')]),
    new Promise((r) => setTimeout(r, BAKING_TEXTURES ? 120000 : 2500)),
  ]);
  const [logo, degen, flame] = await Promise.all([loadTex(root.dataset.logo!), loadImage(root.dataset.degen!), loadImage(root.dataset.flame!)]);
  progress(0.2);
  bootAt.art = performance.now();
  await waited(nextFrame());

  /* ---------- Scene ---------- */
  const scene = new THREE.Scene();
  const ticks: Tick[] = [];
  const tick = (f: Tick) => ticks.push(f);

  // Downtown's blocks are paved; the landmarks' own lots (by their old block, layout.ts SEATS) get their own ground
  const { streaks } = buildGround(scene, { 'dt-se': 'concrete', '22,22': 'concrete', '11,0': 'grass', '22,0': 'grass' }, tier === 'low');
  progress(0.3);
  await waited(nextFrame());
  // Every far-away car, parked or driving, in one mesh (growth plan Phase 2): before anything parks one
  // (phones: parked cars always far, the trim)
  initFarCars(scene, 400, tier === 'low');
  const { spots, crowd } = buildLandmarks(scene, { degen, logo, tick, low: tier === 'low' });
  // Downtown round the landmarks: infill, alleys, pocket parks and the hangout square (its crowd joins the landmarks')
  buildInfill(scene, crowd, tick, tier === 'low');
  // The outer districts: squares, pocket parks, lawns, the promenade
  buildNeighbourhoods(scene, crowd, tick, { low: tier === 'low', reduced });
  // The garage on the south bank, your saved car on its turntable
  const garage = buildGarage(scene, { tick, reduced, car: loadCar(), bike: loadBike() });
  // The airport on the world's south edge, outside the ring highway, and the aircraft flying its timetable
  const airport = buildAirport(scene, crowd, tick, { reduced, low: tier === 'low' });
  // The market square (your stall and the traders'): before the lamps and the crowd are made
  const market = buildMarket(scene, crowd);
  // Makers' Row: your units, drawn from your save once the economy starts (further down)
  const units = buildUnits(scene);
  // The big lots east of Makers' Row (Dorras only), drawn from your save too
  const bigLots = buildBigLots(scene);
  // The Trenches' corner shops (growth plan Phase 9 step 3), drawn from your save too
  const corners = buildCornerShops(scene, { low: tier === 'low' });
  // Beams of light over your contracts' drop-offs
  const beacons = buildBeacons(scene, tick, reduced);
  // Riverside Raceway on the south bank west of the Docks: a place like the landmarks (its pin and panel); its grounds load as you approach
  const kartPark = buildKartPark(scene);
  spots.push(kartPark.spot, airport.spot);
  // The Fight Club on the south bank: a place too (its pin and panel; its drawing is its own chunk, fightclub.ts, a
  // district loaded as you come near, and `FIGHT_VIEW` its live switch till then). Its pick boxes (the shed and the
  // bleachers), the hover ring round the yard, the pin over the sign, the camera on the ring; its lamps at the yard's
  // front corners and the rig's pool of light on the canvas here with the city's lamps
  const fightClub = FIGHT_VIEW;
  {
    const L = FIGHT_CLUB;
    const top = SLAB + RING_H;
    const s = pickSpot(scene, 'fightclub', SLAB, [{ rect: [SHED.x0, SHED.z0, SHED.x1, SHED.z1], h: SHED.h }, { rect: [BLEACHERS.x0, BLEACHERS.z0, BLEACHERS.x1, BLEACHERS.z1], h: 1.6 }], [L.x0, L.z0, L.x1, L.z1], SIGN.h + 1.6, [SIGN.x, SIGN.z]);
    spots.push({ ...s, focus: new THREE.Vector3(RING.x, SLAB + 0.8, RING.z), size: 11 });
    addLamp(L.x0 + 0.4, L.z0 + 0.3, -Math.PI / 2);
    addLamp(L.x1 - 0.4, L.z0 + 0.3, -Math.PI / 2);
    addPool(RING.x, RING.z, RING_HALF * 2 * 1.3, top);
  }
  // Liberty Bridge: the stone footbridge over the river (a place too: its pin and panel; its drawing and Harbour
  // Bridge's a chunk of their own once the city's tiles are made, below)
  const liberty = libertyPlace(scene);
  // The metro (growth plan Phase 8): the viaduct, its stations and the train
  // (its pools now, with the street lamps'; its drawing a chunk of its own once the city's tiles are made, below)
  const metro = buildMetro();
  // Harbour Bridge: the east avenue's suspension bridge over the river, the metro down its middle (a place too)
  const harbour = harbourPlace(scene);
  spots.push(liberty, harbour);
  // ?fight: the sparring demo on the hangout square (the fight clips, before the Fight Club exists)
  const fightDemo = new URLSearchParams(location.search).has('fight') ? (await import('./fight-demo')).buildFightDemo({ scene, root, reduced, low: tier === 'low', tick }) : null;
  // The Trenches (growth plan Phase 9): its streets, built as you go (its blocks are the street plan's)
  buildTrenches();
  buildUptownStreets();
  // ...its towers, lawns and rows, the lawns' communal areas, its grit and its street walls: sites in a district of
  // their own (trenchsites3d.ts, docs/boot-room-plan.md); the trees, lamps, parked cars and people they place, here
  placeTrenches(scene, crowd, tier === 'low');
  // ...and The Block, a place (its pin and panel) with its people
  const theBlock = buildTheBlock(scene, crowd, { tick, reduced, low: tier === 'low' });
  spots.push(theBlock.spot);
  // ...and its three places on the riverside (the grit's step 3): Club PULSE, The Rusty Nail, Trench Arms
  spots.push(...buildAvenue(scene, crowd, { tick, reduced, low: tier === 'low' }).spots);
  // ...and the riverside (the owner's call): the Wharf, the Refinery and Harbor Stores (sites), the boardwalk out over
  // the water and the old docks (sites), and Pier 7 with the Pier House at its head, a place (its pin and panel)
  placeRiverside(scene);
  spots.push(buildPier(scene, crowd, { tick, low: tier === 'low' }).spot);
  // The Night Market on its deck in front of Harbor Stores, a place: its drawing is its own chunk (nightmarket3d.ts, a
  // district loaded as you come near; your cart from `showNight()`). Here, in the order they always were: the pools at
  // the counters, under the heaters and the gantry; its people (the cooks, the queues, the diners, every other one on
  // phones, a few under the gantry); its pick boxes (the stalls, the gantry), the hover ring and the pin over the gantry
  {
    const T = MARKET_Y;
    for (const st of STALLS) addPool((st.rect[0] + st.rect[2]) / 2, st.front + 0.7, 2.6, T + 0.02, true);
    for (const [x, z] of HEATERS) addPool(x, z, 2.4, T + 0.02, true);
    addPool(GANTRY.x, GANTRY.z, 4, T + 0.02);
    for (const v of VENDORS) crowd.push({ x: v.x, z: v.z, y: T + v.y, ry: v.yaw, act: 'cook' });
    for (const q of QUEUE) crowd.push({ x: q.x, z: q.z, y: T, ry: q.yaw, act: 'queue' });
    DINERS.forEach((d, i) => {
      if (tier !== 'low' || i % 2 === 0) crowd.push({ x: d.x, z: d.z, y: T + 0.3, ry: d.yaw, act: 'eat' });
    });
    for (const [dx, dz, ry] of [
      [-2.2, 0.4, 0.6],
      [-1.5, 0.6, -2.2],
      [3.4, 0.2, Math.PI],
    ] as [number, number, number][])
      crowd.push({ x: MARKET_X + dx, z: BOARDWALK[3] - 1.6 + dz, y: T, ry, act: 'chat' });
    const G = GANTRY;
    const boxes = STALLS.filter((_, i) => i !== MY_STALL).map((st) => ({ rect: st.rect, h: st.h }));
    boxes.push({ rect: STALLS[MY_STALL].rect, h: STALLS[MY_STALL].h }, { rect: [G.x - G.half, G.z - 0.3, G.x + G.half, G.z + 0.3], h: G.h + G.board.h });
    const land: [number, number, number, number] = [MARKET_DECK[0], MARKET_DECK[1], MARKET_DECK[2], BOARDWALK[3]];
    const s = pickSpot(scene, 'nightmarket', T, boxes, land, G.h + 1.1, [G.x, G.z]);
    spots.push({ ...s, focus: new THREE.Vector3(MARKET_X, 1.4, (MARKET_DECK[1] + BOARDWALK[3]) / 2), size: 22 });
  }
  // Uptown's spire as a place, Sector 7 Tower (finance plan Phase 6): its spot only (the tower is Uptown's, drawn as a site)
  spots.push(buildTower(scene).spot);
  // ...and Palm Court and Starlight Mall north of downtown: their spots (they're drawn in their own chunk)
  spots.push(...buildMallSpots(scene));
  spots.push(...buildCrestSpots(scene));
  // ...and Southbank Docks' Harbour Master (docs/docks-plan.md Phase 3): its spot (the office is a site in the docks' chunk)
  {
    const H = HARBOUR_MASTER;
    const [tx, tz] = [(H.tower[0] + H.tower[2]) / 2, (H.tower[1] + H.tower[3]) / 2];
    // (it faces the river: the fly-in comes from the north, the port behind it)
    spots.push({ ...pickSpot(scene, 'harbourmaster', SLAB, [{ rect: H.rect, h: H.h }, { rect: H.tower, h: H.towerH }], H.rect, H.mast + 1.2, [tx, tz]), faces: 'n' });
  }
  // ...and Ironside Works (docs/industry-plan.md Phase 7): its spot on the power station (drawn in the quarter's chunk),
  // the hall, the boiler house and the chimneys to click, the pin over the hall's ridge
  spots.push(pickSpot(scene, 'ironside', SLAB, [{ rect: HALL.rect, h: HALL.ridge }, { rect: BOILERS.rect, h: BOILERS.h }, ...CHIMNEYS.map(([x, z]) => ({ rect: [x - CHIMNEY.plinth, z - CHIMNEY.plinth, x + CHIMNEY.plinth, z + CHIMNEY.plinth] as [number, number, number, number], h: CHIMNEY.top }))], HALL.rect, HALL.ridge + 1.6, [(HALL.rect[0] + HALL.rect[2]) / 2, HALL_DOOR.z]));
  // ...and the Neon Mile's resorts (docs/strip-plan.md Phase 2): their spots (drawn in the Strip's chunk); the pin over
  // each one's highest part, the south row's fly-in from the north (they face the boulevard)
  for (const r of RESORTS) {
    const boxes = r.parts.filter((p) => p.solid !== false).map((p) => ({ rect: p.rect, h: p.y1 }));
    const high = r.parts.reduce((a, b) => (b.y1 > a.y1 ? b : a));
    const pin: [number, number] = [(high.rect[0] + high.rect[2]) / 2, (high.rect[1] + high.rect[3]) / 2];
    const s = pickSpot(scene, r.id, SLAB, boxes, r.land, r.top + 1.2, pin);
    spots.push(r.face < 0 ? { ...s, faces: 'n' } : s);
  }
  // ...and the Sphere (Phase 3): the ball and its pavilion, fly-in from the north (it faces the boulevard)
  {
    const [x, z] = SPHERE.at;
    const ball: [number, number, number, number] = [x - SPHERE.r, z - SPHERE.r, x + SPHERE.r, z + SPHERE.r];
    spots.push({ ...pickSpot(scene, 'sphere', SLAB, [{ rect: ball, h: SPHERE_TOP }, { rect: SPHERE.pavilion, h: SPHERE.pavilionH }], SPHERE_LOT, SPHERE_TOP + 1.2, [x, z]), faces: 'n' });
  }
  // ...and Lot 9, the trailer park south of the highway (lot9.ts, docs/trailer-plan.md): its spot over the whole fenced
  // land (drawn in its chunk), the pin over the fire pit, the fly-in from the north (from over the highway)
  spots.push({ ...pickSpot(scene, 'lot9', LOT9_Y, [{ rect: LOT9_FENCE, h: 1.9 }, { rect: LOT9_OFFICE.rect, h: LOT9_OFFICE.h + 0.4 }], LOT9_FENCE, 5.2, LOT9_PIN), faces: 'n' });
  // ...and Northgate Air Base's visitors' centre (airbase.ts, docs/military-plan.md Phase 1): its spot over the car park
  // and the centre, the pin over the centre's roof, the fly-in from the north (over the base)
  spots.push({ ...pickSpot(scene, 'northgate', 0, [{ rect: VISITOR_CENTRE, h: VISITOR_CENTRE_H + 1.1 }], VISITORS, VISITOR_CENTRE_H + 2.4, [(VISITOR_CENTRE[0] + VISITOR_CENTRE[2]) / 2, (VISITOR_CENTRE[1] + VISITOR_CENTRE[3]) / 2]), faces: 'n' });
  // ...and Endswood Estate's (endsplaces.ts, docs/estate-plan.md Phase 8): the estate on its tenants' hall, St Aldwyn's
  // and Bunker Sound (drawn in its chunk)
  for (const e of ENDS_SPOTS) {
    const s = pickSpot(scene, e.id, ENDS_SLAB + southLift(e.pin[0], e.pin[1]), e.boxes, e.land, e.pinH, e.pin);
    spots.push(e.faces ? { ...s, faces: e.faces } : s);
  }
  // ...and Larkhill's (larkplaces.ts, docs/campus-plan.md Phase 7): the hospital, the university's Old Quad, the botanic
  // garden's glasshouse and the boathouse (drawn in its chunk)
  for (const e of LARK_SPOTS) {
    const s = pickSpot(scene, e.id, SLAB, e.boxes, e.land, e.pinH, e.pin);
    spots.push(e.faces ? { ...s, faces: e.faces } : s);
  }
  // ...and Degen's home at the west end of the row by the Close (home.ts, docs/home-plan.md; drawn in Endswood
  // carried west's chunk): the pin over its roof, the fly-in from the north (its front faces the green)
  spots.push({ ...pickSpot(scene, 'home', HOME_SLAB, HOME_PICK, HOME_LAND, HOME_PIN_H, HOME_PIN), faces: 'n' });
  // ...and City Hall at the civic square's head (civic.ts, docs/civic-plan.md Phase 2; drawn in Westlake Park's
  // chunk): the pin over its tower, the fly-in from the square (south)
  spots.push(pickSpot(scene, 'cityhall', SLAB, CITYHALL_PICK, CITYHALL_LAND, CITYHALL_TIP - SLAB + 1.4, CITYHALL_TOWER));
  // ...and Westlake Park's Lakehouse Café (westlake.ts, docs/westlake-plan.md Phase 6): the pavilion and its deck, the pin
  // over its roof
  spots.push(pickSpot(scene, 'lakehouse', SLAB, [{ rect: LAKEHOUSE.rect, h: LAKEHOUSE.top }, { rect: LAKEHOUSE.deck, h: 1.1 }], [LAKEHOUSE.deck[0], LAKEHOUSE.rect[1], LAKEHOUSE.rect[2], LAKEHOUSE.rect[3]], LAKEHOUSE.top + 1.4, [(LAKEHOUSE.rect[0] + LAKEHOUSE.rect[2]) / 2, (LAKEHOUSE.rect[1] + LAKEHOUSE.rect[3]) / 2]));
  // ...and the police headquarters and the courthouse flanking the square (Phase 3): their pins over their roofs
  {
    const mid = (r: readonly number[]): [number, number] => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
    spots.push(pickSpot(scene, 'police', SLAB, POLICE_PICK, POLICE_LOT, POLICE_PICK[0].h + 1.2, mid(POLICE_PICK[0].rect)));
    spots.push(pickSpot(scene, 'courthouse', SLAB, COURT_PICK, COURT_LOT, COURT_PICK[0].h + 1.2, mid(COURT_PICK[0].rect)));
  }
  // ...and Sunridge's club, park and school (docs/suburb-plan.md Phase 4): their spots (drawn in Sunridge's chunk)
  {
    const mid = (r: readonly number[]): [number, number] => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
    spots.push(pickSpot(scene, 'sunclub', SLAB, [{ rect: CLUBHOUSE.rect, h: CLUBHOUSE.h + 1.2 }], CLUB_LAND, CLUBHOUSE.h + 3.6, mid(CLUBHOUSE.rect)));
    spots.push(pickSpot(scene, 'sunpark', SLAB, [{ rect: PARK_LAND, h: 1 }], PARK_LAND, 4.2));
    spots.push(pickSpot(scene, 'sunschool', SLAB, [...SCHOOL.wings.map((rect) => ({ rect, h: SCHOOL.h + 0.3 })), { rect: SCHOOL.hall.rect, h: SCHOOL.hall.h + 0.3 }], SCHOOL_LAND, SCHOOL.hall.h + 2.8, mid(SCHOOL.hall.rect)));
  }
  // The hover lift and glow ring are retired (the owner's call, 2026-11, with the pins off by default): every spot
  // still comes with its ring (landmark-kit.ts and crestspots.ts `spot()`), taken out of the scene here
  for (const sp of spots) {
    sp.ring.removeFromParent();
    sp.ring.geometry.dispose();
  }
  // (the outskirts' trees keep off the metro's line, the districts and the streets by one rule: landuse.ts)
  // Westlake Park (growth plan Phase 9b): its land is the street plan's; its trees and lamps stand with the town's
  // (from its data: phones leave out every other tree of its lawns' clumps, the trim); the rest of it is a chunk
  // of its own, loaded as you approach (districts.ts)
  // (the park's trees come with its chunk: parktrees3d.ts, docs/westlake-plan.md Phase 5)
  for (const [x, z, ry] of PARK_LAMPS) addLamp(x, z, ry);
  // The civic square's (civic.ts, docs/civic-plan.md)
  for (const [x, z] of SQUARE_TREES) addTree(x, z, 1, false);
  for (const [x, z, ry] of SQUARE_LAMPS) addLamp(x, z, ry);
  // ...its people (Phase 4): a guard at each door always, by day officials on City Hall's steps, the queue at its door,
  // people on the square, the pigeons' friend on a bench and the honour guard at the flag's raising and lowering
  // (Phase 5; phones: half but the guards); the floodlights' pools
  CIVIC_IDLE.forEach((p, i) => (tier !== 'low' || p.act === 'guard' || i % 2 === 0) && crowd.push({ x: p.x, z: p.z, y: p.y, ry: p.ry, act: p.act, when: p.ceremony ? flagCeremony : p.day ? civicDay : undefined }));
  for (const [x, z, size] of FLOOD_POOLS) addPool(x, z, size);
  // Crestmont's (crestmont.ts): along the Flats' sidewalks and up the hill roads at their beds' height
  for (const [x, z, ry, y] of CREST_LAMPS) addLamp(x, z, ry, y);
  for (const [x, z, ry, y] of SUN_LAMPS) addLamp(x, z, ry, y);
  // ...and round its park, its club's pool and courts and its school's front (sunplaces.ts, docs/suburb-plan.md Phase 5)
  for (const [x, z, ry, y] of SUN_PLACE_LAMPS) addLamp(x, z, ry, y);
  // The Docks' (docks.ts): sodium, along their sidewalks (world.ts)
  for (const [x, z, ry, y] of DOCK_LAMPS) addLamp(x, z, ry, y);
  // Ironside Works' (industry.ts): sodium, along Ironside Road and round its ring
  for (const [x, z, ry, y] of IRON_LAMPS) addLamp(x, z, ry, y);
  // Larkhill's lanterns along its sidewalks (larkhill.ts, docs/campus-plan.md Phase 1)
  for (const [x, z, ry, y] of LARK_LAMPS) addLamp(x, z, ry, y);
  // The Neon Mile's (strip.ts): along its boulevard and east road
  for (const [x, z, ry, y] of STRIP_LAMPS) addLamp(x, z, ry, y);
  // Southfield's (southfield.ts, docs/blend-plan.md Phase 5a): sodium round the yards, white along the park's paths; the
  // park's and the allotments' trees, and its people (phones: half)
  for (const [x, z, ry, y] of SF_LAMPS) addLamp(x, z, ry, y);
  for (const [x, z, ry] of SF_PARK_LAMPS) addLamp(x, z, ry);
  for (const [x, z, size] of SF_POOLS) addPool(x, z, size, SLAB, true);
  for (const [x, z, s] of [...SF_PARK_TREES, ...SF_STRIP_TREES]) addTree(x, z, s, false);
  SF_PEOPLE.forEach((p, i) => (tier !== 'low' || i % 2 === 0) && crowd.push({ x: p.x, z: p.z, y: SLAB + p.y, ry: p.ry, act: p.act }));
  // Lot 9's (lot9.ts): sodium along its lanes, by the gate and at the tunnel's mouth; its people about (phones: half)
  for (const [x, z, ry, y] of LOT9_LAMPS) addLamp(x, z, ry, y);
  // The south's (endswood.ts, docs/south-plan.md Phase 1b): sodium along every street of the re-laid estate and village
  for (const [x, z, ry, y] of ENDS_LAMPS) addLamp(x, z, ry, y);
  // Endswood's trees on the grass round its towers (southyard.ts, docs/south-plan.md 2d), on the rolling ground
  for (const [x, z, sc] of YARD_TREES) addTree(x, z, sc, false, ENDS_SLAB + southLift(x, z));
  // The Circus's sunken plaza (circus.ts, docs/south-plan.md Phase 4b): a tree in each planter, lamps by the seats
  for (const { at: [x, z] } of PLANTERS) addTree(x, z, 0.75, false, FLOOR + PLANTER_H);
  for (const [x, z] of CIRCUS_LAMPS) addLamp(x, z, Math.atan2(x - CIRCUS_MID[0], z - CIRCUS_MID[1]), FLOOR);
  // The south's people about (southpeople.ts, docs/south-plan.md Phase 6c): on the High Road, the podium deck, the
  // Circus's plaza, in the churchyard and at the rec (phones: half of them, the trim)
  SOUTH_PEOPLE.forEach((p, i) => (tier !== 'low' || i % 2 === 0) && crowd.push({ x: p.x, z: p.z, y: p.y, ry: p.ry, act: p.act }));
  // ...and in the Brook & Lantern (pubroom.ts, docs/pub-inside-plan.md): the barman, regulars at the bar, in a booth,
  // by the fire, at the oche and the pool table (phones: every other one, the barman first)
  pubPeople().forEach((p, i) => (tier !== 'low' || i % 2 === 0) && crowd.push(p));
  // The raised ring highway's lamps on its median barrier (viapiers.ts, docs/highway-plan.md Phase 2)
  for (const [x, z, ry, y] of DECK_LAMPS) addLamp(x, z, ry, y);
  // ...up the interchanges' ramps (viadress.ts `RAMP_LAMPS`, docs/exits-plan.md 7a3)
  for (const [x, z, ry, y] of RAMP_LAMPS) addLamp(x, z, ry, y);
  // ...the lights under its deck where a street passes under (viadress.ts, Phase 4; the old ramps' lamps retired with
  // them, docs/exits-plan.md Phase 7a2)
  // ...and along exit 6A's road in, Corner Road and Gate Hill (cornerroad.ts, docs/south-plan.md Phase 5b)
  for (const [x, z, ry, y] of CORNER_LAMPS) addLamp(x, z, ry, y);
  for (const [x, z] of UNDER_LIGHTS) addPool(x, z, 4.2, 0.03);
  // The swing bridge's lamps on its fixed approaches (swingbridge.ts, Phase 5; the span's swing with it)
  for (const [x, z, ry, y] of SWING_LAMPS) addLamp(x, z, ry, y);
  // ...and the odd lamp along the country roads past the highway (ruraldress.ts, Phase 7)
  for (const [x, z, ry, y] of RURAL_LAMPS) addLamp(x, z, ry, y);
  // Northgate Air Base's (airbase.ts): along its south fence, at its gates, round the visitors' car park
  for (const [x, z, ry, y] of [...AIRBASE_LAMPS, ...AVENUE_LAMPS, ...ROAD_LAMPS, ...CAMP_LAMPS]) addLamp(x, z, ry, y);
  // (and its apron's floodlights' pools, at the boot as the airport's; the masts are its chunk's)
  for (const [x, z, size] of BASE_POOLS) addPool(x, z, size, 0);
  // (the gate's and the camp's doors' a touch higher: over their paving, which the apron's height would leave them under)
  for (const [x, z, size] of DOOR_POOLS) addPool(x, z, size, 0.06);
  for (const [x, z, sc] of [...BASE_TREES, ...VISITOR_TREES]) addTree(x, z, sc, false, 0);
  for (const [x, z, s] of LOT9_TREES) addTree(x, z, s, false, LOT9_Y);
  LOT9_IDLE.forEach((p, i) => (tier !== 'low' || i % 2 === 0) && crowd.push(p));
  // ...and its floodlight masts' pools (docksport.ts; the masts are the chunk's)
  for (const [x, z] of PORT_MASTS) addPool(x, z, 12, SLAB, true);
  // ...and Ironside Works' (ironlife.ts; the masts are its chunk's)
  for (const [x, z] of IRON_FLOODS) addPool(x, z, IRON_FLOOD.pool, SLAB, true);
  // ...and its people standing about (crestlife.ts, Phase 8: valets, doormen, diners, sunbathers, gardeners; phones: half)
  CREST_IDLE.forEach((p, i) => (tier !== 'low' || i % 2 === 0) && crowd.push(p));
  // ...its formal garden's lanterns and people (gardens.ts, the north side's stage 3)
  for (const [x, z, ry] of GARDEN_LAMPS) addLamp(x, z, ry);
  for (const p of GARDEN_PEOPLE) crowd.push({ x: p.x, z: p.z, y: SLAB + p.y, ry: p.ry, act: p.act });
  // Uptown's plaza (plaza.ts, finance plan Phase 3): its trees in grates, lamps and people at lunch (phones: half of them)
  for (const [x, z] of [...PLAZA_TREES, ...TERRACE_TREES]) addTree(x, z, 0.85, false);
  for (const [x, z, ry] of [...PLAZA_LAMPS, ...TERRACE_LAMPS]) addLamp(x, z, ry);
  PLAZA_PEOPLE.forEach((p, i) => (tier !== 'low' || i % 2 === 0) && crowd.push({ x: p.x, z: p.z, y: SLAB + p.y, ry: p.ry, act: p.act }));
  // ...and its waterfront boulevard (boulevard.ts, Phase 4): the esplanade's double row of trees in planters, its lamps,
  // and people on its benches, at its rails, on the marina's pontoon and dining on the podiums' terraces (phones: half)
  for (const [x, z] of [...LAND_TREES, ...WATER_TREES]) addTree(x, z, 0.8, false, BOARDWALK_Y + 0.42);
  for (const [x, z, ry] of EDGE_LAMPS) addLamp(x, z, ry, BOARDWALK_Y);
  BOULEVARD_PEOPLE.forEach((p, i) => (tier !== 'low' || i % 2 === 0) && crowd.push({ x: p.x, z: p.z, y: (p.roof ? SLAB : 0) + p.y, ry: p.ry, act: p.act }));
  // ...and at Uptown's café tables and its grand lobbies' doors (Phase 7)
  STREET_PEOPLE.forEach((p, i) => (tier !== 'low' || i % 2 === 0) && crowd.push({ x: p.x, z: p.z, y: SLAB + p.y, ry: p.ry, act: p.act }));
  // ...its new buildings' (the theatre's queue, the hotel's doorman and pool deck) and its pocket gardens' trees
  for (const p of SITE_PEOPLE) crowd.push({ x: p.x, z: p.z, y: SLAB + p.y, ry: p.ry, act: p.act });
  // ...the vendors at their carts and their customers
  for (const p of STREETLIFE_PEOPLE) crowd.push({ x: p.x, z: p.z, y: SLAB, ry: p.ry, act: p.act });
  for (const [x, z] of UPTOWN_GARDEN_TREES) addTree(x, z, 0.8, false);
  // ...and Stadium Road's, north of the highway (stadiumroad.ts)
  for (const [x, z, ry, y] of STADIUM_LAMPS) addLamp(x, z, ry, y);
  // ...and Palm Court's and the mall's (mall.ts; the outskirts' trees keep off their land already)
  for (const [x, z, ry, y] of [...MALL_LAMPS, ...NORTH_LAMPS]) addLamp(x, z, ry, y);
  for (const [x, z, y] of [...MALL_TREES, ...NORTH_TREES]) addTree(x, z, undefined, false, SLAB + y);
  // ...and the walk between Westlake Park and Uptown North's towers (parkedge.ts, docs/blend-plan.md Phase 6e)
  for (const [x, z, ry] of PARK_EDGE_LAMPS) addLamp(x, z, ry);
  for (const [x, z, s] of PARK_EDGE_TREES) addTree(x, z, s, false, SLAB + 0.02);
  [...MALL_PEOPLE, ...MALL_INSIDE_PEOPLE, ...LINK_PEOPLE, ...COURT_INSIDE_PEOPLE, ...NORTH_PEOPLE].forEach((p, i) => (tier !== 'low' || i % 2 === 0) && crowd.push({ x: p.x, z: p.z, y: SLAB + p.y, ry: p.ry, act: p.act }));
  // Someone waiting at every third bus shelter (transit.ts, the polish plan's Phase 6; phones: half of them)
  SHELTER_IDLES.forEach((p, i) => (tier !== 'low' || i % 2 === 0) && crowd.push({ x: p.x, z: p.z, y: p.promenade ? 0.05 : SLAB, ry: p.ry, act: 'wait' }));
  // The wall round the city and the murk past it (wall3d.ts, docs/wall-plan.md Phase 2)
  buildWall(scene, tick, tier === 'low');
  progress(0.55);
  await waited(nextFrame());
  // (phones keep half of them: the trim)
  // (Riverside Raceway's rules, ground and walls, their own chunk)
  const river = await import('./kartcourse2');
  {
    KARTS2.surfaceAt = river.riversideSurfaceAt;
    KARTS2.wall = river.riversideWall;
    // (its venue's sheds, racks, benches and stacks, and its people, half on phones: kartvenue2.ts)
    const venue = await import('./kartvenue2');
    addSolids(venue.VENUE2_SOLIDS);
    // (its fence is climbed: docs/climb-plan.md Phase 2)
    tagClimb(venue.FENCE2_BOXES, 'fence');
    for (const p of venue.KART2_PEOPLE) if (!(tier === 'low' && p.trim)) crowd.push({ x: p.x, z: p.z, y: p.y, ry: p.ry, act: p.act });
    // (its floodlight masts and the venue's lamps: kartside2.ts)
    const side = await import('./kartside2');
    addSolids(side.SIDE2_SOLIDS);
    for (const [x, z, ry, y] of side.LAMPS2) addLamp(x, z, ry, y);
  }
  scatterOutskirts(Q.trees, 0.6, tier === 'low' ? 0.5 : 1, river.KART2_RECTS);
  buildTrees(tier === 'low');
  buildLamps(scene, tier === 'low', tick, reduced);
  buildBusStops(tier === 'low');
  buildOuterDress(tier === 'low');
  progress(0.7);
  await waited(nextFrame());
  // (the horns and the bus doors play through the sound, made with the controls below; one before then is dropped)
  let lifeSfx: ((kind: LifeSfx, gain: number) => void) | null = null;
  // (the crowd's recorded moves, if they're in by now, before its people are made: their frames worked out once, not twice)
  applyCrowdPack();
  buildLife(scene, { cars: Q.cars, buses: Q.buses, trucks: Q.trucks, police: Q.police, bikes: Q.bikes, crest: Q.crest, sun: Q.sun, strip: Q.strip, reserve: Q.reserve, walkers: Q.walkers, still: reduced, light: tier === 'low', far: Q.far, sfx: (k, g) => lifeSfx?.(k, g) }, crowd, tick);
  // (the medium tier's smaller shadow maps a touch softer: shadows.ts)
  const sky = createSky(scene, { shadows: Q.shadows, shadowRadius: tier === 'medium' ? 1.6 : 1, rainDrops: Q.rain, clouds: Q.clouds, storms: !reduced });
  progress(0.85);
  await waited(nextFrame());

  /* ---------- Camera ---------- */
  // Far enough to see the wall round the city from town (bounds.ts)
  const camera = new THREE.PerspectiveCamera(34, 1, LENS.base, CAMERA_FAR);
  const controls = new MapControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.screenSpacePanning = false;
  // (the free camera, freecam.ts: it looks level and a little up, and comes in close; the right button looks round,
  // not orbits: Ctrl or Shift with the left still orbits)
  controls.minDistance = FLY.pivot;
  controls.maxDistance = 220;
  controls.minPolarAngle = POLAR[0];
  controls.maxPolarAngle = POLAR[1];
  controls.zoomToCursor = true;
  controls.mouseButtons.RIGHT = null;

  const home = () => {
    const portrait = host.clientWidth < host.clientHeight;
    const k = portrait ? 1.3 : 1;
    if (fightDemo) {
      const s = fightDemo.spot;
      return { pos: new THREE.Vector3(s.x + 1.2 * k, 2.6 * k, s.z + 4.8 * k), target: new THREE.Vector3(s.x, 0.8, s.z) };
    }
    return { pos: CENTER.clone().add(new THREE.Vector3(27, 31, 34).multiplyScalar(k)), target: CENTER.clone().add(new THREE.Vector3(0, 3.4, 1)) };
  };

  // MSAA or SMAA by the screen (targets.ts: the high tier at a retina's 2x pixels smooths with SMAA, not 4x MSAA)
  const aa = antialias(tier, devicePixelRatio, Q.dpr, Q.msaa);
  const post = createPost(renderer, scene, camera, { msaa: aa.msaa, bloomScale: Q.bloomScale, smaa: aa.smaa, bloomMips: tier === 'low' ? 3 : 5, thinInk: tier === 'low', fxaa: tier === 'low', shadows: sky });
  /**
   * Shaders compiled for where the city really draws: the post chain's target (linear colour), not the
   * screen. Compiled for the screen, each material gets a program no frame uses, and the real one is
   * compiled the first time it's drawn (a hitch, and twice the programs)
   */
  const compileFor = <T,>(o: THREE.Object3D, how: (o: THREE.Object3D) => T = (x) => renderer.compile(x, camera, scene) as T): T => {
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(post.composer.renderTarget1);
    const r = how(o);
    renderer.setRenderTarget(prev);
    return r;
  };

  // The city's size on the page, kept from the last resize (the frame loop never asks the page for it), and whether
  // the start menu covers the city (kept from the root's class as it changes, not read every frame)
  let hostW = host.clientWidth;
  let hostH = host.clientHeight;
  let startCovers = root.classList.contains('has-start');
  new MutationObserver(() => (startCovers = root.classList.contains('has-start'))).observe(root, { attributes: true, attributeFilter: ['class'] });
  const startUp = () => startCovers;
  /** The picture drawn at a size of its own (director's mode exporting a film: Phase 3d), whatever the page's */
  let fixedSize: { w: number; h: number } | null = null;
  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    hostW = w;
    hostH = h;
    const rw = fixedSize?.w ?? w;
    const rh = fixedSize?.h ?? h;
    renderer.setSize(rw, rh, false);
    camera.aspect = rw / rh;
    camera.updateProjectionMatrix();
    post.setSize(rw, rh, renderer.getPixelRatio());
    dirty = true;
  }
  let dirty = true;
  new ResizeObserver(resize).observe(host);
  {
    const t0 = performance.now();
    resize();
    bootAt.waits += performance.now() - t0;
  }

  /** The tiles a camera at `pos` looking at `target` sees (the boot builds those of the home view and the intro's start) */
  const probe = new THREE.PerspectiveCamera();
  const planesOf = (cam: THREE.PerspectiveCamera): Plane[] => {
    cam.updateMatrixWorld();
    const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    return f.planes.map((p) => [p.normal.x, p.normal.y, p.normal.z, p.constant]);
  };
  function viewTiles(pos: THREE.Vector3, target: THREE.Vector3) {
    probe.copy(camera);
    probe.position.copy(pos);
    probe.lookAt(target);
    probe.updateProjectionMatrix();
    return tilesInView(planesOf(probe), 0, 24);
  }
  /** Where the intro's fly-in starts from */
  const introFrom = (h: { pos: THREE.Vector3 }) => h.pos.clone().add(new THREE.Vector3(40, 46, 40));
  // Compile shaders before the reveal so the fly-in doesn't stutter
  const h0 = home();
  camera.position.copy(h0.pos);
  controls.target.copy(h0.target);
  controls.update();
  // One mesh per material for each landmark, not one per Batch (they lift on hover)
  bootAt.scene = performance.now();
  consolidate(spots.map((sp) => sp.group));
  // The rest of the city's fixed geometry (the ground, roads, downtown's infill, the districts, trees, lamps,
  // the airport and the kart park) merged per tile: one draw per material, only the tiles in view drawn
  // Building as you go (growth plan Phase 3): of the sites (the fixed city drawn from data: trees, lamps, the
  // airport's grounds, the kart park's circuit), only those in the home view and the intro's are built now
  // Most sites built off the main thread (performance phase 4): in the built site, unless ?worker=0
  const siteWorker = import.meta.env.PROD && new URLSearchParams(location.search).get('worker') !== '0' ? startSiteWorker(import.meta.url, { low: tier === 'low', placed: everyPlaced(), karts2: KARTS2.on }) : null;
  const horizonAsked = new URLSearchParams(location.search).get('horizon');
  const horizonOff = horizonAsked === '0';
  const horizonForced = Number(horizonAsked) || 0;
  const works = createTileWork(scene, {
    budget: (Number(new URLSearchParams(location.search).get('budget')) || Q.nearBudget) * 2 ** 20,
    compile: (meshes) => meshes.forEach((m) => compileFor(m)),
    worker: siteWorker,
    meshesOf,
    // On the ground (walking, driving, riding; not up in an aircraft), every tier: tiles past where the haze hides
    // everything let go of all their sites drew (docs/performance-plan.md; phones only until the stability plan's
    // Phase 3, docs/stability-plan.md). The City view keeps everything (the owner's call). `?horizon=N` forces a
    // distance while walking, `?horizon=0` turns it off, for testing
    horizon: () => {
      if (!walking || walk.flying || horizonOff) return Infinity;
      if (horizonForced) return horizonForced;
      return hazeHorizon((scene.fog as THREE.FogExp2).density);
    },
  });
  // Districts loaded as you approach (performance phase 4, item 10): their drawing a chunk of its own each
  const districts = createDistricts({ scene, low: tier === 'low', worker: siteWorker, adopt: () => works.adopt(), tick });
  // (Multiplayer's street, known from the start: what's round it got ready in the worker while the boot goes on)
  if (import.meta.env.PUBLIC_GAME_SERVER && !SOLO && startUp() && !new URLSearchParams(location.search).has('spawn')) {
    const at = myStart();
    for (const id of dueDistricts(LAZY_DISTRICTS, [], [at.x, at.z], 40)) districts.ahead(id);
  }
  const atBoot = works.boot([...new Set([...viewTiles(h0.pos, h0.target), ...viewTiles(introFrom(h0), h0.target)].map((t) => t.join()))].map((k) => k.split(',').map(Number) as [number, number]));
  TILE_SHADOWS.on = Q.shadows > 0;
  const tiled = tileBatch(scene, [scene, ...['airport', 'kartpark'].flatMap((n) => scene.getObjectByName(n) ?? []), ...atBoot]);
  for (const g of atBoot) g.removeFromParent();
  works.attach(tiled);
  bootAt.tiled = performance.now();
  // The metro's drawing (metro-draw.ts): fetched now, while the boot goes on, and merged into the tiles as the boot's
  // own pieces were when it's in (the train runs from then; a ride's hold waits for it: metro3d.ts `METRO_LIVE`)
  void lazy(() => import('./metro-draw'), 'the metro')()
    .then(({ drawMetro }) => {
      const drawn = new THREE.Group();
      drawMetro(drawn, scene, tick, { reduced, low: tier === 'low' });
      for (const m of tiled.add([drawn])) compileFor(m);
      dirty = true;
    })
    .catch(() => {});
  // The Armoury's and the river's two landmark bridges' (landmarks-draw.ts), the same way, each into its own place's
  // group (then its far form). The Armoury's by the opening view: the reveal waits for it with the textures, below
  const armoury = spots.find((sp) => sp.id === 'plan')!;
  const drawnLater = [armoury, liberty, harbour];
  const landmarksIn = landmarksDraw
    .then((m) => {
      m.drawArmoury(armoury.group, scene, { degen, logo, tick, low: tier === 'low' });
      m.drawLibertyBridge(liberty.group, scene, { flame, tick, reduced, low: tier === 'low' });
      m.drawHarbourBridge(harbour.group, { low: tier === 'low' });
      consolidate(drawnLater.map((sp) => sp.group));
      for (const sp of drawnLater) {
        compileFor(sp.group);
        FAR_LATER.add(sp.group);
      }
      compileFor(scene.getObjectByName('tallship')!);
      dirty = true;
    })
    .catch(() => {});
  // Each place's far form (growth plan Phase 2): a couple of draws far away instead of one per material.
  // Made after the boot, a place at a time in spare moments (each stays near until it has one)
  // (and the places drawn after the boot, as their districts come in: the garage's building, lod.ts `FAR_LATER`)
  // (not `drawnLater`: they ask for theirs once they're in)
  const farQueue = [...spots.filter((sp) => !drawnLater.includes(sp)).map((sp) => sp.group), ...['market'].flatMap((n) => scene.getObjectByName(n) ?? []), ...FAR_LATER.waiting.splice(0)];
  const idle = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(() => f(), { timeout: 400 }) : setTimeout(f, 60));
  let farBusy = false;
  FAR_LATER.add = (g) => {
    farQueue.push(g);
    if (!farBusy && bootAt.first) {
      farBusy = true;
      idle(nextFar);
    }
  };
  const nextFar = () => {
    const g = farQueue.shift();
    farBusy = !!g;
    if (!g) return;
    // (its painted textures' averages read back from the GPU first, without the page waiting on it: lod.ts)
    void primeAverages(renderer, g).then(() => {
      farForm(g);
      // (its shader now, not the first time it's seen from far off)
      compileFor(g);
      idle(nextFar);
    });
  };
  bootAt.built = performance.now();
  // (in parallel where the GPU can: the page stays free while they compile)
  await compileFor(scene, (o) => renderer.compileAsync(o, camera));
  bootAt.compiled = performance.now();
  // (on a very slow connection the boot goes on without them: they appear as they come in)
  await waited(Promise.race([landmarksIn.then(() => loadBuiltTextures(renderer)), new Promise((r) => setTimeout(r, 8000))]));
  builtTexturesDone();
  // The crowd's captured moves, if they're in (else as they come)
  applyCrowdPack();
  crowdPackLate = () => (dirty = true);
  progress(1);

  /* ---------- Fly-to ---------- */
  let flight: { from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; start: number; dur: number; done?: () => void } | null = null;
  function flyTo(pos: THREE.Vector3, target: THREE.Vector3, dur = 1.6, done?: () => void) {
    if (reduced) dur = 0;
    // What's waiting where it's going is built first (growth plan Phase 3)
    works.want(target.x, target.z, 70);
    flight = { from: camera.position.clone(), to: pos.clone(), tFrom: controls.target.clone(), tTo: target.clone(), start: timer.getElapsed(), dur, done };
    controls.enabled = false;
  }
  function spotView(s: Spot) {
    // Portrait screens are narrow and the panel is a bottom sheet there: pull back
    // and aim below the building so it sits in the top half of the screen
    const portrait = camera.aspect < 1;
    const dist = (s.size * 1.55 + 5) * (portrait ? Math.min(1.7, 0.8 / camera.aspect) : 1);
    const dir = new THREE.Vector3(0.95, 0.85, s.faces === 'n' ? -1.25 : 1.25).normalize();
    const target = s.focus.clone();
    if (portrait) target.y -= s.size * 0.55;
    return { pos: s.focus.clone().addScaledVector(dir, dist), target };
  }

  /* ---------- Pins, hover and click ---------- */
  const pins = new Map<string, HTMLElement>();
  root.querySelectorAll<HTMLElement>('[data-pin]').forEach((el) => pins.set(el.dataset.pin!, el));
  // The pins are off by default (the owner's call, 2026-11: places are found on the world map and the hub's Map
  // tab); Settings > Game > Labels turns them on (the settings record, settings-store.ts)
  let pinsOn = settings().labels;
  root.classList.toggle('has-pins', pinsOn);
  const raycaster = new THREE.Raycaster();
  // (and the shapes drawn nowhere that stand for a place drawn as a site: Sector 7 Tower)
  raycaster.layers.enable(PICK);
  const ndc = new THREE.Vector2();
  let hovered: Spot | null = null;
  let active: Spot | null = null;
  let returnView: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;

  function pickAt(x: number, y: number) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(
      spots.map((s) => s.group),
      true
    )[0];
    if (!hit) return null;
    let o: THREE.Object3D | null = hit.object;
    while (o && !spots.some((s) => s.group === o)) o = o.parent;
    return spots.find((s) => s.group === o) ?? null;
  }
  function setHover(s: Spot | null) {
    if (hovered === s) return;
    if (hovered) pins.get(hovered.id)?.classList.remove('is-hot');
    hovered = s;
    if (s) pins.get(s.id)?.classList.add('is-hot');
    renderer.domElement.style.cursor = s ? 'pointer' : '';
    dirty = true;
  }

  const panel = root.querySelector<HTMLElement>('[data-panel]')!;
  const panelBody = panel.querySelector<HTMLElement>('[data-panel-body]')!;
  const panelClose = panel.querySelector<HTMLButtonElement>('[data-panel-close]')!;
  let lastFocus: HTMLElement | null = null;
  // Drop 001's panel has the fitting room (loaded when it first opens, once the profile exists, further down)
  let fitting: Fitting | null = null;
  let loadFitting: () => Promise<Fitting> = () => new Promise(() => {});
  // The Emporium's panel has the market hall (the economy is made further down)
  let tycoon: TycoonUI | null = null;

  let walking = false;
  // The live lines (the polish plan's Phase 7, livelines.ts, a chunk of its own): one short line from the clock under a
  // coming-soon place's marquee, kept fresh while its panel is open; the first panel fetches the chunk
  let lines: typeof import('./livelines') | null = null;
  const loadLines = () => (lines ? Promise.resolve(lines) : import('./livelines').then((m) => (lines = m)));
  let lineTimer = 0;
  function showLine(id: string) {
    clearInterval(lineTimer);
    const paint = () => {
      if (!lines || active?.id !== id) return;
      const text = lines.liveLine(id);
      let el = panelBody.querySelector<HTMLElement>('[data-live-line]');
      if (!text) return el?.remove();
      if (!el) {
        el = document.createElement('p');
        el.className = 'city-panel-live';
        el.dataset.liveLine = '';
        (panelBody.querySelector('.city-panel-marquee') ?? panelBody.querySelector('.city-panel-title'))?.after(el);
      }
      el.textContent = text;
    };
    void loadLines().then(paint, () => {});
    lineTimer = window.setInterval(paint, 30000);
  }
  /** `toFitting`: scroll Drop 001's panel to its fitting room (from the Profile panel) */
  function open(id: string, toFitting = false) {
    const s = spots.find((sp) => sp.id === id);
    const tpl = root.querySelector<HTMLTemplateElement>(`template[data-panel-tpl="${id}"]`);
    if (!s || !tpl) return;
    hub?.close();
    // Walking: the panel opens where you stand, the camera stays with Degen
    if (!active && !walking) returnView = { pos: camera.position.clone(), target: controls.target.clone() };
    active = s;
    lastFocus = document.activeElement as HTMLElement;
    panelBody.replaceChildren(tpl.content.cloneNode(true));
    // The marquee strip under its name (the menu plan's Phase 4: its line is the template's, fixed copy)
    const marquee = tpl.dataset.marquee;
    if (marquee) {
      const strip = document.createElement('p');
      strip.className = 'mk-marquee city-panel-marquee';
      strip.textContent = marquee;
      panelBody.querySelector('.city-panel-title')?.after(strip);
    }
    // One card at a time: a panel closes your stall's card
    tycoon?.closeCard();
    // Closed for now by the owner (live settings): its kicker and name, and the closed line; nothing to do in it
    const gate = live.place(id);
    if (!gate.open) {
      const title = panelBody.querySelector('.city-panel-title');
      for (const el of [...panelBody.children]) if (el !== title && !el.classList.contains('kicker') && !el.classList.contains('mk-marquee')) el.remove();
      const line = document.createElement('p');
      line.className = 'live-closed';
      line.textContent = closedLine(title?.textContent?.trim() || 'This place', gate);
      panelBody.append(line);
    }
    // The live line under the marquee (a place with one), while it's open
    if (gate.open) showLine(id);
    // (the fitting room is a chunk of its own, loaded the first time Drop 001's panel opens)
    if (id === 'shop' && gate.open)
      void loadFitting().then((f) => {
        if (active === s) f.mount(panelBody, toFitting);
      });
    else fitting?.unmount();
    // The economy's panels: the market hall, the Workshop, contracts, couriers, staff
    if (gate.open) tycoon?.mountPanel(id, panelBody);
    // The kart park's panel: your records, and Walk in (walk mode starts at its gate)
    if (id === 'karts') {
      const rec = panelBody.querySelector<HTMLElement>('[data-kart-panel-records]');
      // (its rows a chunk of their own, as the gym's: out of the boot)
      if (rec) void lazy(() => import('./kart-records'), 'your records')().then((m) => tycoon && (rec.innerHTML = m.kartRecordsHtml(tycoon.save)), () => {});
      panelBody.querySelector('[data-kart-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(KART2_PLACE.spawn);
      });
    }
    // The airport's panel: Walk in starts walk mode by the hangar office's door
    if (id === 'airport')
      panelBody.querySelector('[data-air-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(AIR_SPAWN);
      });
    // The Fight Club's panel: your record, and Walk in (walk mode starts on its lot)
    if (id === 'fightclub') {
      const rec = panelBody.querySelector<HTMLElement>('[data-fight-panel-record]');
      if (rec) void lazy(() => import('./fight-records'), 'your record')().then((m) => tycoon && (rec.innerHTML = m.fightRecordHtml(tycoon.save)), () => {});
      panelBody.querySelector('[data-fight-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(FIGHT_SPAWN);
      });
    }
    // Liberty Bridge's panel: Walk in starts walk mode at the foot of the north tower's stairs
    if (id === 'liberty')
      panelBody.querySelector('[data-liberty-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(LIBERTY_SPAWN);
      });
    // Harbour Bridge's panel: Walk in starts walk mode on its north end's east footway
    if (id === 'harbour')
      panelBody.querySelector('[data-harbour-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(HARBOUR_SPAWN);
      });
    // Trench Avenue's places: Walk in starts walk mode on the sidewalk in front
    if (id === 'club' || id === 'bar' || id === 'arms')
      panelBody.querySelector('[data-avenue-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(AVENUE_SPAWNS[id]);
      });
    // Pier 7's panel: Walk in starts walk mode on the boardwalk under its arch
    if (id === 'pier')
      panelBody.querySelector('[data-pier-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(PIER_SPAWN);
      });
    // The Night Market's panel: Walk in starts walk mode on the boardwalk behind its tables
    if (id === 'nightmarket')
      panelBody.querySelector('[data-market-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(MARKET_SPAWN);
      });
    // Sector 7 Tower's panel: Walk in starts walk mode on the plaza in front of its pavilion, the lift inside
    if (id === 'tower')
      panelBody.querySelector('[data-tower-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(TOWER_SPAWN);
      });
    // Palm Court's and the mall's panels: Walk in under the court's arch, or inside the mall's lobby
    if (id === 'palmcourt')
      panelBody.querySelector('[data-palmcourt-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(COURT_SPAWN);
      });
    if (id === 'mall')
      panelBody.querySelector('[data-mall-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(INSIDE_SPAWN);
      });
    // Crestmont's landmarks (crestsites.ts): Walk in where you arrive at each, facing it
    if (id === 'hotel' || id === 'civichall' || id === 'overlook' || id === 'reservoir' || id === 'asterly' || id === 'belvedere' || id === 'glasshouse') {
      const at = SITE_SPAWNS[id];
      panelBody.querySelector('[data-crest-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(at);
      });
    }
    // Knob Hill Golf Club (docs/golf-plan.md Phase 4): Walk in in its car park, facing the clubhouse
    if (id === 'golfclub')
      panelBody.querySelector('[data-golf-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(GOLF_CLUBHOUSE.spawn);
      });
    // Coral Drive's showroom and spa (the premium upgrade's Phase 4): Walk in on the strip in front of each
    if (id === 'vellano' || id === 'solenne') {
      const at = CORAL_SPAWNS[id];
      panelBody.querySelector('[data-coral-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(at);
      });
    }
    // Sunridge's club, park and school: Walk in on the loop's sidewalk in front of each
    if (id === 'sunclub' || id === 'sunpark' || id === 'sunschool') {
      const at = SUN_SPAWNS[id];
      panelBody.querySelector('[data-sun-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(at);
      });
    }
    // The Sphere's panel: Walk in on the sidewalk in front of its pavilion
    if (id === 'sphere')
      panelBody.querySelector('[data-sphere-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(SPHERE_SPAWN);
      });
    // A Neon Mile resort's panel: Walk in under its porte-cochère, facing its door
    const resort = resortOf(id);
    if (resort)
      panelBody.querySelector('[data-strip-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(resort.spawn);
      });
    // The Harbour Master's panel (Southbank Docks): Walk in on the sidewalk, facing its door
    if (id === 'harbourmaster')
      panelBody.querySelector('[data-docks-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(HM_SPAWN);
      });
    // Ironside Works' panel: Walk in on the power station's yard, facing the turbine hall's door (ironpower.ts)
    if (id === 'ironside')
      panelBody.querySelector('[data-iron-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(IRON_SPAWN);
      });
    // The south's panels (the estate, St Aldwyn's, Bunker Sound, the High Road's four): Walk in in front of each door
    if ((ENDS_PLACE_IDS as string[]).includes(id))
      panelBody.querySelector('[data-ends-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(ENDS_SPAWNS[id as EndsPlaceId]);
      });
    // Larkhill's panels: Walk in by each one's door, facing it (larkplaces.ts)
    if ((LARK_PLACE_IDS as string[]).includes(id))
      panelBody.querySelector('[data-lark-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(LARK_SPAWNS[id as LarkPlaceId]);
      });
    // Home's panel: Walk in on the front path, facing the door
    if (id === 'home')
      panelBody.querySelector('[data-home-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(HOME_SPAWN);
      });
    // City Hall's panel: Walk in on the civic square at the steps' foot, facing them
    // (and the police's and the courthouse's, in front of their doors)
    if (id === 'cityhall' || id === 'police' || id === 'courthouse')
      panelBody.querySelector('[data-civic-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(id === 'police' ? POLICE_SPAWN : id === 'courthouse' ? COURTHOUSE_SPAWN : CITYHALL_SPAWN);
      });
    // The Lakehouse Café's panel: Walk in on the inlet walk, facing its door (westlake.ts)
    if (id === 'lakehouse')
      panelBody.querySelector('[data-lakehouse-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(LAKEHOUSE_SPAWN);
      });
    // Northgate Air Base's panel: Walk in in the visitors' car park, facing the centre (airbase.ts)
    // (and its Hangar: walk mode starts on the apron by the base's hangar, looking in: docs/airbase-aircraft-plan.md)
    if (id === 'northgate') {
      panelBody.querySelector('[data-northgate-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(VISITOR_SPAWN);
      });
      panelBody.querySelector('[data-northgate-hangar]')?.addEventListener('click', () => {
        close();
        startWalking(BASE_HANGAR_SPAWN);
      });
    }
    // Lot 9's panel: Walk in on the lane outside its gate, facing in
    if (id === 'lot9')
      panelBody.querySelector('[data-lot9-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(LOT9_SPAWN);
      });
    // The Block's panel: Walk in starts walk mode on its plaza by the metro's stairs
    if (id === 'trenches')
      panelBody.querySelector('[data-block-walkin]')?.addEventListener('click', () => {
        close();
        startWalking(BLOCK_SPAWN);
      });
    panel.dataset.spot = id;
    panel.hidden = false;
    requestAnimationFrame(() => panel.classList.add('is-open'));
    root.classList.add('has-panel');
    if (!walking) {
      const v = spotView(s);
      flyTo(v.pos, v.target);
    }
    panelClose.focus({ preventScroll: true });
  }
  function close() {
    if (!active) return;
    active = null;
    clearInterval(lineTimer);
    fitting?.unmount();
    tycoon?.unmountPanel();
    panel.classList.remove('is-open');
    root.classList.remove('has-panel');
    setTimeout(() => {
      if (!active) panel.hidden = true;
    }, 350);
    if (returnView) flyTo(returnView.pos, returnView.target, 1.3);
    returnView = null;
    lastFocus?.focus({ preventScroll: true });
  }
  panelClose.addEventListener('click', close);
  // The economy is made after walk mode (it needs Degen's position); the shops only use it once it exists
  const game: GameDeps = {
    save: () => tycoon!.save,
    commit: () => tycoon!.commit(),
    toast: (text, ms) => tycoon!.toast(text, ms),
    sfx: (kind, gain) => sound.sfx(kind, gain),
  };
  // A game server adds the Online / Offline switch (multiplayer).
  // Without one (the live site, multiplayer paused) none of the net code is loaded or even bundled:
  // the flag is fixed at build time, so these imports fall out of the production bundle
  const server = import.meta.env.PUBLIC_GAME_SERVER as string | undefined;
  const net = server && wallet ? (await import('./netparts')).createNetParts(server, root, wallet, (why) => game.toast(why, 9000)) : null;
  const onlineSwitch = net?.online;
  const canvas = renderer.domElement;

  // The homes a deed opens (deed-ui.ts, docs/deeds-plan.md: this branch's experiment only), made once walk mode exists
  let deeds: Doors | null = null;

  /* ---------- Walk mode ---------- */
  // The metro's station card and rides (made once walk mode exists; its doors are walk mode's prompts)
  let metroUI: MetroUI | null = null;
  // The river bus's card and rides (river plan step 4b, riverbus-ui.ts): loaded when a pier's card first opens
  let riverBusUI: RiverBusUI | null = null;
  const RIVER_BUS_DOORS = BUS_STOPS_RIVER.map((s) => ({ id: `riverbus:${s.id}`, x: s.door.x, z: s.door.z, label: 'River bus' }));
  // The stash's card (stash-ui.ts, the trunk in Degen's house: docs/home-plan.md Phase 4): loaded when it first opens
  let stashUI: StashUI | null = null;
  const loadStash = lazy(() =>
    import('./stash-ui').then(({ createStashUI }) =>
      (stashUI = createStashUI(root, {
        game,
        may: (id) => walk.combat.canTake(id),
        free: () => walking && walk.onFoot && inHouse(walk.position.x, walk.position.z, walk.position.y),
        opened: () => {
          walk.releaseMouse();
          close();
          tycoon?.closeCard();
        },
        // (the Bag button's handler, inventory-ui.ts: the same screen Tab opens)
        inventory: () => root.querySelector<HTMLElement>('[data-inv-open]')?.click(),
      }))
    ),
    'the stash'
  );
  // Degen's flat's card (flat-ui.ts, at its door in Kite Point: docs/brutalist-plan.md Phase 7a): loaded when it first opens
  let flatUI: FlatUI | null = null;
  const loadFlat = lazy(
    () =>
      import('./flat-ui').then(({ createFlatUI }) =>
        (flatUI = createFlatUI(root, {
          game,
          opened: () => {
            walk.releaseMouse();
            close();
            tycoon?.closeCard();
          },
          owned: () => setFlatOpen(true),
        }))
      ),
    'the flat'
  );
  const loadRiverBus = lazy(
    () =>
      import('./riverbus-ui').then(({ createRiverBusUI }) =>
      (riverBusUI = createRiverBusUI(root, {
        camera,
        reduced,
        free: () => walking && walk.onFoot,
        setRide: (r) => walk.setRide(r),
        arrive: (s) => {
          works.want(s.arrive.x, s.arrive.z, 70);
          walk.placeAt(s.arrive);
        },
        want: (x, z, r) => works.want(x, z, r),
        toast: (text) => game.toast(text),
        sfx: (kind) => sound.sfx(kind),
        opened: () => {
          walk.releaseMouse();
          close();
          tycoon?.closeCard();
          metroUI?.close();
          tubeUI?.close();
          monoUI?.close();
          skyLiftUI?.close();
        },
      }))
    ),
    'the river bus'
  );
  // The Neon Mile's monorail (monorail.ts, docs/strip-plan.md Phase 4): its card and rides loaded when a station's door first opens
  let monoUI: MonoUI | null = null;
  const MONO_DOORS = MONO_STATIONS.map((s) => ({ id: `mono:${s.id}`, x: s.door.x, z: s.door.z, label: 'Monorail' }));
  const loadMono = lazy(
    () =>
      import('./monorail-ui').then(({ createMonoUI }) =>
      (monoUI = createMonoUI(root, {
        camera,
        reduced,
        free: () => walking && walk.onFoot,
        setRide: (r) => walk.setRide(r),
        arrive: (s) => {
          works.want(s.at.x, s.at.z, 70);
          walk.placeAt(s.at);
        },
        want: (x, z, r) => works.want(x, z, r),
        toast: (text) => game.toast(text),
        sfx: (kind) => sound.sfx(kind),
        opened: () => {
          walk.releaseMouse();
          close();
          tycoon?.closeCard();
          metroUI?.close();
          tubeUI?.close();
          riverBusUI?.close();
          skyLiftUI?.close();
        },
      }))
    ),
    'the monorail'
  );
  // Highcrest's cable car (cablecar.ts, the premium upgrade's Phase 4b): its card and rides loaded when a station's door first opens
  let cableUI: CableUI | null = null;
  const loadCable = lazy(
    () =>
      import('./cablecar-ui').then(({ createCableUI }) =>
      (cableUI = createCableUI(root, {
        camera,
        reduced,
        free: () => walking && walk.onFoot,
        setRide: (r) => walk.setRide(r),
        arrive: (s) => {
          works.want(s.at.x, s.at.z, 80);
          walk.placeAt(s.at);
        },
        want: (x, z, r) => works.want(x, z, r),
        toast: (text) => game.toast(text),
        sfx: (kind) => sound.sfx(kind),
        opened: () => {
          walk.releaseMouse();
          close();
          tycoon?.closeCard();
          metroUI?.close();
          tubeUI?.close();
          riverBusUI?.close();
          monoUI?.close();
          skyLiftUI?.close();
        },
      }))
    ),
    'the cable car'
  );
  // The south's underground line (southline.ts, docs/south-plan.md Phase 4g): its trains (tube3d.ts) loaded the first
  // time you're down by its platforms or ride, running on their timetable from the clock; a door on each platform's
  // middle ("Tube", only down there), its card and rides (tube-ui.ts) loaded the first time one opens
  let tube: Tube | null = null;
  let tubeUI: TubeUI | null = null;
  const TUBE_DOORS = SOUTH_STATIONS.map((s) => {
    const [x, z] = lineAt((s.p0 + s.p1) / 2 + PLAT_DOOR).at;
    return { id: `tube:${s.id}`, x, z, label: 'Tube' };
  });
  const tubeDoors = () => (walk.position.y < PLAT_Y + 1.5 ? TUBE_DOORS : []);
  const loadTube = lazy(
    () =>
      import('./tube3d').then(({ buildTube }) => (tube = buildTube(scene, { reduced, low: tier === 'low' }))),
    'the tube'
  );
  // (down in a station's ticket hall or on its platforms, or riding)
  tick(() => {
    const below = walking && walk.position.y < HALL_Y + 0.8 && SOUTH_STATIONS.some((s) => Math.hypot(s.at[0] - walk.position.x, s.at[1] - walk.position.z) < 80);
    if (!tube) {
      if (below) void loadTube().catch(() => {});
      return;
    }
    // (the clock's own seconds: the same trains at the same platforms for everyone, every visit; drawn only down there)
    tube.update(Date.now() / 1000, below || walk.riding);
  });
  const loadTubeUI = lazy(
    () =>
      import('./tube-ui').then(({ createTubeUI }) =>
      (tubeUI = createTubeUI(root, {
        tube: () => loadTube(),
        metro: () => loadMetroUI(),
        fade: (on) => root.classList.toggle('is-fading', on),
        camera,
        reduced,
        free: () => walking && walk.onFoot,
        setRide: (r) => walk.setRide(r),
        arrive: (at) => {
          works.want(at.x, at.z, 70);
          walk.placeAt({ x: at.x, z: at.z, yaw: at.yaw, y: at.y - SLAB });
        },
        want: (x, z, r) => works.want(x, z, r),
        toast: (text) => game.toast(text),
        sfx: (kind) => sound.sfx(kind),
        opened: () => {
          walk.releaseMouse();
          close();
          tycoon?.closeCard();
          metroUI?.close();
          riverBusUI?.close();
          monoUI?.close();
          skyLiftUI?.close();
        },
      }))
    ),
    'the tube'
  );
  // Endswood's lifts (southsky.ts, docs/south-plan.md Phase 2c): a door at every core's foot and a call point on each
  // of its landings; the floor picker (the metro's card) loaded the first time one's used
  let skyLiftUI: SkyLiftUI | null = null;
  const loadSkyLift = lazy(
    () =>
      import('./skylift-ui').then(({ createSkyLiftUI }) =>
      (skyLiftUI = createSkyLiftUI(root, {
        free: () => walking && walk.onFoot,
        height: () => walk.position.y,
        ride: (to, arrived, place) => rideTo({ ...to, y: to.y ?? 0 }, place ?? null, place ? 'The Emporium' : 'Endswood', arrived),
        opened: () => {
          walk.releaseMouse();
          close();
          tycoon?.closeCard();
          metroUI?.close();
          tubeUI?.close();
          riverBusUI?.close();
          monoUI?.close();
        },
      }))
    ),
    'the lifts'
  );
  // The Emporium complex's lifts and its floors' names (complexlifts.ts): loaded the first time you come near it
  let cxLifts: typeof import('./complexlifts') | null = null;
  const loadCxLifts = lazy(() => import('./complexlifts').then((m) => (cxLifts = m)), 'the Emporium');
  // (and with them its walking rules, complexinside.ts: loaded as you come near, LOAD_PAD out, the owner's call)
  const complexPlaces = () => {
    if (!inComplex(walk.position.x, walk.position.z, LOAD_PAD)) return [];
    if (!cxLifts) void loadCxLifts();
    return cxLifts?.cxPlaces(walk.position.y) ?? [];
  };
  // The Emporium's arcade (arcade-ui.ts, docs/emporium-plan.md Phase 5): a cabinet's prompt in the grand hall opens it,
  // the camera onto its screen, then its game over the city (drawn seldom behind it), run on the city's frame
  let arcadeUI: import('./arcade-ui').ArcadeUI | null = null;
  const loadArcade = lazy(
    () =>
      import('./arcade-ui').then(({ createArcadeUI }) =>
      (arcadeUI = createArcadeUI(root, {
        ...game,
        frameAt: (view, hero) => walk.frameAt(view, hero),
        firstPerson: () => walk.firstPerson,
        opened: () => {
          walk.releaseMouse();
          close();
          tycoon?.closeCard();
          skyLiftUI?.close();
        },
        closed: () => {},
        reduced,
        place: (at) => void walk.placeAt(at),
        emote: (e) => walk.playEmote(e),
      }))
    ),
    'the arcade'
  );
  // Laser tag in the main tower's T5-7 (lasertag-ui.ts, docs/emporium-plan.md Phase 9): the start's prompt opens its
  // card; a round is played on foot in walk mode, the fire button the blaster's (walk.ts `play()`)
  let tagUI: import('./lasertag-ui').TagUI | null = null;
  const loadTag = lazy(
    () =>
      import('./lasertag-ui').then(({ createLaserTag }) =>
      (tagUI = createLaserTag(root, {
        ...game,
        scene,
        camera,
        reduced,
        play: (p) => walk.play(p),
        place: (at) => void walk.placeAt(at),
        where: () => walk.position,
        opened: () => {
          walk.releaseMouse();
          close();
          tycoon?.closeCard();
          skyLiftUI?.close();
        },
      }))
    ),
    'laser tag'
  );
  // The free-run on the main tower's T20-22 (freerun-ui.ts, docs/emporium-plan.md Phase 12): the start's prompt opens
  // its card; a run is walk mode's own running, jumping, vaulting and ducking, the clock in a strip along the top
  let runUI: import('./freerun-ui').RunUI | null = null;
  const loadRun = lazy(
    () =>
      import('./freerun-ui').then(({ createFreeRun }) =>
      (runUI = createFreeRun(root, {
        ...game,
        place: (at) => void walk.placeAt(at),
        where: () => walk.position,
        opened: () => {
          walk.releaseMouse();
          close();
          tycoon?.closeCard();
          skyLiftUI?.close();
        },
      }))
    ),
    'the free-run'
  );
  // The photo studio on the main tower's T23 and the photo booth on its T32 (studio-ui.ts, docs/emporium-plan.md Phase
  // 14): a pose struck on the mark and the next frame drawn taken for a comic-style picture to keep
  let studioUI: import('./studio-ui').StudioUI | null = null;
  let snapWant: ((c: HTMLCanvasElement) => void) | null = null;
  const loadStudio = lazy(
    () =>
      import('./studio-ui').then(({ createStudio }) =>
      (studioUI = createStudio(root, {
        ...game,
        frameAt: (view, hero) => walk.frameAt(view, hero),
        place: (at) => void walk.placeAt(at),
        emote: (e) => walk.playEmote(e),
        snap: () =>
          new Promise<HTMLCanvasElement>((ok, no) => {
            const late = setTimeout(() => ((snapWant = null), no(new Error('no frame'))), 4000);
            snapWant = (c) => (clearTimeout(late), ok(c));
          }),
        opened: () => {
          walk.releaseMouse();
          close();
          tycoon?.closeCard();
          skyLiftUI?.close();
        },
        reduced,
      }))
    ),
    'the photo studio'
  );
  // The Emporium complex's doors shut while the owner has it closed (complexinside.ts, the live settings)
  // (the hall of fame's and the daily board's scores: hallfame3d.ts)
  setCxSave(() => tycoon?.save.arcade ?? null);
  const syncComplex = () => setComplexOpen(live.place('emporium').open);
  syncComplex();
  live.onChange(syncComplex);
  // Sector 7 Tower's lift (skydeck.ts): a door in the pavilion at its foot and one at the lift house on the sky deck
  const LIFT_DOORS = [
    { id: 'lift:up', ...LIFT.lobby, label: 'Lift · Sky deck' },
    { id: 'lift:down', ...LIFT.deck, label: 'Lift · Lobby' },
  ];
  // Liberty Bridge's lifts (liberty.ts): a door in each tower's arch on the lower deck, one on its gallery up top
  const libertyDoors = () => {
    const up = walk.position.y > (LIBERTY_LOW + LIBERTY_HIGH) / 2;
    return LIBERTY_LIFTS.map((l, i) => (up ? { id: `liberty:down:${i}`, ...l.high, label: 'Lift · Deck' } : { id: `liberty:up:${i}`, ...l.low, label: 'Lift · High walkway' }));
  };
  // The metro stations' doors; Starlight Mall's is up on its platform in the Skywalk (metro.ts `inside`): its prompt
  // only up there, not on the floor under it or the street
  const METRO_DOORS = STATIONS.map((s) => ({ id: `metro:${s.id}`, x: s.door.x, z: s.door.z, label: 'Metro', st: s }));
  const metroDoors = () => METRO_DOORS.filter((d) => !d.st.inside || walk.position.y > SLAB + d.st.inside.y - 1);
  // Starlight Mall's glass lift (mallinside.ts): a door on the ground floor and one on the east gallery
  const mallDoors = () => (walk.position.y > SLAB + MALL_UP / 2 ? [{ id: 'mall-lift:down', ...MALL_LIFT.high, label: 'Lift · Ground floor' }] : [{ id: 'mall-lift:up', ...MALL_LIFT.low, label: 'Lift · Upper floor' }]);
  /**
   * Waking at home (spawn.ts, docs/spawn-plan.md): is the street outside his house built yet? Asked a few times a
   * second while he's in the room, and once it's ready it stays ready for the visit
   */
  let wokeAt = 0;
  let street = { ready: false, at: 0 };
  /** The loading line while he waits (streetline.ts, fetched as he wakes) */
  let line: ReturnType<typeof import('./streetline').createStreetLine> | undefined;
  function streetUp() {
    if (street.ready || !wokeAt) {
      STAIR_GATE.shut = false;
      return true;
    }
    const now = performance.now();
    if (now - street.at < 300) return false;
    const due = dueDistricts(LAZY_DISTRICTS, districts.loaded()).length;
    const waiting = works.waitingNear(READY_AT[0], READY_AT[1], READY_REACH);
    street = { ready: streetReady({ due, waiting, waitedMs: now - wokeAt }), at: now };
    line?.(due, waiting, street.ready, now - wokeAt);
    // (and the curtains drawn back, home3d.ts following, and the stair up opened, home.ts `STAIR_GATE`)
    if (street.ready) {
      curtains.open = true;
      STAIR_GATE.shut = false;
    }
    return street.ready;
  }
  /** Lot 9's story (docs/lot9-story-plan.md), fetched as you walk in there */
  let story: Lot9Story | null = null;
  let storyAsked = false;
  let lifting = false;
  /** Up or down in Sector 7 Tower's lift */
  const ride = (up: boolean) => rideTo(up ? LIFT.up : LIFT.down, 'tower', 'Sector 7 Tower', up ? 'Sector 7 Tower · Sky deck' : 'Sector 7 Tower · Lobby');
  /** Up or down in a lift: a fade, then you step out at the other end (unless the owner has closed the place for now) */
  function rideTo(to: { x: number; z: number; y: number; yaw: number }, place: 'tower' | 'liberty' | 'mall' | 'home' | 'emporium' | null, name: string, arrived: string, door: 'doors' | 'houseDoor' = 'doors') {
    const gate = place ? live.place(place) : null;
    if (gate && !gate.open) return tycoon?.toast(closedLine(name, gate), 3500);
    if (lifting) return;
    works.want(to.x, to.z, 40);
    lifting = true;
    root.classList.add('is-fading');
    sound.sfx(door);
    setTimeout(
      () => {
        walk.placeAt(to);
        lifting = false;
        requestAnimationFrame(() => root.classList.remove('is-fading'));
        tycoon?.toast(arrived);
      },
      reduced ? 0 : 520
    );
  }
  const walk = createWalk({
    scene,
    camera,
    canvas,
    root,
    hub,
    // What's built on your units and big lots
    placedSolids: () => {
      const u = units.solids();
      const l = bigLots.solids();
      return l.length ? (u.length ? [...u, ...l] : l) : u;
    },
    openSpot: (id) => {
      // Club PULSE's door (the polish plan's Phase 7): the bouncer turns you away with a word, and the set after dark
      // (livelines.ts); the panel is the pin's, from the City view
      if (id === 'club' && walking) return void loadLines().then((m) => game.toast(m.bouncerLine(), 3500), () => game.toast('Members tonight · Coming soon', 3500));
      open(id);
    },
    touched: () => touched(),
    tick,
    // The sound engine is made further down; shots only happen once it exists
    sfx: (kind, gain, from) => sound.sfx(kind, gain, from),
    garage,
    // Made further down too, like sfx
    engine: (...a) => sound.engine(...a),
    tyres: (level) => sound.tyres(level),
    feet: (inp) => sound.feet(inp),
    // Your business's places, and the metro's station doors
    places: () => DEEP.on ? (story?.places() ?? []) : [...(tycoon?.places() ?? []), ...metroDoors(), ...tubeDoors(), ...RIVER_BUS_DOORS, ...MONO_DOORS, ...CABLE_DOORS, ...LIFT_DOORS, ...libertyDoors(), ...mallDoors(), ...skyLiftDoors(walk.position.y), ...flatDoors(walk.position.y), ...stationLiftDoors(walk.position.y), ...homePlaces(walk.position.y, streetUp()), ...(deeds?.prompts() ?? []), ...complexPlaces(), ...PUB_PLACES, ...(story?.places() ?? [])],
    openPlace: (id) => {
      // (Degen's front and back doors, home.ts: a fade in or out of the room inside)
      // (in his room, home.ts `HOME_USES`: the wardrobe is the fitting room, the trunk the stash)
      if (id === 'home:wardrobe') {
        walk.releaseMouse();
        return open('shop', true);
      }
      // (upstairs, the office's desk: the business card, as the Dorras pill opens it)
      if (id === 'home:desk') {
        walk.releaseMouse();
        return tycoon?.openCard();
      }
      // (Lot 9's clues, and Wick by its fire: lot9story3d.ts)
      if (id.startsWith('story:')) return story?.look(id.slice(6));
      // (Degen's flat's door, Kite Point: its card, to buy it or choose where he wakes)
      if (id === 'flat:door')
        return void loadFlat()
          .then((ui) => ui.open())
          .catch(() => game.toast('Flat stuck · try again'));
      if (id === 'home:stash')
        return void loadStash()
          .then((ui) => ui.open())
          .catch(() => game.toast('Stash stuck · try again'));
      // (the stair's foot while the street loads: home.ts `STAIR_GATE`)
      if (id === 'home:stairs') return tycoon?.toast('Nearly ready · the street is loading', 2500);
      // (each floor's light switch by the stairs, docs/den-plan.md Phase 4: its prompt says which way it goes next)
      if (id === 'home:lights') return void toggleHomeLights(walk.position.y);
      if (deeds?.use(id)) return;
      if (id.startsWith('home:')) {
        const p = HOME_PORTALS.find((q) => q.id === id);
        if (!p) return;
        // (waking at home: the ways out wait until the street outside is built, spawn.ts)
        if (HOME_WAITS.includes(id) && !streetUp()) return tycoon?.toast('Nearly ready · the street is loading', 2500);
        // (out of the front or side door: Getting started's first step counts it)
        if (id === 'home:out' || id === 'home:yard') {
          count(game.save(), 'leftHome');
          game.commit();
        }
        return rideTo(p.to, 'home', 'Home', p.arrived);
      }
      // (the Brook & Lantern's bar, pubroom.ts: a round for a few Dorras, pubround.ts, gated as the pub is; a cheer)
      if (id === 'pub:order') {
        const gate = live.place('brook');
        if (!gate.open) return void tycoon?.toast(closedLine('The Brook & Lantern', gate), 3500);
        return void import('./pubround').then(({ orderRound }) => {
          const r = orderRound(game.save());
          if (!r.ok) {
            game.sfx('denied');
            return game.toast(r.why === 'money' ? 'Not enough Dorras' : r.why === 'level' ? 'Level too low' : 'Not now');
          }
          game.commit();
          game.sfx('buy');
          game.toast(r.dorras ? 'The Brook & Lantern · a round in, cheers' : 'The Brook & Lantern · a round on the house', 3000);
          walk.playEmote('cheer');
        });
      }
      if (id === 'lift:up' || id === 'lift:down') return ride(id === 'lift:up');
      // (the Emporium's games, cards and lifts: their chunks fetched on F, and only opened if he's still there when they're
      // in, moments.ts `stayedPut`; come late, they opened wherever he'd gone, or put him back at the cabinet)
      const from = { x: walk.position.x, y: walk.position.y, z: walk.position.z };
      const here = () => walk.active && stayedPut(from, walk.position);
      if (id.startsWith('sky-lift:')) return void loadSkyLift().then((ui) => here() && ui.open(id.slice('sky-lift:'.length)));
      // (the Emporium complex's lifts, complexinside.ts: the same floor picker; its floors' games to come)
      if (id.startsWith('cx-lift:')) return void loadSkyLift().then((ui) => here() && ui.openComplex(id.slice('cx-lift:'.length) as 'main' | 'west' | 'east'));
      // (the Emporium's arcade: a cabinet's game, arcade-ui.ts; gated as the Emporium is. The Brook & Lantern's table
      // and oche play its pool and darts too, `@pub`, gated as the pub is: pubgames.ts, docs/pub-games-plan.md)
      if (id.startsWith('arcade:')) {
        // (a pool table's or a dartboard's prompt says which: `arcade:<game>@<spot>`, poolhall.ts `TABLE_SPOTS`)
        const [game, spot] = id.slice('arcade:'.length).split('@');
        const pub = spot === 'pub';
        const gate = live.place(pub ? 'brook' : 'emporium');
        if (!gate.open) return void tycoon?.toast(closedLine(pub ? 'The Brook & Lantern' : 'The Emporium', gate), 3500);
        return void loadArcade().then((ui) => here() && ui.open(game as ArcadeId, spot));
      }
      // (laser tag's start on the main tower's T5: lasertag-ui.ts; gated as the Emporium is)
      if (id === 'lasertag') {
        const gate = live.place('emporium');
        if (!gate.open) return void tycoon?.toast(closedLine('The Emporium', gate), 3500);
        return void loadTag().then((ui) => here() && ui.open());
      }
      // (the free-run's start on the main tower's T20: freerun-ui.ts; gated as the Emporium is)
      if (id === 'freerun') {
        const gate = live.place('emporium');
        if (!gate.open) return void tycoon?.toast(closedLine('The Emporium', gate), 3500);
        return void loadRun().then((ui) => here() && ui.open());
      }
      // (the top floors, Phase 14: skyfloors.ts; gated as the Emporium is)
      if (id.startsWith('photo:') || id === 'dance' || id.startsWith('juice:')) {
        const gate = live.place('emporium');
        if (!gate.open) return void tycoon?.toast(closedLine('The Emporium', gate), 3500);
        if (id.startsWith('photo:')) return void loadStudio().then((ui) => here() && ui.open(id === 'photo:booth' ? 'booth' : 'studio'));
        // (the club's floor: he dances there, until he moves; a juice bar's juice, on the house: the floors' own chunk)
        return void import('./skyfloors').then(({ danceStand, juiceFor }) => {
          if (!here()) return;
          if (id === 'dance') {
            walk.placeAt(danceStand());
            return walk.playEmote('dance');
          }
          const [, tw, fl] = id.split(':');
          tycoon?.toast(`${juiceFor(tw as 'main' | 'west' | 'east', Number(fl))} · on the house`, 2500);
        });
      }
      if (id.startsWith('cx-soon:')) return void tycoon?.toast(`${cxLifts?.soonName(id.slice('cx-soon:'.length)) ?? 'The Emporium'} · coming soon`, 2500);
      // (Starlight Mall station's glass lift in the Skywalk, malllink.ts: the same floor picker)
      if (id.startsWith('station-lift:')) return void loadSkyLift().then((ui) => ui.openStation());
      if (id === 'mall-lift:up' || id === 'mall-lift:down') {
        const up = id === 'mall-lift:up';
        return rideTo(up ? MALL_LIFT.up : MALL_LIFT.down, 'mall', 'Starlight Mall', up ? 'Starlight Mall · Upper floor' : 'Starlight Mall · Ground floor');
      }
      if (id.startsWith('liberty:')) {
        const [, way, i] = id.split(':');
        const l = LIBERTY_LIFTS[Number(i)];
        return rideTo(way === 'up' ? l.up : l.down, 'liberty', 'Liberty Bridge', way === 'up' ? 'Liberty Bridge · High walkway' : 'Liberty Bridge · Deck');
      }
      if (id.startsWith('cable:')) {
        const shut = live.closed('cablecar');
        if (shut) return tycoon?.toast(shut, 3500);
        return void loadCable()
          .then((ui) => ui.open(id.slice(6)))
          .catch(() => game.toast('Cable car not running · try again'));
      }
      if (id.startsWith('mono:')) {
        const shut = live.closed('monorail');
        if (shut) return tycoon?.toast(shut, 3500);
        return void loadMono()
          .then((ui) => ui.open(id.slice(5)))
          .catch(() => game.toast('Monorail not running · try again'));
      }
      if (id.startsWith('tube:')) {
        // (the raised metro's and the tube's one switch, live.ts)
        const shut = live.closed('metro');
        if (shut) return tycoon?.toast(shut, 3500);
        return void loadTubeUI()
          .then((ui) => ui.open('tube', id.slice(5)))
          .catch(() => game.toast('Tube not running · try again'));
      }
      if (id.startsWith('riverbus:')) {
        const shut = live.closed('riverbus');
        if (shut) return tycoon?.toast(shut, 3500);
        return void loadRiverBus()
          .then((ui) => ui.open(id.slice(9)))
          .catch(() => game.toast('River bus not running · try again'));
      }
      if (!id.startsWith('metro:')) return tycoon?.openCard(id as 'stall');
      const shut = live.closed('metro');
      if (shut) return tycoon?.toast(shut, 3500);
      // (the card for both lines, tube-ui.ts: the metro's own if it won't load)
      void loadTubeUI()
        .then((ui) => ui.open('metro', id.slice(6)))
        .catch(() => loadMetroUI().then((ui) => ui.open(id.slice(6))));
    },
    game,
    kartPark,
    raceConditions: (() => {
      // The visitor's own time and weather, kept while a race's conditions are on the sky
      let own: { time: TimeMode; weather: WeatherMode } | null = null;
      return (cond: 'day' | 'night' | 'rain' | null) => {
        if (cond) {
          own ??= { time: sky.time, weather: sky.weather };
          sky.setTime(cond === 'night' ? 'night' : 'day');
          sky.setWeather(cond === 'rain' ? 'rain' : 'clear');
        } else if (own) {
          sky.setTime(own.time);
          sky.setWeather(own.weather);
          own = null;
        }
        dirty = true;
      };
    })(),
    airTraffic: airport.traffic,
    aero: (...a) => sound.aero(...a),
    fightClub,
    // The first bout's scene (docs/film-plan.md Phase 9)
    cutScene: (foe) => (cuts.due('fight') ? cuts.play('fight', { foe, style: game.save().fight.style }) : null),
    // The world map at the wheel (the gamepad's View; travel is made below, before anything can ask)
    worldMap: () => travel.toggle(),
    skipRide: () => void (taxis?.skip() || metroUI?.skip() || tubeUI?.skip() || riverBusUI?.skip() || monoUI?.skip()),
    mapOpen: () => travel.isOpen,
    reduced,
    low: tier === 'low',
  });
  /* ---------- The economy: Dorras, your stall and units, the Workshop, the market hall ---------- */
  tycoon = createTycoonUI(root, {
    hub,
    walker: () => (walking && !walk.driving && !walk.flying ? { x: walk.position.x, z: walk.position.z } : null),
    car: () => {
      const c = walk.car;
      return c ? { ...c, name: CARS[c.model as keyof typeof CARS]?.name ?? 'Your car' } : null;
    },
    openMarket: () => open('emporium'),
    carry: (dir, at, done) => walking && walk.carry(dir, at, done),
    stock: (s) => {
      market.show(s.stall.slots, s.stall.level);
      units.show(s);
      bigLots.show(s);
      corners.show(s);
      showNight(s);
      setDeckLook(deckLook(s));
      beacons.show(s.contracts.map((c) => destAt(c.to)));
      beacons.guide(guideAt(s));
      dirty = true;
    },
    opened() {
      if (walking) walk.releaseMouse();
      // One card at a time: the stall's card and a building's panel
      close();
    },
    sfx: (kind, gain) => sound.sfx(kind, gain),
    guideGo: (g) => ('open' in g.go ? open(g.go.open) : startWalking(g.go.walk)),
  });
  // A chunk that fails to fetch says so here (lazy.ts)
  setLazyToast((text, ms) => tycoon?.toast(text, ms));

  /* ---------- The hub (hub.ts, the menu plan's Phase 2): the pause screen ---------- */
  if (hub) {
    hub.hooks.opened = () => {
      // One card at a time: a place's panel closes; walking, Degen stands still and the mouse is freed
      close();
      if (walking) walk.pause();
    };
    hub.hooks.closed = () => {
      root.classList.remove('is-stall');
      if (walking) canvas.focus({ preventScroll: true });
      dirty = true;
    };
    // The Bag tab: what he carries, a row each, Use on a snack or a boost (inventory-ui.ts's chunk, fetched the first time
    // the tab shows)
    const bagGrid = root.querySelector<HTMLElement>('[data-hub-bag-grid]');
    const bagMod = lazy(() => import('./inventory-ui'), 'your bag');
    let bag: { paint(): void } | null = null;
    const paintBag = () =>
      bagGrid &&
      void bagMod().then((m) => {
        bag ??= m.hubBag(bagGrid, { save: () => game.save(), may: (id) => walk.combat.canTake(id), walking: () => walking, use: (id) => walk.useItem(id), open });
        if (hub.tab === 'bag') bag.paint();
      });
    hub.hooks.tab = (id) => {
      root.classList.toggle('is-stall', id === 'business');
      if (id === 'business') tycoon!.paint();
      if (id === 'bag') paintBag();
    };
    root.querySelector('[data-hub-leave]')?.addEventListener('click', () => stopWalking());
  }

  // The Profile panel (wardrobe, finish, rank) works offline; multiplayer only when the site has a game server
  let wantLook: Outfit | null = null;
  const profileUI = createProfileUI(root, {
    // (a character's head, docs/characters-plan.md: its chunk first, so he doesn't come up as Degen and change; Degen if
    // it won't load)
    setLook: (o) => {
      wantLook = o;
      if (headsReady(o)) return walk.setLook(o);
      const then = () => void (wantLook === o && walk.setLook(o));
      loadHeads().then(then, then);
    },
    onLifetime: (fn) => walk.combat.onLifetime(fn),
    openFitting: () => open('shop', true),
    // (the character screen comes in its own chunk the first time it's opened: lazy())
    openChar: () => void loadChar().then((c) => c.open()).catch(() => {}),
  });
  // His wardrobe at home shows his look, his top face out at the front of the rails (garments.ts, home3d.ts,
  // docs/house-detail-plan.md Phase 1)
  LOOK_FEED.set(profileUI.look);
  profileUI.onChange(() => LOOK_FEED.set(profileUI.look));
  // The kart park's trophy cabinet shows the cups you've won (kartpark3d.ts; a race updates it as it pays)
  kartPark.trophies(game.save().karts.trophies);
  const loadChar = lazy(
    () =>
      import('./charscreen').then(({ createCharScreen }) =>
        createCharScreen({
          root,
          look: () => profileUI.look,
          onChange: (fn) => profileUI.onChange(fn),
          openFitting: () => open('shop', true),
          reduced,
          low: tier === 'low',
        })
      ),
    'the character screen'
  );
  loadFitting = lazy(
    () =>
      import('./fitting').then(({ createFitting }) =>
      (fitting = createFitting({
        look: () => profileUI.look,
        apply: (l) => profileUI.wear(l),
        onChange: (fn) => profileUI.onChange(fn),
        reduced,
        low: tier === 'low',
      }))
    ),
    'the fitting room'
  );
  // (multiplayer, the homes a deed opens and the wallet card, plugged into the city: netparts.ts)
  const joined = net?.plugIn({
    scene,
    camera,
    low: tier === 'low',
    sfx: (kind, gain, from) => sound.sfx(kind, gain, from),
    walk,
    profile: profileUI,
    walking: () => walking,
    shut: () => live.closed('deeds'),
    toast: game.toast,
    denied: () => sound.sfx('denied'),
    go: (to, arrived) => rideTo(to, null, '', arrived, 'houseDoor'),
  });
  const mp = joined?.mp;
  deeds = joined?.deeds ?? null;
  const accountUI = net && wallet?.ui;
  const walkBtn = root.querySelector<HTMLButtonElement>('[data-walk-toggle]')!;
  /** Came in by Multiplayer: no City view to go back to, and first person to start with (the owner's call, 2026-12-28) */
  let multi = false;
  let beforeWalk: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
  function startWalking(spawn?: { x: number; z: number; yaw: number; y?: number }, seat?: { x: number; z: number; ry: number; h: number; back?: number; stand?: { x: number; z: number } }) {
    if (walking) return;
    // (Degen's flat's door opens once it's his: the save's, docs/brutalist-plan.md Phase 7a)
    setFlatOpen(!!tycoon?.save.flat);
    // (unless the owner has closed it for now: live settings)
    const shut = live.closed('walk');
    if (shut) return tycoon?.toast(shut, 3500);
    close();
    hub?.close();
    setHover(null);
    beforeWalk = { pos: camera.position.clone(), target: controls.target.clone() };
    flight = null;
    controls.enabled = false;
    walking = true;
    walker.on = true;
    walk.enter(spawn, seat, multi);
    works.want(walk.position.x, walk.position.z, 70);
    mp?.walkChanged(true);
    // The site header steps aside so the city and its mode header fill the screen (city.css)
    document.body.classList.add('is-walking');
    walkBtn.setAttribute('aria-pressed', 'true');
    root.classList.add('has-moved');
    canvas.focus({ preventScroll: true });
  }
  function stopWalking(flyBack = true) {
    if (!walking || multi) return;
    walking = false;
    walker.on = false;
    walk.exit();
    hub?.close();
    taxis?.reset();
    metroUI?.close();
    tubeUI?.close();
    riverBusUI?.close();
    monoUI?.close();
    skyLiftUI?.close();
    studioUI?.close();
    stashUI?.close();
    flatUI?.close();
    mp?.walkChanged(false);
    document.body.classList.remove('is-walking');
    close();
    controls.enabled = true;
    walkBtn.setAttribute('aria-pressed', 'false');
    if (beforeWalk && flyBack) {
      controls.target.copy(walk.position);
      flyTo(beforeWalk.pos, beforeWalk.target, 1.4);
    }
    beforeWalk = null;
  }
  // Walking starts at home, on Degen's front path in the Ends (home.ts, the owner's call), but a new player's very
  // first walk, which starts downtown by the Emporium as it always did. `?spawn=x,z` in the address still says
  // otherwise (walk.ts reads it when no spot is given)
  walkBtn.addEventListener('click', () => startWalking(new URLSearchParams(location.search).has('spawn') ? undefined : HOME_SPAWN));
  walkBtn.hidden = false;
  // The mode header's City button: back to the city view from walking
  // (its words are screen readers' now: what they told everyone else comes as a toast, docs/header-plan.md)
  const head = createCityHead(root, { toast: (text, ms) => tycoon && game.toast(text, ms) });
  head.city.addEventListener('click', () => {
    if (walking) stopWalking();
  });
  head.city.hidden = false;
  root.querySelector('[data-walk-exit]')?.addEventListener('click', () => stopWalking());

  // Esc closes an open drop-open menu (the emotes) before it closes
  // a panel or leaves a mode
  const closePop = () => {
    // (not the emotes in the hub's Online tab on a phone: open there for good, hub.ts)
    const open = root.querySelector<HTMLDetailsElement>('[data-pop][open]:not([data-hub-emotes] *)');
    if (!open) return false;
    open.open = false;
    open.querySelector('summary')?.focus({ preventScroll: true });
    return true;
  };
  // On the document, not the city: re-rendered panels drop focus back to <body>
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && accountUI?.close()) return;
    if (root.dataset.view !== '3d') return;
    if (accountUI?.isOpen) return;
    // The hub (hub.ts): Esc closes it (from outside it too: its own keys take Esc inside it)
    if (e.key === 'Escape' && hub?.close()) return;
    // The world map: M opens it walking (no panel or menu open) or in City view, M or Esc closes it
    // (and at the wheel: keymap.ts's M is the map in every mode that has it)
    // (a panel actually on screen: your business card lives in the hub, un-hidden, while the hub's shut)
    const shown = [...root.querySelectorAll<HTMLElement>('.shop:not([hidden]), .mk:not([hidden]), [data-char]:not([hidden])')].some((el) => el.getClientRects().length > 0);
    if (travel.key(e, walking ? !active && (walk.onFoot || walk.atWheel) && !shown : true)) return;
    if (walking) {
      if (e.key === 'Escape') {
        if (story?.close() || stashUI?.close() || flatUI?.close() || walk.closeCard() || taxis?.skip() || metroUI?.skip() || metroUI?.close() || tubeUI?.skip() || tubeUI?.close() || riverBusUI?.skip() || riverBusUI?.close() || monoUI?.skip() || monoUI?.close() || cableUI?.skip() || cableUI?.close() || skyLiftUI?.close() || walk.closeShop() || walk.releaseMouse() || closePop()) return;
        // (nothing else open: the hub, the pause screen; its "Back to City view" leaves walk mode)
        active ? close() : hub ? hub.show() : stopWalking();
      }
      else if (!active) walk.onKey(e, true);
      return;
    }
    if (e.key === 'Escape' && closePop()) return;
    // (a panel closes first; with nothing open, the hub)
    if (e.key === 'Escape') active ? close() : hub?.show();
  });
  document.addEventListener('keyup', (e) => walking && walk.onKey(e, false));
  /* ---------- The free camera (freecam.ts): WASD flies City view's camera where it looks, the right button looks round ---------- */
  // What it bumps into (freecollide.ts, the walk camera's solids): its own chunk, loaded once the city is up
  let camSolids: typeof import('./freecollide') | null = null;
  const camFrom = new THREE.Vector3();
  const camTargetFrom = new THREE.Vector3();
  const flyKeys = noKeys();
  let flyVel: V3 = [0, 0, 0];
  const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  /** City view with nothing over it: no panel, menu, map or start menu, not walking */
  const flyable = () => root.dataset.view === '3d' && !walking && !active && !hub?.open && !travel.isOpen && !startUp() && !accountUI?.isOpen;
  const stopFlying = () => {
    Object.assign(flyKeys, noKeys());
    flyVel = [0, 0, 0];
  };
  document.addEventListener('keydown', (e) => {
    const dir = keyDir(e.code);
    if (!dir || e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || !flyable()) return;
    // (Space on a focused button presses it)
    if (e.code === 'Space' && e.target instanceof HTMLElement && e.target.closest('button, a, summary, [role="button"]')) return;
    flyKeys[dir] = true;
    if (dir !== 'fast') {
      e.preventDefault();
      // (a fly-in to a place gives the camera back)
      if (flight) {
        flight = null;
        controls.enabled = true;
      }
    }
  });
  document.addEventListener('keyup', (e) => {
    const dir = keyDir(e.code);
    if (dir) flyKeys[dir] = false;
  });
  addEventListener('blur', stopFlying);
  const flyLook = new THREE.Vector3();
  const flyMove = new THREE.Vector3();
  /** One frame of flying: true when the camera moved */
  function flyStep(dt: number) {
    if (!flyable()) {
      if (anyHeld(flyKeys) || flyVel.some((v) => v)) stopFlying();
      return false;
    }
    camera.getWorldDirection(flyLook);
    // (Settings > Camera > Fly speed scales it)
    const [wx, wy, wz] = wish(flyKeys, [flyLook.x, flyLook.y, flyLook.z], camera.position.y);
    // (and director's mode's own speed: director.ts)
    const k = flyScale(settings()) * (film?.flySpeed ?? 1);
    flyVel = easeVel(flyVel, [wx * k, wy * k, wz * k], dt, reduced);
    if (!flyVel.some((v) => v)) return false;
    const p = camera.position;
    const from: V3 = [p.x, p.y, p.z];
    // (the buildings stop it, sliding along their faces, once their chunk has come: freecollide.ts)
    const want = clampCam([p.x + flyVel[0] * dt, p.y + flyVel[1] * dt, p.z + flyVel[2] * dt], 0);
    const to = camSolids ? camSolids.bump(from, want) : want;
    const [x, y, z] = clampCam(to, groundUnder(to[0], to[2]));
    flyMove.set(x - p.x, y - p.y, z - p.z);
    p.add(flyMove);
    controls.target.add(flyMove);
    keepPivot();
    touched();
    return true;
  }
  /** The orbit's pivot (the target) kept inside the wall, along the look */
  function keepPivot() {
    const p = camera.position;
    flyLook.subVectors(controls.target, p);
    const d = flyLook.length();
    if (d < 1e-6) return;
    flyLook.divideScalar(d);
    const r = reach([p.x, p.y, p.z], [flyLook.x, flyLook.y, flyLook.z], d);
    if (r < d - 1e-6) controls.target.copy(p).addScaledVector(flyLook, r);
  }
  // Mouse look: the right button held turns the camera where it stands (its pivot kept as far ahead)
  let lookDrag: number | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 2 || e.pointerType !== 'mouse' || !flyable() || flight) return;
    lookDrag = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookDrag || !flyable()) return;
    const p = camera.position;
    flyLook.subVectors(controls.target, p);
    const d = flyLook.length() || 1;
    // (Settings > Camera's look speed and invert, as on foot)
    const look = settings();
    const [lx, ly, lz] = turn([flyLook.x / d, flyLook.y / d, flyLook.z / d], e.movementX * look.sens, e.movementY * look.sens * (look.invert ? -1 : 1));
    controls.target.set(p.x + lx * d, p.y + ly * d, p.z + lz * d);
    keepPivot();
    camera.lookAt(controls.target);
    dirty = true;
  });
  const endLook = (e: PointerEvent) => {
    if (e.pointerId !== lookDrag) return;
    lookDrag = null;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  };
  canvas.addEventListener('pointerup', endLook);
  canvas.addEventListener('pointercancel', endLook);
  let down: { x: number; y: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY };
    if (flight && !walking) {
      flight = null;
      controls.enabled = true;
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved > 6 || walking) return;
    const s = pickAt(e.clientX, e.clientY);
    if (s) open(s.id);
    else if (active) close();
  });
  let hoverQueued = false;
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons || hoverQueued) return;
    hoverQueued = true;
    requestAnimationFrame(() => {
      hoverQueued = false;
      setHover(walking ? null : pickAt(e.clientX, e.clientY));
    });
  });
  canvas.addEventListener('pointerleave', () => setHover(null));
  controls.addEventListener('change', () => (dirty = true));
  controls.addEventListener('start', () => root.classList.add('has-moved'));

  pins.forEach((el, id) => {
    el.addEventListener('click', () => open(id));
    el.addEventListener('pointerenter', () => setHover(spots.find((s) => s.id === id) ?? null));
    el.addEventListener('pointerleave', () => setHover(null));
  });
  // The directory opens the same panels while the 3D city is up
  root.querySelectorAll<HTMLAnchorElement>('[data-dir-spot]').forEach((a) =>
    a.addEventListener('click', (e) => {
      if (root.dataset.view !== '3d') return;
      e.preventDefault();
      open(a.dataset.dirSpot!);
    })
  );

  /* ---------- Getting about (growth plan Phase 8): the world map, waypoints, fast travel, taxis, the metro ---------- */
  const travel = createTravelUI({
    root,
    camera,
    walk,
    game,
    reduced,
    walking: () => walking,
    target: () => controls.target,
    beam: (at) => {
      beacons.waypoint(at);
      dirty = true;
    },
    open: (id) => open(id),
    startWalking: (at) => startWalking(at),
    want: (x, z, r) => works.want(x, z, r),
    taxi: (p) =>
      void loadTaxis()
        .then((t) => t.call(p))
        .catch(() => game.toast('No taxis · try again')),
    riding: () => walk.riding,
  });
  // The hub's Map tab (docs/header-plan.md, hubtabs-ui.ts): the world map's own actions, by a place's spot
  {
    const placeOf = (spot: string) => PLACES.find((p) => p.spot === spot);
    const m = travel.deps;
    hubHooks.map = {
      state: () => m.state(),
      visited: () => m.visited(),
      here: () => (walking ? walk.position : controls.target),
      go(spot, act) {
        const p = placeOf(spot);
        if (!p) return;
        if (act === 'view') m.openSpot(spot);
        else if (act === 'walk') m.walkHere(p);
        else if (act === 'travel') m.travel(p);
        else if (act === 'taxi') m.taxi(p);
        else this.pin(p.at, placeName(root, p).name);
      },
      pin(at, name) {
        m.setWaypoint(at, name);
        game.toast(`Waypoint · ${name}`);
      },
    };
  }
  // The taxis (taxi.ts): loaded the first time one's called (the world map's Taxi here)
  let taxis: ReturnType<typeof createTaxis> | null = null;
  const loadTaxis = lazy(
    () =>
      import('./taxi').then(({ createTaxis }) =>
      (taxis = createTaxis(root, {
    scene,
    camera,
    reduced,
    you: () => walk.position,
    free: () => walking && walk.onFoot,
    setRide: (r) => walk.setRide(r),
    arrive: (p, at) => {
      works.want(p.at.x, p.at.z, 70);
      walk.placeAt(at ?? p.at);
    },
    waypoint: (p) => travel.setWaypoint(p.at, placeName(root, p).name),
    approach: (at, go) => walk.boardAt(at, go),
    want: (x, z, r) => works.want(x, z, r),
    name: (p) => placeName(root, p).name,
    toast: (text) => game.toast(text),
    sfx: (kind) => sound.sfx(kind),
  }))
    ),
    'the taxis'
  );
  // The raised metro's rides (metro-ui.ts): loaded the first time a station's card opens (the card for both lines is
  // tube-ui.ts's) or a trip rides it
  const loadMetroUI = lazy(
    () =>
      import('./metro-ui').then(({ createMetroUI }) =>
      (metroUI = createMetroUI(root, {
    metro,
    camera,
    reduced,
    free: () => walking && walk.onFoot,
    setRide: (r) => walk.setRide(r),
    arrive: (id) => {
      const p = PLACES.find((o) => o.id === `metro-${id}`)!;
      works.want(p.at.x, p.at.z, 70);
      walk.placeAt(p.at);
    },
    want: (x, z, r) => works.want(x, z, r),
    toast: (text) => game.toast(text),
    sfx: (kind) => sound.sfx(kind),
    opened: () => {
      walk.releaseMouse();
      close();
      tycoon?.closeCard();
      tubeUI?.close();
      riverBusUI?.close();
      monoUI?.close();
      skyLiftUI?.close();
    },
  }))
    ),
    'the metro'
  );

  /* ---------- Controls: time, weather, sound (Settings) ---------- */
  const sound = createSound();
  lifeSfx = (k, g) => sound.sfx(k, g);
  // The sound by district (ambience.ts): fetched after the boot (docs/south-plan.md 6a; nothing's heard till Sound is
  // on), the sound left alone till it's in
  let ambienceAt: typeof AmbienceAt | null = null;
  void import('./ambience').then((m) => (ambienceAt = m.ambienceAt)).catch(() => {});
  let amb: Ambience | null = null;
  let ambT = 0;
  // Settings (docs/settings-plan.md, the record in settings-store.ts): Game's time, sky and labels, Sound's volume
  // (Graphics' resolution and bloom are the step-down's, below; shadows and the frame rate the frame's; Quality waits
  // for a reload)
  sky.setTime(settings().time);
  sky.setWeather(settings().sky);
  const showLabels = (on: boolean) => {
    pinsOn = on;
    root.classList.toggle('has-pins', on);
    // (hidden, the labels measure nothing: measured again once they show)
    if (on) measurePins();
    dirty = true;
  };
  sound.setVolume(masterGain(settings()));
  onSettings((s, keys) => {
    if (keys.includes('time')) sky.setTime(s.time);
    if (keys.includes('sky')) sky.setWeather(s.sky);
    if (keys.includes('labels')) showLabels(s.labels);
    if (keys.includes('volume')) sound.setVolume(masterGain(s));
    dirty = true;
  });
  // Sound: never on by itself (it waits for the visitor, or in Multiplayer for Play: `wake()`); turned on before the city was up, it's on now
  actions.sound = {
    on: () => sound.on,
    set: async (on: boolean) => {
      if (sound.on !== on) await sound.toggle();
      acted();
    },
  };
  if (actions.soundWanted && !sound.on) void sound.toggle().then(acted);
  actions.soundWanted = false;

  /* ---------- Loop ---------- */
  const timer = new THREE.Timer();
  timer.connect(document);
  const env: Env = { t: 0, dt: 0, night: 1, rain: 0, day: 0, hour: 12 };
  let running = true;
  let frames = 0;
  /** When a still city's ticks run (stillticks.ts) */
  const stillTicks = createStillTicks();
  // Phones run the city at a steady 30fps while nobody is touching it, and at
  // full rate during a drag, a pinch or a fly-in, so moving still feels smooth
  const idleFps = tier === 'low' ? 30 : 0;
  let lastT = 0;
  // Exactly one loop. A hidden tab holds back the frame that was already asked
  // for; without cancelling it, coming back would start a second loop beside it
  // (and each trip away another), each drawing the whole city.
  let raf = 0;
  // (the frame's CPU by part: `part(k)` adds the time since the last mark to `k`)
  const parts = { before: 0, sky: 0, works: 0, tiles: 0, lods: 0, ticks: 0, render: 0, between: 0 };
  let partAt = 0;
  const part = (k: keyof typeof parts) => {
    const now = performance.now();
    parts[k] += now - partAt;
    partAt = now;
  };
  const loop = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  };
  // The GPU's context lost (a phone out of graphics memory, a driver reset): the loop and the sound stop and the
  // page says so with a Reload, instead of going black with no message (polish plan Phase 4)
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    running = false;
    // Kept, so the next start is a tier lower (gputier.ts, for LOST_DAYS)
    try {
      localStorage.setItem(GPU_KEY, JSON.stringify({ tier, at: Date.now() } satisfies Lost));
    } catch {
      /* not kept */
    }
    cancelAnimationFrame(raf);
    if (sound.on) sound.toggle();
    root.dataset.view = 'none';
    const card = root.querySelector<HTMLElement>('[data-no3d]');
    if (!card) return;
    card.hidden = false;
    const text = card.querySelector<HTMLElement>('.city-no3d-text');
    if (text) text.textContent = "The city's 3D graphics stopped.";
    const note = card.querySelector<HTMLElement>('.city-no3d-note');
    if (note) note.textContent = 'The device ran out of graphics memory, or its driver reset. Your save is kept.';
    const reload = card.querySelector<HTMLElement>('[data-no3d-reload]');
    if (reload) reload.hidden = false;
  });
  // The GPU came back (the stability plan's Phase 6.2): the city reloads itself, the save kept and the tier a step
  // lower, instead of waiting on Reload. Once a minute at most (gputier.ts); where the tab can't note it, Reload it is.
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    try {
      if (!reloadOnRestore(sessionStorage.getItem(RELOAD_KEY), Date.now())) return;
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    } catch {
      return;
    }
    location.reload();
  });
  // Fast screens (120 / 144 Hz) draw every other refresh: a steady 60-72fps
  // rather than an uneven, hotter 120. The refresh rate is read from the
  // browser's own frame timing, which doesn't depend on how long we take.
  let refresh = 1 / 60;
  let lastRaf = 0;
  let tickN = 0;
  // ?fps in the address: a small readout for checking performance on real devices
  // (frames a second, the slowest frame, draw calls and triangles per frame, the
  // shadow map's share, memory, how long the boot took). ?bench runs the benchmark (bench.ts)
  const query = new URLSearchParams(location.search);
  // (director's mode is shut on the public site, directorgate.ts: the game as ever)
  if (query.has('director') && !directorOpen(location.hostname)) query.delete('director');
  // (the benchmark is a chunk of its own, loaded only when asked for; it starts once every site is built)
  let bench: Bench | null = null;
  if (query.has('bench'))
    void Promise.all([import('./bench'), import('./perf')]).then(([{ createBench }, { bootTimes, targetMemory }]) => {
      bench = createBench({ host, scene, tier, pixelRatio: () => renderer.getPixelRatio(), targets: () => targetMemory(post.targets(), scene), home, conditions: benchSky, boot: () => bootTimes(bootAt, works.stats().bootMs), textures: texSources, extra: [] }, query.get('bench') === 'night');
    });
  // ?shots: the blending plan's review shots (shots.ts, docs/blend-plan.md), a chunk of its own too
  let shots: Shots | null = null;
  if (query.has('shots'))
    void import('./shots').then(({ createShots }) => {
      shots = createShots(
        {
          root,
          conditions: benchSky,
          built: () => !works.stats().waiting && !districts.pending(),
          want: (cam) => works.wantView(planesOf(cam), Q.far, cam.position.x, cam.position.y, cam.position.z),
        },
        query.get('shots') === 'night'
      );
    });
  // ?film=<id>: the director plays a film over the city (director.ts, docs/film-plan.md), a chunk of its own too
  let film: Director | null = null;
  const filmDeps = (): DirectorDeps => ({
    root,
    host,
    scene,
    conditions: benchSky,
    sky: (time, rain) => {
      sky.setTime(time);
      sky.setWeather(rain ? 'rain' : 'clear');
      sky.snap();
      snapLamps();
    },
    built: () => !works.stats().waiting && !districts.pending(),
    want: (cam) => works.wantView(planesOf(cam), Q.far, cam.position.x, cam.position.y, cam.position.z),
    near: (x, y, z) => Math.min(cityNear(y - groundUnder(x, z), FLY.floor), camSolids ? nearFor(camSolids.gap([x, y, z]), false) : Infinity),
    cars: () => bodies.cars,
    boats: () => bodies.boats,
  });
  const builtAt = (s: { x: number; z: number; r: number }) => !dueDistricts(LAZY_DISTRICTS, districts.loaded(), [s.x, s.z], s.r).length && !works.waitingNear(s.x, s.z, s.r);
  /* ---------- The cut scenes in play (docs/film-plan.md Phase 9: cutscenes.ts, scenes.ts) ---------- */
  const SCENELESS = ['film', 'director', 'bench', 'shots', 'spawn'].some((q) => query.has(q)) && !query.has('scenes');
  const cuts = createCutscenes({
    reduced,
    tall: () => host.clientHeight > host.clientWidth * 1.1,
    off: () => SCENELESS || !!live.closed('scenes') || !!onlineSwitch?.on,
    look: () => profileUI.look,
    want: (s) => {
      for (const id of dueDistricts(LAZY_DISTRICTS, districts.loaded(), [s.x, s.z], s.r)) void districts.load(id);
      works.want(s.x, s.z, s.r);
    },
    built: (s) => builtAt(s),
    deps: (spots) => {
      // (your own sky, but where a scene has the dawn or the dusk; back at once after it, under the black)
      let own: { time: TimeMode; weather: WeatherMode } | null = null;
      const back = () => {
        if (!own) return;
        sky.setTime(own.time);
        sky.setWeather(own.weather);
        sky.snap();
        snapLamps();
      };
      return {
        ...filmDeps(),
        conditions: () => back,
        sky: (time) => {
          if (time !== 'dawn' && time !== 'dusk') return;
          own ??= { time: sky.time, weather: sky.weather };
          sky.setTime(time);
          sky.setWeather('clear');
          sky.snap();
          snapLamps();
        },
        built: () => spots.every(builtAt),
      };
    },
    use: (d) => (film = d),
    sound,
    setSound: async (on) => {
      await actions.sound?.set(on);
    },
    stage: (on) => walking && walk.onFoot && walk.stage(on),
    changed: acted,
  });
  actions.scenes = {
    seen: cuts.seen,
    ready: () => !startUp() && root.dataset.view === '3d',
    play: (id) => {
      const shut = live.closed('scenes');
      if (shut) return game.toast(shut, 3500);
      if (onlineSwitch?.on) return game.toast('Not in multiplayer', 2500);
      if (walking && !walk.onFoot) return game.toast('On foot only', 2500);
      if (cuts.busy) return;
      close();
      hub?.close();
      void cuts.play(id, { replay: true }).then((ok) => ok || game.toast('Scene stuck · try again', 3000));
    },
  };
  // (?film=scene-<id>: one of the cut scenes, as a film, to record; `&tall` as a phone upright has it)
  const cutId = SCENES.find((s) => `scene-${s.id}` === query.get('film'))?.id;
  if (query.has('film'))
    void Promise.all([import('./director'), cutId ? import('./scenefilms') : null]).then(([{ createDirector }, m]) => (film = createDirector(filmDeps(), m && cutId ? m.sceneFilm(cutId, { look: profileUI.look, tall: query.has('tall') }) : (query.get('film') ?? ''), { rec: query.has('rec') })));
  // ?director: director's mode, films made in the city with the free camera (directorui.ts), its own chunk
  else if (query.has('director'))
    void import('./directorui').then(({ createDirectorUI }) => createDirectorUI({
        ...filmDeps(),
        camera,
        target: controls.target,
        canvas,
        ground: groundUnder,
        solid: (p) => !!camSolids && camSolids.gap(p, 0.01) === 0,
        // (an export's: its own size at one pixel a pixel, at full quality, held there; null: the page's again)
        frameSize: (size) => {
          fixedSize = size;
          renderer.setPixelRatio(size ? 1 : pixelRatio(devicePixelRatio, Q.dpr, settings(), lowered.pixels));
          post.bloom.enabled = settings().bloom && (!!size || !lowered.bloom);
          resize();
        },
        use: (d) => (film = d),
      })
    );
  const statsEl = query.has('fps') || query.has('bench') ? document.createElement('pre') : null;
  // (the readout's text and the memory measures are chunks of their own too, loaded only with it: readout.ts, perf.ts)
  let readout: typeof import('./readout') | null = null;
  if (statsEl) {
    // (where the memory is and what a frame draws, for the console: __mem(), __draws())
    void import('./perf').then((m) =>
      m.consoleTools(scene, camera, renderer, post, Q, () => ({ freedNear: freedNear(), works: works.stats(), tier, tiles: tiled.bytesBy(), clamped: PACKED.clamped, textureSources: texSources() }))
    );
    void import('./readout').then((m) => (readout = m));
  }
  const stat = { frames: 0, draws: 0, tris: 0, shadowDraws: 0, shadowTris: 0, worst: 0, last: 0, since: performance.now(), memAt: 0, mem: '' };
  // The benchmark's sky: clear day or night, then the visitor's own back
  function benchSky(night: boolean) {
    const own = { time: sky.time, weather: sky.weather };
    sky.setTime(night ? 'night' : 'day');
    sky.setWeather('clear');
    return () => {
      sky.setTime(own.time);
      sky.setWeather(own.weather);
    };
  }
  if (statsEl) {
    // For the headless checks (scratch scripts): the scene, renderer and camera on the page; opening a place, building what waits round a spot,
    // and walking in somewhere without a click through the city
    (window as unknown as { __city?: unknown }).__city = { scene, renderer, camera, controls, traffic: bodies, view: CROWD_VIEW, open, startWalking, walk, sky, works, mp, tag: () => tagUI, run: () => runUI };
    statsEl.className = 'city-stats';
    statsEl.setAttribute('aria-hidden', 'true');
    host.append(statsEl);
    renderer.info.autoReset = false;
  }
  // Nothing to draw while the city is scrolled out of view
  let onScreen = true;
  new IntersectionObserver(([e]) => (onScreen = e.isIntersecting)).observe(host);
  let lastInput = -10;
  const touched = () => (lastInput = timer.getElapsed());
  canvas.addEventListener('pointerdown', touched);
  canvas.addEventListener('pointermove', touched);
  canvas.addEventListener('wheel', touched, { passive: true });
  // Too slow? Step quality down in stages, checking again after each
  let windowFrames = 0;
  let windowSlow = 0;
  const pinPos = new THREE.Vector3();
  const pinState: { id: string; el: HTMLElement; x: number; y: number; scale: number; rank: number }[] = [];
  /** Which pins are on screen (their visibility is written only when it changes) */
  const pinShown = new Map<string, boolean>();
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  // Label sizes, measured once fonts are in and again on resize
  const pinSize = new Map<string, [number, number]>();
  const measurePins = () =>
    pins.forEach((el, id) => {
      const card = el.firstElementChild as HTMLElement;
      pinSize.set(id, [card.offsetWidth, card.offsetHeight]);
    });
  measurePins();
  new ResizeObserver(measurePins).observe(host);
  // The city's own buttons and cards: a label under one folds to a dot, so the
  // City / Walk switch never sits on top of a building's name. Re-read a few
  // times a second (they open, close and move with the layout)
  // The header, its open drop-downs (settings, menu), the welcome card, the guide, the kart, flight, drive and fight HUDs,
  // the toasts while they're up and the draft tag
  const chrome = [...root.querySelectorAll<HTMLElement>('.city-head, [data-hub], .city-banner, .city-card, .city-guide, .ctrl-card, .kart-hud, .fly-hud, .drive-hud, .fight-demo, [data-fight-hud], .wm-compass, .hotbar, .boosts, .city-toast, .street-line, .city-draft-tag')];
  const chromeRects: { x: number; y: number; w: number; h: number }[] = [];
  const readChrome = () => {
    const o = host.getBoundingClientRect();
    chromeRects.length = 0;
    for (const el of chrome) {
      // (a toast keeps its place while it's faded out: only one showing counts)
      if (el.classList.contains('city-toast') && !el.classList.contains('is-on')) continue;
      const r = el.getBoundingClientRect();
      if (r.width && r.height && el.offsetParent) chromeRects.push({ x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height });
    }
  };

  const viewProj = new THREE.Matrix4();
  const look = new THREE.Vector3();
  /** Where the City view looks on the ground (the sites there are built first) */
  const viewSpot: [number, number] = [0, 0];
  /** Where he'll wake, while the title screen's still up: the city builds round it first (`makeReady()`) */
  let aheadAt: readonly [number, number] | null = null;
  let streetFirst = false;
  /** When a cut scene's held still was last drawn (reduced motion) */
  let stillAt = -1;
  /** When the city was last drawn behind the start menu */
  let coveredAt = -Infinity;
  /** How often it's drawn there while his house is being made ready (s): the City view behind the title is nobody's first sight then, and its frames are the house's time */
  const COVERED_AHEAD = 5;
  /** When the benchmark's wait last drew the city (it draws every `BENCH_WAIT_DRAW` seconds while it waits) */
  let benchDrawnAt = 0;
  const BENCH_WAIT_DRAW = 10;
  /**
   * What was built shows: under reduced motion the city is only drawn again when something changes, so new pieces
   * ask for a frame (at most once a second: building goes on between)
   */
  let builtDrawn = 0;
  const builtShows = () => {
    const now = performance.now();
    if (now - builtDrawn < 1000) return;
    builtDrawn = now;
    dirty = true;
    // (what's just been built casts too: the fixed shadow map is drawn again)
    sky.invalidateShadows();
  };
  /** A frame that draws nothing (a high refresh rate's in-between frames, a phone resting at 30fps): `ms` for building what's waiting */
  const spare = (ms: number) => {
    if (!works.pending() || bench?.active) return;
    const was = works.pending();
    works.step(ms, CROWD_VIEW.eye.x, CROWD_VIEW.eye.y, CROWD_VIEW.eye.z, 0, Q.far, walking ? undefined : viewSpot);
    if (works.pending() !== was) builtShows();
  };
  function frame(now: number) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const gap = (now - lastRaf) / 1000;
    lastRaf = now;
    if (gap > 0.002 && gap < 0.05) refresh += (gap - refresh) * 0.05;
    const skip = refresh < 1 / 100 ? Math.round(1 / 60 / refresh) : 1;
    if (++tickN % skip) return spare(2);
    if (!onScreen && !walking) return;
    const cpuStart = performance.now();
    // Where the frame's CPU goes, for the benchmark's slowest frame (bench.ts `worstParts`, the stability plan's 6.3)
    partAt = cpuStart;
    for (const k in parts) parts[k as keyof typeof parts] = 0;
    timer.update();
    // (a film playing runs the city on its own clock: director.ts)
    const t = film?.active ? film.clock(timer.getElapsed()) : timer.getElapsed();
    // The benchmark starts once the start menu has gone, the city is showing and every site is built (growth plan Phase 3)
    if (bench && !bench.active && !bench.done && !walking && !startUp() && !works.stats().waiting && !districts.pending()) bench.begin(t);
    const busy = !!flight || walking || t - lastInput < 1 || !!bench?.active || !!film?.active;
    // (a phone resting at 30fps: the frames in between draw nothing, so they build what's waiting)
    // (and Settings > Graphics > Frame rate: 60 or 30 caps every frame)
    const cap = fpsCap(settings());
    const rate = Math.min(cap || Infinity, idleFps && !busy ? idleFps : Infinity);
    if (rate < Infinity && t - lastT < 1 / rate - 0.004) return spare(6);
    // (never backwards: a headless browser's patched clock can step back by many seconds, which ran the sky's easing
    // the wrong way and lit a night review shot as day, the air base's polish loop, 2026-12-05)
    const dt = Math.max(0, Math.min(t - lastT, 0.1));
    lastT = t;

    beacons.veil(!!film?.active);
    // The benchmark has the camera while it runs (and the review shots while they hold a view)
    const filmed = film?.place(camera, controls.target);
    if (film?.scene) {
      // (a cut scene, coming in or going out too: the walk stands still under it, cutscenes.ts; under reduced motion a
      // held still, drawn twice a second for what's still coming in round it)
      if (!reduced || t - stillAt >= 0.5) {
        stillAt = t;
        dirty = true;
      }
    } else if (filmed && !walking) dirty = true;
    else if (shots?.place(camera, controls.target) && !walking) dirty = true;
    else if (bench?.active && !walking) {
      if (flight) {
        flight = null;
        controls.enabled = true;
      }
      bench.place(t, camera, controls.target);
      dirty = true;
    } else if (flight) {
      const k = flight.dur ? Math.min(1, (t - flight.start) / flight.dur) : 1;
      const e = ease(k);
      camera.position.lerpVectors(flight.from, flight.to, e);
      controls.target.lerpVectors(flight.tFrom, flight.tTo, e);
      camera.lookAt(controls.target);
      dirty = true;
      if (k >= 1) {
        const done = flight.done;
        flight = null;
        controls.enabled = true;
        controls.update();
        done?.();
      }
    } else if (walking) {
      walk.update(dt, reduced ? 0 : t);
      cuts.step(walk.position.x, walk.position.z, walk.onFoot);
      if (story) story.step(walk.position.x, walk.position.y, walk.position.z, walk.onFoot, dt);
      else if (!storyAsked && inLot9(walk.position.x, walk.position.z, 12)) {
        storyAsked = true;
        void import('./lot9story3d').then((m) => (story = m.createLot9Story({ scene, root, low: tier === 'low', reduced, tick, game, sound, off: () => cuts.busy || !!live.closed('story'), ride: (to, arrived) => rideTo(to, null, '', arrived), put: walk.placeAt, cut: cuts.play })), () => {});
      }
      travel.update(dt);
      taxis?.update(dt, reduced ? 0 : t);
      walker.x = walk.position.x;
      walker.z = walk.position.z;
      walker.y = walk.position.y;
      // A car reaches further than someone on foot, an aircraft on the ground further still; in the air it's no one's business
      walker.r = walk.driving || walk.riding ? 0.8 : walk.flying ? 1.6 : 0;
      if (walk.airborne) walker.x = walker.z = 1e6;
      mp?.update(dt, t);
      dirty = true;
    } else {
      if (flyStep(dt)) dirty = true;
      camFrom.copy(camera.position);
      camTargetFrom.copy(controls.target);
      if (controls.update()) dirty = true;
      // (orbiting, zooming, the drag and touch kept inside the wall, over the ground and out of the buildings too:
      // freecam.ts, freecollide.ts; a drag or a zoom to the cursor that moved the target is held back with the camera)
      const p = camera.position;
      const moved: V3 = [p.x, p.y, p.z];
      const swept = camSolids && !camFrom.equals(p) ? camSolids.bump([camFrom.x, camFrom.y, camFrom.z], moved) : moved;
      const [x, y, z] = clampCam(swept, groundUnder(swept[0], swept[2]));
      if (x !== p.x || y !== p.y || z !== p.z) {
        if (!camTargetFrom.equals(controls.target)) controls.target.add(flyMove.set(x - p.x, y - p.y, z - p.z));
        p.set(x, y, z);
        camera.lookAt(controls.target);
        dirty = true;
      }
      // Low down among the street's signs, trees, lamps and cars (which it flies through) and beside a building, the near
      // plane comes in so they aren't cut open as it comes up to them; high over the city it's the city's (lens.ts)
      let near = cityNear(p.y - groundUnder(p.x, p.z), FLY.floor);
      if (camSolids) near = Math.min(near, nearFor(camSolids.gap([p.x, p.y, p.z]), false));
      if (camera.near !== near) {
        camera.near = near;
        camera.updateProjectionMatrix();
        dirty = true;
      }
    }
    // Keep the view inside the wall (bounds.ts: up to its inner face, the free camera's reach)
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, PAN_BOUNDS[0], PAN_BOUNDS[2]);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, PAN_BOUNDS[1], PAN_BOUNDS[3]);
    // (director's mode's free camera kept on its aim and tilted: director.ts)
    film?.after(camera, controls.target);

    // Shadows only while walking or driving, never in the City view or up in an aircraft (shadows.ts, the owner's call),
    // their box ahead of where the camera looks
    camera.getWorldDirection(look);
    // (Settings > Graphics > Shadows off holds them off; on, the step-down can still lower them)
    sky.setShadows(walking && !walk.airborne && !lowered.shadows && settings().shadows && !DEEP.seen);
    // (in Degen's house, home.ts: no rain indoors)
    // (nor in a deed's home, whose room is drawn, and the camera kept to it, only while he's in it: deed-ui.ts)
    const inDeed = !!deeds?.frame(walking && !film?.scene);
    sky.setIndoors(inDeed || (walking && !film?.scene && inHouse(walk.position.x, walk.position.z, walk.position.y)));
    // (waking at home: the street's readiness asked every frame too, so the curtains open even standing still)
    if (wokeAt && !street.ready) streetUp();
    part('before');
    // (up in your aircraft the haze thins by how high the camera is over the ground under it, as the City view's does
    // pulled back, so the city stays in view up at the ceiling; the orbit's target is left wherever it was then)
    const s = sky.update(reduced ? 0 : t, dt, walking && walk.flying ? walk.position : controls.target, camera.position, look, walking && !walk.flying && !film?.scene);
    part('sky');
    env.t = reduced ? 0 : t;
    env.dt = reduced ? 0 : dt;
    env.night = s.night;
    env.rain = s.rain;
    env.day = s.day;
    env.hour = s.hour;
    // Crowds draw only the people in view, in detail near the camera (character.ts); a still city's people stand where they were put,
    // and are picked again for the view below (`crowdLook`); its cars stay as they were first drawn
    CROWD_VIEW.on = !reduced;
    camera.updateMatrixWorld();
    CROWD_VIEW.eye.setFromMatrixPosition(camera.matrixWorld);
    CROWD_VIEW.near = camera.near;
    CROWD_VIEW.frustum.setFromProjectionMatrix(viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    CROWD_VIEW.shadowOn = renderer.shadowMap.enabled && sky.shadowFrustum(CROWD_VIEW.shadow);
    // What the camera looks at on the ground (straight ahead a way when it looks level, walking; `look` from above)
    const reach = look.y < -0.02 ? THREE.MathUtils.clamp(CROWD_VIEW.eye.y / -look.y, 40, 250) : 60;
    CROWD_VIEW.focus.set(CROWD_VIEW.eye.x + look.x * reach, 0, CROWD_VIEW.eye.z + look.z * reach);
    // Building as you go (growth plan Phase 3): a few milliseconds a frame, nearest what the City view looks at
    // (round Degen while walking). The start menu covers the city completely: behind it the city is drawn only
    // once a second (its shaders made ready as it fills) and the frame's time goes on building instead
    const covered = startUp() || !!arcadeUI?.covers;
    // (the benchmark waiting for every site to be built: the frame's time goes on building and the city is drawn only
    // now and then, as behind the start menu; a slow device's or a software renderer's frames would otherwise starve
    // the build for over an hour, docs/exits-plan.md Phase 8)
    // (a film waiting for the same before it plays: director.ts)
    const benchWaits = ((!!bench && !bench.active && !bench.done) || !!film?.waiting) && (works.stats().waiting > 0 || districts.pending());
    // (while the title's up, round where he'll wake, not the City view behind it: `makeReady()`)
    const ahead = covered && !walking ? aheadAt : null;
    viewSpot[0] = ahead ? ahead[0] : CROWD_VIEW.focus.x;
    viewSpot[1] = ahead ? ahead[1] : CROWD_VIEW.focus.z;
    // A district within reach of what's looked at (or of Degen) is loaded (the benchmark loads them all)
    if (bench || shots || (film?.active && !film.scene)) districts.all();
    // (the texture bake loads them itself, in turn, once the boot is over: below)
    // (Multiplayer's street before the rest: `makeReady()`)
    if (!BAKING_TEXTURES && !streetFirst) districts.step(walking ? walk.position.x : viewSpot[0], walking ? walk.position.z : viewSpot[1], Q.far);
    // (a share of the time since the last frame, not a fixed slice: a slow phone draws few frames, and while its
    // GPU draws the next one its CPU is free; at 60fps that's the 2-3 ms it always was)
    const share = Math.min(10, Math.max(tier === 'low' ? 2 : 3, gap * 1000 * 0.15));
    const waiting = works.pending();
    part('between');
    // (a cut scene waited for, the screen down: the frame's time goes on building too)
    works.step(covered || (film?.scene && !film.ready) ? 24 : benchWaits ? 40 : bench && !bench.active && !bench.done ? 12 : share, ahead ? ahead[0] : CROWD_VIEW.eye.x, ahead ? 0 : CROWD_VIEW.eye.y, ahead ? ahead[1] : CROWD_VIEW.eye.z, dt, Q.far, walking ? undefined : viewSpot);
    if (works.pending() !== waiting) builtShows();
    // Near and far forms (growth plan Phase 2): the details only within the tier's `far` of the camera
    part('works');
    tiled.update(CROWD_VIEW.eye.x, CROWD_VIEW.eye.y, CROWD_VIEW.eye.z, Q.far);
    part('tiles');
    updateLods(CROWD_VIEW.eye.x, CROWD_VIEW.eye.y, CROWD_VIEW.eye.z, Q.far);
    part('lods');
    // (a still city's ticks run on the first frame, and again once the sky settles somewhere new: its time held at
    // 0, nothing moves, but what follows the sky catches up, the murk and the night lights; stillticks.ts)
    // (the arcade's game, open over the city: every frame, reduced motion or not, it's the game: arcade-ui.ts)
    if (arcadeUI?.active) {
      arcadeUI.frame();
      // (the dance and the claw are in the 3D view: drawn every frame, a still city's too)
      if (!arcadeUI.covers) dirty = true;
    }
    // (a photo wanted: a frame drawn for it, a still city's too)
    if (snapWant) dirty = true;
    // (a free-run on: its checkpoints, the drop and the clock, freerun-ui.ts)
    if (runUI?.playing) runUI.frame(dt);
    if (!reduced) for (const f of ticks) f(env);
    else if (stillTicks.due(env) || frames === 0) {
      for (const f of ticks) f(env);
      dirty = true;
    }
    if (reduced) crowdLook?.();
    part('ticks');
    updateLights(s.night, env.t);
    // The wind in the trees (desktop; phones carry no sway) and the thunder's rumble when one is due (city life plan, Phase 4)
    updateWind(env.t, windStrength(s.rain), tier === 'low' ? 0 : SWAY);
    if (s.thunder) sound.sfx('thunder', s.thunder);
    waterMat.uniforms.time.value = env.t;
    waterMat.uniforms.night.value = s.night;
    waterMat.uniforms.rain.value = s.rain;
    (waterMat.uniforms.sky.value as THREE.Color).copy(scene.background as THREE.Color);
    puddleMat.color.setScalar(s.rain * (0.12 + s.night * 0.6));
    streaks.visible = s.rain > 0.01;
    // Minimal bloom (the owner's call: nothing may wash out). Only small, very bright
    // things (bulbs, neon tubes) pass the threshold; lit windows, shopfronts, screens and
    // signs stay under it. Faint and tight, fainter and tighter close up (zoomed in, flown
    // to a building, walking) and on phones, whose low-resolution bloom spreads further
    const near = walking ? 1 : 1 - THREE.MathUtils.smoothstep(camera.position.distanceTo(controls.target), 12, 48);
    post.bloom.strength = (0.12 + s.night * 0.18 + s.rain * 0.03) * (1 - near * 0.5) * (tier === 'low' ? 0.7 : 1);
    post.bloom.radius = 0.2 - near * 0.15;
    post.bloom.threshold = 1.05 + near * 0.15;
    renderer.toneMappingExposure = 1 + s.night * 0.03;

    // (a hovered building no longer lifts or shows its glow ring: the owner's call, with the pins off by default;
    // the hover still lights its pin when the labels are on, and sets the cursor)

    // Pins follow their buildings on screen; far ones shrink (only while the labels are on: off, nothing is placed)
    const w = hostW;
    const h = hostH;
    pinState.length = 0;
    for (const sp of pinsOn ? spots : []) {
      const el = pins.get(sp.id);
      if (!el) continue;
      pinPos.copy(sp.pin);
      const dist = pinPos.distanceTo(camera.position);
      pinPos.project(camera);
      const visible = pinPos.z < 1 && Math.abs(pinPos.x) < 1.1 && Math.abs(pinPos.y) < 1.1;
      const x = ((pinPos.x + 1) / 2) * w;
      const y = ((1 - pinPos.y) / 2) * h;
      const scale = THREE.MathUtils.clamp(1.3 - dist / 85, 0.72, 1);
      // (a pin off screen and staying off gets no style writes: polish plan Phase 4)
      if (visible) {
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        el.style.setProperty('--s', scale.toFixed(3));
      }
      if (visible !== pinShown.get(sp.id)) {
        el.style.visibility = visible ? 'visible' : 'hidden';
        pinShown.set(sp.id, visible);
      }
      if (visible) pinState.push({ id: sp.id, el, x, y, scale, rank: sp === hovered || sp === active ? -1 : dist });
    }
    // Declutter: the hovered pin and nearer pins win; a label that would
    // overlap one already placed folds to a dot (still tappable)
    pinState.sort((a, b) => a.rank - b.rank);
    if (pinsOn && frames % 20 === 0) readChrome();
    placed.length = 0;
    for (const p of pinState) {
      const [pw, ph] = pinSize.get(p.id) ?? [120, 40];
      const r = { x: p.x - (pw * p.scale) / 2, y: p.y - 12 - ph * p.scale, w: pw * p.scale, h: ph * p.scale };
      // Labels near the edge slide back on screen; the stem still points at the building
      const room = Math.max(0, r.w / 2 - 12);
      const dx = THREE.MathUtils.clamp(Math.max(0, 8 - r.x) - Math.max(0, r.x + r.w - (w - 8)), -room, room);
      r.x += dx;
      p.el.style.setProperty('--dx', `${dx.toFixed(1)}px`);
      const hit = (o: { x: number; y: number; w: number; h: number }) => r.x < o.x + o.w + 6 && r.x + r.w + 6 > o.x && r.y < o.y + o.h + 4 && r.y + r.h + 4 > o.y;
      const clash = p.rank >= 0 && (placed.some(hit) || chromeRects.some(hit));
      p.el.classList.toggle('is-dot', clash);
      if (!clash) placed.push(r);
    }

    // The sound follows the district you're in (ambience.ts): where you walk, or where the City view looks
    // (its height softening it), a few times a second
    ambT -= dt;
    if (ambT <= 0 && ambienceAt) {
      ambT = 0.25;
      // (in a cut scene, where its camera is: each shot sounds of what it's over)
      const at = film?.scene ? camera.position : walking ? walk.position : null;
      amb = at ? ambienceAt(at.x, at.z, 0, undefined, at.y) : ambienceAt(controls.target.x, controls.target.z, camera.position.distanceTo(controls.target));
      // (up on his roof terrace he's out of doors: home.ts)
      if (at && amb.home && !inHouse(at.x, at.z, at.y)) amb = { ...amb, home: 0 };
      // (in a deed's home or the homes' office: a small room with its door shut, as his own is)
      if (amb && inDeed) amb = { ...amb, home: 1 };
    }
    // (the el rumbles where the train is: walking, by Degen; in the City view, where it looks, softened by height)
    const ear = walking ? walk.position : controls.target;
    const heard = walking ? 1 : Math.max(0, 1 - camera.position.distanceTo(controls.target) / 120);
    // (the el's rumble overhead, and Lava Lagoon's volcano erupting: stripmarks.ts; still under reduced motion)
    // (and below ground in the south, a tube train's: ambience.ts `tube`)
    if (amb) sound.update(DEEP.seen ? 0 : s.rain, s.night, amb, Math.max(metro.rumbleAt(ear.x, ear.z) * heard, amb.tube), reduced ? 0 : volcanoRumble(ear.x, ear.z, Date.now() / 1000) * heard);
    sound.engines(camera.matrixWorld.elements, ear, DEEP.seen ? 0 : heard, bodies.cars);

    // (a film being recorded draws each moment once: director.ts `held`)
    if ((!reduced || dirty || flight || !!fixedSize) && !film?.held && (!covered || frames === 0 || t - coveredAt >= (ahead ? COVERED_AHEAD : 1)) && (!benchWaits || frames === 0 || t - benchDrawnAt >= BENCH_WAIT_DRAW)) {
      if (covered) coveredAt = t;
      if (benchWaits) benchDrawnAt = t;
      if (statsEl) {
        renderer.info.reset();
        post.shadowStat.calls = post.shadowStat.tris = 0;
      }
      part('between');
      // (down in Tallow Row the city over it isn't drawn: underground.ts)
      if (DEEP.draw) DEEP.draw(camera.position, post.render);
      else post.render();
      // (the photo studio's shot: this frame, taken before the browser clears it)
      if (snapWant) {
        const want = snapWant;
        snapWant = null;
        const c = document.createElement('canvas');
        c.width = renderer.domElement.width;
        c.height = renderer.domElement.height;
        c.getContext('2d')!.drawImage(renderer.domElement, 0, 0);
        want(c);
      }
      part('render');
      shots?.drawn();
      film?.drawn();
      dirty = false;
      if (!bootAt.first) {
        bootAt.first = performance.now();
        farBusy = true;
        idle(nextFar);
      }
      if (statsEl) {
        const { calls, triangles } = renderer.info.render;
        stat.draws += calls;
        stat.tris += triangles;
        stat.shadowDraws += post.shadowStat.calls;
        stat.shadowTris += post.shadowStat.tris;
        part('between');
        if (bench?.active) bench.sample(t, performance.now(), performance.now() - cpuStart, calls, triangles, post.shadowStat.calls, post.shadowStat.tris, parts);
      }
    }
    if (statsEl) {
      const now = performance.now();
      if (stat.last) stat.worst = Math.max(stat.worst, now - stat.last);
      stat.last = now;
      stat.frames++;
      if (now - stat.since >= 1000) {
        const lost = Object.entries(lowered).filter(([, v]) => v).map(([k]) => k);
        if (readout) statsEl.textContent = readout.readout({ stat, scene, camera, renderer, targets: post.targets(), aa, tiled, works, districts, bootAt, tier, why: picked.why, lost, gpu, walking, walk }, now);
        Object.assign(stat, { frames: 0, draws: 0, tris: 0, shadowDraws: 0, shadowTris: 0, worst: 0, since: now });
      }
    }

    frames++;
    // Quality is held where it is while the benchmark runs
    if (t > 4 && !bench?.active && !fixedSize) {
      windowFrames++;
      // "Slow" is relative to the rate we're aiming for (30fps on phones when idle, or the cap)
      const budget = 1 / Math.min(60, rate);
      if (dt > budget * 1.7) windowSlow++;
      if (windowFrames === 90) {
        if (windowSlow > 45 && canDegrade()) {
          degrade();
          fastWindows = 0;
        } else if (windowSlow < 4) {
          // Fast again for a while (a busy moment has passed): win quality back
          if (++fastWindows >= 4) {
            restore();
            fastWindows = 0;
          }
        } else fastWindows = 0;
        windowFrames = windowSlow = 0;
      }
    }
  }

  // Too slow: fewer pixels, then no shadows, then no bloom; fast again for a while, they come back (quality.ts: the
  // order, each step back once). The ink outlines always stay. Shadows go by their intensity (sky.setShadows(), above),
  // never the shadow map or castShadow, which recompiled every material in one frame (the stability plan's 6.1)
  const quality = createQuality();
  const lowered = quality.lowered;
  const canDegrade = () => quality.canDegrade();
  let fastWindows = 0;
  function apply(step: QualityStep | null) {
    if (step === 'pixels') {
      renderer.setPixelRatio(pixelRatio(devicePixelRatio, Q.dpr, settings(), lowered.pixels));
      resize();
    } else if (step === 'bloom') post.bloom.enabled = !lowered.bloom && settings().bloom;
    // ('shadows': the frame asks sky.setShadows() with `lowered.shadows`, and they ease out or in)
  }
  const degrade = () => apply(quality.degrade());
  const restore = () => apply(quality.restore());
  // (Settings > Graphics > Bloom off from the start; Resolution and Bloom changed later, heard once the step-down is
  // here: the title screen's Settings can change them while the city is still being built)
  apply('bloom');
  onSettings((_, keys) => {
    if (keys.includes('res')) apply('pixels');
    if (keys.includes('bloom')) apply('bloom');
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      running = false;
      sound.suspend();
    } else if (root.dataset.view === '3d') {
      running = true;
      sound.resume();
      loop();
    }
  });

  /* ---------- Reveal ---------- */
  root.dataset.view = '3d';
  // (the texture bake keeps what the boot painted, up to here: kit.ts; then every district, one after another, in
  // the list's order or with ?bake-textures=reverse the other way round, and says when they're all in)
  bootTexturesPainted();
  if (BAKING_TEXTURES)
    void districts.inTurn(new URLSearchParams(location.search).get('bake-textures') === 'reverse').then(() => ((globalThis as { __texBakeDistricts?: { loaded: string[]; of: number } }).__texBakeDistricts = { loaded: districts.loaded(), of: districts.total() }));
  loader.classList.add('is-done');
  setTimeout(() => (loader.hidden = true), 600);
  const start = home();
  camera.position.copy(start.pos.clone().add(new THREE.Vector3(40, 46, 40)));
  controls.target.copy(start.target);
  camera.lookAt(controls.target);
  flyTo(start.pos, start.target, 2.8);
  // (what nobody needs in the room waits for his house, so it doesn't take its time: docs/spawn-plan.md 3b3)
  const lates: (() => void)[] = [];
  const late = (f: () => void) => void lates.push(f);
  // The cars' fine detail and your car's inside (vehicle plan Phase 1): its own chunk, once the city is up
  // What City view's free camera bumps into (freecollide.ts: the walk camera's solids)
  late(() => void lazy(() => import('./freecollide'), 'the buildings for the camera')().then((m) => (camSolids = m)).catch(() => {}));
  late(() => void lazy(() => import('./carfine'), "the cars' detail")().then((m) => m.fitCars(tier === 'low', compileFor, sky, scene)));
  // Degen himself, the model (docs/model-plan.md Phase 2): the code figure stands in till he's come
  void lazy(() => import('./meshy-degen').then((m) => m.playerMaker(tier === 'low')), 'Degen')().then((make) => {
    setPlayer(make);
    walk.remake();
  }, () => {});
  // Your motorbikes' drawing (vehicle plan Phase 7): the garage's stand shows yours once it's come
  late(() =>
    void lazy(() => import('./bikes'), 'the bikes')().then((m) => {
      garage.setBikeMaker(m.createBike);
      // (and the traffic's bikes and scooters join the road: vehicle plan Phase 8)
      addTrafficBikes(m.bikeGeometry);
    })
  );
  // What stands in his house (homerooms.ts: out of the boot, the owner's call), fetched as the city starts; waking in
  // the room waits for it (`wake()`)
  const houseRooms = lazy(() => import('./homerooms').then((m) => {
    const r = m.houseRooms(HOUSE_GEO);
    setRooms({ room: r.FURNITURE, up: r.UPSTAIRS, base: r.BASEMENT });
  }), "the house's rooms");
  void houseRooms().catch(() => {});
  /** Where Single player starts him now (spawn.ts `wakesAt()`) */
  const waking = () => {
    const home = live.place('home');
    return wakesAt({ explore: root.dataset.mode === 'explore', walkShut: !!live.closed('walk'), spawn: query.has('spawn'), flat: !!tycoon && wakeAt(tycoon.save) === 'flat', homeShut: !!home && !home.open });
  };
  /** The districts round where Multiplayer starts him, waited for 10 s at most */
  const streetAt = (at: { x: number; z: number }) => Promise.race([Promise.all(dueDistricts(LAZY_DISTRICTS, districts.loaded(), [at.x, at.z], 40).map((id) => districts.loadNow(id))), new Promise((r) => setTimeout(r, 10000))]);
  /**
   * What the press of Single player waits for, made ready while the title screen's still up (docs/spawn-plan.md 3b1):
   * his house's chunk (or his flat's block), the waking scene's parts, and the building pointed at his street, not at
   * the City view nobody sees yet
   */
  async function makeReady() {
    if (SCENELESS || BAKING_TEXTURES || !startUp()) return;
    const w = waking();
    // (with a game server everybody starts on a street in The Trenches: that one, and none of his house)
    if (mp && !SOLO && w && w !== 'spot') {
      const at = mp.start();
      aheadAt = [at.x, at.z];
      streetFirst = true;
      // (looked at from there too: what's drawn behind the title screen is what he'll see, not the City view)
      camera.position.set(at.x, 2, at.z);
      controls.target.set(at.x, 2, at.z - Math.cos(at.yaw) * 9);
      // (the fly-in over the city, begun just now, would take the camera straight back)
      flight = null;
      controls.enabled = true;
      await streetAt(at);
      streetFirst = false;
      return;
    }
    if (w !== 'den' && w !== 'flat' && w !== 'yard') return;
    aheadAt = w === 'flat' ? [FLAT.wake.x, FLAT.wake.z] : READY_AT;
    // (the curtains drawn before his house is, as `wake()` has them)
    if (w === 'den') {
      curtains.open = false;
      if (cuts.due('home')) cuts.warm();
    }
    await Promise.race([districts.load(w === 'flat' ? 'south-blocks' : 'south'), new Promise((r) => setTimeout(r, 10000))]);
  }
  const ready = makeReady();
  loop();
  void ready.then(() => lates.forEach(idle));

  return {
    /** Open a building's panel (the owner's notices' Go button comes here) */
    open(id: string) {
      open(id);
    },
    /**
     * Into the game from the start menu (docs/spawn-plan.md, the owner's call): walking, in Degen's room at home
     * (`HOME_WAKE`), the south's chunk and what's round his house built first, behind the menu, so the room is
     * whole when it lifts; the rest of the city loads behind the walls while the ways out wait (spawn.ts). False
     * when walking can't start (the owner has closed it for now): the menu does the fly-in instead
     */
    /** Multiplayer's loading screen, over the title screen: false if the visitor goes back to it */
    join: (start: HTMLElement) => mp?.join(start) ?? Promise.resolve(false),
    async wake(online = false, audio?: AudioContext) {
      const w = waking();
      if (w !== 'den') curtains.open = true;
      if (!w) {
        // (joined from the title screen, and not walking after all)
        mp?.walkChanged(false);
        return false;
      }
      multi = online;
      root.classList.toggle('is-multi', online);
      // (the sound with it, unless he's turned it off before: soundlazy.ts)
      if (audio) void (settings().quiet ? audio.close() : sound.start(audio).then(acted)).catch(() => {});
      // (Multiplayer starts on a street in The Trenches, trenchstart.ts, what's round it built first)
      if (mp && online && w !== 'spot') {
        curtains.open = true;
        const at = mp.start();
        await streetAt(at);
        works.want(at.x, at.z, 40);
        // (Getting started's first step is out of his house: he's out)
        if (!game.save().counters.leftHome) {
          count(game.save(), 'leftHome');
          game.commit();
        }
        startWalking(at);
        return true;
      }
      // (in his flat in Kite Point if it's his and he chose it, docs/brutalist-plan.md Phase 7a: its block's chunk and
      // what's round it built first; standing, by the front windows)
      if (w === 'flat') {
        setFlatOpen(true);
        await Promise.race([districts.load('south-blocks'), new Promise((r) => setTimeout(r, 10000))]);
        works.want(FLAT.wake.x, FLAT.wake.z, 25);
        wokeAt = performance.now();
        street = { ready: false, at: 0 };
        startWalking({ ...FLAT.wake, y: FLAT.y - SLAB });
        return true;
      }
      // (unless the owner has closed his house for now: then in the yard outside it)
      const there = w === 'spot';
      const inside = w === 'den';
      const at = there ? undefined : inside ? DEN_WAKE : HOME_SPAWN;
      // (the curtains drawn before his house is drawn: they open once the street's ready, Phase 2)
      if (inside) curtains.open = false;
      if (inside) {
        STAIR_GATE.shut = true;
        void import('./streetline').then((m) => (line = m.createStreetLine(root)), () => {});
      }
      if (!there) {
        await Promise.race([districts.load('south'), new Promise((r) => setTimeout(r, 10000))]);
        works.want(HOME_WAKE.x, HOME_WAKE.z, 25);
      }
      await Promise.race([houseRooms().catch(() => {}), new Promise((r) => setTimeout(r, 10000))]);
      wokeAt = performance.now();
      street = { ready: false, at: 0 };
      // Sat in his chair at the den's desk as the room appears, the screens before him; up out of it when you first
      // move (the owner's call, 2026-11-30: home.ts `DEN_SEAT`; under reduced motion he's standing by it already)
      startWalking(at, inside && !reduced ? { ...DEN_SEAT, stand: DEN_WAKE } : undefined);
      // (the first time, the scene of him waking up, made ready behind the menu: scenes.ts)
      if (inside && cuts.due('home')) await new Promise<void>((r) => void cuts.play('home', { waking: true, started: r }).then(() => r()));
      return true;
    },
    /** The fly-in again, from far out to the home view (the start menu closing: the first one ran behind it) */
    intro() {
      if (root.dataset.mode !== 'explore') return;
      close();
      const s = home();
      camera.position.copy(introFrom(s));
      controls.target.copy(s.target);
      camera.lookAt(controls.target);
      // Nothing still building shows in the fly-in: what's in its view is built first
      works.wantView(planesOf(camera), Q.far, camera.position.x, camera.position.y, camera.position.z);
      flyTo(s.pos, s.target, 2.8);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      close();
      if (sound.on) sound.toggle();
    },
    start() {
      if (running) return;
      running = true;
      loop();
    },
  };
}
