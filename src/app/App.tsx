import { Component, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { find } from '../lib/movies';
import { PAINTS } from '../lib/paints';
import { decode, type Wall } from '../lib/share';
import { useWall } from '../lib/store';
import Maker from './Maker';
import Picker from './Picker';

class Safe extends Component<{ children: ReactNode }, { broke: boolean }> {
  state = { broke: false };
  static getDerivedStateFromError() { return { broke: true }; }
  render() {
    return this.state.broke ? <main className="lost"><h1>Something came unstuck</h1><p>Your picks are still saved in this browser.</p><button className="go" onClick={() => location.reload()}>Reload</button></main> : this.props.children;
  }
}

type View = { at: 'pick' } | { at: 'mine' } | { at: 'theirs'; wall: Wall };
function read(): View {
  if (location.hash === '#mine') return { at: 'mine' };
  const wall = decode(location.hash, (id) => !!find(id));
  return wall ? { at: 'theirs', wall } : { at: 'pick' };
}

export default function App() {
  const [view, setView] = useState<View>({ at: 'pick' });
  const paint = useWall((s) => s.paint), empty = useWall((s) => s.picks.length === 0);
  const [from, setFrom] = useState<Map<string, DOMRect>>(new Map());
  useEffect(() => {
    void useWall.persist.rehydrate();
    const go = () => setView(read());
    go();
    addEventListener('hashchange', go); addEventListener('popstate', go);
    return () => { removeEventListener('hashchange', go); removeEventListener('popstate', go); };
  }, []);
  const p = PAINTS[view.at === 'theirs' ? view.wall.paint : paint];
  useEffect(() => {
    document.documentElement.style.background = p.bg;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', p.bg);
  }, [p]);
  const vars = useMemo(() => ({ '--bg': p.bg, '--ink': p.ink, '--alt': p.alt }) as CSSProperties, [p]);
  const open = (rects: Map<string, DOMRect>) => { setFrom(rects); history.pushState(null, '', '#mine'); setView({ at: 'mine' }); scrollTo(0, 0); };
  const home = () => { history.pushState(null, '', location.pathname); setView({ at: 'pick' }); };
  return (
    <Safe>
      <div className="app" style={vars}>
        {view.at === 'theirs' ? <Maker key="theirs" shared={view.wall} from={new Map()} onBack={home} />
          : view.at === 'mine' && !empty ? <Maker key="mine" from={from} onBack={home} />
          : <Picker onBuild={open} />}
      </div>
    </Safe>
  );
}
