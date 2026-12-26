// What the site's code the server's types reach reads from `import.meta` (baked.ts: the baked data's address). Types
// only: the Workers types leave `url` out, and the server's bundle never has that file (tests/serverwalls.test.ts).
interface ImportMeta {
  readonly url: string;
}
// The city's walls, worked out when the server's built (`npm run server:walls`; wrangler bundles a .txt as its text)
declare module '*.txt' {
  const text: string;
  export default text;
}
