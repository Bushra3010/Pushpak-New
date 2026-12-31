import { useState, type ReactNode } from 'react';
import { Plus } from 'lucide-react';

/** A dropdown where a missing choice can be typed in on the spot. */
export function PickOrAdd({ label, value, options, canAdd, onChange, disabled, error }: {
  label: string; value: string; options: string[]; canAdd: boolean; onChange: (v: string) => void; disabled?: boolean; error?: ReactNode;
}) {
  const [text, setText] = useState<string | null>(null); // null = choosing from the list
  const [extra, setExtra] = useState<string[]>([]); // typed in just now, not used by a saved record yet
  const all = [...new Set([...options, ...extra, value].filter(Boolean))];
  const name = label.replace(' *', '');
  const add = () => {
    const n = text?.trim().replace(/\s+/g, ' ');
    if (!n) return;
    const pick = all.find((o) => o.toLowerCase() === n.toLowerCase()) ?? n;
    setExtra((x) => [...x, pick]);
    onChange(pick);
    setText(null);
  };
  return (
    <div className="field"><span>{label}</span>
      {text === null ? (
        <div className="input-group">
          <select aria-label={name} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}><option value="">Select</option>{all.map((o) => <option key={o}>{o}</option>)}</select>
          {canAdd && !disabled && <button type="button" className="btn sm" title={`Add a new ${name.toLowerCase()}`} onClick={() => setText('')}><Plus size={14} />New</button>}
        </div>
      ) : (
        // leaving the box also adds the name, so pressing Save straight after typing does not lose it
        <div className="input-group">
          <input autoFocus aria-label={`New ${name.toLowerCase()}`} value={text} maxLength={60} placeholder="Type the name" onChange={(e) => setText(e.target.value)} onBlur={add}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } if (e.key === 'Escape') { e.stopPropagation(); setText(null); } }} />
          <button type="button" className="btn sm primary" disabled={!text.trim()} onMouseDown={(e) => e.preventDefault()} onClick={add}>Add</button>
          <button type="button" className="btn sm" onMouseDown={(e) => e.preventDefault()} onClick={() => setText(null)}>Cancel</button>
        </div>
      )}{error}
    </div>
  );
}
