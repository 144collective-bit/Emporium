/*
 * Port Meridian's map (docs/meridian-plan.md, Phase 1; DOM-free, tested in tests/meridian.test.ts): the cyberpunk
 * port built for driving and combat, written from the owner's description. 900 x 900 tiles, the sea to the east,
 * three road levels: the drained channel and the tunnel below, the streets, and the sky roads on their deck.
 *
 * A first draft of the layout for the owner's sign-off: the land, the water, the whole road network and the
 * districts' outlines. Buildings, ramps and real carriageways come with the later phases. Every name is made up.
 */
import { cleanMap, type CityMap } from '../citymap';

export const PORT_MERIDIAN = 'port-meridian';

type P = [number, number];
const street = (id: string, kind: string, level: -1 | 0 | 1, pts: P[]) => ({ id, kind, level, pts });

/* ---------- The big roads, drawn first ---------- */
const BIG = [
  // The ring motorway: on the deck along the north, the shore and the south (over the harbour's mouth), on the
  // ground round the west. The two halves meet end to end
  street('ring-deck', 'motorway', 1, [[-120, -390], [60, -392], [200, -380], [270, -330], [288, -220], [285, -110], [283, 0], [285, 110], [290, 230], [270, 330], [200, 385], [60, 392], [-120, 390]]),
  street('ring-west', 'motorway', 0, [[-120, 390], [-250, 392], [-350, 372], [-392, 300], [-395, 150], [-390, 0], [-392, -150], [-385, -300], [-340, -372], [-250, -392], [-120, -390]]),
  // The spine: the sky road from the port's gate through the towers, coming down to the ground in the west
  street('spine', 'avenue', 1, [[283, 0], [200, -12], [110, -8], [40, -15], [-60, -10], [-180, -16]]),
  street('spine-west', 'avenue', 0, [[-180, -16], [-280, -8], [-390, 0]]),
  // The drained channel: from the wasteland diagonally to the harbour, below street level
  street('channel', 'channel', -1, [[-340, 230], [-240, 190], [-140, 150], [-40, 120], [60, 95], [150, 80], [228, 75]]),
  // The tunnel: from the channel under the tower core to the ring's west side
  street('tunnel', 'avenue', -1, [[-140, 150], [-135, 60], [-150, -40], [-220, -100], [-300, -130], [-392, -150]]),
];

/* ---------- The Spires: wide avenues on a loose grid ---------- */
const SPIRES = [
  street('spires-first', 'avenue', 0, [[-148, -152], [-146, -60], [-140, 40], [-138, 115]]),
  street('spires-second', 'avenue', 0, [[-75, -185], [-72, -60], [-68, 40], [-64, 112]]),
  street('spires-third', 'avenue', 0, [[0, -152], [2, -60], [6, 40], [10, 105]]),
  street('spires-north', 'avenue', 0, [[-190, -150], [-75, -155], [40, -150], [120, -140]]),
  street('spires-cross', 'avenue', 0, [[-190, -80], [-72, -84], [40, -80]]),
  street('under-spine', 'street', 0, [[-180, -22], [-60, -16], [40, -20]]),
  street('spires-south', 'avenue', 0, [[-190, 55], [-68, 50], [40, 58]]),
  street('north-gate', 'avenue', 0, [[-75, -185], [-80, -290], [-90, -390]]),
  street('south-gate', 'avenue', 0, [[-64, 112], [-60, 200], [-70, 300], [-80, 391]]),
  street('spires-west', 'street', 0, [[-190, -150], [-192, -80], [-185, -18], [-190, 55]]),
  street('spires-east', 'street', 0, [[40, -150], [42, -80], [40, -20], [40, 58]]),
];

/* ---------- Lantern Row: the old town, bending round its canals ---------- */
const LANTERN = [
  street('row-north', 'street', 0, [[40, -80], [90, -95], [150, -90], [200, -100], [250, -140], [280, -175]]),
  street('row-south', 'street', 0, [[40, 58], [95, 62], [150, 55], [205, 58], [245, 125]]),
  street('row-west', 'street', 0, [[60, -148], [70, -90], [85, -20], [80, 40], [95, 62]]),
  street('row-east', 'street', 0, [[160, -170], [165, -90], [170, -15], [160, 55]]),
  street('row-link', 'street', 0, [[120, -140], [160, -170], [235, -180]]),
  street('lamp-lane', 'lane', 0, [[90, -95], [120, -40], [112, -12], [85, -20]]),
  street('net-lane', 'lane', 0, [[150, -90], [135, -45], [170, -15]]),
  street('quay-lane', 'lane', 0, [[85, -20], [125, -18], [170, -15], [222, -22]]),
  street('market-lane', 'lane', 0, [[80, 40], [120, 48], [160, 55]]),
  street('eel-walk', 'path', 0, [[120, -40], [135, -45]]),
  street('canal-walk', 'path', 0, [[70, -72], [150, -78], [222, -70]]),
  // The harbour's front, on foot: the canals' mouths to the south quay
  street('harbour-walk', 'path', 0, [[222, -70], [220, -22], [222, 44], [205, 58]]),
];

/* ---------- Breakwater: the port's lorry roads, north and south of the harbour ---------- */
const BREAKWATER = [
  street('quay-north', 'avenue', 0, [[210, -330], [225, -250], [235, -180], [230, -125]]),
  street('crane-road', 'street', 0, [[235, -180], [280, -175]]),
  street('stack-road', 'street', 0, [[225, -250], [285, -255]]),
  street('yard-north', 'street', 0, [[210, -330], [150, -300], [60, -290], [-80, -290]]),
  street('quay-south', 'avenue', 0, [[245, 125], [250, 200], [240, 280]]),
  street('slip-road', 'street', 0, [[240, 280], [215, 340], [160, 325], [150, 270]]),
  street('apron-south', 'street', 0, [[300, 205], [303, 245], [295, 285]]),
  street('gantry-road', 'street', 0, [[250, 200], [300, 205]]),
  street('reefer-road', 'street', 0, [[240, 280], [295, 285]]),
  street('yard-south', 'street', 0, [[240, 280], [150, 270], [40, 290], [-70, 300]]),
  street('mole-walk', 'path', 0, [[230, -125], [222, -70]]),
];

/* ---------- Ironside: industry in the north-west ---------- */
const IRONSIDE = [
  street('furnace-road', 'street', 0, [[-385, -300], [-330, -300], [-250, -290], [-170, -280], [-80, -290]]),
  street('pipe-road', 'street', 0, [[-250, -392], [-250, -290], [-245, -200], [-220, -100]]),
  street('slag-road', 'street', 0, [[-330, -300], [-335, -200], [-300, -130]]),
  street('coke-road', 'street', 0, [[-335, -200], [-245, -200], [-190, -150]]),
  street('ash-walk', 'path', 0, [[-300, -130], [-280, -8]]),
];

/* ---------- The Burn: the wasteland's tracks, and the way in from Arrivals ---------- */
const BURN = [
  street('arrivals-road', 'street', 0, [[-300, 255], [-250, 300], [-180, 330], [-120, 390]]),
  street('arrivals-loop', 'street', 0, [[-300, 255], [-350, 300], [-350, 372]]),
  street('scrap-track', 'lane', 0, [[-392, 150], [-320, 160], [-250, 172]]),
  street('wreck-track', 'lane', 0, [[-190, 55], [-230, 60], [-260, 120], [-320, 160]]),
  street('dust-track', 'lane', 0, [[-230, 60], [-280, -8]]),
  street('fence-track', 'lane', 0, [[-320, 160], [-300, 255]]),
  street('bank-track', 'lane', 0, [[-250, 172], [-180, 150], [-138, 115]]),
];

export const portMeridian = (): CityMap => {
  const map = cleanMap({
    id: PORT_MERIDIAN,
    name: 'Port Meridian',
    size: [900, 900],
    theme: 'neon',
    sky: 'night',
    spawn: { at: [-300, 268], yaw: Math.PI },
    // The land rises gently to the west
    hills: [
      { id: 'west-rise', at: [-400, -90], radius: 260, height: 13 },
      { id: 'burn-rise', at: [-430, 120], radius: 170, height: 8 },
      { id: 'slag-heap', at: [-290, -250], radius: 45, height: 7 },
    ],
    water: [
      // The sea, with the harbour's basin cut in between the two halves of the port
      { id: 'sea', kind: 'sea', poly: [[450, -450], [330, -450], [312, -330], [330, -200], [300, -128], [242, -112], [226, -40], [230, 40], [250, 110], [310, 130], [335, 220], [312, 340], [330, 450], [450, 450]] },
      // The old town's canals, in from the harbour
      { id: 'north-canal', kind: 'river', poly: [[236, -66], [150, -72], [72, -64], [72, -55], [150, -62], [236, -56]] },
      { id: 'south-canal', kind: 'river', poly: [[232, 20], [140, 28], [62, 22], [62, 31], [140, 38], [232, 30]] },
      { id: 'cross-canal', kind: 'river', poly: [[104, -62], [114, -62], [116, 24], [106, 24]] },
    ],
    streets: [...BIG, ...SPIRES, ...LANTERN, ...BREAKWATER, ...IRONSIDE, ...BURN],
    districts: [
      { id: 'breakwater-north', kind: 'port', name: 'Breakwater', poly: [[205, -388], [300, -386], [318, -330], [300, -130], [240, -114], [204, -150], [198, -300]] },
      { id: 'breakwater-south', kind: 'port', name: 'Breakwater', poly: [[246, 114], [310, 134], [333, 220], [310, 345], [205, 384], [200, 300], [216, 180]] },
      { id: 'lantern-row', kind: 'oldtown', name: 'Lantern Row', poly: [[46, -166], [198, -152], [238, -108], [224, -40], [228, 70], [150, 76], [54, 92]] },
      { id: 'spires', kind: 'towers', name: 'The Spires', poly: [[-196, -188], [40, -190], [46, -166], [54, 92], [-40, 114], [-142, 140], [-196, 60]] },
      { id: 'ironside', kind: 'industry', name: 'Ironside', poly: [[-386, -386], [-100, -386], [-110, -280], [-196, -192], [-205, -110], [-386, -140]] },
      { id: 'burn', kind: 'wasteland', name: 'The Burn', poly: [[-386, 20], [-205, 40], [-150, 150], [-110, 300], [-120, 384], [-240, 384], [-252, 215], [-386, 190]] },
      { id: 'arrivals', kind: 'arrivals', name: 'Arrivals', poly: [[-386, 196], [-256, 220], [-244, 384], [-350, 370], [-390, 300]] },
    ],
    places: [
      { id: 'arrivals', kind: 'airport', name: 'Arrivals', at: [-300, 292], yaw: Math.PI },
      { id: 'meridian-spire', kind: 'landmark', name: 'Meridian Spire', at: [-36, -48], yaw: 0 },
      { id: 'bank-jump', kind: 'jump', name: 'Bank Jump', at: [-200, 200], yaw: -0.6 },
      { id: 'scrap-jump', kind: 'jump', name: 'Scrap Jump', at: [-285, 130], yaw: 1.2 },
      { id: 'gap-jump', kind: 'jump', name: 'The Gap', at: [150, -10], yaw: -1.57 },
    ],
  });
  if (!map) throw new Error('port-meridian: no map');
  return map;
};
