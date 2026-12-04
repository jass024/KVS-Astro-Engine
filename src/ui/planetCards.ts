// Compact planet cards shown under the charts: one for the Ascendant, one per graha,
// and (when known) the outer planets, greyed. Everything comes from the calculated chart.

import { formatDms } from "../astro/angles";
import { dignityOf, type Chart, type GrahaPosition, type PointPosition } from "../astro/chart";
import { GRAHA_ABBR, SIGN_LORD, SIGNS, type GrahaId } from "../astro/constants";
import type { NodeType } from "../astro/nodes";
import type { OuterPosition } from "../astro/outer";
import { MOOLATRIKONA } from "../astro/shadbala";
import type { Planet7 } from "../astro/strength";
import { escapeHtml } from "./panels";

// Each body's name colour is set in the stylesheet (class pcn-<Name>), with light and dark theme versions.

const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
/** "Uttara Bhadrapada" -> "U. Bhadrapada", to fit a compact card; the full name is in the tooltip. */
const shortStar = (name: string) => name.replace(/^Purva /, "P. ").replace(/^Uttara /, "U. ");

function chip(text: string, kind: string, title: string): string {
  return `<span class="pc-chip pc-${kind}" title="${escapeHtml(title)}">${escapeHtml(text)}</span>`;
}

function longitude(p: { deg: number; sign: number }): string {
  return (
    `<div class="pc-lon" title="${formatDms(p.deg)} ${SIGNS[p.sign]}">` +
    `${formatDms(p.deg, false)} <span class="pc-sign">${SIGNS[p.sign]}</span></div>`
  );
}

function star(p: { nakshatra: PointPosition["nakshatra"] }): string {
  const n = p.nakshatra;
  return (
    `<div class="pc-star" title="${n.name} pada ${n.pada}, lord ${n.lord}">` +
    `${shortStar(n.name)} ${n.pada} <span class="pc-dim">· ${GRAHA_ABBR[n.lord as GrahaId] ?? n.lord}</span></div>`
  );
}

function speedText(speed: number | null): string {
  if (speed === null) return "";
  // Two decimals, except for the fast Moon, where one is enough and keeps the card line short.
  const digits = Math.abs(speed) >= 10 ? 1 : 2;
  return `${speed < 0 ? "−" : ""}${Math.abs(speed).toFixed(digits)}°/d`;
}

/** Dignity by sign in D1, most notable first. */
function dignity(g: GrahaPosition): { text: string; kind: string; title: string } | null {
  const d = dignityOf(g.id, g.sign);
  if (d === "exalted") return { text: "Exalt.", kind: "good", title: `Exalted in ${SIGNS[g.sign]}` };
  if (d === "debilitated") return { text: "Debil.", kind: "bad", title: `Debilitated in ${SIGNS[g.sign]}` };
  const mt = MOOLATRIKONA[g.id as Planet7];
  if (mt && g.sign === mt[0] && g.deg >= mt[1] && g.deg < mt[2]) {
    return { text: "MT", kind: "good", title: `Moolatrikona (${SIGNS[mt[0]]} ${mt[1]}°–${mt[2]}°)` };
  }
  if (SIGN_LORD[g.sign] === g.id) return { text: "Own", kind: "good", title: `Own sign ${SIGNS[g.sign]}` };
  return null;
}

function card(name: string, chips: string, body: string, extra = ""): string {
  return (
    `<article class="pcard${extra}">` +
    `<div class="pc-head"><span class="pc-name pcn-${name}">${name}</span><span class="pc-chips">${chips}</span></div>` +
    body + `</article>`
  );
}

export interface PlanetCardOptions {
  /** Chara karaka of each graha (AK, AmK, ...); empty to leave them out. */
  karakaOf: Map<GrahaId, string>;
  nodeType: NodeType;
  outer: OuterPosition[] | null;
}

export function renderPlanetCards(chart: Chart, options: PlanetCardOptions): string {
  const a = chart.ascendant;
  const lagnaLord = SIGN_LORD[a.sign];
  const lordHouse = chart.grahas.find((g) => g.id === lagnaLord)!.house;
  let html = card(
    "Ascendant",
    chip("Lagna", "lagna", "Rising sign; houses are counted from here"),
    longitude(a) + star(a) +
      `<div class="pc-meta">Lord ${lagnaLord} <span class="pc-dim">in the ${ordinal(lordHouse)}</span></div>`,
    " pcard-asc",
  );

  for (const g of chart.grahas) {
    const node = g.id === "Rahu" || g.id === "Ketu";
    const chips: string[] = [];
    const karaka = options.karakaOf.get(g.id);
    if (karaka) chips.push(chip(karaka, "karaka", `Chara karaka: ${karaka}`));
    if (g.retrograde && !node) chips.push(chip("R", "retro", "Retrograde"));
    if (g.combust) chips.push(chip("C", "combust", "Combust (close to the Sun)"));
    // Dignity goes on the last line, so the name line never holds more than three small badges.
    const d = dignity(g);
    const motion = node
      ? `${options.nodeType === "true" ? "True" : "Mean"} node`
      : speedText(g.speed);
    html += card(
      g.id, chips.join(""),
      longitude(g) + star(g) +
        `<div class="pc-meta">${d ? chip(d.text, d.kind, d.title) + " " : ""}` +
        `<span title="House ${g.house} from the Lagna">H${g.house}</span>` +
        `${motion ? ` <span class="pc-dim" title="${node ? motion : "Daily motion in longitude"}">· ${motion}</span>` : ""}</div>`,
    );
  }

  for (const o of options.outer ?? []) {
    html += card(
      o.id,
      (o.retrograde ? chip("R", "retro", "Retrograde") : "") + chip("outer", "outer", "Outer planet: shown for reference, not used in the classical rules"),
      longitude(o) + star(o) +
        `<div class="pc-meta"><span title="House ${o.house} from the Lagna">H${o.house}</span> <span class="pc-dim">· ${speedText(o.speed)}</span></div>`,
      " pcard-outer",
    );
  }
  return html;
}
