/*
 * The city's ground palette (docs/blend-plan.md Phase 1; DOM-free, tested in
 * tests/palette.test.ts): the colours the ground, the kerbs, the verges, the
 * trees and the street lamps are drawn in, in one place, so the districts
 * share them and the plan's Phase 2 can retune them together and blend them
 * at the seams. A district picks from here; it never writes a ground colour
 * of its own.
 *
 * Phase 1 moved the colours here as they were; Phase 2 drew the greens into
 * one family and added the open land's covers (ground.ts mixes them).
 */

/**
 * What the ground is covered in. The greens are one family (Phase 2: the planted verges, Sunridge's lawns, the
 * mall's islands and the worn lawn drawn in towards the city's own green), the dry and worn ones yellower
 */
export const COVER = {
  /** The open land (the base ground, the foot of the hills) */
  rough: '#245c45',
  /** Meadow: the open land's lighter, yellower patches */
  meadow: '#3d6b48',
  /** Dry grass: the open land's sun-dried patches, the highway's verges, round the airport, the Docks, Sunridge and Crestmont */
  dryGrass: '#566b47',
  /** The grass running down to the river, lusher */
  bank: '#2c6a4b',
  /** A block's grass lot (world.ts `LOTS`), the kart park's lawns; round the park and the town */
  lawn: '#2f7a52',
  /** A district's open pad (outer.ts `PADS`) */
  pad: '#367f5a',
  /** A planted median or island (Uptown's, Crestmont's, Sunridge's) */
  planted: '#3a7a50',
  /** The top of an avenue's raised median */
  median: '#3f5a4a',
  /** Sunridge's lawns, front and back */
  garden: '#4a9257',
  /** The mall's car park islands */
  island: '#5f925a',
  /** Dry grass in a bed (the islands' grasses) */
  dry: '#b9b06a',
  /** Worn grass and weeds (The Trenches' yards, its vacant lots, a street's verge) */
  worn: '#5f7f3f',
  /** A worn lawn (The Trenches' rec block) */
  wornLawn: '#4a7a4e',
  /** A dirt lot */
  dirt: '#6a4a3c',
  /** Bare dirt (The Trenches' patches, the vacant lots, its edge) */
  bare: '#6b5848',
  /** A dry wash's sandy bed (Sunridge's fringe, fringes.ts) */
  wash: '#9a8762',
  /** Gravel (round the Docks' yards) */
  gravel: '#6d6a72',
  /** Paving's ground colour (the paved lots' tile texture) */
  paving: '#3a3470',
  /** Concrete (a concrete lot, a paved rim) */
  concrete: '#4b4766',
  /** The golf course (golf.ts, docs/golf-plan.md): its rough round the holes, its native grass between them */
  courseRough: '#2b6a44',
  courseNative: '#4f6a3f',
  /** Its fairways, mown in stripes, and the first cut beside them */
  fairway: '#4e9a4a',
  fairwayStripe: '#57a652',
  firstCut: '#3f8443',
  /** The second cut, a band of shorter rough past the first (the design pass's D2) */
  secondCut: '#33764a',
  /** Wildflowers in the glades of the native grass (golf3d.ts `flowersIn()`, D2): ox-eye white, buttercup, clover */
  flowerWhite: '#f1eee2',
  flowerYellow: '#e9c443',
  flowerPurple: '#a47fd0',
  /** The lakes' lily pads and their flowers (golf3d.ts `liliesOf()`, the design pass's D3) */
  lilyPad: '#3d8a4c',
  lilyFlower: '#f3b6d6',
  /** The cart paths' warm gravel (golf3d.ts, the design pass's D4) */
  cartPath: '#b9a27a',
  /** Its greens, mown in stripes, their fringes and its tees */
  green: '#6cc05e',
  greenStripe: '#74c866',
  fringe: '#5aab54',
  tee: '#63b35a',
  /** A bunker's sand, and its lip */
  sand: '#e3cf94',
  sandLip: '#c9b277',
  /** The ink line round a green's fringe and a bunker's lip (golf3d.ts `edgeInk()`, the design pass's D1) */
  courseInk: '#10201a',
} as const;
export type Cover = keyof typeof COVER;

/** Riverside Raceway's ground inside its fence (kartgrounds2-3d.ts; the owner's call, 2026-12-12: no grass round the
 * track): the tarmac run-off beside the track, patched tarmac, the rubber laid on the racing line, the painted run-off
 * behind the kerbs, a joint in the tarmac */
export const RACEWAY = {
  runoff: '#3d3a55',
  patch: '#2a2740',
  rubber: '#1f1c30',
  paint: '#2f6fb5',
  paintLight: '#dcdae6',
  seam: '#4f4c66',
  /** The hill over the tunnel and the west bank, bare (the owner's call, 2026-12-12): its earth, its steeper faces, its
   * rocks and their shaded sides, its dry scrub */
  hill: '#7d6753',
  scree: '#5e4c40',
  rock: '#8f8a9c',
  rockDark: '#6a6578',
  scrub: '#8c8450',
} as const;

/** Kerbs: the stone round every block in town, and the grey of The Trenches' and the Docks' */
export const KERB = {
  town: '#5a5290',
  grit: '#5f5c70',
} as const;

/** What stands along a block's edge onto open land (verges.ts): a clipped hedge, its top a shade lighter, and a low stone wall with its coping */
export const VERGE = {
  hedge: '#22643f',
  hedgeTop: '#2b7449',
  wall: '#8d87a8',
  coping: '#a7a2bf',
} as const;

/** The trees: the round ones' crowns (a few greens, picked per tree), their trunks, the pines, the medians' columnar trees */
export const TREE = {
  crowns: ['#2fae6e', '#33b878', '#24995f', '#3fc485', '#2a9d63'],
  trunk: '#6b4630',
  pine: '#1d7a55',
  /** A planted median's columnar tree (Uptown's, the ring's) and its slimmer trunk */
  column: '#24603a',
  columnTrunk: '#5a4232',
  /** Westlake Park's planting (docs/westlake-plan.md Phase 5): the elms' and oaks' deeper greens, the planes' lighter,
   * the willows' pale yellow-green, its bark; the reeds and the lily pads in the coves */
  elm: '#2b8a55',
  oak: '#2e7a45',
  plane: '#5aa864',
  willow: '#8cbf5a',
  bark: '#5b4434',
  reed: '#6f9a48',
  lily: '#3d8f55',
  lilyFlower: '#f2d6e6',
} as const;

/** A ball court's painted ground (The Block's): its surround and its playing area */
export const COURT = {
  surround: '#2d4a8a',
  play: '#3a62b0',
} as const;

/** The roads' paint (the polish plan's Phase 10): asphalt, the lane lines, zebras, the yellow centre line */
export const ROAD = {
  asphalt: '#26243f',
  line: '#d9d5ee',
  zebra: '#e8e4f8',
  yellow: '#f5d76e',
} as const;

/** Stone underfoot: the squares' and parks' kerbs, paths, edges, caps, gravel, paving and inlays */
export const STONE = {
  kerb: '#8f8ab0',
  path: '#a9a3bf',
  edge: '#6e6a8c',
  cap: '#b3aed2',
  gravel: '#9a91b8',
  paving: '#b7b0cf',
  inlay: '#b9b3d6',
  /** The terraces' back alleys' setts (docs/backalleys-plan.md): greyer and darker than a path's flags */
  setts: '#8f89a8',
} as const;

/** Planting on the ground: hedges (and their lighter tops), clipped box, shrubs, the medians' low shrubs */
export const PLANT = {
  hedge: '#2c6a3c',
  hedgeTop: '#3a8a4e',
  clipped: '#2a8a55',
  shrub: '#2a7048',
  shrubDark: '#1f5a3a',
  box: '#2f6a3c',
  /** Westlake Park's formal garden (docs/westlake-plan.md Phase 4): the pergola's wisteria, its leaves */
  wisteria: '#9a7fd6',
  wisteriaLeaf: '#5f8f4a',
  /** The allotments' crops (docs/allotments-plan.md): greens, bean leaves, root tops */
  crop: '#4f9a45',
  cropDark: '#2e7838',
  cropFeather: '#7cbf52',
} as const;

/** Soil in a bed */
export const SOIL = {
  bed: '#4a3326',
  garden: '#5a4436',
  /** The allotments' wood-chip path, and a dug bed's turned clods */
  chips: '#8b6b47',
  clods: '#3d2a1f',
} as const;

/** The river's banks (world.ts `riverBanks()`): the quay walls, the sand and pebbles where the water pulls back, the rocks */
export const BANK = {
  quay: '#6b6790',
  wall: '#57537a',
  sand: '#cdbb8e',
  pebbles: '#8f8a80',
  rock: '#77738a',
  /** Westlake Park's lake bed, deep under its water (docs/westlake-plan.md Phase 3b) */
  bed: '#173447',
} as const;

/** Westlake Park's outcrops (docs/westlake-plan.md Phase 1): a grey stone laid in layers, its tops lighter, lichen in its cracks */
export const OUTCROP = {
  face: '#7a7590',
  dark: '#5f5b76',
  top: '#928ca8',
  lichen: '#7f8f62',
} as const;

/** Westlake Park's ornate masonry and ironwork (docs/westlake-plan.md Phase 3): a warm carved stone, its darker
 * rough-cut, a lighter dressed stone for keystones and caps, the cream-painted cast iron, the bridge's timber deck */
export const ORNATE = {
  stone: '#d6c3a0',
  rough: '#b6a283',
  dressed: '#e6d8bb',
  iron: '#ece4d0',
  ironDark: '#cfc5ad',
  plank: '#9b7653',
  urn: '#cdb994',
  /** The arcade's tiles (Phase 3b), and the fountain's bronze */
  tile: '#c08048',
  tileDark: '#7d4c2a',
  bronze: '#8a6a3c',
} as const;

/** The street lamps' light: white in town, sodium orange in The Trenches, along the waterfront and in the Docks */
export const LAMP = {
  white: { bulb: '#fff1c2', halo: '#ffe2a0', pool: '#ffd98a' },
  sodium: { bulb: '#ffb35c', halo: '#ffab55', pool: '#ff9a45' },
} as const;

/**
 * The lamp posts' paint (lampposts.ts, the polish plan's Phase 10: a post per district): the town's ink, Uptown's
 * and the airport's steel, Crestmont's and the park's black iron, Sunridge's dark green; and a dead lamp's unlit head
 */
export const LAMP_POST = {
  ink: '#1b1830',
  steel: '#8c8aa0',
  black: '#1a1724',
  green: '#2e4b3b',
  dead: '#3a3644',
} as const;
