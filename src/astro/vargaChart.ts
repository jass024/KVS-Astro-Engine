// A divisional chart as a full Chart object, so the same rules (yogas, patterns) can be run on it.

import { chartFromLongitudes, type Chart, type RawPosition } from "./chart";
import type { GrahaId } from "./constants";
import { vargaDegree, vargaSign } from "./vargas";

/** Longitude of a point inside the divisional chart D-n: its varga sign plus its varga degree. */
function vargaLongitude(lon: number, n: number): number {
  return vargaSign(lon, n) * 30 + (vargaDegree(lon, n) ?? 15);
}

/** The divisional chart D-n of a natal chart (signs and houses of that chart; retrograde flags kept). */
export function vargaChart(chart: Chart, n: number): Chart {
  if (n === 1) return chart;
  const raw = {} as Record<GrahaId, RawPosition>;
  for (const g of chart.grahas) raw[g.id] = { lon: vargaLongitude(g.lon, n), retrograde: g.retrograde };
  const result = chartFromLongitudes(vargaLongitude(chart.ascendant.lon, n), raw);
  // Combustion is a D1 fact; carry it over instead of recomputing it from varga degrees.
  result.grahas.forEach((g) => { g.combust = chart.grahas.find((x) => x.id === g.id)!.combust; });
  return result;
}
