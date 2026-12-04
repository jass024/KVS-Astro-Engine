// The Yogas tab: only the yogas that ARE formed, from the Rashi chart, the Navamsha,
// Jaimini rules and the nakshatras. Each shows its rule, its source and what triggered it.

import type { Chart } from "../astro/chart";
import { DOSHA_RULES, DOSHA_YOGA_IDS, detectedYogas, findDoshas } from "../astro/doshas";
import { nakshatraHighlights } from "../astro/nakshatraNotes";
import { findYogas, type YogaResult } from "../astro/yogas";
import { escapeHtml, renderAssumptions } from "./panels";
import { renderClassicalLibrary } from "./classicalPanel";

function card(y: YogaResult, kind: string): string {
  return (
    `<article class="yoga yoga-${kind}">` +
    `<h4>${escapeHtml(y.name)} <span class="yoga-group">${escapeHtml(y.group)}</span></h4>` +
    `<p class="yoga-rule"><b>Rule:</b> ${escapeHtml(y.rule)}</p>` +
    `<p class="yoga-source"><b>Source:</b> ${escapeHtml(y.source)}</p>` +
    `<p class="yoga-why"><b>In this chart:</b></p>` +
    `<ul class="factor-list">${y.evidence.map((e) => `<li>${escapeHtml(e)}</li>`).join("")}</ul>` +
    `</article>`
  );
}

function section(title: string, hint: string, list: YogaResult[], kind: string, empty: string): string {
  return (
    `<h3>${title} (${list.length}) <span class="hint">${hint}</span></h3>` +
    (list.length ? `<div class="yoga-grid">${list.map((y) => card(y, kind)).join("")}</div>` : `<p class="legend">${empty}</p>`)
  );
}

export function renderYogas(chart: Chart): string {
  // The same lists that the chart summary counts, so the numbers always agree.
  const { rashi, navamsha, jaimini } = detectedYogas(chart);
  const stars = nakshatraHighlights(chart);
  const sameInBoth = rashi.filter((y) => navamsha.some((n) => n.id === y.id)).map((y) => y.name);

  return (
    `<p class="message av-note"><b>Only yogas that are formed are shown.</b> Kemadruma, Guru-Chandala and Kala Sarpa appear under Doshas. Sources are given by text and chapter as commonly cited; ` +
    `please confirm any rule you rely on against your own copy. Nothing here is verified against other software.</p>` +
    (sameInBoth.length
      ? `<p class="yoga-both"><b>Formed in both D1 and D9:</b> ${sameInBoth.map(escapeHtml).join(", ")}</p>`
      : "") +
    section("Rashi chart", "D1", rashi, "d1", "None of the yogas in the library is formed in the Rashi chart.") +
    section("Navamsha", "D9, with houses counted from the Navamsha Lagna", navamsha, "d9", "None of the yogas in the library is formed in the Navamsha.") +
    section("Jaimini", "chara karakas, rashi drishti and arudha", jaimini, "jaimini", "No Jaimini yoga in the library is formed.") +
    section("Nakshatra specialities", "what stands out by star", stars, "star", "Nothing stands out by nakshatra.") +
    `<p class="legend">The nakshatra section uses general, widely taught principles. It is <b>not</b> taken from the book Nakshatra Chintamani: ` +
    `I do not have that text, and its rules should not be guessed. Send me the rules you use from it and they can be added here with the book as the source.</p>`
  );
}


/** The Doshas tab: only doshas that are present, each with its rule, source and trigger. */
export function renderDoshas(chart: Chart): string {
  const doshas = findDoshas(chart);
  return (
    `<p class="message av-note"><b>Only doshas that are present are shown.</b> Kemadruma's cancellations (BPHS 37.11–13, Brihat Jataka 13.3) are checked and a cancelled Kemadruma is marked; other doshas' cancellations are not evaluated, ` +
    `and nothing here is verified against other software.</p>` +
    (doshas.length
      ? `<div class="yoga-grid">${doshas.map((d) => card(d, "dosha")).join("")}</div>`
      : `<p class="legend">None of the doshas checked by this tool is present in this chart.</p>`)
  );
}

/** The Library page: every rule the tool uses, with its source, and the settings and assumptions. */
export function renderLibrary(chart: Chart): string {
  // Any chart lists every yoga definition; whether it is formed does not matter here.
  const yogas = findYogas(chart);
  const row = (name: string, group: string, rule: string, source: string) =>
    `<tr><th scope="row">${escapeHtml(name)}<br><span class="small">${escapeHtml(group)}</span></th>` +
    `<td>${escapeHtml(rule)}</td><td class="small">${escapeHtml(source)}</td></tr>`;
  const yogaRows = yogas.filter((y) => !DOSHA_YOGA_IDS.includes(y.id)).map((y) => row(y.name, y.group, y.rule, y.source)).join("");
  const doshaRows =
    DOSHA_RULES.map((d) => row(d.name, "Dosha", d.rule, d.source)).join("") +
    yogas.filter((y) => DOSHA_YOGA_IDS.includes(y.id)).map((y) => row(y.name.replace(/ Yoga$/, " Dosha"), "Dosha", y.rule, y.source)).join("");
  const table = (rows: string) =>
    `<div class="table-wrap"><table class="data-table lib-table"><thead><tr><th>Name</th><th>Rule</th><th>Source</th></tr></thead>` +
    `<tbody>${rows}</tbody></table></div>`;
  return (
    `<h3>Settings &amp; assumptions</h3><div class="lib-assumptions">${renderAssumptions()}</div>` +
    renderClassicalLibrary() +
    `<h3>Yoga rules <span class="hint">(${yogas.length - DOSHA_YOGA_IDS.length}, also run on D9; Jaimini and nakshatra rules are in their own tabs)</span></h3>` +
    table(yogaRows) +
    `<h3>Dosha rules</h3>` + table(doshaRows)
  );
}
