/*
 * The kart park's lettering helpers, shared by the place drawn at the boot (kartpark3d.ts: the screen, the boards) and
 * whatever else letters a board there. The grounds' sign atlas and its quads are kartatlas.ts's, in their own chunk.
 */

/** Chequered bands along the top and bottom of a board */
export function chequerBands(c: CanvasRenderingContext2D, w: number, h: number, size: number) {
  for (let x = 0; x < w; x += size) {
    c.fillStyle = (x / size) % 2 ? '#e8e6f0' : '#1a1830';
    c.fillRect(x, 0, size, size * 0.6);
    c.fillStyle = (x / size) % 2 ? '#1a1830' : '#e8e6f0';
    c.fillRect(x, h - size * 0.6, size, size * 0.6);
  }
}

/** Glowing lettering with a white core */
export function glowText(c: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, blur: number) {
  c.shadowColor = color;
  c.shadowBlur = blur;
  c.fillStyle = color;
  c.fillText(text, x, y);
  c.shadowBlur = 0;
  c.fillStyle = '#ffffff';
  c.globalAlpha = 0.7;
  c.fillText(text, x, y);
  c.globalAlpha = 1;
}
export const spacing = (c: CanvasRenderingContext2D, px: number) => ((c as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px}px`);
