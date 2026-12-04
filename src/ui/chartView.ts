// What a chart drawing needs, independent of North / South Indian style.

import { formatDms } from "../astro/angles";
import { dignityOf, type Chart } from "../astro/chart";
import { GRAHA_ABBR, type GrahaId } from "../astro/constants";
import { vargaDef, vargaDegree, vargaSign } from "../astro/vargas";

export interface ChartItem {
  label: string;
  flags: string;
  sub: string | null; // degrees shown under the label
  tag: string | null; // chara karaka (AK, AmK, ...) shown beside the degrees
  kind: "lagna" | "graha" | "badge" | "transit";
}

export interface ChartView {
  title: string;
  lagnaSign: number;
  /** Items in each sign, index 0 = Aries. */
  bySign: ChartItem[][];
}

export const CELL_W = 90;
export const CELL_H = 44;
export const COMPACT_W = 84;
export const COMPACT_H = 21;

export function flagText(retrograde: boolean, combust: boolean, dignity: string | null): string {
  return (
    (retrograde ? "(R)" : "") +
    (combust ? "(C)" : "") +
    (dignity === "exalted" ? "↑" : dignity === "debilitated" ? "↓" : "")
  );
}

export function vargaTitle(n: number): string {
  return `D${n} ${vargaDef(n).name}`;
}

/**
 * Build the drawing data for the divisional chart D-n.
 * @param arudhas D1 arudha signs (index 0 = A1); AL and UL badges are added when given.
 * @param karakaOf chara karaka of each graha (AK, AmK, ...), written beside the planet.
 */
export function buildChartView(
  chart: Chart, n: number, arudhas: number[] | null, karakaOf: Map<GrahaId, string>, transit: Chart | null = null,
): ChartView {
  const bySign: ChartItem[][] = Array.from({ length: 12 }, () => []);
  const sub = (lon: number) => {
    const d = vargaDegree(lon, n);
    return d === null ? null : formatDms(d, false);
  };

  const lagnaSign = vargaSign(chart.ascendant.lon, n);
  bySign[lagnaSign].push({ label: "As", flags: "", sub: sub(chart.ascendant.lon), tag: null, kind: "lagna" });

  for (const g of chart.grahas) {
    const sign = vargaSign(g.lon, n);
    bySign[sign].push({
      label: GRAHA_ABBR[g.id],
      flags: flagText(g.retrograde, g.combust, dignityOf(g.id, sign)),
      sub: sub(g.lon),
      tag: karakaOf.get(g.id) ?? null,
      kind: "graha",
    });
  }

  if (arudhas) {
    bySign[arudhas[0]].push({ label: "AL", flags: "", sub: null, tag: null, kind: "badge" });
    bySign[arudhas[11]].push({ label: "UL", flags: "", sub: null, tag: null, kind: "badge" });
  }

  if (transit) addTransitItems(bySign, transit, n);

  return { title: vargaTitle(n), lagnaSign, bySign };
}

function addTransitItems(bySign: ChartItem[][], transit: Chart, n: number): void {
  for (const g of transit.grahas) {
    const sign = vargaSign(g.lon, n);
    const d = vargaDegree(g.lon, n);
    bySign[sign].push({
      label: GRAHA_ABBR[g.id],
      flags: flagText(g.retrograde, g.combust, dignityOf(g.id, sign)),
      sub: d === null ? null : formatDms(d, false),
      tag: null,
      kind: "transit",
    });
  }
}

/** A chart of the transit planets alone, in the houses of the natal Lagna. */
export function buildTransitView(natal: Chart, transit: Chart, n: number): ChartView {
  const bySign: ChartItem[][] = Array.from({ length: 12 }, () => []);
  addTransitItems(bySign, transit, n);
  return { title: `Transit ${vargaTitle(n)}`, lagnaSign: vargaSign(natal.ascendant.lon, n), bySign };
}

/** One item (planet, Lagna or badge) centred on (x, y). */
export function itemSvg(item: ChartItem, x: number, y: number, compact: boolean): string {
  const cls =
    item.kind === "lagna" ? "g-lagna" : item.kind === "badge" ? "g-badge" : item.kind === "transit" ? "g-transit" : "g-name";
  const flags = item.flags ? `<tspan class="g-flag">${item.flags}</tspan>` : "";
  const tag = item.tag ? `<tspan class="g-tag">${item.tag}</tspan>` : "";
  if (compact) {
    // Crowded house: one short line. The karaka is kept; otherwise the whole degree is shown.
    const deg = item.sub ? " " + item.sub.slice(0, item.sub.indexOf("°") + 1) : "";
    return `<text x="${x}" y="${y + 5}" class="g-compact"><tspan class="${cls}">${item.label}</tspan>${flags}${tag ? " " + tag : deg}</text>`;
  }
  if (!item.sub && !tag) return `<text x="${x}" y="${y + 7}" class="${cls}">${item.label}${flags}</text>`;
  return (
    `<text x="${x}" y="${y - 3}" class="${cls}">${item.label}${flags}</text>` +
    `<text x="${x}" y="${y + 16}" class="g-deg">${item.sub ?? ""}${item.sub && tag ? " " : ""}${tag}</text>`
  );
}
