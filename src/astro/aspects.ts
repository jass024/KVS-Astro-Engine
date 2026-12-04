// Parashari graha drishti by sign: the ONE place the engine reads which houses a planet
// aspects. Transits, the Life areas explainer, the House score and the Interpretation page
// all use these helpers, so the aspect rules can only differ through the Rahu/Ketu setting.
//
// Rule (CLAUDE.md 5.2.3, BPHS graha drishti): every planet aspects the 7th sign from itself;
// Mars also the 4th and 8th, Jupiter the 5th and 9th, Saturn the 3rd and 10th. Rahu and Ketu
// follow the setting chosen in the Transit tab (traditions differ).

import { GRAHA_ASPECTS, NODE_ASPECT_OPTIONS, type GrahaId, type NodeAspectOption } from "./constants";

/** Signs counted from `from` to `to`, inclusive: the same sign is 1, the next sign is 2 … (1-12). */
export function signCount(from: number, to: number): number {
  return ((to - from + 12) % 12) + 1;
}

/** Houses (counted from the planet itself, by sign) that a planet aspects. */
export function aspectHouses(id: GrahaId, nodeAspects: NodeAspectOption): readonly number[] {
  if (id === "Rahu" || id === "Ketu") return NODE_ASPECT_OPTIONS[nodeAspects].houses;
  return GRAHA_ASPECTS[id];
}

/** The special aspects of a planet: every aspect except the 7th. */
export function specialAspectHouses(id: GrahaId, nodeAspects: NodeAspectOption = "none"): number[] {
  return aspectHouses(id, nodeAspects).filter((n) => n !== 7);
}

/** Which aspect (3rd, 4th, 5th, 7th …) a planet in `fromSign` casts on `toSign`; 0 when none. */
export function aspectOn(id: GrahaId, fromSign: number, toSign: number, nodeAspects: NodeAspectOption): number {
  const n = signCount(fromSign, toSign);
  return aspectHouses(id, nodeAspects).includes(n) ? n : 0;
}
