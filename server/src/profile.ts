/*
 * A player's profile: one Durable Object per player, addressed by the hash of
 * the wallet they log in with (keys.ts). Holds the player name, wardrobe look,
 * rifle finish and lifetime score; the rank comes from the score.
 *
 * Everything that comes in is checked against the shared lists in
 * profile-data.ts, so a profile can only ever hold allowed values.
 */
import { DurableObject } from 'cloudflare:workers';
import { DEFAULT_LOOK, cleanLook, guestName, rankFor, skinUnlocked, type Look, type SkinId } from '../../src/scripts/net/profile-data';
import type { OwnProfile } from '../../src/scripts/net/protocol';
import { weaponUnlocked, type WeaponId } from '../../src/scripts/city3d/combat-sim';
import type { Env } from './index';

interface Stored {
  name: string;
  look: Look;
  skin: SkinId;
  total: number;
  weapon?: WeaponId;
  /** The wallet this profile belongs to (none on a guest's, from when guests could play online) */
  wallet?: string;
  created: number;
  seen: number;
}

/** Made this recently, a profile may be undone (`unmake()`) */
const NEW = 60_000;

export class Profile extends DurableObject<Env> {
  private p: Stored | null = null;

  private async load() {
    this.p ??= (await this.ctx.storage.get<Stored>('profile')) ?? null;
    return this.p;
  }
  private async save(p: Stored) {
    this.p = p;
    await this.ctx.storage.put('profile', p);
  }
  private view(p: Stored): OwnProfile {
    const weapon = weaponUnlocked(p.weapon, p.total) ? p.weapon! : 'rifle';
    // Cleaned on the way out too: looks saved by an older version get today's fields
    return { name: p.name, look: cleanLook(p.look), skin: p.skin, total: Math.floor(p.total), rank: rankFor(p.total).id, weapon, wallet: p.wallet, since: p.created };
  }

  /** Load the wallet's profile, making a fresh one on its first visit */
  async open(wallet: string): Promise<OwnProfile> {
    const now = Date.now();
    const p = (await this.load()) ?? { name: guestName(Math.random), look: { ...DEFAULT_LOOK }, skin: 'olive' as const, total: 0, wallet, created: now, seen: now };
    p.seen = now;
    await this.save(p);
    return this.view(p);
  }

  async setLook(look: unknown) {
    const p = (await this.load())!;
    p.look = cleanLook(look);
    await this.save(p);
    return this.view(p);
  }

  async setSkin(skin: unknown) {
    const p = (await this.load())!;
    if (typeof skin === 'string' && skinUnlocked(skin as SkinId, p.total)) p.skin = skin as SkinId;
    await this.save(p);
    return this.view(p);
  }

  /** Remember the gun last taken at the store (only one the score has unlocked) */
  async setWeapon(w: unknown) {
    const p = (await this.load())!;
    if (weaponUnlocked(w, p.total)) p.weapon = w as WeaponId;
    await this.save(p);
    return this.view(p);
  }

  async rename() {
    const p = (await this.load())!;
    p.name = guestName(Math.random);
    await this.save(p);
    return this.view(p);
  }

  /** The player's record is deleted: nothing of it stays. Their next log-in starts a fresh one */
  async wipe() {
    this.p = null;
    await this.ctx.storage.deleteAll();
  }

  /**
   * Opened for a log-in that had just ended (accounts.ts `still()`): if that made it, it goes again. An older one
   * stays: they only logged out, and a deleted record's is wiped by the Desk.
   */
  async unmake() {
    const p = await this.load();
    if (p && Date.now() - p.created < NEW) await this.wipe();
  }

  /** Points earned in a room (sent in batches) */
  async addScore(n: number) {
    const p = (await this.load())!;
    if (Number.isFinite(n) && n > 0) p.total += Math.min(n, 50_000);
    await this.save(p);
    return this.view(p);
  }
}
