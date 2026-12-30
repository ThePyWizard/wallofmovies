// Each template draws a finished picture (time = Infinity) and the same idea as a video.
import { clamp, ease, face, footer, headline, LIGHT, place, pool, rgba, ROOM, sheet, shine, smooth, SOFT, trim, type Ctx, type Pic, type Words } from './draw';
import { EDGE, grid, hang, pile, room, shelf, some, strips, year, type Format, type Rect } from './layout';
import { glow, MONTHS, type Movie } from './movies';

export type Job = { movies: Movie[]; images: Pic[]; format: Format; words: Words };
export type Paint = (c: Ctx, time: number) => void;
type Template = { name: string; seconds: (n: number) => number; make: (j: Job) => Paint };

const HOLD = 2.2;
const each = (n: number) => Math.min(12, Math.max(2, n * 0.32));
/** How far movie i of n has got with its entrance, from 0 to 1. */
const entrance = (time: number, i: number, n: number, span: number, takes: number) => (time === Infinity ? 1 : clamp((time - 0.25 - (n > 1 ? (i / n) * span : 0)) / takes));
const dark = (c: Ctx, W: number, H: number) => { c.globalAlpha = 1; c.fillStyle = ROOM; c.fillRect(0, 0, W, H); };
const when = (m: Movie) => `${m.day} ${MONTHS[m.month]}`;

/**
 * One movie after another, never leaving any out: `now` is on screen, `mix` is how far it has faded in over the one before.
 * Up to 108 movies fit in a minute with half a second each. Longer lists speed up a little, but stay under three changes a second so the video never strobes.
 */
export function show(n: number) {
  const d = n > 108 ? Math.max(0.36, 54 / n) : Math.max(0.5, Math.min(1.4, 12 / n));
  return { end: n * d, at: (t: number) => { const now = Math.max(0, Math.min(n - 1, Math.floor(t / d + 1e-9))); return { now, before: now - 1, mix: smooth((t - now * d) / Math.min(0.4, d * 0.6)), part: clamp((t - now * d) / d) }; } };
}

const lights: Template = {
  name: 'Lights', seconds: (n) => each(n) + HOLD + 0.5,
  make({ movies, images, format, words }) {
    const { W, H, title, foot } = room(format), n = movies.length, items = hang(n, format);
    return (c, time) => {
      dark(c, W, H);
      const lit = items.map((_, i) => ease(entrance(time, i, n, each(n), 0.45)));
      items.forEach((r, i) => shine(c, movies[i], r, lit[i] * 0.8)); // every glow goes behind every poster
      items.forEach((r, i) => { place(c, movies[i], images[i], r); if (lit[i] < 1) { c.fillStyle = rgba(ROOM, 0.76 * (1 - lit[i])); c.fillRect(r.x - 0.5, r.y - 0.5, r.w + 1, r.h + 1); } });
      headline(c, words, lit.filter((v) => v > 0.4).length === n ? words.count : lit.filter((v) => v > 0.4).length, title); footer(c, words, foot);
    };
  },
};

const filmstrip: Template = {
  name: 'Filmstrip', seconds: () => 10,
  make({ movies, images, format, words }) {
    const { W, H, foot } = room(format), n = movies.length, s = strips(n, format), rows = Math.ceil((H * 1.35) / s.step) + 1;
    const title = { x: EDGE, y: foot.y - 230, w: foot.w, h: 190 };
    return (c, time) => {
      dark(c, W, H);
      const t = time === Infinity ? 0 : time;
      c.save(); c.globalAlpha = time === Infinity ? 1 : smooth(time / 0.7);
      c.translate(W / 2, H / 2); c.rotate(-0.13); c.translate(-W / 2, -H / 2);
      for (let k = 0; k < s.k; k++) {
        const move = (k % 2 ? 1 : -1) * t * Math.max(50, s.step * 0.32) + (k % 2) * s.step * 0.5, from = Math.floor(-move / s.step);
        for (let r = from; r < from + rows; r++) {
          const i = (((r * s.stride + k) % n) + n) % n;
          place(c, movies[i], images[i], { x: s.x + k * (s.w + s.gap), y: r * s.step + move - H * 0.12, w: s.w, h: s.h });
        }
      }
      c.restore();
      const g = c.createLinearGradient(0, title.y - H * 0.24, 0, title.y + 20);
      g.addColorStop(0, rgba(ROOM, 0)); g.addColorStop(1, rgba(ROOM, 0.97));
      c.fillStyle = g; c.fillRect(0, title.y - H * 0.24, W, H);
      headline(c, words, words.count, title); footer(c, words, foot);
    };
  },
};

const spotlight: Template = {
  name: 'Spotlight', seconds: (n) => show(n).end + HOLD + 0.8,
  make({ movies, images, format, words }) {
    const { W, H, title, foot } = room(format), n = movies.length, s = show(n);
    const big = Math.min(700, (foot.y - title.y - 210) / 1.5), hero = { x: (W - big) / 2, y: title.y + 70, w: big, h: big * 1.5 };
    const fan = some(n, 7), fw = format === 'story' ? 300 : 230, gap = fan.length > 1 ? Math.min(fw * 0.8, (foot.w - fw) / (fan.length - 1)) : 0;
    const finale = (c: Ctx, p: number) => {
      const digits = String(words.count), top = title.y, tall = format === 'story' ? 430 : 330;
      c.save(); c.globalAlpha = p;
      pool(c, glow(movies[fan[Math.floor(fan.length / 2)]]), W / 2, foot.y - fw, W * 0.85, 0.42);
      c.font = face(100); const size = Math.min(tall / 0.72, (foot.w / c.measureText(digits).width) * 100);
      c.font = face(size); c.fillStyle = LIGHT; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(digits, W / 2, top + size * 0.72);
      c.font = face(100); c.font = face(Math.min(64, (foot.w / c.measureText(words.text || ' ').width) * 100)); c.fillText(words.text, W / 2, top + tall + 90);
      const y0 = top + tall + 90, y = y0 + (foot.y - y0 - fw * 1.5) / 2;
      fan.forEach((i, k) => {
        const o = k - (fan.length - 1) / 2, q = ease(p * 1.6 - Math.abs(o) * 0.08);
        c.save(); c.translate(W / 2 + o * gap * q, y + fw * 0.75 + o * o * 7 * q); c.rotate(o * 0.055 * q);
        c.fillStyle = rgba(ROOM, 0.5); c.fillRect(-fw / 2 - 5, -fw * 0.75 - 5, fw + 10, fw * 1.5 + 10); c.translate(-fw / 2, -fw * 0.75); sheet(c, movies[i], images[i], fw, fw * 1.5); c.restore();
      });
      c.restore();
    };
    return (c, time) => {
      dark(c, W, H);
      const out = time === Infinity ? 1 : smooth((time - s.end) / 0.7);
      if (out < 1) {
        const { now, before, mix, part } = s.at(time), m = movies[now];
        c.save(); c.globalAlpha = 1 - out;
        if (before >= 0) pool(c, glow(movies[before]), W / 2, H * 0.48, W * 0.95, 0.6 * (1 - mix) * (1 - out));
        pool(c, glow(m), W / 2, H * 0.48, W * 0.95, 0.6 * mix * (1 - out));
        const at = (z: number, dx: number): Rect => ({ x: hero.x + (hero.w * (1 - z)) / 2 + dx, y: hero.y + (hero.h * (1 - z)) / 2, w: hero.w * z, h: hero.h * z });
        if (before >= 0) place(c, movies[before], images[before], at(1.03 - mix * 0.05, 0), 1 - mix);
        place(c, m, images[now], at(0.98 + part * 0.05, (1 - ease(mix)) * 60), mix);
        c.globalAlpha = (1 - out) * mix; c.textAlign = 'center'; c.fillStyle = LIGHT; c.font = face(46); c.fillText(trim(c, m.name, foot.w), W / 2, hero.y + hero.h + 74);
        c.fillStyle = SOFT; c.font = face(28, 400); c.fillText(when(m), W / 2, hero.y + hero.h + 116);
        c.globalAlpha = 1 - out; c.fillStyle = LIGHT; c.font = face(38); c.fillText(`${now + 1} of ${words.count}`, W / 2, title.y + 34);
        c.restore();
      }
      if (out > 0) finale(c, out);
      footer(c, words, foot);
    };
  },
};

const cinema: Template = {
  name: 'Cinema', seconds: (n) => show(n).end + HOLD + 0.6,
  make({ movies, images, format, words }) {
    const { W, H, title, foot } = room(format), n = movies.length, s = show(n), sw = W - 100, sh = 600;
    const screen = { x: 50, y: title.y + (format === 'story' ? 210 : 150), w: sw, h: sh }, mid = screen.y + sh / 2;
    const all = grid(n, { x: screen.x + 26, y: screen.y + 26, w: sw - 52, h: sh - 52 }, 0.05), line = { ...foot, y: screen.y + sh + 34 };
    const seats = (c: Ctx, tint: string) => {
      const y0 = line.y + 90, rows = 4;
      for (let r = 0; r < rows; r++) {
        const w = 118 + r * 44, y = y0 + (H - y0) * [0, 0.16, 0.38, 0.66][r], g = c.createLinearGradient(0, y, 0, y + w * 0.9);
        g.addColorStop(0, rgba(tint, 0.34 - r * 0.075)); g.addColorStop(0.1, '#11141b'); g.addColorStop(1, '#07080c');
        for (let x = W / 2 - w * 1.08 * (Math.ceil(W / w / 2) + (r % 2 ? 0.5 : 0)); x < W; x += w * 1.08) { c.fillStyle = g; c.beginPath(); c.roundRect(x, y, w, H, [w * 0.26, w * 0.26, 0, 0]); c.fill(); }
      }
    };
    return (c, time) => {
      dark(c, W, H);
      const out = time === Infinity ? 1 : smooth((time - s.end) / 0.6), { now, before, mix } = s.at(time === Infinity ? 0 : time), m = movies[time === Infinity ? Math.floor(n / 2) : now];
      pool(c, glow(m), W / 2, mid, W * 1.05, 0.5); seats(c, glow(m));
      c.fillStyle = '#05060a'; c.fillRect(screen.x, screen.y, sw, sh);
      const slide = (i: number, a: number) => {
        if (a <= 0) return;
        const f = movies[i], ph = sh - 90, pw = ph / 1.5, tx = screen.x + 45 + pw + 50, tw = screen.x + sw - 45 - tx;
        c.save(); c.globalAlpha = a; c.beginPath(); c.rect(screen.x, screen.y, sw, sh); c.clip();
        c.fillStyle = '#0d1016'; c.fillRect(screen.x, screen.y, sw, sh); pool(c, glow(f), screen.x + 45 + pw / 2, mid, sw * 0.8, 0.75);
        place(c, f, images[i], { x: screen.x + 45, y: screen.y + 45, w: pw, h: ph });
        c.font = face(56); let size = 60, lines = [f.name];
        for (; size > 24; size -= 2) { c.font = face(size); lines = []; let l = ''; for (const word of f.name.split(/\s+/)) { const next = l ? l + ' ' + word : word; if (l && c.measureText(next).width > tw) { lines.push(l); l = word; } else l = next; } lines.push(l); if (lines.length * size * 1.16 < sh - 200 && lines.every((x) => c.measureText(x).width <= tw)) break; }
        const y = mid - (lines.length * size * 1.16 + 50) / 2; c.fillStyle = LIGHT; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
        lines.forEach((x, j) => c.fillText(x, tx, y + size * (0.86 + j * 1.16))); c.fillStyle = SOFT; c.font = face(30, 400); c.fillText(when(f), tx, y + lines.length * size * 1.16 + 40);
        c.restore();
      };
      if (out < 1) { if (before >= 0) slide(before, 1 - mix * 2); slide(now, before < 0 ? mix : mix * 2 - 1); } // the screen goes dark between movies, so titles never overlap
      if (out > 0) { c.save(); c.globalAlpha = out; c.fillStyle = '#05060a'; c.fillRect(screen.x, screen.y, sw, sh); all.forEach((r, i) => place(c, movies[i], images[i], r)); c.restore(); }
      headline(c, words, out > 0 ? words.count : now + 1, title); footer(c, words, line);
    };
  },
};

const calendar: Template = {
  name: 'Year', seconds: () => 9.5,
  make({ movies, images, format, words }) {
    const { W, H, title, foot } = room(format), n = movies.length, { cells, items } = year(movies.map((m) => m.month), format), nth = Array<number>(12).fill(0);
    const start = movies.map((m) => m.month * 0.52 + (nth[m.month]++ / Math.max(1, cells[m.month].count)) * 0.45);
    return (c, time) => {
      dark(c, W, H);
      const lit = start.map((s) => (time === Infinity ? 1 : ease((time - 0.3 - s) / 0.45)));
      items.forEach((r, i) => shine(c, movies[i], r, lit[i] * 0.55));
      cells.forEach((b, i) => {
        const on = b.count ? (time === Infinity ? 1 : smooth((time - 0.3 - i * 0.52) / 0.4)) : 0;
        c.globalAlpha = 0.38 + on * 0.62; c.fillStyle = b.count ? LIGHT : SOFT; c.font = face(30); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(MONTHS[i], b.x, b.y + 28);
      });
      c.globalAlpha = 1;
      items.forEach((r, i) => place(c, movies[i], images[i], { ...r, y: r.y + (1 - lit[i]) * 18 }, lit[i]));
      const seen = lit.filter((v) => v > 0.4).length;
      headline(c, words, seen === n ? words.count : seen, title); footer(c, words, foot);
    };
  },
};

const spines: Template = {
  name: 'Shelf', seconds: (n) => each(n) + HOLD + 0.7,
  make({ movies, images, format, words }) {
    const { W, H, title, foot } = room(format), n = movies.length, roll = (i: number) => ((i + 1) * 0.618034) % 1;
    const turned = movies.map((_, i) => !!images[i] && (n < 4 || i % 4 === 1)), { u, boards, items } = shelf(movies.map((_, i) => 0.13 + roll(i) * 0.06), turned, format);
    const ink = movies.map((m) => { const v = parseInt(glow(m).slice(1), 16); return (0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255 > 0.55 ? '#14161c' : '#ffffff'; });
    return (c, time) => {
      dark(c, W, H);
      const p = items.map((_, i) => entrance(time, i, n, each(n), 0.55));
      items.forEach((r, i) => turned[i] && shine(c, movies[i], r, ease(p[i]) * 0.6));
      for (const y of boards) { const g = c.createLinearGradient(EDGE, 0, W - EDGE, 0); g.addColorStop(0, '#2a303c'); g.addColorStop(0.5, '#4a5263'); g.addColorStop(1, '#2a303c'); c.fillStyle = g; c.fillRect(EDGE - 14, y, W - 2 * EDGE + 28, Math.max(2, u * 0.022)); }
      items.forEach((r, i) => {
        if (p[i] <= 0) return;
        const drop = (1 - ease(p[i])) * -u * 0.3, a = clamp(p[i] * 2.5);
        if (turned[i]) return place(c, movies[i], images[i], { ...r, y: r.y + drop }, a);
        const h = u * (0.84 + roll(i + 7) * 0.14), y = r.y + u - h + drop, size = Math.min(r.w * 0.5, u * 0.075);
        c.save(); c.globalAlpha = a; c.fillStyle = glow(movies[i]); c.fillRect(r.x, y, r.w, h);
        c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(r.x, y, Math.max(1, r.w * 0.05), h); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(r.x + r.w * 0.93, y, r.w * 0.07, h);
        if (size > 5) { c.translate(r.x + r.w / 2, y + h * 0.06); c.rotate(Math.PI / 2); c.fillStyle = ink[i]; c.font = face(size, 500); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(trim(c, movies[i].name, h * 0.88), 0, 0); }
        c.restore();
      });
      const seen = p.filter((v) => v > 0.4).length;
      headline(c, words, seen === n ? words.count : seen, title); footer(c, words, foot);
    };
  },
};

const heap: Template = {
  name: 'Pile', seconds: (n) => each(n) + HOLD + 0.6,
  make({ movies, images, format, words }) {
    const { W, H, title, foot, area } = room(format), n = movies.length, items = pile(n, format);
    return (c, time) => {
      dark(c, W, H);
      const p = items.map((_, i) => entrance(time, i, n, each(n), 0.4)), last = Math.max(0, p.filter((v) => v > 0).length - 1);
      pool(c, glow(movies[last]), W / 2, area.y + area.h / 2, W * 0.9, 0.4);
      items.forEach((r, i) => {
        if (p[i] <= 0) return;
        const e = ease(p[i]), z = 1 + (1 - e) * 0.55, b = Math.max(2, r.w * 0.02);
        c.save(); c.globalAlpha = clamp(p[i] * 3); c.translate(r.x + r.w / 2, r.y + r.h / 2); c.rotate(r.r + (1 - e) * (i % 2 ? 0.25 : -0.25)); c.scale(z, z); c.translate(-r.w / 2, -r.h / 2);
        c.fillStyle = 'rgba(5,6,10,.45)'; c.fillRect(-b * 1.5, -b * 0.5, r.w + b * 3, r.h + b * 3); sheet(c, movies[i], images[i], r.w, r.h); c.restore();
      });
      const seen = p.filter((v) => v > 0.4).length;
      headline(c, words, seen === n ? words.count : seen, title); footer(c, words, foot);
    };
  },
};

const credits: Template = {
  name: 'Credits', seconds: (n) => Math.min(13, 6 + n * 0.12) + HOLD,
  make({ movies, images: _, format, words }) {
    const { W, H, title, foot, area } = room(format), n = movies.length, roll = Math.min(13, 6 + n * 0.12);
    // the picture fits every name; the video can use bigger letters because it moves
    let still = { cols: 1, size: 0 };
    for (let cols = 1; cols <= 5; cols++) { const size = Math.min(52, area.h / Math.ceil(n / cols) / 1.5, area.w / cols / (cols === 1 ? 12 : 9.5)); if (size > still.size * 1.35) still = { cols, size }; } // another column has to earn it, because it cuts names short
    const vc = n > 120 ? 3 : n > 40 ? 2 : 1, vs = [0, 50, 32, 23][vc], vh = Math.ceil(n / vc) * vs * 1.7;
    const list = (c: Ctx, cols: number, size: number, y: number, lead: number) => {
      const w = (W - 2 * EDGE) / cols, per = Math.ceil(n / cols);
      c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = face(size); c.fillStyle = LIGHT;
      movies.forEach((m, i) => { const at = y + (i % per) * lead + size; if (at > -size && at < H + size) c.fillText(trim(c, m.name, w - (cols > 1 ? size * 0.8 : 0)), EDGE + w * (Math.floor(i / per) + 0.5), at); });
    };
    const mood = (c: Ctx, t: number) => { const a = movies[Math.min(n - 1, Math.floor(t * n))], b = movies[Math.min(n - 1, Math.floor((1 - t) * (n - 1)))]; pool(c, glow(a), W * 0.12, H * 0.3, W * 0.9, 0.3); pool(c, glow(b), W * 0.92, H * 0.72, W * 0.9, 0.3); };
    return (c, time) => {
      dark(c, W, H);
      if (time === Infinity) {
        mood(c, 0); headline(c, words, words.count, title, 'center');
        const lead = still.size * 1.5; list(c, still.cols, still.size, area.y + (area.h - Math.ceil(n / still.cols) * lead) / 2, lead); footer(c, words, foot);
        return;
      }
      const p = clamp(time / roll), out = smooth((time - roll + 0.5) / 0.8);
      mood(c, 0); list(c, vc, vs, H - p * (vh + H), vs * 1.7);
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, ROOM); g.addColorStop(0.16, rgba(ROOM, 0)); g.addColorStop(0.8, rgba(ROOM, 0)); g.addColorStop(1, ROOM); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.save(); c.globalAlpha = out; headline(c, words, words.count, { ...title, y: H / 2 - 70 }, 'center'); footer(c, words, foot); c.restore();
    };
  },
};

export const TEMPLATES = { lights, spotlight, cinema, filmstrip, year: calendar, shelf: spines, pile: heap, credits } satisfies Record<string, Template>;
export type TemplateName = keyof typeof TEMPLATES;
export const isTemplate = (v: unknown): v is TemplateName => typeof v === 'string' && Object.hasOwn(TEMPLATES, v);
