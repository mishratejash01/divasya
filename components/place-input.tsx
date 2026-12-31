"use client";

// A text field for a birth place or a city, with a dropdown of matching places
// as the person types (lib/places.ts, offline: no geocoder call per keystroke).
// Picking a row fills the field with "City, State, Country" and hands back the
// coordinates; "Use what I typed" keeps the person's own text. The caller
// styles the input itself (className / style), so it sits in any screen.

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type Ref } from "react";
import { loadPlaces, searchPlaces, type Place, type PlaceIndex } from "@/lib/places";

/** What a pick hands back. lat/lon/tz are absent for "Use what I typed". */
export interface PickedPlace { display: string; name: string; lat?: number; lon?: number; tz?: string }

export interface PlaceInputProps {
  value: string;
  onChange: (text: string) => void;
  onPick?: (place: PickedPlace) => void;
  placeholder?: string;
  className?: string;
  style?: CSSProperties;
  /** Style for the wrapper around the input and its dropdown. */
  wrapStyle?: CSSProperties;
  wrapClassName?: string;
  inputRef?: Ref<HTMLInputElement>;
  /** Runs for keys the dropdown does not use (Enter with nothing highlighted, for example). */
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
  maxLength?: number;
  autoFocus?: boolean;
  enterKeyHint?: "enter" | "done" | "go" | "next" | "previous" | "search" | "send";
  id?: string;
  hi?: boolean;
  "aria-label"?: string;
}

const MAX_ROWS = 6;
const DEBOUNCE_MS = 150;

let shared: PlaceIndex | null = null;

export function PlaceInput({
  value, onChange, onPick, placeholder, className, style, wrapStyle, wrapClassName, inputRef, onKeyDown,
  maxLength = 120, autoFocus, enterKeyHint, id, hi, "aria-label": ariaLabel,
}: PlaceInputProps) {
  const [index, setIndex] = useState<PlaceIndex | null>(shared);
  const [results, setResults] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const typedRef = useRef(false); // only suggest after the person types, not for a prefilled value
  const listId = useId();

  const load = () => {
    if (shared) return;
    loadPlaces().then((ix) => { shared = ix; setIndex(ix); }).catch(() => { /* offline: the field still works as plain text */ });
  };

  const q = value.trim();
  useEffect(() => {
    if (!typedRef.current || !index || q.length < 2) { setResults([]); return; }
    const t = setTimeout(() => { setResults(searchPlaces(index, q, MAX_ROWS)); setActive(-1); }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [q, index]);

  const exact = results.some((p) => p.display.toLowerCase() === q.toLowerCase());
  const rows = results.length + (exact ? 0 : 1); // the last row is "Use what I typed"
  const show = open && q.length >= 2 && typedRef.current && (results.length > 0 || index !== null) && !exact;

  const pick = (p: Place) => {
    typedRef.current = false;
    onChange(p.display);
    onPick?.({ display: p.display, name: p.name, lat: p.lat, lon: p.lon, tz: p.tz });
    setOpen(false);
  };
  const keepTyped = () => {
    typedRef.current = false;
    onPick?.({ display: q, name: q.split(",")[0].trim() });
    setOpen(false);
  };
  const choose = (i: number) => (i < results.length ? pick(results[i]) : keepTyped());

  const keys = (e: KeyboardEvent<HTMLInputElement>) => {
    if (show) {
      if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % rows); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a <= 0 ? rows - 1 : a - 1)); return; }
      if (e.key === "Escape") { e.preventDefault(); setOpen(false); return; }
      if (e.key === "Enter" && active >= 0) { e.preventDefault(); choose(active); return; }
      if (e.key === "Enter") setOpen(false);
    }
    onKeyDown?.(e);
  };

  const optId = (i: number) => `${listId}-o${i}`;

  return (
    <div className={wrapClassName} style={{ position: "relative", width: "100%", ...wrapStyle }}>
      <input
        ref={inputRef}
        id={id}
        value={value}
        onChange={(e) => { typedRef.current = true; setOpen(true); onChange(e.target.value); }}
        onFocus={() => { load(); setOpen(true); }}
        onBlur={() => setOpen(false)}
        onKeyDown={keys}
        placeholder={placeholder}
        className={className}
        style={style}
        maxLength={maxLength}
        autoFocus={autoFocus}
        enterKeyHint={enterKeyHint}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        translate="no"
        role="combobox"
        aria-label={ariaLabel}
        aria-autocomplete="list"
        aria-expanded={show}
        aria-controls={listId}
        aria-activedescendant={show && active >= 0 ? optId(active) : undefined}
      />
      {show && (
        <div
          id={listId}
          role="listbox"
          // Keep focus in the input so a tap picks the row before blur closes the list.
          onMouseDown={(e) => e.preventDefault()}
          style={LIST}
        >
          {results.map((p, i) => {
            const rest = p.display.slice(p.name.length);
            return (
              <div
                key={`${p.display}-${p.lat}-${p.lon}`}
                id={optId(i)}
                role="option"
                aria-selected={i === active}
                onClick={() => choose(i)}
                onMouseEnter={() => setActive(i)}
                translate="no"
                style={{ ...ROW, background: i === active ? "#F4EFE8" : "#fff" }}
              >
                <b style={{ fontWeight: 700 }}>{p.name}</b>{rest}
              </div>
            );
          })}
          {!exact && (
            <div
              id={optId(results.length)}
              role="option"
              aria-selected={active === results.length}
              onClick={keepTyped}
              onMouseEnter={() => setActive(results.length)}
              style={{ ...ROW, background: active === results.length ? "#F4EFE8" : "#fff", borderTop: results.length ? "1px solid #EFEAE3" : 0 }}
            >
              {hi ? "जो लिखा वही रखें: " : "Use what I typed: "}<b style={{ fontWeight: 700 }} translate="no">{q}</b>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const LIST: CSSProperties = {
  position: "absolute", left: 0, right: 0, top: "calc(100% + 6px)", zIndex: 60,
  background: "#fff", color: "#000", borderRadius: 14, overflow: "hidden",
  boxShadow: "0 10px 30px rgba(28, 20, 10, 0.14), 0 2px 6px rgba(28, 20, 10, 0.08)",
  textAlign: "left",
};

const ROW: CSSProperties = {
  display: "block", padding: "12px 14px", minHeight: 44, boxSizing: "border-box",
  fontSize: 15, lineHeight: 1.35, fontWeight: 400, color: "#000", cursor: "pointer",
  whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
};

export default PlaceInput;
