// Transit-over-natal analysis. Spec: CLAUDE.md section 5.2.

import { diff180 } from "./angles";
import { houseFrom, type Chart, type GrahaPosition } from "./chart";
import { aspectHouses } from "./aspects";
import { DEFAULT_CONJUNCTION_ORB, type GrahaId, type NodeAspectOption, type NodeGocharaOption } from "./constants";
import { gochara, taraBala, type GocharaResult, type TaraBala } from "./gochara";

export interface TransitOptions {
  /** Orb in degrees for "conjunct a natal point". */
  conjunctionOrb: number;
  nodeAspects: NodeAspectOption;
  /** Rahu and Ketu's good transit houses (setting); default "samhita". */
  nodeGochara?: NodeGocharaOption;
}

export const DEFAULT_TRANSIT_OPTIONS: TransitOptions = {
  conjunctionOrb: DEFAULT_CONJUNCTION_ORB,
  nodeAspects: "5-7-9",
};

export interface Conjunction {
  point: GrahaId | "Lagna";
  /** Transit minus natal longitude, degrees (negative = transit is behind). */
  orb: number;
}

export interface TransitAspect {
  natal: GrahaId;
  /** 3, 4, 5, 7, 8, 9 or 10: the house counted from the transiting planet. */
  aspect: number;
  /** True when the same planet also aspects this natal planet in the birth chart. */
  repeatsNatal: boolean;
}

export interface TransitRow {
  transit: GrahaPosition;
  houseFromLagna: number;
  houseFromMoon: number;
  gochara: GocharaResult;
  tara: TaraBala;
  conjunctions: Conjunction[];
  aspects: TransitAspect[];
}

export interface StatusBadge {
  label: string;
  detail: string;
}

export interface TransitAnalysis {
  rows: TransitRow[];
  badges: StatusBadge[];
}

export { aspectHouses };

const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

function saturnJupiterBadges(natal: Chart, transit: Chart, moonSign: number, orb: number): StatusBadge[] {
  const badges: StatusBadge[] = [];
  const find = (chart: Chart, id: GrahaId) => chart.grahas.find((g) => g.id === id)!;
  const saturn = find(transit, "Saturn");
  const fromMoon = houseFrom(saturn.sign, moonSign);

  if (fromMoon === 12) badges.push({ label: "Sade Sati · 1st phase", detail: "Saturn in the 12th from the natal Moon" });
  if (fromMoon === 1) badges.push({ label: "Sade Sati · 2nd phase", detail: "Saturn over the natal Moon sign" });
  if (fromMoon === 2) badges.push({ label: "Sade Sati · 3rd phase", detail: "Saturn in the 2nd from the natal Moon" });
  if (fromMoon === 8) badges.push({ label: "Ashtama Shani", detail: "Saturn in the 8th from the natal Moon" });
  if (fromMoon === 4 || fromMoon === 7 || fromMoon === 10) {
    badges.push({ label: "Kantaka Shani", detail: `Saturn in the ${ordinal(fromMoon)} from the natal Moon` });
  }

  for (const id of ["Saturn", "Jupiter"] as const) {
    const n = find(natal, id);
    const t = find(transit, id);
    if (t.sign !== n.sign) continue;
    const gap = Math.abs(diff180(t.lon, n.lon));
    badges.push({
      label: `${id} return`,
      detail: gap <= orb ? `within ${gap.toFixed(1)}° of the natal degree` : "in its natal sign",
    });
  }
  return badges;
}

/**
 * Analyse transit positions against a natal chart.
 * Both charts must be D1 sidereal positions; `transit` only needs its grahas.
 */
export function analyseTransit(
  natal: Chart, transit: Chart, options: TransitOptions = DEFAULT_TRANSIT_OPTIONS,
): TransitAnalysis {
  const natalMoon = natal.grahas.find((g) => g.id === "Moon")!;
  const lagnaSign = natal.ascendant.sign;

  const houseFromMoon = {} as Record<GrahaId, number>;
  for (const t of transit.grahas) houseFromMoon[t.id] = houseFrom(t.sign, natalMoon.sign);

  const aspectNumber = (fromSign: number, toSign: number) => ((toSign - fromSign + 12) % 12) + 1;

  const rows = transit.grahas.map((t): TransitRow => {
    const conjunctions: Conjunction[] = [];
    const lagnaOrb = diff180(t.lon, natal.ascendant.lon);
    if (Math.abs(lagnaOrb) <= options.conjunctionOrb) conjunctions.push({ point: "Lagna", orb: lagnaOrb });
    for (const n of natal.grahas) {
      const orb = diff180(t.lon, n.lon);
      if (Math.abs(orb) <= options.conjunctionOrb) conjunctions.push({ point: n.id, orb });
    }

    const houses = aspectHouses(t.id, options.nodeAspects);
    const natalSelf = natal.grahas.find((g) => g.id === t.id)!;
    const aspects: TransitAspect[] = [];
    for (const n of natal.grahas) {
      const aspect = aspectNumber(t.sign, n.sign);
      if (!houses.includes(aspect)) continue;
      const repeatsNatal = n.id !== t.id && houses.includes(aspectNumber(natalSelf.sign, n.sign));
      aspects.push({ natal: n.id, aspect, repeatsNatal });
    }

    return {
      transit: t,
      houseFromLagna: houseFrom(t.sign, lagnaSign),
      houseFromMoon: houseFromMoon[t.id],
      gochara: gochara(t.id, houseFromMoon, options.nodeGochara),
      tara: taraBala(natalMoon.nakshatra.index, t.nakshatra.index),
      conjunctions,
      aspects,
    };
  });

  return { rows, badges: saturnJupiterBadges(natal, transit, natalMoon.sign, options.conjunctionOrb) };
}
