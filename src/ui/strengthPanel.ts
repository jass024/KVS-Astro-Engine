// The Strength tab: Vimshopaka Bala with the standing of every planet in every divisional chart.

import type { Chart } from "../astro/chart";
import { shadbala, SHADBALA_NOTES, SHADBALA_ROWS, type ShadbalaInput } from "../astro/shadbala";
import type { GrahaId } from "../astro/constants";
import {
  DIGNITY_LABEL, DIGNITY_POINTS, DIGNITY_SHORT, PLANETS_7, vimshopakaBala, VIMSHOPAKA_NAMES, VIMSHOPAKA_SCHEMES,
  type Dignity,
} from "../astro/strength";
import { vargaDef } from "../astro/vargas";

/** Shadbala: every component for every planet, then the totals and Ishta / Kashta Phala. */
function renderShadbala(input: ShadbalaInput | null): string {
  if (!input) {
    return (
      `<h3>Shadbala</h3>` +
      `<p class="legend">Shadbala needs the birth date, time and place (for sunrise, the Midheaven and the hour lords). ` +
      `Enter the birth data and press "Calculate chart"; the sample chart has no birth place.</p>`
    );
  }
  const result = shadbala(input);
  const cell = (value: number, digits = 1) => `<td class="num">${value.toFixed(digits)}</td>`;
  const head = `<th>Strength</th>` + result.planets.map((p) => `<th class="num">${p.planet}</th>`).join("");

  let rows = "";
  let group = "";
  for (const [key, label, rowGroup] of SHADBALA_ROWS) {
    if (rowGroup !== group) {
      group = rowGroup;
      const single = SHADBALA_ROWS.filter((r) => r[2] === rowGroup).length === 1;
      if (!single) {
        const sub = (p: (typeof result.planets)[number]) => (rowGroup === "Sthana Bala" ? p.sthana : p.kala);
        rows += `<tr class="sb-group"><th scope="row">${rowGroup}</th>${result.planets.map((p) => cell(sub(p))).join("")}</tr>`;
      }
    }
    const single = SHADBALA_ROWS.filter((r) => r[2] === rowGroup).length === 1;
    const muted = key === "abda" || key === "masa";
    rows +=
      `<tr class="${single ? "sb-group" : "sb-part"}${muted ? " muted" : ""}"><th scope="row">${label}</th>` +
      result.planets.map((p) => cell(p.parts[key])).join("") + `</tr>`;
  }
  rows +=
    `<tr class="key-row"><th scope="row">Total (virupas)</th>${result.planets.map((p) => cell(p.total)).join("")}</tr>` +
    `<tr class="key-row"><th scope="row">Total (rupas)</th>${result.planets.map((p) => cell(p.rupas, 2)).join("")}</tr>` +
    `<tr><th scope="row">Required (rupas)</th>${result.planets.map((p) => cell(p.required / 60, 1)).join("")}</tr>` +
    `<tr><th scope="row">Total ÷ required</th>` +
    result.planets.map((p) => `<td class="num ${p.ratio >= 1 ? "good" : "bad"}">${p.ratio.toFixed(2)}</td>`).join("") + `</tr>` +
    `<tr><th scope="row">Ishta Phala</th>${result.planets.map((p) => cell(p.ishta)).join("")}</tr>` +
    `<tr><th scope="row">Kashta Phala</th>${result.planets.map((p) => cell(p.kashta)).join("")}</tr>`;

  const f = result.facts;
  return (
    `<h3>Shadbala <span class="hint">(virupas; 60 virupas = 1 rupa)</span></h3>` +
    `<p class="legend">Birth moment used: ${f.dayBirth ? "day" : "night"} birth, ${["first", "second", "third"][f.third - 1]} third of the ${f.dayBirth ? "day" : "night"}; ` +
    `weekday lord ${f.weekdayLord}; hora lord ${f.horaLord}; Moon ${f.moonPhaseAngle.toFixed(1)}° from the Sun.</p>` +
    `<div class="table-wrap"><table class="data-table sb-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>` +
    `<p class="legend">Source: Brihat Parashara Hora Shastra, Shadbala chapter, following the method in B.V. Raman's "Graha and Bhava Balas". ` +
    `Ishta Phala = √(Uchcha × Cheshta); Kashta Phala = √((60 − Uchcha) × (60 − Cheshta)).</p>` +
    `<details class="yoga-more"><summary>What is and is not included (please read before comparing with other software)</summary>` +
    `<ul class="factor-list">${SHADBALA_NOTES.map((note) => `<li>${note}</li>`).join("")}</ul></details>`
  );
}

export function renderStrength(chart: Chart, shadbalaInput: ShadbalaInput | null): string {
  const lonOf = (id: GrahaId) => chart.grahas.find((g) => g.id === id)!.lon;
  const result = vimshopakaBala(lonOf);

  let scoreRows = "";
  for (const r of result) {
    scoreRows += `<tr><th scope="row">${r.planet}</th>`;
    for (const name of VIMSHOPAKA_NAMES) {
      const v = r.score[name];
      scoreRows += `<td class="num meter-cell"><span class="meter" aria-hidden="true"><span style="width:${((v / 20) * 100).toFixed(1)}%"></span></span>${v.toFixed(2)}</td>`;
    }
    scoreRows += `</tr>`;
  }

  const vargas = Object.keys(VIMSHOPAKA_SCHEMES.Shodashavarga).map(Number);
  let gridRows = "";
  for (const n of vargas) {
    gridRows += `<tr><th scope="row">D${n} <span class="small">${vargaDef(n).name}</span></th>`;
    for (const r of result) {
      const d = r.dignity[n];
      gridRows += `<td class="num" title="${DIGNITY_LABEL[d]}: ${DIGNITY_POINTS[d]} points"><span class="dig dig-${d}">${DIGNITY_SHORT[d]}</span></td>`;
    }
    gridRows += `</tr>`;
  }
  const key = (Object.keys(DIGNITY_POINTS) as Dignity[])
    .map((d) => `${DIGNITY_SHORT[d]} = ${DIGNITY_LABEL[d]} (${DIGNITY_POINTS[d]})`)
    .join(" · ");
  const weights = VIMSHOPAKA_NAMES.map(
    (name) => `<b>${name}:</b> ${Object.entries(VIMSHOPAKA_SCHEMES[name]).map(([n, w]) => `D${n} ${w}`).join(", ")}`,
  ).join("<br>");

  return (
    `<p class="message av-note"><b>Not yet checked against Jagannatha Hora.</b> Built from the BPHS rules; compare one chart before relying on it. ` +
    `In Shadbala, the year-lord, month-lord and planetary-war strengths are not computed, so totals will be a little lower than other software.</p>` +
    renderShadbala(shadbalaInput) +
    `<div class="duo duo-wide-left">` +
    `<div class="duo-col">` +
    `<h3>Vimshopaka Bala <span class="hint">(out of 20)</span></h3>` +
    `<div class="table-wrap"><table class="data-table"><thead><tr><th>Planet</th>` +
    VIMSHOPAKA_NAMES.map((name) => `<th class="num">${name}</th>`).join("") +
    `</tr></thead><tbody>${scoreRows}</tbody></table></div>` +
    `<p class="legend">Source: Brihat Parashara Hora Shastra, Shodasha Varga Viveka. Score = sum of (chart weight × points for the planet's standing in that chart) ÷ 20. The bar shows the score out of 20.</p>` +
    `<details class="yoga-more"><summary>Weights of each chart in the four schemes</summary><p class="legend">${weights}</p></details>` +
    `</div>` +
    `<div class="duo-col">` +
    `<h3>Standing in each divisional chart</h3>` +
    `<div class="table-wrap"><table class="data-table dig-table"><thead><tr><th>Chart</th>` +
    PLANETS_7.map((p) => `<th class="num">${p}</th>`).join("") +
    `</tr></thead><tbody>${gridRows}</tbody></table></div>` +
    `<p class="legend">${key}. Own = the planet is in its own sign in that chart; otherwise it is judged by its relationship with the lord of the sign it occupies there. ` +
    `Relationship = natural friendship plus temporal friendship (a planet in the 2nd, 3rd, 4th, 10th, 11th or 12th from another in D1 is its temporal friend). ` +
    `Exaltation and moolatrikona are not given extra points in this scheme.</p>` +
    `</div></div>`
  );
}
