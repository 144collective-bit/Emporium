/*
 * Logging in with a wallet, shared by the site and the game server: the
 * PulseChain networks a wallet can be on, the shape of the server's account
 * API and the message a wallet signs. No DOM or scene code (the server
 * bundles this).
 */
import type { Reported } from './names';
import type { OwnProfile } from './protocol';

export interface Chain {
  id: number;
  name: string;
  /** Short label for the wallet chip */
  short: string;
  symbol: string;
  rpc: string;
  explorer: string;
  testnet: boolean;
}

/** The networks the server can be set to (AUTH_CHAIN_ID) */
export const CHAINS: Record<number, Chain> = {
  369: { id: 369, name: 'PulseChain', short: 'PulseChain', symbol: 'PLS', rpc: 'https://rpc.pulsechain.com', explorer: 'https://scan.pulsechain.com', testnet: false },
  943: { id: 943, name: 'PulseChain Testnet v4', short: 'Testnet', symbol: 'tPLS', rpc: 'https://rpc.v4.testnet.pulsechain.com', explorer: 'https://scan.v4.testnet.pulsechain.com', testnet: true },
};

export const isAddress = (s: unknown): s is string => typeof s === 'string' && /^0x[0-9a-fA-F]{40}$/.test(s);

/** A logged-in wallet's basic profile (GET /auth/me) */
export interface AccountMe {
  address: string;
  chain: number;
  profile: OwnProfile;
  /** Typed screen names are open here (names.ts): the server has an owner who can take one back */
  names?: true;
  /** When this wallet may next change its name (ms; missing: now) */
  nameFrom?: number;
  /** This is the owner's own wallet: the names people reported */
  reported?: Reported[];
}

/** "0x1234…abcd" */
export const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

/** The message a visitor signs to log in with their wallet (no transaction, no gas) */
export function signInMessage(o: { origin: string; address: string; chain: number; nonce: string; issued: string }) {
  return [
    'Sector 7 wants you to log in with your PulseChain wallet:',
    o.address,
    '',
    'Logs you in to your player profile. No transaction, no gas.',
    '',
    `URI: ${o.origin}`,
    `Chain ID: ${o.chain}`,
    `Nonce: ${o.nonce}`,
    `Issued At: ${o.issued}`,
  ].join('\n');
}
