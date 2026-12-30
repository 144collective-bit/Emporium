// Other players' vehicles in the road (remoteveh.ts `inRoad()`, life.ts `bodies.others`): what the traffic stops short
// of and your own car bumps. (The traffic drove straight through them: each player's traffic is their own.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inRoad } from '../src/scripts/city3d/remoteveh';
import { vehFace } from '../src/scripts/net/protocol';
import { CARS } from '../src/scripts/city3d/carspec';
import { BIKES } from '../src/scripts/city3d/mybike';
import { PLAYER_BIKES, PLAYER_CARS } from '../src/scripts/city3d/vehicleids';

test("another player's car, bike or kart takes up its own length and width where it is, facing as they drive", () => {
  for (const id of PLAYER_CARS) {
    const b = inRoad({ k: 'car', id, p: 'white' } as never, 3, 0.02, 40, vehFace(1.2), 6)!;
    assert.deepEqual([b.x, b.y, b.z, b.len, b.w, b.on], [3, 0.02, 40, CARS[id].L, CARS[id].W, true]);
    assert.ok(Math.abs(b.yaw - 1.2) < 1e-9);
    assert.ok(b.r > 0.5 && b.r <= 1);
    assert.equal(b.parked, false);
  }
  for (const id of PLAYER_BIKES) assert.equal(inRoad({ k: 'bike', id, p: 'white' } as never, 0, 0, 0, 0, 0)!.len, BIKES[id].L);
  assert.ok(inRoad({ k: 'kart', id: 'sprint', p: 'white' } as never, 0, 0, 0, 0, 0)!.parked);
});

test('an aircraft or a boat is never in the road', () => {
  for (const k of ['plane', 'boat']) assert.equal(inRoad({ k, id: 'prop', p: 'white' } as never, 0, 0, 0, 0, 0), null);
});
