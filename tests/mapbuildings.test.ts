// A map city's buildings (mapbuildings.ts, docs/meridian-plan.md "The buildings"): Port Meridian dense with them, in
// each district's character; none on a road at any level, in the water, a park or a roundabout, none on another;
// bridges over the streets high enough to pass under and never under a deck; the monorail through some of them,
// its tunnel round both tracks; and every road still drivable end to end with them standing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inPoly, type Pt } from '../src/scripts/city3d/citymap';
import { isLoop, nearestAlong, pointAt, roadsOf } from '../src/scripts/city3d/maproads';
import { BUILDING_MAX, CLEAR, buildingBlocks, buildingsOf, cityOf, type Building } from '../src/scripts/city3d/mapbuildings';
import { MONO, beamAt, monoOf } from '../src/scripts/city3d/mapmono';
import { SPIRE_H } from '../src/scripts/city3d/maplandmarks';
import { portMeridian } from '../src/scripts/city3d/maps/port-meridian';

const map = portMeridian();
const roads = roadsOf(map);
const { mono, city } = cityOf(map, roads);
const corner = (b: Building, u: number, v: number): Pt => [b.x + Math.cos(b.yaw) * u - Math.sin(b.yaw) * v, b.z + Math.sin(b.yaw) * u + Math.cos(b.yaw) * v];
/** Points over a building's footprint: its corners, its edges, its middle */
const over = (b: Building) => {
  const out: Pt[] = [];
  for (const u of [-0.5, -0.25, 0, 0.25, 0.5]) for (const v of [-0.5, -0.25, 0, 0.25, 0.5]) out.push(corner(b, u * b.w, v * b.d));
  return out;
};

test('dense: thousands of buildings, every district with its own, The Spires the tallest, all well under the Spire', () => {
  assert.ok(city.buildings.length > 1500, `${city.buildings.length} buildings`);
  const by = (k: string) => city.buildings.filter((b) => b.district === k);
  for (const k of ['towers', 'oldtown', 'industry', 'port', 'arrivals']) assert.ok(by(k).length > 20, `${k}: ${by(k).length}`);
  const mean = (list: Building[]) => list.reduce((a, b) => a + b.h, 0) / list.length;
  assert.ok(mean(by('towers')) > mean(by('oldtown')) * 2, 'The Spires stand far over Lantern Row');
  assert.ok(mean(by('industry')) < 20);
  for (const b of city.buildings) {
    assert.ok(b.h <= BUILDING_MAX && b.base + b.h < SPIRE_H * 0.85, 'under the Spire');
    assert.ok(b.tiers[0].y0 === 0 && b.tiers[b.tiers.length - 1].y1 === b.h);
    for (const t of b.tiers) assert.ok(t.y1 > t.y0 && b.w / 2 - t.inset >= 1.9 && b.d / 2 - t.inset >= 1.9, 'each tier stands, and is a room wide');
  }
  // The same city every time
  const again = buildingsOf(map, roads, monoOf(map, roads));
  assert.equal(again.buildings.length, city.buildings.length);
  assert.deepEqual(again.buildings[500], city.buildings[500]);
});

test('nothing stands on a road at any level, in the water, a park, a roundabout\'s island, or by the monorail', () => {
  const loops = roads.lines.filter(isLoop);
  const bad: string[] = [];
  for (const b of city.buildings)
    for (const p of over(b)) {
      if (roads.at(p[0], p[1], 0.2).length) bad.push(`a building at ${b.x.toFixed(0)}, ${b.z.toFixed(0)} is on ${roads.at(p[0], p[1], 0.2)[0].id}`);
      else if (roads.wet(p[0], p[1])) bad.push(`a building at ${b.x.toFixed(0)}, ${b.z.toFixed(0)} is in the water`);
      else if (map.zones.some((z) => inPoly(z.poly, p))) bad.push(`a building at ${b.x.toFixed(0)}, ${b.z.toFixed(0)} is in a park`);
      else if (loops.some((l) => inPoly(l.pts, p))) bad.push(`a building at ${b.x.toFixed(0)}, ${b.z.toFixed(0)} is on a roundabout's island`);
      else if (!b.bore)
        for (const ml of mono.lines)
          if (nearestAlong(roads.lines[ml.line], p[0], p[1]).off < MONO.gauge / 2 + MONO.car.W / 2 + 0.5) bad.push(`a building at ${b.x.toFixed(0)}, ${b.z.toFixed(0)} is in the monorail's way`);
      if (bad.length > 5) break;
    }
  assert.deepEqual(bad, []);
  // Not on the arrivals pad, nor where you arrive
  const pad = map.places.find((p) => p.kind === 'airport')!;
  for (const b of city.buildings) {
    assert.ok(Math.hypot(b.x - pad.at[0], b.z - pad.at[1]) > 30);
    assert.ok(Math.hypot(b.x - map.spawn.at[0], b.z - map.spawn.at[1]) > 12);
  }
});

test('no two buildings stand in each other', () => {
  const cell = new Map<string, number[]>();
  city.buildings.forEach((b, i) => {
    const k = `${Math.floor(b.x / 30)},${Math.floor(b.z / 30)}`;
    cell.set(k, [...(cell.get(k) ?? []), i]);
  });
  const inside = (b: Building, p: Pt, shrink: number) => {
    const [dx, dz] = [p[0] - b.x, p[1] - b.z];
    const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
    return Math.abs(dx * c + dz * s) < b.w / 2 - shrink && Math.abs(-dx * s + dz * c) < b.d / 2 - shrink;
  };
  let pairs = 0;
  city.buildings.forEach((a, i) => {
    const [cx, cz] = [Math.floor(a.x / 30), Math.floor(a.z / 30)];
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        for (const j of cell.get(`${cx + dx},${cz + dz}`) ?? []) {
          if (j <= i) continue;
          const b = city.buildings[j];
          pairs++;
          assert.ok(!over(a).some((p) => inside(b, p, 0.05)) && !over(b).some((p) => inside(a, p, 0.05)), `buildings ${i} and ${j} stand in each other`);
        }
  });
  assert.ok(pairs > 1000);
});

test('bridges over the streets: over a ground road, high enough to pass under, between two buildings, never under a deck', () => {
  assert.ok(city.spans.length >= 20, `${city.spans.length} bridges`);
  for (const s of city.spans) {
    const under = roads.at(s.x, s.z).filter((r) => r.rise < 0.5);
    assert.ok(under.length > 0, `a bridge at ${s.x.toFixed(0)}, ${s.z.toFixed(0)} is over a road`);
    const road = under[0];
    assert.ok(s.y0 - road.y >= Math.min(...Object.values(CLEAR).map(Number)) - 0.3, 'high enough to pass under');
    assert.ok(s.y1 > s.y0 + 3);
    // Nothing up in the air there: no deck, no monorail
    for (const v of [-0.4, 0, 0.4]) {
      const [px, pz] = [s.x - Math.sin(s.yaw) * v * s.across, s.z + Math.cos(s.yaw) * v * s.across];
      assert.ok(roads.at(px, pz).every((r) => r.y < s.y0), 'no road over or through it');
      for (const ml of mono.lines) assert.ok(nearestAlong(roads.lines[ml.line], px, pz).off > MONO.gauge / 2 + MONO.car.W, 'clear of the monorail');
    }
    // Each end goes into a building that stands taller than it
    for (const end of [-1, 1]) {
      const p: Pt = [s.x - Math.sin(s.yaw) * end * (s.across / 2 - 0.6), s.z + Math.cos(s.yaw) * end * (s.across / 2 - 0.6)];
      const b = city.buildings.find((q) => {
        const [dx, dz] = [p[0] - q.x, p[1] - q.z];
        return Math.abs(dx * Math.cos(q.yaw) + dz * Math.sin(q.yaw)) < q.w / 2 && Math.abs(-dx * Math.sin(q.yaw) + dz * Math.cos(q.yaw)) < q.d / 2;
      });
      assert.ok(b && b.base + b.h > s.y1, `a bridge at ${s.x.toFixed(0)}, ${s.z.toFixed(0)} ends in a building`);
    }
  }
});

test('the monorail through buildings: both tracks and their trains inside a tunnel through each', () => {
  const bores = city.buildings.filter((b) => b.bore);
  assert.ok(bores.length >= 3, `${bores.length} buildings the monorail runs through`);
  for (const b of bores) {
    const l = roads.lines[b.bore!.line];
    const mid = nearestAlong(l, b.x, b.z);
    assert.ok(mid.off < 1, 'the line runs through its middle');
    for (let u = -b.w / 2; u <= b.w / 2; u += 2)
      for (const side of [-1, 1] as const) {
        const q = beamAt(roads, l, mid.d + u, side);
        // (the beam under the tunnel's floor's top, the train's roof under its ceiling, both inside its breadth)
        assert.ok(q.y - MONO.beam.d >= b.bore!.y0 - 0.01, 'the beam is in the tunnel');
        assert.ok(q.y + MONO.car.floor + MONO.car.H <= b.bore!.y1, 'a train fits under its ceiling');
        const [dx, dz] = [q.x - b.x, q.z - b.z];
        const across = Math.abs(-dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw));
        assert.ok(across + MONO.car.W / 2 <= b.bore!.across / 2 + 0.2, 'a train fits between its walls');
      }
    assert.ok(b.bore!.y0 - b.base >= 3, 'a floor or more under it');
    assert.ok(b.base + b.h > b.bore!.y1 + 5, 'floors over it');
    assert.ok(b.d / 2 - b.bore!.across / 2 > 2.5, 'walls each side of it');
  }
});

test('what a car runs into: every building, from below the ground to its top or its tunnel, every bridge', () => {
  const blocks = buildingBlocks(city);
  assert.equal(blocks.length, city.buildings.length + city.spans.length);
  for (const b of blocks) assert.ok(b.top > b.foot && b.hw > 0 && b.hd > 0);
  // A bridge's block is all up in the air: a car on the road passes under it
  for (const s of city.spans) {
    const k = blocks.find((b) => b.x === s.x && b.z === s.z)!;
    const road = roads.at(s.x, s.z).find((r) => r.rise < 0.5)!;
    assert.ok(k.foot > road.y + 2);
  }
  void pointAt;
});
