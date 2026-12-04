// Jaimini tools: rashi drishti (sign aspects) and the yogas built on the chara karakas
// and the arudha padas. Only what is formed is returned.
//
// STATUS: commonly taught Jaimini rules; not compared with other software.

import { arudhaPadas } from "./arudha";
import type { Chart } from "./chart";
import { SIGNS, type GrahaId } from "./constants";
import { charaKarakas, type KarakaScheme } from "./karakas";
import { vargaSign } from "./vargas";
import type { YogaResult } from "./yogas";

/**
 * Rashi drishti: a movable sign aspects the fixed signs except the one next to it;
 * a fixed sign aspects the movable signs except the one before it; a dual sign aspects the other dual signs.
 */
export function rashiDrishti(from: number, to: number): boolean {
  if (from === to) return false;
  const kind = from % 3; // 0 movable, 1 fixed, 2 dual
  if (kind === 2) return to % 3 === 2;
  if (kind === 0) return to % 3 === 1 && to !== (from + 1) % 12;
  return to % 3 === 0 && to !== (from + 11) % 12;
}

const JAIMINI = "Jaimini Sutras; Brihat Parashara Hora Shastra, Raja Yoga and Pada chapters (as commonly taught)";
const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

const KARAKA_PAIRS: Array<[string, string, string]> = [
  ["AK", "AmK", "Atmakaraka and Amatyakaraka"],
  ["AK", "PK", "Atmakaraka and Putrakaraka"],
  ["AK", "DK", "Atmakaraka and Darakaraka"],
];

/**
 * Jaimini yogas that are formed in a chart.
 * @param chart     the chart to read signs from (D1, or a divisional chart)
 * @param natal     the D1 chart: the chara karakas always come from D1 degrees
 * @param chartName "D1" or "D9", used in the wording
 */
export function jaiminiYogas(chart: Chart, natal: Chart, chartName: string, scheme: KarakaScheme = 7): YogaResult[] {
  const out: YogaResult[] = [];
  const sign = (id: GrahaId) => chart.grahas.find((g) => g.id === id)!.sign;
  const natalLon = (id: GrahaId) => natal.grahas.find((g) => g.id === id)!.lon;
  const karakas = charaKarakas(natalLon, scheme);
  const planetOf = (karaka: string) => karakas.find((k) => k.karaka === karaka)?.graha;
  const count = (from: number, to: number) => ((to - from + 12) % 12) + 1;

  for (const [a, b, label] of KARAKA_PAIRS) {
    const pa = planetOf(a);
    const pb = planetOf(b);
    if (!pa || !pb) continue;
    let how = "";
    if (sign(pa) === sign(pb)) how = `together in ${SIGNS[sign(pa)]}`;
    else if (rashiDrishti(sign(pa), sign(pb))) how = `in mutual rashi drishti (${SIGNS[sign(pa)]} and ${SIGNS[sign(pb)]})`;
    if (!how) continue;
    out.push({
      id: `jaimini-${a}-${b}-${chartName}`, name: `Jaimini Raja Yoga: ${label}`, group: `Jaimini · ${chartName}`,
      source: JAIMINI,
      rule: `The ${label} joined in one sign or aspecting each other by rashi drishti.`,
      present: true,
      evidence: [`${a} ${pa} and ${b} ${pb} are ${how} in ${chartName}`],
    });
  }

  if (chartName === "D1") {
    // Karakamsa: the Navamsha sign of the Atmakaraka, and the planets that fall in it in the Navamsha.
    const ak = planetOf("AK")!;
    const karakamsa = vargaSign(natalLon(ak), 9);
    const inKarakamsa = natal.grahas.filter((g) => g.id !== ak && vargaSign(g.lon, 9) === karakamsa).map((g) => g.id);
    if (inKarakamsa.length) {
      out.push({
        id: "karakamsa-planets", name: "Planets in the Karakamsa", group: "Jaimini · D9",
        source: "Jaimini Sutras, Karakamsa; Brihat Parashara Hora Shastra, Karakamsa Phala chapter",
        rule: "Planets that share the Atmakaraka's Navamsha sign colour the Karakamsa. (The classical results for each planet are not listed here.)",
        present: true,
        evidence: [`Atmakaraka ${ak} is in ${SIGNS[karakamsa]} in the Navamsha, with ${inKarakamsa.join(", ")}`],
      });
    }

    // Arudha Lagna: planets in the 11th (gains) and 12th (expenses) from it.
    const al = arudhaPadas(chart.ascendant.sign, sign)[0];
    for (const [house, meaning] of [[11, "gains"], [12, "expenses"]] as Array<[number, string]>) {
      const there = chart.grahas.filter((g) => count(al, g.sign) === house).map((g) => g.id);
      if (!there.length) continue;
      out.push({
        id: `al-${house}`, name: `Planets in the ${ordinal(house)} from the Arudha Lagna`, group: "Jaimini · D1",
        source: "Brihat Parashara Hora Shastra, Pada (Arudha) chapter",
        rule: `Planets in the ${ordinal(house)} from the Arudha Lagna show the sources of ${meaning}.`,
        present: true,
        evidence: [`Arudha Lagna is in ${SIGNS[al]}; ${there.join(", ")} ${there.length === 1 ? "is" : "are"} in the ${ordinal(house)} from it (${SIGNS[(al + house - 1) % 12]})`],
      });
    }
  }
  return out;
}
