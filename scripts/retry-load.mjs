// Every `import()` in the built site goes through Vite's own small helper. Here it's given a second chance (a Vite plugin,
// astro.config.mjs): a file that doesn't come is handed to the page's `__cityLoad` (Base.astro), which asks for it again
// while the 3D city is up. What still fails goes on to `vite:preloadError` as before (CityMap.astro).
const FROM = 'baseModule().catch(handlePreloadError)';
const TO = 'baseModule().catch((err) => (globalThis.__cityLoad?.(baseModule, err) ?? Promise.reject(err)).catch(handlePreloadError))';

/** The helper's code with the second chance in it; a Vite that words it another way stops the build */
export function withRetry(code) {
  if (code.split(FROM).length !== 2) throw new Error("retry-load: Vite's preload helper has changed");
  return code.replace(FROM, () => TO);
}

export const retryLoad = () => ({
  name: 'retry-load',
  apply: 'build',
  transform: (code, id) => (id.includes('vite/preload-helper') ? { code: withRetry(code), map: null } : undefined),
});
