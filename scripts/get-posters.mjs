// Downloads any posters missing from public/p and makes the two sizes the site uses.
// Posters belong to their studios, so they are fetched here instead of being kept in git.
// Usage: npm run posters            (all)
//        npm run posters -- 50      (just the first 50, for a quick look)
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';

const list = Object.entries(JSON.parse(await readFile('data/posters.json', 'utf8'))).slice(0, Number(process.argv[2]) || undefined);
const file = (dir, id) => `public/p/${dir}/${id}.webp`;
await mkdir('public/p/s', { recursive: true });
await mkdir('public/p/l', { recursive: true });

// Vercel starts every build from a clean copy but keeps node_modules, so posters are stored there between builds.
const kept = process.env.VERCEL ? 'node_modules/.cache/posters' : '';
if (kept && existsSync(kept)) await cp(kept, 'public/p', { recursive: true });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url) {
  for (let n = 1; ; n++) {
    const r = await fetch(url, { headers: { 'User-Agent': 'poster-fetch/1.0' }, signal: AbortSignal.timeout(30_000) }).catch((e) => ({ ok: false, status: e.message, headers: new Headers() }));
    if (r.ok) return Buffer.from(await r.arrayBuffer());
    if (n === 4 || r.status === 404) throw new Error(String(r.status));
    await wait(Math.min(60, Number(r.headers.get('retry-after')) || 2 ** n) * 1000);
  }
}
const failed = [];
let made = 0;
const run = (queue, workers) => Promise.all(Array.from({ length: workers }, async () => {
  for (let item; (item = queue.shift()); ) {
    const [id, url] = item;
    if (existsSync(file('s', id)) && existsSync(file('l', id))) continue;
    try {
      const raw = await get(url);
      for (const [dir, width, quality] of [['s', 300, 68], ['l', 640, 76]]) await sharp(raw).resize({ width, height: width * 1.5, fit: 'cover' }).webp({ quality, effort: 4 }).toFile(file(dir, id));
      if (++made % 250 === 0) console.log(`${made} posters`);
    } catch (e) { failed.push(`${id} (${e.message})`); }
  }
}));
// Wikimedia limits fast downloads, so take those one at a time.
const tmdb = ([, url]) => url.includes('image.tmdb.org');
await Promise.all([run(list.filter(tmdb), 12), run(list.filter((x) => !tmdb(x)), 1)]);
if (kept) await cp('public/p', kept, { recursive: true });
console.log(`${made} downloaded, ${list.length - made - failed.length} already here, ${failed.length} failed`);
if (failed.length) { console.log('The site shows a title in place of these. Run again to retry:', failed.join(', ')); }
// a few gaps are fine, but don't let a host publish a site with no pictures
if (failed.length > list.length * 0.05) { console.error('Too many posters failed, so stopping here.'); process.exit(1); }
