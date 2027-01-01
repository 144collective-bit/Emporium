/*
 * Who may be inside a linked home, as the game room has it (docs/homes-link-plan.md; the deeds experiment only). A page
 * says where its player is, and a page can be tampered with: so somebody who turns up in a home with a deed is let in on
 * the server's own word about their login's wallet, never on the page's. One of these for each player. DOM-free, and no
 * Cloudflare code: tests/deedlink.test.ts runs it.
 *
 * Homes with no deed (the made-up ones) and the homes' office aren't asked about. Somebody already in when their NFT is
 * sold stays till they walk out, as at the door.
 */
/** After a no, or no answer, before it's asked again (ms): a page sends 20 a second */
export const ASK_AGAIN = 3000;
/** How long a yes is good for getting in on, once it's come */
export const YES_FOR = 5000;
/** No answer in this long is a no */
export const WAIT_FOR = 8000;

export type Pass = 'in' | 'wait' | 'out';
export function createHomePass(holds: (home: string, wallet: string) => Promise<boolean>, clock: () => number = Date.now) {
  let asked: { home: string; yes: boolean | null; at: number } | null = null;
  return (home: string, wallet: string | null): Pass => {
    if (!wallet) return 'out';
    const now = clock();
    if (asked?.yes === null && now - asked.at >= WAIT_FOR) asked = { ...asked, yes: false, at: now };
    const a = asked;
    if (a?.home === home && (a.yes === null || now - a.at < (a.yes ? YES_FOR : ASK_AGAIN))) return a.yes === null ? 'wait' : a.yes ? 'in' : 'out';
    // (one at a time, whichever home: trying every door asks no faster)
    if (a && (a.yes === null || (!a.yes && now - a.at < ASK_AGAIN))) return 'out';
    const mine: NonNullable<typeof asked> = { home, yes: null, at: now };
    asked = mine;
    const say = (yes: boolean) => {
      mine.yes = yes;
      mine.at = clock();
    };
    holds(home, wallet).then(say, () => say(false));
    return 'wait';
  };
}
