/** `p`, given up on after `ms`: what one object here asks of another may hang, and nobody else waits for it longer than this */
export function within<T>(ms: number, p: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, no) => (timer = setTimeout(() => no(new Error('too slow')), ms)));
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}
