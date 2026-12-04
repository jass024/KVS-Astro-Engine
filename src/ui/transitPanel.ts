// The Transit tab: status badges and the transit-over-natal table. Spec: CLAUDE.md section 5.2.

import { formatDms } from "../astro/angles";
import { ashtakavarga, AV_PLANETS, BAV_FAVOURABLE_FROM, transitAshtakavarga, type AvPlanet } from "../astro/ashtakavarga";
import type { Chart } from "../astro/chart";
import { dignityOf } from "../astro/chart";
import { GRAHA_ABBR, SIGNS, type GrahaId } from "../astro/constants";
import type { TransitAnalysis, TransitRow } from "../astro/transit";
import { flagText } from "./chartView";

const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

function gocharaCell(row: TransitRow): string {
  const g = row.gochara;
  if (!g.good) return `<td class="bad">Bad</td>`;
  if (g.blockedBy.length === 0) return `<td class="good">Good</td>`;
  const by = g.blockedBy.map((id) => GRAHA_ABBR[id]).join(", ");
  return `<td class="blocked">Good, but blocked<br><span class="small">vedha from ${by} in the ${ordinal(g.vedhaHouse ?? 0)}</span></td>`;
}

function conjunctionCell(row: TransitRow): string {
  if (row.conjunctions.length === 0) return `<td class="muted">—</td>`;
  const parts = row.conjunctions.map((c) => {
    const name = c.point === "Lagna" ? "As" : GRAHA_ABBR[c.point];
    return `${name} <span class="small">${formatDms(Math.abs(c.orb), false)}</span>`;
  });
  return `<td>${parts.join(", ")}</td>`;
}

function aspectCell(row: TransitRow): string {
  if (row.aspects.length === 0) return `<td class="muted">—</td>`;
  const parts = row.aspects.map((a) => {
    const text = `${GRAHA_ABBR[a.natal]} <span class="small">${ordinal(a.aspect)}</span>`;
    return a.repeatsNatal ? `<b class="repeat" title="Repeats a natal aspect">${text} ↻</b>` : text;
  });
  return `<td>${parts.join(", ")}</td>`;
}

export function renderBadges(analysis: TransitAnalysis): string {
  if (analysis.badges.length === 0) {
    return `<p class="badges"><span class="badge quiet">No Sade Sati, Ashtama or Kantaka Shani; no Saturn or Jupiter return</span></p>`;
  }
  return (
    `<p class="badges">` +
    analysis.badges.map((b) => `<span class="badge"><b>${b.label}</b> ${b.detail}</span>`).join("") +
    `</p>`
  );
}

/** Ashtakavarga cells for one transiting planet: bindus in its own BAV, SAV of the sign, and the kakshya. */
function ashtakaCells(row: TransitRow, natal: Chart): string {
  const id = row.transit.id;
  if (!(AV_PLANETS as readonly string[]).includes(id)) return `<td class="muted">—</td><td class="muted">—</td>`;
  const signOf = (g: GrahaId) => natal.grahas.find((x) => x.id === g)!.sign;
  const lagna = natal.ascendant.sign;
  const t = transitAshtakavarga(id as AvPlanet, row.transit.lon, ashtakavarga(signOf, lagna), signOf, lagna);
  return (
    `<td><b class="${t.favourable ? "good" : "bad"}">${t.bav}</b> <span class="small">of 8 · SAV ${t.sav}</span></td>` +
    `<td>${ordinal(t.kakshya)} · ${t.kakshyaLord} <span class="${t.kakshyaBindu ? "good" : "muted"}">${t.kakshyaBindu ? "● bindu" : "○ no bindu"}</span></td>`
  );
}

export function renderTransitTable(analysis: TransitAnalysis, natal: Chart): string {
  let rows = "";
  for (const row of analysis.rows) {
    const t = row.transit;
    rows +=
      `<tr><th scope="row">${t.id}</th>` +
      `<td>${SIGNS[t.sign]} <span class="num">${formatDms(t.deg, false)}</span></td>` +
      `<td>${t.nakshatra.name} ${t.nakshatra.pada} <span class="small">· ${t.nakshatra.lord}</span></td>` +
      `<td>${flagText(t.retrograde, t.combust, dignityOf(t.id, t.sign))}</td>` +
      `<td class="num">${row.houseFromLagna}</td>` +
      `<td class="num">${row.houseFromMoon}</td>` +
      gocharaCell(row) +
      ashtakaCells(row, natal) +
      `<td>${row.tara.name} <span class="small">(${row.tara.count})</span></td>` +
      conjunctionCell(row) +
      aspectCell(row) +
      `</tr>`;
  }
  return (
    `<div class="table-wrap"><table class="data-table transit-table"><thead><tr>` +
    `<th>Transit</th><th>Position</th><th>Nakshatra</th><th>Flags</th>` +
    `<th class="num">From Lagna</th><th class="num">From Moon</th><th>Gochara</th><th>Own BAV</th><th>Kakshya</th><th>Tara Bala</th>` +
    `<th>Conjunct natal</th><th>Aspects natal</th>` +
    `</tr></thead><tbody>${rows}</tbody></table></div>` +
    `<p class="legend">Own BAV = bindus the planet has in the sign it is transiting, in its own Ashtakavarga; ${BAV_FAVOURABLE_FROM} or more is counted as favourable. ` +
    `Kakshya = which eighth of the sign (3°45′ each: Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon, Lagna) the planet is in, and whether that kakshya lord gave a bindu there.</p>` +
    `<p class="legend">Gochara and vedha are counted from the natal Moon. Tara Bala is counted from the birth star; the number is the count. ` +
    `Aspects are by sign; ↻ marks a transit that repeats an aspect the same planet makes in the birth chart.</p>`
  );
}
