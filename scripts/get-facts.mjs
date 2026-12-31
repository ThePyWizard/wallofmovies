// Adds each movie's original language, genres and worldwide box office from TMDB to src/lib/movies.json.
// Usage: TMDB_TOKEN=<API read access token> npm run facts
import { readFile, writeFile } from 'node:fs/promises';

const token = process.env.TMDB_TOKEN?.trim(), file = 'src/lib/movies.json';
if (!token) throw new Error('Set TMDB_TOKEN to a TMDB API read access token.');
const rows = JSON.parse(await readFile(file, 'utf8'));
const GENRES = ['Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy', 'History', 'Horror', 'Music', 'Mystery', 'Romance', 'Science Fiction', 'Thriller', 'War', 'Western']; // same order as in src/lib/movies.ts

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) {
  for (let n = 1; ; n++) {
    const r = await fetch('https://api.themoviedb.org/3/' + path, { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
    if (r?.ok) return r.json();
    if (r?.status === 404) return null;
    if (n === 6 || r?.status === 401) throw new Error(`TMDB answered ${r?.status ?? 'nothing'} for ${path.split('?')[0]}`);
    await wait(n * 1000);
  }
}
const plain = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const day = (iso) => Date.parse(iso) / 864e5;

/** Movies from Wikipedia have no TMDB id. Only an exact title that came out around the same day counts as the same movie. */
async function lookUp([, name, date]) {
  const ours = day(`2026-${date.slice(0, 2)}-${date.slice(2)}`);
  const { results } = await get('search/movie?' + new URLSearchParams({ query: name, year: '2026' }));
  const same = results.filter((m) => m.release_date && [m.title, m.original_title].some((t) => plain(t) === plain(name)) && Math.abs(day(m.release_date) - ours) <= 60);
  return same.sort((a, b) => Math.abs(day(a.release_date) - ours) - Math.abs(day(b.release_date) - ours))[0]?.id;
}
const queue = rows.map((r, i) => [r, i]), out = [], lost = [];
await Promise.all(Array.from({ length: 40 }, async () => {
  for (let item; (item = queue.shift()); ) {
    const [r, i] = item, id = r[0].startsWith('w') && r[0].length === 8 ? await lookUp(r) : parseInt(r[0], 36), d = id && (await get('movie/' + id));
    if (!d) lost.push(r[1]);
    // anyone can edit TMDB: a movie hardly anyone has rated, or that made pocket money, has no believable figure
    const gross = d && d.vote_count >= 5 && d.revenue >= 10_000 ? Math.round(d.revenue / 1000) : 0;
    const genres = d ? d.genres.map((g) => GENRES.indexOf(g.name)).filter((g) => g >= 0).map((g) => g.toString(36)).join('') : '';
    const row = [...r.slice(0, 4), r[4] || '', d?.original_language ?? '', genres, gross];
    while (!row.at(-1)) row.pop();
    out[i] = row.length < 4 ? r.slice(0, 4) : row;
  }
}));
await writeFile(file, JSON.stringify(out));
console.log(`${out.length} movies: ${out.filter((r) => r[5]).length} languages, ${out.filter((r) => r[6]).length} with genres, ${out.filter((r) => r[7]).length} with a box office. Not on TMDB: ${lost.length}`);
