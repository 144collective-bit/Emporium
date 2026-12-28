/*
 * Sky and weather: a gradient dome with stars, the sun or moon (with
 * shadows), drifting clouds, fog, and rain that comes and goes.
 * Every visit opens at midday in clear weather; Live follows the visitor's clock, Auto brings rain now and then.
 */
import * as THREE from 'three';
import { FX, canvasTex, fx, isMoving, rand, power } from './kit';
import { CENTER } from './world';
import { SKY_RADIUS } from './bounds';
import { newStorm, stormStep } from './dusk';
import { SHADOW, markDrawn, newFixedMap, patchShadowChunks, shadowCentre, staticDue } from './shadows';
import { hazeThin as thinFor, nightHazeMix } from './skyhaze';

// The near-only shadows' fade and the moving map, in every lit material (shadows.ts): before anything compiles
patchShadowChunks(THREE.ShaderChunk as unknown as Record<string, string>);

/** (`dawn` and `dusk`: a film's only, the sun up in the east; just down, the lamps on; not among the Settings' times) */
export type TimeMode = 'live' | 'dawn' | 'day' | 'sunset' | 'dusk' | 'night';
export type WeatherMode = 'auto' | 'clear' | 'rain';

const PRESET: Record<Exclude<TimeMode, 'live'>, number> = { dawn: 6.5, day: 13, sunset: 17.6, dusk: 18.28, night: 23 };

const C = (h: string) => new THREE.Color(h);
const NIGHT = { top: C('#05050a'), hor: C('#2a0f4d') };
const DAY = { top: C('#3d8bff'), hor: C('#c4e4ff') };
const DUSK = { top: C('#2b1055'), hor: C('#ff6a5a') };
/** A cut scene's own light (kit.ts `power.fill`): the last of the sun's */
const FILL = C('#ffc79a');
/** How much of it a lit room at night gives him */
const LAMPLIT = 0.9;
/** What the sky brightens towards in a flash of lightning (city life plan, Phase 4): pale, never white */
const FLASH = C('#b9b0e8');
/**
 * The dome's colours as they are now, its top's and its horizon's (the dome's uniforms are these very objects): what
 * stands far off against the sky melts into the sky's own colour in its direction (wall3d.ts, the hunt's H1)
 */
export const SKY_NOW = { top: NIGHT.top.clone(), hor: NIGHT.hor.clone() };

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** What draws a shadow map: three's own, given the lights to draw, the root to draw from and the camera */
export type DrawShadows = (lights: THREE.Light[], root: THREE.Object3D, camera: THREE.Camera) => void;

/**
 * `shadows`: the shadow maps' size (0: none), `shadowRadius` their filter's (softer on the medium tier);
 * `storms`: thunder now and then in heavy rain (dusk.ts; off under reduced motion)
 */
export function createSky(scene: THREE.Scene, opts: { shadows: number; shadowRadius?: number; rainDrops: number; clouds: number; storms?: boolean }) {
  /* Dome */
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { top: { value: SKY_NOW.top }, hor: { value: SKY_NOW.hor }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: C('#ffffff') }, sunAmt: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunAmt;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(hor, top, pow(h, 0.55));
        float s = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
        col += sunCol * (pow(s, 600.0) * 3.0 + pow(s, 12.0) * 0.35) * sunAmt;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  // The dome (and the stars on it) travels with the camera, just inside its far plane (bounds.ts),
  // so the whole world and the skyline past its edge always stand in front of the sky
  const dome = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 32, 16), domeMat);
  dome.position.copy(CENTER);
  dome.name = 'sky';
  scene.add(fx(dome));

  /* Stars */
  const nStars = 900;
  const sp = new Float32Array(nStars * 3);
  for (let i = 0; i < nStars; i++) {
    const a = rand() * Math.PI * 2;
    const y = 0.08 + rand() * 0.92;
    const r = Math.sqrt(1 - y * y);
    sp.set([Math.cos(a) * r * SKY_RADIUS * 0.95, y * SKY_RADIUS * 0.95, Math.sin(a) * r * SKY_RADIUS * 0.95], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const starMat = new THREE.PointsMaterial({ color: '#ffffff', size: 1.4, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(fx(stars));

  /* Lights */
  const hemi = new THREE.HemisphereLight('#bcd4ff', '#2a2050', 1);
  const sun = new THREE.DirectionalLight('#ffffff', 2);
  sun.target.position.copy(CENTER);
  // The shadows (shadows.ts, near only): the sun's own map holds the city's fixed shadows, drawn again only when
  // it's due; a second light, lighting nothing (black, after the sun so it's light 1), holds what moves, drawn every frame
  const movers = new THREE.DirectionalLight('#000000', 0);
  movers.target.position.copy(CENTER);
  /** One texel of a shadow map, in world units */
  const texel = opts.shadows ? (SHADOW.reach * 2) / opts.shadows : 0;
  for (const light of opts.shadows ? [sun, movers] : []) {
    light.castShadow = true;
    light.shadow.mapSize.set(opts.shadows, opts.shadows);
    const cam = light.shadow.camera;
    cam.left = -SHADOW.reach;
    cam.right = SHADOW.reach;
    cam.top = SHADOW.reach;
    cam.bottom = -SHADOW.reach;
    cam.near = 1;
    cam.far = 140;
    light.shadow.bias = -0.0006;
    // Pushed out along the normal by two and a half texels, so a lit face never shades itself in stripes
    // (shadow acne; it showed most on pale stone, like Liberty Bridge's, in the low evening sun)
    light.shadow.normalBias = texel * 2.5;
    light.shadow.radius = opts.shadowRadius ?? 1;
    // (the sun's is how much shadow there is at all: none until walking, shadows.ts)
    light.shadow.intensity = 0;
  }
  scene.add(hemi, sun, sun.target);
  // (phones draw no shadows: no second light to work through either)
  if (opts.shadows) scene.add(movers, movers.target);

  /* Clouds */
  const cloudTex = canvasTex(256, 128, (c) => {
    for (let i = 0; i < 14; i++) {
      const x = 40 + rand() * 176;
      const y = 50 + rand() * 36;
      const r = 22 + rand() * 30;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,.9)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
  });
  const clouds: { s: THREE.Sprite; v: number }[] = [];
  const cloudMat = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.6, fog: false });
  for (let i = 0; i < opts.clouds; i++) {
    // Each cloud has its own material so it can fade on its own as the camera nears it
    const s = new THREE.Sprite(cloudMat.clone());
    const sc = 14 + rand() * 16;
    s.scale.set(sc, sc / 2, 1);
    s.position.set(CENTER.x - 80 + rand() * 160, 30 + rand() * 8, CENTER.z - 70 + rand() * 140);
    s.layers.set(FX);
    scene.add(s);
    clouds.push({ s, v: 0.6 + rand() * 0.8 });
  }

  /* Rain: falling streaks animated entirely on the GPU */
  const n = opts.rainDrops;
  const rp = new Float32Array(n * 2 * 3);
  const re = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const x = (rand() - 0.5) * 70;
    const z = (rand() - 0.5) * 70;
    const y = rand() * 22;
    rp.set([x, y, z, x, y, z], i * 6);
    re.set([0, 1], i * 2);
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  rainGeo.setAttribute('end', new THREE.BufferAttribute(re, 1));
  const rainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, amount: { value: 0 }, origin: { value: CENTER.clone() }, color: { value: C('#bcd0ff') } },
    vertexShader: /* glsl */ `
      attribute float end;
      uniform float time; uniform vec3 origin;
      varying float vEnd;
      void main() {
        vec3 p = position;
        p.y = mod(p.y - time * 16.0, 22.0);
        p.xz += origin.xz + vec2(0.25, 0.1) * (p.y - 11.0) * 0.08;
        p += vec3(-0.05, 0.55, -0.02) * end;
        vEnd = end;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float amount; uniform vec3 color; varying float vEnd;
      void main() { gl_FragColor = vec4(color, amount * 0.55 * vEnd); }
    `,
  });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  scene.add(fx(rain));

  /* State */
  // Every visit opens at midday in clear weather (the owner's call); Live time and Auto weather are the visitor's to pick
  let timeMode: TimeMode = 'day';
  let weatherMode: WeatherMode = 'clear';
  // Every visit starts dry (it always did: this used to be a draw from the city's seeded numbers that came out dry); in auto, rain comes and goes after
  let rainAmt = 0;
  let rainTarget = rainAmt;
  let nextFlip = 60 + rand() * 120;
  let hourSmooth = PRESET.day;
  const storm = newStorm(rand());
  const fog = new THREE.FogExp2('#2a0f4d', 0.012);
  scene.fog = fog;
  scene.background = NIGHT.hor.clone();

  function currentHour() {
    const d = new Date();
    return d.getHours() + d.getMinutes() / 60;
  }

  const tmpTop = new THREE.Color();
  const tmpHor = new THREE.Color();

  const UP = new THREE.Vector3(0, 1, 0);
  const shadowX = new THREE.Vector3();
  const shadowY = new THREE.Vector3();
  /** A shadow light's box over (x, y, z), moved in whole texels of its map (across the light) so the shadows' edges don't crawl */
  function placeShadow(light: THREE.DirectionalLight, dir: THREE.Vector3, x: number, y: number, z: number) {
    const p = light.target.position.set(x, y, z);
    shadowX.crossVectors(UP, dir).normalize();
    shadowY.crossVectors(dir, shadowX);
    const [a, b, c] = [p.dot(shadowX), p.dot(shadowY), p.dot(dir)];
    p.copy(shadowX)
      .multiplyScalar(Math.round(a / texel) * texel)
      .addScaledVector(shadowY, Math.round(b / texel) * texel)
      .addScaledVector(dir, c);
    light.position.copy(p).addScaledVector(dir, 70);
  }
  /** Shadows wanted (walking, on the ground), how much there is (easing in and out), the fixed map, where the box is */
  let shadowsWanted = false;
  let shadowAmt = 0;
  const fixed = newFixedMap();
  let fixedDue = false;
  const centre = { x: 0, z: 0 };
  let indoors = false;
  /** How thin the haze is drawn (1 its full thickness; the pulled-back City view thins it), eased */
  let hazeThin = NaN;
  const sunDir: [number, number, number] = [0, 1, 0];
  /**
   * `look`: the way the camera looks (the shadow box goes ahead of it, shadows.ts); `eye` is where it is;
   * `ground`: the camera is down in the city (walking, driving, riding), where the haze keeps its full thickness
   */
  function update(t: number, dt: number, focus: THREE.Vector3, eye: THREE.Vector3, look: THREE.Vector3 = UP, ground = false) {
    dome.position.copy(eye);
    stars.position.copy(eye);
    // Time of day: ease towards the target hour so switching modes glides
    const target = timeMode === 'live' ? currentHour() : PRESET[timeMode];
    let diff = target - hourSmooth;
    if (diff > 12) diff -= 24;
    if (diff < -12) diff += 24;
    hourSmooth = (hourSmooth + diff * Math.min(1, dt * 1.6) + 24) % 24;
    const h = hourSmooth;

    const ang = ((h - 6) / 24) * Math.PI * 2;
    const elev = Math.sin(ang);
    const day = smooth(-0.04, 0.3, elev);
    const night = 1 - smooth(-0.22, 0.06, elev);
    const dusk = Math.max(0, 1 - Math.abs(elev) / 0.32) * (1 - night * 0.6);

    tmpTop.copy(NIGHT.top).lerp(DAY.top, day).lerp(DUSK.top, dusk * 0.7);
    tmpHor.copy(NIGHT.hor).lerp(DAY.hor, day).lerp(DUSK.hor, dusk * 0.85);
    // Rain greys everything out
    const grey = C('#4a4a66');
    tmpTop.lerp(grey, rainAmt * 0.45 * day);
    tmpHor.lerp(grey, rainAmt * 0.35);
    // Thunder in heavy rain: the whole sky brightens softly for a moment (the fog and the water follow it), the rumble after
    const st = opts.storms ? stormStep(storm, rainAmt, dt) : { flash: 0, rumble: 0 };
    if (st.flash > 0) {
      tmpTop.lerp(FLASH, st.flash);
      tmpHor.lerp(FLASH, st.flash);
    }
    domeMat.uniforms.top.value.copy(tmpTop);
    domeMat.uniforms.hor.value.copy(tmpHor);
    (scene.background as THREE.Color).copy(tmpHor);
    // Thin haze by day so colours stay crisp; thicker at night and in rain
    // and thinner when pulled far back (the benchmark's view from high takes in the whole map), so the edges don't drown
    // (only the City view pulls back: down on the ground the haze is the same wherever you are, the owner's call.
    // It used to thin with the distance to wherever the City view last looked, on foot too. Eased, so going
    // between the two never jumps)
    // (and at night thinner still, pulled far back, so the night's thick haze doesn't drown the city: skyhaze.ts)
    const thin = thinFor(eye.distanceTo(focus), night, ground);
    hazeThin = Number.isNaN(hazeThin) || dt <= 0 ? thin : hazeThin + (thin - hazeThin) * Math.min(1, dt * 2.5);
    fog.density = (0.0105 - day * 0.0068 + rainAmt * 0.0055 + dusk * 0.002) * hazeThin;
    // (and at night, pulled far back, the haze the night's dark rather than the horizon's pale: skyhaze.ts, the owner's call)
    fog.color.copy(tmpHor).lerp(tmpTop, nightHazeMix(night, hazeThin, ground));

    // Sun by day, moon by night, both from the south-east
    const az = ang * 0.5 + 0.6;
    const lightElev = night > 0.5 ? 0.75 : Math.max(0.12, elev);
    const dir = new THREE.Vector3(Math.cos(az) * Math.cos(lightElev), Math.sin(lightElev), Math.sin(az) * Math.cos(lightElev)).normalize();
    // The shadows (shadows.ts): only while walking, coming and going softly, their box ahead of the camera. The moving
    // map's light follows it every frame; the sun's (the fixed map) only when its map is due to be drawn again
    shadowAmt += ((shadowsWanted ? 1 : 0) - shadowAmt) * Math.min(1, dt * SHADOW.ease);
    if (!shadowsWanted && shadowAmt < 0.01) shadowAmt = 0;
    if (texel && shadowAmt > 0) {
      shadowCentre(eye, look, centre);
      const y = Math.max(0, eye.y - 2);
      placeShadow(movers, dir, centre.x, y, centre.z);
      const p = movers.target.position;
      sunDir[0] = dir.x;
      sunDir[1] = dir.y;
      sunDir[2] = dir.z;
      const now = performance.now() / 1000;
      if (staticDue(fixed, p.x, p.y, p.z, sunDir, now)) {
        sun.target.position.copy(p);
        sun.position.copy(movers.position);
        markDrawn(fixed, p.x, p.y, p.z, sunDir, now);
        fixedDue = true;
      }
    } else {
      // (no shadows: the light from the sky's way over the view, and the fixed map drawn afresh when they're back)
      sun.target.position.set(focus.x, 0, focus.z);
      sun.position.copy(sun.target.position).addScaledVector(dir, 70);
      fixed.drawn = false;
    }
    sun.shadow.intensity = shadowAmt;
    domeMat.uniforms.sunDir.value.copy(dir);
    domeMat.uniforms.sunAmt.value = (1 - night) * (1 - rainAmt * 0.8);
    const sunCol = C('#fff3dc').lerp(C('#ff9a5a'), dusk);
    domeMat.uniforms.sunCol.value.copy(sunCol);
    sun.color.copy(night > 0.5 ? C('#8fa0ff') : sunCol);
    // Moonlight is a touch stronger than the glow needs, so buildings keep their shape at night
    // By day the sun does more of the work than the sky light: clearer shadows, more contrast
    sun.intensity = night > 0.5 ? 0.72 : (0.6 + day * 2.5) * (1 - rainAmt * 0.45);
    // (in his house at night the lamps light him, not the moon outside: docs/spawn-plan.md Phase 4)
    const fill = power.fill || (indoors && night > 0.5 ? LAMPLIT : 0);
    hemi.intensity = 0.5 + day * 0.32 + st.flash * 0.9 + fill;
    hemi.color.copy(C('#5a4a9a').lerp(C('#bcd4ff'), day));
    hemi.groundColor.copy(C('#1a1236').lerp(C('#3a5a3a'), day));
    if (fill) {
      hemi.color.lerp(FILL, 0.75);
      hemi.groundColor.lerp(FILL, 0.3);
    }
    starMat.opacity = night * (1 - rainAmt);

    // Weather
    if (weatherMode === 'auto') {
      nextFlip -= dt;
      if (nextFlip <= 0) {
        rainTarget = rainTarget ? 0 : 1;
        nextFlip = rainTarget ? 40 + rand() * 40 : 90 + rand() * 120;
      }
    } else rainTarget = weatherMode === 'rain' ? 1 : 0;
    rainAmt += (rainTarget - rainAmt) * Math.min(1, dt * 0.35);
    rainMat.uniforms.time.value = t;
    // (under a roof, Degen's house: none is drawn; it goes on falling outside, and the sound says so)
    rainMat.uniforms.amount.value = indoors ? 0 : rainAmt;
    rainMat.uniforms.origin.value.set(focus.x, 0, focus.z);
    rain.visible = !indoors && rainAmt > 0.01;

    // Lighter by day so they never sit over the city like fog
    const cloudOpacity = 0.18 + day * 0.1 + rainAmt * 0.3;
    cloudMat.color.copy(C('#5a4a8a').lerp(C('#ffffff'), day)).lerp(C('#8a8aa0'), rainAmt * 0.6);
    for (const c of clouds) {
      const m = c.s.material;
      m.color.copy(cloudMat.color);
      m.opacity = cloudOpacity * smooth(14, 34, c.s.position.distanceTo(eye));
      c.s.position.x += c.v * dt * (1 + rainAmt);
      if (c.s.position.x > CENTER.x + 90) c.s.position.x = CENTER.x - 90;
    }

    // (`thunder`: the rumble's gain when one is due this frame, else 0)
    return { day, night, dusk, rain: rainAmt, hour: h, thunder: st.rumble };
  }

  /** What moves (kit.ts `isMoving()`): found again every so often and whenever the fixed map is drawn */
  const movingRoots: THREE.Object3D[] = [];
  const findMoving = (o: THREE.Object3D) => {
    for (const c of o.children) {
      if (isMoving(c)) movingRoots.push(c);
      else findMoving(c);
    }
  };
  /** Shown, all the way up to the scene */
  const shown = (o: THREE.Object3D | null) => {
    for (; o; o = o.parent) {
      if (!o.visible) return false;
      if (o === scene) return true;
    }
    return false;
  };
  /** The moving map is drawn from this: its children only lent to it for the pass (never parented here) */
  const moversRoot = new THREE.Group();
  const lent: THREE.Object3D[] = [];
  const hidden: boolean[] = [];
  let frames = 0;
  let found = -Infinity;

  return {
    update,
    /** Shadows on (walking, on the ground) or off (the City view, up in an aircraft); they ease in and out */
    /** The camera is under a roof (Degen's house, home.ts): the rain isn't drawn */
    setIndoors(on: boolean) {
      indoors = on;
    },
    setShadows(on: boolean) {
      shadowsWanted = on && !!opts.shadows;
    },
    /** Something fixed changed (built as you go): the fixed map is drawn again */
    invalidateShadows() {
      fixed.drawn = false;
    },
    /**
     * Draw the shadow maps (post.ts, once a frame): the fixed map when it's due, with everything that moves left out
     * of it, and the moving map every frame with only what moves in it. Nothing while there are no shadows.
     */
    drawShadows(draw: DrawShadows, root: THREE.Scene, camera: THREE.Camera) {
      if (!opts.shadows) return;
      // Both maps made (and cleared: drawn from nothing) before anything samples them, so every material
      // finds a shadow map in its slots even in the City view, where neither is drawn
      if (!sun.shadow.map || !movers.shadow.map) draw([sun, movers], moversRoot, camera);
      if (shadowAmt <= 0) return;
      frames++;
      if (fixedDue || frames - found > 15) {
        movingRoots.length = 0;
        findMoving(root);
        found = frames;
      }
      if (fixedDue) {
        fixedDue = false;
        hidden.length = 0;
        for (const o of movingRoots) {
          hidden.push(o.visible);
          o.visible = false;
        }
        draw([sun], root, camera);
        movingRoots.forEach((o, i) => (o.visible = hidden[i]));
      }
      lent.length = 0;
      for (const o of movingRoots) if (shown(o)) lent.push(o);
      moversRoot.children = lent;
      draw([movers], moversRoot, camera);
      moversRoot.children = [];
    },
    /**
     * Where the shadow box is this frame (after `update()`), into `out`: only what's in it can cast a shadow, so
     * the crowds and the traffic leave the rest out of the moving map. False while there are no shadows.
     */
    shadowFrustum(out: THREE.Frustum) {
      if (!opts.shadows || shadowAmt <= 0) return false;
      movers.updateMatrixWorld();
      movers.target.updateMatrixWorld();
      movers.shadow.updateMatrices(movers);
      out.copy(movers.shadow.getFrustum());
      return true;
    },
    setTime(m: TimeMode) {
      timeMode = m;
    },
    setWeather(m: WeatherMode) {
      weatherMode = m;
      if (m === 'auto') nextFlip = 60 + rand() * 60;
    },
    /** Straight to the set time and weather, without the glide (a film's cut: director.ts) */
    snap() {
      if (timeMode !== 'live') hourSmooth = PRESET[timeMode];
      if (weatherMode !== 'auto') rainAmt = rainTarget = weatherMode === 'rain' ? 1 : 0;
    },
    get time() {
      return timeMode;
    },
    get weather() {
      return weatherMode;
    },
  };
}
