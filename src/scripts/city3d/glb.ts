/*
 * A small reader for the project's own .glb models (docs/model-plan.md
 * Phase 2): the meshes with their places, the first skin's joints and the
 * pictures as textures, from a file packed with meshopt and WebP. three's
 * own GLTFLoader reads everything a glTF can hold, and what it imports for
 * that (physical materials, lights, animation tracks) lands in the city's
 * start, about 3 KB: this reads only what those files have.
 */
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

interface View {
  byteOffset?: number;
  byteLength: number;
  byteStride?: number;
  extensions?: { EXT_meshopt_compression?: { byteOffset?: number; byteLength: number; byteStride: number; count: number; mode: string; filter?: string } };
}
interface Node {
  name?: string;
  mesh?: number;
  skin?: number;
  children?: number[];
  translation?: number[];
  rotation?: number[];
  scale?: number[];
}
interface Gltf {
  nodes: Node[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number; material: number }[] }[];
  materials: { pbrMetallicRoughness?: { baseColorTexture?: { index: number } }; normalTexture?: { index: number } }[];
  textures: { extensions: { EXT_texture_webp: { source: number } } }[];
  images: { bufferView: number }[];
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string; normalized?: boolean }[];
  bufferViews: View[];
  skins?: { joints: number[]; inverseBindMatrices: number }[];
}
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array } as const;
const SIZES: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
/** glTF's names for a point's attributes, as three has them */
const NAMES: Record<string, string> = { POSITION: 'position', NORMAL: 'normal', COLOR_0: 'color', TANGENT: 'tangent', TEXCOORD_0: 'uv', TEXCOORD_1: 'uv1', JOINTS_0: 'skinIndex', WEIGHTS_0: 'skinWeight' };

export interface GlbPart {
  name: string;
  geo: THREE.BufferGeometry;
  /** Where its node stands (what unpacks its small whole-number positions) */
  matrix: THREE.Matrix4;
  material: number;
}
export interface Glb {
  parts: GlbPart[];
  /** The first skin's joints: names, each one's parent among them (-1: none), the inverse of where each was bound */
  joints: { name: string; parent: number; inverse: THREE.Matrix4 }[];
  /** A material's picture, `size` across at most (made each time it's asked for: ask once) */
  map(material: number, which: 'color' | 'normal', size?: number): Promise<THREE.Texture | null>;
}

/** Read a .glb's bytes */
export async function readGlb(file: ArrayBuffer): Promise<Glb> {
  await MeshoptDecoder.ready;
  const head = new DataView(file);
  if (head.getUint32(0, true) !== 0x46546c67) throw new Error('not a .glb');
  const jsonLength = head.getUint32(12, true);
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 20, jsonLength))) as Gltf;
  const bin = new Uint8Array(file, 28 + jsonLength);
  const views = new Map<number, Uint8Array>();
  const view = (i: number) => {
    let out = views.get(i);
    if (!out) {
      const v = j.bufferViews[i];
      const packed = v.extensions?.EXT_meshopt_compression;
      if (packed) {
        const at = packed.byteOffset ?? 0;
        out = new Uint8Array(packed.count * packed.byteStride);
        MeshoptDecoder.decodeGltfBuffer(out, packed.count, packed.byteStride, bin.subarray(at, at + packed.byteLength), packed.mode, packed.filter);
      } else out = bin.slice(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
      views.set(i, out);
    }
    return out;
  };
  /** An accessor as an attribute of its own (its numbers taken out from between its neighbours') */
  const read = (i: number) => {
    const a = j.accessors[i];
    const Type = TYPES[a.componentType as keyof typeof TYPES];
    const size = SIZES[a.type];
    const bytes = view(a.bufferView);
    const v = j.bufferViews[a.bufferView];
    const step = (v.byteStride ?? size * Type.BYTES_PER_ELEMENT) / Type.BYTES_PER_ELEMENT;
    const from = new Type(bytes.buffer as ArrayBuffer, bytes.byteOffset + (a.byteOffset ?? 0), (a.count - 1) * step + size);
    const out = new Type(a.count * size);
    for (let n = 0; n < a.count; n++) for (let c = 0; c < size; c++) out[n * size + c] = from[n * step + c];
    return new THREE.BufferAttribute(out, size, a.normalized);
  };
  const up = new Map<number, number>();
  j.nodes.forEach((n, i) => n.children?.forEach((c) => up.set(c, i)));
  const placed = (i: number): THREE.Matrix4 => {
    const n = j.nodes[i];
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...(n.translation ?? [0, 0, 0])), new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new THREE.Vector3(...(n.scale ?? [1, 1, 1])));
    return up.has(i) ? m.premultiply(placed(up.get(i)!)) : m;
  };
  const parts: GlbPart[] = [];
  j.nodes.forEach((n, i) => {
    if (n.mesh === undefined) return;
    const p = j.meshes[n.mesh].primitives[0];
    const geo = new THREE.BufferGeometry();
    geo.setIndex(read(p.indices));
    for (const [k, a] of Object.entries(p.attributes)) if (NAMES[k]) geo.setAttribute(NAMES[k], read(a));
    parts.push({ name: n.name ?? '', geo, matrix: placed(i), material: p.material });
  });
  const skin = j.skins?.[0];
  const inverses = skin && read(skin.inverseBindMatrices);
  return {
    parts,
    joints: (skin?.joints ?? []).map((n, i) => ({ name: j.nodes[n].name ?? '', parent: skin!.joints.indexOf(up.get(n) ?? -1), inverse: new THREE.Matrix4().fromArray(inverses!.array, i * 16) })),
    async map(material, which, size) {
      const m = j.materials[material];
      const t = which === 'color' ? m.pbrMetallicRoughness?.baseColorTexture : m.normalTexture;
      if (!t) return null;
      const bytes = view(j.images[j.textures[t.index].extensions.EXT_texture_webp.source].bufferView);
      const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'image/webp' });
      let pic = await createImageBitmap(blob, { colorSpaceConversion: 'none' });
      if (size && pic.width > size) {
        const small = await createImageBitmap(pic, { resizeWidth: size, resizeHeight: Math.round((pic.height * size) / pic.width), resizeQuality: 'high' });
        pic.close();
        pic = small;
      }
      const tex = new THREE.Texture(pic);
      tex.flipY = false;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      if (which === 'color') tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      return tex;
    },
  };
}
