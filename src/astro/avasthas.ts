// Avasthas (planetary states). Phase 2, approved 22 Nov 2026.
//
// Only the two systems that read the same in every common source are calculated
// (BPHS ch. 45, vv. 3-6 in the archive.org copy of Santhanam's translation; see src/knowledge):
//   Baladi (age):        BPHS, as commonly taught. 6° parts; in odd signs Bala, Kumara, Yuva,
//                        Vriddha, Mrita; in even signs the order is reversed.
//   Jagradadi (waking):  BPHS, as commonly taught. Own or exaltation sign: Jagrat (awake);
//                        a friend's or neutral sign: Swapna (dreaming); an enemy's sign or
//                        debilitation: Sushupti (asleep). Friendship is the natural one.
// Deeptadi, Lajjitadi and Shayanadi are NOT calculated: their definitions differ between
// texts, and they will be added from the text the astrologer chooses.
// Rahu and Ketu are not given avasthas here (traditions differ).

import { dignityOf } from "./chart";
import { SIGN_LORD, type GrahaId } from "./constants";
import { naturalRelation, type Planet7 } from "./strength";

export type BaladiState = "Bala" | "Kumara" | "Yuva" | "Vriddha" | "Mrita";
export type JagradadiState = "Jagrat" | "Swapna" | "Sushupti";

const BALADI_ORDER: readonly BaladiState[] = ["Bala", "Kumara", "Yuva", "Vriddha", "Mrita"];

export const BALADI_INFO: Record<BaladiState, { meaning: string; result: string }> = {
  Bala: { meaning: "infant", result: "about a quarter of its results" },
  Kumara: { meaning: "youth", result: "about half of its results" },
  Yuva: { meaning: "adult", result: "its full results" },
  Vriddha: { meaning: "old", result: "negligible results" },
  Mrita: { meaning: "dead", result: "no result" },
};

export const JAGRADADI_INFO: Record<JagradadiState, { meaning: string; result: string }> = {
  Jagrat: { meaning: "awake", result: "its full results" },
  Swapna: { meaning: "dreaming", result: "medium results" },
  Sushupti: { meaning: "asleep", result: "no result" },
};

/** Baladi avastha from the sign (0 = Aries, an odd sign) and the degree in it. */
export function baladi(sign: number, deg: number): BaladiState {
  const part = Math.min(4, Math.floor(deg / 6));
  return sign % 2 === 0 ? BALADI_ORDER[part] : BALADI_ORDER[4 - part];
}

/** Jagradadi avastha of one of the seven planets in a sign (natural friendship). */
export function jagradadi(id: Planet7, sign: number): JagradadiState {
  const d = dignityOf(id, sign);
  if (d === "exalted" || SIGN_LORD[sign] === id) return "Jagrat";
  if (d === "debilitated") return "Sushupti";
  return naturalRelation(id, SIGN_LORD[sign] as Planet7) >= 0 ? "Swapna" : "Sushupti";
}

export interface Avasthas {
  baladi: BaladiState;
  jagradadi: JagradadiState;
}

/** Both avasthas for a planet, or null for Rahu and Ketu. */
export function avasthasOf(id: GrahaId, sign: number, deg: number): Avasthas | null {
  if (id === "Rahu" || id === "Ketu") return null;
  return { baladi: baladi(sign, deg), jagradadi: jagradadi(id as Planet7, sign) };
}
