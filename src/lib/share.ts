import type { Format, Style } from './layout';
import { PAINTS, type PaintName } from './paints';

export type Look = { style: Style; format: Format; paint: PaintName; text: string; name: string };
export type Wall = Look & { picks: string[]; big: Record<string, number> };
export const DEFAULT: Look = { style: 'mural', format: 'story', paint: 'yellow', text: 'movies I watched in 2026', name: '' };

// The whole wall lives in the link, after the #. Nothing is stored on a server, and the CDN never sees it.
export function encode(w: Wall) {
  const ids = w.picks.filter((id) => !id.startsWith('c-')).map((id) => id + (w.big[id] > 1 ? '~' + w.big[id] : '')).join('.');
  return '#' + new URLSearchParams({ w: ids, s: w.style, f: w.format, p: w.paint, t: w.text, n: w.name });
}
export function decode(hash: string, known: (id: string) => boolean): Wall | null {
  const q = new URLSearchParams(hash.replace(/^#/, '')), raw = q.get('w');
  if (!raw) return null;
  const picks: string[] = [], big: Record<string, number> = {};
  for (const part of raw.split('.').slice(0, 3000)) {
    const [id, size] = part.split('~');
    if (!known(id) || picks.includes(id)) continue;
    picks.push(id);
    if (size === '2' || size === '3') big[id] = Number(size);
  }
  if (!picks.length) return null;
  const s = q.get('s'), p = q.get('p') ?? '';
  return {
    picks, big, style: s === 'wallpaper' || s === 'skyline' ? s : 'mural', format: q.get('f') === 'post' ? 'post' : 'story',
    paint: Object.hasOwn(PAINTS, p) ? (p as PaintName) : DEFAULT.paint, text: (q.get('t') ?? DEFAULT.text).slice(0, 60), name: (q.get('n') ?? '').slice(0, 31),
  };
}
