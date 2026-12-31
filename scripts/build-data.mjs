// Turns the 2026 movie list and full-size posters into small files a CDN can serve.
// Usage: npm run data -- [folder with data.js and posters/], then npm run facts to add languages, genres and box office
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { glowOf } from '../src/lib/color.ts';

const from = path.resolve(process.argv[2] ?? '../movies-2026');
const out = path.resolve('public/p');
const raw = await readFile(path.join(from, 'data.js'), 'utf8');
const rows = JSON.parse(raw.slice(raw.indexOf('['), raw.lastIndexOf(']') + 1));

// TMDB ids are stable, so shared links keep working when the list is rebuilt.
const idOf = ([name, date, file, url]) => {
  const tmdb = url?.includes('image.tmdb.org') && file?.match(/-(\d+)\.\w+$/)?.[1];
  return tmdb ? Number(tmdb).toString(36) : 'w' + createHash('sha1').update(name + date).digest('hex').slice(0, 7);
};

await mkdir(path.join(out, 's'), { recursive: true });
await mkdir(path.join(out, 'l'), { recursive: true });
sharp.concurrency(1);

const movies = rows.sort((a, b) => (b[4] ?? 0) - (a[4] ?? 0)).map((r) => ({ id: idOf(r), name: r[0], date: r[1], file: r[2], poster: 0 }));
if (new Set(movies.map((m) => m.id)).size !== movies.length) throw new Error('Two movies share an id');

const queue = [...movies];
const failed = [];
await Promise.all(Array.from({ length: os.availableParallelism() }, async () => {
  for (let m; (m = queue.shift()); ) {
    if (!m.file) continue;
    try {
      for (const [dir, width, quality] of [['s', 300, 68], ['l', 640, 76]]) {
        const to = path.join(out, dir, m.id + '.webp');
        if (!existsSync(to)) await sharp(path.join(from, m.file)).resize({ width, height: width * 1.5, fit: 'cover', withoutEnlargement: false }).webp({ quality, effort: 4 }).toFile(to);
      }
      const { data, info } = await sharp(path.join(out, 's', m.id + '.webp')).removeAlpha().toColourspace('srgb').resize(40, 60, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
      m.color = glowOf(data, info.channels);
      m.poster = 1;
    } catch (e) { failed.push(`${m.name}: ${e.message}`); }
  }
}));

// Most popular first. Each row is [id, name, MMDD, has a poster, glow colour]; get-facts.mjs adds the rest.
await writeFile('src/lib/movies.json', JSON.stringify(movies.map((m) => [m.id, m.name, m.date.slice(5).replace('-', ''), m.poster, ...(m.color ? [m.color] : [])])));
console.log(`${movies.length} movies, ${movies.filter((m) => m.poster).length} posters`, failed);
