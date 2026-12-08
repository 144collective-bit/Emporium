/*
 * First person: Degen's hands on his gun, in the sleeves of what he's wearing
 * (a suit with shirt cuffs, a hoodie or track top with ribbed cuffs, the
 * track top's stripes),
 * bottom-right from the hip and up to the sight when aiming (red-dot, iron
 * sights, or the scope, which then hands over to a full-screen scope view).
 *
 * It moves like it has weight: it lags behind the mouse (sway), bobs with
 * each step, comes down to the low ready moving and across his chest
 * sprinting, relaxes standing still, lifts at a wall (fpfeel.ts `GUN_CARRY`,
 * straight back up to aim or fire), kicks back on every shot, drops away when
 * holstered, and the left hand swaps the magazine on a reload. Its bob keeps
 * time with his real footsteps, and it rides the moments on foot as the empty
 * hands do, smaller, calmed down the sight (docs/fp-arms-plan.md Phase 3:
 * fpfeel.ts `GUN_FEEL`, the clock and the moments from fpstep.ts, `feel`).
 *
 * Drawing it: the city camera's near plane is 0.5 m, too far for hands. Scaling
 * everything about the eye doesn't change the picture, so the hands are built
 * K times bigger and K times further out, then drawn into the front sliver of
 * the depth buffer so walls never cut through them. They still get ink lines.
 */
import * as THREE from 'three';
import { fx, liveTex } from './kit';
import { buildGun, gunSpec, type Gun, type SkinId, type Tintable } from './guns';
import { newReloadFrame, reloadAt } from './gunfit';
import type { WeaponId } from './combat-sim';
import { PLAYER, type Outfit } from './character';
import { bakedHand } from './body';
import { gloveColour, shadeRGB } from './wardrobe';
import { GUN_FEEL, MOMENTS, carryPose, carryStep, newCarry, type MomentsOut } from './fpfeel';

const K = 8;
/** The gun and hands are drawn a little smaller than life, so they don't swamp the screen */
const S = 0.78;
const SKIN = '#e8c39e';
/** The varsity's sleeves: the same fixed cream as wardrobe.ts's CREAM, a shade under white */
const VARSITY_SLEEVE = '#e4dcc4';
/** The hands' size against the body's (they're held up close, so a touch bigger reads better) */
const FP_HAND = 1.15;
/** The shirt cuff and the track top's stripes (a shade under white, like the body's) */
const SHIRT = '#d4d1de';

/** Where the gun sits, in metres from the eye (x right, y up, -z ahead) */
const HIP = { x: 0.1, y: -0.112, z: -0.27, ry: 0.05, rz: -0.04 };
/** Aimed: the gun's sight sits on the line of sight, `ads` metres ahead */
const adsPose = (id: WeaponId) => {
  const { at, ads } = gunSpec(id).sight;
  return { x: 0, y: -at.y * S, z: -(ads - at.z * S), ry: 0, rz: 0 };
};

/**
 * Flat cartoon shading lit from a fixed key light over the left shoulder. The
 * hands sit K times further out than they look, so the city's lamps would light
 * them as if they were metres ahead; this keeps them steady, dimmed at night.
 */
const level = { value: 1 };
function flat(color: string): Tintable {
  const m = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, emissive: { value: new THREE.Color(0) }, level },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      void main() {
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform vec3 emissive;
      uniform float level;
      varying vec3 vN;
      void main() {
        float d = dot(normalize(vN), normalize(vec3(-0.4, 0.8, 0.45)));
        float band = d > 0.42 ? 1.0 : d > -0.12 ? 0.74 : 0.52;
        gl_FragColor = vec4(color * band * level + emissive, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  return Object.assign(m, { color: m.uniforms.color.value as THREE.Color, emissive: m.uniforms.emissive.value as THREE.Color });
}
const flats = new Map<string, Tintable>();
const shared = (c: string) => flats.get(c) ?? flats.set(c, flat(c)).get(c)!;
const UP = new THREE.Vector3(0, 1, 0);

// (a detail's shade on the sleeve's colour, lifted on near-black cloth as on the figure: shadeRGB() in wardrobe.ts)
const shade = (c: string, k: number) => {
  const col = new THREE.Color(c);
  const v = col.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
  return '#' + col.setRGB(...shadeRGB(v.r, v.g, v.b, k), THREE.SRGBColorSpace).getHexString();
};

/**
 * One of Degen's own hands (body.ts: palm, fingers and thumb), closed to
 * `grip` and turned so its wrist runs back up the forearm `dir` into the
 * sleeve and its knuckles lie along `along` (the pistol grip, the
 * handguard). `side` is the rig's: -1 his right hand, 1 his left.
 */
function fpHand(side: -1 | 1, grip: number, dir: THREE.Vector3, along: THREE.Vector3, size: number, at: THREE.Vector3) {
  const z = along.clone().normalize();
  const y = dir.clone().addScaledVector(z, -dir.dot(z)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  return bakedHand(side, grip).applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).scale(new THREE.Vector3(size, size, size)).setPosition(at));
}

/** A forearm ending in a hand at the origin, reaching off along `dir`; `dress()` puts it in the outfit's sleeve (the fists' arms are fistsview.ts's own, jointed: fparm.ts) */
function arm(dir: THREE.Vector3, hand: THREE.BufferGeometry) {
  const g = new THREE.Group();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  const along = (geo: THREE.BufferGeometry, from: number) => {
    geo.translate(0, from, 0);
    geo.applyQuaternion(q);
    return geo;
  };
  const clothes = new THREE.Group();
  const skin = new THREE.Mesh(hand, shared(SKIN));
  g.add(clothes, skin);
  return {
    g,
    dress(o: Outfit) {
      // (the hand in the player's skin tone: one of the cached flat materials, never a colour changed in place)
      skin.material = shared(gloveColour(o) ?? o.skin ?? SKIN);
      clothes.traverse((m) => (m as THREE.Mesh).geometry?.dispose());
      clothes.clear();
      const top = o.top;
      if (o.kind === 'suit') {
        // A tailored sleeve and a shirt cuff showing past it
        clothes.add(new THREE.Mesh(along(new THREE.CapsuleGeometry(0.036, 0.42, 3, 12), 0.27), shared(top)));
        clothes.add(new THREE.Mesh(along(new THREE.CylinderGeometry(0.035, 0.037, 0.03, 14), 0.045), shared(SHIRT)));
      } else if (o.kind === 'varsity') {
        // The varsity's cream sleeve (wardrobe.ts CREAM) into its ribbed cuff in the top's colour
        clothes.add(new THREE.Mesh(along(new THREE.CapsuleGeometry(0.042, 0.4, 3, 12), 0.29), shared(VARSITY_SLEEVE)));
        clothes.add(new THREE.Mesh(along(new THREE.CylinderGeometry(0.038, 0.04, 0.05, 14), 0.06), shared(shade(top, 0.72))));
      } else if (o.kind === 'tee') {
        // The tee's short sleeves end far up the arm, out of shot: his bare forearm
        clothes.add(new THREE.Mesh(along(new THREE.CapsuleGeometry(0.031, 0.4, 3, 12), 0.27), shared(SKIN)));
      } else {
        // A looser sleeve gathered into a ribbed cuff (the hoodie, the track top, the jackets wear their top's colour;
        // under the puffer vest, the long-sleeve its shirt colour)
        const sleeve = o.kind === 'vest' || o.kind === 'hivis' ? (o.shirt ?? SHIRT) : top;
        clothes.add(new THREE.Mesh(along(new THREE.CapsuleGeometry(0.042, 0.4, 3, 12), 0.29), shared(sleeve)));
        clothes.add(new THREE.Mesh(along(new THREE.CylinderGeometry(0.038, 0.04, 0.05, 14), 0.06), shared(shade(sleeve, 0.8))));
        if (o.kind === 'track')
          for (const x of [-0.042, 0.042])
            for (const z of [-0.008, 0.008]) clothes.add(new THREE.Mesh(along(new THREE.BoxGeometry(0.006, 0.36, 0.005).translate(x, 0, z), 0.3), shared(SHIRT)));
      }
    },
  };
}

const flashTex = liveTex(128, 128, (c) => {
  // A cartoon muzzle flash: a hot core with five spikes
  c.translate(64, 64);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 62);
  g.addColorStop(0, 'rgba(255,255,240,1)');
  g.addColorStop(0.35, 'rgba(255,214,107,.95)');
  g.addColorStop(1, 'rgba(255,106,47,0)');
  c.fillStyle = g;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = i % 2 ? 18 : 62;
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.closePath();
  c.fill();
});

// Draw in front of everything (see the note at the top), never cast shadows
const front0 = (r: THREE.WebGLRenderer) => r.getContext().depthRange(0, 0.06);
const back = (r: THREE.WebGLRenderer) => r.getContext().depthRange(0, 1);
/** Everything under `o` drawn into the front sliver of the depth buffer, never culled, casting nothing */
export const upFront = (o: THREE.Object3D) =>
  o.traverse((c) => {
    c.frustumCulled = false;
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = c.receiveShadow = false;
      c.onBeforeRender = front0;
      c.onAfterRender = back;
    }
  });
/** How much bigger and further out than life the hands are built (the camera's near plane is 0.5 m) */
export const FP_SCALE = K;
/** The hands' light level (dimmed at night by `setNight()`), the outfit's sleeve colours and the skin: the fists' arms (fistsview.ts) share them */
export { level as FP_LEVEL, SKIN as FP_SKIN, SHIRT as FP_SHIRT, VARSITY_SLEEVE as FP_VARSITY, shade as fpShade };

export interface ViewState {
  armed: boolean;
  /** Aiming down the sight */
  aim: boolean;
  /** 0..1 of walking speed, and the step cycle */
  move: number;
  phase: number;
  /** 0..1 sprinting */
  run: number;
  /** 0..1 off the ground */
  air: number;
  /** 0..1 through a reload (0 when not reloading) */
  reload: number;
  /** A shell-at-a-time reload: the shells it's loading */
  shells?: number;
  /** Seconds the gun takes from the hip to down the sight (gunfeel.ts ADS) */
  adsTime?: number;
  /**
   * First person's feel on foot (fpstep.ts, Phase 3): his steps' clock (`phase`, steps: 0 his left foot down, 1 his
   * right; it takes over the step cycle above), a footfall this frame (`step`) and the moments; null till it's made
   */
  feel?: { phase: number; step: number; moments?: MomentsOut } | null;
  /** Metres to the wall straight ahead of the eye, level (walk.ts; none: nothing near) */
  wall?: number;
}

export function createViewmodel(scene: THREE.Scene, skin: SkinId, weapon: WeaponId = 'rifle') {
  const root = new THREE.Group();
  const scaler = new THREE.Group();
  scaler.scale.setScalar(K);
  const holder = new THREE.Group();
  root.add(scaler);
  scaler.add(holder);

  // Hands, in the gun's own frame (barrel along +z, the gun's +x is the camera's left): his
  // right closed round the pistol grip (raked back), his left under the front, fingers up its side
  const rightDir = new THREE.Vector3(-0.36, -0.72, -0.58);
  const rightHand = fpHand(-1, 0.9, rightDir, new THREE.Vector3(0, Math.cos(0.3), Math.sin(0.3)), FP_HAND, new THREE.Vector3(-0.016, -0.045, -0.024));
  const rightArm = arm(rightDir, rightHand);
  const right = rightArm.g;
  const leftDir = new THREE.Vector3(0.6, -0.68, -0.42);
  const leftHand = fpHand(1, 0.55, leftDir, new THREE.Vector3(0, 0, 1), FP_HAND, new THREE.Vector3(0.014, -0.036, 0));
  const leftArm = arm(leftDir, leftHand);
  const left = leftArm.g;
  rightArm.dress(PLAYER);
  leftArm.dress(PLAYER);

  // Muzzle flash: two crossed cut-outs and a soft glow
  const flashMat = new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const flash = new THREE.Group();
  for (const rz of [0, Math.PI / 2]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1).rotateY(Math.PI / 2), flashMat);
    p.rotation.z = rz;
    flash.add(p);
  }
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), flashMat);
  flash.add(front);
  flash.visible = false;
  fx(flash);

  // The gun in hand: swapped when Degen takes another from the store
  let gun: Gun = null!;
  let spec = gunSpec(weapon);
  let ADS = adsPose(weapon);
  let skinNow = skin;
  function mount(id: WeaponId) {
    if (gun) {
      holder.remove(gun.group);
      gun.dispose();
    }
    spec = gunSpec(id);
    ADS = adsPose(id);
    gun = buildGun(id, skinNow, { sight: true, mat: flat, detail: 2 });
    gun.group.rotation.y = Math.PI;
    gun.group.scale.setScalar(S);
    left.position.copy(spec.fore);
    flash.position.copy(spec.muzzle).add(new THREE.Vector3(0, 0, 0.07));
    gun.group.add(right, left, flash);
    upFront(gun.group);
    holder.add(gun.group);
  }
  mount(weapon);
  upFront(root);
  root.visible = false;
  scene.add(root);

  // Motion state
  let draw = 0;
  let ads = 0;
  let swayX = 0;
  let swayY = 0;
  /** The footfall's and the landing's dip (metres) and its speed (fpfeel.ts GUN_FEEL) */
  let gDip = 0;
  let gDipV = 0;
  let kickZ = 0;
  let kickX = 0;
  let kickRoll = 0;
  let flashT = 0;
  let idle = 0;
  let glowing = false;
  /** How he carries it when he isn't using it (fpfeel.ts GUN_CARRY), a shot this frame, and its offsets */
  const carry = newCarry();
  let shot = false;
  const carried = [0, 0, 0, 0, 0, 0, 1];
  const lastDir = new THREE.Vector3();
  const dirNow = new THREE.Vector3();
  let haveDir = false;
  const L = THREE.MathUtils.lerp;

  // Reload: the same clip as the third-person hands (gunfit.ts). The left hand
  // leaves the front for the magazine, the pouch (down by his belt) and back;
  // the magazine rides in it while it's carried
  const rf = newReloadFrame();
  const POUCH = new THREE.Vector3(0.18, -0.34, 0.05);
  const tmp = new THREE.Vector3();
  function reloadPose(r: number, shells?: number) {
    reloadAt(gun.id, r, rf, shells);
    tmp.copy(spec.fore);
    tmp.z += rf.slide;
    left.position.lerpVectors(tmp, tmp.copy(rf.at).add(rf.mag), rf.hand);
    left.position.addScaledVector(POUCH, rf.away);
    if (rf.carried) gun.mag.position.copy(left.position).sub(spec.fore).sub(spec.magAt);
    else gun.mag.position.copy(rf.mag);
    gun.mag.rotation.z = rf.magRoll;
    gun.mag.visible = rf.magShown;
  }

  return {
    root,
    /** Put the hands in the sleeves of Degen's outfit (the wardrobe) */
    setOutfit(o: Outfit) {
      rightArm.dress(o);
      leftArm.dress(o);
      upFront(right);
      upFront(left);
    },
    setSkin(id: SkinId) {
      skinNow = id;
      gun.setSkin(id);
    },
    /** Take another gun in hand */
    setWeapon(id: WeaponId) {
      if (id === gun.id) return;
      mount(id);
      // The new gun comes up from below
      draw = 0;
    },
    /** How dark it is (0 day .. 1 night), for the hands' shading */
    setNight(night: number) {
      level.value = 1.28 - night * 0.55;
    },
    /** A shot: kick back (harder for bigger guns) and flash */
    kick(power = 1) {
      kickZ += 0.028 * power;
      kickX += 0.055 * power;
      kickRoll += (Math.random() - 0.5) * 0.05;
      shot = true;
      flashT = 0.045;
      flash.rotation.z = Math.random() * Math.PI;
      flash.scale.setScalar(0.8 + Math.random() * 0.5);
    },
    /** Where shots leave the barrel, in world space (K times out along the line of sight) */
    muzzle(out: THREE.Vector3) {
      return gun.group.localToWorld(out.copy(spec.muzzle));
    },
    scale: K,
    get aimed() {
      return ads;
    },
    /** Each frame after the camera has moved */
    update(camera: THREE.Camera, dt: number, t: number, s: ViewState, firstPerson: boolean) {
      draw += ((s.armed && firstPerson ? 1 : 0) - draw) * Math.min(1, dt * (s.armed ? 9 : 12));
      // Up at the gun's own pace (its ADS time, as the rules ease the cone), down a touch quicker
      const adsWant = s.aim && !s.reload && s.armed ? 1 : 0;
      const adsRate = 3 / (s.adsTime ?? 0.21);
      ads += (adsWant - ads) * Math.min(1, dt * (adsWant > ads ? adsRate : adsRate * 1.5));
      // Fully down a scope the full-screen scope view takes over (see combat.ts)
      root.visible = firstPerson && draw > 0.02 && !(spec.sight.kind === 'scope' && ads > 0.92);
      if (!root.visible) {
        haveDir = false;
        flash.visible = false;
        Object.assign(carry, newCarry());
        shot = false;
        return;
      }
      root.position.copy(camera.position);
      root.quaternion.copy(camera.quaternion);

      const sprint = s.run * (1 - ads);

      // Sway: lag behind the look direction, then settle
      camera.getWorldDirection(dirNow);
      let looking = false;
      if (haveDir) {
        const dyaw = Math.atan2(dirNow.x, dirNow.z) - Math.atan2(lastDir.x, lastDir.z);
        const yawStep = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
        const pitchStep = dirNow.y - lastDir.y;
        // Positive swayX: the gun trails to the left (you turned right); positive swayY: it trails low
        swayX = THREE.MathUtils.clamp(swayX - yawStep * 0.9, -0.12, 0.12);
        swayY = THREE.MathUtils.clamp(swayY - pitchStep * 0.9, -0.1, 0.1);
        looking = Math.hypot(yawStep, pitchStep) > 0.3 * Math.max(dt, 1 / 240);
      }
      lastDir.copy(dirNow);
      haveDir = true;
      const settle = Math.exp(-dt * 9);
      swayX *= settle;
      swayY *= settle;
      const kd = Math.exp(-dt * 16);
      kickZ *= kd;
      kickX *= kd;
      kickRoll *= kd;

      // Step bob and breathing; much smaller down the sight (on his steps' clock once it's made: a footfall at the bob's lowest)
      const phase = s.feel ? s.feel.phase * Math.PI : s.phase;
      const bobK = (1 - ads * 0.8) * s.move * (1 - s.air);
      const bx = Math.sin(phase) * 0.011 * bobK * (1 + sprint);
      const by = -Math.abs(Math.cos(phase)) * 0.012 * bobK * (1 + sprint * 0.8);
      // The moments on foot (fpfeel.ts GUN_FEEL): a footfall's and a landing's dip on a spring, up into a jump, a
      // stumble's drop and roll, swinging on as he pulls up, thrown into a sprint; all calmed down the sight
      const G = GUN_FEEL;
      const calm = 1 - ads * G.aimed;
      const mo = s.feel?.moments;
      if (s.feel?.step) gDipV -= G.bounce * s.move * (1 + sprint * 0.5) * calm;
      if (mo?.kick) gDipV += (mo.kick / MOMENTS.land.dip) * G.land * calm;
      for (let n = Math.max(1, Math.ceil(Math.min(dt, 0.1) * 120)), i = 0; i < n; i++) {
        const h = Math.min(dt, 0.1) / n;
        gDipV += (-G.spring * gDip - G.damp * gDipV) * h;
        gDip += gDipV * h;
      }
      const ahead = mo ? mo.stop * (mo.swing + 1) * 0.5 : 0;
      const lift = mo ? mo.air * (G.up * (1 + mo.rise) + G.fall * (1 - mo.rise)) * 0.5 : 0;
      const gy = (gDip + lift - (mo ? G.drop * mo.stumble : 0)) * calm;
      const gz = -G.ahead * ahead * calm;
      const gTip = mo ? (G.tip * mo.air - G.stumbleTip * mo.stumble - G.stopTip * ahead - G.sprintTip * mo.boost) * calm : 0;
      const gRoll = mo ? G.roll * mo.stumble * mo.side * calm : 0;
      // Carried when he isn't using it: the low ready moving, across his chest sprinting, relaxed standing, up at a
      // wall; straight back up to aim, reload or fire (the shots are the rules', not this)
      carryStep(carry, dt, { move: s.move, sprint: s.run, air: s.air, aim: s.aim, reload: s.reload > 0, shot, looking, wall: s.wall ?? Infinity });
      shot = false;
      const [cx, cy, cz, cPitch, cYaw, cRoll, cBreath] = carryPose(carry, carried);
      idle += dt;
      const breathe = Math.sin(idle * 1.5) * 0.0025 * (1 - ads * 0.7) * cBreath;

      // Narrow (portrait) screens see less to the side: tuck the gun in and hold it further off
      const aspect = (camera as THREE.PerspectiveCamera).aspect || 1.6;
      const wide = Math.min(1, aspect / 1.6);
      const off = Math.pow(THREE.MathUtils.clamp(aspect, 0.45, 1), -0.7);
      const m = off;
      const P = { x: L(HIP.x * wide, ADS.x, ads), y: L(HIP.y, ADS.y, ads), z: L(HIP.z, ADS.z, ads), ry: L(HIP.ry, ADS.ry, ads), rz: L(HIP.rz, ADS.rz, ads) };
      const swayK = 1 - ads * 0.65;
      const r = s.reload;
      reloadPose(r, s.shells);
      const tilt = rf.roll;
      const bolt = rf.bolt;
      const down = 1 - draw;
      holder.position.set(
        P.x + bx - swayX * 0.05 * swayK + cx + tilt * 0.02,
        P.y + by + gy + breathe - swayY * 0.04 * swayK - down * 0.22 + cy - s.air * 0.015 + tilt * 0.04 - rf.pull * 0.3,
        P.z + gz + kickZ * (1 - ads * 0.4) + cz + bolt * 0.012
      );
      // Scaling the whole gun about the eye keeps the sight on the line of sight
      holder.position.multiplyScalar(m);
      holder.scale.setScalar(m);
      holder.rotation.set(
        kickX * (1 - ads * 0.5) - down * 0.7 + cPitch - swayY * 0.6 * swayK + rf.pitch + bolt * 0.05 + gTip,
        P.ry + swayX * 0.6 * swayK + cYaw + tilt * 0.2,
        P.rz + kickRoll + swayX * 0.3 * swayK + tilt + cRoll + gRoll,
        'YXZ'
      );


      flashT -= dt;
      flash.visible = flashT > 0;
      if (flash.visible !== glowing) {
        gun.setGlow(flash.visible ? 0.6 : 0);
        glowing = flash.visible;
      }
      // `t` keeps the flash flicker in step with the scene's clock
      if (flash.visible) flash.rotation.x = Math.sin(t * 90) * 0.1;
    },
  };
}

export type Viewmodel = ReturnType<typeof createViewmodel>;
