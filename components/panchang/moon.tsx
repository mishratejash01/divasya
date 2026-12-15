"use client";

import { useId } from "react";

/**
 * The real Moon photograph with the Earth's shadow laid over it for the given
 * age (0 = new moon, 0.5 = full moon, 1 = next new moon).
 */
export function MoonPhase({ age, className }: { age: number; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const r = 50, cx = 50, cy = 50;
  const a = ((age % 1) + 1) % 1;
  const k = Math.cos(2 * Math.PI * a), rx = Math.abs(k) * r;
  const wax = a < 0.5;
  const d = wax
    ? `M${cx} ${cy - r} A${r} ${r} 0 0 0 ${cx} ${cy + r} A${rx} ${r} 0 0 ${k > 0 ? 0 : 1} ${cx} ${cy - r}Z`
    : `M${cx} ${cy - r} A${r} ${r} 0 0 1 ${cx} ${cy + r} A${rx} ${r} 0 0 ${k > 0 ? 1 : 0} ${cx} ${cy - r}Z`;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" style={{ display: "block" }}>
      <defs>
        <clipPath id={`mc${id}`}><circle cx="50" cy="50" r="49.5" /></clipPath>
      </defs>
      <g clipPath={`url(#mc${id})`}>
        <image href="/planets/moon.webp" x="-1" y="-1" width="102" height="102" preserveAspectRatio="xMidYMid slice" />
        <path d={d} fill="#0B0B1A" fillOpacity={0.82} />
      </g>
    </svg>
  );
}

/** Moon age from the lunar day number (1..30). */
export const ageFromTithi = (num: number) => (Math.max(1, Math.min(30, num)) - 0.5) / 30;
