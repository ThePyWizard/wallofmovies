import type { ReactNode } from 'react';

/** A word in a sentence that opens a menu. */
export default function Choice({ label, value, shown, onChange, children }: { label: string; value: string; shown: string; onChange: (v: string) => void; children: ReactNode }) {
  return <span className="choice"><span aria-hidden="true">{shown}</span><select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>{children}</select></span>;
}
