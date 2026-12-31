import rows from './movies.json';

export type Movie = { id: string; name: string; month: number; day: number; poster: boolean; img?: string; color?: string; lang?: string; genres?: string[]; gross?: number };

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** TMDB's codes for a movie's original language. */
export const LANGUAGES: Record<string, string> = { af: 'Afrikaans', ar: 'Arabic', bg: 'Bulgarian', bn: 'Bengali', ca: 'Catalan', cn: 'Cantonese', cs: 'Czech', cy: 'Welsh', da: 'Danish', de: 'German', dv: 'Dhivehi', el: 'Greek', en: 'English', es: 'Spanish', et: 'Estonian', eu: 'Basque', fa: 'Persian', fi: 'Finnish', fr: 'French', ga: 'Irish', gl: 'Galician', gu: 'Gujarati', he: 'Hebrew', hi: 'Hindi', hr: 'Croatian', ht: 'Haitian Creole', hu: 'Hungarian', id: 'Indonesian', is: 'Icelandic', it: 'Italian', ja: 'Japanese', jv: 'Javanese', km: 'Khmer', kn: 'Kannada', ko: 'Korean', ku: 'Kurdish', la: 'Latin', lt: 'Lithuanian', lv: 'Latvian', mk: 'Macedonian', ml: 'Malayalam', mr: 'Marathi', ms: 'Malay', ne: 'Nepali', nl: 'Dutch', no: 'Norwegian', or: 'Odia', pa: 'Punjabi', pl: 'Polish', ps: 'Pashto', pt: 'Portuguese', ro: 'Romanian', ru: 'Russian', sg: 'Sango', sh: 'Serbo-Croatian', si: 'Sinhala', sk: 'Slovak', sr: 'Serbian', sv: 'Swedish', ta: 'Tamil', te: 'Telugu', th: 'Thai', tl: 'Filipino', tr: 'Turkish', uk: 'Ukrainian', ur: 'Urdu', vi: 'Vietnamese', zh: 'Mandarin' };
export const GENRES = ['Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy', 'History', 'Horror', 'Music', 'Mystery', 'Romance', 'Science fiction', 'Thriller', 'War', 'Western']; // same order as in scripts/get-facts.mjs

/** Most popular first. `gross` is the worldwide box office in thousands of dollars. */
export const MOVIES: Movie[] = (rows as unknown as [string, string, string, number, string?, string?, string?, number?][]).map(([id, name, d, p, color, lang, genres, gross]) => ({
  id, name, month: Number(d.slice(0, 2)) - 1, day: Number(d.slice(2)), poster: p === 1, color: color || undefined, lang: lang || undefined, genres: [...(genres ?? '')].map((g) => GENRES[parseInt(g, 36)]), gross: gross || undefined,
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

export type Sort = 'month' | 'popular' | 'gross' | 'name';
export type Filter = { lang: string; genre: string; sort: Sort };
export const ALL: Filter = { lang: '', genre: '', sort: 'month' };
export const matches = (m: Movie, f: Pick<Filter, 'lang' | 'genre'>) => (!f.lang || m.lang === f.lang) && (!f.genre || !!m.genres?.includes(f.genre));
const compare = new Intl.Collator('en', { ignorePunctuation: true, numeric: true }).compare;
/** Expects movies in popularity order. Movies without a box office figure keep that order, after the ones with one. */
export function arrange(list: Movie[], sort: Sort) {
  if (sort === 'gross') return [...list].sort((a, b) => (b.gross ?? 0) - (a.gross ?? 0));
  if (sort === 'name') return [...list].sort((a, b) => compare(a.name, b.name));
  return list;
}
/** 2541100 (thousands) becomes "$2.5 billion". */
export function money(k: number) {
  if (k >= 999_500) return `$${(k / 1e6).toFixed(1).replace('.0', '')} billion`;
  if (k >= 1000) return `$${k >= 9950 ? Math.round(k / 1000) : (k / 1000).toFixed(1).replace('.0', '')} million`;
  return `$${k},000`;
}
/** How many movies each option would leave, so the menus never lead to an empty page. */
export function tally(list: Movie[], keys: (m: Movie) => string[]) {
  const n = new Map<string, number>();
  for (const m of list) for (const k of keys(m)) n.set(k, (n.get(k) ?? 0) + 1);
  return n;
}
