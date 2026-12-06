/*
 * The golf game on screen (docs/golf-game-plan.md Phase 2): its own chunk, loaded when Play golf is first pressed at
 * Knob Hill's door (walk.ts `startGolf()`, `lazy()`). The rules are golfgame-sim.ts's; this only draws them and reads
 * the keys.
 *
 * - **A shot**: Degen at his ball side-on (right-handed: the target to his left), the camera behind the ball down
 *   the aim, a ring where the club carries at full power (the putter's: at the pin's distance) and a line out to it.
 *   A / D (or the arrows) aim, W / S change the club (the one for the distance is picked first), V the camera
 *   (behind the ball, or high over the hole looking down the aim), Space starts the
 *   meter, Space again sets the power on its way up (past the top is more distance, less control), Space a third
 *   time on its way back down sets the accuracy: on the line straight, early a hook, late a slice (`METER`).
 * - **The swing**: his `golf` or `putt` pose (acts.ts, the crowd's rows on his figure) from the top of the backswing,
 *   the ball off at the strike, flying and rolling along the shot's path as the sim gave it, the camera following.
 * - **Between shots** the camera flies to where it stopped (the owner's call); a penalty says so in a pop. On the
 *   green the slope's shown (`paintSlopes()`: a chevron a tile pointing downhill, longer where it's steeper).
 * - **The menu** (Play golf at the door, `open()`, Phase 3): Continue a round left part-way (it's kept on the save
 *   after every shot), a hole on its own (picked), the front nine, the back nine or all eighteen; the bests.
 * - **The hole done**: its card (the strokes, the score's name against par, the XP), Next hole; the round done: its
 *   card (the strokes against par, the Dorras, under the day's cap, the XP), Again or Done (golfscore.ts pays them).
 * - **The crowd's golfers** keep off the hole being played (golflife.ts `PLAYING`).
 * - **Touch, the pad and sound** (Phase 4): on a touch screen ◀ ▶ aim, Club ▲ ▼ the club, View the camera, and the
 *   swing's a pull-back anywhere over the course (`PULL`: how far down is the power, past full as the meter's top; how
 *   far it leans off straight down is the accuracy, as a slingshot's: leaning right a hook, left a slice). The pad:
 *   the left stick or the d-pad aims, LB / RB or the d-pad's up and down the club, A the meter's three presses, R3 or
 *   Y the camera, B or Start quits; its menu and cards by the d-pad and A (the menus' kit). The HUD's hints follow
 *   what you last used. The club's strike, a putt, the landing, a tree, the water and the cup are heard
 *   (sound.ts). Under reduced motion the camera cuts between shots and only turns to follow the ball.
 *
 * - **Reading the shot** (the polish's pass 1, 2026-12-01): a dotted arc of the flight to where it comes down and a ring
 *   there, struck straight at the power that reaches the pin (or full, if it's out of reach), the wind and the ground
 *   in it (golfgame-sim.ts `reachTable()`, `powerFor()`); a putt's first stretch of roll with its break. A flag over the
 *   pin with its distance wherever it is on screen. The meter marks the sweet spot, fills with the power, ticks the
 *   pin's power and reads the distance live; the club's picker shows the clubs either side and its carry; the lie
 *   its colour and its share of a full shot; uphill or down to the pin; the wind on a compass, behind, into or across.
 *   After a swing its word (`swingWord()`), the carry where it lands and the total where it stops. The ball's drawn at
 *   least a few pixels across and casts a shadow in the air, a ring where it'll come down. Aiming starts slow and
 *   speeds up held (fine and quick both); on touch a sideways drag over the course aims too. A putt inside `GIMME` is
 *   tapped in for him.
 * - **The upgrade's Phase 2, the camera** (2026-12-05; golfcam.ts's rules): the TV shot (low behind him at the swing,
 *   the cut to where it lands, slow motion by the cup), the green's read (the preview on the green), the fly-over along
 *   the hole with its hazards called out.
 * - **Pass 2** (2026-12-01): V cycles three views (behind the ball; the landing, or on the green the cup from beyond it;
 *   over the hole); each hole opens with a fly-over from its green back to the tee (any key, press or tap skips it;
 *   none under reduced motion); the clubhouse's menu looks out over the 1st hole; a round of more than one hole has its
 *   scorecard (`scorecard()`: each hole's par and strokes, birdies ringed, bogeys boxed, the nines' totals) on each
 *   hole's card, the round's, and over the course on C (the pad's View, a tap on the hole's block); a touch screen
 *   buzzes at the strike and the cup. A click or tap on the meter is Space's press; the mouse's wheel steps the club.
 * - **Pass 3** (the owner's asks, 2026-12-01: "clear control buttons in the touch screen mode", "a preview mode of the
 *   hole that shifts the camera", "more improvements throughout"): on a touch screen a bar of clear buttons, an icon
 *   and a word each (◀ ▶ aim, a big Swing that's the meter's three taps and says which, View, Hole, Card); the hole's
 *   preview (`look`: P, the pad's X, Hole) flies the camera up over the hole, moved along it and across (W / S and
 *   A / D, the stick and the d-pad, a drag, the wheel) with how far it is to the pin there, and back to the ball (P,
 *   Esc, B, Back); a tag over the landing ring says what it lands on (the fairway, a bunker, the water, out of bounds,
 *   the trees); the legend's keys are buttons on a desktop; a phone's camera frames the ball above its controls.
 * - **Pass 4** (the owner's ask, 2026-12-01: "menus, camera angles, controls, course map upgrade with hole selection";
 *   the owner's picks: the map drawn in the menu, smart follow): the clubhouse's menu is the course's map (golfmap.ts
 *   `courseSvg()`) beside the hole picked (its number, name, par, length, best), any hole picked on the map or by
 *   its arrows, the rounds and the bests under it; a hole's card draws the hole with every shot played on it
 *   (`holeSvg()`, `holeShots`) and names the next; in the air the camera follows the ball up, then turns to where it
 *   comes down (an approach to a camera by the green, a long one to beside where it lands: `followCam()`); 1 to 8
 *   pick a club, R aims back at the pin with the club for it (the pad's L3), Shift held aims finer.
 * - **Pass 5, the challenges and the caddie** (Phase 5, the owner's pick, 2026-12-02; golfmodes.ts): the menu's
 *   Challenges: Closest to pin (the day's par 3, three balls, the nearest counts, its Dorras once a day), Long drive
 *   (three drives, the longest in play counts), Putting (five putts on the day's green from further out each time).
 *   Played with the round's own shots (`challenge`: `strike()` straight from where it starts, nothing kept as a
 *   round), each ball's score noted, the challenge's card at the end (its result, its bests, its XP and Dorras:
 *   golfscore.ts `finishChallenge()`). Before every shot the caddie's line (`caddieTip()`). The menu's Records: the
 *   board's three tabs (golfrecords.ts `golfBoard()`: the rounds' bests and latest, each hole's best, the
 *   challenges'), from the save's bests and its log (golfscore.ts `logGolf()`).
 * - **Pass 6, feel and sound** (the owner's pick, 2026-12-02): a great shot (golfmodes.ts `greatShot()`: an ace, a
 *   chip-in, a long putt, an approach stiff to the pin) is played again slowly from the side, letterboxed (`replay`;
 *   any key, press or tap skips it; none under reduced motion), and the gallery applauds (sound.ts `golfClap`, a
 *   holed shot too); a full drive cracks (`golfDrive`) and shakes the camera a touch; the downswing swishes; a lofted
 *   club's first landing on the green checks up (golfgame-sim.ts `SPIN`).
 *
 * A club is in his right hand while the round's on (the owner's call: golf is the one exception to "his hands hold
 * only weapons"). The HUD and the card are built here, styled by golf.css (the arcade kit).
 */
import * as THREE from 'three';
import { FX, toon } from './kit';
import { placeRoot } from './locomotion';
import { golfPose, puttPose, GOLF, PUTT, GOLF_SECONDS, PUTT_SECONDS } from './acts';
import type { Pose } from './skeleton';
import { HOLES, along, lengthOf, nearestOn, onGreen, surfaceAt, type Pt, type Surface } from './golf';
import { golfLift } from './golflift';
import { FURNITURE, PLAYING } from './golflife';
import { dropRound, finishChallenge, finishGolfHole, finishGolfRound, keepRound, parWords, type RoundResult } from './golfscore';
import { dayKey, type SavedRound, type TycoonSave } from './tycoon';
import { menuKit } from './menukit';
import { courseSvg, holeSvg } from './golfmap';
import { createGolfNear } from './golfnear';
import { golfBoard, nearOf, type BoardRow } from './golfrecords';
import { CHALLENGES, caddieTip, challengeHole, challengeResult, daySeed, greatShot, scoreShot, startBall, type ChallengeId } from './golfmodes';
import type { Sfx } from './combat';
import { PITCH_MARK, SHAPES, SPINS, SPIN_IDS, burstOf, greenFeel, greenWords, shapesFor, stanceAt, PLUG, type Burst, type ShapeId, type SpinId } from './golfplay';
import { READ, TOUR, callOn, cupCam, flowDot, gridOf, hazardsOf, readCam, readStart, seedDot, strikeCam, tourCam, tourS, tourTime, tvPlan, tvRate, type Dot, type Hazard, type TvPlan } from './golfcam';
import {
  CLUBS,
  GIMME,
  METER,
  PULL,
  SWING_WORDS,
  pullShot,
  TRACE,
  STEP,
  groundAt,
  lieTake,
  outOfBounds,
  newRound,
  playShot,
  rng,
  powerFor,
  reachAt,
  reachTable,
  roundOver,
  slopeAt,
  strike,
  swingWord,
  toPar,
  windOn,
  type ClubId,
  type Reach,
  type Round,
  type ShotResult,
} from './golfgame-sim';

export interface GolfDeps {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  root: HTMLElement;
  hero: { g: THREE.Object3D; pose: Pose; update(): void; hands: THREE.Object3D[] };
  /** Degen's size (walk.ts SCALE) */
  scale: number;
  toast(text: string, ms?: number): void;
  /** The city's save (the game's GameDeps: `save()`, then `commit()`) */
  game: { save(): TycoonSave; commit(): void };
  /** Whether prizes pay (the owner's live `prizes` switch) */
  prizes(): boolean;
  /** The round's over or quit: walk mode takes him back */
  end(): void;
  /** A sound (sound.ts; silent till the visitor turns sound on) */
  sfx?(kind: Sfx): void;
  /** prefers-reduced-motion: the camera cuts between shots */
  reduced?: boolean;
  /** The phone tier: the course's close-up lighter (golfnear.ts) */
  low?: boolean;
}
export interface GolfGame {
  readonly active: boolean;
  /** A round's on (not the menu) */
  readonly playing: boolean;
  /** Where Degen is (walk mode keeps its own place there, so the city round him is drawn) */
  readonly at: { x: number; y: number; z: number };
  /** The clubhouse's menu: carry on a round, play a hole, a nine or the eighteen */
  open(): void;
  start(holes: number[], saved?: SavedRound | null): void;
  frame(dt: number, t: number): void;
  /** A key down or up: true if the round took it */
  key(code: string, down: boolean, repeat: boolean): boolean;
  /** The gamepad's poll (walkpad.ts): `edge` a button just pressed, `held` one down, `x` the left stick across */
  pad(edge: (i: number) => boolean, held: (i: number) => boolean, x: number): void;
  quit(): void;
}

/** How fast A / D turn the aim (radians a second, once held a moment: it starts at `AIM_SLOW` of it, for a fine nudge) */
const AIM_RATE = 0.7;
const AIM_SLOW = 0.22;
/** A touch's sideways drag over the course: radians a pixel */
const DRAG_AIM = 0.004;
/** How many dots the shot's preview is drawn with, and how big they and the ball are on screen (a share of their distance) */
const DOTS = 48;
const DOT_SIZE = 0.0045;
const BALL_SIZE = 0.009;
/** The trail's glow: its half-width at the ball (a share of its distance from the camera: a few pixels), its alpha
 * there, its colour (a cool white) */
/** A landing's bits: a few pixels across however far off (a share of their distance from the camera) */
const BIT_SIZE = 0.0026;
const GLOW = { width: 0.0055, alpha: 0.42, r: 0.78, g: 0.97, b: 1 };
/** A putt's preview shows this much of its roll (the break's start, not the answer) */
const PUTT_SHOWN = 0.55;
/** What each lie looks like on the HUD (its dot) */
export const LIE_COLOURS: Record<Surface, string> = {
  tee: '#7ee07e',
  fairway: '#5fd35f',
  cut: '#8fdc6a',
  fringe: '#a6e57c',
  green: '#3ddc84',
  rough: '#3e8f3e',
  native: '#c4b064',
  bunker: '#f3e1a4',
  water: '#3aa0ff',
  path: '#cdb48a',
  drive: '#cdb48a',
  grounds: '#93c493',
};
const LIE_NAMES: Partial<Record<Surface, string>> = { cut: 'First cut', native: 'Long grass', grounds: 'Grounds', drive: 'Drive' };
export const lieName = (s: Surface | null) => (s ? (LIE_NAMES[s] ?? s[0].toUpperCase() + s.slice(1)) : 'Out');
/** How far Degen stands from the ball he addresses (tiles: the crowd's golfers', golflife.ts `ADDRESS`) */
const ADDRESS = 0.42;
/** Where the swing's pose starts once the third press is in (near the top of the backswing), and the strike in it */
const SWING_FROM = { golf: 1.25, putt: 0.85 };
const STRIKE_AT = { golf: 1.82, putt: 1.3 };
/** The scores' names against par */
const SCORE_NAMES: Record<number, string> = { [-3]: 'Albatross', [-2]: 'Eagle', [-1]: 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double bogey', 3: 'Triple bogey' };
export const scoreName = (strokes: number, par: number) => (strokes === 1 ? 'Hole in one' : (SCORE_NAMES[strokes - par] ?? `${strokes - par > 0 ? '+' : ''}${strokes - par}`));
/** A distance on the HUD (metres: a tile is about 1.8 m) */
const metres = (tiles: number) => `${Math.round(tiles * 1.8)} m`;

type Phase = 'menu' | 'tour' | 'look' | 'aim' | 'meter' | 'swing' | 'fly' | 'settle' | 'replay' | 'move' | 'card';
/** A great shot's replay: how fast it plays (of the real flight), how long it holds at the end */
const REPLAY = { speed: 0.55, hold: 1 };
/** The hole's preview: how fast it moves along the hole and across (tiles a second), how far across it goes, its
 * camera's height over the ground and how far behind its spot */
const LOOK = { along: 70, across: 35, wide: 45, up: 22, back: 20 };

/** The club picked first for a distance from a lie: the shortest that gets there (the driver only off a tee), the putter on the green */
export function pickClub(d: number, lie: Surface | null): ClubId {
  if (lie === 'green') return 'putter';
  // (the driver off a tee only: anywhere else the 3 wood is the longest picked; W still reaches the driver)
  const clubs = CLUBS.filter((c) => c.id !== 'putter' && (c.id !== 'driver' || lie === 'tee')).sort((a, b) => a.carry - b.carry);
  for (const c of clubs) if (c.carry * lieTake(lie, c.id) >= d * 0.97) return c.id;
  return clubs[clubs.length - 1].id;
}

export function createGolfGame(d: GolfDeps): GolfGame {
  const { scene, camera, root, hero } = d;
  const pinOf = (h: number): Pt => FURNITURE[h].pin;

  /* ----- What's drawn: the ball, its trail, the aim's ring and line, the club in his hand ----- */
  const group = new THREE.Group();
  group.name = 'golf game';
  // (the course close up: the hole's sharp turf, the long grass's tufts round the ball: golfnear.ts)
  const near = createGolfNear(group, !!d.low);
  // (the ball a touch big to be seen, plain white and out of the ink's pre-pass: at its size an outline is all of it)
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  const TRAIL_N = 240;
  const trailPos = new Float32Array(TRAIL_N * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3).setUsage(THREE.DynamicDrawUsage));
  // (the upgrade's Phase 3: the core fades out behind the ball, and a soft glow round it, wide at the ball, narrowing
  // behind: a ribbon turned to the camera, `GLOW` its width a pixel-ish share of the distance and its alpha)
  const trailCol = new Float32Array(TRAIL_N * 4);
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 4).setUsage(THREE.DynamicDrawUsage));
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, fog: false, depthWrite: false }));
  trail.frustumCulled = false;
  const glowPos = new Float32Array(TRAIL_N * 2 * 3);
  const glowCol = new Float32Array(TRAIL_N * 2 * 4);
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3).setUsage(THREE.DynamicDrawUsage));
  glowGeo.setAttribute('color', new THREE.BufferAttribute(glowCol, 4).setUsage(THREE.DynamicDrawUsage));
  glowGeo.setIndex(Array.from({ length: TRAIL_N - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const glow = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  glow.frustumCulled = false;
  glow.renderOrder = 2;
  /** The trail drawn along a shot's path to point `i` (the last `TRAIL_N` points), faded behind the ball */
  const tv0 = new THREE.Vector3();
  const tv1 = new THREE.Vector3();
  const tv2 = new THREE.Vector3();
  function paintTrail(path: readonly { x: number; y: number; z: number }[], i: number) {
    const shown = Math.min(TRAIL_N, i + 1);
    const from = Math.max(0, i + 1 - shown);
    for (let j = 0; j < shown; j++) {
      const p = path[from + j];
      trailPos.set([p.x, p.y, p.z], j * 3);
      // (the tail faded out: the newest point brightest)
      const a = shown > 1 ? j / (shown - 1) : 1;
      trailCol.set([1, 1, 1, 0.12 + 0.78 * a * a], j * 4);
      // The glow's two edges: across the way it's going, as seen from the camera
      const q = path[Math.min(path.length - 1, from + j + 1)];
      const o = path[Math.max(0, from + j - 1)];
      tv0.set(q.x - o.x, q.y - o.y, q.z - o.z);
      tv1.set(p.x - camera.position.x, p.y - camera.position.y, p.z - camera.position.z);
      const dist = tv1.length();
      tv2.crossVectors(tv0, tv1);
      if (tv2.lengthSq() < 1e-9) tv2.set(0, 1, 0);
      tv2.normalize().multiplyScalar(dist * GLOW.width * (0.25 + 0.75 * a));
      glowPos.set([p.x + tv2.x, p.y + tv2.y, p.z + tv2.z, p.x - tv2.x, p.y - tv2.y, p.z - tv2.z], j * 6);
      const ga = GLOW.alpha * a * a;
      glowCol.set([GLOW.r, GLOW.g, GLOW.b, ga, GLOW.r, GLOW.g, GLOW.b, ga], j * 8);
    }
    trailGeo.attributes.position.needsUpdate = true;
    trailGeo.attributes.color.needsUpdate = true;
    glowGeo.attributes.position.needsUpdate = true;
    glowGeo.attributes.color.needsUpdate = true;
    trail.geometry.setDrawRange(0, shown);
    glowGeo.setDrawRange(0, Math.max(0, shown - 1) * 6);
  }
  function clearTrail() {
    trail.geometry.setDrawRange(0, 0);
    glowGeo.setDrawRange(0, 0);
  }
  /* The landing's burst (golfplay.ts `burstOf()`): bits of sand, spray or turf thrown up where it comes down (none under
     reduced motion; fewer on a phone), and the pitch mark it leaves on a green till the hole's done */
  const BITS = d.low ? 12 : 24;
  const bitMat = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false });
  const bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), bitMat, BITS);
  bits.frustumCulled = false;
  bits.count = 0;
  const bitAt = Array.from({ length: BITS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), age: 0, life: 0 }));
  const pitchMark = new THREE.Mesh(
    new THREE.CircleGeometry(0.07, 14).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: PITCH_MARK, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: false }),
  );
  pitchMark.visible = false;
  let markHole = -1;
  function burst(x: number, y: number, z: number, b: Burst | null) {
    if (!b) return;
    if (b.mark) {
      pitchMark.position.set(x, groundAt(x, z) + 0.012, z);
      pitchMark.visible = true;
      markHole = round?.play.hole ?? -1;
    }
    if (d.reduced || !b.n) return;
    bitMat.color.set(b.colour);
    const n = Math.min(BITS, b.n);
    for (let i = 0; i < n; i++) {
      const it = bitAt[i];
      const a = Math.random() * Math.PI * 2;
      const out = b.out * (0.35 + 0.65 * Math.random());
      it.p.set(x, y + 0.03, z);
      it.v.set(Math.sin(a) * out, b.up * (0.55 + 0.45 * Math.random()), Math.cos(a) * out);
      it.age = 0;
      it.life = b.life * (0.7 + 0.3 * Math.random());
    }
    bits.count = n;
  }
  function runBurst(dt: number) {
    if (!bits.count) return;
    let alive = 0;
    for (let i = 0; i < bits.count; i++) {
      const it = bitAt[i];
      it.age += dt;
      let k = 0;
      if (it.age < it.life) {
        alive++;
        it.v.y -= 9 * dt;
        it.p.addScaledVector(it.v, dt);
        const g = groundAt(it.p.x, it.p.z);
        if (it.p.y < g) {
          it.p.y = g;
          it.v.set(0, 0, 0);
        }
        // (a few pixels across however far off, shrinking as it goes)
        k = Math.max(0.025, camera.position.distanceTo(it.p) * BIT_SIZE) * (1 - it.age / it.life);
      }
      bits.setMatrixAt(i, m4.compose(it.p, q0, sc.set(k, k, k)));
    }
    bits.instanceMatrix.needsUpdate = true;
    if (!alive) bits.count = 0;
  }
  // (the preview's ring and dots drawn over everything: the landing's often over a crest from the tee)
  const ringMat = new THREE.MeshBasicMaterial({ color: '#00eaff', transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false });
  // (a ring standing up, turned to the camera each frame: it reads from any height)
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 48), ringMat);
  ring.renderOrder = 10;
  // Where a shot in the air will come down (its own ring, pulsing)
  const landMat = ringMat.clone();
  landMat.color.set('#ffd23f');
  const landRing = new THREE.Mesh(ring.geometry, landMat);
  landRing.renderOrder = 10;
  landRing.visible = false;
  // The preview's dots: the flight to where it lands, a putt's first stretch
  const dotMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, fog: false });
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), dotMat, DOTS);
  dots.frustumCulled = false;
  dots.renderOrder = 11;
  dots.count = 0;
  const dotAt: THREE.Vector3[] = Array.from({ length: DOTS }, () => new THREE.Vector3());
  // The ball's shadow while it's in the air
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.35, depthWrite: false, fog: false }));
  shadow.visible = false;
  // (on the FX layer: the ink's pre-pass draws none of them, kit.ts `fx()`)
  // The green's slope while putting: a chevron every tile pointing downhill, longer where it's steeper
  const SLOPES_MAX = 400;
  const chevron = new THREE.BufferGeometry();
  chevron.setAttribute('position', new THREE.Float32BufferAttribute([-0.13, 0, -0.14, 0, 0, 0.2, 0.13, 0, -0.14, 0, 0, -0.04], 3));
  chevron.setIndex([0, 1, 3, 3, 1, 2]);
  const slopes = new THREE.InstancedMesh(chevron, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, fog: false }), SLOPES_MAX);
  slopes.frustumCulled = false;
  slopes.count = 0;
  slopes.visible = false;
  let slopesOn = -1;
  function paintSlopes(hole: number) {
    if (slopesOn === hole) return;
    slopesOn = hole;
    const h = HOLES[hole];
    const [cx, cz] = h.line.at(-1)!;
    const R = Math.max(...h.green) + 1;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    let n = 0;
    for (let x = cx - R; x <= cx + R && n < SLOPES_MAX; x += 1)
      for (let z = cz - R; z <= cz + R && n < SLOPES_MAX; z += 1) {
        if (onGreen(h, x, z) > 0.92) continue;
        const [gx, gz] = slopeAt(x, z);
        const steep = Math.hypot(gx, gz);
        // (flat ground shows a small dot of a chevron; the steeper, the longer)
        const k = 0.3 + Math.min(1, steep * 25) * 0.6;
        q.setFromAxisAngle(up, Math.atan2(-gx, -gz));
        slopes.setMatrixAt(n++, m.compose(v.set(x, golfLift(x, z) + 0.06, z), q, sc.set(k, 1, k)));
      }
    slopes.count = n;
    slopes.instanceMatrix.needsUpdate = true;
  }
  // The green's read (golfcam.ts): a grid over the green, warmer where it's steeper, and dots running downhill over it
  const readGrid = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false, fog: false }));
  readGrid.frustumCulled = false;
  readGrid.visible = false;
  const READ_FLAT = new THREE.Color('#ffffff');
  const READ_STEEP = new THREE.Color('#ffc23a');
  let gridOn = -1;
  const flow: Dot[] = Array.from({ length: d.low ? READ.dotsLow : READ.dots }, () => ({ x: 0, z: 0, age: 0, life: 0 }));
  const flowDots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.045, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false, fog: false }), flow.length);
  flowDots.frustumCulled = false;
  flowDots.visible = false;
  const flowRnd = rng(0x9e37);
  function paintGrid(hole: number) {
    if (gridOn === hole) return;
    gridOn = hole;
    const g = gridOf(HOLES[hole], slopeAt, golfLift);
    const col: number[] = [];
    const c = new THREE.Color();
    for (const k of g.steep) col.push(...c.copy(READ_FLAT).lerp(READ_STEEP, k).toArray());
    readGrid.geometry.dispose();
    readGrid.geometry = new THREE.BufferGeometry();
    readGrid.geometry.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
    readGrid.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    // (the dots strewn over it, each part way through its life so they don't all fade together)
    for (const dot of flow) {
      seedDot(HOLES[hole], flowRnd, dot);
      dot.age = flowRnd() * dot.life;
    }
  }
  /** The dots run on `dt` down the slope, each new where one ran off or faded; faded in and out */
  function runDots(dt: number) {
    const h = HOLES[round!.play.hole];
    const m = new THREE.Matrix4();
    flow.forEach((dot, n) => {
      if (!flowDot(dot, h, slopeAt, d.reduced ? 0 : dt)) seedDot(h, flowRnd, dot);
      const fade = Math.min(1, dot.age / 0.4, (dot.life - dot.age) / 0.4);
      const k = Math.max(0.05, fade);
      m.makeScale(k, 1, k).setPosition(dot.x, golfLift(dot.x, dot.z) + READ.lift + 0.01, dot.z);
      flowDots.setMatrixAt(n, m);
    });
    flowDots.instanceMatrix.needsUpdate = true;
  }
  group.add(ball, trail, glow, bits, pitchMark, ring, landRing, dots, shadow, slopes, readGrid, flowDots);
  for (const o of [ball, trail, glow, bits, pitchMark, ring, landRing, dots, shadow, slopes, readGrid, flowDots]) o.layers.set(FX);
  // The club: its grip in his right fist, the shaft on down the hand's way, the head at its foot (wardrobe.ts's crowd club)
  const club = new THREE.Group();
  club.add(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.74, 5).translate(-0.02, -0.35, -0.006), toon('#c9ccd4')));
  club.add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.085).translate(-0.02, -0.73, 0.029), toon('#3b3a44')));

  /* ----- The HUD and the card (golf.css) ----- */
  const hud = document.createElement('div');
  hud.className = 'golf-hud mk-skin';
  hud.hidden = true;
  hud.innerHTML = `<div class="golf-hud-left"><div class="golf-holecard"><b class="golf-num" data-golf-num>1</b><div class="golf-holetext"><p class="golf-hole"><b data-golf-hole>Hole 1</b><span data-golf-par>Par 4</span><span data-golf-len></span></p><p class="golf-name" data-golf-name></p></div></div><p class="golf-stroke"><span data-golf-stroke>Stroke 1</span><span class="golf-round" data-golf-round></span></p></div>
<div class="golf-hud-mid"><p class="golf-to"><b data-golf-to>0 m</b><span class="golf-to-what">to the pin</span><span class="golf-slope" data-golf-slope></span></p><p class="golf-lie"><i class="golf-lie-dot" data-golf-liedot></i><span data-golf-lie></span><span class="golf-lie-take" data-golf-take></span><span class="golf-lie-stance" data-golf-stance></span></p></div>
<div class="golf-hud-right"><div class="golf-wind" title="The wind: up is down your aim"><i class="golf-compass"><i class="golf-arrow" data-golf-arrow></i></i><p><b data-golf-wind>0</b><span data-golf-windwhat>Calm</span></p></div><button type="button" class="golf-quit" data-golf-quit aria-label="Quit the round"><svg class="mk-xi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><use href="#mk-x" /></svg></button></div>
<div class="golf-pull" data-golf-pull><i class="golf-pull-line" data-golf-pull-line hidden></i></div>
<div class="golf-touch"><div class="golf-tgroup"><button type="button" class="golf-tb" data-golf-aim="1" aria-label="Aim left"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"/></svg><span>Aim</span></button><button type="button" class="golf-tb" data-golf-aim="-1" aria-label="Aim right"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"/></svg><span>Aim</span></button></div><button type="button" class="golf-tb golf-swing" data-golf-swing><b data-golf-swing-word>Swing</b><span data-golf-swing-sub>or pull back</span></button><div class="golf-tgroup"><button type="button" class="golf-tb" data-golf-view aria-label="Camera view"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v12H3z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="13.5" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/></svg><span>View</span></button><button type="button" class="golf-tb" data-golf-look aria-label="Look over the hole"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 21V3l11 4.5L7 12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M3 21h10" stroke="currentColor" stroke-width="2.4"/></svg><span>Hole</span></button><button type="button" class="golf-tb" data-golf-cardbtn aria-label="The scorecard" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 10.5h18M9 5v14M15 5v14" stroke="currentColor" stroke-width="2"/></svg><span>Card</span></button></div></div>
<div class="golf-bottom"><div class="golf-clubrow"><div class="golf-clubs"><button type="button" class="golf-cstep" data-golf-clubstep="-1" aria-label="A longer club"><i aria-hidden="true">‹</i><span data-golf-club-up></span></button><p class="golf-club"><span class="golf-key" data-golf-clubkey>W/S</span><b data-golf-club>Driver</b><span class="golf-carry" data-golf-carry></span></p><button type="button" class="golf-cstep" data-golf-clubstep="1" aria-label="A shorter club"><span data-golf-club-down></span><i aria-hidden="true">›</i></button></div><div class="golf-shot"><button type="button" class="golf-cstep golf-shape" data-golf-shape aria-label="The shot's shape: Straight"><svg viewBox="0 0 24 24" aria-hidden="true"><path data-golf-shape-path d="M12 21V4" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M4 22h16" stroke="currentColor" stroke-width="1.6" opacity=".5"/></svg><span><kbd class="golf-key" data-golf-shapekey>Q</kbd><b data-golf-shape-word>Straight</b></span></button><button type="button" class="golf-cstep golf-spin" data-golf-spin aria-label="Spin: none"><i class="golf-dial" aria-hidden="true"><i class="golf-dial-dot" data-golf-dial></i></i><span><kbd class="golf-key" data-golf-spinkey>E</kbd><b data-golf-spin-word>Spin</b></span></button></div></div>
<div class="golf-meter" data-golf-meter><i class="golf-meter-curve"></i><i class="golf-meter-sweet"></i><i class="golf-meter-over"></i><i class="golf-meter-fill" data-golf-fill></i><i class="golf-meter-zero"></i><i class="golf-meter-full"></i><i class="golf-meter-pin" data-golf-pintick><b>Pin</b></i><i class="golf-meter-power" data-golf-power hidden></i><i class="golf-meter-mark" data-golf-mark></i></div>
<p class="golf-meter-read"><span class="golf-meter-tip" data-golf-tip>Space: swing</span><b class="golf-meter-dist" data-golf-read></b></p>
<p class="golf-keys" data-golf-keys></p></div>
<p class="golf-pop" data-golf-pop hidden></p><p class="golf-note" data-golf-note hidden></p><p class="golf-look" data-golf-lookbar hidden><b data-golf-look-d></b><span data-golf-look-how></span></p><div class="golf-sc golf-sc-over" data-golf-score hidden></div><p class="golf-replay" data-golf-replay hidden><b>Replay</b><span data-golf-replay-what></span></p>`;
  // The pin's flag over the course, wherever it is on screen (placed each frame)
  const pinTag = document.createElement('div');
  pinTag.className = 'golf-pin mk-skin';
  pinTag.hidden = true;
  pinTag.innerHTML = `<i class="golf-pin-flag" aria-hidden="true"></i><b data-golf-pin-d></b>`;
  const card = document.createElement('section');
  card.className = 'shop race-result golf-card mk-skin';
  card.hidden = true;
  card.innerHTML = `<header class="shop-head"><h2 class="shop-title" data-golf-card-title>Hole 1</h2></header><div class="race-result-body"><p class="golf-card-score" data-golf-card-score></p><p class="golf-card-line" data-golf-card-line></p><p class="golf-card-take-line" data-golf-card-take></p><div class="golf-card-map" data-golf-card-map hidden></div><div class="golf-sc" data-golf-card-sc hidden></div></div><div class="golf-card-take"><button type="button" class="mk-btn" data-golf-next>Next hole</button><button type="button" class="mk-btn" data-golf-again>Again</button><button type="button" class="mk-btn" data-golf-done>Done</button></div>`;
  // The clubhouse's menu: carry on a round left, a hole on its own (picked), a nine or all eighteen
  const menu = document.createElement('section');
  menu.className = 'shop golf-menu mk-skin';
  menu.hidden = true;
  menu.innerHTML = `<header class="shop-head"><h2 class="shop-title">Knob Hill</h2><button type="button" class="shop-close" data-golf-menu-close aria-label="Close the golf menu"><svg class="mk-xi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><use href="#mk-x" /></svg></button></header>
<div class="golf-menu-body"><div class="golf-map" data-golf-map aria-label="The course: pick a hole"></div>
<div class="golf-menu-side"><button type="button" class="mk-btn golf-continue" data-golf-continue hidden>Continue</button>
<div class="golf-pick"><button type="button" class="golf-step" data-golf-prev aria-label="The hole before">‹</button><p class="golf-pick-name"><b data-golf-pick-hole>Hole 1</b><span class="golf-pick-title" data-golf-pick-title></span><span data-golf-pick-line></span></p><button type="button" class="golf-step" data-golf-next-hole aria-label="The next hole">›</button></div>
<button type="button" class="mk-btn golf-play" data-golf-one>Play hole</button>
<p class="golf-menu-label">A round</p>
<div class="golf-rounds"><button type="button" class="mk-btn" data-golf-front>Front nine</button><button type="button" class="mk-btn" data-golf-back>Back nine</button><button type="button" class="mk-btn" data-golf-full>All eighteen</button></div>
<p class="golf-menu-label">Challenges</p>
<div class="golf-challenges"><button type="button" class="mk-btn golf-ch" data-golf-ch="closest"><b>Closest to pin</b><span data-golf-ch-line="closest"></span></button><button type="button" class="mk-btn golf-ch" data-golf-ch="drive"><b>Long drive</b><span data-golf-ch-line="drive"></span></button><button type="button" class="mk-btn golf-ch" data-golf-ch="putts"><b>Putting</b><span data-golf-ch-line="putts"></span></button></div>
<p class="golf-bests" data-golf-bests></p><button type="button" class="mk-btn golf-rec-btn" data-golf-records>Records</button>
<div class="golf-records" data-golf-recs hidden><div class="golf-rec-tabs"><button type="button" class="golf-rec-tab" data-golf-rtab="rounds">Rounds</button><button type="button" class="golf-rec-tab" data-golf-rtab="holes">Holes</button><button type="button" class="golf-rec-tab" data-golf-rtab="challenges">Challenges</button></div><div class="golf-rec-body" data-golf-rbody></div><button type="button" class="mk-btn" data-golf-rback>Back</button></div></div></div>`;
  // What the shot's preview lands on, over its ring
  const landTag = document.createElement('div');
  landTag.className = 'golf-landtag mk-skin';
  landTag.hidden = true;
  // The fly-over's call-outs over the hole's hazards (golfcam.ts `hazardsOf()`), placed each frame while it runs
  const calls = Array.from({ length: 4 }, () => {
    const c = document.createElement('p');
    c.className = 'golf-call mk-skin';
    c.hidden = true;
    return c;
  });
  let hazards: Hazard[] = [];
  root.append(hud, pinTag, landTag, ...calls, card, menu);
  const $ = <T extends HTMLElement>(el: HTMLElement, sel: string) => el.querySelector<T>(sel)!;
  const el = {
    hole: $(hud, '[data-golf-hole]'),
    num: $(hud, '[data-golf-num]'),
    len: $(hud, '[data-golf-len]'),
    slope: $(hud, '[data-golf-slope]'),
    lieDot: $(hud, '[data-golf-liedot]'),
    take: $(hud, '[data-golf-take]'),
    windWhat: $(hud, '[data-golf-windwhat]'),
    clubUp: $(hud, '[data-golf-club-up]'),
    clubDown: $(hud, '[data-golf-club-down]'),
    carry: $(hud, '[data-golf-carry]'),
    fill: $(hud, '[data-golf-fill]'),
    pinTick: $(hud, '[data-golf-pintick]'),
    read: $(hud, '[data-golf-read]'),
    keys: $(hud, '[data-golf-keys]'),
    note: $(hud, '[data-golf-note]'),
    pinD: $(pinTag, '[data-golf-pin-d]'),
    score: $(hud, '[data-golf-score]'),
    swingWord: $(hud, '[data-golf-swing-word]'),
    replay: $(hud, '[data-golf-replay]'),
    replayWhat: $(hud, '[data-golf-replay-what]'),
    swingSub: $(hud, '[data-golf-swing-sub]'),
    cardBtn: $(hud, '[data-golf-cardbtn]'),
    lookBar: $(hud, '[data-golf-lookbar]'),
    lookD: $(hud, '[data-golf-look-d]'),
    lookBtn: $(hud, '[data-golf-look]'),
    lookWord: $(hud, '[data-golf-look] span'),
    lookHow: $(hud, '[data-golf-look-how]'),
    cardSc: $(card, '[data-golf-card-sc]'),
    cardMap: $(card, '[data-golf-card-map]'),
    par: $(hud, '[data-golf-par]'),
    name: $(hud, '[data-golf-name]'),
    stroke: $(hud, '[data-golf-stroke]'),
    club: $(hud, '[data-golf-club]'),
    to: $(hud, '[data-golf-to]'),
    lie: $(hud, '[data-golf-lie]'),
    stance: $(hud, '[data-golf-stance]'),
    shapeBtn: $(hud, '[data-golf-shape]'),
    shapePath: $(hud, '[data-golf-shape-path]'),
    shapeWord: $(hud, '[data-golf-shape-word]'),
    shapeKey: $(hud, '[data-golf-shapekey]'),
    spinBtn: $(hud, '[data-golf-spin]'),
    dial: $(hud, '[data-golf-dial]'),
    spinWord: $(hud, '[data-golf-spin-word]'),
    spinKey: $(hud, '[data-golf-spinkey]'),
    arrow: $(hud, '[data-golf-arrow]'),
    wind: $(hud, '[data-golf-wind]'),
    meter: $(hud, '[data-golf-meter]'),
    power: $(hud, '[data-golf-power]'),
    mark: $(hud, '[data-golf-mark]'),
    tip: $(hud, '[data-golf-tip]'),
    pop: $(hud, '[data-golf-pop]'),
    cardTitle: $(card, '[data-golf-card-title]'),
    cardScore: $(card, '[data-golf-card-score]'),
    cardLine: $(card, '[data-golf-card-line]'),
    cardTake: $(card, '[data-golf-card-take]'),
    next: $(card, '[data-golf-next]'),
    again: $(card, '[data-golf-again]'),
    round: $(hud, '[data-golf-round]'),
    cont: $(menu, '[data-golf-continue]'),
    pickHole: $(menu, '[data-golf-pick-hole]'),
    pickTitle: $(menu, '[data-golf-pick-title]'),
    map: $(menu, '[data-golf-map]'),
    pickLine: $(menu, '[data-golf-pick-line]'),
    bests: $(menu, '[data-golf-bests]'),
    one: $(menu, '[data-golf-one]'),
    clubKey: $(hud, '[data-golf-clubkey]'),
    pull: $(hud, '[data-golf-pull]'),
    pullLine: $(hud, '[data-golf-pull-line]'),
  };
  const set = (e: HTMLElement, text: string) => {
    if (e.textContent !== text) e.textContent = text;
  };
  // The meter's zones, from METER and the swing's words: the sweet spot (Perfect), a draw or fade either side, the top
  {
    const pct = (r: number) => ((r - METER.end) / (METER.top - METER.end)) * 100;
    const zone = (sel: string, from: number, to: number) => {
      const e = $(hud, sel);
      e.style.left = `${pct(from).toFixed(2)}%`;
      if (to > from) e.style.width = `${(pct(to) - pct(from)).toFixed(2)}%`;
    };
    const [sweet, curve] = [SWING_WORDS.perfect * METER.window, SWING_WORDS.curve * METER.window];
    zone('.golf-meter-sweet', -sweet, sweet);
    zone('.golf-meter-curve', -curve, curve);
    zone('.golf-meter-over', 1, METER.top);
    zone('.golf-meter-zero', 0, 0);
    zone('.golf-meter-full', 1, 1);
  }

  /* ----- The round ----- */
  let active = false;
  let round: Round | null = null;
  let holes: number[] = [0];
  let phase: Phase = 'aim';
  let aim = 0;
  let clubId: ClubId = 'driver';
  /** The shot's shape and spin (golfplay.ts): straight with none at each new shot, a shape the club can't play put back
   * to straight */
  let shape: ShapeId = 'straight';
  let spinId: SpinId = 'none';
  const spinK = () => SPINS[spinId].k;
  const plugged = () => !challenge && !!round?.play.plugged;
  function fitShot() {
    if (!shapesFor(clubId).includes(shape)) shape = 'straight';
    if (putting()) spinId = 'none';
  }
  const held = new Set<string>();
  /** The meter: its clock (frames' time, capped as the city's is, so a slow frame never jumps it past the line), when the
   * last frame moved it (a press reads where it is between frames), the power once set */
  let meterT = 0;
  let meterAtMs = 0;
  let power: number | null = null;
  let shot: ShotResult | null = null;
  /** Which of the round's holes the shot was played on (the sim moves the round on when a hole's done) */
  let shotOn = 0;
  /** What the save made of the hole and the round the last shot finished */
  let holeDone: ReturnType<typeof finishGolfHole> | null = null;
  let roundDone: RoundResult | null = null;
  /** The hole picked on the menu */
  let pick = 0;
  /** The swing's pose clock, the flight's clock, the camera's move between shots */
  let swingT = 0;
  /** The flight's progress along its path (points: `TRACE` steps each), its TV plan (golfcam.ts `tvPlan()`), whether
   * it's cut to where it comes down yet, or to the cup */
  let flyF = 0;
  let tv: TvPlan = { cutAt: -1, slowFrom: -1, cupCam: false };
  let cut = false;
  let settleT = 0;
  let moveT = 0;
  let popT = 0;
  const at = { x: 0, y: 0, z: 0 };
  const camFrom = new THREE.Vector3();
  const camFromLook = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const want = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  const root0 = { roll: 0, pitch: 0, pivot: 0 };
  /** The shot camera (V cycles it): behind the ball, the landing (a putt: the cup from beyond it), over the hole */
  let view = 0;
  const VIEWS = ['Behind the ball', 'The landing', 'Over the hole'];
  const PUTT_VIEWS = ['Behind the ball', 'From the cup', 'Over the green'];
  /** What was last used (the HUD's hints follow it), the pad's and the touch arrows' aim */
  let input: 'keys' | 'pad' | 'touch' = matchMedia('(hover: none) and (pointer: coarse)').matches ? 'touch' : 'keys';
  let padTurn = 0;
  /** The pad's move of the hole's preview (along, across) */
  const padLook = { s: 0, x: 0 };
  let touchTurn = 0;
  /** The touch swing's pull-back under way: its finger, where it started, the shot it makes so far */
  const pull = { id: -1, x0: 0, y0: 0, power: 0, accuracy: 0, mode: 'none' as 'none' | 'aim' | 'swing' | 'look', lastX: 0, lastY: 0 };
  /** How long the aim's been turned for (it speeds up held) */
  let turnHeld = 0;
  /** The shot read before it's played: the club's reach at each power from here, the power for the pin, the preview */
  let table: Reach[] | null = null;
  let target = { power: 1, short: true };
  let preview: ShotResult | null = null;
  let readKey = '';
  let readAt = 0;
  /** What the preview lands on (its tag over the ring) */
  let landWhat: { text: string; tone: 'good' | 'off' | 'bad' } | null = null;
  /** A challenge being played (golfmodes.ts): which, its day, the ball it's on, each ball's score so far */
  let challenge: { id: ChallengeId; day: string; k: number; scores: (number | null)[] } | null = null;
  /** The shot just played: a great one's words (its replay and the gallery's applause), the replay's clock and camera */
  let great: string | null = null;
  let replayT = 0;
  const replayCam = new THREE.Vector3();
  /** A full drive's camera shake (seconds left) */
  let shakeT = 0;
  /** The caddie's line waits for the shot's turn (after a fly-over) */
  let tipDue = false;
  /** Where each shot on this hole was played from (its card draws them: golfmap.ts `holeSvg()`) */
  let holeShots: Pt[] = [];
  let shotsOf = -1;
  /** The swing's word (`swingWord()`), said as the ball's struck; a tap-in's count down */
  let word = '';
  let tapIn = -1;
  let notT = 0;
  /** The shot's sounds: where in its path it lands (and hits a tree), and whether they've been heard */
  let landAt = -1;
  let treeAt = -1;
  /** The flight's camera: where the ball tops out (it follows it till then), the shot's way, and where it watches from
   * after (by the green for an approach, beside the landing for a long one) */
  let apexAt = 0;
  const followTo = new THREE.Vector3();
  let followGreen = false;
  let heard = { land: false, tree: false, burst: false };
  const sfx = (k: Sfx) => d.sfx?.(k);
  /** A touch screen's buzz (the strike, the cup): only on touch, never under reduced motion */
  const buzz = (p: number | number[]) => {
    if (input === 'touch' && !d.reduced) navigator.vibrate?.(p);
  };

  const hole = () => HOLES[round!.play.hole];
  const ballAt = () => round!.play.ball;
  /** Where the ball was addressed: he swings there while the sim's already moved it on to where it stops */
  const addr = { x: 0, y: 0, z: 0 };
  const lieNow = () => surfaceAt(ballAt().x, ballAt().z);
  const putting = () => clubId === 'putter';
  const pinDist = () => {
    const p = pinOf(round!.play.hole);
    return Math.hypot(p[0] - ballAt().x, p[1] - ballAt().z);
  };
  const dir = () => [Math.sin(aim), Math.cos(aim)] as const;

  function pop(text: string, s = 1.8, tone: '' | 'good' | 'off' | 'bad' = '') {
    set(el.pop, text);
    el.pop.dataset.tone = tone;
    el.pop.hidden = false;
    // (again, if it's the same word: its animation from the start)
    el.pop.style.animation = 'none';
    void el.pop.offsetWidth;
    el.pop.style.animation = '';
    popT = s;
  }
  /** A small line under the HUD's middle: the carry, where it stopped, what's left */
  function note(text: string, s = 2.6) {
    set(el.note, text);
    el.note.hidden = false;
    notT = s;
  }

  /** Ready to play the ball where it lies: aimed at the pin, the club for the distance, Degen at the ball */
  function ready() {
    const b = ballAt();
    Object.assign(addr, b);
    // (the shots of this hole, for its card: a new hole starts them again)
    if (shotsOf !== round!.at || round!.play.strokes === 0) holeShots = [];
    shotsOf = round!.at;
    const lastShot = holeShots.at(-1);
    if (!lastShot || Math.hypot(lastShot[0] - b.x, lastShot[1] - b.z) > 0.05) holeShots.push([b.x, b.z]);
    const p = pinOf(round!.play.hole);
    aim = Math.atan2(p[0] - b.x, p[1] - b.z);
    clubId = pickClub(pinDist(), lieNow());
    shape = 'straight';
    spinId = 'none';
    if (markHole !== round!.play.hole) pitchMark.visible = false;
    phase = 'aim';
    power = null;
    meterT = 0;
    ball.position.set(b.x, b.y + 0.05, b.z);
    ball.visible = true;
    near.hole(round!.play.hole);
    near.tufts(b.x, b.z);
    // (the last shot's trail gone: a ball played again from the same spot must not look like it's still out there)
    clearTrail();
    // (the crowd's golfers off this hole while it's played; the green's slope shown for a putt)
    PLAYING.hole = round!.play.hole;
    if (lieNow() === 'green') paintSlopes(round!.play.hole);
    readKey = '';
    readShot(true);
    measurePinTop();
    tipDue = true;
    // A tap-in: inside `GIMME` of the cup, if a putt struck for it drops, he plays it (still a stroke)
    tapIn = -1;
    if (lieNow() === 'green' && pinDist() < GIMME && preview?.holed) tapIn = d.reduced ? 0.3 : 0.75;
    paintHud();
  }

  /** The shot read from where the ball lies (the club, the aim, the wind): its reach at each power, the pin's power, the
   * preview at it. Worked out again when one changes, at most every 90 ms while the aim's turning */
  function readShot(now = false) {
    if (!round) return;
    const b = ballAt();
    const key = `${round.play.hole}|${b.x.toFixed(2)},${b.z.toFixed(2)}|${clubId}|${aim.toFixed(4)}|${shape}|${spinId}|${plugged()}`;
    if (key === readKey) return;
    const t = performance.now();
    if (!now && t - readAt < 90) return;
    readKey = key;
    readAt = t;
    const w = windOn(round);
    const pin = pinOf(round.play.hole);
    table = reachTable(b, clubId, aim, w, { shape, spin: spinK(), plugged: plugged() });
    // (a putt to die just past the cup; a full shot's preview at full power when the pin's out of its reach)
    target = powerFor(table, pinDist() + (putting() ? 0.2 : 0));
    const p = Math.min(1, target.power);
    preview = strike(b, { club: clubId, aim, power: p, accuracy: 0, shape, spin: spinK() }, w, putting() ? pin : null, 0, { toLand: !putting(), plugged: plugged() });
    paintStance();
    // The dots: evenly along the flight to where it lands (a putt: its first stretch on the ground)
    const path = preview.path;
    let n = path.length - 1;
    if (putting()) n = Math.max(1, Math.round(n * PUTT_SHOWN));
    const count = Math.min(DOTS, Math.max(2, Math.round(n / (putting() ? 1 : 1.5))));
    for (let i = 0; i < count; i++) {
      const f = ((i + 1) / count) * n;
      const k = Math.floor(f);
      const [a, q] = [path[k], path[Math.min(path.length - 1, k + 1)]];
      const u = f - k;
      dotAt[i].set(a.x + (q.x - a.x) * u, a.y + (q.y - a.y) * u + (putting() ? 0.03 : 0), a.z + (q.z - a.z) * u);
    }
    dots.count = count;
    const end = putting() ? null : (preview.land ?? preview.at);
    if (end) ring.position.set(end.x, groundAt(end.x, end.z), end.z);
    // (what it comes down on: the trees first, then off the club's land, then the lie)
    landWhat = null;
    if (end) {
      const lie = surfaceAt(end.x, end.z);
      if (preview.tree) landWhat = { text: 'Trees', tone: 'bad' };
      else if (outOfBounds(end.x, end.z)) landWhat = { text: 'Out of bounds', tone: 'bad' };
      else if (lie === 'water' || lie === 'bunker') landWhat = { text: lieName(lie), tone: 'bad' };
      else if (lie === 'rough' || lie === 'native' || lie === null) landWhat = { text: lieName(lie), tone: 'off' };
      else landWhat = { text: lieName(lie), tone: 'good' };
    }
  }

  /** A hole's fly-over (golfcam.ts): from high behind the tee along the hole to over the green, its hazards called out
   * as they come into view, then a glide back to the ball (none under reduced motion; any key, press or tap skips it) */
  let tourT = 0;
  let tourRun = 0;
  const tourEnd = () => TOUR.start + tourRun + TOUR.hold + TOUR.glide;
  function tourHole() {
    if (!round) return;
    const h = hole();
    tourRun = tourTime(h);
    pop(`Hole ${h.n}`, 2.2);
    note(`Par ${h.par} · ${metres(lengthOf(h))} · ${h.name}`, d.reduced ? 3 : TOUR.start + tourRun);
    if (d.reduced) {
      shotCamera(camera.position, camLook);
      camera.lookAt(camLook);
      phase = 'aim';
      return;
    }
    const c = tourCam(h, 0, pinOf(round.play.hole), groundAt);
    camFrom.set(c.pos.x, c.pos.y, c.pos.z);
    camFromLook.set(c.look.x, c.look.y, c.look.z);
    camera.position.copy(camFrom);
    camLook.copy(camFromLook);
    camera.lookAt(camLook);
    hazards = hazardsOf(h);
    calls.forEach((el, i) => {
      el.textContent = hazards[i]?.text ?? '';
      el.dataset.kind = hazards[i]?.kind ?? '';
    });
    tourT = 0;
    phase = 'tour';
    // (no preview and no swing's tip till it's the shot's turn)
    dots.visible = ring.visible = false;
    set(el.tip, '');
    set(el.read, '');
  }
  function skipTour() {
    if (phase === 'tour') tourT = tourEnd();
  }
  /** The call-outs placed over their hazards while the fly-over's camera is `camS` along the hole (golfcam.ts `callOn()`) */
  function paintCalls(camS: number) {
    const W = root.clientWidth;
    const H = root.clientHeight;
    calls.forEach((el, i) => {
      const hz = hazards[i];
      let show = !!hz && callOn(hz, camS);
      if (show) {
        pv.set(hz.at[0], groundAt(hz.at[0], hz.at[1]) + 1.2, hz.at[1]).project(camera);
        const [x, y] = [((pv.x + 1) / 2) * W, ((1 - pv.y) / 2) * H];
        show = pv.z < 1 && x > 40 && x < W - 40 && y > pinTop && y < H - 60;
        if (show) el.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
      }
      el.hidden = !show;
    });
  }
  function hideCalls() {
    for (const el of calls) el.hidden = true;
  }

  /** The hole's preview (P, the pad's X, Hole): the camera up over the hole at a spot along it (`lookS` from the tee)
   * and across it (`lookX`), moved by the keys, the stick, a drag or the wheel; back to the ball on P, Esc, B or Back */
  let lookS = 0;
  let lookX = 0;
  /** On the green the preview's the read instead (golfcam.ts `readCam()`): its turn round the putt's middle, its zoom */
  let readOn = false;
  let readA = 0;
  let readZ = 1;
  function enterLook() {
    if (!round || phase !== 'aim' || tapIn >= 0) return;
    readOn = putting();
    if (readOn) {
      const b = ballAt();
      const p = pinOf(round.play.hole);
      readA = readStart([b.x, b.z], p, slopeAt((b.x + p[0]) / 2, (b.z + p[1]) / 2));
      readZ = 1;
      paintGrid(round.play.hole);
      readGrid.visible = flowDots.visible = true;
      slopes.visible = false;
    }
    const h = hole();
    const b = ballAt();
    const here = nearestOn(h, b.x, b.z).s;
    // (from a little past the ball, toward the green)
    lookS = Math.min(lengthOf(h), here + 35);
    lookX = 0;
    endPull();
    phase = 'look';
  }
  function exitLook() {
    if (phase !== 'look') return;
    phase = 'aim';
    endRead();
    el.lookBar.hidden = true;
    paintHud();
  }
  function endRead() {
    readOn = false;
    readGrid.visible = flowDots.visible = false;
  }
  const toggleLook = () => (phase === 'look' ? exitLook() : enterLook());
  function lookCamera(out: THREE.Vector3, at: THREE.Vector3) {
    if (readOn) {
      const b = ballAt();
      const c = readCam([b.x, b.z], pinOf(round!.play.hole), readA, readZ, groundAt);
      out.set(c.pos.x, c.pos.y, c.pos.z);
      at.set(c.look.x, c.look.y, c.look.z);
      return;
    }
    const h = hole();
    const p = along(h, lookS);
    const [dx, dz] = p.dir;
    const [cx, cz] = [-dz, dx];
    const [x, z] = [p.at[0] + cx * lookX, p.at[1] + cz * lookX];
    const g = groundAt(x, z);
    out.set(x - dx * LOOK.back, g + LOOK.up, z - dz * LOOK.back);
    at.set(x + dx * 10, g, z + dz * 10);
  }
  /** Move the preview's spot: `ds` along the hole, `dx` across it */
  function lookMove(ds: number, dx: number) {
    // (the read: across turns it round the putt's middle, along draws it in and out)
    if (readOn) {
      readA += (dx / LOOK.across) * READ.turn;
      readZ = Math.max(READ.zoom[0], Math.min(READ.zoom[1], readZ * Math.exp((-ds / LOOK.along) * 0.8)));
      return;
    }
    const h = hole();
    lookS = Math.max(0, Math.min(lengthOf(h) + 15, lookS + ds));
    lookX = Math.max(-LOOK.wide, Math.min(LOOK.wide, lookX + dx));
  }

  /** Where the camera sits for a shot, and what it looks at */
  function shotCamera(out: THREE.Vector3, look: THREE.Vector3) {
    const b = ballAt();
    const [fx, fz] = dir();
    // (behind the ball, a little to his side of it so he's in the picture, the ball low in the middle of it; or high
    // over it looking down the aim, V: the hole laid out ahead)
    // (behind it a little higher than eye level, so the ground ahead reads and the preview's arc rises into the sky)
    // (a full shot looks down the way toward where the preview lands, so the landing's on the ground, not the horizon)
    const land = preview?.land ? Math.hypot(preview.land.x - b.x, preview.land.z - b.z) : 30;
    if (view === 1) {
      if (putting()) {
        // (from beyond the cup, low, looking back down the line at the ball)
        const p = pinOf(round!.play.hole);
        out.set(p[0] + fx * 5, groundAt(p[0], p[1]) + 2.6, p[1] + fz * 5);
        look.set((p[0] + b.x) / 2, b.y, (p[1] + b.z) / 2);
      } else {
        // (high behind where it comes down, looking at it: the ground round the landing)
        const L = preview?.land ?? { x: b.x + fx * land, y: b.y, z: b.z + fz * land };
        out.set(L.x - fx * 16, groundAt(L.x, L.z) + 14, L.z - fz * 16);
        look.set(L.x + fx * 3, groundAt(L.x, L.z), L.z + fz * 3);
      }
      return;
    }
    const high = view === 2;
    // (a full shot from further back and off to his side: the ball in the lower third above the HUD, the arc's bend seen;
    // a putt from the line's other side, so he never stands in front of its break; a phone upright or on its side: its controls take the bottom third, so the view looks further down to keep the
    // ball above them)
    const tall = camera.aspect < 0.8;
    const squat = camera.aspect > 1.85;
    const full = [9, 3.2, tall ? 7 : squat ? 10 : Math.max(16, Math.min(34, land * 0.35)), tall ? 1 : 2];
    const putt = tall ? [3.4, 2, 2.2, -0.6] : squat ? [3, 1.7, 2.8, -0.7] : [2.8, 1.45, 4, -0.7];
    const [back, up, ahead, side] = high ? (putting() ? [5, 7, 3, 0] : [10, 26, 40, 0]) : putting() ? putt : full;
    const [sx, sz] = [-fz * side, fx * side];
    out.set(b.x - fx * back - sx, Math.max(b.y, groundAt(b.x - fx * back, b.z - fz * back)) + up, b.z - fz * back - sz);
    const [lx, lz] = [b.x + fx * ahead, b.z + fz * ahead];
    look.set(lx, putting() || high ? b.y : Math.min(b.y + 0.3, groundAt(lx, lz) + 0.3), lz);
  }

  /** Degen side-on at the ball (the target to his left), posed `swingT` into his swing or putt */
  function poseHero(t: number) {
    const b = addr;
    const [fx, fz] = dir();
    // (his chest faces across the line: facing +z his left is +x, so the line's (fx, fz) is to his left when he faces (-fz, fx))
    const [cx, cz] = [-fz, fx];
    const x = b.x - cx * ADDRESS;
    const z = b.z - cz * ADDRESS;
    const P = hero.pose;
    if (putting()) puttPose(P, t % PUTT_SECONDS);
    else golfPose(P, t % GOLF_SECONDS);
    P.grip = putting() ? [PUTT.grip, PUTT.grip] : [GOLF.grip, GOLF.grip];
    hero.update();
    const y = golfLift(x, z);
    placeRoot(hero.g, x, y, z, Math.atan2(cx, cz), d.scale, root0);
    hero.g.visible = true;
    at.x = x;
    at.y = y;
    at.z = z;
  }

  function paintHud() {
    if (!round) return;
    const h = hole();
    set(el.num, `${h.n}`);
    set(el.hole, `Hole ${h.n}`);
    set(el.par, `Par ${h.par}`);
    set(el.len, metres(lengthOf(h)));
    set(el.name, h.name);
    set(el.stroke, challenge ? `${CHALLENGES[challenge.id].name} · ball ${challenge.k + 1} of ${CHALLENGES[challenge.id].balls}` : `Stroke ${round.play.strokes + 1}`);
    // (in a round of more than one: which of them, and the score so far)
    const many = round.holes.length > 1;
    el.round.hidden = !many;
    if (many) set(el.round, `${round.at + 1} of ${round.holes.length} · ${parWords(toPar(round))}`);
    // The club: its name, its carry from this lie (and the clubs either side, to step to)
    const ids = CLUBS.map((c) => c.id);
    const ci = ids.indexOf(clubId);
    const c = CLUBS[ci];
    set(el.club, c.name);
    const lie = lieNow();
    // (its carry at full power from here, the wind and the ground in it, once read; its book carry till then)
    set(el.carry, putting() ? 'Putt' : metres(table && readKey.includes(`|${clubId}|`) ? reachAt(table, 1) : c.carry * lieTake(lie, clubId)));
    set(el.clubUp, ci > 0 ? CLUBS[ci - 1].name : '');
    set(el.clubDown, ci < CLUBS.length - 1 ? CLUBS[ci + 1].name : '');
    (el.clubUp.parentElement as HTMLButtonElement).disabled = ci === 0;
    (el.clubDown.parentElement as HTMLButtonElement).disabled = ci === CLUBS.length - 1;
    // The pin: how far, and up or down to it
    set(el.to, metres(pinDist()));
    const p = pinOf(round.play.hole);
    const rise = (groundAt(p[0], p[1]) - ballAt().y) * 1.8;
    set(el.slope, Math.abs(rise) < 1 ? '' : `${rise > 0 ? '▲' : '▼'} ${Math.round(Math.abs(rise))} m`);
    el.slope.dataset.way = rise > 0 ? 'up' : 'down';
    // The lie: its colour, its name, its share of a full shot with this club
    set(el.lie, plugged() ? `${lieName(lie)} · Plugged` : lieName(lie));
    el.lieDot.style.background = lie ? LIE_COLOURS[lie] : '#ff5a5a';
    const take = putting() ? 1 : lieTake(lie, clubId) * (plugged() ? PLUG.take : 1);
    set(el.take, take < 0.995 ? `${Math.round(take * 100)}%` : '');
    el.take.dataset.bad = String(take < 0.75);
    // The wind: its speed, on a compass as the camera looks (up the screen is down the aim), and whether it's behind
    const w = windOn(round);
    const kmh = Math.round(w.speed * 1.8 * 3.6);
    set(el.wind, `${kmh} km/h`);
    const rel = w.dir - aim;
    el.arrow.style.transform = `rotate(${((-rel * 180) / Math.PI).toFixed(0)}deg)`;
    const along = Math.cos(rel);
    set(el.windWhat, kmh < 2 ? 'Calm' : along > 0.6 ? 'Behind' : along < -0.6 ? 'Into' : Math.sin(rel) > 0 ? 'From the right' : 'From the left');
    paintShot();
    readShot();
  }
  /** The shot's shape and spin by the club: its icon (as seen from behind him: the ball away up the screen; a punch
   * and a flop side-on), its word, the spin's dial (its dot where the club meets the ball: low back spin, high top) */
  const SHAPE_PATHS: Record<ShapeId, string> = {
    straight: 'M12 21V4',
    draw: 'M10 21C19 14 15 7 8 4',
    fade: 'M14 21C5 14 9 7 16 4',
    punch: 'M3 19Q12 9 21 19',
    flop: 'M6 20Q12 -4 18 20',
  };
  function paintShot() {
    const can = shapesFor(clubId).length > 1;
    el.shapeBtn.toggleAttribute('disabled', !can);
    el.spinBtn.toggleAttribute('disabled', putting());
    el.shapePath.setAttribute('d', SHAPE_PATHS[shape]);
    set(el.shapeWord, SHAPES[shape].name);
    el.shapeBtn.setAttribute('aria-label', `The shot's shape: ${SHAPES[shape].name}`);
    el.shapeBtn.dataset.on = String(shape !== 'straight');
    set(el.spinWord, spinId === 'none' ? 'Spin' : spinId === 'back' ? 'Back' : 'Top');
    el.spinBtn.setAttribute('aria-label', SPINS[spinId].name);
    el.spinBtn.dataset.on = String(spinId !== 'none');
    el.dial.dataset.spin = spinId;
    const keys = input !== 'touch';
    el.shapeKey.hidden = el.spinKey.hidden = !keys;
    set(el.shapeKey, input === 'pad' ? 'LT' : 'Q');
    set(el.spinKey, input === 'pad' ? 'RT' : 'E');
  }
  /** The lie's say for this aim: the stance on a slope (uphill, the ball above his feet), on a green its speed and grain */
  function paintStance() {
    const b = ballAt();
    const lie = lieNow();
    let words = '';
    if (putting()) {
      const f = greenFeel(b.x, b.z);
      if (f) words = greenWords(f, aim);
    } else if (lie !== 'tee') words = stanceAt(slopeAt(b.x, b.z), aim).words.join(' · ');
    set(el.stance, words);
  }
  /** Q (the pad's LT, the shape's button): the next shape the club can play */
  function stepShape() {
    if (phase !== 'aim' || pull.id >= 0) return;
    const ids = shapesFor(clubId);
    if (ids.length < 2) return;
    shape = ids[(ids.indexOf(shape) + 1) % ids.length];
    readShot(true);
    paintHud();
    note(SHAPES[shape].name, 1.1);
  }
  /** E (the pad's RT, the dial): no spin, back spin, top spin */
  function stepSpin() {
    if (phase !== 'aim' || pull.id >= 0 || putting()) return;
    spinId = SPIN_IDS[(SPIN_IDS.indexOf(spinId) + 1) % SPIN_IDS.length];
    readShot(true);
    paintHud();
    note(SPINS[spinId].name, 1.1);
  }

  /** The preview (its dots and ring, kept a few pixels across wherever they are) and the pin's flag on screen */
  const m4 = new THREE.Matrix4();
  const q0 = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pv = new THREE.Vector3();
  /** A ring stood on the ground at its spot, turned to the camera, `k` of its distance across */
  const foot = new THREE.Vector3();
  function stand(r: THREE.Mesh, k: number) {
    foot.set(r.position.x, groundAt(r.position.x, r.position.z), r.position.z);
    const s = Math.max(0.6, camera.position.distanceTo(foot) * k);
    r.scale.setScalar(s);
    r.position.y = foot.y + s * 0.9;
    r.quaternion.copy(camera.quaternion);
  }
  function paintAim(t = 0) {
    const show = phase === 'aim' || phase === 'meter' || phase === 'look';
    if (phase !== 'fly') ball.scale.setScalar(Math.min(7, Math.max(1, camera.position.distanceTo(ball.position) * BALL_SIZE)));
    dots.visible = show && dots.count > 0;
    if (dots.visible) {
      for (let i = 0; i < dots.count; i++) {
        const k = camera.position.distanceTo(dotAt[i]) * DOT_SIZE * (putting() ? 0.8 : 1);
        dots.setMatrixAt(i, m4.compose(dotAt[i], q0, sc.set(k, k, k)));
      }
      dots.instanceMatrix.needsUpdate = true;
    }
    ring.visible = show && !putting() && !!preview?.land;
    if (ring.visible) stand(ring, 0.022 * (1 + Math.sin(t * 4) * 0.06));
    if (ring.visible) ringMat.color.set(target.short ? '#00eaff' : '#3ddc84');
    slopes.visible = putting() && slopesOn === round!.play.hole && show && !readOn;
    paintPin();
  }
  /** The highest the pin's flag goes: under the HUD's blocks; the lowest: over the bottom's controls (the tag hangs
   * over its point; measured when a shot's ready: they don't move between) */
  let pinTop = 120;
  let pinBottom = -1;
  function measurePinTop() {
    const r = root.getBoundingClientRect();
    const low = Math.max(...[...hud.querySelectorAll<HTMLElement>('.golf-hud-left, .golf-hud-mid, .golf-hud-right')].map((b) => b.getBoundingClientRect().bottom - r.top));
    pinTop = Math.max(90, low + 48);
    // (the bottom's pieces that are drawn: on touch its box is only a layout's, none of its own)
    const tops = [...hud.querySelectorAll<HTMLElement>('.golf-clubs, .golf-shot, .golf-meter, .golf-meter-read, .golf-keys, .golf-tgroup, .golf-swing')]
      .map((b) => b.getBoundingClientRect())
      .filter((b) => b.height > 0 && b.width > 0)
      .map((b) => b.top - r.top);
    pinBottom = tops.length ? Math.max(pinTop + 20, Math.min(...tops) - 6) : -1;
  }
  /** A tag over the course at a point, kept on screen (the pin's flag, the landing's lie) */
  function place(tag: HTMLElement, x: number, y: number, z: number, top: number): boolean {
    pv.set(x, y, z).project(camera);
    if (pv.z > 1 || Math.abs(pv.x) > 1.4) return false;
    const W = root.clientWidth;
    const H = root.clientHeight;
    const sx = Math.max(40, Math.min(W - 40, ((pv.x + 1) / 2) * W));
    const sy = Math.max(top, Math.min(H - 150, ((1 - pv.y) / 2) * H));
    tag.style.transform = `translate(${sx.toFixed(0)}px, ${sy.toFixed(0)}px)`;
    return true;
  }
  function paintLand() {
    const show = ring.visible && !!landWhat && (phase === 'aim' || phase === 'meter' || phase === 'look');
    landTag.hidden = !show || !place(landTag, ring.position.x, ring.position.y - ring.scale.x * 1.05, ring.position.z, pinTop);
    if (!landTag.hidden && landWhat) {
      set(landTag, landWhat.text);
      landTag.dataset.tone = landWhat.tone;
    }
  }
  /** The pin's tag over its flag (`hole`: the shot's own while it's out, the round having moved on once it's holed) */
  function paintPin(hole = round?.play.hole ?? 0) {
    paintLand();
    if (!round || phase === 'card' || phase === 'replay') {
      pinTag.hidden = true;
      return;
    }
    const p = pinOf(hole);
    pv.set(p[0], groundAt(p[0], p[1]) + 2.4, p[1]).project(camera);
    if (pv.z > 1) {
      pinTag.hidden = true;
      return;
    }
    const W = root.clientWidth;
    const H = root.clientHeight;
    const x = Math.max(28, Math.min(W - 28, ((pv.x + 1) / 2) * W));
    const y = Math.max(pinTop, Math.min(pinBottom > 0 ? pinBottom : H - 150, ((1 - pv.y) / 2) * H));
    pinTag.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
    pinTag.hidden = false;
    set(el.pinD, metres(Math.hypot(p[0] - ball.position.x, p[1] - ball.position.z)));
  }

  /** The meter's reading at its clock: up past the top and back down to its end */
  const reading = (t: number) => {
    const up = METER.top / METER.rate;
    return t <= up ? t * METER.rate : METER.top - (t - up) * METER.rate;
  };
  /** Where a reading sits along the bar: its left the end of the swing's way down, its right the top */
  const meterPct = (r: number) => ((r - METER.end) / (METER.top - METER.end)) * 100;
  const meterAt = (r: number) => `${meterPct(r).toFixed(2)}%`;
  /** The controls' legend under the meter, for the input in use */
  let keysFor = '';
  function paintKeys() {
    // (P / X / Hole is the green's read while putting)
    const lk = putting() ? 'Read' : 'Hole';
    if (keysFor === input + lk) return;
    keysFor = input + lk;
    set(el.lookWord, lk);
    el.lookBtn.setAttribute('aria-label', putting() ? 'Read the green' : 'Look over the hole');
    // (each a button too: a click does it)
    const k = (keys: string[], what: string, act = '') => `<button type="button" data-golf-act="${act}"${act ? '' : ' disabled'}>${keys.map((x) => `<kbd>${x}</kbd>`).join('')}${what}</button>`;
    const many = !!round && round.holes.length > 1;
    el.keys.innerHTML =
      input === 'touch'
        ? '<span>Drag across to aim</span><span>Pull down or tap Swing</span>'
        : input === 'pad'
          ? [k(['◀', '▶'], 'Aim'), k(['LB', 'RB'], 'Club'), k(['LT', 'RT'], 'Shape · Spin'), k(['A'], 'Swing', 'swing'), k(['Y'], 'View', 'view'), k(['X'], lk, 'look'), many ? k(['View'], 'Card', 'card') : '', k(['B'], 'Quit', 'quit')].join('')
          : [k(['A', 'D'], 'Aim'), k(['W', 'S'], 'Club'), k(['Q', 'E'], 'Shape · Spin'), k(['Space'], 'Swing', 'swing'), k(['V'], 'View', 'view'), k(['P'], lk, 'look'), k(['R'], 'Reset', 'reset'), many ? k(['C'], 'Card', 'card') : '', k(['Esc'], 'Quit', 'quit')].join('');
  }
  function paintMeter() {
    const swinging = phase === 'meter' || (pull.id >= 0 && pull.mode === 'swing');
    const v = phase === 'meter' ? reading(meterT) : pull.id >= 0 && pull.mode === 'swing' ? pull.power : 0;
    el.mark.style.left = meterAt(v);
    el.mark.hidden = !swinging && phase !== 'swing';
    // (the power filling up from the line as it rises; once set, held there)
    const top = power ?? Math.max(0, v);
    el.fill.style.left = meterAt(0);
    el.fill.style.width = `${(meterPct(top) - meterPct(0)).toFixed(2)}%`;
    el.fill.classList.toggle('is-over', top > 1);
    el.power.hidden = power === null;
    if (power !== null) el.power.style.left = meterAt(power);
    // (the pin's power, when it's in reach)
    el.pinTick.hidden = target.short || phase === 'swing' || phase === 'fly';
    el.pinTick.style.left = meterAt(Math.min(METER.top, target.power));
    const b = input === 'pad' ? 'A' : 'Space';
    const tip = input === 'touch' ? (pull.id >= 0 && pull.mode === 'swing' ? 'Let go to swing' : 'Pull back to swing') : `${b}: swing`;
    set(el.tip, phase === 'aim' ? tip : phase === 'meter' ? (power === null ? `${b}: power` : `${b}: accuracy`) : '');
    // The distance live: what the power so far sends it (its carry; a putt's roll), or before the swing the pin's power
    const reach = (p: number) => (table ? reachAt(table, p) : 0);
    const read = swinging || power !== null ? metres(reach(power ?? Math.max(0, v))) : target.short ? 'Pin out of reach' : `${Math.round(Math.min(1, target.power) * 100)}% to the pin`;
    set(el.read, phase === 'aim' || phase === 'meter' || pull.id >= 0 ? read : '');
    set(el.clubKey, input === 'pad' ? 'LB/RB' : 'W/S');
    el.clubKey.hidden = input === 'touch';
    // The touch bar's Swing: which of the meter's taps is next (Skip in the fly-over, Back from the hole's preview)
    const sw = phase === 'tour' || phase === 'replay' ? 'Skip' : phase === 'look' ? 'Back' : phase === 'meter' ? (power === null ? 'Power' : 'Accuracy') : phase === 'aim' ? 'Swing' : '…';
    set(el.swingWord, sw);
    set(el.swingSub, phase === 'aim' ? 'or pull back' : phase === 'meter' ? 'tap now' : '');
    el.swingWord.parentElement!.dataset.step = phase === 'meter' ? (power === null ? 'power' : 'accuracy') : phase;
    el.cardBtn.hidden = !round || round.holes.length < 2;
    paintKeys();
  }

  /** The third press (or the meter run out): the shot played, the swing under way */
  function swing(accuracy: number) {
    if (!round || power === null) return;
    const s = { club: clubId, aim, power, accuracy, shape, spin: spinK() };
    word = swingWord(power, accuracy, putting());
    shotOn = round.at;
    holeDone = null;
    roundDone = null;
    if (challenge) {
      // (a challenge's ball: struck from where it sits in the day's wind, the lie's spray seeded by the ball; scored)
      const pin = pinOf(round.play.hole);
      round.shots++;
      shot = strike(round.play.ball, s, windOn(round), pin, rng(round.seed * 7919 + round.shots * 104729)() * 2 - 1);
      challenge.scores.push(scoreShot(challenge.id, shot, round.play.ball, round.play.hole, pin).score);
    } else shot = playShot(round, s, pinOf);
    // On the save: the hole done counted, the round done paid, or the round kept to carry on
    // (a challenge: nothing on the save till it's done)
    if (!challenge) {
      const save = d.game.save();
      if (round.at !== shotOn) holeDone = finishGolfHole(save, round.holes[shotOn], round.card[shotOn] ?? 0);
      if (roundOver(round)) {
        roundDone = finishGolfRound(save, { holes: round.holes, card: round.card.map((c) => c ?? 20), now: Date.now(), prizes: d.prizes() });
        dropRound(save);
      } else keepRound(save, round as unknown as SavedRound);
      d.game.commit();
    }
    // (where it lands, and where a tree stopped it: the sounds' moments)
    landAt = treeAt = -1;
    heard = { land: false, tree: false, burst: false };
    if (shot && !putting()) {
      let hi = 0;
      for (let i = 1; i < shot.path.length; i++) {
        const [a, q] = [shot.path[i - 1], shot.path[i]];
        const h = q.y - groundAt(q.x, q.z);
        if (shot.tree && treeAt < 0 && h > 0.3 && i > 1) {
          const [p0, p1] = [shot.path[i - 2], a];
          const before = Math.hypot(p1.x - p0.x, p1.z - p0.z);
          if (before > 0.05 && Math.hypot(q.x - a.x, q.z - a.z) < before * 0.35) treeAt = i;
        }
        hi = Math.max(hi, h);
        if (hi > 0.4 && h < 0.08) {
          landAt = i;
          break;
        }
      }
    }
    phase = 'swing';
    if (!putting()) sfx('whoosh');
    swingT = putting() ? SWING_FROM.putt : SWING_FROM.golf;
    flyF = 0;
    cut = false;
    clearTrail();
    if (shot) followCam(shot);
    // (the TV shot: none of its cuts or slow motion under reduced motion)
    tv =
      shot && !d.reduced
        ? tvPlan({ path: shot.path, per: TRACE * STEP, landAt, apexAt, pin: pinOf(round!.holes[shotOn]), holed: shot.holed, putting: putting(), carry: shot.carry, penalty: !!shot.penalty })
        : { cutAt: -1, slowFrom: -1, cupCam: false };
  }

  /** Where the flight's camera goes once the ball's past its top: by the green (an approach that ends near the pin, or
   * holed), else beside where it comes down, the way it's going on ahead of it */
  function followCam(r: ShotResult) {
    let top = -Infinity;
    apexAt = 0;
    r.path.forEach((p, i) => {
      if (p.y > top) {
        top = p.y;
        apexAt = i;
      }
    });
    const end = r.at;
    const L = Math.hypot(end.x - addr.x, end.z - addr.z) || 1;
    const [fx, fz] = [(end.x - addr.x) / L, (end.z - addr.z) / L];
    const [cx, cz] = [-fz, fx];
    const pin = pinOf(round!.holes[shotOn]);
    followGreen = !r.penalty && r.carry > 20 && (r.holed || Math.hypot(end.x - pin[0], end.z - pin[1]) < 30);
    if (followGreen) {
      // (off the green's side and a little past the pin, low: the ball dropping in, the flag in the picture)
      const g = groundAt(pin[0], pin[1]);
      followTo.set(pin[0] + cx * 13 + fx * 5, g + 5.5, pin[1] + cz * 13 + fz * 5);
    } else {
      const l = r.land ?? end;
      const g = groundAt(l.x, l.z);
      followTo.set(l.x - fx * 13 + cx * 6, Math.max(g, addr.y) + 7, l.z - fz * 13 + cz * 6);
    }
  }

  /** A challenge: its hole played as a round of one with the day's seed (the day's wind for everyone), its first ball
   * where it starts; never kept as a round */
  function startChallenge(id: ChallengeId) {
    const day = dayKey(Date.now());
    challenge = { id, day, k: 0, scores: [] };
    start([challengeHole(id, day)], null, daySeed(day));
  }
  function start(list: number[], saved?: SavedRound | null, seed?: number) {
    if (!seed) challenge = null;
    holes = saved ? saved.holes : list;
    round = saved ? (JSON.parse(JSON.stringify(saved)) as Round) : newRound(holes, seed ?? (Date.now() & 0x7fffffff) | 1);
    if (challenge) round.play.ball = round.play.from = startBall(challenge.id, challenge.day, 0, pinOf);
    if (!saved && !challenge) {
      keepRound(d.game.save(), round as unknown as SavedRound);
      d.game.commit();
    }
    active = true;
    scene.add(group);
    hero.hands[1].add(club);
    hud.hidden = card.hidden = menu.hidden = true;
    hud.hidden = false;
    keysFor = '';
    root.classList.add('is-golfing');
    hud.classList.remove('is-tour', 'is-look');
    held.clear();
    endPull();
    view = 0;
    ready();
    shotCamera(camera.position, camLook);
    camera.lookAt(camLook);
    poseHero(0);
    paintScore();
    // (on a tee: its fly-over first)
    if (round.play.strokes === 0) tourHole();
  }
  function stop() {
    if (!active) return;
    // (a round left part-way is kept: Continue on the menu carries it on; a challenge isn't)
    if (round && !roundOver(round) && phase !== 'menu' && !challenge) d.toast('Round kept · Continue at the clubhouse door', 3000);
    challenge = null;
    active = false;
    PLAYING.hole = -1;
    slopes.visible = false;
    endRead();
    hideCalls();
    pinTag.hidden = landTag.hidden = true;
    el.note.hidden = el.pop.hidden = el.lookBar.hidden = true;
    scene.remove(group);
    club.removeFromParent();
    near.clear();
    hud.hidden = card.hidden = menu.hidden = true;
    root.classList.remove('is-golfing');
    held.clear();
    endPull();
    padTurn = touchTurn = 0;
    d.end();
  }

  /** The round's scorecard (more than one hole): a nine to a row, each hole's number, par and strokes (birdies and
   * better ringed, bogeys and worse boxed, the hole being played lit), each nine's total and the round's */
  function scorecard(r: Round): string {
    const rows: string[] = [];
    for (let k = 0; k < r.holes.length; k += 9) {
      const part = r.holes.slice(k, k + 9).map((h, j) => ({ h: HOLES[h], s: r.card[k + j], now: k + j === r.at }));
      const par = part.reduce((a, p) => a + p.h.par, 0);
      const done = part.filter((p) => p.s !== null);
      const sum = done.reduce((a, p) => a + (p.s ?? 0), 0);
      const mark = (p: (typeof part)[number]) => {
        if (p.s === null) return '<td></td>';
        const dv = p.s - p.h.par;
        const cls = dv <= -2 ? 'is-eagle' : dv === -1 ? 'is-birdie' : dv === 1 ? 'is-bogey' : dv >= 2 ? 'is-double' : '';
        return `<td><i class="${cls}">${p.s}</i></td>`;
      };
      const label = r.holes.length <= 9 ? 'Tot' : k === 0 ? 'Out' : 'In';
      rows.push(
        `<table><tr class="golf-sc-n"><th>Hole</th>${part.map((p) => `<td${p.now ? ' class="is-now"' : ''}>${p.h.n}</td>`).join('')}<th>${label}</th></tr>` +
          `<tr class="golf-sc-par"><th>Par</th>${part.map((p) => `<td>${p.h.par}</td>`).join('')}<th>${par}</th></tr>` +
          `<tr class="golf-sc-you"><th>You</th>${part.map(mark).join('')}<th>${done.length ? sum : ''}</th></tr></table>`
      );
    }
    return rows.join('');
  }
  /** The scorecard over the course (C, the pad's View, a tap on the hole's block): a round of more than one hole */
  let scoreOn = false;
  function paintScore() {
    const many = !!round && round.holes.length > 1;
    el.score.hidden = !(many && scoreOn && phase !== 'card');
    if (!el.score.hidden && round) el.score.innerHTML = scorecard(round);
    hud.querySelector('.golf-hud-left')!.classList.toggle('has-card', many);
  }
  function toggleScore() {
    if (!round || round.holes.length < 2) return;
    scoreOn = !scoreOn;
    paintScore();
  }
  hud.querySelector('.golf-hud-left')!.addEventListener('click', () => toggleScore());
  // The legend's buttons (a desktop's: a click does what its key does)
  el.keys.addEventListener('click', (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>('[data-golf-act]')?.dataset.golfAct;
    if (!act || !active) return;
    if (act === 'swing') {
      if (phase === 'tour') skipTour();
      else if (phase === 'look') exitLook();
      else press();
    } else if (act === 'view') toggleView();
    else if (act === 'look') toggleLook();
    else if (act === 'card') toggleScore();
    else if (act === 'reset') recentre();
    else if (act === 'quit') stop();
  });

  /** A challenge's card: its result, against its bests, its XP and Dorras (golfscore.ts `finishChallenge()`) */
  function showChallengeCard() {
    if (!round || !challenge) return;
    const c = challenge;
    const result = challengeResult(c.id, c.scores);
    const save = d.game.save();
    const r = finishChallenge(save, { id: c.id, result, day: c.day, now: Date.now(), prizes: d.prizes(), hole: round.play.hole });
    d.game.commit();
    const m = save.golf.modes;
    set(el.cardTitle, CHALLENGES[c.id].name);
    set(el.cardScore, c.id === 'putts' ? `${result ?? 0} of 5` : result === null ? 'No count' : c.id === 'closest' ? (result === 0 ? 'In the cup!' : nearOf(result)) : metres(result));
    set(
      el.cardLine,
      c.id === 'closest'
        ? `Hole ${HOLES[round.play.hole].n} · today's best ${m.closest >= 0 ? nearOf(m.closest) : '—'} · yours ever ${m.closestBest >= 0 ? nearOf(m.closestBest) : '—'}`
        : c.id === 'drive'
          ? `Your best ${m.drive > 0 ? metres(m.drive) : '—'}${r.best ? ' · a new best' : ''}`
          : `Your best ${m.putts >= 0 ? m.putts : 0} of 5${r.best && (result ?? 0) > 0 ? ' · a new best' : ''}`
    );
    set(el.cardTake, `${r.prize > 0 ? `${r.prize.toLocaleString()} Dorras${r.capped ? ' (daily cap)' : ''} · ` : ''}+${r.xp} XP${r.levels > 0 ? ' · Level up' : ''}`);
    el.next.hidden = true;
    el.again.hidden = false;
    el.cardMap.hidden = true;
    el.cardSc.hidden = true;
    el.score.hidden = true;
    card.hidden = false;
    phase = 'card';
    hud.classList.add('is-card');
    pinTag.hidden = landTag.hidden = true;
    sfx('finish');
    if (input === 'pad') requestAnimationFrame(() => cardKit.focusFirst('[data-golf-again]:not([hidden])'));
  }
  /** The hole's card: its strokes and their name against par */
  function showCard() {
    if (!round) return;
    const i = shotOn;
    const h = HOLES[round.holes[i]];
    const strokes = round.card[i] ?? 0;
    const over = roundOver(round);
    const r = roundDone;
    if (over && r && round.holes.length > 1) {
      // The round's card: its strokes against par, what it paid
      set(el.cardTitle, r.kind === 'front' ? 'The front nine' : r.kind === 'back' ? 'The back nine' : r.kind === 'full' ? 'All eighteen' : 'The round');
      set(el.cardScore, parWords(r.toPar));
      set(el.cardLine, `${r.strokes} strokes · par ${r.par}${r.best ? ' · your best' : ''}`);
    } else {
      set(el.cardTitle, `Hole ${h.n} · ${h.name}`);
      set(el.cardScore, scoreName(strokes, h.par));
      set(el.cardLine, `${strokes} stroke${strokes === 1 ? '' : 's'} · par ${h.par}${holeDone?.best ? ' · your best here' : ''}`);
    }
    // (what it earned: the hole's XP, and at the round's end its Dorras, under the day's cap)
    const xp = (holeDone?.xp ?? 0) + (r?.xp ?? 0);
    const levels = (holeDone?.levels ?? 0) + (r?.levels ?? 0);
    const paid = r ? (r.prize > 0 ? `${r.prize.toLocaleString()} Dorras${r.capped ? ' (daily cap)' : ''} · ` : '') : '';
    set(el.cardTake, `${paid}+${xp} XP${levels > 0 ? ' · Level up' : ''}`);
    el.next.hidden = over;
    el.again.hidden = !over;
    // (the hole drawn with its shots, from the tee to where the last one ended; the next hole named)
    const ended: Pt | null = shot ? [shot.at.x, shot.at.z] : null;
    el.cardMap.innerHTML = holeSvg(round.holes[i], pinOf(round.holes[i]), ended ? [...holeShots, ended] : holeShots);
    el.cardMap.hidden = false;
    if (!over) {
      const nh = HOLES[round.holes[round.at]];
      set(el.next, `Hole ${nh.n} · par ${nh.par}`);
    }
    // (a round of more than one hole: its scorecard so far)
    el.cardSc.hidden = round.holes.length < 2;
    if (!el.cardSc.hidden) el.cardSc.innerHTML = scorecard(round);
    el.score.hidden = true;
    card.hidden = false;
    phase = 'card';
    hud.classList.add('is-card');
    pinTag.hidden = landTag.hidden = true;
    if (over) sfx('finish');
    // (the pad's A on the first button)
    if (input === 'pad') requestAnimationFrame(() => cardKit.focusFirst('[data-golf-next]:not([hidden]), [data-golf-again]:not([hidden])'));
  }
  el.next.addEventListener('click', () => {
    if (!round || roundOver(round)) return;
    // On to the next tee: the camera flies there
    card.hidden = true;
    view = 0;
    ready();
    poseHero(0);
    paintScore();
    tourHole();
  });
  el.again.addEventListener('click', () => {
    card.hidden = true;
    const list = holes;
    const ch = challenge?.id;
    stop();
    if (ch) startChallenge(ch);
    else start(list);
  });
  card.querySelector('[data-golf-done]')!.addEventListener('click', () => stop());

  /* ----- The menu ----- */
  function paintMenu() {
    const g = d.game.save().golf;
    el.cont.hidden = !g.round;
    if (g.round) set(el.cont, `Continue · hole ${HOLES[g.round.play.hole].n}`);
    const h = HOLES[pick];
    set(el.pickHole, `Hole ${h.n}`);
    set(el.pickTitle, h.name);
    set(el.pickLine, `Par ${h.par} · ${metres(lengthOf(h))}${g.holes[pick] ? ` · best ${g.holes[pick]}` : ''}`);
    set(el.one, `Play hole ${h.n}`);
    // The map: drawn once, the hole picked lit (and the one a round was left on marked)
    if (!el.map.firstChild) el.map.innerHTML = courseSvg(pinOf);
    el.map.querySelectorAll<SVGGElement>('[data-hole]').forEach((gr) => {
      const i = Number(gr.dataset.hole);
      gr.classList.toggle('is-pick', i === pick);
      gr.classList.toggle('is-left', !!g.round && g.round.play.hole === i);
      gr.classList.toggle('is-best', !!g.holes[i] && g.holes[i] <= HOLES[i].par);
    });
    const best = (n: number, what: string) => (n ? `${what} ${n}` : '');
    set(el.bests, [best(g.front, 'Front nine'), best(g.back, 'Back nine'), best(g.full, 'Eighteen')].filter(Boolean).join(' · ') || 'No rounds yet');
    // The challenges: today's hole for Closest, each one's best
    const today = dayKey(Date.now());
    const m = g.modes;
    const line = (id: ChallengeId) => menu.querySelector<HTMLElement>(`[data-golf-ch-line="${id}"]`)!;
    const dh = HOLES[challengeHole('closest', today)];
    set(line('closest'), `Hole ${dh.n} today${m.day === today && m.closest >= 0 ? ` · ${nearOf(m.closest)}` : ''}${m.paid !== today ? ' · pays' : ''}`);
    set(line('drive'), m.drive > 0 ? `Best ${metres(m.drive)}` : 'Three drives');
    set(line('putts'), m.putts >= 0 ? `Best ${m.putts} of 5` : 'Five putts');
  }
  function open() {
    if (active) return;
    active = true;
    phase = 'menu';
    round = null;
    menu.hidden = false;
    root.classList.add('is-golfing');
    showRecords(false);
    paintMenu();
    // (the camera out over the 1st hole from behind its tee, the clubhouse behind)
    const h0 = HOLES[0];
    const [t0, t1] = [h0.line[0], h0.line[1]];
    const L = Math.hypot(t1[0] - t0[0], t1[1] - t0[1]) || 1;
    const [ux, uz] = [(t1[0] - t0[0]) / L, (t1[1] - t0[1]) / L];
    camera.position.set(t0[0] - ux * 14 + uz * 6, groundAt(...t0) + 9, t0[1] - uz * 14 - ux * 6);
    camera.lookAt(t0[0] + ux * 40, groundAt(...t0), t0[1] + uz * 40);
    menuKit_.shown();
    if (input === 'pad') requestAnimationFrame(() => menuKit_.focusFirst(el.cont.hidden ? '[data-golf-one]' : '[data-golf-continue]'));
    // (the mouse freed for the menu)
    if (document.pointerLockElement) document.exitPointerLock();
  }
  const closeMenu = () => {
    menu.hidden = true;
    active = false;
    root.classList.remove('is-golfing');
    d.end();
  };
  menu.querySelector('[data-golf-menu-close]')!.addEventListener('click', closeMenu);
  // (the menus' kit: the arrows and the d-pad round its buttons, A or Enter presses)
  const menuKit_ = menuKit(menu, { close: closeMenu });
  const cardKit = menuKit(card, { close: () => stop() });
  /* ----- The records (golfrecords.ts): the board's three tabs over the menu's side ----- */
  const recs = menu.querySelector<HTMLElement>('[data-golf-recs]')!;
  const rbody = menu.querySelector<HTMLElement>('[data-golf-rbody]')!;
  const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const rows = (rs: BoardRow[], empty: string) =>
    rs.length ? `<table class="golf-rec-rows">${rs.map((r) => `<tr><th>${esc(r.label)}</th><td>${esc(r.value)}</td><td class="golf-rec-note">${esc(r.note ?? '')}</td></tr>`).join('')}</table>` : `<p class="golf-rec-empty">${empty}</p>`;
  let recTab: 'rounds' | 'holes' | 'challenges' = 'rounds';
  function paintRecords() {
    const b = golfBoard(d.game.save().golf, dayKey(Date.now()));
    menu.querySelectorAll<HTMLElement>('[data-golf-rtab]').forEach((t) => {
      const on = t.dataset.golfRtab === recTab;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-pressed', String(on));
    });
    if (recTab === 'rounds') rbody.innerHTML = `<h3>Bests</h3>${rows(b.rounds.bests, '')}<h3>Latest</h3>${rows(b.rounds.recent, 'No rounds yet')}`;
    else if (recTab === 'challenges') rbody.innerHTML = `<h3>Bests</h3>${rows(b.challenges.bests, '')}<h3>Latest</h3>${rows(b.challenges.recent, 'No challenges yet')}`;
    else
      rbody.innerHTML = `<table class="golf-rec-holes"><tr><th>Hole</th><th>Par</th><th>Best</th><th></th></tr>${b.holes
        .map((h) => `<tr><td><b>${h.n}</b> <span>${esc(h.name)}</span></td><td>${h.par}</td><td>${h.best || '—'}</td><td class="golf-rec-mark${h.mark.startsWith('−') ? ' is-under' : h.mark.startsWith('+') ? ' is-over' : ''}">${h.mark}</td></tr>`)
        .join('')}</table>`;
  }
  const showRecords = (on: boolean) => {
    recs.hidden = !on;
    menu.classList.toggle('is-records', on);
    if (on) paintRecords();
  };
  menu.querySelector('[data-golf-records]')!.addEventListener('click', () => showRecords(true));
  menu.querySelector('[data-golf-rback]')!.addEventListener('click', () => showRecords(false));
  menu.querySelectorAll<HTMLElement>('[data-golf-rtab]').forEach((t) =>
    t.addEventListener('click', () => {
      recTab = t.dataset.golfRtab as typeof recTab;
      paintRecords();
    })
  );
  // A hole picked on the map
  el.map.addEventListener('click', (e) => {
    const g = (e.target as Element).closest<SVGGElement>('[data-hole]');
    if (!g) return;
    pick = Number(g.dataset.hole);
    paintMenu();
  });
  menu.querySelector('[data-golf-prev]')!.addEventListener('click', () => {
    pick = (pick + HOLES.length - 1) % HOLES.length;
    paintMenu();
  });
  menu.querySelector('[data-golf-next-hole]')!.addEventListener('click', () => {
    pick = (pick + 1) % HOLES.length;
    paintMenu();
  });
  const go = (list: number[], saved?: SavedRound | null) => {
    active = false;
    start(list, saved);
  };
  el.cont.addEventListener('click', () => go([], d.game.save().golf.round));
  menu.querySelectorAll<HTMLElement>('[data-golf-ch]').forEach((b) =>
    b.addEventListener('click', () => {
      active = false;
      startChallenge(b.dataset.golfCh as ChallengeId);
    })
  );
  menu.querySelector('[data-golf-one]')!.addEventListener('click', () => go([pick]));
  menu.querySelector('[data-golf-front]')!.addEventListener('click', () => go([...Array(9).keys()]));
  menu.querySelector('[data-golf-back]')!.addEventListener('click', () => go([...Array(9).keys()].map((i) => i + 9)));
  menu.querySelector('[data-golf-full]')!.addEventListener('click', () => go([...Array(18).keys()]));
  hud.querySelector('[data-golf-quit]')!.addEventListener('click', () => stop());

  function frame(dt: number, t = performance.now() / 1000) {
    if (!active || phase === 'menu' || !round) return;
    if (popT > 0 && (popT -= dt) <= 0) el.pop.hidden = true;
    if (notT > 0 && (notT -= dt) <= 0) el.note.hidden = true;
    runBurst(dt);
    // (the fly-over and the hole's preview keep the screen clear: golf.css)
    hud.classList.toggle('is-tour', phase === 'tour' || phase === 'replay');
    hud.classList.toggle('is-look', phase === 'look');
    hud.classList.toggle('is-card', phase === 'card');
    const k = 1 - Math.exp(-6 * dt);
    if (phase === 'aim' || phase === 'meter') {
      // A / D or the arrows turn the aim (not once the swing's on): a nudge at first, faster held
      if (phase === 'aim') {
        const keys = (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0) - (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0);
        const turn = Math.max(-1, Math.min(1, keys + padTurn + touchTurn));
        if (turn) {
          turnHeld += dt;
          const fine = held.has('ShiftLeft') || held.has('ShiftRight') ? 0.3 : 1;
          aim += turn * AIM_RATE * (putting() ? 0.4 : 1) * fine * Math.min(1, AIM_SLOW + turnHeld * 1.3) * dt;
          paintHud();
        } else {
          turnHeld = 0;
          // (the read caught up once the aim's still)
          readShot(true);
        }
        // The caddie's line, once the shot's ready (after any fly-over)
        if (tipDue && tapIn < 0) {
          tipDue = false;
          note(`Caddie: ${caddie()}`, 3.2);
        }
        // A tap-in plays itself
        if (tapIn >= 0 && (tapIn -= dt) < 0) {
          tapIn = -1;
          pop('Tap in', 1.2, 'good');
          power = Math.min(1, target.power);
          swing(0);
        }
      }
      if (phase === 'meter') {
        meterT += dt;
        meterAtMs = performance.now();
        const v = reading(meterT);
        // (no power before it came back down through nothing: a swing called off)
        if (power === null && meterT > METER.top / METER.rate && v <= 0) {
          phase = 'aim';
          pop('Swing again', 1.2);
        } else if (power !== null && v <= METER.end) swing(1);
      }
      paintAim(t);
      paintMeter();
      poseHero(0);
      shotCamera(want, wantLook);
      camera.position.lerp(want, k);
      camLook.lerp(wantLook, k);
      camera.lookAt(camLook);
      return;
    }
    if (phase === 'swing') {
      const strikeAt = putting() ? STRIKE_AT.putt : STRIKE_AT.golf;
      swingT += dt;
      poseHero(swingT);
      // (the TV shot: a full one's camera eases down low behind him as he swings, looking up the way it'll go)
      if (!putting() && !d.reduced) {
        const c = strikeCam(addr, dir(), groundAt);
        want.set(c.pos.x, c.pos.y, c.pos.z);
        wantLook.set(c.look.x, c.look.y, c.look.z);
        const kk = 1 - Math.exp(-2.4 * dt);
        camera.position.lerp(want, kk);
        camLook.lerp(wantLook, kk);
        camera.lookAt(camLook);
      }
      if (swingT >= strikeAt) {
        phase = 'fly';
        const drive = (clubId === 'driver' || clubId === 'wood3') && (power ?? 0) >= 0.9;
        sfx(putting() ? 'golfPutt' : drive ? 'golfDrive' : 'golfHit');
        if (drive && !d.reduced) shakeT = 0.3;
        buzz(putting() ? 8 : 18);
        // (how it went, as it's struck; a tap-in's said already)
        if (word && el.pop.textContent !== 'Tap in') pop(word, 1.1, word === 'Perfect' || word === 'Smashed' ? 'good' : word === 'Hook' || word === 'Slice' ? 'bad' : 'off');
        // (where it'll come down, while it's in the air)
        landRing.visible = !!shot?.land && !putting() && shot.penalty !== 'out';
        if (shot?.land) landRing.position.set(shot.land.x, 0, shot.land.z);
      }
      paintAim(t);
      paintMeter();
      return;
    }
    if (phase === 'fly' && shot) {
      // The ball along its path, as fast as it flew (a point every TRACE steps), the trail behind it, the camera after it
      swingT = Math.min(swingT + dt, putting() ? 2.1 : 2.85);
      poseHero(swingT);
      const per = TRACE * STEP;
      const n = shot.path.length;
      // (at its own pace, but slowed by the TV plan as it rolls up to the cup)
      flyF = Math.min(n - 1, flyF + (dt / per) * tvRate(tv, flyF));
      const f = flyF;
      const i = Math.floor(f);
      const [a, b] = [shot.path[i], shot.path[Math.min(n - 1, i + 1)]];
      const u = f - i;
      ball.position.set(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u);
      // (a few pixels across however far it's gone; its shadow under it while it's up, its landing ringed)
      ball.scale.setScalar(Math.min(7, Math.max(1, camera.position.distanceTo(ball.position) * BALL_SIZE)));
      const gy = groundAt(ball.position.x, ball.position.z);
      const up = ball.position.y - gy;
      shadow.visible = up > 0.2 && !putting();
      if (shadow.visible) {
        shadow.position.set(ball.position.x, gy + 0.04, ball.position.z);
        shadow.scale.setScalar(ball.scale.x * Math.max(0.4, 1 - up / 30));
      }
      if (landRing.visible) stand(landRing, 0.022 * (1 + Math.sin(t * 8) * 0.12));
      if (treeAt >= 0 && i >= treeAt && !heard.tree) {
        heard.tree = true;
        sfx('golfTree');
      }
      // (what's thrown up where it comes down: a splash too)
      if (landAt >= 0 && i >= landAt && !heard.burst) {
        heard.burst = true;
        const q = shot.path[landAt];
        burst(q.x, q.y, q.z, burstOf(surfaceAt(q.x, q.z), shot.fall));
      }
      if (landAt >= 0 && i >= landAt && !heard.land && shot.penalty !== 'water') {
        heard.land = true;
        sfx('golfLand');
        landRing.visible = false;
        if (shot.carry > 1) note(`Carry ${metres(shot.carry)}`);
      }
      paintTrail(shot.path, i);
      // (behind the ball and over it, looking at it; a putt's camera stays put, and under reduced motion it only turns)
      // The TV shot's cuts: a long one to where it comes down a moment before it lands, a putt to low by the cup as it
      // slows (golfcam.ts `tvPlan()`)
      if (!cut && ((tv.cutAt >= 0 && i >= tv.cutAt) || (tv.cupCam && i >= tv.slowFrom))) {
        cut = true;
        if (tv.cupCam) {
          const c = cupCam(pinOf(round.holes[shotOn]), addr, groundAt);
          camera.position.set(c.pos.x, c.pos.y, c.pos.z);
        } else camera.position.copy(followTo);
        camLook.copy(ball.position);
      }
      if (!putting() && !d.reduced) {
        // Up with the ball (behind and over it), then over to where it'll come down once it's past its top (cut there,
        // on a long one: held, only turning)
        if (cut) camera.position.lerp(followTo, 1 - Math.exp(-0.4 * dt));
        else if (i < apexAt) {
          const [dx, dz] = [b.x - a.x, b.z - a.z];
          const L = Math.hypot(dx, dz) || 1;
          want.set(ball.position.x - (dx / L) * 9, ball.position.y + 4, ball.position.z - (dz / L) * 9);
          camera.position.lerp(want, 1 - Math.exp(-3 * dt));
        } else camera.position.lerp(followTo, 1 - Math.exp(-(followGreen ? 2.2 : 1.6) * dt));
        // (a full drive's crack shakes it a touch, dying away)
        if (shakeT > 0) {
          shakeT = Math.max(0, shakeT - dt);
          const a = shakeT * 0.25;
          camera.position.x += (Math.random() - 0.5) * a;
          camera.position.y += (Math.random() - 0.5) * a;
        }
      }
      camLook.lerp(ball.position, k);
      camera.lookAt(camLook);
      // (the pin's tag kept on its flag as the camera moves, its distance the ball's as it flies)
      paintPin(round.holes[shotOn]);
      if (f >= n - 1) {
        phase = 'settle';
        settleT = 0;
        // (a great one, or any holed: the gallery by the green applauds; a great one's replayed after)
        const strokes = challenge ? (challenge.id === 'closest' ? 1 : 2) : round.at !== shotOn ? (round.card[shotOn] ?? 0) : round.play.strokes;
        great = greatShot(shot, addr, pinOf(round.holes[shotOn]), strokes, putting());
        if (great || shot.holed) setTimeout(() => sfx('golfClap'), shot.holed ? 450 : 150);
        if (great && !shot.holed) pop(great, 2, 'good');
        shadow.visible = landRing.visible = false;
        // A challenge's ball: its score
        if (challenge) {
          const sc = challenge.scores.at(-1) ?? null;
          const r = scoreShot(challenge.id, shot, addr, round.play.hole, pinOf(round.play.hole));
          const said = challenge.id === 'closest' ? (sc === null ? r.why : sc === 0 ? 'In the cup!' : `${nearOf(sc)} from the pin`) : challenge.id === 'drive' ? (sc === null ? r.why : `${metres(sc)} drive`) : sc ? 'Holed' : 'Missed';
          note(`Ball ${challenge.k + 1}: ${said}`, 2.6);
        } else if (!shot.holed && !shot.penalty) {
          const total = Math.hypot(shot.at.x - addr.x, shot.at.z - addr.z);
          const p = pinOf(round.holes[shotOn]);
          const left = Math.hypot(p[0] - shot.at.x, p[1] - shot.at.z);
          note(shot.carry > 1 ? `${lieName(shot.lie)} · ${metres(total)} · ${metres(left)} to go` : `${metres(left)} to go`, 2.4);
        }
        if (shot.holed) {
          sfx('golfCup');
          buzz([20, 50, 30]);
        }
        else if (shot.penalty === 'water') sfx('golfSplash');
        if (shot.holed) pop(challenge ? 'In the cup!' : scoreName(round.card[shotOn] ?? 0, HOLES[round.holes[shotOn]].par), 2.4, 'good');
        else if (shot.penalty === 'water') pop(challenge ? 'In the water' : 'In the water · a stroke', 2.2, 'bad');
        else if (shot.penalty === 'out') pop(challenge ? 'Out of bounds' : 'Out of bounds · a stroke', 2.2, 'bad');
        else if (shot.lipOut) pop('Lip out!', 1.6, 'off');
        else if (shot.plugged) pop('Plugged', 1.6, 'off');
        else if (shot.tree) pop('Off a tree', 1.4);
      }
      return;
    }
    if (phase === 'settle') {
      settleT += dt;
      camLook.lerp(ball.position, k);
      camera.lookAt(camLook);
      if (shot?.holed) pinTag.hidden = true;
      else paintPin(round.holes[shotOn]);
      if (settleT < 1.1) return;
      if (great && !d.reduced) return startReplay();
      return afterShot();
    }
    if (phase === 'replay') {
      // The great shot again, slowly, from the side: the ball along its path, the camera turning to keep it
      replayT += dt;
      const per = TRACE * STEP;
      const path = shot!.path;
      const f = Math.min(path.length - 1, (replayT * REPLAY.speed) / per);
      const i = Math.floor(f);
      const [a, b] = [path[i], path[Math.min(path.length - 1, i + 1)]];
      const u = f - i;
      ball.position.set(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u);
      ball.scale.setScalar(Math.min(7, Math.max(1, camera.position.distanceTo(ball.position) * BALL_SIZE)));
      trailPos.set([ball.position.x, ball.position.y, ball.position.z], 0);
      camera.position.lerp(replayCam, 1 - Math.exp(-3 * dt));
      camLook.lerp(ball.position, 1 - Math.exp(-6 * dt));
      camera.lookAt(camLook);
      if (f >= path.length - 1 && replayT * REPLAY.speed >= (path.length - 1) * per + REPLAY.hold * REPLAY.speed) endReplay();
      return;
    }
    return frameRest(dt, t, k);
  }

  /** A great shot's replay: from the side of its path, far enough to see it all (a putt low and close) */
  function startReplay() {
    if (!shot) return afterShot();
    const path = shot.path;
    const [p0, p1] = [path[0], path[path.length - 1]];
    const L = Math.hypot(p1.x - p0.x, p1.z - p0.z) || 1;
    const [fx, fz] = [(p1.x - p0.x) / L, (p1.z - p0.z) / L];
    const [cx, cz] = [-fz, fx];
    const top = Math.max(...path.map((p) => p.y));
    const [mx, mz] = [(p0.x + p1.x) / 2, (p0.z + p1.z) / 2];
    if (putting()) replayCam.set(p0.x - fx * 2.5 + cx * 2.2, Math.max(p0.y, p1.y) + 1.3, p0.z - fz * 2.5 + cz * 2.2);
    else replayCam.set(mx + cx * (L * 0.55 + 10), top + 4, mz + cz * (L * 0.55 + 10));
    camera.position.copy(replayCam);
    camLook.set(p0.x, p0.y, p0.z);
    camera.lookAt(camLook);
    clearTrail();
    shadow.visible = landRing.visible = false;
    pinTag.hidden = true;
    set(el.replayWhat, great ?? '');
    el.replay.hidden = false;
    hud.classList.add('is-replay');
    replayT = 0;
    phase = 'replay';
  }
  function endReplay() {
    el.replay.hidden = true;
    hud.classList.remove('is-replay');
    great = null;
    if (shot) ball.position.set(shot.at.x, shot.at.y, shot.at.z);
    afterShot();
  }
  const skipReplay = () => {
    if (phase === 'replay') endReplay();
  };

  /** The shot done (and any replay): a challenge's next ball or its card, the hole's card, or on to where it lies */
  function afterShot() {
    if (!round) return;
    {
      if (challenge) {
        // A challenge: the ball's score said, then the next ball where it starts, or the challenge's card
        challenge.k++;
        if (challenge.k >= CHALLENGES[challenge.id].balls) return showChallengeCard();
        round.play.ball = round.play.from = startBall(challenge.id, challenge.day, challenge.k, pinOf);
        round.play.strokes = 0;
        camFrom.copy(camera.position);
        camFromLook.copy(camLook);
        hero.g.visible = false;
        ready();
        moveT = 0;
        phase = 'move';
        return;
      }
      // (holed, or picked up at its most: the hole's done)
      if (round.at !== shotOn || roundOver(round)) return showCard();
      paintScore();
      // On to where it lies: the camera flies there
      camFrom.copy(camera.position);
      camFromLook.copy(camLook);
      hero.g.visible = false;
      ready();
      moveT = 0;
      phase = 'move';
      return;
    }
  }
  /** The frame's other phases (the hole's preview, the fly-over, the camera's move) */
  function frameRest(dt: number, t: number, k: number) {
    if (!round) return;
    if (phase === 'look') {
      // The hole's preview: moved by the keys (W / S along, A / D across), the d-pad and stick, the camera gliding there
      const k2 = (a: string, b: string) => (held.has(a) || held.has(b) ? 1 : 0);
      const ds = k2('KeyW', 'ArrowUp') - k2('KeyS', 'ArrowDown') + padLook.s;
      const dx = k2('KeyD', 'ArrowRight') - k2('KeyA', 'ArrowLeft') + padLook.x;
      if (ds || dx) lookMove(ds * LOOK.along * dt, -dx * LOOK.across * dt);
      lookCamera(want, wantLook);
      const kk = d.reduced ? 1 : 1 - Math.exp(-4 * dt);
      camera.position.lerp(want, kk);
      camLook.lerp(wantLook, kk);
      camera.lookAt(camLook);
      // (how far from there to the pin, and how it's moved; the read: the putt's length, the dots run on)
      const p = pinOf(round.play.hole);
      if (readOn) {
        runDots(dt);
        set(el.lookD, `Read · ${metres(pinDist())} putt`);
        set(el.lookHow, input === 'touch' ? 'Drag to turn · Read to go back' : input === 'pad' ? 'Stick to turn · X or B back' : 'A D turn · W S zoom · P back');
      } else {
        const hp = along(hole(), lookS).at;
        set(el.lookD, `${metres(Math.hypot(p[0] - hp[0], p[1] - hp[1]))} to the pin`);
        set(el.lookHow, input === 'touch' ? 'Drag to move · Hole to go back' : input === 'pad' ? 'Stick to move · X or B back' : 'W A S D to move · P back');
      }
      el.lookBar.hidden = false;
      poseHero(0);
      paintAim(t);
      paintMeter();
      return;
    }
    if (phase === 'tour') {
      tourT += dt;
      dots.visible = ring.visible = false;
      poseHero(0);
      const smooth = (u: number) => u * u * (3 - 2 * u);
      const glideAt = TOUR.start + tourRun + TOUR.hold;
      let u = 0;
      if (tourT < glideAt) {
        // Along the hole from high behind the tee to over the green, the hazards called as they come up
        const h = hole();
        const e = smooth(Math.max(0, Math.min(1, (tourT - TOUR.start) / tourRun)));
        const c = tourCam(h, e, pinOf(round.play.hole), groundAt);
        camera.position.set(c.pos.x, c.pos.y, c.pos.z);
        camLook.set(c.look.x, c.look.y, c.look.z);
        camera.lookAt(camLook);
        camFrom.copy(camera.position);
        camFromLook.copy(camLook);
        paintCalls(tourS(h, e));
      } else {
        // Then the glide back to the ball
        hideCalls();
        u = Math.min(1, (tourT - glideAt) / TOUR.glide);
        const e = smooth(u);
        shotCamera(want, wantLook);
        camera.position.lerpVectors(camFrom, want, e);
        camLook.lerpVectors(camFromLook, wantLook, e);
        camera.lookAt(camLook);
      }
      paintPin();
      // (a call-out says what's there: the pin's tag gives way to it)
      if (calls.some((c) => !c.hidden)) pinTag.hidden = true;
      if (u >= 1) {
        phase = 'aim';
        paintHud();
        paintMeter();
      }
      return;
    }
    if (phase === 'move') {
      moveT += dt;
      // (under reduced motion a cut)
      const u = d.reduced ? 1 : Math.min(1, moveT / 1.4);
      const e = u * u * (3 - 2 * u);
      shotCamera(want, wantLook);
      // (a hop up over the course on the way)
      camera.position.lerpVectors(camFrom, want, e);
      camera.position.y += Math.sin(Math.PI * e) * Math.min(12, camFrom.distanceTo(want) * 0.15);
      camLook.lerpVectors(camFromLook, wantLook, e);
      camera.lookAt(camLook);
      paintAim(t);
      if (u >= 1) {
        phase = 'aim';
        poseHero(0);
      }
    }
  }

  /** The caddie's line for the shot as it stands (golfmodes.ts `caddieTip()`) */
  function caddie(): string {
    const b = ballAt();
    const w = windOn(round!);
    const rel = w.dir - aim;
    const [fx, fz] = dir();
    // (a putt's break: how far its preview ends right of its line)
    const end = preview?.path.at(Math.max(0, Math.round((preview.path.length - 1) * 0.9))) ?? b;
    const breakRight = (end.x - b.x) * -fz + (end.z - b.z) * fx;
    const land = !landWhat ? null : landWhat.text === 'Out of bounds' ? 'out' : landWhat.text === 'Trees' ? 'trees' : preview?.land ? surfaceAt(preview.land.x, preview.land.z) : null;
    return caddieTip({
      lie: lieNow(),
      club: clubId,
      putting: putting(),
      pinD: pinDist(),
      reachFull: table ? reachAt(table, 1) : 0,
      land,
      windAlong: Math.cos(rel) * w.speed,
      windAcross: Math.sin(rel) * w.speed,
      breakRight,
    });
  }
  /** R (the pad's L3): the aim back at the pin, the club for its distance */
  function recentre() {
    if (!round || phase !== 'aim') return;
    const b = ballAt();
    const p = pinOf(round.play.hole);
    aim = Math.atan2(p[0] - b.x, p[1] - b.z);
    clubId = pickClub(pinDist(), lieNow());
    fitShot();
    readShot(true);
    paintHud();
    note('At the pin', 1.2);
  }
  /** 1 to 8: a club by its place in the bag */
  function pickClubAt(i: number) {
    if (phase !== 'aim' || pull.id >= 0 || !CLUBS[i]) return;
    clubId = CLUBS[i].id;
    fitShot();
    readShot(true);
    paintHud();
  }
  /** W / up, LB, the d-pad's up, Club ▲: a longer club (-1); S / down, RB, Club ▼ a shorter one (1) */
  function stepClub(step: 1 | -1) {
    if (phase !== 'aim' || pull.id >= 0) return;
    const ids = CLUBS.map((c) => c.id);
    const i = ids.indexOf(clubId);
    clubId = ids[Math.max(0, Math.min(ids.length - 1, i + step))];
    fitShot();
    readShot(true);
    paintHud();
  }
  /** Space or A: the meter's three presses (start, power on the way up, accuracy on the way down) */
  function press() {
    if (phase === 'aim') {
      if (tapIn >= 0) return;
      phase = 'meter';
      meterT = 0;
      meterAtMs = performance.now();
      power = null;
    } else if (phase === 'meter') {
      // (read where the meter is now, not at the last frame: a press counts to the millisecond)
      const v = reading(meterT + Math.min(0.1, Math.max(0, (performance.now() - meterAtMs) / 1000)));
      if (power === null) {
        // (on its way up, or just past the top)
        power = Math.max(0.05, Math.min(METER.top, v));
      } else {
        // On the way down: early (still over the line) a hook, late a slice
        swing(Math.max(-1, Math.min(1, -v / METER.window)));
      }
    }
  }
  const toggleView = () => {
    if (phase === 'tour') return skipTour();
    view = (view + 1) % VIEWS.length;
    note(`View: ${(putting() ? PUTT_VIEWS : VIEWS)[view]}`, 1.4);
  };

  function key(code: string, down: boolean, repeat: boolean): boolean {
    if (!active) return false;
    // (the menu's buttons take the mouse; walking keys wait)
    if (phase === 'menu') return true;
    if (down) input = 'keys';
    if (phase === 'tour' && down && !repeat && code !== 'Escape') {
      skipTour();
      return true;
    }
    if (phase === 'replay') {
      if (down && !repeat && code !== 'Escape') skipReplay();
      return code !== 'Escape';
    }
    if (code === 'KeyC') {
      if (down && !repeat) toggleScore();
      return true;
    }
    if (code === 'KeyP') {
      if (down && !repeat) toggleLook();
      return true;
    }
    // (Shift held: the aim finer)
    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      if (down) held.add(code);
      else held.delete(code);
      return true;
    }
    if (code === 'KeyR') {
      if (down && !repeat) recentre();
      return true;
    }
    if (code === 'KeyQ' || code === 'KeyE') {
      if (down && !repeat && phase !== 'look') (code === 'KeyQ' ? stepShape : stepSpin)();
      return true;
    }
    // (1 to 8: that club, the driver to the putter)
    const digit = /^Digit([1-8])$/.exec(code);
    if (digit) {
      if (down && !repeat) pickClubAt(Number(digit[1]) - 1);
      return true;
    }
    const moveKeys = ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'];
    if (phase === 'look') {
      if (moveKeys.includes(code)) {
        if (down) held.add(code);
        else held.delete(code);
        return true;
      }
      if (down && !repeat && (code === 'Space' || code === 'Enter')) exitLook();
      return ['Space', 'Enter', 'KeyV'].includes(code);
    }
    // (W / S let go of whatever: they step the club on the way down)
    if (!down) held.delete(code);
    const aimKeys = ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'];
    if (aimKeys.includes(code)) {
      if (down) held.add(code);
      else held.delete(code);
      return true;
    }
    if (!down || repeat) return ['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown', 'Space', 'KeyV'].includes(code);
    if (code === 'KeyV') {
      toggleView();
      return true;
    }
    if (['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'].includes(code)) {
      stepClub(code === 'KeyW' || code === 'ArrowUp' ? -1 : 1);
      return true;
    }
    if (code === 'Space') {
      press();
      return true;
    }
    return false;
  }

  /** The gamepad (walkpad.ts polls it): the menu's and the card's buttons by the d-pad and A, a round's controls */
  function pad(edge: (i: number) => boolean, down: (i: number) => boolean, x: number) {
    if (!active) return;
    const pressed = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].some(edge);
    padLook.s = padLook.x = 0;
    if (pressed || x) input = 'pad';
    const kit = phase === 'menu' ? menuKit_ : phase === 'card' ? cardKit : null;
    if (kit) {
      if (pressed) kit.input('pad');
      // (nothing focused yet: the first press only puts it on the first choice)
      if (pressed && !(phase === 'menu' ? menu : card).contains(document.activeElement)) {
        if (phase === 'menu') kit.focusFirst(el.cont.hidden ? '[data-golf-one]' : '[data-golf-continue]');
        else kit.focusFirst('[data-golf-next]:not([hidden]), [data-golf-again]:not([hidden])');
        if (!edge(1) && !edge(9)) return;
      }
      if (edge(12)) kit.move('up');
      if (edge(13)) kit.move('down');
      if (edge(14)) kit.move('left');
      if (edge(15)) kit.move('right');
      if (edge(0)) kit.press();
      if (edge(1) || edge(9)) (phase === 'menu' ? closeMenu() : stop());
      return;
    }
    if (phase === 'look') {
      if (edge(1) || edge(2) || edge(0)) return exitLook();
      padLook.s = (down(12) ? 1 : 0) - (down(13) ? 1 : 0);
      padLook.x = x + (down(15) ? 1 : 0) - (down(14) ? 1 : 0);
      if (edge(9)) stop();
      return;
    }
    if (edge(1) || edge(9)) return stop();
    if (edge(2)) return enterLook();
    if (phase === 'tour') {
      if (pressed) skipTour();
      return;
    }
    if (phase === 'replay') {
      if (pressed) skipReplay();
      return;
    }
    if (edge(8)) toggleScore();
    if (edge(10)) recentre();
    padTurn = -x + (down(14) ? 1 : 0) - (down(15) ? 1 : 0);
    if (edge(4) || edge(12)) stepClub(-1);
    if (edge(5) || edge(13)) stepClub(1);
    if (edge(6)) stepShape();
    if (edge(7)) stepSpin();
    if (edge(0)) press();
    if (edge(11) || edge(3)) toggleView();
  }

  /* ----- Touch: the aim's arrows, the club's, the camera, and the pull-back swing ----- */
  const touchBtn = (sel: string, downFn: (b: HTMLElement) => void, upFn?: () => void) =>
    hud.querySelectorAll<HTMLElement>(sel).forEach((b) => {
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        input = e.pointerType === 'mouse' ? 'keys' : 'touch';
        downFn(b);
      });
      if (upFn) for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const) b.addEventListener(ev, upFn);
    });
  touchBtn('[data-golf-aim]', (b) => (touchTurn = Number(b.dataset.golfAim)), () => (touchTurn = 0));
  touchBtn('[data-golf-clubstep]', (b) => stepClub(Number(b.dataset.golfClubstep) as 1 | -1));
  touchBtn('[data-golf-view]', toggleView);
  touchBtn('[data-golf-shape]', stepShape);
  touchBtn('[data-golf-spin]', stepSpin);
  touchBtn('[data-golf-look]', toggleLook);
  touchBtn('[data-golf-cardbtn]', toggleScore);
  // The Swing button: the meter's three taps (and Skip, Back as the moment asks)
  touchBtn('[data-golf-swing]', () => {
    if (phase === 'tour') return skipTour();
    if (phase === 'replay') return skipReplay();
    if (phase === 'look') return exitLook();
    press();
  });
  // The meter takes a click or a tap as Space does (its three presses: the classic swing, on any screen)
  el.meter.addEventListener('pointerdown', (e) => {
    if (!active || phase === 'menu' || phase === 'card') return;
    e.preventDefault();
    input = e.pointerType === 'mouse' ? 'keys' : 'touch';
    if (phase === 'tour') return skipTour();
    press();
  });
  // The mouse's wheel steps the club (down a shorter one, up a longer)
  root.addEventListener(
    'wheel',
    (e) => {
      if (!active || !e.deltaY || (phase !== 'aim' && phase !== 'look')) return;
      e.preventDefault();
      if (phase === 'look') lookMove(-Math.sign(e.deltaY) * 12, 0);
      else stepClub(e.deltaY > 0 ? 1 : -1);
    },
    { passive: false }
  );
  const pullFull = () => Math.max(PULL.min, Math.min(PULL.max, innerHeight * PULL.share));
  function endPull() {
    if (pull.id >= 0 && el.pull.hasPointerCapture(pull.id)) el.pull.releasePointerCapture(pull.id);
    pull.id = -1;
    pull.power = pull.accuracy = 0;
    pull.mode = 'none';
    el.pullLine.hidden = true;
  }
  el.pull.addEventListener('pointerdown', (e) => {
    if (phase === 'tour') return skipTour();
    if (phase === 'replay') return skipReplay();
    if (phase === 'look' && pull.id < 0) {
      // (a drag over the course moves the hole's preview: up along it, across across it)
      e.preventDefault();
      input = e.pointerType === 'mouse' ? 'keys' : 'touch';
      el.pull.setPointerCapture(e.pointerId);
      Object.assign(pull, { id: e.pointerId, mode: 'look', lastX: e.clientX, lastY: e.clientY });
      return;
    }
    if (!active || phase !== 'aim' || pull.id >= 0 || tapIn >= 0) return;
    e.preventDefault();
    input = e.pointerType === 'mouse' ? 'keys' : 'touch';
    el.pull.setPointerCapture(e.pointerId);
    const r = el.pull.getBoundingClientRect();
    Object.assign(pull, { id: e.pointerId, x0: e.clientX - r.left, y0: e.clientY - r.top, power: 0, accuracy: 0, mode: 'none', lastX: e.clientX });
    el.pullLine.style.left = `${pull.x0}px`;
    el.pullLine.style.top = `${pull.y0}px`;
    el.pullLine.style.height = '0px';
  });
  el.pull.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pull.id) return;
    const r = el.pull.getBoundingClientRect();
    const [dx, dy] = [e.clientX - r.left - pull.x0, e.clientY - r.top - pull.y0];
    if (pull.mode === 'look') {
      lookMove((e.clientY - pull.lastY) * 0.35, (pull.lastX - e.clientX) * 0.12);
      pull.lastX = e.clientX;
      pull.lastY = e.clientY;
      return;
    }
    // Which it is, from how it first moves: across, an aim; down, the swing's pull-back
    if (pull.mode === 'none') {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) pull.mode = 'aim';
      else if (dy > PULL.least * 0.6) {
        pull.mode = 'swing';
        el.pullLine.hidden = false;
      } else return;
    }
    if (pull.mode === 'aim') {
      if (phase !== 'aim') return;
      aim -= (e.clientX - pull.lastX) * DRAG_AIM * (putting() ? 0.35 : 1);
      pull.lastX = e.clientX;
      paintHud();
      return;
    }
    Object.assign(pull, pullShot(dx, dy, pullFull()));
    // (the line from where it started to the finger, past full drawn hot)
    el.pullLine.style.height = `${Math.hypot(dx, dy).toFixed(0)}px`;
    el.pullLine.style.transform = `rotate(${((Math.atan2(-dx, dy) * 180) / Math.PI).toFixed(1)}deg)`;
    el.pullLine.classList.toggle('is-over', pull.power > 1);
  });
  const letGo = (e: PointerEvent) => {
    if (e.pointerId !== pull.id) return;
    const r = el.pull.getBoundingClientRect();
    const dy = e.clientY - r.top - pull.y0;
    const shotNow = { power: pull.power, accuracy: pull.accuracy };
    const wasSwing = pull.mode === 'swing';
    endPull();
    // (an aim's drag, too short a pull, or let go back up past where it started: nothing)
    if (!wasSwing || e.type === 'pointercancel' || dy < PULL.least || shotNow.power < 0.05 || phase !== 'aim') return;
    power = shotNow.power;
    swing(shotNow.accuracy);
  };
  el.pull.addEventListener('pointerup', letGo);
  el.pull.addEventListener('pointercancel', letGo);

  return {
    get active() {
      return active;
    },
    get playing() {
      return active && phase !== 'menu';
    },
    at,
    start,
    frame: (dt, t) => frame(dt, t),
    key,
    pad,
    open,
    // (Esc: out of the hole's preview first)
    quit: () => (phase === 'menu' && active ? closeMenu() : phase === 'look' ? exitLook() : stop()),
  };
}
