import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { fonts, poster, type Pic } from '../lib/draw';
import { SIZES, some, type Format } from '../lib/layout';
import { byDate, find, type Movie } from '../lib/movies';
import { encode, type Look, type Wall } from '../lib/share';
import { useWall } from '../lib/store';
import { TEMPLATES, type Paint, type TemplateName } from '../lib/templates';
import Rendering from './Rendering';
import { canRecord, download, record, toInstagram } from './save';

type Mode = 'image' | 'video';
const FORMATS: Record<Format, string> = { story: 'Stories and Reels', post: 'the feed' };
const NAMES = Object.keys(TEMPLATES) as TemplateName[];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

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

/** The preview screen: plays the video, or shows the picture. */
function Screen({ canvas, template, paint, seconds, format, label, mode, setMode, playing, setPlaying, locked }: {
  canvas: RefObject<HTMLCanvasElement | null>; template: TemplateName; paint: Paint | null; seconds: number; format: Format; label: string;
  mode: Mode; setMode: (m: Mode) => void; playing: boolean; setPlaying: (p: boolean) => void; locked: boolean;
}) {
  const at = useRef(0), bar = useRef<HTMLInputElement>(null), read = useRef<HTMLSpanElement>(null), { W, H } = SIZES[format];
  const show = (t: number) => { if (bar.current) { bar.current.value = String(t); bar.current.style.setProperty('--at', (t / seconds) * 100 + '%'); } if (read.current) read.current.textContent = `${clock(t)} / ${clock(seconds)}`; };
  useEffect(() => { at.current = 0; }, [template]);
  useEffect(() => {
    if (!paint || locked) return;
    const c = canvas.current!.getContext('2d')!;
    if (mode === 'image') return paint(c, Infinity);
    if (at.current >= seconds) at.current = 0;
    let raf = 0, then = performance.now();
    const step = (now: number) => {
      at.current += Math.max(0, Math.min(0.1, (now - then) / 1000)); then = now; // a frame's time can be a little before `then`
      if (at.current >= seconds) at.current = 0;
      paint(c, at.current); show(at.current); raf = requestAnimationFrame(step);
    };
    paint(c, at.current); show(at.current);
    if (playing) raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [paint, mode, playing, seconds, locked, format]);
  const video = mode === 'video', toggle = () => { if (paint && video && !locked) setPlaying(!playing); };
  return (
    <div className="screen">
      <div className="glass">
        <canvas ref={canvas} width={W} height={H} style={{ aspectRatio: `${W}/${H}` }} onClick={toggle} role="img" aria-label={label} />
        {!paint && <p className="wait" role="status">Lighting your wall…</p>}
        {paint && video && !playing && !locked && <span className="big" aria-hidden="true" />}
      </div>
      <div className="player">
        <div className="modes" role="group" aria-label="Preview">
          {(['video', 'image'] as const).map((m) => <button key={m} aria-pressed={mode === m} disabled={locked} onClick={() => { at.current = 0; setMode(m); if (m === 'video' && !calm()) setPlaying(true); }}>{m === 'video' ? 'Video' : 'Image'}</button>)}
        </div>
        <div className="reel" hidden={!video}>
          <button className={playing ? 'play on' : 'play'} aria-label={playing ? 'Pause' : 'Play'} disabled={!paint || locked} onClick={toggle} />
          <input ref={bar} type="range" min={0} max={seconds} step={0.01} defaultValue={0} aria-label="Position in the video" disabled={!paint || locked}
            onChange={(e) => { at.current = Math.min(Number(e.target.value), seconds - 0.01); setPlaying(false); paint?.(canvas.current!.getContext('2d')!, at.current); show(at.current); }} />
          <span ref={read} className="time">{clock(0)} / {clock(seconds)}</span>
        </div>
      </div>
    </div>
  );
}

/** Small stills of every template, made from the visitor's own movies. */
function Templates({ movies, images, format, value, locked, onPick }: { movies: Movie[]; images: Map<string, Pic>; format: Format; value: TemplateName; locked: boolean; onPick: (t: TemplateName) => void }) {
  const box = useRef<HTMLDivElement>(null), { W, H } = SIZES[format];
  useEffect(() => {
    // a handful of movies is enough at this size, and one template per frame keeps the page responsive
    const list = some(movies.length, 21).map((i) => movies[i]), job = { movies: list, images: list.map((m) => images.get(m.id) ?? null), format, words: { count: movies.length, text: 'movies I watched in 2026', name: '' } };
    let i = 0, raf = requestAnimationFrame(function next() {
      const c = box.current?.querySelectorAll('canvas')[i];
      if (!c) return;
      const g = c.getContext('2d')!; g.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
      TEMPLATES[NAMES[i++]].make(job)(g, Infinity);
      raf = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(raf);
  }, [movies, images, format]);
  return (
    <div className="templates" ref={box} role="group" aria-label="Templates">
      {NAMES.map((t) => <button key={t} aria-pressed={value === t} disabled={locked} onClick={(e) => { onPick(t); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm() ? 'auto' : 'smooth' }); }}><canvas width={216} height={Math.round((216 * H) / W)} aria-hidden="true" /><span>{TEMPLATES[t].name}</span></button>)}
    </div>
  );
}

export default function Maker({ shared, onBack }: { shared?: Wall; onBack: () => void }) {
  const mine = useWall(), wall: Wall = shared ?? mine, { template, format, text, name } = wall, custom = mine.custom;
  const canvas = useRef<HTMLCanvasElement>(null), stop = useRef<AbortController | null>(null), made = useRef<{ key: string; file: File } | null>(null);
  const [images, setImages] = useState<Map<string, Pic>>(new Map()), [ready, setReady] = useState(false), [note, setNote] = useState(''), [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<Mode>('video'), [playing, setPlaying] = useState(() => !calm()), [done, setDone] = useState('');
  const [scene, setScene] = useState<'' | 'making' | 'ready' | 'saved'>(''), tick = useRef<((t: number) => void) | null>(null);

  const movies = useMemo(() => wall.picks.map((id) => find(id, custom)).filter((m): m is Movie => !!m).sort(byDate), [wall.picks, custom]);
  const letters = text + name + movies.map((m) => m.name).join('');
  useEffect(() => { void fonts(letters).then(() => setReady(true)); }, [letters]);
  useEffect(() => {
    let live = true;
    void Promise.all(movies.map(async (m) => [m.id, await poster(m)] as const)).then((all) => { if (live) setImages(new Map(all)); });
    return () => { live = false; };
  }, [movies]);
  useEffect(() => () => stop.current?.abort(), []);
  const loaded = ready && movies.length > 0 && movies.every((m) => images.has(m.id));
  const words = useMemo(() => ({ count: movies.length, text: movies.length === 1 ? text.replace(/^(movie|film)s\b/i, '$1') : text, name }), [movies, text, name]);
  const paint = useMemo(() => (loaded ? TEMPLATES[template].make({ movies, images: movies.map((m) => images.get(m.id) ?? null), format, words }) : null), [loaded, template, movies, images, format, words]);
  const seconds = TEMPLATES[template].seconds(movies.length), key = [mode, template, format, text, name, wall.picks.join('.')].join('|');

  const look = (l: Partial<Look>) => { setNote(''); mine.look(l); };
  const missing = movies.filter((m) => (m.poster || m.img) && images.get(m.id) === null).length;
  const caveat = missing ? ` ${missing} ${missing === 1 ? 'poster' : 'posters'} didn’t load, so ${missing === 1 ? 'its title is' : 'their titles are'} shown instead.` : '';

  /** Makes the picture or video once, then reuses it for both saving and sharing. */
  const file = async () => {
    if (made.current?.key === key) return made.current.file;
    const c = canvas.current!, title = `wallofmovies-${template}-${format}`;
    let f: File | null = null;
    setBusy(true);
    try {
      if (mode === 'image') {
        const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));
        if (!b) throw new Error('no image');
        f = new File([b], title + '.png', { type: 'image/png' });
      } else {
        const ac = (stop.current = new AbortController()), g = c.getContext('2d')!;
        setNote(''); setScene('making');
        const v = await record(c, seconds, (t) => { paint!(g, t); tick.current?.(t); }, ac.signal);
        if (v) f = new File([v.blob], `${title}.${v.ext}`, { type: v.blob.type });
      }
      if (f) { made.current = { key, file: f }; setDone(key); }
      return f;
    } finally { stop.current = null; setBusy(false); }
  };
  const webm = (f: File) => (f.name.endsWith('webm') ? ' This browser only makes WebM, which Instagram may refuse. Chrome or Safari can make an MP4.' : '');
  const attempt = async (work: () => Promise<void>) => {
    try { await work(); } catch { setScene(''); setNote(mode === 'image' ? 'The image couldn’t be made. Try again.' : 'The video couldn’t be made in this browser. You can still use the image.'); }
  };
  const cancelled = () => { setScene(''); setNote('Video cancelled.'); };
  const save = () => attempt(async () => {
    const f = await file();
    if (!f) return cancelled();
    download(f, f.name); if (mode === 'video') setScene('saved');
    setNote(`${mode === 'image' ? 'Image' : 'Video'} saved to your downloads.` + webm(f) + caveat);
  });
  const share = () => attempt(async () => {
    const fresh = made.current?.key !== key, f = await file();
    if (!f) return cancelled();
    // browsers only open the share menu straight after a tap, and making a video takes longer than that
    if (fresh && mode === 'video') { setScene('ready'); return setNote(('One more tap to post it.' + webm(f) + caveat).trim()); }
    const how = await toInstagram(f);
    setNote(how === 'opened' ? 'Saved to your downloads, and Instagram is open in a new tab. Choose Create there and pick the file.' : how === 'shared' ? 'Sent.' : 'Not sent. Tap again when you’re ready, then pick Instagram from the menu.');
  });
  const link = async () => {
    const url = location.origin + location.pathname + encode(wall), own = movies.filter((m) => m.id.startsWith('c-')).length;
    try { await navigator.clipboard.writeText(url); setNote('Link copied. Anyone who opens it sees this wall.' + (own ? ` ${own} you added yourself can’t travel in a link.` : '')); }
    catch { prompt('Copy this link', url); }
  };
  const cannot = mode === 'video' && !canRecord(), off = !paint || busy || cannot;
  return (
    <main className={`maker ${format}${shared ? ' theirs' : ''}`}>
      <button className="link back" onClick={onBack}>{shared ? 'wallofmovies' : 'Back to movies'}</button>
      <Screen canvas={canvas} template={template} paint={paint} seconds={seconds} format={format} mode={mode} setMode={(m) => { setMode(m); setNote(''); }} playing={playing} setPlaying={setPlaying} locked={busy}
        label={`${TEMPLATES[template].name} wall, ${movies.length} ${words.text}: ${movies.slice(0, 40).map((m) => m.name).join(', ')}`} />
      {shared ? (
        <div className="say">
          <p className="line">{name.trim() ? `${name.trim().replace(/^@*/, '@')} shared this wall.` : 'Someone shared this wall.'}</p>
          <div className="acts"><button className="go" onClick={onBack}>Make your own wall</button></div>
        </div>
      ) : <>
        <Templates movies={movies} images={images} format={format} value={template} locked={busy || !loaded} onPick={(t) => { look({ template: t }); if (mode === 'video' && !calm()) setPlaying(true); }} />
        <div className="say">
          <p className="line">
            For <span className="tied"><Choice label="Where it’s for" value={format} options={FORMATS} onChange={(v) => look({ format: v })} />.</span>{' '}
            It says {movies.length} <Blank label="Words on the wall" value={text} hint="movies" max={60} onChange={(v) => look({ text: v })} /> and it’s by{' '}
            <span className="tied"><Blank label="Your handle" value={name} hint="@yourname" max={31} onChange={(v) => look({ name: v })} />.</span>
          </p>
          <div className="dock">
            <p className="note" role="status">{cannot ? 'This browser can’t make videos. Switch to Image, or open the site in Chrome or Safari.' : note}</p>
            <div className="acts">
              <button className="go" disabled={off} onClick={share}>{mode === 'video' && done === key ? 'Send to Instagram' : 'Share to Instagram'}</button>
              <button className="go line2" disabled={off} onClick={save}>Save {mode}</button>
              <button className="go line2" disabled={busy} onClick={link}>Copy link</button>
            </div>
          </div>
        </div>
      </>}
      {scene && <Rendering source={canvas} tick={tick} seconds={seconds} format={format} movies={movies} ready={scene !== 'making'} saved={scene === 'saved'} note={note}
        onCancel={() => stop.current?.abort()} onClose={() => setScene('')} onShare={share} onSave={save} />}
    </main>
  );
}
