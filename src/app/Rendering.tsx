import { useEffect, useRef, type CSSProperties, type RefObject } from 'react';
import { SIZES, some, type Format } from '../lib/layout';
import { glow, small, type Movie } from '../lib/movies';

/**
 * Shown while a video is made. The real recording happens on the preview canvas behind it;
 * this mirrors each frame and lights the visitor's own posters as the progress bar.
 */
export default function Rendering({ source, tick, seconds, format, movies, ready, saved, note, onCancel, onClose, onShare, onSave }: {
  source: RefObject<HTMLCanvasElement | null>; tick: RefObject<((t: number) => void) | null>; seconds: number; format: Format; movies: Movie[];
  ready: boolean; saved: boolean; note: string; onCancel: () => void; onClose: () => void; onShare: () => void; onSave: () => void;
}) {
  const box = useRef<HTMLDialogElement>(null), screen = useRef<HTMLCanvasElement>(null), haze = useRef<HTMLCanvasElement>(null), row = useRef<HTMLDivElement>(null), count = useRef<HTMLSpanElement>(null), main = useRef<HTMLButtonElement>(null), finished = useRef(false);
  const { W, H } = SIZES[format], lamps = some(movies.length, 14).map((i) => movies[i]);

  useEffect(() => {
    const d = box.current!;
    if (!d.open) d.showModal();
    let frame = 0;
    const show = (t: number) => {
      const p = Math.max(0, Math.min(1, t / seconds)), s = screen.current, from = source.current;
      // once it's finished keep the last frame, because the preview behind has gone back to playing
      if (s && from && !finished.current) {
        s.getContext('2d')!.drawImage(from, 0, 0, s.width, s.height);
        // a tiny copy stretched large makes the light around the screen, without a costly blur
        if (frame++ % 6 === 0) haze.current!.getContext('2d')!.drawImage(from, 0, 0, haze.current!.width, haze.current!.height);
      }
      [...(row.current?.children ?? [])].forEach((e, i, all) => e.classList.toggle('on', p >= (i + 0.5) / all.length));
      const n = Math.floor(p * 100);
      if (count.current) count.current.textContent = `${n}%`;
      row.current?.setAttribute('aria-valuenow', String(n));
    };
    tick.current = show;
    show(0);
    return () => { tick.current = null; };
  }, []);
  useEffect(() => { finished.current = ready; if (ready) { tick.current?.(seconds); main.current?.focus(); } }, [ready]);

  return (
    <dialog ref={box} className={ready ? 'render ready' : 'render'} aria-label={ready ? 'Your video is ready' : 'Making your video'} onCancel={(e) => { e.preventDefault(); if (ready) onClose(); else onCancel(); }}>
      <div className="booth">
        <div className="show">
          <canvas className="haze" ref={haze} width={8} height={Math.round((8 * H) / W)} style={{ aspectRatio: `${W * 1.9}/${H}` }} aria-hidden="true" />
          <canvas className="mirror" ref={screen} width={540} height={(540 * H) / W} style={{ aspectRatio: `${W}/${H}` }} aria-hidden="true" />
        </div>
        <div className="lamps" ref={row} role="progressbar" aria-label="Video progress" aria-valuemin={0} aria-valuemax={100}>
          {lamps.map((m) => { const src = small(m); return <i key={m.id} style={{ '--glow': glow(m), backgroundImage: src ? `url("${src}")` : undefined } as CSSProperties} />; })}
        </div>
        <div className="status">
          <h2 role="status">{ready ? (saved ? 'Your video is saved' : 'Your video is ready') : 'Making your video'}{!ready && <span className="count" ref={count} aria-hidden="true">0%</span>}</h2>
          <p role={ready ? 'status' : undefined}>{ready ? note : `About ${Math.round(seconds)} seconds. Keep this tab open.`}</p>
        </div>
        {ready ? (
          <div className="choices">
            <button ref={main} className="go" onClick={onShare}>Send to Instagram</button>
            <button className="go line2" onClick={onSave}>{saved ? 'Save again' : 'Save video'}</button>
            <button className="link" onClick={onClose}>Back to my wall</button>
          </div>
        ) : <div className="choices"><button className="link" onClick={onCancel}>Cancel</button></div>}
      </div>
    </dialog>
  );
}
