import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { glowOf } from '../lib/color';
import { useWall } from '../lib/store';

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  return <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current?.close()} aria-label={title}><div><h2>{title}</h2>{children}</div></dialog>;
}
export function Credits({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Credits" onClose={onClose}>
      <p>This product uses the TMDB API but is not endorsed or certified by TMDB. Some film data and posters come from Wikipedia. Posters belong to their studios and distributors.</p>
      <p>Your picks stay in this browser. A wall link carries the wall inside the link itself.</p>
      <form method="dialog"><button className="go">Close</button></form>
    </Sheet>
  );
}
async function shrink(file: File) {
  const i = await createImageBitmap(file), c = document.createElement('canvas');
  c.width = 480; c.height = 720;
  const k = Math.max(480 / i.width, 720 / i.height);
  c.getContext('2d')!.drawImage(i, (480 - i.width * k) / 2, (720 - i.height * k) / 2, i.width * k, i.height * k);
  const t = document.createElement('canvas'); t.width = 40; t.height = 60;
  const g = t.getContext('2d')!; g.drawImage(c, 0, 0, 40, 60);
  return { img: c.toDataURL('image/jpeg', 0.82), color: glowOf(g.getImageData(0, 0, 40, 60).data, 4) };
}
export function AddMovie({ name, onClose }: { name: string; onClose: () => void }) {
  const add = useWall((s) => s.add), [error, setError] = useState('');
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget), date = String(d.get('date')), file = d.get('poster') as File, title = String(d.get('name')).trim();
    if (!title) return setError('Type the movie’s name.');
    try {
      const art = file?.size ? await shrink(file) : {};
      add({ id: 'c-' + Date.now().toString(36), name: title, month: Number(date.slice(5, 7)) - 1, day: Number(date.slice(8)), poster: false, ...art });
      onClose();
    } catch { setError('That picture couldn’t be saved. Try a smaller JPG or PNG, or leave it out.'); }
  };
  return (
    <Sheet title="Add a movie" onClose={onClose}>
      <form onSubmit={submit}>
        <label>Name<input name="name" defaultValue={name} required maxLength={80} /></label>
        <label>Release date<input name="date" type="date" min="2026-01-01" max="2026-12-31" required /></label>
        <label>Poster, if you have one<input name="poster" type="file" accept="image/*" /></label>
        {error && <p role="alert">{error}</p>}
        <button className="go">Add to my wall</button>
      </form>
    </Sheet>
  );
}
