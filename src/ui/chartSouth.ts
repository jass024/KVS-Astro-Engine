// South Indian chart (SVG). Spec: CLAUDE.md section 8.
// Signs are fixed: Pisces is the top-left box and the signs run clockwise.
// The Lagna box is marked with a corner stroke and "As".

import { SIGN_ABBR } from "../astro/constants";
import { COMPACT_H, itemSvg, type ChartView } from "./chartView";

const S = 600;
const BOX = S / 4;

// [column, row] of each sign's box, index 0 = Aries.
const BOXES: ReadonlyArray<readonly [number, number]> = [
  [1, 0], [2, 0], [3, 0], // Aries, Taurus, Gemini
  [3, 1], [3, 2], [3, 3], // Cancer, Leo, Virgo
  [2, 3], [1, 3], [0, 3], // Libra, Scorpio, Sagittarius
  [0, 2], [0, 1], [0, 0], // Capricorn, Aquarius, Pisces
];

/** Render a chart in South Indian style. Returns SVG markup. */
export function renderSouthChart(view: ChartView): string {
  let body = "";

  BOXES.forEach(([col, row], sign) => {
    const x0 = col * BOX;
    const y0 = row * BOX;
    body += `<text x="${x0 + BOX - 7}" y="${y0 + 18}" class="sign-num sign-corner">${SIGN_ABBR[sign]}</text>`;
    if (sign === view.lagnaSign) {
      body += `<path d="M${x0} ${y0 + 28}L${x0 + 28} ${y0}" class="chart-line lagna-mark"/>`;
    }

    const items = view.bySign[sign];
    const n = items.length;
    const centreY = y0 + 86; // the sign name takes the top strip of the box
    if (n <= 3) {
      // Roomy two-line form, one item per row.
      const h = n === 3 ? 41 : 46;
      items.forEach((item, i) => {
        body += itemSvg(item, x0 + BOX / 2, centreY + (i - (n - 1) / 2) * h, false);
      });
    } else {
      // Compact one-line form: one column up to six items, two columns beyond that.
      const columns = n <= 6 ? 1 : 2;
      const rows = Math.ceil(n / columns);
      const h = Math.min(COMPACT_H, 124 / rows);
      items.forEach((item, i) => {
        const r = Math.floor(i / columns);
        const c = i % columns;
        const x = columns === 1 ? x0 + BOX / 2 : x0 + BOX / 4 + c * (BOX / 2);
        body += itemSvg(item, x, centreY + (r - (rows - 1) / 2) * h, true);
      });
    }
  });

  let grid = "";
  for (let i = 1; i < 4; i++) {
    const p = i * BOX;
    // Lines stop at the empty centre block, except the outer-ring separators.
    if (i === 2) {
      grid += `M${p} 0V${BOX}M${p} ${S - BOX}V${S}M0 ${p}H${BOX}M${S - BOX} ${p}H${S}`;
    } else {
      grid += `M${p} 0V${S}M0 ${p}H${S}`;
    }
  }

  return (
    `<svg viewBox="0 0 ${S} ${S}" class="chart-svg" role="img" aria-label="South Indian chart, ${view.title}">` +
    `<rect x="${BOX}" y="${BOX}" width="${2 * BOX}" height="${2 * BOX}" class="chart-centre"/>` +
    `<rect x="1" y="1" width="${S - 2}" height="${S - 2}" class="chart-line"/>` +
    `<path d="${grid}" class="chart-line"/>` +
    `<text x="${S / 2}" y="${S / 2 + 9}" class="chart-title-text">${view.title}</text>` +
    body +
    `</svg>`
  );
}
