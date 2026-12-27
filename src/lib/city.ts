/*
 * Sector 7's places with a pin: their ids and the copy on their pins and in
 * the ☰ Menu's directory (CityMap.astro). The 3D city (src/scripts/city3d)
 * keys its spots, doors and panels by these ids.
 */

/** The places with a pin */
export type SpotId = 'emporium' | 'shop' | 'workshop' | 'vault' | 'signal' | 'telegram' | 'plan' | 'apartments' | 'karts' | 'ironside' | 'airport' | 'fightclub' | 'liberty' | 'harbour' | 'trenches' | 'club' | 'bar' | 'arms' | 'pier' | 'nightmarket' | 'tower' | 'palmcourt' | 'mall' | 'hotel' | 'civichall' | 'golfclub' | 'overlook' | 'reservoir' | 'asterly' | 'solenne' | 'vellano' | 'belvedere' | 'glasshouse' | 'harbourmaster' | 'sunclub' | 'sunpark' | 'sunschool' | 'wildace' | 'dragonspire' | 'scarab' | 'bigcity' | 'gondolier' | 'lagoon' | 'orbit' | 'sphere' | 'lot9' | 'endswood' | 'aldwyns' | 'bunker' | 'brook' | 'rosas' | 'kestrel' | 'busgarage' | 'rec' | 'cityhall' | 'police' | 'courthouse' | 'home' | 'northgate' | 'lakehouse' | 'larkgeneral' | 'larkuni' | 'larkbotanic' | 'larkboat';

export interface Spot {
  /** Pin title and subline */
  title: string;
  sub: string;
}
