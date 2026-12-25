/*
 * An editor's project as one file (docs/editor-plan.md): the cut and its media whole, so it opens on another device or
 * preview. Its mark, the header's length, the header (JSON: the cut, and each file's id, type and size), then the files
 * end to end. DOM-free (a Blob is only bytes), tested in tests/cut.test.ts.
 */
import { cleanCut, type Cut } from './cut';

const MARK = 'S7CUT001';
/** A header past this isn't one of ours */
const HEAD_MAX = 4e6;
export const PROJECT_EXT = '.s7cut';

export function packProject(cut: Cut, files: ReadonlyMap<string, Blob>): Blob {
  const used = cut.media.filter((m) => files.has(m.id));
  const head = new TextEncoder().encode(JSON.stringify({ cut, files: used.map((m) => ({ id: m.id, type: files.get(m.id)!.type, size: files.get(m.id)!.size })) }));
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, head.length);
  return new Blob([MARK, len, head, ...used.map((m) => files.get(m.id)!)], { type: 'application/octet-stream' });
}

/** Read back (null: not a project, or cut short). A file missing from it takes its clips with it */
export async function openProject(b: Blob): Promise<{ cut: Cut; files: Map<string, Blob> } | null> {
  try {
    if ((await b.slice(0, 8).text()) !== MARK) return null;
    const n = new DataView(await b.slice(8, 12).arrayBuffer()).getUint32(0);
    if (n > HEAD_MAX || 12 + n > b.size) return null;
    const head = JSON.parse(await b.slice(12, 12 + n).text()) as { cut?: unknown; files?: unknown };
    if (!Array.isArray(head.files)) return null;
    const files = new Map<string, Blob>();
    let at = 12 + n;
    for (const f of head.files as { id?: unknown; type?: unknown; size?: unknown }[]) {
      if (typeof f?.id !== 'string' || typeof f.size !== 'number' || !Number.isInteger(f.size) || f.size < 0 || at + f.size > b.size) return null;
      files.set(f.id, b.slice(at, at + f.size, typeof f.type === 'string' ? f.type : ''));
      at += f.size;
    }
    const raw = head.cut as Cut | undefined;
    const cut = cleanCut(raw && Array.isArray(raw.media) ? { ...raw, media: raw.media.filter((m) => files.has(m?.id)) } : raw);
    return cut && { cut, files };
  } catch {
    return null;
  }
}

/** A file's name made safe from the cut's */
export const fileName = (name: string, tail: string) => `${name.replace(/[^\w -]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'my-cut'}${tail}`;
