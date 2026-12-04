// The Reading tab: indicators for a life area ranked by strength, then the supporting and
// opposing factors with their sources. It deliberately gives no verdict.

import { SIGNS } from "../astro/constants";
import { AREAS, explain, type AreaId, type ExplainInput, type Factor } from "../astro/explainer";
import { escapeHtml } from "./panels";

const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

function factorList(factors: Factor[]): string {
  if (factors.length === 0) return `<p class="legend">None found.</p>`;
  // Keep factors about the same indicator together, in the order they were found.
  const groups = new Map<string, Factor[]>();
  for (const f of factors) groups.set(f.about, [...(groups.get(f.about) ?? []), f]);
  let html = "";
  for (const [about, list] of groups) {
    html +=
      `<h5>${escapeHtml(about)}</h5><ul class="reading-list">` +
      list.map((f) => `<li>${escapeHtml(f.text)}<span class="reading-source">${escapeHtml(f.source)}</span></li>`).join("") +
      `</ul>`;
  }
  return html;
}

export function renderReading(area: AreaId, input: ExplainInput, whenLabel: string): string {
  const result = explain(area, input);
  const of = (side: string) => result.factors.filter((f) => f.side === side);
  const buttons = (Object.keys(AREAS) as AreaId[])
    .map((id) => `<button type="button" data-area="${id}"${id === area ? ' class="active"' : ""}>${AREAS[id].label}</button>`)
    .join("");

  let rows = "";
  result.indicators.forEach((i, n) => {
    rows +=
      `<tr><td class="num">${n + 1}</td><th scope="row">${i.planet}</th><td>${escapeHtml(i.roles.join(", "))}</td>` +
      `<td class="num">${i.shadbalaRatio === null ? "—" : i.shadbalaRatio.toFixed(2)}</td>` +
      `<td class="num">${i.vimshopaka === null ? "—" : i.vimshopaka.toFixed(1)}</td></tr>`;
  });
  const ranking = input.shadbala
    ? "Ranked by Shadbala (total ÷ required)."
    : "Ranked by Vimshopaka Bala, because Shadbala needs a birth place.";

  return (
    `<div class="ev-row"><div class="toggle" role="group" aria-label="Life area">${buttons}</div></div>` +
    `<p class="message av-note"><b>An explainer, not a verdict.</b> It lists what the chart shows for the ${ordinal(result.house)} house ` +
    `(${SIGNS[result.houseSign]}) and its significators, with the rule behind each line. The lines are <b>not</b> weighed against each other, ` +
    `and no conclusion is drawn; that judgement is yours. Natural benefics and malefics are used, not functional ones. None of this is verified against other software.</p>` +
    `<h3>${result.label}: indicators, strongest first</h3>` +
    `<div class="table-wrap"><table class="data-table"><thead><tr>` +
    `<th class="num">#</th><th>Planet</th><th>Role</th><th class="num">Shadbala ÷ required</th><th class="num">Vimshopaka (of 20)</th>` +
    `</tr></thead><tbody>${rows}</tbody></table></div>` +
    `<p class="legend">${ranking} Rahu and Ketu have no strength figure and are listed last.</p>` +
    `<div class="reading-cols">` +
    `<div class="reading-col reading-for"><h3>Supporting factors (${of("supporting").length})</h3>${factorList(of("supporting"))}</div>` +
    `<div class="reading-col reading-against"><h3>Opposing factors (${of("opposing").length})</h3>${factorList(of("opposing"))}</div>` +
    `</div>` +
    `<h3>Context and timing <span class="hint">(neither for nor against; dasha lords are for ${whenLabel})</span></h3>` +
    `<div class="reading-col reading-context">${factorList(of("context"))}</div>`
  );
}
