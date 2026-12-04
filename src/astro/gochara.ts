// Brihat Samhita good houses + vedha, and Tara Bala. Spec: CLAUDE.md sections 5.2 and 5.3.
// The tables are data in constants.ts; this file only applies them.

import { GRAHAS, gocharaGoodHouses, TARA_NAMES, VEDHA_EXEMPT, vedhaPairs, type GrahaId, type NodeGocharaOption } from "./constants";

export interface GocharaResult {
  /** True when the transit house (from the natal Moon) is a good house for this planet. */
  good: boolean;
  /** For a good house: the house whose occupant would block it. */
  vedhaHouse: number | null;
  /** Transiting planets that sit in the vedha house and block the good result. */
  blockedBy: GrahaId[];
}

function exempt(a: GrahaId, b: GrahaId): boolean {
  return VEDHA_EXEMPT.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

/**
 * Gochara result for one transiting planet.
 * @param houseFromMoon house (1-12) of every transiting planet, counted from the natal Moon
 */
export function gochara(id: GrahaId, houseFromMoon: Record<GrahaId, number>, nodeGochara: NodeGocharaOption = "samhita"): GocharaResult {
  const house = houseFromMoon[id];
  if (!gocharaGoodHouses(id, nodeGochara).includes(house)) return { good: false, vedhaHouse: null, blockedBy: [] };
  const pair = vedhaPairs(id, nodeGochara).find(([good]) => good === house);
  if (!pair) return { good: true, vedhaHouse: null, blockedBy: [] };
  const vedhaHouse = pair[1];
  const blockedBy = GRAHAS.filter(
    (other) => other !== id && houseFromMoon[other] === vedhaHouse && !exempt(id, other),
  );
  return { good: true, vedhaHouse, blockedBy };
}

export interface TaraBala {
  /** Count from the birth star to the transit star, both included (1-27). */
  count: number;
  /** 1-9 (1 = Janma ... 9 = Param Mitra). */
  tara: number;
  name: string;
}

/** Tara Bala from nakshatra indexes (0 = Ashwini). */
export function taraBala(birthNakshatra: number, transitNakshatra: number): TaraBala {
  const count = ((transitNakshatra - birthNakshatra + 27) % 27) + 1;
  const tara = ((count - 1) % 9) + 1;
  return { count, tara, name: TARA_NAMES[tara - 1] };
}
