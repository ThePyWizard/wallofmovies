import { describe, expect, it } from 'vitest';
import { mural, SIZES, skyline, wallpaper, type Format } from '../src/lib/layout';
import { decode, DEFAULT, encode } from '../src/lib/share';
import { MOVIES, search } from '../src/lib/movies';

const formats: Format[] = ['story', 'post'];
const counts = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 17, 21, 30, 47, 70, 105, 200, 365];

describe.each(formats)('mural, %s', (f) => {
  it.each(counts)('places %i posters with no overlap and little spare wall', (n) => {
    const s = mural(Array(n).fill(1), f), { W, H } = SIZES[f];
    expect(s.items.map((i) => i.i)).toEqual([...Array(n).keys()]);
    expect(s.items.every((i) => i.r === 0)).toBe(true); // did not fall back to wallpaper
    const all = [...s.items, ...s.patches];
    for (let a = 0; a < all.length; a++) {
      const p = all[a];
      expect(p.x >= 0 && p.y >= 0 && p.x + p.w <= W && p.y + p.h <= H).toBe(true);
      expect(p.h / p.w).toBeGreaterThan(1.2);
      expect(p.h / p.w).toBeLessThan(1.8);
      for (let b = a + 1; b < all.length; b++) { const q = all[b]; expect(p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h).toBe(false); }
    }
    expect(s.patches.reduce((t, p) => t + p.w * p.h, 0) / (W * H)).toBeLessThan(n < 3 ? 0.34 : 0.13);
  });
  it('gives a heavier poster more room', () => {
    const s = mural([3, ...Array(20).fill(1)], f), area = (i: number) => s.items[i].w * s.items[i].h;
    expect(area(0)).toBeGreaterThan(Math.max(...s.items.slice(1).map((i) => i.w * i.h)));
  });
  it('copes when every poster is heavy', () => expect(mural(Array(9).fill(3), f).items.length).toBe(9));
});
describe.each(formats)('other styles, %s', (f) => {
  it.each(counts)('shows all %i movies', (n) => {
    const w = wallpaper(n, f);
    const seen = new Set(w.items.filter((i) => i.x + i.w / 2 > 0 && i.x + i.w / 2 < w.W && i.y + i.h / 2 > 0 && i.y + i.h / 2 < w.H).map((i) => i.i));
    expect(seen.size).toBe(n);
    const s = skyline(Array.from({ length: n }, (_, i) => (i * 5) % 12), f);
    expect(s.items.length).toBe(n);
    expect(Math.min(...s.items.map((i) => i.y))).toBeGreaterThanOrEqual(s.title.y + s.title.h - 1);
  });
});
describe('links', () => {
  const known = (id: string) => MOVIES.some((m) => m.id === id), [a, b] = MOVIES;
  it('round-trips', () => {
    const w = { ...DEFAULT, picks: [a.id, b.id], big: { [b.id]: 3 }, name: '@a&b', text: 'films, 100%', paint: 'sky' as const };
    expect(decode(encode(w), known)).toEqual(w);
  });
  it('ignores junk', () => {
    expect(decode('#w=nope.zzzzzz', known)).toBeNull();
    expect(decode('', known)).toBeNull();
    expect(decode(`#w=${a.id}~9.${a.id}&p=constructor&s=x`, known)).toMatchObject({ picks: [a.id], big: {}, paint: 'yellow', style: 'mural' });
  });
});
it('search ignores accents, case and punctuation', () => {
  const list = [{ id: '1', name: 'Amélie: Part-Two', month: 0, day: 1, poster: false }];
  expect(search(list, 'amelie part two')).toHaveLength(1);
  expect(search(list, 'zzz')).toHaveLength(0);
});
