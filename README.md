# wallofmovies

The house lights are down. Tap every movie you watched in 2026 and it lights up, then share the glowing wall on Instagram.

| Part | Choice | Why |
|---|---|---|
| Pages | Astro 7, static output | Every visitor gets the same ready-made files. There is no server or database to overload. |
| Interface | React 19, TypeScript, Zustand | Only the posters on screen are in the page, so 2,866 movies scroll smoothly. |
| Images and video | Canvas, WebCodecs and Mediabunny (MediaRecorder in older browsers) | Made on the visitor's own device, so exports cost the site nothing. |
| Saved picks | The visitor's browser, and the link itself | No accounts and nothing to store. |
| Hosting | Cloudflare static assets | Files are served from Cloudflare's network, not from one machine. |

## Templates

Eight designs, each an image and a video, in Story and feed sizes: Lights, Spotlight, Cinema, Filmstrip, Year, Shelf, Pile and Credits. They live in `src/lib/templates.ts`. A template is one function that draws the wall at a moment in time, so the preview, the image and the video always match. Add one to `TEMPLATES` and it appears in the site and is covered by the tests.

## Sharing to Instagram

Instagram doesn't let websites post to it directly. On phones the button opens the share menu with the file attached, where the visitor picks Instagram. On computers it saves the file and opens Instagram. The phone share menu only works over HTTPS.

## Start

```bash
npm install
npm run posters
npm run dev
```

`npm run posters` downloads about 2,800 posters into `public/p/`. They are not in this repository because they belong to their studios. Without them the site still works, and shows titles instead. Run it before you build or publish.

## Hosting

- **Vercel:** connect the repository. `vercel.json` downloads the posters during the build and sets caching and security rules. The first build takes a few minutes; later ones reuse the posters.
- **Cloudflare:** `npm run deploy`. The same rules are in `public/_headers`, so change both files together.

## Commands

- `npm run dev`: work on the site
- `npm test`: layout, link and search tests
- `npm run build`: make the finished site in `dist/`
- `npm run deploy`: check, test, build and publish to Cloudflare (needs `npx wrangler login` first)
- `npm run posters`: download any missing posters
- `npm run data -- <folder>`: rebuild the movie list from a folder holding `data.js` and `posters/`
- `npm run facts`: then add each movie's language, genres and worldwide box office from TMDB (needs `TMDB_TOKEN`)

## Before a commercial launch

TMDB's free API terms cover non-commercial use with credit. Ads, payments or a business launch need a commercial agreement with TMDB. Posters belong to their studios.
