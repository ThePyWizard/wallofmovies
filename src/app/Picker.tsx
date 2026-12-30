import { memo, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { byDate, find, MONTHS, MOVIES, search, small, type Movie } from '../lib/movies';
import { useWall } from '../lib/store';
import { AddMovie, Credits } from './Dialogs';

const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect;
type Cell = { movie: Movie } | { month: number; count: number } | { add: true };

const Tile = memo(function Tile({ m, on, x, y, w, h, toggle }: { m: Movie; on: boolean; x: number; y: number; w: number; h: number; toggle: (id: string) => void }) {
  const [bad, setBad] = useState(false), src = bad ? undefined : small(m);
  return (
    <button className="tile" data-id={m.id} aria-pressed={on} aria-label={`${m.name}, ${m.day} ${MONTHS[m.month]}`} style={{ transform: `translate(${x}px,${y}px)`, width: w, height: h }} onClick={() => toggle(m.id)}>
      <span className="sheet">
        {src ? <img src={src} alt="" decoding="async" onError={() => setBad(true)} /> : <b className="typed">{m.name}</b>}
        <span className="name">{m.name}</span>
      </span>
      {on && <svg className="seen" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" /><path d="M11 20.500l6.500 6.500L29.500 14" /></svg>}
    </button>
  );
});

export default function Picker({ onBuild }: { onBuild: (from: Map<string, DOMRect>) => void }) {
  const { picks, custom, toggle, clear } = useWall();
  const [text, setText] = useState(''), q = useDeferredValue(text), [sort, setSort] = useState<'popular' | 'month'>('popular');
  const [size, setSize] = useState({ w: 0, h: 0 }), [top, setTop] = useState(0), [adding, setAdding] = useState(false), [credits, setCredits] = useState(false);
  const wall = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null);

  useIso(() => {
    const el = wall.current!;
    let frame = 0;
    const read = () => { frame = 0; setTop(Math.max(0, scrollY - el.offsetTop)); };
    const onScroll = () => { frame ||= requestAnimationFrame(read); };
    const o = new ResizeObserver(() => { setSize({ w: el.clientWidth, h: innerHeight }); read(); });
    o.observe(el); addEventListener('scroll', onScroll, { passive: true });
    return () => { o.disconnect(); removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); };
  }, []);

  const cells = useMemo<Cell[]>(() => {
    const found = search([...custom, ...MOVIES], q), out: Cell[] = [];
    if (sort === 'popular') out.push(...found.map((movie) => ({ movie })));
    else for (let month = 0; month < 12; month++) {
      const inMonth = found.filter((m) => m.month === month).sort(byDate);
      if (inMonth.length) out.push({ month, count: inMonth.length }, ...inMonth.map((movie) => ({ movie })));
    }
    return [...out, { add: true }];
  }, [q, sort, custom]);

  // The painted sign takes up spots on the wall; posters flow around it.
  const cols = size.w ? Math.max(3, Math.round(size.w / 152)) : 0, w = cols ? size.w / cols : 0, h = w * 1.5;
  const signCols = q ? 0 : cols < 6 ? cols : Math.max(4, Math.round(cols * 0.5)), signRows = q ? 0 : cols === 4 || cols === 5 ? 3 : 2;
  const spot = (i: number) => {
    const side = (cols - signCols) * signRows;
    if (i < side) return { c: signCols + (i % (cols - signCols)), r: Math.floor(i / (cols - signCols)) };
    return { c: (i - side) % cols, r: signRows + Math.floor((i - side) / cols) };
  };
  const rows = cols ? spot(cells.length - 1).r + 1 : 0;
  const r0 = h ? Math.floor(top / h) - 2 : 0, r1 = h ? Math.ceil((top + size.h) / h) + 2 : 0;
  const first = (r: number) => { const side = cols - signCols; return r <= 0 ? 0 : r < signRows ? r * side : side * signRows + (r - signRows) * cols; };
  const shown = cols ? cells.slice(first(r0), first(r1 + 1)) : [], base = first(r0);
  const on = useMemo(() => new Set(picks), [picks]);

  const jump = (month: number) => {
    const i = cells.findIndex((c) => 'month' in c && c.month === month);
    if (i >= 0) scrollTo({ top: wall.current!.offsetTop + spot(i).r * h - bar.current!.offsetHeight });
  };
  const change = (f: () => void) => { f(); if (scrollY > wall.current!.offsetTop) scrollTo(0, wall.current!.offsetTop - bar.current!.offsetHeight); };
  const build = () => {
    const from = new Map<string, DOMRect>();
    document.querySelectorAll<HTMLElement>('.tray [data-id], .tile[aria-pressed=true]').forEach((e) => from.set(e.dataset.id!, e.getBoundingClientRect()));
    onBuild(from);
  };
  const months = cells.filter((c) => 'month' in c);
  return (
    <>
      <div className="bar" ref={bar}>
        <input type="search" value={text} onChange={(e) => change(() => setText(e.target.value))} placeholder="Search movies" aria-label="Search movies" />
        <div className="sort">
          <button aria-pressed={sort === 'popular'} onClick={() => change(() => setSort('popular'))}>Popular</button>
          <button aria-pressed={sort === 'month'} onClick={() => change(() => setSort('month'))}>By month</button>
        </div>
        {sort === 'month' && <div className="months">{months.map((c) => 'month' in c && <button key={c.month} onClick={() => jump(c.month)}>{MONTHS[c.month].slice(0, 3)}</button>)}</div>}
      </div>
      <main className="wall" ref={wall} style={{ height: rows * h || undefined }}>
        {!q && <div className="sign" style={cols ? { width: signCols * w, height: signRows * h } : undefined}>
          <h1 aria-label="wallofmovies"><span aria-hidden="true">wallof</span><span aria-hidden="true">movies</span></h1>
          <p>Tap every movie you watched in 2026. We’ll put them on one wall. <button onClick={() => setCredits(true)}>Credits</button></p>
        </div>}
        {shown.map((c, j) => {
          const { c: cx, r } = spot(base + j), x = cx * w, y = r * h;
          if ('movie' in c) return <Tile key={c.movie.id} m={c.movie} on={on.has(c.movie.id)} x={x} y={y} w={w} h={h} toggle={toggle} />;
          const style = { transform: `translate(${x}px,${y}px)`, width: w, height: h };
          if ('month' in c) return <h2 key={'m' + c.month} className="plate" style={style}><span>{MONTHS[c.month]}</span><small>{c.count}</small></h2>;
          return <button key="add" className="plate add" style={style} onClick={() => setAdding(true)}><span>{cells.length === 1 ? 'No match. Add it yourself' : 'Not here? Add it'}</span></button>;
        })}
      </main>
      {picks.length > 0 && (
        <div className="tray">
          <button className="clear" onClick={() => confirm('Take every movie off your wall?') && clear()}>Clear</button>
          <div className="pile" aria-hidden="true">{picks.slice(-12).map((id) => { const m = find(id, custom), s = m && small(m); return s ? <img key={id} data-id={id} src={s} alt="" /> : <i key={id} data-id={id} />; })}</div>
          <button className="go" onClick={build}>Build my wall of {picks.length}</button>
        </div>
      )}
      {adding && <AddMovie name={text} onClose={() => setAdding(false)} />}
      {credits && <Credits onClose={() => setCredits(false)} />}
    </>
  );
}
