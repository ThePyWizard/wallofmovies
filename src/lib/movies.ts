import rows from './movies.json';

export type Movie = { id: string; name: string; month: number; day: number; poster: boolean; img?: string; color?: string };

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const MOVIES: Movie[] = (rows as [string, string, string, number, string?][]).map(([id, name, d, p, color]) => ({
  id, name, month: Number(d.slice(0, 2)) - 1, day: Number(d.slice(2)), poster: p === 1, color,
}));
const byId = new Map(MOVIES.map((m) => [m.id, m]));

export const find = (id: string, custom: Movie[] = []) => byId.get(id) ?? custom.find((m) => m.id === id);
export const glow = (m: Movie) => '#' + (m.color ?? '8a93a6');
export const byDate = (a: Movie, b: Movie) => a.month - b.month || a.day - b.day;
export const small = (m: Movie) => m.img ?? (m.poster ? `/p/s/${m.id}.webp` : undefined);
export const large = (m: Movie) => m.img ?? (m.poster ? `/p/l/${m.id}.webp` : undefined);

const plain = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const names = new Map<string, string>();
const nameOf = (m: Movie) => { let n = names.get(m.id); if (n === undefined) names.set(m.id, (n = plain(m.name))); return n; };
export function search(list: Movie[], text: string) {
  const q = plain(text);
  return q ? list.filter((m) => nameOf(m).includes(q)) : list;
}
