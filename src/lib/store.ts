import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Movie } from './movies';
import { DEFAULT, type Look, type Wall } from './share';

type State = Wall & {
  custom: Movie[];
  toggle: (id: string) => void;
  grow: (id: string) => void;
  look: (l: Partial<Look>) => void;
  add: (m: Movie) => void;
  clear: () => void;
};
export const useWall = create<State>()(persist((set) => ({
  ...DEFAULT, picks: [], big: {}, custom: [],
  toggle: (id) => set((s) => {
    const { [id]: _, ...big } = s.big;
    return s.picks.includes(id) ? { picks: s.picks.filter((p) => p !== id), big } : { picks: [...s.picks, id] };
  }),
  grow: (id) => set((s) => ({ big: { ...s.big, [id]: ((s.big[id] ?? 1) % 3) + 1 } })),
  look: (l) => set(l),
  add: (m) => set((s) => ({ custom: [...s.custom, m], picks: [...s.picks, m.id] })),
  clear: () => set({ picks: [], big: {} }),
}), { name: 'wallofmovies', version: 1, skipHydration: true }));
