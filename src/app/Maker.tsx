import { useEffect, useMemo, useRef, useState } from 'react';
import { draw, fonts, length, poster } from '../lib/draw';
import { hang, SIZES, type Format } from '../lib/layout';
import { byDate, find, glow, small, type Movie } from '../lib/movies';
import { encode, type Look, type Wall } from '../lib/share';
import { useWall } from '../lib/store';
import { canRecord, download, record } from './save';

const FORMATS: Record<Format, string> = { story: 'Stories and Reels', post: 'the feed' };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Record<T, string>; onChange: (v: T) => void }) {
  return (
    <span className="choice"><span aria-hidden="true">{options[value]}</span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>{(Object.keys(options) as T[]).map((k) => <option key={k} value={k}>{options[k]}</option>)}</select>
    </span>
  );
}
function Blank({ label, value, hint, max, onChange }: { label: string; value: string; hint: string; max: number; onChange: (v: string) => void }) {
  return <span className="blank" data-value={value || hint}><input aria-label={label} value={value} placeholder={hint} maxLength={max} size={1} onChange={(e) => onChange(e.target.value)} /></span>;
}

export default function Maker({ shared, from, onBack }: { shared?: Wall; from: Map<string, DOMRect>; onBack: () => void }) {
  const mine = useWall(), wall: Wall = shared ?? mine, { format, text, name } = wall, custom = mine.custom;
  const canvas = useRef<HTMLCanvasElement>(null), stop = useRef<AbortController | null>(null), entering = useRef(!shared && from.size > 0 && !calm());
  const [images, setImages] = useState<Map<string, HTMLImageElement | null>>(new Map()), [ready, setReady] = useState(false), [note, setNote] = useState(''), [busy, setBusy] = useState<'' | 'image' | 'video'>('');

  const movies = useMemo(() => wall.picks.map((id) => find(id, custom)).filter((m): m is Movie => !!m).sort(byDate), [wall.picks, custom]);
  const scene = useMemo(() => hang(movies.length, format), [movies, format]);
  const words = { count: movies.length, text: movies.length === 1 ? text.replace(/^(movie|film)s\b/i, '$1') : text, name };
  const art = () => movies.map((m) => images.get(m.id) ?? null);

  useEffect(() => { void fonts(text + name + movies.map((m) => m.name).join('')).then(() => setReady(true)); }, [text, name, movies]);
  useEffect(() => {
    let live = true;
    void Promise.all(movies.map(async (m) => [m.id, await poster(m)] as const)).then((all) => { if (live) setImages(new Map(all)); });
    return () => { live = false; };
  }, [movies]);
  const loaded = ready && movies.every((m) => images.has(m.id));

  useEffect(() => {
    if (loaded && !busy) draw(canvas.current!.getContext('2d')!, scene, movies, art(), words);
  });
  useEffect(() => () => stop.current?.abort(), []);

  // Lit posters fly from the rows to their place on the wall.
  useEffect(() => {
    if (!loaded || !entering.current) return;
    entering.current = false;
    const c = canvas.current!, box = c.getBoundingClientRect(), k = box.width / scene.W;
    const flights = scene.items.map((it, i) => ({ ...it, m: movies[i] })).filter((it) => from.has(it.m.id)).slice(0, 70).map((it, n) => {
      const m = it.m, a = from.get(m.id)!, e = document.createElement('div'), src = small(m);
      e.className = 'flight'; e.style.setProperty('--glow', glow(m)); if (src) e.style.backgroundImage = `url("${src}")`;
      Object.assign(e.style, { left: box.left + it.x * k + 'px', top: box.top + it.y * k + 'px', width: it.w * k + 'px', height: it.h * k + 'px' });
      document.body.append(e);
      const dx = a.left - box.left - it.x * k, dy = a.top - box.top - it.y * k;
      return e.animate([{ transform: `translate(${dx}px,${dy}px) scale(${a.width / (it.w * k)},${a.height / (it.h * k)})` }, { transform: 'none' }], { duration: 750, delay: Math.min(n * 18, 500), easing: 'cubic-bezier(.3,.9,.25,1)', fill: 'both' }).finished.catch(() => {}).then(() => e);
    });
    c.animate([{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], { duration: 1250 });
    void Promise.all(flights).then((all) => all.forEach((e) => e.remove()));
  }, [loaded]);

  const look = (l: Partial<Look>) => { setNote(''); mine.look(l); };
  const missing = movies.filter((m) => (m.poster || m.img) && images.get(m.id) === null).length;
  const caveat = missing ? ` ${missing} ${missing === 1 ? 'poster' : 'posters'} didn’t load, so ${missing === 1 ? 'its title is' : 'their titles are'} shown instead.` : '';
  const file = `wallofmovies-${format}`;
  const image = async () => {
    setBusy('image');
    try {
      const b = await new Promise<Blob | null>((ok) => canvas.current!.toBlob(ok, 'image/png'));
      if (!b) throw new Error();
      download(b, file + '.png'); setNote('Image saved to your downloads.' + caveat);
    } catch { setNote('The image couldn’t be saved. Try again.'); }
    setBusy('');
  };
  const video = async () => {
    const ac = (stop.current = new AbortController()), c = canvas.current!, g = c.getContext('2d')!, pics = art();
    setBusy('video');
    try {
      const v = await record(c, length(movies.length), (t) => draw(g, scene, movies, pics, words, t), (t, all) => setNote(`Recording, ${Math.floor(t)} of ${Math.round(all)} seconds. Keep this tab open.`), ac.signal);
      if (v) { download(v.blob, `${file}.${v.ext}`); setNote('Video saved to your downloads.' + (v.ext === 'webm' ? ' This browser only makes WebM, which Instagram may refuse. Chrome or Safari can make an MP4.' : '') + caveat); }
      else setNote('Video cancelled.');
    } catch { setNote('The video couldn’t be recorded in this browser. You can still save the image.'); }
    stop.current = null; setBusy('');
  };
  const link = async () => {
    const url = location.origin + location.pathname + encode(wall), own = movies.filter((m) => m.id.startsWith('c-')).length;
    try { await navigator.clipboard.writeText(url); setNote('Link copied. Anyone who opens it sees this wall.' + (own ? ` ${own} you added yourself can’t travel in a link.` : '')); }
    catch { prompt('Copy this link', url); }
  };
  const { W, H } = SIZES[format];
  return (
    <main className={'maker ' + format}>
      <button className="link back" onClick={onBack}>{shared ? 'wallofmovies' : 'Back to movies'}</button>
      <div className="frame"><canvas ref={canvas} width={W} height={H} style={{ aspectRatio: `${W}/${H}` }} role="img" aria-label={`${movies.length} ${words.text}: ${movies.slice(0, 40).map((m) => m.name).join(', ')}`} /></div>
      <div className="say">
        {shared ? <>
          <p className="line">{name.trim() ? `${name.trim().replace(/^@*/, '@')} shared this wall.` : 'Someone shared this wall.'}</p>
          <div className="acts"><button className="go" onClick={onBack}>Make your own wall</button></div>
        </> : <>
          <p className="line">
            For <span className="tied"><Choice label="Where it’s for" value={format} options={FORMATS} onChange={(v) => look({ format: v })} />.</span>{' '}
            It says {movies.length} <Blank label="Words on the wall" value={text} hint="movies" max={60} onChange={(v) => look({ text: v })} /> and it’s by{' '}
            <span className="tied"><Blank label="Your handle" value={name} hint="@yourname" max={31} onChange={(v) => look({ name: v })} />.</span>
          </p>
          <div className="acts">
            {busy === 'video' ? <button className="go" onClick={() => stop.current?.abort()}>Cancel</button> : <>
              <button className="go" disabled={!loaded || !!busy} onClick={image}>Save image</button>
              {canRecord() && <button className="go line2" disabled={!loaded || !!busy} onClick={video}>Save video</button>}
              <button className="go line2" disabled={!!busy} onClick={link}>Copy link</button></>}
          </div>
          <p className="note" role="status">{loaded ? note : 'Lighting your wall…'}</p>
        </>}
      </div>
    </main>
  );
}
