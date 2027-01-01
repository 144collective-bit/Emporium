/*
 * The base's vehicles you can take for a joyride (docs/airbase-breakin-plan.md Phase 2): where each stands, what it
 * is, its paint, and how it drives. DOM-free (the tests read it): airbase3d.ts draws the parked ones (one instanced
 * mesh a kind, so a taken one can leave its spot), drive.ts drives a taken one and sends it back when you get out.
 *
 * - The tanks and the ATVs by the motor pool (airbase.ts `PARKED_TANKS`, `PARKED_ATVS`), the jeeps by the HQ (in
 *   `PARKED_JEEPS`' bays, nose west), the trucks in the motor pool's yard (in their painted bays, nose south).
 * - Taken for a joyride only: nothing's saved; while one's out it's in `taken`, and its spot stands empty.
 * - Parked, they're soft (`loanCircles()`): you walk and drive round them as round your own parked car, rather than
 *   solid boxes (a taken one would start inside its own).
 */
import { ATV, HANGARS, MOTOR_POOL, OPEN_HANGAR, PARKED_ATVS, PARKED_JEEPS, PARKED_TANKS, TANK } from './airbase';
import { PARKED } from './airbasedress';
import type { Feel } from './drive-sim';
import { paintHex } from './mycar';
import type { PaintId } from './vehicleids';

export type LoanKind = 'tank' | 'atv' | 'jeep' | 'truck';
export interface Loan {
  id: string;
  kind: LoanKind;
  x: number;
  z: number;
  /** Its heading (the cars' convention: forward is (cos yaw, -sin yaw)) */
  yaw: number;
  paint: string;
  /** Camouflaged, its patches in this garage paint */
  camo?: PaintId;
}
const OLIVE = '#5d6b52';
const SAND = '#a8956a';
/** The Mud Busters', a bay each: army green, the same in camouflage, midnight black (the owner's three) */
const JEEPS: Pick<Loan, 'paint' | 'camo'>[] = [{ paint: paintHex('olive') }, { paint: paintHex('olive'), camo: 'forest' }, { paint: paintHex('black') }];
/** The trucks' bays: six along the yard, each truck's middle (the yard's own numbers, airbase3d.ts `motorPool()`) */
const TRUCK_BAYS = [0, 1, 2, 3, 4, 5].map((k) => [MOTOR_POOL[0] + 10 + k * 11, MOTOR_POOL[1] + 30.1] as const);

export const LOANS: Loan[] = [
  ...PARKED_TANKS.map(([x, z], i): Loan => ({ id: `tank-${i}`, kind: 'tank', x, z, yaw: -Math.PI / 2, paint: OLIVE })),
  ...PARKED_ATVS.map(([x, z], i): Loan => ({ id: `atv-${i}`, kind: 'atv', x, z, yaw: -Math.PI / 2, paint: i === 1 ? SAND : OLIVE })),
  ...PARKED_JEEPS.map((r, i): Loan => ({ id: `jeep-${i}`, kind: 'jeep', x: (r[0] + r[2]) / 2, z: (r[1] + r[3]) / 2, yaw: Math.PI, ...JEEPS[i % JEEPS.length] })),
  ...TRUCK_BAYS.map(([x, z], i): Loan => ({ id: `truck-${i}`, kind: 'truck', x, z, yaw: -Math.PI / 2, paint: OLIVE })),
];

/**
 * How each kind drives: its 0..1 numbers (drive-sim.ts `tune()`), its size and its feel. The tank slow, heavy and
 * sure-footed, slow to turn; the truck big and lazy; the jeep a quick, planted off-roader; the ATV rides as the bike
 * it is (the Dune Mule's, mybike.ts)
 */
export const LOAN_DRIVE: Record<Exclude<LoanKind, 'atv'>, { stats: { speed: number; accel: number; grip: number }; size: { L: number; W: number; wheelbase: number }; feel: Feel; name: string }> = {
  tank: { name: 'Tank', stats: { speed: 0.22, accel: 0.3, grip: 0.95 }, size: { L: TANK.L, W: TANK.W, wheelbase: TANK.L * 0.6 }, feel: { mass: 3, loose: 0.05, rwd: false, steerRate: 1.6, lock: 0.7 } },
  truck: { name: 'Army truck', stats: { speed: 0.42, accel: 0.3, grip: 0.55 }, size: { L: 3.4, W: 1.06, wheelbase: 2.3 }, feel: { mass: 2.2, loose: 0.2, rwd: true, steerRate: 2.0, lock: 0.55 } },
  jeep: { name: 'Mud Buster', stats: { speed: 0.62, accel: 0.62, grip: 0.72 }, size: { L: 2.3, W: 0.99, wheelbase: 1.5 }, feel: { mass: 1.6, loose: 0.15, rwd: false, steerRate: 2.6, lock: 0.64 } },
};
/** Its footprint's length and width (the ATV's the bike's) */
export const loanSize = (k: LoanKind) => (k === 'atv' ? { L: ATV.L, W: ATV.W } : LOAN_DRIVE[k].size);
export const LOAN_NAME: Record<LoanKind, string> = { tank: 'tank', atv: 'ATV', jeep: 'Mud Buster', truck: 'truck' };

/** The ones out on a joyride now (their spots stand empty), and who to tell when that changes (the drawing) */
export const taken = new Set<string>();
const listeners: (() => void)[] = [];
export function onTaken(f: () => void) {
  listeners.push(f);
}
export function setTaken(id: string, out: boolean) {
  if (out) taken.add(id);
  else taken.delete(id);
  for (const f of listeners) f();
}

/** A parked one's footprint as circles along it (for walking and driving round it), as the traffic's (drive.ts) */
export function loanCircles(l: Loan): { x: number; z: number; r: number }[] {
  const { L, W } = loanSize(l.kind);
  const r = W / 2;
  const reach = Math.max(0, L / 2 - r);
  const [fx, fz] = [Math.cos(l.yaw), -Math.sin(l.yaw)];
  const n = Math.max(2, Math.ceil(reach / r) + 1);
  return Array.from({ length: n }, (_, i) => {
    const o = -reach + (2 * reach * i) / (n - 1);
    return { x: l.x + fx * o, z: l.z + fz * o, r };
  });
}
/** The parked ones (not out) within `reach` of a point */
export const parkedLoansNear = (x: number, z: number, reach: number) => LOANS.filter((l) => !taken.has(l.id) && Math.abs(l.x - x) < reach && Math.abs(l.z - z) < reach);
/** The nearest one parked to a point, and how far from its edge (Infinity if none within 12) */
export function nearestLoan(x: number, z: number): { loan: Loan; d: number } | null {
  let best: { loan: Loan; d: number } | null = null;
  for (const l of parkedLoansNear(x, z, 12)) {
    const d = Math.min(...loanCircles(l).map((c) => Math.hypot(c.x - x, c.z - z) - c.r));
    if (!best || d < best.d) best = { loan: l, d };
  }
  return best;
}

/**
 * The aircraft you can take (Phase 3): the fighters on the shelters' stubs and the utility helicopters on the apron
 * (airbasedress.ts `PARKED`; not the one in the open hangar, whose doors your own jet uses), flown as the Arcwing and
 * the Rotorhound are; `index` is its place in `PARKED` (its instance in the base's fleets)
 */
export interface AirLoan {
  id: string;
  index: number;
  plane: 'fighter' | 'chopper';
  x: number;
  z: number;
  yaw: number;
  livery: string;
}
export const AIR_LOANS: AirLoan[] = PARKED.flatMap((p, index): AirLoan[] => {
  const [x, z, yaw] = p.at;
  if (p.kind === 'utility') return [{ id: `air-${index}`, index, plane: 'chopper', x, z, yaw, livery: p.livery }];
  if (p.kind === 'fighter' && !inOpenHangar(x, z)) return [{ id: `air-${index}`, index, plane: 'fighter', x, z, yaw, livery: p.livery }];
  return [];
});
function inOpenHangar(x: number, z: number) {
  const [x0, z0, x1, z1] = HANGARS[OPEN_HANGAR];
  return x > x0 && x < x1 && z > z0 && z < z1;
}
