import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Movie } from './movies';
import { DEFAULT, type Look, type Wall } from './share';

type State = Wall & {
  custom: Movie[];
  toggle: (id: string) => void;
  look: (l: Partial<Look>) => void;
  add: (m: Movie) => void;
  clear: () => void;
};
export const useWall = create<State>()(persist((set) => ({
  ...DEFAULT, picks: [], custom: [],
  toggle: (id) => set((s) => ({ picks: s.picks.includes(id) ? s.picks.filter((p) => p !== id) : [...s.picks, id] })),
  look: (l) => set(l),
  add: (m) => set((s) => ({ custom: [...s.custom, m], picks: [...s.picks, m.id] })),
  clear: () => set({ picks: [] }),
}), {
  name: 'wallofmovies', version: 2, skipHydration: true,
  // version 1 also saved paint colours, wall styles and poster sizes
  migrate: (old) => { const { picks = [], custom = [], format = DEFAULT.format, text = DEFAULT.text, name = '' } = (old ?? {}) as Partial<State>; return { picks, custom, template: DEFAULT.template, format, text, name } as State; },
}));
