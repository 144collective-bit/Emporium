/*
 * What a deed's front door is told by the game server (docs/deeds-plan.md; this branch's experiment only): the words both
 * sides use, and the page's reading of them. The rule behind them is the server's (deeds.ts), with the list of homes,
 * which the page never loads. No DOM or scene code.
 */
/** Only `yours` ever opens a door; what each of the others says */
export type DoorState = 'yours' | keyof typeof DOOR_SAYS;
export const DOOR_SAYS = {
  held: 'Locked · this home is somebody else’s',
  free: 'Locked · nobody holds this home yet',
  contract: 'Locked · this home’s NFT is in a contract, as in an auction',
  login: 'Log in with your wallet to use this door',
};
export interface DoorAnswer {
  home: string;
  state: DoorState;
}

/** A made-up name (Phase 2: `?deeds=name`): small letters only, so nothing else a page is opened with reaches the server */
const NAME = /^[a-z]{1,16}$/;
export const pretendName = (v: unknown): string | null => (typeof v === 'string' && NAME.test(v) ? v : null);

/** An answer as the page may trust it: this home's, in one of the words above; anything else is no answer at all */
export function readAnswer(v: unknown, home: string): DoorState | null {
  const a = v as Partial<DoorAnswer> | null;
  return a && typeof a === 'object' && a.home === home && typeof a.state === 'string' && (a.state === 'yours' || Object.hasOwn(DOOR_SAYS, a.state)) ? a.state : null;
}
