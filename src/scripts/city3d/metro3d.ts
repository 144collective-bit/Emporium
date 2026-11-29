/*
 * The Sector 7 Metro at the boot (docs/growth-plan.md Phases 8 and 9; the
 * numbers are metro.ts). Its drawing (the viaduct, the stations, the train:
 * metro-draw.ts) is a chunk of its own, loaded once the city's up and merged
 * into its tiles then (index.ts); what stays here is what the boot needs
 * before that: the pools of light under the el over The Trenches (drawn with
 * the street lamps', placed in this order), the platform's height (the ride's
 * eye, metro-ui.ts) and the handle a ride and the sound use, which holds a
 * ride's stop for the train whenever it's drawn (`METRO_LIVE`).
 */
import { addPool } from './world';
import { EL_SPANS } from './grit';
import { DECK_Y, METRO_CLOCK, PLATFORM_UP, ROUND_TRIP, metroNow, type Run } from './metro';

/** The platform's top and the train's floor, over the deck (where the deck's at `DECK_Y`: a station's frame is raised with its deck, `stationY()`) */
export const PLATFORM_Y = DECK_Y + PLATFORM_UP;

/** The drawn train's side of the handle (metro-draw.ts fills it in): where a ride holds it, how to put it there, how loud it is */
export const METRO_LIVE = {
  held: null as { run: Run; d: number } | null,
  set: null as ((at: { run: Run; d: number }) => void) | null,
  rumble: (_x: number, _z: number) => 0,
};

/** The metro at the boot: its pools placed, and the handle for rides (metro-ui.ts) and the sound (index.ts) */
export function buildMetro() {
  // A sodium lamp under each span over The Trenches: its pool on the avenue below (the lamp itself: metro-draw.ts)
  for (const sp of EL_SPANS) addPool(sp.at[0], sp.at[1], 4.6, 0.03, true);
  return {
    /** How loud the train is from (x, z) (0-1): near it and moving (sound.ts rumbles with it; silent until it's drawn) */
    rumbleAt: (x: number, z: number) => METRO_LIVE.rumble(x, z),
    /** A ride holds the train where it puts it (null: back on the timetable where it was) */
    hold(at: { run: Run; d: number } | null) {
      METRO_LIVE.held = at;
      if (at) METRO_LIVE.set?.(at);
    },
    /** Back on the timetable at the time `t` into the round trip (`timetableAt()`), from now */
    resume(t: number) {
      METRO_CLOCK.offset += t - (metroNow() % ROUND_TRIP);
      METRO_LIVE.held = null;
    },
  };
}
