import type { Scene } from './layout';
import { glow, large, type Movie } from './movies';

type Ctx = CanvasRenderingContext2D;
export type Words = { count: number; text: string; name: string };

const ROOM = '#0a0c11', LIGHT = '#dfe4ee', SOFT = '#a4acbb', BLANK = '#39404f';
const face = (size: number, weight = 300) => `${weight} ${size}px "Albert Sans Variable", "Helvetica Neue", sans-serif`;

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
/** Loads the letters a wall needs, accents included, before it is drawn. */
export const fonts = (text = 'a') => Promise.all([300, 400].map((w) => document.fonts.load(face(40, w), text + ' wallofmovies'))).catch(() => {});

function wrap(c: Ctx, text: string, w: number) {
  const out: string[] = [];
  let line = '';
  for (const k of text.split(/\s+/)) { const next = line ? line + ' ' + k : k; if (line && c.measureText(next).width > w) { out.push(line); line = k; } else line = next; }
  return line ? [...out, line] : out;
}
function block(c: Ctx, text: string, w: number, h: number, max: number, weight = 300) {
  for (let s = Math.round(max); ; s--) {
    c.font = face(s, weight);
    const lines = wrap(c, text, w);
    if (s <= 8 || (lines.length * s * 1.16 <= h && lines.every((l) => c.measureText(l).width <= w))) return { s, lines };
  }
}

// A blurred shadow is slow to draw, so each glow is painted once and reused for every frame of a video.
const glows = new WeakMap<Scene, HTMLCanvasElement[]>();
function lamps(s: Scene, movies: Movie[]) {
  let all = glows.get(s);
  if (!all) {
    all = s.items.map(({ w, h }, i) => {
      const c = document.createElement('canvas'), pad = Math.ceil(w * 0.75), g = c.getContext('2d')!;
      c.width = Math.ceil(w) + pad * 2; c.height = Math.ceil(h) + pad * 2;
      g.shadowColor = g.fillStyle = glow(movies[i]); g.shadowBlur = w * 0.62;
      g.fillRect(pad, pad, w, h);
      return c;
    });
    glows.set(s, all);
  }
  return all;
}
function sheet(c: Ctx, m: Movie, img: HTMLImageElement | null, w: number, h: number) {
  if (img) {
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), a = w / k, b = h / k;
    c.drawImage(img, (img.naturalWidth - a) / 2, (img.naturalHeight - b) / 2, a, b, 0, 0, w, h);
    return;
  }
  c.fillStyle = BLANK; c.fillRect(0, 0, w, h);
  const p = w * 0.1, b = block(c, m.name, w - 2 * p, h - 2 * p, w * 0.16, 400);
  c.fillStyle = LIGHT; b.lines.forEach((l, i) => c.fillText(l, p, p + b.s * (0.8 + i * 1.16)));
}

const HOLD = 2, WARM = 0.7;
export const length = (n: number) => Math.min(13, Math.max(2, n * 0.32)) + WARM + HOLD;

/** Draws the finished wall, or the wall `time` seconds after the first movie starts to light up. */
export function draw(c: Ctx, s: Scene, movies: Movie[], images: (HTMLImageElement | null)[], words: Words, time = Infinity) {
  const n = movies.length, span = length(n) - HOLD - WARM, all = lamps(s, movies);
  const lit = movies.map((_, i) => { const p = time === Infinity ? 1 : Math.max(0, Math.min(1, (time - 0.25 - (n > 1 ? (i / n) * span : 0)) / (WARM - 0.25))); return 1 - (1 - p) ** 3; });
  c.fillStyle = ROOM; c.fillRect(0, 0, s.W, s.H);
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  // every glow goes behind every poster
  s.items.forEach((it, i) => { if (lit[i]) { const g = all[i], pad = (g.width - Math.ceil(it.w)) / 2; c.globalAlpha = lit[i] * 0.8; c.drawImage(g, it.x - pad, it.y - pad); } });
  c.globalAlpha = 1;
  s.items.forEach((it, i) => {
    c.save(); c.translate(it.x, it.y);
    sheet(c, movies[i], images[i], it.w, it.h);
    if (lit[i] < 1) { c.globalAlpha = 0.76 * (1 - lit[i]); c.fillStyle = ROOM; c.fillRect(-0.5, -0.5, it.w + 1, it.h + 1); }
    c.restore();
  });
  const { title: t, foot: f } = s, shown = lit.filter((v) => v > 0.4).length, line = `${words.count} ${words.text}`.trim();
  c.font = face(100);
  // one line if it can still be read at a glance, otherwise as large as fits on several
  const one = Math.floor((t.w / c.measureText(line).width) * 100), b = one >= 54 ? { s: Math.min(one, 84), lines: [line] } : block(c, line, t.w, t.h, 78);
  c.fillStyle = LIGHT; c.font = face(b.s);
  // lines are broken for the final number, so words never jump while it counts up
  b.lines.forEach((l, i) => c.fillText(i ? l : l.replace(/^\d+/, String(shown)), t.x, t.y + b.s * (0.8 + i * 1.16)));
  const name = words.name.trim().replace(/^@*/, '@');
  c.fillStyle = SOFT; c.font = face(25, 400);
  const credit = 'Posters: TMDB, Wikipedia';
  c.fillText(name.length > 1 ? `${name}  on wallofmovies` : 'wallofmovies', f.x, f.y + f.h);
  c.font = face(20, 400); c.textAlign = 'right'; c.fillText(credit, f.x + f.w, f.y + f.h);
}
