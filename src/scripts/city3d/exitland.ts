/**
 * The land the motorway's exits take (docs/exits-plan.md Phase 7a2b): the four interchanges' ramps in the street plan
 * (`PLAN` streets of kind `ramp`), each one's kerb `RAMP_CLEAR` further out, on a grid of tiles. What a district's own
 * ground (seams.ts) and the outskirts' sites keep off. Built the first time it's asked (the street plan's laid by then). DOM-free.
 */
import { PLAN } from './streetplan';
import { RAMP_CLEAR } from './viaduct';

const CELL = 1;
const key = (i: number, j: number) => (i + 2048) * 4096 + j + 2048;
let land: Set<number> | null = null;
function build() {
  const out = new Set<number>();
  for (const st of PLAN.streets) {
    if (st.kind !== 'ramp') continue;
    const r = st.half + RAMP_CLEAR;
    for (let k = 1; k < st.pts.length; k++) {
      const [a, b] = [st.pts[k - 1], st.pts[k]];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5));
      for (let t = 0; t <= n; t++) {
        const [x, z] = [a[0] + ((b[0] - a[0]) * t) / n, a[1] + ((b[1] - a[1]) * t) / n];
        for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) out.add(key(i, j));
      }
    }
  }
  return out;
}
/** Is x, z land the interchanges' ramps take (a ramp's kerb `RAMP_CLEAR` out, to a tile) */
export function rampLand(x: number, z: number): boolean {
  land ??= build();
  return land.has(key(Math.floor(x / CELL), Math.floor(z / CELL)));
}
