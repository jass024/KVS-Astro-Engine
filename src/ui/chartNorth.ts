// North Indian chart (SVG). Spec: CLAUDE.md section 8.
// House 1 is the top-centre diamond; houses run anticlockwise. The number in
// each house is the sign (1 = Aries). Whole-sign houses from the Lagna.
//
// Text is large, so each house is filled row by row using the width that is
// really available at that height. When the roomy two-line form does not fit,
// the house switches to a compact one-line form.

import { CELL_H, CELL_W, COMPACT_H, COMPACT_W, itemSvg, type ChartView } from "./chartView";

type Kind = "diamond" | "top" | "bottom" | "left" | "right";

interface HouseBox {
  kind: Kind;
  cx: number; // centre of the diamond, or apex of the triangle
  cy: number;
  numX: number; // where the sign number goes
  numY: number;
}

interface Point {
  x: number;
  y: number;
}

const S = 600;
const HALF = 150; // half-diagonal of a house diamond

// Index 0 = house 1.
const HOUSES: HouseBox[] = [
  { kind: "diamond", cx: 300, cy: 150, numX: 300, numY: 286 },
  { kind: "top", cx: 150, cy: 150, numX: 150, numY: 138 },
  { kind: "left", cx: 150, cy: 150, numX: 134, numY: 155 },
  { kind: "diamond", cx: 150, cy: 300, numX: 280, numY: 305 },
  { kind: "left", cx: 150, cy: 450, numX: 134, numY: 455 },
  { kind: "bottom", cx: 150, cy: 450, numX: 150, numY: 474 },
  { kind: "diamond", cx: 300, cy: 450, numX: 300, numY: 326 },
  { kind: "bottom", cx: 450, cy: 450, numX: 450, numY: 474 },
  { kind: "right", cx: 450, cy: 450, numX: 466, numY: 455 },
  { kind: "diamond", cx: 450, cy: 300, numX: 320, numY: 305 },
  { kind: "right", cx: 450, cy: 150, numX: 466, numY: 155 },
  { kind: "top", cx: 450, cy: 150, numX: 450, numY: 138 },
];

/**
 * Rows stacked around the middle of a house (diamonds and side triangles).
 * Returns how many items go in each row, or null when n items do not fit.
 * `widthAt(e)` = usable width at a vertical distance e from the middle line.
 */
function centredRows(n: number, w: number, h: number, widthAt: (edge: number) => number): number[] | null {
  for (let rows = 1; rows * h <= 2 * HALF - 20; rows++) {
    const offsets = Array.from({ length: rows }, (_, i) => (i - (rows - 1) / 2) * h);
    const caps = offsets.map((dy) => Math.max(0, Math.floor(widthAt(Math.abs(dy) + h / 2) / w)));
    if (caps.reduce((a, b) => a + b, 0) < n) continue;
    // Fill the middle rows first so the group stays centred.
    const counts = caps.map(() => 0);
    const order = offsets.map((dy, i) => ({ i, d: Math.abs(dy) })).sort((a, b) => a.d - b.d);
    let left = n;
    for (const { i } of order) {
      counts[i] = Math.min(caps[i], left);
      left -= counts[i];
    }
    return counts;
  }
  return null;
}

/** Rows starting at the wide outer edge of a top / bottom triangle. */
function edgeRows(n: number, w: number, h: number): number[] | null {
  const counts: number[] = [];
  let left = n;
  for (let i = 0; left > 0; i++) {
    const inner = 6 + (i + 1) * h; // distance of the row's inner edge from the chart border
    if (inner > 124) return null; // keep clear of the sign number near the apex
    const cap = Math.floor((2 * (HALF - inner) - 8) / w);
    if (cap <= 0) return null;
    counts.push(Math.min(cap, left));
    left -= cap;
  }
  return counts;
}

function layoutWith(box: HouseBox, n: number, w: number, h: number, force: boolean): Point[] | null {
  const points: Point[] = [];

  if (box.kind === "top" || box.kind === "bottom") {
    const counts = edgeRows(n, w, h) ?? (force ? Array.from({ length: n }, () => 1) : null);
    if (!counts) return null;
    const dir = box.kind === "top" ? 1 : -1;
    const edge = box.kind === "top" ? 0 : S;
    counts.forEach((count, r) => {
      for (let c = 0; c < count; c++) {
        points.push({ x: box.cx + (c - (count - 1) / 2) * w, y: edge + dir * (6 + h / 2 + r * h) });
      }
    });
    return points;
  }

  const side = box.kind === "left" || box.kind === "right";
  const widthAt = side ? (e: number) => HALF - e - 6 : (e: number) => 2 * (HALF - e) - 8;
  const counts = centredRows(n, w, h, widthAt) ?? (force ? Array.from({ length: n }, () => 1) : null);
  if (!counts) return null;
  const rowHeight = Math.min(h, 270 / counts.length);
  counts.forEach((count, r) => {
    const y = box.cy + (r - (counts.length - 1) / 2) * rowHeight;
    for (let c = 0; c < count; c++) {
      if (box.kind === "diamond") points.push({ x: box.cx + (c - (count - 1) / 2) * w, y });
      else if (box.kind === "left") points.push({ x: 6 + w / 2 + c * w, y });
      else points.push({ x: S - 6 - w / 2 - c * w, y });
    }
  });
  return points;
}

/** Work out where each item goes inside a house: roomy form if it fits, compact form otherwise. */
function layout(box: HouseBox, n: number): { compact: boolean; points: Point[] } {
  if (n === 0) return { compact: false, points: [] };
  const roomy = layoutWith(box, n, CELL_W, CELL_H, false);
  if (roomy) return { compact: false, points: roomy };
  const compact = layoutWith(box, n, COMPACT_W, COMPACT_H, false) ?? layoutWith(box, n, COMPACT_W, COMPACT_H, true)!;
  return { compact: true, points: compact };
}

/** Render a chart in North Indian style. Returns SVG markup. */
export function renderNorthChart(view: ChartView): string {
  let body = "";
  HOUSES.forEach((box, i) => {
    const sign = (view.lagnaSign + i) % 12;
    body += `<text x="${box.numX}" y="${box.numY}" class="sign-num">${sign + 1}</text>`;
    const items = view.bySign[sign];
    const { compact, points } = layout(box, items.length);
    items.forEach((item, k) => {
      body += itemSvg(item, points[k].x, points[k].y, compact);
    });
  });

  return (
    `<svg viewBox="0 0 ${S} ${S}" class="chart-svg" role="img" aria-label="North Indian chart, ${view.title}">` +
    `<rect x="1" y="1" width="${S - 2}" height="${S - 2}" class="chart-line"/>` +
    `<path d="M0 0L${S} ${S}M${S} 0L0 ${S}M${S / 2} 0L0 ${S / 2}L${S / 2} ${S}L${S} ${S / 2}Z" class="chart-line"/>` +
    body +
    `</svg>`
  );
}
