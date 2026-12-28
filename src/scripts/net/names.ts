/*
 * Typed screen names (docs/deeds-plan.md "Screen names"; this branch's experiment only): what the page and the server
 * both need to know. No DOM. Whether a name is free, or allowed, is the server's alone to say (server/src/namerules.ts,
 * namebook.ts), so no blocked word is ever sent to a browser.
 */
export const NAME_MIN = 3;
export const NAME_MAX = 16;
/** One change this often; the old name is held as long */
export const NAME_WAIT = 30 * 24 * 3600_000;

/** 3 to 16 letters and numbers, plain ones only (no accents, no other alphabets' look-alikes) */
export const nameShape = (s: unknown): s is string => typeof s === 'string' && new RegExp(`^[A-Za-z0-9]{${NAME_MIN},${NAME_MAX}}$`).test(s);

/** A name somebody reported, for the owner */
export interface Reported {
  name: string;
  /** How many different players reported it */
  n: number;
}
