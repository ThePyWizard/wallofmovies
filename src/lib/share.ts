import type { Format } from './layout';
import { isTemplate, type TemplateName } from './templates';

export type Look = { template: TemplateName; format: Format; text: string; name: string };
export type Wall = Look & { picks: string[] };
export const DEFAULT: Look = { template: 'lights', format: 'story', text: 'movies I watched in 2026', name: '' };

// The whole wall lives in the link, after the #. Nothing is stored on a server, and the CDN never sees it.
export function encode(w: Wall) {
  return '#' + new URLSearchParams({ w: w.picks.filter((id) => !id.startsWith('c-')).join('.'), s: w.template, f: w.format, t: w.text, n: w.name });
}
export function decode(hash: string, known: (id: string) => boolean): Wall | null {
  const q = new URLSearchParams(hash.replace(/^#/, '')), raw = q.get('w');
  if (!raw) return null;
  // links from the first version can carry "~2" sizes after an id
  const picks = [...new Set(raw.split('.').slice(0, 3000).map((p) => p.split('~')[0]))].filter(known);
  if (!picks.length) return null;
  const s = q.get('s');
  return { picks, template: isTemplate(s) ? s : DEFAULT.template, format: q.get('f') === 'post' ? 'post' : 'story', text: (q.get('t') ?? DEFAULT.text).slice(0, 60), name: (q.get('n') ?? '').slice(0, 31) };
}
