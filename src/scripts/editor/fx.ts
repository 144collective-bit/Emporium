/*
 * The editor's effects drawn (docs/editor-plan.md Phase 3): one pass of one WebGL shader over a clip's picture, laid
 * out in the frame first, giving back a picture the size of the frame to put down like any other. A clip with no look
 * and no action join never comes here. Its numbers are effects.ts's; the same frame always comes out the same.
 */
import { LOOK_KEYS, NO_LOOK, STILL_MOVE, TEAR, type Look, type Move } from './effects';

const VERT = `
attribute vec2 p; varying vec2 v;
void main() { v = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAG = `
precision highp float;
varying vec2 v;
uniform sampler2D t;
uniform vec2 size, move;
uniform float side, frame, tear, scale, blur, zoom, glitch, turn;
uniform float ${LOOK_KEYS.join(', ')};
float rnd(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// the picture at a point; past its edge it's turned back on itself where a zoom or a tear would show one, else clear
vec4 at(vec2 p) {
  if (scale < 0.999 || glitch > 0.0) p = 1.0 - abs(1.0 - mod(p, 2.0));
  vec2 i = step(vec2(0.0), p) * step(p, vec2(1.0));
  return texture2D(t, p) * i.x * i.y;
}
vec4 pic(vec2 p) {
  float s = (split * 0.012 + glitch * 0.03) * side / size.x;
  if (s == 0.0) return at(p);
  vec4 a = at(p - vec2(s, 0.0)), b = at(p), c = at(p + vec2(s, 0.0));
  return vec4(a.r, b.g, c.b, max(a.a, max(b.a, c.a)));
}
void main() {
  vec2 p = v;
  if (glitch > 0.0) {
    float band = floor(v.y * mix(8.0, 26.0, rnd(vec2(tear, 1.0))));
    if (rnd(vec2(band, tear)) < glitch * 0.75) p.x += (rnd(vec2(band, tear + 7.0)) - 0.5) * 0.4 * glitch;
  }
  vec2 d = (p - 0.5 - move) * size;
  float cs = cos(turn), sn = sin(turn);
  p = vec2(d.x * cs + d.y * sn, d.y * cs - d.x * sn) / size / scale + 0.5;
  float j = rnd(gl_FragCoord.xy + 0.5);
  vec4 c = vec4(0.0);
  if (blur > 0.002 || zoom > 0.002) {
    for (int i = 0; i < 24; i++) {
      float k = (float(i) + j) / 24.0 - 0.5;
      c += pic(p + vec2(blur * k, 0.0) + (p - 0.5) * zoom * k);
    }
    c /= 24.0;
  } else c = pic(p);
  if (glow > 0.0) {
    vec3 g = vec3(0.0);
    for (int i = 0; i < 40; i++) {
      float r = sqrt((float(i) + 0.5) / 40.0), n = float(i) * 2.39996 + j * 0.9;
      vec4 s = at(p + vec2(cos(n), sin(n)) * r * 0.05 * side / size);
      g += s.rgb * smoothstep(0.35, 0.95, max(s.r, max(s.g, s.b))) * (1.15 - r);
    }
    g *= glow * 2.4 / 40.0;
    // (screened on, so what's bright already never burns out)
    c.rgb = c.rgb + g * (1.0 - c.rgb);
    c.a = max(c.a, min(1.0, max(c.r, max(c.g, c.b))));
  }
  float a = max(c.a, 0.0001);
  vec3 o = c.rgb / a;
  o *= 1.0 + bright * (bright > 0.0 ? 0.6 : 0.75);
  o = (o - 0.5) * (1.0 + contrast * (contrast > 0.0 ? 0.8 : 0.6)) + 0.5;
  float l = dot(o, vec3(0.299, 0.587, 0.114));
  o = mix(vec3(l), o, 1.0 + colour * (colour > 0.0 ? 0.8 : 1.0));
  o = mix(o, o * vec3(1.16, 0.93, 0.74) + vec3(0.10, 0.025, 0.06) * (1.0 - l), sunset);
  float line = max(3.0, floor(side / 240.0 + 0.5));
  o *= 1.0 - scan * 0.4 * (0.5 + 0.5 * cos(v.y * size.y / line * 6.28319));
  o += (rnd(floor(v * size / (side / 720.0)) + fract(frame * 0.618) * 517.0) - 0.5) * grain * 0.28;
  o *= 1.0 - vignette * 0.9 * smoothstep(0.4, 1.05, length(v - 0.5) * 1.414);
  gl_FragColor = vec4(clamp(o, 0.0, 1.0) * c.a, c.a);
}`;

interface Kit {
  gl: WebGLRenderingContext;
  flat: CanvasRenderingContext2D;
  at: Record<string, WebGLUniformLocation | null>;
}
let kit: Kit | null = null;
let cant = false;

function build(): Kit | null {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: true });
  const flat = document.createElement('canvas').getContext('2d');
  if (!gl || !flat) return null;
  const prog = gl.createProgram()!;
  for (const [kind, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(kind)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.error('[editor] effects', gl.getAttachedShaders(prog)?.map((s) => gl.getShaderInfoLog(s)).join('\n'));
    return null;
  }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const names = ['size', 'move', 'side', 'frame', 'tear', 'scale', 'blur', 'zoom', 'glitch', 'turn', ...LOOK_KEYS];
  return { gl, flat, at: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(prog, n)])) };
}

/** Can this browser draw them? (without, looks are left off and joins only move) */
export const canFx = () => {
  // (one lost with the graphics card's memory is made again)
  if (kit?.gl.isContextLost()) kit = null;
  if (!kit && !cant) cant = !(kit = build());
  return !cant;
};

/**
 * A picture with its look and its move, for a frame this size. `lay` draws it, unmoved, where it goes. The canvas given
 * back is used again next time: put it down before asking for another. (null: this browser can't)
 */
export function fxPic(w: number, h: number, f: number, look: Look | null, move: Move | null, lay: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement | null {
  if (!canFx() || !kit) return null;
  const { gl, flat, at } = kit;
  const canvas = gl.canvas as HTMLCanvasElement;
  for (const c of [canvas, flat.canvas])
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
  flat.clearRect(0, 0, w, h);
  flat.imageSmoothingQuality = 'high';
  lay(flat);
  gl.viewport(0, 0, w, h);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, flat.canvas);
  const m = move ?? STILL_MOVE;
  const l = look ?? NO_LOOK;
  gl.uniform2f(at.size, w, h);
  gl.uniform2f(at.move, m.x, m.y);
  const set = { side: Math.min(w, h), frame: f, tear: Math.floor(f / TEAR), scale: m.scale, blur: m.blur, zoom: m.zoom, glitch: m.glitch, turn: m.turn, ...l };
  for (const [k, v] of Object.entries(set)) gl.uniform1f(at[k], v);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return canvas;
}
