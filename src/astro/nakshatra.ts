// Nakshatra, pada, lord. Spec: CLAUDE.md section 4.6.

import { NAKSHATRAS, NAKSHATRA_LORD_CYCLE } from "./constants";
import { norm360 } from "./angles";

export interface NakshatraInfo {
  index: number; // 0 = Ashwini
  name: string;
  pada: number; // 1-4
  lord: string;
}

/** 27 nakshatras of 13°20′ each; 4 padas of 3°20′. Input: sidereal longitude in degrees. */
export function nakshatraOf(siderealLon: number): NakshatraInfo {
  // Work in padas (3°20′ = 10/3 degrees) to keep the arithmetic simple.
  const padaIndex = Math.floor((norm360(siderealLon) * 3) / 10 + 1e-9) % 108;
  const index = Math.floor(padaIndex / 4);
  return {
    index,
    name: NAKSHATRAS[index],
    pada: (padaIndex % 4) + 1,
    lord: NAKSHATRA_LORD_CYCLE[index % 9],
  };
}
