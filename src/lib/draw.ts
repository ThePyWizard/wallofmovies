import type { Scene } from './layout';
import { large, MONTHS, type Movie } from './movies';
import type { Paint } from './paints';

type Ctx = CanvasRenderingContext2D;
export type Words = { count: number; text: string; name: string };

const STRETCH = ['ultra-condensed', 'condensed', 'normal', 'expanded', 'extra-expanded'];
const face = (size: number, stretch = 'normal', weight = 900) => `${weight} ${stretch} ${size}px "Anybody Variable", Impact, sans-serif`;
const CAP = 0.7;

const cache = new Map<string, Promise<HTMLImageElement | null>>();
export function poster(m: Movie) {
  const src = large(m);
  if (!src) return Promise.resolve(null);
  let p = cache.get(src);
  if (!p) {
    p = new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { cache.delete(src); ok(null); }; i.src = src; });
    cache.set(src, p);
  }
  return p;
}
export const fonts = () => Promise.all(['ultra-condensed', 'normal', 'extra-expanded'].map((s) => document.fonts.load(face(40, s)))).catch(() => {});

/** The widest cut of the typeface that fills the box, so numbers and words stretch to fit. */
function fill(c: Ctx, text: string, w: number, h: number) {
  let best = { size: 0, stretch: 'normal', width: 0 };
  for (const stretch of STRETCH) {
    c.font = face(100, stretch);
    const width = c.measureText(text).width / 100, size = Math.min(h / CAP, w / width);
    if (size * size * width > best.size * best.width) best = { size, stretch, width: size * width };
  }
  return best;
}
function wrap(c: Ctx, text: string, w: number) {
  const out: string[] = [];
  let line = '';
  for (const k of text.split(/\s+/)) { const next = line ? line + ' ' + k : k; if (line && c.measureText(next).width > w) { out.push(line); line = k; } else line = next; }
  return line ? [...out, line] : out;
}
function block(c: Ctx, text: string, w: number, h: number, max: number) {
  for (let s = Math.round(max); ; s -= 1) {
    c.font = face(s, 'normal', 800);
    const lines = wrap(c, text, w);
    if (s <= 12 || (lines.length * s * 1.02 <= h && lines.every((l) => c.measureText(l).width <= w))) return { s, lines, h: lines.length * s * 1.02 };
  }
}
function title(c: Ctx, s: Scene, paint: Paint, words: Words, shown: number) {
  const { x, y, w, h } = s.title, p = Math.min(44, h * 0.1), W = w - 2 * p;
  c.fillStyle = paint.ink; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  const name = words.name.trim().replace(/^@*/, '@'), sign = [name.length > 1 ? name : '', 'wallofmovies'].filter(Boolean).join('  ');
  c.font = face(24, 'normal', 700);
  const credit = 'Posters: TMDB, Wikipedia', one = c.measureText(sign).width + c.measureText(credit).width + 40 < W;
  c.fillText(sign, x + p, y + h - p - (one ? 0 : 30));
  if (one) { c.textAlign = 'right'; c.fillText(credit, x + w - p, y + h - p); c.textAlign = 'left'; } else c.fillText(credit, x + p, y + h - p);
  const H = h - 2 * p - (one ? 48 : 78), digits = String(words.count), text = words.text.trim();
  if (w > h * 1.7) {
    const n = fill(c, digits, W * (text ? 0.52 : 1), H);
    c.font = face(n.size, n.stretch); c.fillText(String(shown), x + p, y + p + n.size * CAP);
    const left = n.width + p * 0.8, b = block(c, text, W - left, Math.max(60, n.size * CAP), H * 0.42);
    c.font = face(b.s, 'normal', 800); b.lines.forEach((l, i) => c.fillText(l, x + p + left, y + p + b.s * (0.74 + i * 1.02)));
  } else {
    const b = block(c, text, W, H * 0.34, H * 0.2), n = fill(c, digits, W, H - (text ? b.h + H * 0.06 : 0));
    c.font = face(n.size, n.stretch); c.fillText(String(shown), x + p, y + p + n.size * CAP);
    c.font = face(b.s, 'normal', 800); b.lines.forEach((l, i) => c.fillText(l, x + p, y + p + n.size * CAP + H * 0.06 + b.s * (0.78 + i * 1.02)));
  }
}
function sheet(c: Ctx, m: Movie, img: HTMLImageElement | null, w: number, h: number, paint: Paint) {
  if (img) {
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), a = w / k, b = h / k;
    c.drawImage(img, (img.naturalWidth - a) / 2, (img.naturalHeight - b) / 2, a, b, -w / 2, -h / 2, w, h);
    return;
  }
  c.fillStyle = paint.ink; c.fillRect(-w / 2, -h / 2, w, h); c.fillStyle = paint.bg;
  const p = w * 0.08, b = block(c, m.name, w - 2 * p, h - 2 * p, w * 0.2);
  c.textAlign = 'left'; b.lines.forEach((l, i) => c.fillText(l, p - w / 2, p - h / 2 + b.s * (0.78 + i * 1.02)));
}

export const HOLD = 1.6, SLAP = 0.26;
export const length = (n: number) => Math.min(14, Math.max(2.5, n * 0.32)) + HOLD;

/** Draws the finished wall, or the wall `time` seconds into being pasted up. */
export function draw(c: Ctx, s: Scene, movies: Movie[], images: (HTMLImageElement | null)[], paint: Paint, words: Words, time = Infinity) {
  const n = movies.length, span = length(n) - HOLD - SLAP, start = (i: number) => (n > 1 ? (i / (n - 1)) * span : 0);
  c.fillStyle = paint.bg; c.fillRect(0, 0, s.W, s.H);
  c.fillStyle = paint.alt; for (const p of s.patches) c.fillRect(p.x, p.y, p.w, p.h);
  if (s.ground) c.fillRect(s.ground.x, s.ground.y, s.ground.w, s.ground.h);
  c.fillStyle = paint.ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  for (const l of s.labels) { const t = MONTHS[Number(l.text)].slice(0, 3); c.font = face(34, l.w < 80 ? 'condensed' : 'normal', 800); c.fillText(t, l.x, l.y); }
  let shown = 0;
  const tilted = s.items.some((i) => i.r), late: (() => void)[] = [];
  for (const it of s.items) {
    const p = time === Infinity ? 1 : Math.min(1, (time - start(it.i)) / SLAP);
    if (p <= 0) continue;
    if (p >= 0.5) shown = Math.max(shown, it.i + 1);
    const put = () => {
      const e = 1 - Math.pow(1 - p, 3), k = 1 + (1 - e) * 0.7;
      c.save(); c.globalAlpha = Math.min(1, p * 3); c.translate(it.x + it.w / 2, it.y + it.h / 2); c.rotate(it.r + (1 - e) * (it.i % 2 ? 0.22 : -0.22)); c.scale(k, k);
      sheet(c, movies[it.i], images[it.i], it.w, it.h, paint); c.restore();
    };
    if (p < 1) late.push(put); else put();
  }
  if (tilted) { c.fillStyle = paint.bg; c.fillRect(s.title.x, s.title.y, s.title.w, s.title.h); }
  title(c, s, paint, words, time === Infinity ? n : shown);
  for (const f of late) f();
}
