import { memo, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ALL, arrange, GENRES, glow, LANGUAGES, matches, money, MONTHS, MOVIES, search, small, tally, type Filter, type Movie, type Sort } from '../lib/movies';
import { useWall } from '../lib/store';
import Choice from './Choice';
import { AddMovie, Credits } from './Dialogs';

const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const SPARE = 4, PAGE = 60;
// where the visitor was, so coming back from the wall doesn't lose their place
const place = { page: 0, rows: new Map<number, number>(), filter: ALL };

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

/** A grid with names, for searches and every order except by month. */
function Found({ movies, on, toggle, gross }: { movies: Movie[]; on: Set<string>; toggle: (id: string) => void; gross?: boolean }) {
  const [n, setN] = useState(PAGE), end = useRef<HTMLDivElement>(null), more = n < movies.length;
  useEffect(() => {
    if (!more) return;
    const o = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setN((v) => v + PAGE), { rootMargin: '800px' });
    o.observe(end.current!);
    return () => o.disconnect();
  }, [n, more]);
  return <><div className="found">{movies.slice(0, n).map((m) => <div className="card" key={m.id}><Lamp m={m} on={on.has(m.id)} toggle={toggle} /><p aria-hidden="true">{m.name}</p>{gross && m.gross && <p className="gross">{money(m.gross)}</p>}</div>)}</div>{more && <div ref={end} />}</>;
}

const SORTS: Record<Sort, string> = { month: 'release month', popular: 'popularity', gross: 'box office', name: 'name' };
const COMMON = 12;

/** "Show all movies in any language, sorted by release month." Each underlined part is a menu. */
function Finder({ all, value, onChange }: { all: Movie[]; value: Filter; onChange: (f: Filter) => void }) {
  const { lang, genre, sort } = value, [mine, setMine] = useState<string[]>([]);
  // the visitor's own languages go first
  useEffect(() => { setMine([...new Set(navigator.languages.map((l) => l.split('-')[0].toLowerCase()).map((l) => (l === 'fil' ? 'tl' : l)))].filter((l) => l in LANGUAGES)); }, []);
  const langs = useMemo(() => tally(all.filter((m) => matches(m, { lang: '', genre })), (m) => (m.lang ? [m.lang] : [])), [all, genre]);
  const genres = useMemo(() => tally(all.filter((m) => matches(m, { lang, genre: '' })), (m) => m.genres ?? []), [all, lang]);
  const common = useMemo(() => [...tally(MOVIES, (m) => (m.lang ? [m.lang] : []))].sort((a, b) => b[1] - a[1]).map(([l]) => l), []);
  const top = [...new Set([...mine, ...common.slice(0, COMMON)])], rest = common.filter((l) => !top.includes(l)).sort((a, b) => LANGUAGES[a].localeCompare(LANGUAGES[b]));
  const option = (v: string, name: string, n = 0) => <option key={v} value={v} disabled={!n}>{name} ({n})</option>;
  return (
    <p className="finder">
      Show <Choice label="Kind of movie" value={genre} shown={genre ? genre.toLowerCase() : 'all'} onChange={(v) => onChange({ ...value, genre: v })}>
        <option value="">All kinds</option>{GENRES.map((g) => option(g, g, genres.get(g)))}
      </Choice> movies in <Choice label="Language" value={lang} shown={LANGUAGES[lang] ?? 'any language'} onChange={(v) => onChange({ ...value, lang: v })}>
        <option value="">Any language</option>
        <optgroup label="Most movies">{top.map((l) => option(l, LANGUAGES[l], langs.get(l)))}</optgroup>
        <optgroup label="More languages">{rest.map((l) => option(l, LANGUAGES[l], langs.get(l)))}</optgroup>
      </Choice>, <span className="tied">by <Choice label="Order" value={sort} shown={SORTS[sort]} onChange={(v) => onChange({ ...value, sort: v as Sort })}>
        {(Object.keys(SORTS) as Sort[]).map((s) => <option key={s} value={s}>{SORTS[s][0].toUpperCase() + SORTS[s].slice(1)}</option>)}
      </Choice>.</span>
      {(lang || genre) && <button className="link" onClick={() => onChange({ ...ALL, sort })}>Show all</button>}
    </p>
  );
}

export default function Picker({ onBuild }: { onBuild: () => void }) {
  const { picks, custom, toggle, clear } = useWall();
  const [text, setText] = useState(''), q = useDeferredValue(text.trim()), [adding, setAdding] = useState(false), [credits, setCredits] = useState(false);
  const on = useMemo(() => new Set(picks), [picks]);
  const all = useMemo(() => [...custom, ...MOVIES], [custom]);
  const [filter, setFilter] = useState(place.filter), { lang, genre, sort } = filter;
  const shown = useMemo(() => arrange(all.filter((m) => matches(m, filter)), sort), [all, filter]);
  const months = useMemo(() => MONTHS.map((_, i) => shown.filter((m) => m.month === i)), [shown]);
  const paid = useMemo(() => (sort === 'gross' ? shown.filter((m) => m.gross) : shown), [shown, sort]), unpaid = useMemo(() => (sort === 'gross' ? shown.filter((m) => !m.gross) : []), [shown, sort]);
  const narrow = (f: Filter) => { place.filter = f; place.rows.clear(); setFilter(f); }, view = `${lang}|${genre}|${sort}`;
  const found = useMemo(() => (q ? search(all, q) : []), [all, q]);
  useIso(() => { scrollTo(0, place.page); }, []);

  const build = () => {
    place.page = q ? 0 : scrollY;
    onBuild();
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
          <Finder all={all} value={filter} onChange={narrow} />
          {sort === 'month' ? months.map((list, i) => list.length > 0 && <Row key={view + i} month={i} movies={list} on={on} toggle={toggle} />) : <>
            {paid.length > 0 && <Found key={view} movies={paid} on={on} toggle={toggle} gross={sort === 'gross'} />}
            {unpaid.length > 0 && <><h2 className="rest">{paid.length ? 'No box office figure for these' : 'No box office figures here yet'}</h2><Found key={view + '|rest'} movies={unpaid} on={on} toggle={toggle} /></>}
          </>}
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
