// The city's baked data (scripts/bake.mjs) for the game server: server/src/door.ts hands it to a city as it opens.
// Run from the repo's root, after anything the city is made of changes (the server's build does: wrangler.jsonc).
import { writeFileSync } from 'node:fs';
import { bake } from './bake.mjs';

writeFileSync('server/src/baked.gen.json', JSON.stringify(await bake()));
