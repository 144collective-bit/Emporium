/*
 * First person with empty hands (the polish plan's Phase 8, rebuilt on the owner's calls, 2026-11: "the arms look
 * deformed and unnatural... premium", then "too straight... use his real body's clips"): Degen's own arms, jointed
 * at the elbow (fparm.ts), in the sleeves of what he's wearing, ending in fists modelled to be seen up close.
 *
 * - They're his body's arms: every frame the skeleton third person draws (`Degen.rig`: the motion capture's walk and
 *   run, and over it the fight's clips with the guard up, brawl.ts `lay()`) is read from an eye in his head
 *   (fparm.ts `eyeFrame()`), and each arm laid on his shoulder, elbow and wrist, its fist turned as his hand is
 *   (`bodyArm()`). So the guard, the jab, cross, hook and uppercut, the kicks' hands and the arms swinging as he runs
 *   are the clips' own, and first and third person always agree.
 * - The guard held, a first-person correction (fparm.ts `FP_FIX`, the owner's call: the clips are made to read from
 *   behind him, and from his eyes their guard is under his chin, out of shot) carries the fists forward into shot,
 *   up and in, without moving his body; the elbows are solved again round towards his own.
 * - Running with his hands down (docs/fp-arms-plan.md Phase 1, the owner's call, 2026-12: "premium"), the swing: on
 *   his steps' clock (fpfeel.ts, walk.ts runs it from his feet), each arm follows a designed loop (fparm.ts
 *   `swingArm()`, `SWING`): the fist driven up and in across the body to its lower corner with a touch of pop, falling
 *   back slower out of shot below, the forearm rolling, the shoulder coming with it, the two arms never twins; higher
 *   sprinting, lower walking, the fist loose (a second forearm, swapped in, so still two draws an arm). Each footfall
 *   the arms drop a touch and spring back. Standing they're out of sight below.
 * - The moments (Phase 2, fpfeel.ts `MOMENTS`, run by fpstep.ts): walking the swing an even, gentle pendulum, the
 *   hands just peeking in; breaking into a sprint the arms thrown into it (`SWING.boost`); jumping they rise into the
 *   lower corners, a touch higher and wider falling, and catch the landing (the dip); a hard landing's stumble throws
 *   the fists out to brace; pulling up from a run they swing on forward into view and settle. Only with the hands
 *   down (the guard holds), never under reduced motion.
 * - Standing still a while (Phase 3, fpfeel.ts `IDLE`, run by fpstep.ts), now and then he glances at his hands: both
 *   fists come up into the bottom of the view, turn over to look at the knuckles and go down again; moving or looking
 *   about calls it off.
 * - The arms are tied to the camera (so they stay in shot looking up or down) and lag the look (sway); narrow screens
 *   hold them further off. A kick also bobs the view (walk.ts: `kickBob()`, `KICK`).
 *
 * Drawn as the gun's hands are: `FP_SCALE` times bigger and further out, in the front sliver of the depth buffer
 * (`upFront()`), with their own flat shading (city lamps would otherwise light them wrongly), dimmed at night with
 * the gun's hands (`FP_LEVEL`). Each arm is two draws (the upper arm; the forearm with its cuff and fist), each
 * piece's colour in the geometry. Under reduced motion nothing sways. Loaded with the fists' chunk (brawl.ts), never
 * in the boot.
 */
import * as THREE from 'three';
import type { Outfit } from './character';
import { gloveColour } from './wardrobe';
import { FP_LEVEL, FP_SCALE, FP_SHIRT, FP_SKIN, FP_VARSITY, fpShade, upFront } from './viewmodel';
import type { Skeleton } from './skeleton';
import { UPPER_ARM } from './skeleton';
import { IDLE, MOMENTS, airAim, airShare, chestPitch, neckStep, newNeck, type IdleOut, type MomentsOut } from './fpfeel';
import { ARC, ARM, SWAY, SWING, aimPiece, armAhead, turnLean, arcBulge, blendArm, eyeSide, followStep, guardLife, newFollow, nudgeArm, springStep, bodyArm, cuffGeometry, eyeFrame, reachArm, swingArm, stretch, fistGeometry, merge, newLaidArm, paint, paintFist, sleeveGeometry, stripeGeometry, type BodyJoints, type GuardShot } from './fparm';

/** A kick: how far the hands drop and the view bobs (metres), and how long after the strike the bob settles */
export const KICK = { drop: 0.08, bob: 0.045, settle: 0.35 };
/**
 * The track top's stripes: how far apart round the sleeve (radians either side), how far round from the back of the
 * hand (negative: towards the thumb's side, the side the eye sees, so they read on the top of the forearm), and how
 * wide (metres)
 */
const STRIPE = { gap: 0.15, out: -0.35, w: 0.011 };
/** A landing's dip: the kick down (metres a second at full strength), the spring back and its damping, and the most it goes */
const LAND_DIP = { kick: 0.9, spring: 140, damp: 15, most: 0.08 };
/** How quickly the swing takes over as he picks up from a walk to a jog (its share times this, at most all) */
const PUMP_IN = 3;
/** How much less the hand left in the guard is drawn in towards the middle while the other is out punching */
const PUNCH_ASIDE = 0.8;
/** How far off the eye the arms are held on a narrow screen (metres at full push: the guard, a glance at his hands) */
const HOLD_OFF = 0.17;

export interface FistsState {
  /** How far the guard's up (0..1, walk mode's eased `guardAmt`): the first-person correction's share */
  guard: number;
  /** How far into a run he is with his hands down (0..1): the swing's share, his arms swinging into shot */
  run: number;
  /** How far into a sprint (0..1): the swing goes higher and further across */
  sprint: number;
  /** How near a walk (0 a jog .. 1 a walk): the swing lower and smaller (the owner's call: arms at a walk too) */
  walk: number;
  /**
   * First person's feel on foot (fpstep.ts): `phase` his steps' clock (steps, 0 his left foot down, 1 his right) and
   * `step` a footfall this frame (0..1: the arms drop a touch and spring back); null till it's made
   */
  feel?: { phase: number; step: number; moments?: MomentsOut; idle?: IdleOut } | null;
  /** A landing this frame (0..1, how hard): the arms dip and spring back */
  land?: number;
  /** Reduced motion: no sway */
  still?: boolean;
  /**
   * Climbing a wall or a fence (0..1, climbview.ts, docs/climb-plan.md Phase 4): the arms are his body's where it
   * holds them in the world (his hands on the top, in the mesh), seen from the camera whichever way it looks: no
   * swing, no sway, no lag; `squeeze` (climbview.ts `climbSqueeze()`): on a narrow screen they're drawn that share
   * of the way out from his middle, so both hands fit in the view
   */
  climb?: number;
  squeeze?: number;
  /**
   * Over a low vault (walk.ts, with `climb`): each arm drawn only while its hand could be in the view (fparm.ts
   * `armAhead()`): the hand he plants on the top, not the arm left under and behind him past it
   */
  vault?: boolean;
}

/** His body as the view reads it: the skeleton, posed for this frame, under the figure's root (placed and turned in the world) */
export interface FistsBody {
  rig: Skeleton;
  root: THREE.Object3D;
}

/** Flat cartoon shading lit from a fixed key light over the left shoulder, as the gun's hands (viewmodel.ts), each piece its own colour */
export function flatPainted() {
  return new THREE.ShaderMaterial({
    uniforms: { level: FP_LEVEL },
    // (each piece's colour is its own attribute, not three's vertex colours, so the ink's pre-pass draws them as it does everything else)
    vertexShader: /* glsl */ `
      attribute vec3 tint;
      varying vec3 vN;
      varying vec3 vC;
      void main() {
        vN = normalize(normalMatrix * normal);
        vC = tint;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float level;
      varying vec3 vN;
      varying vec3 vC;
      void main() {
        float d = dot(normalize(vN), normalize(vec3(-0.4, 0.8, 0.45)));
        float band = d > 0.42 ? 1.0 : d > -0.12 ? 0.74 : 0.52;
        gl_FragColor = vec4(vC * band * level, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** His hands' colour in an outfit: its gloves', else his skin */
export const handColour = (o: Outfit) => gloveColour(o) ?? o.skin ?? FP_SKIN;

/** One arm's pieces for an outfit: the upper arm, and the forearm with its cuff and the fist (`thumb`: which side of the
 * fist's x; `fist` false: the forearm ends at the cuff, for a hand of its own, cuehands.ts's bridge) */
export function armPieces(o: Outfit, thumb: -1 | 1, loose = 0, low = false, fist = true) {
  const top = o.top;
  const suit = o.kind === 'suit';
  const varsity = o.kind === 'varsity';
  const puffer = o.kind === 'puffer';
  const tee = o.kind === 'tee';
  // (the vest's sleeves are the long-sleeve's under it)
  const sleeve = varsity ? FP_VARSITY : o.kind === 'vest' || o.kind === 'hivis' ? (o.shirt ?? FP_SHIRT) : top;
  // (a tailored sleeve is slimmer; a puffer's fuller)
  const r = suit ? 0.047 : puffer ? 0.064 : 0.055;
  // (the sleeves' radii at each end: the stripes lie on them)
  const up = [r * 1.06, r * 0.94, ARM.upper] as const;
  const lo = [r * 0.94, r * 0.84, ARM.fore - 0.05] as const;
  const upper: THREE.BufferGeometry[] = [];
  const fore: THREE.BufferGeometry[] = [];
  const end = ARM.fore;
  if (tee) {
    // The tee: a short boxy sleeve to mid-arm, his arm bare under it and all the forearm
    upper.push(paint(sleeveGeometry(r * 1.1, r * 1.08, ARM.upper * 0.55), sleeve));
    upper.push(paint(sleeveGeometry(r * 0.8, r * 0.66, ARM.upper), FP_SKIN));
    fore.push(paint(sleeveGeometry(r * 0.64, r * 0.46, end - 0.02, false), FP_SKIN));
  } else upper.push(paint(sleeveGeometry(...up), sleeve));
  if (tee) {
    // (nothing more: no cuff)
  } else if (suit) {
    // A tailored sleeve, the shirt cuff showing past it
    fore.push(paint(sleeveGeometry(r * 0.94, r * 0.8, end - 0.04, false), sleeve));
    fore.push(paint(cuffGeometry(0.034, 0.033, end - 0.05, end - 0.012), FP_SHIRT));
  } else {
    // A looser sleeve gathered into a ribbed cuff (the varsity's in its top's colour)
    fore.push(paint(sleeveGeometry(...lo, false), sleeve));
    fore.push(paint(cuffGeometry(r * 0.78, 0.037, end - 0.056, end - 0.008, 3), fpShade(varsity ? top : sleeve, varsity ? 0.72 : 0.8)));
    if (puffer)
      for (const k of [0.35, 0.65]) {
        // (the puffer's quilting: a seam round the sleeve)
        const y = ARM.upper * k;
        const ring = new THREE.TorusGeometry(r * 1.0, 0.004, 4, 16).rotateX(Math.PI / 2).translate(0, y, 0);
        upper.push(paint(ring.toNonIndexed().deleteAttribute('uv'), fpShade(top, 0.8)));
      }
  }
  if (o.kind === 'track')
    for (const a of [-STRIPE.gap, STRIPE.gap]) {
      // The track top's two stripes down the outside of the arm, where the eye sees it, lying on the sleeve all the
      // way along: the upper arm's +z (laid facing out and up, `lay()`), and on the forearm turned from the back of
      // the hand (+z) by `STRIPE.out`, onto the top of the forearm the eye sees, right down to the cuff (the part in shot)
      const out = thumb < 0 ? Math.PI / 2 - STRIPE.out : Math.PI / 2 + STRIPE.out;
      upper.push(paint(stripeGeometry(Math.PI / 2 + a, ...up, 0.03, ARM.upper - 0.01, STRIPE.w), FP_SHIRT));
      fore.push(paint(stripeGeometry(out + a, ...lo, 0.02, end - 0.054, STRIPE.w), FP_SHIRT));
    }
  if (fist) fore.push(paintFist(fistGeometry(thumb, loose, low).translate(0, end, 0), handColour(o)));
  return { upper: merge(upper), fore: merge(fore) };
}

/** `low`: the phone tier (a coarser fist, fparm.ts `FIST_CELL`) */
export function createFistsView(scene: THREE.Scene, low = false) {
  const root = new THREE.Group();
  const scaler = new THREE.Group();
  scaler.scale.setScalar(FP_SCALE);
  const holder = new THREE.Group();
  root.add(scaler);
  scaler.add(holder);
  const mat = flatPainted();
  // One arm a side of his skeleton (R its +x side, L its -x); the back of his hand is the bone's +x on the R side,
  // -x on the L (the fingers curl to the palm on the inside, skeleton.ts), and the thumb follows (fparm.ts). He faces
  // his own +z, so from his eyes his +x side is on the left: `side` is the arm's side of the view (fparm.ts
  // `eyeSide()`), which the moments' reaches, the arcs and the brace are laid on. (They were on `s` till 2026-12-12:
  // each arm reached to the other's side, so the fists crossed over on the way up into a glance or a jump and back.)
  const make = (S: 'L' | 'R') => {
    const s = (S === 'R' ? 1 : -1) as -1 | 1;
    const upper = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    // (two forearms, the fist tight for the guard and loose for the run: only one drawn at a time)
    const fore = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    const foreLoose = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    foreLoose.visible = false;
    holder.add(upper, fore, foreLoose);
    const j: BodyJoints = { shoulder: new THREE.Vector3(), elbow: new THREE.Vector3(), hand: new THREE.Vector3(), back: new THREE.Vector3() };
    // (`lead`: which of his arms swings forward as his left foot lands: his right, the other side of him from his left leg)
    return { S, s, side: eyeSide(S), thumb: s, lead: (S === 'R' ? 0 : 1) as 0 | 1, upper, fore, foreLoose, j, laid: newLaidArm(), pump: newLaidArm(), moment: newLaidArm(), out: 0, follow: newFollow() };
  };
  const arms = [make('L'), make('R')];
  upFront(root);
  root.visible = false;
  scene.add(root);

  // (the look's lag: a spring each way, fparm.ts SWAY)
  const swayX = { x: 0, v: 0 };
  const swayY = { x: 0, v: 0 };
  /** The guard's life's own clock (fparm.ts LIFE), and each fist's offset this frame */
  let lifeT = 0;
  /** Running into a turn: the arms' lean (fparm.ts TURN_LEAN), and the look's turn rate this frame */
  let lean = 0;
  let yawRate = 0;
  const nudge = new THREE.Vector3();
  const lifeAt = new THREE.Vector3();
  const lastDir = new THREE.Vector3();
  const dirNow = new THREE.Vector3();
  let haveDir = false;
  /** The neck (fpfeel.ts NECK): where his chest faces, the arms with it with the hands down; the camera's way, his head's */
  const neck = newNeck();
  const chest = new THREE.Quaternion();
  const chestTurn = new THREE.Euler(0, 0, 0, 'YXZ');
  const look = new THREE.Vector3();
  const eye = new THREE.Matrix4();
  const head = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const tmp = new THREE.Vector3();
  // The landing's dip and each footfall's: how far the arms are down (metres) and how fast they're moving
  let dip = 0;
  let dipVel = 0;
  /** The fists loose for the run */
  let loose = false;
  /** The view the guard's fists stay in on a narrow screen (fparm.ts `GUARD_SHOT`) */
  const shot: GuardShot = { wide: 1, back: 0, tight: 0 };
  /** Where a moment puts a fist (the right arm's: reachArm mirrors it) */
  const aim = [0, 0, 0];
  const mix = (a: readonly number[], b: readonly number[], t: number) => {
    for (let i = 0; i < 3; i++) aim[i] = a[i] + (b[i] - a[i]) * t;
    return aim;
  };

  return {
    root,
    /** The arms in the sleeves of what he wears */
    setOutfit(o: Outfit) {
      for (const h of arms) {
        const p = armPieces(o, h.thumb, 0, low);
        h.upper.geometry.dispose();
        h.fore.geometry.dispose();
        h.foreLoose.geometry.dispose();
        h.upper.geometry = p.upper;
        h.fore.geometry = p.fore;
        const l = armPieces(o, h.thumb, 1, low);
        l.upper.dispose();
        h.foreLoose.geometry = l.fore;
      }
      upFront(root);
    },
    /** Out of the picture (a cut scene's: walk.ts `stage()`), till the next frame's update */
    hide() {
      root.visible = false;
    },
    /** Each frame, after the camera has moved and his figure has taken this frame's pose; `on`: in first person with the fists his */
    update(camera: THREE.Camera, dt: number, s: FistsState, on: boolean, body: FistsBody | null) {
      root.visible = on && !!body;
      if (!root.visible || !body) {
        haveDir = false;
        neck.fresh = true;
        for (const h of arms) h.follow.fresh = true;
        return;
      }
      root.position.copy(camera.position);
      // The view is his head, the arms hang from his chest (the owner's call, 2026-12-07): with the hands down they
      // face his chest's way, the head turning alone first and the body following past a small look (fpfeel.ts
      // `neckStep()`), and level, but for looking well down (`chestPitch()`); with the guard up (and its punches)
      // they're the head's, aimed where he looks. Under reduced motion, the head's.
      camera.getWorldDirection(look);
      const headYaw = Math.atan2(-look.x, -look.z);
      const headPitch = Math.asin(THREE.MathUtils.clamp(look.y, -1, 1));
      chestTurn.set(chestPitch(headPitch), neckStep(neck, dt, headYaw, s.run), 0);
      chest.setFromEuler(chestTurn);
      const headLock = s.still ? 1 : THREE.MathUtils.smoothstep(s.guard, 0, 1);
      root.quaternion.copy(chest).slerp(camera.quaternion, headLock);
      // Sway: the arms lag their own turn, with weight: pushed back by a turn, then a spring brings them home,
      // swinging a little past before they settle (fparm.ts SWAY)
      dirNow.set(0, 0, -1).applyQuaternion(root.quaternion);
      if (haveDir && !s.still) {
        const dyaw = Math.atan2(dirNow.x, dirNow.z) - Math.atan2(lastDir.x, lastDir.z);
        yawRate = Math.atan2(Math.sin(dyaw), Math.cos(dyaw)) / Math.max(dt, 1 / 240);
        swayX.x = THREE.MathUtils.clamp(swayX.x - Math.atan2(Math.sin(dyaw), Math.cos(dyaw)) * SWAY.gain, -SWAY.most[0], SWAY.most[0]);
        swayY.x = THREE.MathUtils.clamp(swayY.x - (dirNow.y - lastDir.y) * SWAY.gain, -SWAY.most[1], SWAY.most[1]);
      }
      lastDir.copy(dirNow);
      haveDir = true;
      const sdt = Math.min(dt, 1 / 30);
      springStep(swayX, sdt, SWAY.spring, SWAY.damp);
      springStep(swayY, sdt, SWAY.spring, SWAY.damp);
      if (s.still) swayX.x = swayX.v = swayY.x = swayY.v = 0;
      // (running into a turn, the pump leans into it: off under reduced motion)
      lean = s.still ? 0 : turnLean(lean, yawRate, s.run * (1 - s.guard), dt);
      yawRate = 0;
      if (!s.still) lifeT += Math.min(dt, 0.1);
      // His skeleton as posed this frame, read from the eye in his head, level and facing his way
      const { rig } = body;
      body.root.updateMatrixWorld(true);
      rig.bones.head.getWorldPosition(head);
      fwd.set(0, 0, 1).applyQuaternion(body.root.getWorldQuaternion(q));
      const unit = rig.bones.armR.getWorldPosition(tmp).distanceTo(rig.bones.foreR.getWorldPosition(new THREE.Vector3())) / UPPER_ARM;
      eyeFrame(head, fwd, unit, eye);
      // (climbing: the arms where they are in the world, from wherever the camera is, turned as his body is and not as the look)
      const climb = THREE.MathUtils.clamp(s.climb ?? 0, 0, 1);
      if (climb > 0) {
        eye.setPosition(tmp.setFromMatrixPosition(eye).lerp(camera.position, climb));
        root.quaternion.slerp(q.setFromRotationMatrix(eye), climb);
      }
      // (each arm as his body has it first: how far out each is)
      for (const h of arms) {
        const b = rig.bones;
        b[`arm${h.S}`].getWorldPosition(h.j.shoulder);
        b[`fore${h.S}`].getWorldPosition(h.j.elbow);
        b[`hand${h.S}`].getWorldPosition(h.j.hand);
        h.j.back.set(h.s, 0, 0).applyQuaternion(b[`hand${h.S}`].getWorldQuaternion(q));
        h.out = stretch(bodyArm(h.j, eye, unit, h.laid));
      }
      const run = s.run * (1 - s.guard) * (1 - climb);
      // (narrow screens, a phone upright: the guard and the glance held further off, so the fists stay in shot and apart)
      const aspect = (camera as THREE.PerspectiveCamera).aspect || 1.6;
      const tight = THREE.MathUtils.clamp((1.3 - aspect) / 0.8, 0, 1);
      // (held further off on a narrow screen only where they must be in shot: the guard, the head's, and a glance at them;
      // running and walking they hang as they would, in shot or not: the owner's call, 2026-12-07. In the air the
      // fists' own places come in on a narrow screen, `MOMENTS.air.tight`: the owner's call, 2026-12-12)
      const push = tight * Math.max(headLock, s.still ? 0 : (s.feel?.idle?.glance ?? 0));
      // (and there the guard's fists are kept inside the view's sides, fparm.ts GUARD_SHOT)
      shot.wide = Math.tan(THREE.MathUtils.degToRad(((camera as THREE.PerspectiveCamera).fov || 72) / 2)) * aspect;
      shot.back = HOLD_OFF * push;
      shot.tight = tight;
      // (the fists loose for the run, tight again as the guard comes up: swapped either side of half way)
      loose = loose ? run > 0.3 && s.guard < 0.4 : run > 0.6 && s.guard < 0.2;
      for (const h of arms) {
        // (with the guard up, the first-person correction: the fists carried into shot, fparm.ts FP_FIX; the hand
        // left in the guard while the other is out punching drawn in less, so the punch has the middle)
        const other = arms[0] === h ? arms[1] : arms[0];
        const pull = 1 - PUNCH_ASIDE * THREE.MathUtils.smoothstep(other.out - h.out, 0.25, 0.5);
        const laid = bodyArm(h.j, eye, unit, h.laid, s.guard, pull, shot);
        if (climb > 0 && s.squeeze !== undefined && s.squeeze < 1) {
          const k = 1 + (s.squeeze - 1) * climb;
          laid.shoulder.x *= k;
          laid.elbow.x *= k;
          laid.wrist.x *= k;
        }
        // Running with his hands down, the swing: on his steps' clock, the designed loop (fparm.ts SWING), the elbow
        // bent all the way; eased in over the run's share (on a narrow screen in and up, clear of the touch controls)
        // (taken over quickly once he's jogging: half way to his hanging arm, a fist would sit below the shot)
        const runIn = Math.min(1, run * PUMP_IN);
        const m = s.still ? null : s.feel?.moments;
        if (run > 0) blendArm(laid, swingArm(laid.shoulder.x, s.feel?.phase ?? 0, h.lead, s.sprint, h.pump, s.walk, m?.boost, tight), runIn);
        // The moments, with the hands down (fpfeel.ts MOMENTS): up into the air (higher and wider falling, the late arm
        // a touch lower), and pulling up from a run, the arms swinging on forward into view and settling
        const free = (1 - s.guard) * (1 - climb);
        if (m && free > 0) {
          if (m.air > 0.001) {
            // (on a narrow screen the corners are off its sides: closer together, higher and further off, into shot)
            airAim(m.rise, tight, aim)[1] -= h.lead * 0.015;
            blendArm(laid, reachArm(h.side, aim, 0.35, h.moment), airShare(m.air, tight) * free);
          }
          const stop = m.stop * free * (1 - m.air);
          if (stop > 0.001) blendArm(laid, reachArm(h.side, mix(MOMENTS.stop.hang, MOMENTS.stop.ahead, (m.swing + 1) / 2), 0.4 * (m.swing + 1) / 2, h.moment), stop);
        }
        // (standing a while, a glance at his hands: up into view, turned over to see the knuckles, and down)
        const idle = s.still ? null : s.feel?.idle;
        // (on a narrow screen closer together, higher and further off: clear of a phone's touch controls)
        if (idle && idle.glance > 0.001 && free > 0) {
          const G = IDLE.glance.at;
          aim[0] = G[0] * (1 - IDLE.glance.tight[0] * tight);
          aim[1] = G[1] + IDLE.glance.tight[1] * tight;
          aim[2] = G[2] - IDLE.glance.tight[2] * tight;
          blendArm(laid, reachArm(h.side, aim, 0.3 + 0.7 * idle.turn, h.moment), idle.glance * free * (1 - runIn));
        }
        // Natural motion (the owner's call, 2026-11: "robotic", subtle): the hands' paths up into the guard and into
        // the run are arcs (fparm.ts ARC), and the guard held is alive (LIFE: a breath, each hand its own drift, a
        // slow weight shift), eased off while either hand is out punching and as the run takes over
        const g = arcBulge(s.guard);
        const r = arcBulge(runIn);
        nudge.set(h.side * (ARC.guard[0] * g + ARC.run[0] * r), ARC.guard[1] * g + ARC.run[1] * r, -ARC.guard[2] * g - ARC.run[2] * r);
        // (a hard landing's stumble: the fists thrown out to brace, the side he lurches to the more)
        if (m?.stumble) {
          const B = MOMENTS.land.brace;
          const k = m.stumble * free * (h.side === m.side ? 1 : 0.6);
          nudge.x += h.side * B[0] * k;
          nudge.y += B[1] * k;
          nudge.z += B[2] * k;
        }
        if (!s.still) {
          const alive = s.guard * (1 - runIn) * (1 - THREE.MathUtils.smoothstep(Math.max(h.out, other.out), 0.25, 0.5));
          if (alive > 0) nudge.addScaledVector(guardLife(lifeT, h.side, lifeAt), alive);
        }
        nudgeArm(laid, nudge);
        // Follow-through and overlap (fparm.ts FOLLOW): the fist follows its place through a quick spring, a little
        // late and a little past, and its turn lags the forearm's, so the wrist snaps over at the end
        if (s.still || climb > 0.5) h.follow.fresh = true;
        else {
          nudgeArm(laid, followStep(h.follow, laid.wrist, laid.face, dt, nudge));
          laid.face.copy(h.follow.face);
        }
        const shown = !(s.vault && climb > 0) || armAhead(laid, headPitch);
        h.upper.visible = shown;
        h.fore.visible = shown && !loose;
        h.foreLoose.visible = shown && loose;
        // The upper arm (its +z out and up, where the track top's stripes are) and the forearm with its fist
        h.upper.position.copy(laid.shoulder);
        h.upper.quaternion.copy(aimPiece(laid.shoulder, laid.elbow, tmp.set(Math.sign(laid.shoulder.x) || 1, 0.7, 0.2), q));
        h.fore.position.copy(laid.elbow);
        h.fore.quaternion.copy(aimPiece(laid.elbow, laid.wrist, laid.face, q));
        h.foreLoose.position.copy(h.fore.position);
        h.foreLoose.quaternion.copy(h.fore.quaternion);
      }
      // (a landing: the arms dip and spring back, settling with a touch of overshoot; each footfall running a little)
      if (s.land && !s.still) dipVel -= LAND_DIP.kick * s.land;
      if (s.feel?.step && !s.still) dipVel -= SWING.bounce * s.feel.step * run * THREE.MathUtils.lerp(1, SWING.walkBounce, s.walk);
      const ddt = Math.min(dt, 0.05);
      dipVel += (-LAND_DIP.spring * dip - LAND_DIP.damp * dipVel) * ddt;
      dip = Math.max(-LAND_DIP.most, dip + dipVel * ddt);
      // (climbing, none of the sway and none of the push: his hands are where the wall has them)
      const hang = 1 - climb;
      holder.position.set(-swayX.x * 0.05 * hang, (-0.025 * push - swayY.x * 0.04) * hang + dip, -HOLD_OFF * push * hang);
      holder.rotation.set(-swayY.x * 0.3 * hang, swayX.x * 0.3 * hang, lean * hang, 'YXZ');
    },
  };
}
export type FistsView = ReturnType<typeof createFistsView>;
