// Pattern finder: things that REPEAT across the divisional charts.
//
// A single placement in one chart is not a pattern. This module looks through all 16
// divisional charts and reports only what turns up noticeably more often than chance:
// a planet holding the same sign, the same house or the same dignity again and again,
// two planets found together again and again, and yogas that form in both D1 and D9.
//
// Each kind has a threshold (see PATTERN_KINDS) chosen from how often it would happen by
// chance among 16 charts; these thresholds are a design choice of this tool, not a classical rule.

import type { Chart } from "./chart";
import { EXALTATION_SIGN, GRAHAS, SIGN_LORD, SIGNS, VARGAS, type GrahaId } from "./constants";
import { jaiminiYogas } from "./jaimini";
import { PLANETS_7, type Planet7 } from "./strength";
import { vargaChart } from "./vargaChart";
import { findYogas } from "./yogas";

export type PatternKind =
  | "sign" | "house" | "exalted" | "own" | "debilitated" | "together" | "exchange"
  | "dusthana" | "kendraTrikona" | "lagnaLord" | "yoga";

/** Label and the smallest number of charts that counts as a pattern for each kind. */
export const PATTERN_KINDS: Record<PatternKind, { label: string; min: number; chance: string }> = {
  yoga: { label: "Yoga formed in both D1 and D9", min: 2, chance: "both key charts" },
  exalted: { label: "Exalted again and again", min: 3, chance: "about 1 chart in 12 by chance" },
  debilitated: { label: "Debilitated again and again", min: 3, chance: "about 1 chart in 12 by chance" },
  own: { label: "In its own sign again and again", min: 4, chance: "about 1 or 2 charts in 12 by chance" },
  sign: { label: "Same sign in many charts", min: 4, chance: "about 1 chart in 12 by chance" },
  house: { label: "Same house in many charts", min: 4, chance: "about 1 chart in 12 by chance" },
  together: { label: "Two planets together in many charts", min: 4, chance: "about 1 chart in 12 by chance" },
  exchange: { label: "Exchange of signs repeated", min: 2, chance: "rare in any one chart" },
  lagnaLord: { label: "Same planet rules the Lagna of many charts", min: 5, chance: "about 2 charts in 12 by chance" },
  dusthana: { label: "In the 6th, 8th or 12th in most charts", min: 8, chance: "about 4 of 16 by chance" },
  kendraTrikona: { label: "In a kendra or trikona in most charts", min: 12, chance: "about 8 of 16 by chance" },
};

export interface Pattern {
  kind: PatternKind;
  /** Plain statement of what repeats. */
  text: string;
  /** The divisional charts (D-numbers) in which it happens. */
  vargas: number[];
  count: number;
  /** True when both D1 and D9 are among them. */
  inRashiAndNavamsha: boolean;
  /** How far above the threshold it is (used for ranking). */
  margin: number;
}

const OWN_SIGNS: Record<Planet7, number[]> = {
  Sun: [4], Moon: [3], Mars: [0, 7], Mercury: [2, 5], Jupiter: [8, 11], Venus: [1, 6], Saturn: [9, 10],
};
const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

/**
 * Find the repeated patterns of a chart.
 * @param sensitivity added to every threshold: -1 shows more, 0 is normal, +1 shows only the strongest
 */
export function findPatterns(chart: Chart, sensitivity = 0): Pattern[] {
  const ns = VARGAS.map((v) => v.n);
  const charts = new Map(ns.map((n) => [n, vargaChart(chart, n)]));
  const signIn = (n: number, id: GrahaId) => charts.get(n)!.grahas.find((g) => g.id === id)!.sign;
  const houseIn = (n: number, id: GrahaId) => charts.get(n)!.grahas.find((g) => g.id === id)!.house;
  const lagnaIn = (n: number) => charts.get(n)!.ascendant.sign;

  const out: Pattern[] = [];
  const add = (kind: PatternKind, text: string, vargas: number[]) => {
    const min = Math.max(2, PATTERN_KINDS[kind].min + sensitivity);
    if (vargas.length < min) return;
    out.push({
      kind, text, vargas, count: vargas.length,
      inRashiAndNavamsha: vargas.includes(1) && vargas.includes(9),
      margin: vargas.length - min,
    });
  };
  /** The value that occurs most often, with the charts where it occurs. */
  const mode = (value: (n: number) => number) => {
    const groups = new Map<number, number[]>();
    for (const n of ns) groups.set(value(n), [...(groups.get(value(n)) ?? []), n]);
    return [...groups.entries()].sort((a, b) => b[1].length - a[1].length)[0];
  };

  // Same sign and same house, for the nine grahas.
  for (const id of GRAHAS) {
    const [sign, inSign] = mode((n) => signIn(n, id));
    add("sign", `${id} is in ${SIGNS[sign]}`, inSign);
    const [house, inHouse] = mode((n) => houseIn(n, id));
    add("house", `${id} is in the ${ordinal(house)} house from that chart's Lagna`, inHouse);
    add("dusthana", `${id} is in the 6th, 8th or 12th house`, ns.filter((n) => [6, 8, 12].includes(houseIn(n, id))));
    add("kendraTrikona", `${id} is in a kendra or trikona (1, 4, 5, 7, 9, 10)`, ns.filter((n) => [1, 4, 5, 7, 9, 10].includes(houseIn(n, id))));
  }

  // Dignity by sign, for the seven planets.
  for (const id of PLANETS_7) {
    add("exalted", `${id} is exalted`, ns.filter((n) => signIn(n, id) === EXALTATION_SIGN[id]));
    add("debilitated", `${id} is debilitated`, ns.filter((n) => signIn(n, id) === (EXALTATION_SIGN[id]! + 6) % 12));
    add("own", `${id} is in its own sign`, ns.filter((n) => OWN_SIGNS[id].includes(signIn(n, id))));
    add("lagnaLord", `${id} rules the Lagna`, ns.filter((n) => SIGN_LORD[lagnaIn(n)] === id));
  }

  // Pairs: together in one sign, and exchanging signs. Rahu and Ketu are never together, so that pair is skipped.
  for (let i = 0; i < GRAHAS.length; i++) {
    for (let j = i + 1; j < GRAHAS.length; j++) {
      const a = GRAHAS[i];
      const b = GRAHAS[j];
      if (a === "Rahu" && b === "Ketu") continue;
      add("together", `${a} and ${b} are in the same sign`, ns.filter((n) => signIn(n, a) === signIn(n, b)));
      if ((PLANETS_7 as readonly string[]).includes(a) && (PLANETS_7 as readonly string[]).includes(b)) {
        add("exchange", `${a} and ${b} exchange signs`,
          ns.filter((n) => SIGN_LORD[signIn(n, a)] === b && SIGN_LORD[signIn(n, b)] === a));
      }
    }
  }

  // Yogas present in both the Rashi chart and the Navamsha.
  const d9 = charts.get(9)!;
  const present = (c: Chart, name: string) => [
    ...findYogas(c).filter((y) => y.present && y.id !== "kala-sarpa"),
    ...jaiminiYogas(c, chart, name).filter((y) => y.id.startsWith("jaimini-")),
  ];
  const inD1 = present(chart, "D1");
  const inD9 = present(d9, "D9");
  for (const yoga of inD1) {
    const key = yoga.id.replace(/-D1$/, "");
    if (inD9.some((y) => y.id.replace(/-D9$/, "") === key)) add("yoga", `${yoga.name} is formed`, [1, 9]);
  }

  return out.sort((a, b) => b.margin - a.margin || b.count - a.count || Number(b.inRashiAndNavamsha) - Number(a.inRashiAndNavamsha));
}
