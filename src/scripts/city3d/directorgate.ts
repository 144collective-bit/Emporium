/*
 * Where director's mode opens (the owner's call, 2026-12-25): not on the public site, where `?director` is the game as
 * ever; on a pull request's preview, a local build and anywhere else it opens as before. DOM-free, tested in
 * tests/directorgate.test.ts. A door shut, not a secret: the editor only ever changes the browser it's opened in.
 */
export const PUBLIC_SITE = 'degenemporium.com';

export function directorOpen(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, '');
  return h !== PUBLIC_SITE && !h.endsWith(`.${PUBLIC_SITE}`);
}
