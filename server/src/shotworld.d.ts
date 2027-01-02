// Made by scripts/shotworld.mjs (not in git): `npm run shotworld` at the root, or any of the server's own scripts
declare module '*/shotworld.json' {
  const data: import('../../src/scripts/net/shotworld').ShotWorldData;
  export default data;
}
