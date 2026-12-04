// The Patterns tab: what repeats across the 16 divisional charts.

import type { Chart } from "../astro/chart";
import { VARGAS } from "../astro/constants";
import { findPatterns, PATTERN_KINDS, type Pattern, type PatternKind } from "../astro/patterns";
import { escapeHtml } from "./panels";

const ALL = VARGAS.map((v) => v.n);

function chips(p: Pattern): string {
  return ALL.map((n) => {
    const on = p.vargas.includes(n);
    const key = on && (n === 1 || n === 9);
    return `<span class="pat-chip${on ? " on" : ""}${key ? " key" : ""}">D${n}</span>`;
  }).join("");
}

export function renderPatterns(chart: Chart, sensitivity: number): string {
  const patterns = findPatterns(chart, sensitivity);
  const options = [[1, "Strongest only"], [0, "Normal"], [-1, "Show more"]]
    .map(([value, label]) => `<option value="${value}"${value === sensitivity ? " selected" : ""}>${label}</option>`)
    .join("");

  // Group by kind, keeping the ranking inside each group; groups are ordered by their best pattern.
  const groups = new Map<PatternKind, Pattern[]>();
  for (const p of patterns) groups.set(p.kind, [...(groups.get(p.kind) ?? []), p]);

  const top = patterns.slice(0, 8);
  let topRows = "";
  top.forEach((p, i) => {
    topRows +=
      `<tr${p.inRashiAndNavamsha ? ' class="key-row"' : ""}><td class="num">${i + 1}</td>` +
      `<th scope="row">${escapeHtml(p.text)}</th><td class="num">${p.count} of 16</td>` +
      `<td><div class="pat-chips">${chips(p)}</div></td></tr>`;
  });

  let sections = "";
  for (const [kind, list] of groups) {
    const info = PATTERN_KINDS[kind];
    sections +=
      `<h4 class="pat-kind">${info.label} <span class="hint">(${list.length}; shown from ${Math.max(2, info.min + sensitivity)} charts, ${info.chance})</span></h4>` +
      `<div class="table-wrap"><table class="data-table pat-table"><tbody>` +
      list.map((p) =>
        `<tr${p.inRashiAndNavamsha ? ' class="key-row"' : ""}><th scope="row">${escapeHtml(p.text)}</th>` +
        `<td class="num">${p.count} of 16</td><td><div class="pat-chips">${chips(p)}</div></td></tr>`).join("") +
      `</tbody></table></div>`;
  }

  return (
    `<div class="ev-row"><span><label for="pattern-sensitivity">Show</label> <select id="pattern-sensitivity">${options}</select></span></div>` +
    `<p class="message av-note"><b>Repeats across the divisional charts.</b> One placement in one chart is not a pattern; this lists what turns up ` +
    `noticeably more often than chance across all 16 charts (D1 to D60). Bold rows include both D1 and D9. ` +
    `The thresholds are this tool's own choice, not a classical rule, and nothing here is verified against other software.</p>` +
    (patterns.length === 0
      ? `<p class="legend">No repeated pattern reaches the threshold. Try "Show more".</p>`
      : `<h3>Strongest repeats (${Math.min(8, patterns.length)} of ${patterns.length})</h3>` +
        `<div class="table-wrap"><table class="data-table pat-table"><thead><tr>` +
        `<th class="num">#</th><th>What repeats</th><th class="num">How often</th><th>In which charts</th>` +
        `</tr></thead><tbody>${topRows}</tbody></table></div>` +
        `<h3>All patterns by kind</h3>${sections}`) +
    `<p class="legend">Filled boxes are the charts where the pattern holds; the darker ones are D1 and D9. ` +
    `Houses are whole-sign from each chart's own Lagna. Higher charts (D40, D45, D60) change within minutes of birth time, so a repeat that depends on them needs an accurate time.</p>`
  );
}
