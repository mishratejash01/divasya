// North Indian chart geometry on a 300-unit square, and label placement that
// never crosses a line: every planet name is a rectangle at its real measured
// size, kept inside its house, clear of every edge and of the sign number.

export type Pt = [number, number];

export const H: Record<number, Pt[]> = {
  1: [[150, 0], [225, 75], [150, 150], [75, 75]], 2: [[0, 0], [150, 0], [75, 75]], 3: [[0, 0], [75, 75], [0, 150]],
  4: [[0, 150], [75, 75], [150, 150], [75, 225]], 5: [[0, 150], [75, 225], [0, 300]], 6: [[0, 300], [75, 225], [150, 300]],
  7: [[150, 300], [75, 225], [150, 150], [225, 225]], 8: [[150, 300], [225, 225], [300, 300]], 9: [[300, 300], [225, 225], [300, 150]],
  10: [[300, 150], [225, 225], [150, 150], [225, 75]], 11: [[300, 150], [225, 75], [300, 0]], 12: [[300, 0], [225, 75], [150, 0]],
};

export const LINES: [string, number][] = [
  ["M0 0H300V300H0Z", 1200], ["M0 0L300 300", 425], ["M300 0L0 300", 425], ["M150 0L300 150L150 300L0 150Z", 850],
];

export const centroid = (pts: Pt[]): Pt => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
export const houseOf = (sign: number, lagna: number) => ((sign - lagna + 12) % 12) + 1;
export const signOfHouse = (h: number, lagna: number) => (lagna + h - 1) % 12;

const nearCentre = (pts: Pt[]): Pt => pts.reduce((b, p) => (Math.hypot(p[0] - 150, p[1] - 150) < Math.hypot(b[0] - 150, b[1] - 150) ? p : b));
/** The sign number sits in the house's inner corner: the vertex nearest the centre. */
export function numPos(h: number): Pt {
  const [cx, cy] = centroid(H[h]);
  const [vx, vy] = nearCentre(H[h]);
  return [vx + (cx - vx) * 0.32, vy + (cy - vy) * 0.32];
}

const segDist = (px: number, py: number, [ax, ay]: Pt, [bx, by]: Pt) => {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
};
const inside = (px: number, py: number, poly: Pt[]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const edgeDist = (x: number, y: number, poly: Pt[]) => {
  let d = 1e9;
  for (let i = 0; i < poly.length; i++) d = Math.min(d, segDist(x, y, poly[i], poly[(i + 1) % poly.length]));
  return d;
};

const GAP = 4;

/** Does a w x ch label centred at (x, y) sit cleanly inside house h? */
export function rectOk(x: number, y: number, w: number, ch: number, h: number): boolean {
  const poly = H[h];
  const [nx, ny] = numPos(h);
  const pts: Pt[] = [[x - w / 2, y - ch / 2], [x + w / 2, y - ch / 2], [x - w / 2, y + ch / 2], [x + w / 2, y + ch / 2], [x, y - ch / 2], [x, y + ch / 2], [x - w / 2, y], [x + w / 2, y]];
  for (const [px, py] of pts) {
    if (!inside(px, py, poly)) return false;
    if (edgeDist(px, py, poly) < 5.5) return false; // a clear gap from every line
  }
  const cx = Math.max(x - w / 2, Math.min(nx, x + w / 2)), cy = Math.max(y - ch / 2, Math.min(ny, y + ch / 2));
  if (Math.hypot(cx - nx, cy - ny) < 8) return false;
  if (h === 1) {
    const ax = Math.max(x - w / 2, Math.min(150, x + w / 2)), ay = Math.max(y - ch / 2, Math.min(20, y + ch / 2));
    if (Math.hypot(ax - 150, ay - 20) < 9) return false;
  }
  return true;
}

const slotCache = new Map<string, Pt[]>();
/** Positions for the labels in one house: from the roomiest point inward, a neat column, else two columns. */
export function slots(h: number, widths: number[], ch: number): Pt[] {
  const n = widths.length;
  const key = h + ":" + ch.toFixed(1) + ":" + widths.map((w) => w.toFixed(1)).join(",");
  const hit = slotCache.get(key);
  if (hit) return hit;
  const poly = H[h];
  const cands: [number, number, number][] = [];
  for (let x = 0; x <= 300; x += 3) for (let y = 0; y <= 300; y += 3) {
    if (!inside(x, y, poly)) continue;
    cands.push([x, y, edgeDist(x, y, poly)]);
  }
  cands.sort((a, b) => b[2] - a[2]);
  const wmax = Math.max(...widths);
  const layouts: ((i: number) => Pt)[] = [
    (i) => [0, (i - (n - 1) / 2) * (ch + GAP)],
    (i) => { const rows = Math.ceil(n / 2); return [((i % 2 ? 1 : -1) * (wmax + 6)) / 2, (Math.floor(i / 2) - (rows - 1) / 2) * (ch + GAP)]; },
  ];
  for (const lay of layouts) for (const [ax, ay] of cands) {
    const pos = widths.map((_, i): Pt => { const [dx, dy] = lay(i); return [ax + dx, ay + dy]; });
    if (pos.every(([x, y], i) => rectOk(x, y, widths[i], ch, h))) { slotCache.set(key, pos); return pos; }
  }
  const [cx, cy] = centroid(poly);
  const pos = widths.map((_, i): Pt => [cx, cy + (i - (n - 1) / 2) * (ch + GAP)]);
  slotCache.set(key, pos);
  return pos;
}
