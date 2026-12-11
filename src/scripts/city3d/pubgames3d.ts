/*
 * A game at the Brook & Lantern's table or oche, drawn (docs/pub-games-plan.md; where everything is, pubgames.ts): the
 * pieces (tablegame3d.ts, at the pub's size) put in the scene when he starts playing there and taken out when he's
 * done, the camera behind the cue or over his shoulder at the oche, the regular he plays named in the game's lines.
 * In the village's chunk with pubgames.ts (village3d.ts sets pubroom.ts `PUB_PLAY.spot` to `pubSpot()`); the arcade
 * screen runs it at `@pub` (arcade-ui.ts `ArcadeSpot`).
 */
import * as THREE from 'three';
import { neon, toon } from './kit';
import type { ArcadeSpot } from './arcade-ui';
import { PUB_CLOTH, PUB_INTO, PUB_OCHE, PUB_PIECES, PUB_RAIL, PUB_TABLE_K, PUB_TURN, pubBoardPoint, pubDartsView, pubPoolView, pubStand, pubTablePoint, rivalLine, type PubGame } from './pubgames';
import { PUB_PLAY } from './pubroom';
import { cueCam, cueStanceAt, dartStanceAt, tablePieces, type BoardAt, type DartsState, type PoolState, type TableAt, type TablePieces } from './tablegame3d';

let group: THREE.Group | null = null;
let pieces: TablePieces | null = null;
const tableOf = (g: 'pool8' | 'pool9'): TableAt => ({ game: g, k: PUB_TABLE_K, turn: PUB_TURN, cloth: PUB_CLOTH, rail: PUB_RAIL, point: pubTablePoint });
const BOARD: BoardAt = { into: PUB_INTO, oche: PUB_OCHE, point: pubBoardPoint };
/** First person at the oche (the arcade's last view asked): your darts thrown from his hand (docs/table-fp-plan.md) */
let dartsFp = false;
const dartsStance = (g: PubGame, s: unknown) => {
  const at = pubStand(g);
  return dartStanceAt(BOARD, { x: at.x, y: at.y, z: at.z }, s as DartsState | null);
};
const lights = new Map<string, THREE.Material>();
const light = (c: string) => lights.get(c) ?? (lights.set(c, neon(c, 0.7, 1.1)), lights.get(c)!);

/** The pub's spot for a game: where he stands, the camera, the pieces shown, the regular for the house */
export function pubSpot(g: PubGame, scene: THREE.Object3D, low: boolean): ArcadeSpot {
  const pool = g === 'pool8' || g === 'pool9';
  const lining = (st: PoolState | null) => {
    const c = st?.balls.find((b) => b.n === 0 && b.on);
    return st && c && (st.phase === 'aim' || st.phase === 'charge' || st.phase === 'house') ? { x: c.x, z: c.z, aim: st.aim } : null;
  };
  return {
    stand: pubStand(g),
    view: pool ? pubPoolView(g, null) : pubDartsView(),
    enter() {
      if (!group) {
        group = new THREE.Group();
        group.name = 'pub-games';
        pieces = tablePieces(group, { tables: 1, k: PUB_TABLE_K, s: PUB_PIECES, low, steel: toon('#b9c0c8'), light });
      }
      scene.add(group);
      PUB_PLAY.darts = !pool;
      this.show(null);
    },
    show(s) {
      if (!pieces) return;
      // (your shot: the cue lies in his hands)
      if (pool) pieces.pool(0, tableOf(g), s as PoolState | null, !s, cueStanceAt(tableOf(g), s as PoolState | null, PUB_PIECES));
      else pieces.board(s ? BOARD : null, s as DartsState | null, s && dartsFp ? dartsStance(g, s) : null);
    },
    cam(s, first = false) {
      if (!pool) {
        // (first person: from his eyes at the oche, the dart in his hand)
        dartsFp = first;
        const st = first ? dartsStance(g, s) : null;
        return st ? { eye: st.eye, at: st.at, dart: st } : pubDartsView();
      }
      // (your shot: down the cue, docs/table-fp-plan.md)
      return cueCam(tableOf(g), s as PoolState | null, first, PUB_PIECES) ?? pubPoolView(g, lining(s as PoolState | null));
    },
    leave() {
      this.show(null);
      group?.removeFromParent();
      PUB_PLAY.darts = false;
    },
    rename: (line) => rivalLine(g, line),
  };
}
