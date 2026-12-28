// The crowd's spare slots (life.ts `addPeople()`, index.ts's `reserve`: 590, phones 300) taking every district chunk's
// people at once: the shots and a long walk load every chunk, and the slots are never given back, so the last chunk in
// (the village's: Aldwyn's Green Rec's people, docs/rec-plan.md, the allotments', docs/allotments-plan.md, and the
// community centre's, docs/centre-plan.md, and the corner shops', docs/shops-plan.md, and the bungalows', docs/bungalows-plan.md) must still find room. Each list as its chunk trims it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SUN_IDLE, SUN_PEOPLE } from '../src/scripts/city3d/sunlife';
import { STRIP_IDLE } from '../src/scripts/city3d/striplife';
import { PORCH_SITTERS } from '../src/scripts/city3d/lot9homes';
import { CAMP_PEOPLE } from '../src/scripts/city3d/lot9camp';
import { DOCK_PEOPLE } from '../src/scripts/city3d/dockslife';
import { LEISURE_IDLE, LEISURE_PEOPLE } from '../src/scripts/city3d/crestleisure';
import { BASE_IDLE, BASE_MOVERS } from '../src/scripts/city3d/airbaselife';
import { DINERS, RAMBLE_PEOPLE, bandPeople, listeners } from '../src/scripts/city3d/parkcrowd';
import { CARTS, FURNITURE, GALLERY, GOLFERS } from '../src/scripts/city3d/golflife';
import { REC_IDLE, REC_MOVERS } from '../src/scripts/city3d/recdress';
import { ALLOT_IDLE, ALLOT_MOVERS } from '../src/scripts/city3d/allotdress';
import { CENTRE_IDLE, CENTRE_MOVERS } from '../src/scripts/city3d/centredress';
import { SHOP_IDLE, SHOP_MOVERS } from '../src/scripts/city3d/shopdress';
import { BUNG_IDLE, BUNG_MOVERS } from '../src/scripts/city3d/bungalowdress';
import { GATE_IDLE, GATE_MOVERS } from '../src/scripts/city3d/gatesquare';
import { LARK_IDLE, LARK_MOVERS } from '../src/scripts/city3d/larklife';

type Trimmed = { trim?: boolean };
const every = (low: boolean) => <T,>(l: readonly T[]) => (low ? l.filter((_, i) => i % 2 === 0).length : l.length);
const movers = (low: boolean) => (l: readonly Trimmed[]) => l.filter((p) => !(low && p.trim)).length;

function count(low: boolean) {
  const [half, kept] = [every(low), movers(low)];
  const day = () => 0;
  const by: Record<string, number> = {
    sunridge: half(SUN_IDLE) + kept(SUN_PEOPLE),
    strip: half(STRIP_IDLE),
    lot9: half([...PORCH_SITTERS, ...CAMP_PEOPLE]),
    docks: DOCK_PEOPLE.length,
    crest: half(LEISURE_IDLE) + kept(LEISURE_PEOPLE),
    airbase: half(BASE_IDLE) + kept(BASE_MOVERS),
    park: bandPeople(day).length + half(listeners(day)) + half(DINERS) + 1 + kept(RAMBLE_PEOPLE),
    golf: FURNITURE.length * (low ? GALLERY.low : GALLERY.per) + kept(GOLFERS) + kept(CARTS) + 1,
    rec: half(REC_IDLE) + kept(REC_MOVERS),
    allotments: half(ALLOT_IDLE) + kept(ALLOT_MOVERS),
    centre: half(CENTRE_IDLE) + kept(CENTRE_MOVERS),
    shops: half(SHOP_IDLE) + kept(SHOP_MOVERS),
    bungalows: half(BUNG_IDLE) + kept(BUNG_MOVERS),
    gates: (low ? GATE_IDLE.filter((_, i) => i % 3 === 0).length : GATE_IDLE.length) + kept(GATE_MOVERS),
    larkhill: (low ? LARK_IDLE.filter((_, i) => i % 3 === 0).length : LARK_IDLE.length) + kept(LARK_MOVERS),
  };
  return { by, all: Object.values(by).reduce((a, b) => a + b, 0) };
}

test("the crowd's spare slots take every chunk's people at once, the village's last in with them (590, phones 300)", () => {
  const tiers = readFileSync(new URL('../src/scripts/city3d/index.ts', import.meta.url), 'utf8');
  const reserve = (tier: string) => Number(new RegExp(`\\b${tier}: \\{[^}]*\\breserve: (\\d+)`).exec(tiers)![1]);
  for (const [low, slots] of [[false, reserve('high')], [false, reserve('medium')], [true, reserve('low')]] as const) {
    const { by, all } = count(low);
    assert.ok(all <= slots, `${all} people for ${slots} spare slots${low ? ' on phones' : ''}: ${JSON.stringify(by)}`);
  }
});
