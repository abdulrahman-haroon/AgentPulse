import { useEffect, useRef, useState } from "react";
import { ChevronIcon } from "./Icons";

type Props = { options: string[]; value: string | null; onChange: (v: string | null) => void; allLabel: string; label: string };

export function SearchSelect({ options, value, onChange, allLabel, label }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const shown = options.filter((o) => o.toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const pick = (v: string | null) => {
    onChange(v);
    setOpen(false);
    setQuery("");
  };

  return (
    <div className="ss" ref={root}>
      <button type="button" className="ss-btn" aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)}>
        <span>{value ?? allLabel}</span>
        <ChevronIcon size={12} up={open} />
      </button>
      {open && (
        <div className="ss-pop">
          <input
            ref={input}
            className="ss-input"
            placeholder="Search projects…"
            value={query}
            aria-label={`Search ${label}`}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false);
              if (e.key === "Enter" && shown.length > 0) pick(shown[0]);
            }}
          />
          <ul role="listbox" aria-label={label} className="ss-list">
            {!query && <li role="option" aria-selected={value === null}><button type="button" className={value === null ? "ss-on" : ""} onClick={() => pick(null)}>{allLabel}</button></li>}
            {shown.map((o) => <li key={o} role="option" aria-selected={value === o}><button type="button" className={value === o ? "ss-on" : ""} onClick={() => pick(o)}>{o}</button></li>)}
            {shown.length === 0 && <li className="ss-none">No match</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
