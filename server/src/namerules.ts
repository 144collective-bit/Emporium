/*
 * What a typed screen name may be (docs/deeds-plan.md "Screen names"). The server's alone: the page never gets the words.
 * No Cloudflare code here, so tests/names.test.ts can run it.
 *
 * No list catches everything. What gets through is for the report button and the owner's reset (namebook.ts).
 */
import { ADJECTIVES, NOUNS } from '../../src/scripts/net/profile-data';
import { nameShape } from '../../src/scripts/net/names';

const DIGITS: Record<string, string> = { 0: 'o', 1: 'l', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g' };
/** Small letters, digits as the letters they stand in for, and i as l */
export const leet = (s: string) => s.toLowerCase().replace(/\d/g, (d) => DIGITS[d]).replace(/i/g, 'l');
/** A name's one form: any two that look alike share it (and pairs of letters that read as one: rn as m, vv as w) */
export const foldName = (s: string) => leet(s).replace(/vv/g, 'w').replace(/rn/g, 'm');

const rot13 = (s: string) => s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97));
const words = (s: string) => rot13(s).trim().split(' ').map(leet);
// (rot13, so nobody has to read them to work on this file)
/** Never, wherever they come in a name */
const ANYWHERE = words(
  'shpx fuvg phag avttre avttn snttbg ovgpu juber fyhg jnaxre cbea uvgyre anmv xxx ubybpnhfg ergneq ' +
  'genaal wvmm qvyqb cravf intvan chffl obyybpx cnrqb crqbcuvyr zbyrfg vaprfg fhvpvqr nefrubyr nffubyr ' +
  'oybjwbo unaqwbo jrgonpx fvrturvy xvyylbhefrys zbgures onfgneq '
);
/** Never as a word of their own; plenty of ordinary words hold them (grape, peacock, raccoon) */
const WHOLE = words(
  'encr encvfg xvxr fcvp puvax cnxv pbba gjng crqb xlf pbpx qvpx gvgf nahf phz nefr nff snt qlxr tbbx ' +
  'urvy jnax nany obbo obbof gvg phzfubg arteb '
);
/** Names that would pass for whoever runs the game */
const STAFF_ANYWHERE = ['admin', 'moderator', 'official', 'emporium', '144collective'].map(leet);
const STAFF_WHOLE = ['mod', 'mods', 'dev', 'owner', 'staff', 'team', 'support', 'help', 'system', 'server', 'bot', 'guest', 'player'].map(leet);
/** The made-up names' two words, folded: "Neon Tiger 216" is never typed */
const MADE_UP = new Set(ADJECTIVES.flatMap((a) => NOUNS.map((n) => foldName(a + n))));

/** The same with letters held down let go ("fuuuuck"): runs of three or more down to two, and every run to one */
const runs = (s: string) => [s, s.replace(/(.)\1{2,}/g, '$1$1'), s.replace(/(.)\1+/g, '$1')];
/** A name's own words, by its capitals and numbers, and the whole of it without the numbers round it */
const parts = (s: string) => [...(s.match(/[A-Z]?[a-z]+|[A-Z]+/g) ?? []), s, s.replace(/^\d+|\d+$/g, '')].map(leet);

/** The owner's private list (the Worker's secret `NAMES_BLOCKED`, commas between): never in the code, a log or an answer */
export const privateList = (secret: string | undefined) => (secret ?? '').split(',').map((w) => w.replace(/[^A-Za-z0-9]/g, '')).filter((w) => w.length > 1).map(foldName);

/** May this be anybody's name? Says only yes or no: why not is never told (it would give the private list away) */
export function nameAllowed(name: string, secret: readonly string[] = []) {
  if (!nameShape(name)) return false;
  const whole = foldName(name);
  if (secret.some((w) => runs(whole).some((s) => s.includes(w)))) return false;
  const all = runs(leet(name));
  if ([...ANYWHERE, ...STAFF_ANYWHERE].some((w) => all.some((s) => s.includes(w)))) return false;
  const own = parts(name).flatMap(runs);
  if ([...WHOLE, ...STAFF_WHOLE].some((w) => own.includes(w))) return false;
  if (/1488/.test(name)) return false;
  return !(/[0-9oil]{3}$/i.test(name) && MADE_UP.has(foldName(name.slice(0, -3))));
}
