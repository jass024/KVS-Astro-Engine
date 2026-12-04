// Arudha padas (Jaimini): AL, UL and A1..A12. Spec: CLAUDE.md section 4.8.

import { SIGN_LORD, type GrahaId } from "./constants";

/**
 * Arudha pada of every house.
 * @param lagnaSign sign of the Lagna (0 = Aries)
 * @param signOf    sign occupied by each graha
 * @returns 12 signs; index 0 = A1 (Arudha Lagna, AL), index 11 = A12 (Upapada, UL)
 */
export function arudhaPadas(lagnaSign: number, signOf: (id: GrahaId) => number): number[] {
  const out: number[] = [];
  for (let i = 0; i < 12; i++) {
    const house = (lagnaSign + i) % 12;
    const lordSign = signOf(SIGN_LORD[house]);
    // Count from the house to its lord, then the same count again from the lord.
    const steps = (lordSign - house + 12) % 12;
    let arudha = (lordSign + steps) % 12;
    // Exceptions: falls in the house itself -> 10th from the house;
    // falls in the 7th from the house -> 10th from that, i.e. the 4th from the house.
    if (arudha === house) arudha = (house + 9) % 12;
    else if (arudha === (house + 6) % 12) arudha = (house + 3) % 12;
    out.push(arudha);
  }
  return out;
}
