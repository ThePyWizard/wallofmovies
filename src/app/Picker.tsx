import { memo, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { glow, MONTHS, MOVIES, search, small, type Movie } from '../lib/movies';
import { useWall } from '../lib/store';
import { AddMovie, Credits } from './Dialogs';

const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const SPARE = 4, PAGE = 60;
// where the visitor was, so coming back from the wall doesn't lose their place
const place = { page: 0, rows: new Map<number, number>() };

const Lamp = memo(function Lamp({ m, on, i, toggle }: { m: Movie; on: boolean; i?: number; toggle: (id: string) => void }) {
  const [bad, setBad] = useState(false), src = bad ? undefined : small(m);
  return (
    <button className="lamp" data-id={m.id} aria-pressed={on} aria-label={`${m.name}, ${m.day} ${MONTHS[m.month]}`} title={m.name} style={{ '--glow': glow(m), '--i': i } as CSSProperties} onClick={() => toggle(m.id)}>
      {src ? <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} /> : <span className="typed">{m.name}</span>}
    </button>
  );
});

/** One month. Only the posters near the visible part of the row are in the page. */
const Row = memo(function Row({ month, movies, on, toggle }: { month: number; movies: Movie[]; on: Set<string>; toggle: (id: string) => void }) {
  const strip = useRef<HTMLDivElement>(null), run = useRef<HTMLDivElement>(null);
  const [see, setSee] = useState({ a: 0, b: 12, start: true, end: false });
  useIso(() => {
    const el = strip.current!;
    let frame = 0;
    const read = () => {
      frame = 0;
      const step = run.current!.offsetWidth / movies.length, x = el.scrollLeft;
      if (!step) return;
      const next = { a: Math.max(0, Math.floor(x / step) - SPARE), b: Math.ceil((x + el.clientWidth) / step) + SPARE, start: x < 4, end: x > el.scrollWidth - el.clientWidth - 4 };
      place.rows.set(month, x);
      setSee((s) => (s.a === next.a && s.b === next.b && s.start === next.start && s.end === next.end ? s : next));
    };
    const onScroll = () => { frame ||= requestAnimationFrame(read); };
    el.scrollLeft = place.rows.get(month) ?? 0;
    const o = new ResizeObserver(read);
    o.observe(el); el.addEventListener('scroll', onScroll, { passive: true });
    return () => { o.disconnect(); el.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); };
  }, [month, movies.length]);
  const page = (d: number) => strip.current!.scrollBy({ left: d * strip.current!.clientWidth * 0.8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  return (
    <section className="month" aria-label={MONTHS[month]}>
      <div className="head">
        <h2>{MONTHS[month]}</h2>
        <div className="arrows">
          <button className="arrow" aria-label={`Earlier in the ${MONTHS[month]} row`} disabled={see.start} onClick={() => page(-1)} />
          <button className="arrow next" aria-label={`More from ${MONTHS[month]}`} disabled={see.end} onClick={() => page(1)} />
        </div>
      </div>
      <div className="strip" ref={strip} tabIndex={-1}>
        <div className="run" ref={run} style={{ '--n': movies.length } as CSSProperties}>
          {movies.slice(see.a, see.b).map((m, j) => <Lamp key={m.id} m={m} i={see.a + j} on={on.has(m.id)} toggle={toggle} />)}
        </div>
      </div>
    </section>
  );
});

function Found({ movies, on, toggle }: { movies: Movie[]; on: Set<string>; toggle: (id: string) => void }) {
  const [n, setN] = useState(PAGE), end = useRef<HTMLDivElement>(null), more = n < movies.length;
  useEffect(() => {
    if (!more) return;
    const o = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setN((v) => v + PAGE), { rootMargin: '800px' });
    o.observe(end.current!);
    return () => o.disconnect();
  }, [n, more]);
  return <><div className="found">{movies.slice(0, n).map((m) => <Lamp key={m.id} m={m} on={on.has(m.id)} toggle={toggle} />)}</div>{more && <div ref={end} />}</>;
}

export default function Picker({ onBuild }: { onBuild: (from: Map<string, DOMRect>) => void }) {
  const { picks, custom, toggle, clear } = useWall();
  const [text, setText] = useState(''), q = useDeferredValue(text.trim()), [adding, setAdding] = useState(false), [credits, setCredits] = useState(false);
  const on = useMemo(() => new Set(picks), [picks]);
  const all = useMemo(() => [...custom, ...MOVIES], [custom]);
  const months = useMemo(() => MONTHS.map((_, i) => all.filter((m) => m.month === i)), [all]);
  const found = useMemo(() => (q ? search(all, q) : []), [all, q]);
  useIso(() => { scrollTo(0, place.page); }, []);

  const build = () => {
    const from = new Map<string, DOMRect>();
    document.querySelectorAll<HTMLElement>('.lamp[aria-pressed=true]').forEach((e) => {
      const b = e.getBoundingClientRect();
      if (b.right > 0 && b.left < innerWidth && b.bottom > 0 && b.top < innerHeight) from.set(e.dataset.id!, b);
    });
    place.page = q ? 0 : scrollY;
    onBuild(from);
  };
  return (
    <>
      <header className="bar">
        <h1>wallofmovies</h1>
        <input type="search" spellCheck={false} autoComplete="off" value={text} onChange={(e) => { setText(e.target.value); scrollTo(0, 0); }} placeholder="Search" aria-label="Search movies" />
        <button className="link" disabled={!picks.length} onClick={build}>Your wall, {picks.length}</button>
      </header>
      <main>
        {q ? <>
          <p className="hint" role="status">{found.length ? `${found.length} ${found.length === 1 ? 'movie' : 'movies'}.` : 'No match.'} <button className="link" onClick={() => setAdding(true)}>Add one yourself</button></p>
          <Found key={q} movies={found} on={on} toggle={toggle} />
        </> : <>
          <p className="hint">Tap the movies you watched in 2026 to light them up.</p>
          {months.map((list, i) => list.length > 0 && <Row key={i} month={i} movies={list} on={on} toggle={toggle} />)}
          <footer>
            <button className="link" onClick={() => setAdding(true)}>Add a missing movie</button>
            {picks.length > 0 && <button className="link" onClick={() => confirm('Turn off every movie you picked?') && clear()}>Turn them all off</button>}
            <button className="link" onClick={() => setCredits(true)}>Credits</button>
          </footer>
        </>}
      </main>
      {adding && <AddMovie name={text} onClose={() => setAdding(false)} />}
      {credits && <Credits onClose={() => setCredits(false)} />}
    </>
  );
}
