// The House score tab: the event stacking score for the selected date. Spec: CLAUDE.md section 7.

import { SIGNS } from "../astro/constants";
import { STACKING_ECLIPSE_ORB, STACKING_WINDOW_DAYS, type HouseScore } from "../astro/stacking";
import { escapeHtml } from "./panels";

export function renderScores(scores: HouseScore[], whenLabel: string, hasDasha: boolean): string {
  const top = scores[0]?.score ?? 0;
  let rows = "";
  for (const h of scores) {
    const factors = h.factors.length
      ? `<ul class="factor-list">${h.factors.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}</ul>`
      : `<span class="muted">Nothing counted</span>`;
    rows +=
      `<tr${h.score === top && top > 0 ? ' class="key-row"' : ""}>` +
      `<th scope="row">${h.house}</th><td>${SIGNS[h.sign]}</td><td>${h.lord}</td>` +
      `<td class="num score-cell">${h.score}</td><td class="factor-cell">${factors}</td></tr>`;
  }
  return (
    `<p class="transit-when">House score for <b>${whenLabel}</b>: how many factors touch each house or its lord. Highest first.</p>` +
    (hasDasha ? "" : `<p class="legend">No birth time is known for this chart, so the dasha factors are left out.</p>`) +
    `<div class="table-wrap"><table class="data-table score-table"><thead><tr>` +
    `<th>House</th><th>Sign</th><th>Lord</th><th class="num">Score</th><th>Factors counted</th>` +
    `</tr></thead><tbody>${rows}</tbody></table></div>` +
    `<p class="legend">Each line counts as one. Counted: Maha, Antar and Pratyantar dasha lords ruling or occupying the house, and how that lord transits from the Moon; ` +
    `Jupiter, Saturn, Rahu or Ketu transiting the sign of the house lord; their sign changes into the house, and Jupiter or Saturn stations in it, within ${STACKING_WINDOW_DAYS} days either side; ` +
    `special aspects of Mars, Jupiter and Saturn on the house lord; two or more of Saturn, Mars, Rahu, Ketu together in the house; ` +
    `an eclipse within ${STACKING_ECLIPSE_ORB}° of the house lord in the same ${STACKING_WINDOW_DAYS}-day window; Mars debilitated or combust in the house; ` +
    `and Jupiter and Saturn both occupying or aspecting the house (double transit, a modern rule). This is a reading aid, not a prediction.</p>`
  );
}
