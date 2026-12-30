import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { glowOf } from '../src/lib/color';
import type { Ctx } from '../src/lib/draw';
import { hang, pile, room, shelf, SIZES, strips, year, type Format, type Rect } from '../src/lib/layout';
import { TEMPLATES, type TemplateName } from '../src/lib/templates';
import { decode, DEFAULT, encode } from '../src/lib/share';
import { MOVIES, search } from '../src/lib/movies';

const formats: Format[] = ['story', 'post'];
const counts = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 17, 21, 30, 47, 70, 105, 200, 365];

const inside = (p: Rect, a: Rect) => p.x >= a.x - 0.5 && p.y >= a.y - 0.5 && p.x + p.w <= a.x + a.w + 0.5 && p.y + p.h <= a.y + a.h + 0.5;
const apart = (all: Rect[]) => { for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) { const p = all[a], q = all[b]; if (p.x < q.x + q.w - 0.01 && q.x < p.x + p.w - 0.01 && p.y < q.y + q.h - 0.01 && q.y < p.y + p.h - 0.01) throw new Error(`${a} covers ${b}`); } };

describe.each(formats)('layouts, %s', (f) => {
  const { W, H, area, title, foot } = room(f);
  it('keeps words clear of Instagram’s buttons', () => { expect(title.y).toBeGreaterThanOrEqual(SIZES[f].top); expect(foot.y + foot.h).toBeLessThanOrEqual(H - SIZES[f].bottom); });
  it.each(counts)('fits %i movies in every layout', (n) => {
    const months = Array.from({ length: n }, (_, i) => (i * i) % 12), lit = hang(n, f), cal = year(months, f), sh = shelf(months.map((m) => 0.13 + m / 200), months.map((m) => m % 4 === 1), f), heap = pile(n, f);
    for (const all of [lit, cal.items, sh.items]) { expect(all.length).toBe(n); expect(all.every((p) => p.w > 1 && inside(p, area))).toBe(true); apart(all); }
    expect(cal.items.every((p, i) => inside(p, cal.cells[months[i]]))).toBe(true);
    expect(heap.every((p) => inside(p, area))).toBe(true);
    const s = strips(n, f); expect(s.x + s.k * (s.w + s.gap)).toBeGreaterThan(W);
    const rows = Object.values(Object.groupBy(lit, (i) => i.y.toFixed(2))).map((r) => r!.length); expect(Math.max(...rows) - Math.min(...rows)).toBeLessThanOrEqual(1);
  });
  it('copes with a year watched in one month', () => { const c = year(Array(120).fill(4), f); expect(c.items.every((p) => inside(p, c.cells[4]))).toBe(true); apart(c.items); });
});

// A stand-in canvas that fails on any bad number, and remembers what was drawn.
function fake() {
  const seen = new Set<unknown>(), texts: string[] = []; let depth = 0;
  const own: Record<string, unknown> = {
    measureText: (t: string) => ({ width: t.length * 0.5 * Number(/([\d.]+)px/.exec(String(own.font))?.[1] ?? 10) }),
    save: () => depth++, restore: () => { if (--depth < 0) throw new Error('restore without save'); },
    createLinearGradient: () => ({ addColorStop: (p: number, c: string) => { if (!(p >= 0 && p <= 1) || c.includes('NaN')) throw new Error('bad gradient ' + c); } }),
  };
  own.createRadialGradient = own.createLinearGradient;
  const c = new Proxy(own, {
    get: (o, k: string) => o[k] ?? ((...a: unknown[]) => { if (a.some((v) => typeof v === 'number' && !Number.isFinite(v))) throw new Error(`${k}(${a.join()})`); if (k === 'drawImage') seen.add(a[0]); if (k === 'fillText') texts.push(String(a[0])); }),
    set: (o, k: string, v) => { if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`${k} = ${v}`); o[k] = v; return true; },
  });
  return { c: c as unknown as Ctx, seen, texts, depth: () => depth };
}
describe.each(Object.keys(TEMPLATES) as TemplateName[])('%s template', (t) => {
  beforeAll(() => { vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => fake().c }) }); });
  afterAll(() => { vi.unstubAllGlobals(); });
  it.each([1, 2, 5, 14, 60, 365])('draws %i movies as a picture and at every moment of the video', (n) => {
    for (const format of formats) {
      const movies = MOVIES.slice(0, n), images = movies.map((_, i) => (i % 9 === 8 ? null : ({ naturalWidth: 640, naturalHeight: 960, i }) as unknown as HTMLImageElement));
      const paint = TEMPLATES[t].make({ movies, images, format, words: { count: n, text: 'movies I watched in 2026', name: 'maya' } }), s = TEMPLATES[t].seconds(n);
      expect(s).toBeGreaterThan(3); expect(s).toBeLessThan(20);
      for (const time of [-0.01, 0, 0.1, s * 0.25, s * 0.5, s * 0.75, s - 0.01, s, Infinity]) { const f = fake(); paint(f.c, time); expect(f.depth()).toBe(0); }
      const still = fake(); paint(still.c, Infinity);
      if (['lights', 'cinema', 'year', 'pile'].includes(t)) expect(images.filter((i) => i && !still.seen.has(i))).toEqual([]);
      if (t === 'credits' && n < 61) for (const m of movies) expect(still.texts.some((x) => x === m.name || x.endsWith('…'))).toBe(true);
      expect(still.texts.join(' ')).toContain('Posters: TMDB, Wikipedia');
      const end = fake(); paint(end.c, s - 0.01); expect(end.texts.some((x) => x.startsWith(String(n)))).toBe(true);
    }
  });
});
describe('glow colour', () => {
  const px = (...c: number[][]) => c.flat();
  it('prefers a strong colour over a dark majority', () => expect(glowOf(px(...Array(9).fill([8, 8, 8]), [230, 30, 20]), 3)).toBe('e61e14'));
  it('copes with black, grey and transparency', () => { expect(glowOf(px([0, 0, 0]), 3)).toMatch(/^[0-9a-f]{6}$/); expect(glowOf(px([200, 200, 200, 255]), 4)).toBe('c8c8c8'); });
  it('covers every movie with a poster', () => expect(MOVIES.filter((m) => m.poster && !/^[0-9a-f]{6}$/.test(m.color ?? ''))).toEqual([]));
});
describe('links', () => {
  const known = (id: string) => MOVIES.some((m) => m.id === id), [a, b] = MOVIES;
  it('round-trips', () => {
    const w = { ...DEFAULT, picks: [a.id, b.id], template: 'cinema' as const, format: 'post' as const, name: '@a&b', text: 'films, 100%' };
    expect(decode(encode(w), known)).toEqual(w);
  });
  it('opens links made by the first version', () => expect(decode(`#w=${a.id}~3.${b.id}&s=skyline&f=story&p=sky&t=movies&n=`, known)).toEqual({ ...DEFAULT, picks: [a.id, b.id], text: 'movies' }));
  it('ignores junk', () => {
    expect(decode('#w=nope.zzzzzz', known)).toBeNull();
    expect(decode('', known)).toBeNull();
    expect(decode(`#w=${a.id}~9.${a.id}&f=x&s=constructor`, known)).toEqual({ ...DEFAULT, picks: [a.id] });
  });
});
it('search ignores accents, case and punctuation', () => {
  const list = [{ id: '1', name: 'Amélie: Part-Two', month: 0, day: 1, poster: false }];
  expect(search(list, 'amelie part two')).toHaveLength(1);
  expect(search(list, 'zzz')).toHaveLength(0);
});
