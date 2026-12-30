import { describe, expect, it } from 'vitest';
import { glowOf } from '../src/lib/color';
import { hang, SIZES, type Format } from '../src/lib/layout';
import { decode, DEFAULT, encode } from '../src/lib/share';
import { MOVIES, search } from '../src/lib/movies';

const formats: Format[] = ['story', 'post'];
const counts = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 17, 21, 30, 47, 70, 105, 200, 365];

describe.each(formats)('wall, %s', (f) => {
  it.each(counts)('hangs %i posters evenly, clear of each other and of the words', (n) => {
    const s = hang(n, f), { W, H, top, bottom } = SIZES[f];
    expect(s.items.length).toBe(n);
    expect(s.title.y).toBeGreaterThanOrEqual(top);
    expect(s.foot.y + s.foot.h).toBeLessThanOrEqual(H - bottom);
    for (let a = 0; a < n; a++) {
      const p = s.items[a];
      expect(p.w).toBeGreaterThan(20);
      expect(p.h / p.w).toBeCloseTo(1.5);
      expect(p.x >= 0 && p.x + p.w <= W && p.y >= s.title.y + s.title.h && p.y + p.h <= s.foot.y).toBe(true);
      for (let b = a + 1; b < n; b++) { const q = s.items[b]; if (p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h) throw new Error(`${a} covers ${b}`); }
    }
    const rows = Object.values(Object.groupBy(s.items, (i) => i.y.toFixed(2))).map((r) => r!.length);
    expect(Math.max(...rows) - Math.min(...rows)).toBeLessThanOrEqual(1);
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
    const w = { ...DEFAULT, picks: [a.id, b.id], format: 'post' as const, name: '@a&b', text: 'films, 100%' };
    expect(decode(encode(w), known)).toEqual(w);
  });
  it('opens links made by the first version', () => expect(decode(`#w=${a.id}~3.${b.id}&s=skyline&f=story&p=sky&t=movies&n=`, known)).toEqual({ ...DEFAULT, picks: [a.id, b.id], text: 'movies' }));
  it('ignores junk', () => {
    expect(decode('#w=nope.zzzzzz', known)).toBeNull();
    expect(decode('', known)).toBeNull();
    expect(decode(`#w=${a.id}~9.${a.id}&f=x`, known)).toEqual({ ...DEFAULT, picks: [a.id] });
  });
});
it('search ignores accents, case and punctuation', () => {
  const list = [{ id: '1', name: 'Amélie: Part-Two', month: 0, day: 1, poster: false }];
  expect(search(list, 'amelie part two')).toHaveLength(1);
  expect(search(list, 'zzz')).toHaveLength(0);
});
