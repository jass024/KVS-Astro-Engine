// Doshas, and the yoga count used by the chart summary. Only what is present is returned.
//
// Three yogas of the library (Kemadruma, Guru-Chandala, Kala Sarpa) are commonly treated
// as doshas, so they are listed under Doshas and not counted as yogas.

import type { Chart } from "./chart";
import { SIGNS, type GrahaId } from "./constants";
import { jaiminiYogas } from "./jaimini";
import { vargaChart } from "./vargaChart";
import { findYogas, type YogaResult } from "./yogas";

/** Yogas from the library that are counted as doshas. */
export const DOSHA_YOGA_IDS: readonly string[] = ["kemadruma", "guru-chandala", "kala-sarpa"];

/** Mangal (Kuja) dosha: houses counted from the Lagna. Some traditions leave out the 2nd. */
export const MANGAL_DOSHA_HOUSES: readonly number[] = [1, 2, 4, 7, 8, 12];

const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

const MANGAL = {
  name: "Mangal (Kuja) Dosha",
  source: "Traditional rule used in marriage matching (as commonly taught); not a BPHS yoga",
  rule: `Mars in the ${MANGAL_DOSHA_HOUSES.map(ordinal).join(", ")} house from the Lagna. Some traditions leave out the 2nd, and also check from the Moon and Venus. Cancellations are NOT evaluated.`,
};
const GRAHAN = {
  name: "Grahan Dosha",
  source: "Modern; not found in the classical texts",
  rule: "The Sun or the Moon in the same sign as Rahu or Ketu.",
};

/** The dosha rules of this file (the others come from the yoga library), for the Library page. */
export const DOSHA_RULES: ReadonlyArray<{ name: string; source: string; rule: string }> = [MANGAL, GRAHAN];

export interface DetectedYogas {
  rashi: YogaResult[];
  navamsha: YogaResult[];
  /** Jaimini results: Raja Yogas and the Karakamsa / Arudha highlights. */
  jaimini: YogaResult[];
  /** Number of yogas: D1 + D9 + Jaimini Raja Yogas (highlights are not counted as yogas). */
  counts: { rashi: number; navamsha: number; jaimini: number; total: number };
}

/** Every yoga formed in the chart, as shown on the Yogas tab and counted in the summary. */
export function detectedYogas(chart: Chart): DetectedYogas {
  const d9 = vargaChart(chart, 9);
  const keep = (y: YogaResult) => y.present && !DOSHA_YOGA_IDS.includes(y.id);
  const rashi = findYogas(chart).filter(keep);
  // Kala Sarpa depends on degrees along the whole zodiac, so it is read from D1 only.
  const navamsha = findYogas(d9).filter((y) => keep(y) && y.id !== "kala-sarpa");
  const jaimini = [...jaiminiYogas(chart, chart, "D1"), ...jaiminiYogas(d9, chart, "D9")];
  const raja = jaimini.filter((y) => y.id.startsWith("jaimini-")).length;
  return {
    rashi, navamsha, jaimini,
    counts: { rashi: rashi.length, navamsha: navamsha.length, jaimini: raja, total: rashi.length + navamsha.length + raja },
  };
}

/** Doshas that are present and not cancelled. */
export function activeDoshas(chart: Chart): YogaResult[] {
  return findDoshas(chart).filter((d) => !d.cancelled);
}

/** Doshas present in the D1 chart, each with its rule, source and what triggered it (cancelled ones are marked). */
export function findDoshas(chart: Chart): YogaResult[] {
  const out: YogaResult[] = [];
  const g = (id: GrahaId) => chart.grahas.find((x) => x.id === id)!;
  const count = (from: number, to: number) => ((to - from + 12) % 12) + 1;

  // Mangal (Kuja) dosha, judged from the Lagna; the Moon and Venus are listed for reference.
  const mars = g("Mars");
  const fromLagna = count(chart.ascendant.sign, mars.sign);
  if (MANGAL_DOSHA_HOUSES.includes(fromLagna)) {
    const from = (label: string, sign: number) => {
      const h = count(sign, mars.sign);
      return `From ${label}: Mars is in the ${ordinal(h)}${MANGAL_DOSHA_HOUSES.includes(h) ? " (a dosha house)" : ""}`;
    };
    out.push({
      id: "mangal", ...MANGAL, group: "Dosha",
      present: true,
      evidence: [
        `Mars is in ${SIGNS[mars.sign]}, the ${ordinal(fromLagna)} from the Lagna`,
        from("the Moon", g("Moon").sign),
        from("Venus", g("Venus").sign),
      ],
    });
  }

  // Grahan (eclipse) dosha: a luminary in the same sign as a node.
  const eclipse: string[] = [];
  for (const light of ["Sun", "Moon"] as const) {
    for (const node of ["Rahu", "Ketu"] as const) {
      if (g(light).sign === g(node).sign) eclipse.push(`${light} and ${node} together in ${SIGNS[g(light).sign]}`);
    }
  }
  if (eclipse.length) {
    out.push({
      id: "grahan", ...GRAHAN, group: "Dosha",
      present: true, evidence: eclipse,
    });
  }

  // Yogas of the library that are treated as doshas.
  for (const y of findYogas(chart)) {
    if (y.present && DOSHA_YOGA_IDS.includes(y.id)) {
      out.push({ ...y, name: `${y.name.replace(/ Yoga$/, " Dosha")}${y.cancelled ? " (cancelled)" : ""}`, group: "Dosha" });
    }
  }
  return out;
}
