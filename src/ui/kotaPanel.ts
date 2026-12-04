// The Kota Chakra tab: the fort diagram (East at the top) and a table of the transit planets in it.

import type { Chart } from "../astro/chart";
import { GRAHA_ABBR, GRAHAS, SIGNS, type GrahaId } from "../astro/constants";
import {
  kotaChakra, KOTA_ZONE_MEANING, NAKSHATRAS_28, NAKSHATRAS_28_SHORT, type KotaPlace, type KotaZone,
} from "../astro/kota";

const S = 600;
const C = S / 2;
// Distance from the centre at which each zone's stars are written, and the edge of each zone.
const RADIUS: Record<KotaZone, number> = { Bahya: 250, Prakara: 181, Madhya: 119, Stambha: 50 };
// On the left and right sides the stars sit on one horizontal line, so alternate ones are nudged up or down.
const SIDE_NUDGE: Record<KotaZone, number> = { Bahya: 0, Prakara: 34, Madhya: -34, Stambha: 0 };
const EDGE: Array<[KotaZone, number]> = [["Bahya", 292], ["Prakara", 216], ["Madhya", 147], ["Stambha", 92]];
// East is at the top, so the four sides run top, right, bottom, left (East, South, West, North).
const SIDE_VECTOR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
// The corner each side is entered from: NE (top-left), SE (top-right), SW (bottom-right), NW (bottom-left).
const CORNER_VECTOR = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const NATURAL_MALEFICS: GrahaId[] = ["Sun", "Mars", "Saturn", "Rahu", "Ketu"];

function position(place: KotaPlace): { x: number; y: number } {
  const side = Math.floor((place.count - 1) / 7);
  const [dx, dy] = place.path === "entry" ? CORNER_VECTOR[side] : SIDE_VECTOR[side];
  const r = RADIUS[place.zone];
  const horizontal = place.path !== "entry" && dy === 0;
  return { x: C + dx * r, y: C + dy * r + (horizontal ? SIDE_NUDGE[place.zone] : 0) };
}

export function renderKota(natal: Chart, transit: Chart, whenLabel: string, kotaPaala: GrahaId | ""): string {
  const kota = kotaChakra(natal, transit.grahas);
  const moonSign = natal.grahas.find((g) => g.id === "Moon")!.sign;

  // ---- diagram ----
  let svg = "";
  for (const [zone, half] of EDGE) {
    svg += `<rect x="${C - half}" y="${C - half}" width="${2 * half}" height="${2 * half}" class="kota-zone kota-${zone.toLowerCase()}"/>`;
  }
  svg +=
    `<text x="${C + 286}" y="${C - 276}" class="kota-label" text-anchor="end">BAHYA</text>` +
    `<text x="${C + 210}" y="${C - 200}" class="kota-label" text-anchor="end">PRAKARA</text>` +
    `<text x="${C + 141}" y="${C - 131}" class="kota-label" text-anchor="end">MADHYA</text>` +
    `<text x="${C + 87}" y="${C - 78}" class="kota-label" text-anchor="end">STAMBHA</text>` +
    `<text x="${C}" y="16" class="kota-dir">EAST</text><text x="${C}" y="${S - 6}" class="kota-dir">WEST</text>` +
    `<text x="14" y="${C}" class="kota-dir" transform="rotate(-90 14 ${C})">NORTH</text>` +
    `<text x="${S - 14}" y="${C}" class="kota-dir" transform="rotate(90 ${S - 14} ${C})">SOUTH</text>`;

  for (const cell of kota.cells) {
    const { x, y } = position(cell);
    const janma = cell.count === 1;
    svg += `<text x="${x}" y="${y - 3}" class="kota-star${janma ? " kota-janma" : ""}">${cell.count} ${NAKSHATRAS_28_SHORT[cell.nakshatra]}${janma ? " ★" : ""}</text>`;
    if (cell.planets.length) {
      const names = cell.planets
        .map((p) => {
          const mark = p.isKotaSwami ? "kota-swami" : p.id === kotaPaala ? "kota-paala" : "";
          return `<tspan${mark ? ` class="${mark}"` : ""}>${GRAHA_ABBR[p.id]}${p.retrograde ? "ᴿ" : ""}</tspan>`;
        })
        .join(" ");
      svg += `<text x="${x}" y="${y + 15}" class="kota-planets">${names}</text>`;
    }
  }

  // ---- table ----
  let rows = "";
  for (const p of kota.planets) {
    const notes: string[] = [];
    if (p.isKotaSwami) notes.push("Kota Swami");
    if (p.id === kotaPaala) notes.push("Kota Paala");
    const inside = p.zone === "Stambha" || p.zone === "Madhya";
    if (inside && NATURAL_MALEFICS.includes(p.id)) notes.push("malefic inside the fort");
    rows +=
      `<tr${p.isKotaSwami || p.id === kotaPaala ? ' class="key-row"' : ""}><th scope="row">${p.id}${p.retrograde ? " (R)" : ""}</th>` +
      `<td>${NAKSHATRAS_28[p.nakshatra]}</td><td class="num">${p.count}</td>` +
      `<td>${p.zone} <span class="small">· ${KOTA_ZONE_MEANING[p.zone]}</span></td>` +
      `<td>${p.line}${p.path === "entry" ? " corner (entry)" : p.path === "exit" ? " side (exit)" : " side"}</td>` +
      `<td class="${p.motion === "inward" ? "blocked" : ""}">${p.motion}</td>` +
      `<td>${notes.join(", ") || '<span class="muted">—</span>'}</td></tr>`;
  }

  const paalaOptions =
    `<option value="">not set</option>` +
    GRAHAS.map((id) => `<option value="${id}"${id === kotaPaala ? " selected" : ""}>${id}</option>`).join("");

  return (
    `<p class="message av-note"><b>Not yet checked against other software.</b> The layout is the commonly taught one; please compare one chart before relying on it.</p>` +
    `<div class="ev-row">` +
    `<span>Birth star: <b>${NAKSHATRAS_28[kota.janma]}</b></span>` +
    `<span>Kota Swami: <b>${kota.kotaSwami}</b> <span class="small">(lord of the Moon sign, ${SIGNS[moonSign]})</span></span>` +
    `<span><label for="kota-paala">Kota Paala</label> <select id="kota-paala">${paalaOptions}</select></span>` +
    `</div>` +
    `<div class="kota-layout">` +
    `<div><svg viewBox="0 0 ${S} ${S}" class="chart-svg kota-svg" role="img" aria-label="Kota Chakra">${svg}</svg>` +
    `<p class="legend">Transit planets on ${whenLabel}. ★ is the birth star (count 1); numbers count from it, Abhijit included. ` +
    `Underlined = Kota Swami. ᴿ = retrograde.</p></div>` +
    `<div><div class="table-wrap"><table class="data-table"><thead><tr>` +
    `<th>Transit</th><th>Nakshatra</th><th class="num">Count</th><th>Zone</th><th>Line</th><th>Moving</th><th>Notes</th>` +
    `</tr></thead><tbody>${rows}</tbody></table></div>` +
    `<p class="legend">Each side of the fort holds seven stars: three coming in along the corner line, the pillar star, then three going out along the side. ` +
    `A direct planet follows the count; a retrograde planet moves the other way. Stambha = counts 4, 11, 18, 25; Madhya = 3, 5, 10, 12, 17, 19, 24, 26; ` +
    `Prakara = 2, 6, 9, 13, 16, 20, 23, 27; Bahya = 1, 7, 8, 14, 15, 21, 22, 28.</p></div>` +
    `</div>`
  );
}
