// The Ashtakavarga tab: BAV of the seven planets and the SAV, sign by sign.

import { ashtakavarga, AV_PLANETS, BAV_TOTALS, SAV_TOTAL } from "../astro/ashtakavarga";
import type { Chart } from "../astro/chart";
import { SIGNS, SIGN_ABBR, type GrahaId } from "../astro/constants";

export function renderAshtakavarga(natal: Chart, transit: Chart, whenLabel: string): string {
  const signOf = (id: GrahaId) => natal.grahas.find((g) => g.id === id)!.sign;
  const lagna = natal.ascendant.sign;
  const av = ashtakavarga(signOf, lagna);
  const house = (sign: number) => ((sign - lagna + 12) % 12) + 1;
  const cls = (sign: number) => (sign === lagna ? ' class="num av-lagna"' : ' class="num"');
  // A neutral heat shade: deeper for more bindus (no good/bad threshold is implied).
  const heat = (sign: number, value: number, max: number) =>
    `<td class="num av-heat${sign === lagna ? " av-lagna" : ""}" style="--h:${Math.round(Math.max(0, Math.min(1, value / max)) * 46)}%">`;

  let head = `<th>Sign</th>`;
  let houses = `<th>House</th>`;
  for (let sign = 0; sign < 12; sign++) {
    head += `<th${cls(sign)} title="${SIGNS[sign]}">${SIGN_ABBR[sign]}</th>`;
    houses += `<td${cls(sign)}>${house(sign)}</td>`;
  }

  let rows = "";
  for (const planet of AV_PLANETS) {
    rows += `<tr><th scope="row">${planet}</th>`;
    av.bav[planet].forEach((bindus, sign) => {
      const own = signOf(planet) === sign ? ' <span class="av-own" title="The planet is in this sign">•</span>' : "";
      rows += `${heat(sign, bindus, 8)}${bindus}${own}</td>`;
    });
    rows += `<td class="num av-total">${BAV_TOTALS[planet]}</td></tr>`;
  }
  let savRow = `<tr class="key-row"><th scope="row">SAV</th>`;
  const savMax = Math.max(...av.sav);
  av.sav.forEach((bindus, sign) => { savRow += `${heat(sign, bindus, savMax)}${bindus}</td>`; });
  savRow += `<td class="num av-total">${SAV_TOTAL}</td></tr>`;

  // For the selected date: the points each transiting planet has in the sign it is in.
  let transitRows = "";
  for (const planet of AV_PLANETS) {
    const t = transit.grahas.find((g) => g.id === planet)!;
    transitRows +=
      `<tr><th scope="row">${planet}</th><td>${SIGNS[t.sign]}</td><td class="num">${house(t.sign)}</td>` +
      `<td class="num">${av.bav[planet][t.sign]}</td><td class="num">${av.sav[t.sign]}</td></tr>`;
  }

  return (
    `<p class="message av-note"><b>Not yet checked against Jagannatha Hora.</b> The tables are the standard BPHS ones and the totals are correct, ` +
    `but please compare this table with your software before relying on it.</p>` +
    `<h3>Bhinnashtakavarga and Sarvashtakavarga <span class="hint">(from the D1 chart)</span></h3>` +
    `<div class="table-wrap"><table class="data-table av-table"><thead><tr>${head}<th class="num">Total</th></tr>` +
    `<tr class="av-houses">${houses}<td></td></tr></thead><tbody>${rows}${savRow}</tbody></table></div>` +
    `<p class="legend">Each number is the bindus (points) in that sign; the deeper the gold, the more bindus (out of 8 for a planet; for SAV, against the highest sign). The outlined column is the Lagna sign; • marks the sign the planet occupies. ` +
    `The Lagna counts as a contributor, so the totals are 48, 49, 39, 54, 56, 52, 39 and 337.</p>` +
    `<h3>Transits on ${whenLabel}</h3>` +
    `<div class="table-wrap"><table class="data-table narrow"><thead><tr>` +
    `<th>Transit planet</th><th>In sign</th><th class="num">House from Lagna</th>` +
    `<th class="num">Points in its own BAV</th><th class="num">SAV of that sign</th>` +
    `</tr></thead><tbody>${transitRows}</tbody></table></div>`
  );
}
