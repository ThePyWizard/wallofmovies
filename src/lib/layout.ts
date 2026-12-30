// Pure geometry: decides where every poster goes. No drawing, so it can be tested on its own.
export type Rect = { x: number; y: number; w: number; h: number };
export type Format = 'story' | 'post';

export const SIZES: Record<Format, { W: number; H: number; top: number; bottom: number }> = {
  story: { W: 1080, H: 1920, top: 250, bottom: 320 }, // Instagram's own buttons cover these edges
  post: { W: 1080, H: 1350, top: 84, bottom: 72 },
};
export const EDGE = 96, FOOT = 28;
const TITLE = 190;

/** The room every template shares: a title at the top, a credit line at the bottom, and the space between. */
export function room(format: Format) {
  const { W, H, top, bottom } = SIZES[format], w = W - 2 * EDGE;
  const title = { x: EDGE, y: top, w, h: TITLE }, foot = { x: EDGE, y: H - bottom - FOOT, w, h: FOOT }, y = title.y + TITLE + 44;
  return { W, H, title, foot, area: { x: EDGE, y, w, h: foot.y - 56 - y } };
}

/** The largest posters that fit a box in even rows. `gap` is a share of a poster's width. */
export function grid(n: number, box: Rect, gap: number): Rect[] {
  let s = 0, cols = 1;
  for (let k = 1; k <= n; k++) {
    const rows = Math.ceil(n / k), fit = Math.min(box.w / (k + (k - 1) * gap), box.h / (rows * 1.5 + (rows - 1) * gap));
    if (fit > s) { s = fit; cols = k; }
  }
  const rows = Math.ceil(n / cols), g = s * gap, tall = rows * s * 1.5 + (rows - 1) * g, out: Rect[] = [];
  // spread movies over the rows so the last one is never nearly empty
  for (let r = 0; r < rows; r++) {
    const count = Math.ceil(((r + 1) * n) / rows) - Math.ceil((r * n) / rows), x = box.x + (box.w - count * s - (count - 1) * g) / 2;
    for (let c = 0; c < count; c++) out.push({ x: x + c * (s + g), y: box.y + (box.h - tall) / 2 + r * (s * 1.5 + g), w: s, h: s * 1.5 });
  }
  return out;
}
export const hang = (n: number, format: Format) => grid(n, room(format).area, n > 80 ? 0.12 : n > 30 ? 0.16 : 0.22);

/** Twelve months, every poster the same size, so a busy month looks busy. */
export function year(months: number[], format: Format) {
  const { area } = room(format), across = format === 'story' ? 3 : 4, down = 12 / across, gx = 36, gy = 30, label = 46;
  const w = (area.w - gx * (across - 1)) / across, h = (area.h - gy * (down - 1)) / down;
  const count = Array<number>(12).fill(0), most = Math.max(...months.map((m) => ++count[m]));
  let s = 0, cols = 1;
  for (let k = 1; k <= Math.max(3, most); k++) { const fit = Math.min(w / (k + (k - 1) * 0.1), (h - label) / (Math.ceil(most / k) * 1.6 - 0.1)); if (fit > s) { s = fit; cols = k; } }
  const cells = Array.from({ length: 12 }, (_, i) => ({ x: area.x + (i % across) * (w + gx), y: area.y + Math.floor(i / across) * (h + gy), w, h, count: count[i] }));
  const seen = Array<number>(12).fill(0);
  return { cells, items: months.map((m) => { const k = seen[m]++; return { x: cells[m].x + (k % cols) * s * 1.1, y: cells[m].y + label + Math.floor(k / cols) * s * 1.6, w: s, h: s * 1.5 }; }) };
}

/** Spines on shelves. Some movies (`face`) are turned to show their poster. */
export function shelf(widths: number[], face: boolean[], format: Format) {
  const { area } = room(format);
  for (let u = Math.min(430, area.h); ; u *= 0.985) {
    const rows: { i: number; x: number; w: number }[][] = [[]], gap = u * 0.012;
    let x = 0;
    widths.forEach((k, i) => {
      const w = face[i] ? u / 1.5 : u * k, side = face[i] ? u * 0.03 : 0;
      if (x && x + w + 2 * side > area.w) { rows.push([]); x = 0; }
      rows.at(-1)!.push({ i, x: x + side, w }); x += w + 2 * side + gap;
    });
    const step = u * 1.2, tall = rows.length * step;
    if (tall > area.h && u > 8) continue;
    const y0 = area.y + (area.h - tall) / 2 + u * 0.2, boards: number[] = [], items: Rect[] = [];
    rows.forEach((r, j) => { const y = y0 + j * step; boards.push(y + u); for (const o of r) items[o.i] = { x: area.x + o.x, y, w: o.w, h: u }; });
    return { u, boards, items };
  }
}

/** A loose pile that still leaves some of every poster showing. */
export function pile(n: number, format: Format) {
  const { area: a } = room(format), w = Math.min(430, a.h / 1.9, Math.sqrt((a.w * a.h * (n < 6 ? 1 : 1.7)) / n / 1.5)), h = w * 1.5, spread = Math.min(1, 0.25 + n / 9);
  return Array.from({ length: n }, (_, i) => {
    // an even scatter that never clumps, unlike true randomness
    const u = n === 1 ? 0.5 : (0.5 + (i + 1) * 0.7548776662) % 1, v = n === 1 ? 0.5 : (0.5 + (i + 1) * 0.5698402909) % 1, tilt = n === 1 ? -0.04 : (((i * 0.618034 + 0.3) % 1) - 0.5) * 0.44;
    return { x: a.x + (a.w - w) * (0.5 + (u - 0.5) * spread), y: a.y + (a.h - h) * (0.5 + (v - 0.5) * spread), w, h, r: tilt };
  });
}

/** Moving columns of posters: enough of them that every movie gets a place on screen. */
export function strips(n: number, format: Format) {
  const { W, H } = SIZES[format], reach = W * 1.32;
  let k = 3, w = 0, step = 0;
  for (; k <= 20; k++) { w = reach / (k + (k - 1) * 0.06); step = w * 1.56; if (k * Math.floor((H * 0.6) / step) >= n) break; }
  k = Math.min(k, 20);
  return { k, w, h: w * 1.5, gap: w * 0.06, step, x: (W - reach) / 2, stride: k % n === 0 ? k + 1 : k };
}

/** Which movies get their own moment when there are too many to show one at a time. */
export const some = (n: number, max: number) => (n <= max ? [...Array(n).keys()] : Array.from({ length: max }, (_, i) => Math.round((i * (n - 1)) / (max - 1))));
