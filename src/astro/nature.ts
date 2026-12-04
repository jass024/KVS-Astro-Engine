// Natural benefic or malefic: the ONE rule the whole tool uses (interpretation, weighings,
// Life areas, the Amala yoga and the benefic/malefic label of Vesi, Vasi and Ubhayachari).
//
// Phaladeepika 2.27 (tr. V. Subrahmanya Sastri) and Brihat Jataka 2.5 (tr. M. D. Neely):
// the waning Moon, the Sun, Mars, Rahu, Ketu and Saturn are malefics, and Mercury joined with
// any of them becomes malefic too. Jupiter, Venus, the waxing Moon and an unafflicted Mercury
// are benefics. "Joined" means in the same sign, as everywhere in this tool.
// Adopted on 22 Nov 2026 at the astrologer's request (it replaced "Mercury is always benefic").
// Shadbala's Drik Bala keeps its own documented convention (see SHADBALA_NOTES).

import type { Chart } from "./chart";
import type { GrahaId } from "./constants";

export type NaturalNature = "benefic" | "malefic";

const ALWAYS_MALEFIC: readonly GrahaId[] = ["Sun", "Mars", "Saturn", "Rahu", "Ketu"];

/** The Moon is waxing when it is less than 180° ahead of the Sun. */
export function isWaxingMoon(chart: Chart): boolean {
  const lon = (id: GrahaId) => chart.grahas.find((g) => g.id === id)!.lon;
  return (lon("Moon") - lon("Sun") + 360) % 360 < 180;
}

/** Malefics in Mercury's sign (the Sun, Mars, Saturn, Rahu, Ketu, or a waning Moon). */
export function mercuryMaleficCompany(chart: Chart): GrahaId[] {
  const sign = chart.grahas.find((g) => g.id === "Mercury")!.sign;
  const waxing = isWaxingMoon(chart);
  return chart.grahas
    .filter((g) => g.id !== "Mercury" && g.sign === sign)
    .filter((g) => ALWAYS_MALEFIC.includes(g.id) || (g.id === "Moon" && !waxing))
    .map((g) => g.id);
}

export function naturalNature(id: GrahaId, chart: Chart): NaturalNature {
  if (id === "Jupiter" || id === "Venus") return "benefic";
  if (id === "Moon") return isWaxingMoon(chart) ? "benefic" : "malefic";
  if (id === "Mercury") return mercuryMaleficCompany(chart).length ? "malefic" : "benefic";
  return "malefic";
}
