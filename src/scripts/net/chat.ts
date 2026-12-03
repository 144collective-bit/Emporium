/*
 * The emotes and the phrases players send each other online: fixed lists (nothing typed shows), shared by the site's
 * multiplayer (multiplayer.ts, remote.ts) and the game server (which checks what's sent against them). No DOM, no
 * scene code. Apart from profile-data.ts so the boot's code doesn't hold them: only the multiplayer's chunk does.
 */
export const EMOTES = [
  { id: 'wave', label: 'Wave', icon: '👋' },
  { id: 'dance', label: 'Dance', icon: '🕺' },
  { id: 'salute', label: 'Salute', icon: '🫡' },
  { id: 'cheer', label: 'Cheer', icon: '🙌' },
] as const;
export type EmoteId = (typeof EMOTES)[number]['id'];

export const PHRASES = [
  'GM degens',
  'GN degens',
  'LFG!',
  'Nice shot!',
  'GG',
  'Follow me',
  'Over here',
  'Meet at the Emporium',
  'Gear up at the Armoury',
  'Thanks!',
  'Sorry!',
  'BRB',
] as const;
