// The emotes and phrases players send online (net/chat.ts, apart from profile-data.ts so the boot's code doesn't hold
// them): every emote the server lets through is one walk mode can play, the phrases are short and fixed, and the
// vehicle's facing walk.ts writes out (protocol.ts `vehFace()`) still turns back into its heading.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMOTES, PHRASES } from '../src/scripts/net/chat';
import { EMOTE_IDS } from '../src/scripts/city3d/emotes';
import { faceYaw, vehFace } from '../src/scripts/net/protocol';

test('every emote sent online is one walk mode plays, and the other way round', () => {
  assert.deepEqual(EMOTES.map((e) => e.id).sort(), [...EMOTE_IDS].sort());
  for (const e of EMOTES) assert.ok(e.label.length > 0 && e.icon.length > 0, e.id);
});

test('the phrases are a short fixed list, each a few words, none repeated', () => {
  assert.ok(PHRASES.length > 0 && PHRASES.length <= 16);
  assert.equal(new Set(PHRASES).size, PHRASES.length);
  for (const p of PHRASES) assert.ok(p.length > 0 && p.length <= 24, p);
});

test("a vehicle's facing, written out in walk.ts as its heading plus a quarter turn, is protocol.ts vehFace()", () => {
  for (const yaw of [-3, -1.2, 0, 0.7, 2.5]) {
    assert.equal(yaw + Math.PI / 2, vehFace(yaw));
    assert.ok(Math.abs(faceYaw(vehFace(yaw)) - yaw) < 1e-12);
  }
});
