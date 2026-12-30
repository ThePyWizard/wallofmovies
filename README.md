# wallofmovies

The house lights are down. Tap every movie you watched in 2026 and it lights up, then share the glowing wall on Instagram.

| Part | Choice | Why |
|---|---|---|
| Pages | Astro 7, static output | Every visitor gets the same ready-made files. There is no server or database to overload. |
| Interface | React 19, TypeScript, Zustand | Only the posters on screen are in the page, so 2,866 movies scroll smoothly. |
| Images and video | Canvas and MediaRecorder | Made on the visitor's own device, so exports cost the site nothing. |
| Saved picks | The visitor's browser, and the link itself | No accounts and nothing to store. |
| Hosting | Cloudflare static assets | Files are served from Cloudflare's network, not from one machine. |

## Start

```bash
npm install
npm run posters
npm run dev
```

`npm run posters` downloads about 2,800 posters into `public/p/`. They are not in this repository because they belong to their studios. Without them the site still works, and shows titles instead. Run it before you build or publish.

## Commands

- `npm run dev`: work on the site
- `npm test`: layout, link and search tests
- `npm run build`: make the finished site in `dist/`
- `npm run deploy`: check, test, build and publish to Cloudflare (needs `npx wrangler login` first)
- `npm run posters`: download any missing posters
- `npm run data -- <folder>`: rebuild the movie list from a folder holding `data.js` and `posters/`

## Before a commercial launch

TMDB's free API terms cover non-commercial use with credit. Ads, payments or a business launch need a commercial agreement with TMDB. Posters belong to their studios.
