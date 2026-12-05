// The Rampart's court along Fennel Way (rampartcourt.ts; docs/endswood-repair-plan.md Phase 2): its beds on the flats'
// paving north of the road, off every street's pavement, clear of the slab, its stair cages and the community centre;
// its trees in the beds, its benches on the paving beside them; nothing solid on a footpath.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURT_BEDS, RAMPART_COURT, RAMPART_COURT_SOLIDS } from '../src/scripts/city3d/rampartcourt';
import { BLOCKS, CAGES, CAGE } from '../src/scripts/city3d/southblocks';
import { CENTRE, COMMUNITY_CENTRE, SEMIS, SEMI, lotRing } from '../src/scripts/city3d/council';
import { FENNEL_WAY, FOOTPATHS, PATH_HALF, SOUTH_BLOCKS, SOUTH_STREETS, type Pt } from '../src/scripts/city3d/south';
import { distTo, inside } from '../src/scripts/city3d/streetfaces';

const cageFoot = (c: (typeof CAGES)[number]): Pt[] => [c.at(0, -CAGE.half), c.at(CAGE.len, -CAGE.half), c.at(CAGE.len, CAGE.half), c.at(0, CAGE.half)];
const feet = (): Pt[][] => [...BLOCKS.map((b) => b.foot), ...CAGES.map(cageFoot), ...(COMMUNITY_CENTRE ? [lotRing(COMMUNITY_CENTRE, 0, CENTRE.depth)] : []), ...SEMIS.map((s) => lotRing(s, SEMI.front, SEMI.depth + SEMI.rear))];

test('the court\'s beds: on the estate\'s paving north of Fennel Way, off the pavements, clear of what stands there', () => {
  assert.equal(COURT_BEDS.length, 3);
  const estate = SOUTH_BLOCKS.filter((b) => b.zone === 'estate');
  for (const bed of COURT_BEDS) {
    for (const p of bed.ring) {
      assert.ok(estate.some((b) => inside(b.poly, p)), `a bed's edge off the estate's paving at ${p}`);
      for (const s of SOUTH_STREETS) assert.ok(distTo(s.pts, p) - s.half > (s.id === FENNEL_WAY.id ? RAMPART_COURT.back - 0.2 : 2), `a bed on ${s.name}'s pavement`);
      for (const f of feet()) assert.ok(!inside(f, p) && distTo(f, p, true) > 1.2, `a bed against a building at ${p}`);
      for (const f of FOOTPATHS) assert.ok(distTo(f.pts, p) > PATH_HALF + 0.5, 'a bed over a footpath');
    }
    assert.ok(bed.trees.length >= 2);
    for (const t of bed.trees) assert.ok(inside(bed.ring, t) && distTo(bed.ring, t, true) > 0.6, 'a tree off its bed');
    for (const q of bed.benches) {
      const p: Pt = [q.x, q.z];
      assert.ok(!inside(bed.ring, p), 'a bench in the bed');
      assert.ok(distTo(bed.ring, p, true) < 1.5, 'a bench away from its bed');
      // (facing its bed: a step forward is nearer it)
      const fwd: Pt = [q.x + Math.sin(q.yaw) * 0.5, q.z + Math.cos(q.yaw) * 0.5];
      assert.ok(distTo(bed.ring, fwd, true) < distTo(bed.ring, p, true), 'a bench with its back to its bed');
    }
  }
  // (no ruler's edge: the slab side of a bed is no straight line)
  for (const bed of COURT_BEDS) {
    const far = bed.ring.slice(bed.ring.length / 2);
    const [a, c] = [far[0], far[far.length - 1]];
    const off = Math.max(...far.map((p) => Math.abs((c[0] - a[0]) * (p[1] - a[1]) - (c[1] - a[1]) * (p[0] - a[0])) / Math.hypot(c[0] - a[0], c[1] - a[1])));
    assert.ok(off > 0.6, `a bed's back edge straight (${off.toFixed(2)})`);
  }
});

test('the court\'s solids: its trees and benches, clear of the buildings and of each other, none on a street or a path', () => {
  assert.equal(RAMPART_COURT_SOLIDS.length, COURT_BEDS.reduce((n, b) => n + b.trees.length + b.benches.length, 0));
  RAMPART_COURT_SOLIDS.forEach((s, i) => {
    const c: Pt = [(s[0] + s[2]) / 2, (s[1] + s[3]) / 2];
    for (const f of feet()) assert.ok(!inside(f, c) && distTo(f, c, true) > 1.5, `solid ${i} against a building`);
    for (const st of SOUTH_STREETS) assert.ok(distTo(st.pts, c) - st.half > 2, `solid ${i} by ${st.name}`);
    for (const f of FOOTPATHS) assert.ok(distTo(f.pts, c) > PATH_HALF + 1, `solid ${i} on a footpath`);
    RAMPART_COURT_SOLIDS.forEach((o, j) => {
      if (j > i) assert.ok(s[2] < o[0] || o[2] < s[0] || s[3] < o[1] || o[3] < s[1], `solids ${i} and ${j} in one another`);
    });
  });
});
