// Chara karakas (7 and 8 scheme), Karakamsa. Spec: CLAUDE.md section 4.9.

import { degInSign } from "./angles";
import { KARAKAS_7, KARAKAS_8, type GrahaId } from "./constants";
import { vargaSign } from "./vargas";

export type KarakaScheme = 7 | 8;

export interface Karaka {
  karaka: string; // AK, AmK, ...
  graha: GrahaId;
  /** Degree used for ranking (for Rahu: 30° minus its degree in sign). */
  rankDegree: number;
}

const SEVEN: GrahaId[] = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];

/** Rank the grahas by degree within their sign, highest first. */
export function charaKarakas(lonOf: (id: GrahaId) => number, scheme: KarakaScheme = 7): Karaka[] {
  const ranked = SEVEN.map((graha) => ({ graha, rankDegree: degInSign(lonOf(graha)) }));
  if (scheme === 8) ranked.push({ graha: "Rahu", rankDegree: 30 - degInSign(lonOf("Rahu")) });
  ranked.sort((a, b) => b.rankDegree - a.rankDegree);
  const names = scheme === 8 ? KARAKAS_8 : KARAKAS_7;
  return ranked.map((r, i) => ({ karaka: names[i], ...r }));
}

/** Karakamsa = the Navamsha (D9) sign of the Atmakaraka. */
export function karakamsaSign(lonOf: (id: GrahaId) => number, scheme: KarakaScheme = 7): number {
  return vargaSign(lonOf(charaKarakas(lonOf, scheme)[0].graha), 9);
}
