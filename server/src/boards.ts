/*
 * The kill leaderboards: one Durable Object for the whole game. Every city
 * sends it what happened every few seconds (room.ts); the counting is
 * boarddb.ts's.
 */
import { DurableObject } from 'cloudflare:workers';
import type { Board, BoardId } from '../../src/scripts/net/boards';
import { createBoardDb, type BoardEvent } from './boarddb';
import type { Env } from './index';

export class Boards extends DurableObject<Env> {
  private db = createBoardDb((sql, ...args) => this.ctx.storage.sql.exec(sql, ...args).toArray());

  /** All of a batch or none of it, so a city can send one again */
  async record(events: BoardEvent[]) {
    this.ctx.storage.transactionSync(() => this.db.record(events));
  }
  /** From accounts.ts: this player's deleted */
  async drop(key: string) {
    this.ctx.storage.transactionSync(() => this.db.drop(key, Date.now()));
  }
  async read(b: BoardId, key: string): Promise<Board> {
    return this.db.read(b, key, Date.now());
  }
}
