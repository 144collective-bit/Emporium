/*
 * Northgate Air Base's flying (docs/military-plan.md Phase 4; DOM-free, tested in tests/airbaseflights.test.ts; read
 * by airbasefield3d.ts, the airfield's chunk, never the boot): its own timetable on its own runway, built with the
 * airport's way of building one (airfield.ts `flight()`, `fly()`, `w()`, `poseAt()`), drawn as more of the base's
 * parked fleets (no more draw calls). The base's flights take off and land over the east: over the base and the bare
 * land east of it (the base's till it was made smaller, docs/airbase-shrink-plan.md), short of the wall and west of
 * Crestmont's hills.
 *
 * - `TRAINER`: circuits: from holding on the taxiway, out to the runway's west end, off east, a climbing turn north over
 *   the land east of the base, west again, round onto the approach from the east, landing west, off at the connector
 *   and back to hold.
 * (The helicopter's round from the heliport went with the heliport, when the base was made smaller.)
 */
import { PERIOD, flight, fly, w, type Act, type Flight } from './airfield';
import { CONNECTORS, RUNWAY, TAXIWAY } from './airbase';

const R = RUNWAY.z;
const TZ = TAXIWAY.z;
/** Where the trainer holds on the taxiway between circuits, and the connector it comes off at */
export const TRAINER_HOLD = { x: -560, z: TZ };
const OFF = CONNECTORS[1];
const IN = CONNECTORS[0];

/** The trainer's circuit (the base's prop plane): off east, round the north of the base, landing west from the east */
export const TRAINER: Flight = (() => {
  const acts: Act[] = [
    // Taxi from holding, west along the taxiway, up the first connector, lined up east at the runway's west end
    fly([w(TRAINER_HOLD.x, TZ, 0, 0), w(IN, TZ, 0, 4), w(IN, R, 0, 3), w(IN + 10, R, 0, 0)], 6),
    { kind: 'hold', dur: 4 },
    fly(
      [
        w(IN + 10, R, 0, 0),
        w(IN + 40, R, 0, 7),
        w(-430, R, 0, 15),
        w(-300, R, 4, 18),
        w(-100, R, 12, 20),
        w(130, R, 18, 21),
        w(190, -660, 20, 21),
        w(-20, -665, 17, 20),
        w(-45, -590, 12, 18),
        w(-10, R, 13, 16),
        // (over the base's east wall and the approach lights, down on the touchdown zone, rolling west)
        w(RUNWAY.x1 + 20, R, 3.5, 13),
        w(RUNWAY.x1 - 25, R, 0, 12),
        w(OFF + 30, R, 0, 4),
        w(OFF, R, 0, 3),
      ],
      22
    ),
    // Off at the connector, back along the taxiway to hold
    fly([w(OFF, R, 0, 3), w(OFF, TZ, 0, 4), w(TRAINER_HOLD.x, TZ, 0, 0)], 6),
    { kind: 'hold', dur: 10 },
  ];
  return flight('base-trainer', 'prop', acts, { fill: 4, cycle: PERIOD, at: 2, when: 40, parked: 4 });
})();

export const BASE_FLIGHTS: Flight[] = [TRAINER];
