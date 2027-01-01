// What the site's code the server bundles reads from `import.meta` (baked.ts: the baked data's address, worked out
// against the module's own; the bundle carries it as it is). Types only: the Workers types leave `url` out.
interface ImportMeta {
  readonly url: string;
}
// The city's data walls.ts reads, made by the build (scripts/server-data.mjs), so not there yet when a fresh copy of the
// repository is type-checked
declare module '*/city.json' {
  const city: Record<string, unknown>;
  export default city;
}
