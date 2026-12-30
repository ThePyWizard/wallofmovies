// Pure geometry: decides where every poster goes. No drawing, so it can be tested on its own.
export type Rect = { x: number; y: number; w: number; h: number };
export type Scene = { W: number; H: number; items: Rect[]; title: Rect; foot: Rect };
export type Format = 'story' | 'post';

export const SIZES: Record<Format, { W: number; H: number; top: number; bottom: number }> = {
  story: { W: 1080, H: 1920, top: 250, bottom: 320 }, // Instagram's own buttons cover these edges
  post: { W: 1080, H: 1350, top: 84, bottom: 72 },
};
const EDGE = 96, TITLE = 190, FOOT = 28;

/** Posters hung in even rows, as large as they can be, with room between them for the glow. */
export function hang(n: number, format: Format): Scene {
  const { W, H, top, bottom } = SIZES[format], w = W - 2 * EDGE;
  const title = { x: EDGE, y: top, w, h: TITLE }, foot = { x: EDGE, y: H - bottom - FOOT, w, h: FOOT };
  const y0 = title.y + title.h + 44, h = foot.y - 56 - y0, gap = n > 80 ? 0.12 : n > 30 ? 0.16 : 0.22;
  let s = 0, cols = 1;
  for (let k = 1; k <= n; k++) {
    const rows = Math.ceil(n / k), fit = Math.min(w / (k + (k - 1) * gap), h / (rows * 1.5 + (rows - 1) * gap));
    if (fit > s) { s = fit; cols = k; }
  }
  const rows = Math.ceil(n / cols), g = s * gap, tall = rows * s * 1.5 + (rows - 1) * g, items: Rect[] = [];
  // spread movies over the rows so the last one is never nearly empty
  for (let r = 0, i = 0; r < rows; r++) {
    const count = Math.ceil(((r + 1) * n) / rows) - Math.ceil((r * n) / rows), x = (W - count * s - (count - 1) * g) / 2;
    for (let c = 0; c < count; c++, i++) items.push({ x: x + c * (s + g), y: y0 + (h - tall) / 2 + r * (s * 1.5 + g), w: s, h: s * 1.5 });
  }
  return { W, H, items, title, foot };
}
