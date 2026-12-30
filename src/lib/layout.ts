// Pure geometry: decides where every poster goes. No drawing, so it can be tested on its own.
export type Rect = { x: number; y: number; w: number; h: number };
export type Item = Rect & { i: number; r: number };
export type Scene = { W: number; H: number; items: Item[]; patches: Rect[]; title: Rect; labels: { text: string; x: number; y: number; w: number }[]; ground?: Rect };
export type Format = 'story' | 'post';
export type Style = 'mural' | 'wallpaper' | 'skyline';

export const SIZES: Record<Format, { W: number; H: number; top: number; bottom: number }> = {
  story: { W: 1080, H: 1920, top: 220, bottom: 300 }, // Instagram's own buttons cover these edges
  post: { W: 1080, H: 1350, top: 0, bottom: 0 },
};

type Grid = { k: number; r: number; a: number; b: number; ty: number; sizes: number[]; left: number };

function pack(g: Grid, seed: number) {
  const { k, r, a, b, ty, sizes } = g, used = new Uint8Array(k * r);
  const free = (x: number, y: number, w: number, h: number) => {
    if (x + w > k || y + h > r) return false;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (used[j * k + i]) return false;
    return true;
  };
  const take = (x: number, y: number, w: number, h: number) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) used[j * k + i] = 1; };
  take(0, ty, a, b);
  const at: { x: number; y: number; s: number }[] = [];
  const big = sizes.map((s, i) => ({ s, i })).filter((o) => o.s > 1).sort((p, q) => q.s - p.s);
  for (let n = 0; n < big.length; n++) {
    const { s, i } = big[n], cells = k * r, start = seed ? Math.floor(((n * 0.618 + seed * 0.27) % 1) * cells) : 0;
    let ok = false;
    for (let c = 0; c < cells && !ok; c++) {
      const p = (start + c) % cells, x = p % k, y = (p / k) | 0;
      if (free(x, y, s, s)) { take(x, y, s, s); at[i] = { x, y, s }; ok = true; }
    }
    if (!ok) return null;
  }
  let c = 0;
  const next = () => { while (c < k * r && used[c]) c++; return c < k * r ? c++ : -1; };
  for (let i = 0; i < sizes.length; i++) if (sizes[i] === 1) { const p = next(); if (p < 0) return null; at[i] = { x: p % k, y: (p / k) | 0, s: 1 }; }
  const holes: number[] = [];
  for (let p; (p = next()) >= 0; ) holes.push(p);
  return { at, holes };
}

/** Posters edge to edge. `weight` is 1 to 3; heavier posters take more wall. */
export function mural(weights: number[], format: Format): Scene {
  const least = Math.min(...weights), weight = weights.map((w) => w - least + 1); // only differences matter
  const { W, H, top, bottom } = SIZES[format], n = weight.length, need = weight.reduce((s, w) => s + w * w, 0);
  const options: (Grid & { score: number })[] = [];
  const hop = [7, 5, 3, 11, 13, 1].find((h) => n % h !== 0) ?? 1; // spreads the bigger posters out
  const most = Math.max(4, Math.ceil(Math.sqrt(need * 2)) + 3);
  for (let k = 2; k <= most; k++) {
    const cw = W / k;
    for (let r = Math.max(2, Math.ceil(H / (cw * 1.78))); r <= Math.floor(H / (cw * 1.22)); r++) {
      if (k * r < need + 1 || k * r > need * 2.2 + 24) continue;
      const ch = H / r;
      for (let a = Math.max(1, Math.ceil(k * 0.45)); a <= k; a++) for (let b = 1; b <= Math.ceil(r * 0.4); b++) {
        const share = (a * b) / (k * r);
        if (share < 0.1 || share > 0.36 || k * r - a * b < need) continue;
        // sit the title where Instagram will not cover it
        const seen = (y: number) => Math.min((y + b) * ch, H - bottom) - Math.max(y * ch, top);
        let best = 0;
        for (let y = 1; y + b <= r; y++) if (seen(y) > seen(best) + 1) best = y;
        for (const ty of new Set([best, 0, r - b])) {
        const see = seen(ty);
        if (see < 190 || a * cw < 400) continue;
        const sizes = [...weight], cap = Math.min(k, r);
        let left = k * r - a * b - need;
        // grow the posters people made bigger first, so they stay the biggest
        weight.forEach((w, i) => { while (w > 1 && sizes[i] < cap && left >= sizes[i] * 2 + 1) { left -= sizes[i] * 2 + 1; sizes[i]++; } });
        for (let size = 1, stuck = false; left >= 3 && !stuck; size++) {
          stuck = size > cap;
          for (let j = 0; j < n && left >= size * 2 + 1; j++) { const i = (j * hop + 3) % n; if (sizes[i] === size && size < cap) { sizes[i]++; left -= size * 2 + 1; } }
        }
        if (weight.some((w, i) => w > 1 && sizes.some((s, j) => weight[j] < w && s >= sizes[i]))) continue;
        options.push({ k, r, a, b, ty, sizes, left, score: Math.abs(ch / cw - 1.5) * 1.3 + (left / (k * r)) * 5 + Math.abs(share - 0.19) * 1.6 + (1 - see / (b * ch)) * 0.5 });
        }
      }
    }
  }
  options.sort((p, q) => p.score - q.score);
  for (const g of options.slice(0, 400)) for (const seed of [1, 2, 3, 0]) {
    const p = pack(g, seed);
    if (!p) continue;
    const X = (x: number) => Math.round((x * W) / g.k), Y = (y: number) => Math.round((y * H) / g.r);
    const rect = (x: number, y: number, w: number, h: number): Rect => ({ x: X(x), y: Y(y), w: X(x + w) - X(x), h: Y(y + h) - Y(y) });
    const t = rect(0, g.ty, g.a, g.b), y0 = Math.max(t.y, top), y1 = Math.min(t.y + t.h, H - bottom);
    return { W, H, patches: p.holes.map((c) => rect(c % g.k, (c / g.k) | 0, 1, 1)), title: { ...t, y: y0, h: y1 - y0 }, labels: [], items: p.at.map((o, i) => ({ i, r: 0, ...rect(o.x, o.y, o.s, o.s) })) };
  }
  return wallpaper(n, format);
}

/** A tilted, repeating pattern with the title pasted over the middle. */
export function wallpaper(n: number, format: Format): Scene {
  const { W, H } = SIZES[format], r = -0.16, sin = Math.sin(r), cos = Math.cos(r);
  const th = format === 'story' ? 470 : 400, title = { x: 120, y: (H - th) / 2, w: W - 240, h: th };
  for (let w = Math.min(360, Math.sqrt((W * H) / n / 1.5)); ; w *= 0.96) {
    const g = w * 0.07, h = w * 1.5, cells: Rect[] = [], reach = Math.ceil(Math.hypot(W, H) / 2 / w) + 2;
    for (let a = -reach; a <= reach; a++) for (let b = -reach; b <= reach; b++) {
      const u = a * (w + g), v = (b + (a & 1 ? 0.5 : 0)) * (h + g), x = W / 2 + u * cos - v * sin, y = H / 2 + u * sin + v * cos;
      if (x > -w && x < W + w && y > -h && y < H + h) cells.push({ x, y, w, h });
    }
    const inside = (c: Rect, m: number) => c.x > m && c.x < W - m && c.y > m && c.y < H - m;
    const hidden = (c: Rect) => c.x > title.x - w * 0.1 && c.x < title.x + title.w + w * 0.1 && c.y > title.y - h * 0.1 && c.y < title.y + title.h + h * 0.1;
    // every movie must land on a spot people can see before any repeats
    const rank = (c: Rect) => (hidden(c) ? 2 : inside(c, w * 0.3) ? 0 : 1);
    cells.sort((p, q) => rank(p) - rank(q) || p.y - q.y || p.x - q.x);
    if (cells.filter((c) => rank(c) === 0).length < n && w > 20) continue;
    return { W, H, title, patches: [], labels: [], items: cells.map((c, j) => ({ i: j % n, r, x: c.x - w / 2, y: c.y - h / 2, w, h })) };
  }
}

/** One tower of posters for each release month. */
export function skyline(months: number[], format: Format): Scene {
  const { W, H, top, bottom } = SIZES[format];
  let a = Math.min(...months), b = Math.max(...months);
  while (b - a < 3) { if (b < 11) b++; else a--; }
  const cols = b - a + 1, w = W / cols, h = w * 1.5, count = Array<number>(cols).fill(0), ground = { x: 0, y: H - bottom - 90, w: W, h: bottom + 90 };
  const title = { x: 0, y: top, w: W, h: format === 'story' ? 430 : 360 }, tall = Array<number>(cols).fill(0);
  months.forEach((m) => tall[m - a]++);
  const max = Math.max(...tall), step = max > 1 ? Math.min(h, (ground.y - title.y - title.h - h) / (max - 1)) : 0;
  const items = months.map((m, i) => { const c = m - a, k = count[c]++; return { i, r: 0, x: Math.round(c * w), y: Math.round(ground.y - h - k * step), w: Math.ceil(w), h: Math.round(h), k }; });
  items.sort((p, q) => q.k - p.k || p.x - q.x);
  return { W, H, title, ground, patches: [], items: items.map(({ k: _, ...o }) => o), labels: Array.from({ length: cols }, (_, c) => ({ text: String(a + c), x: c * w + w / 2, y: ground.y + 58, w })) };
}
