/*
 * The four colour schemes of the bungalows a deed opens (docs/deeds-plan.md, the owner's call 2026-12-26), and which home
 * has which: four homes each, no two of a scheme near each other. One room, one set of furniture; only its paint
 * changes. DOM-free, in the deeds' own chunk; deedroom3d.ts paints with it.
 */
export interface DeedLook {
  /** The walls, and the lounge's side of the partition */
  wall: string;
  feature: string;
  /** The sofa, its base in shade, its two cushions */
  sofa: string;
  sofaDark: string;
  cushions: readonly [string, string];
  /** The rug's border */
  rug: string;
  /** The lounge's curtains, the bedroom's, the bath's */
  curtains: readonly [string, string, string];
  /** The kitchen's units and their doors */
  units: string;
  unitDoors: string;
  /** The bed's cover and its fold */
  bed: string;
  bedFold: string;
  /** The front door's inside and its panels */
  door: string;
  doorPanels: string;
  /** Floors: the boards' two, the kitchen's two, the bedroom's, the bathroom's */
  boards: readonly [string, string];
  lino: readonly [string, string];
  carpet: string;
  bathFloor: string;
  /** The bathroom's walls and the kitchen's splashback */
  tile: string;
  /** The furniture's wood */
  wood: string;
}

export const LOOKS = {
  // Blue and teal, pink and gold: the first home's, as it was built
  harbour: {
    wall: '#e9dcc4', feature: '#31548a', sofa: '#1f8f8c', sofaDark: '#176e6c', cushions: ['#e0508f', '#e2ad3b'], rug: '#e0508f',
    curtains: ['#e2ad3b', '#e0508f', '#e0508f'], units: '#31548a', unitDoors: '#3b63a0', bed: '#31548a', bedFold: '#e2ad3b', door: '#e0508f', doorPanels: '#c43f7b',
    boards: ['#b07b4c', '#a47044'], lino: ['#d8d3c6', '#8fa3a8'], carpet: '#7d6a94', bathFloor: '#7f9aa1', tile: '#cfe3e4', wood: '#8a5a34',
  },
  // Greens and burnt orange, light wood
  orchard: {
    wall: '#dfe2c6', feature: '#2f6b4a', sofa: '#d0703a', sofaDark: '#a5542a', cushions: ['#f0d9a0', '#2f6b4a'], rug: '#d0703a',
    curtains: ['#d0703a', '#5f9a5a', '#e2ad3b'], units: '#3c7a55', unitDoors: '#4b8d65', bed: '#c9643a', bedFold: '#f0d9a0', door: '#2f6b4a', doorPanels: '#265a3e',
    boards: ['#c4935c', '#b88752'], lino: ['#e4dcc0', '#a9b58c'], carpet: '#9a8a5c', bathFloor: '#8c9a72', tile: '#e6e6cc', wood: '#a8733f',
  },
  // Plum and mustard on peach, a slate bedroom
  sunset: {
    wall: '#efd3bd', feature: '#7c355a', sofa: '#e0a836', sofaDark: '#b58423', cushions: ['#7c355a', '#e8735a'], rug: '#7c355a',
    curtains: ['#e8735a', '#e0a836', '#7c355a'], units: '#a34a5c', unitDoors: '#b65b6c', bed: '#7c355a', bedFold: '#e8735a', door: '#e8735a', doorPanels: '#cc5d46',
    boards: ['#94603f', '#885637'], lino: ['#e8d3c0', '#b98a80'], carpet: '#587089', bathFloor: '#a07a74', tile: '#f0dcd0', wood: '#6e4230',
  },
  // Cool grey and indigo, coral and cyan, dark boards
  midnight: {
    wall: '#cdd2dd', feature: '#56549a', sofa: '#d64f62', sofaDark: '#a93a4b', cushions: ['#38b6c6', '#f3e8d2'], rug: '#38b6c6',
    curtains: ['#38b6c6', '#d64f62', '#38b6c6'], units: '#464b63', unitDoors: '#565c78', bed: '#d64f62', bedFold: '#38b6c6', door: '#56549a', doorPanels: '#474584',
    boards: ['#6f5a52', '#645048'], lino: ['#c3c8d2', '#6f7690'], carpet: '#4a7078', bathFloor: '#66708a', tile: '#d3dcea', wood: '#54423c',
  },
} as const satisfies Record<string, DeedLook>;
export type LookId = keyof typeof LOOKS;

/** The sixteen bungalows' (their numbers in the list of homes, deedhomes.ts). A home's never changes once it's sold */
const BUNGALOW_LOOKS: Readonly<Record<LookId, readonly number[]>> = {
  harbour: [0, 2, 5, 14],
  orchard: [1, 3, 7, 9],
  sunset: [4, 8, 10, 12],
  midnight: [6, 11, 13, 15],
};
export function lookOf(home: string): LookId {
  const n = Number(/^bungalow-(\d+)$/.exec(home)?.[1] ?? NaN);
  return (Object.keys(LOOKS) as LookId[]).find((id) => BUNGALOW_LOOKS[id].includes(n)) ?? 'harbour';
}
