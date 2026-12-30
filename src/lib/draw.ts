// Shared tools for the templates.
import type { Rect } from './layout';
import { glow, large, type Movie } from './movies';

export type Ctx = CanvasRenderingContext2D;
export type Words = { count: number; text: string; name: string };
export type Pic = HTMLImageElement | null;

export const ROOM = '#0a0c11', LIGHT = '#dfe4ee', SOFT = '#a4acbb', BLANK = '#39404f';
export const face = (size: number, weight = 300) => `${weight} ${size}px "Albert Sans Variable", "Helvetica Neue", sans-serif`;
export const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;
export const smooth = (v: number) => { const p = clamp(v); return p * p * (3 - 2 * p); };
export const rgba = (hex: string, a: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

const cache = new Map<string, Promise<Pic>>();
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
export const fonts = (text = 'a') => Promise.all([300, 400].map((w) => document.fonts.load(face(40, w), text + ' wallofmovies0123456789'))).catch(() => {});

export function wrap(c: Ctx, text: string, w: number) {
  const out: string[] = [];
  let line = '';
  for (const k of text.split(/\s+/)) { const next = line ? line + ' ' + k : k; if (line && c.measureText(next).width > w) { out.push(line); line = k; } else line = next; }
  return line ? [...out, line] : out;
}
export function block(c: Ctx, text: string, w: number, h: number, max: number, weight = 300) {
  for (let s = Math.round(max); ; s--) {
    c.font = face(s, weight);
    const lines = wrap(c, text, w);
    if (s <= 8 || (lines.length * s * 1.16 <= h && lines.every((l) => c.measureText(l).width <= w))) return { s, lines };
  }
}
/** Shortens a line that is too long for its column. */
export function trim(c: Ctx, text: string, w: number) {
  if (c.measureText(text).width <= w) return text;
  let t = text;
  while (t.length > 1 && c.measureText(t + '…').width > w) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}
/** "14 movies I watched in 2026". Lines are broken for the final number, so words never jump while it counts up. */
export function headline(c: Ctx, words: Words, shown: number, t: Rect, align: 'left' | 'center' = 'left') {
  const text = `${words.count} ${words.text}`.trim();
  c.font = face(100);
  const one = Math.floor((t.w / c.measureText(text).width) * 100), b = one >= 54 ? { s: Math.min(one, 84), lines: [text] } : block(c, text, t.w, t.h, 78);
  c.font = face(b.s); c.fillStyle = LIGHT; c.textAlign = align; c.textBaseline = 'alphabetic';
  b.lines.forEach((l, i) => c.fillText(i ? l : l.replace(/^\d+/, String(shown)), align === 'left' ? t.x : t.x + t.w / 2, t.y + b.s * (0.8 + i * 1.16)));
}
export function footer(c: Ctx, words: Words, f: Rect) {
  const name = words.name.trim().replace(/^@*/, '@');
  c.fillStyle = SOFT; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.font = face(25, 400);
  c.fillText(name.length > 1 ? `${name}  on wallofmovies` : 'wallofmovies', f.x, f.y + f.h);
  c.font = face(20, 400); c.textAlign = 'right'; c.fillText('Posters: TMDB, Wikipedia', f.x + f.w, f.y + f.h); c.textAlign = 'left';
}
/** One poster with its corner at 0,0, or its title when there is no picture. */
export function sheet(c: Ctx, m: Movie, img: Pic, w: number, h: number) {
  if (img) {
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), a = w / k, b = h / k;
    c.drawImage(img, (img.naturalWidth - a) / 2, (img.naturalHeight - b) / 2, a, b, 0, 0, w, h);
    return;
  }
  c.fillStyle = BLANK; c.fillRect(0, 0, w, h);
  const p = w * 0.1, b = block(c, m.name, w - 2 * p, h - 2 * p, w * 0.16, 400);
  c.fillStyle = LIGHT; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; b.lines.forEach((l, i) => c.fillText(l, p, p + b.s * (0.8 + i * 1.16)));
}
export function place(c: Ctx, m: Movie, img: Pic, r: Rect, alpha = 1) {
  if (alpha <= 0) return;
  c.save(); c.globalAlpha *= alpha; c.translate(r.x, r.y); sheet(c, m, img, r.w, r.h); c.restore();
}

// A blurred shadow is slow to draw, so each glow is painted once and reused for every frame of a video.
const lamps = new Map<string, HTMLCanvasElement>();
export function shine(c: Ctx, m: Movie, r: Rect, alpha: number) {
  if (alpha <= 0) return;
  const w = Math.ceil(r.w), h = Math.ceil(r.h), pad = Math.ceil(w * 0.75), key = `${glow(m)} ${w} ${h}`;
  let g = lamps.get(key);
  if (!g) {
    if (lamps.size > 900) lamps.clear();
    g = document.createElement('canvas'); g.width = w + pad * 2; g.height = h + pad * 2;
    const x = g.getContext('2d')!;
    x.shadowColor = x.fillStyle = glow(m); x.shadowBlur = w * 0.62; x.fillRect(pad, pad, w, h);
    lamps.set(key, g);
  }
  c.save(); c.globalAlpha *= alpha; c.drawImage(g, r.x - pad, r.y - pad); c.restore();
}
/** A soft pool of coloured light. */
export function pool(c: Ctx, color: string, x: number, y: number, r: number, alpha: number) {
  if (alpha <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha)); g.addColorStop(0.45, rgba(color, alpha * 0.38)); g.addColorStop(1, rgba(color, 0));
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}
