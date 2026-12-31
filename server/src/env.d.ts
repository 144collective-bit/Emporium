// What the site's code the server's types reach reads from `import.meta` (baked.ts: the baked data's address). Types
// only: the Workers types leave `url` out, and the server's bundle never has that file (tests/serverstart.test.ts).
interface ImportMeta {
  readonly url: string;
}
// The city's baked data for the server, written by scripts/bake-server.mjs (not in the repo: the build makes it)
declare module '*/baked.gen.json' {
  const data: Record<string, unknown>;
  export default data;
}
