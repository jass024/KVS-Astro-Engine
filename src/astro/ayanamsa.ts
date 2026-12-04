// Lahiri (Chitrapaksha) ayanamsa + manual correction. Spec: CLAUDE.md section 4.2.

import { LAHIRI_EPOCH_JD_TT, LAHIRI_EPOCH_VALUE_DEG } from "./constants";

/** General precession in longitude p_A (IAU 2006), arcseconds. T = Julian centuries (TT) from J2000. */
export function precessionPA(T: number): number {
  return (
    5028.796195 * T +
    1.1054348 * T ** 2 +
    0.00007964 * T ** 3 -
    0.000023857 * T ** 4 -
    0.0000000383 * T ** 5
  );
}

const T0 = (LAHIRI_EPOCH_JD_TT - 2451545.0) / 36525;

/**
 * Lahiri ayanamsa in degrees.
 * @param T Julian centuries (TT) from J2000.
 * @param correctionArcsec manual correction (± arcseconds) added to the ayanamsa.
 */
export function lahiriAyanamsa(T: number, correctionArcsec = 0): number {
  return LAHIRI_EPOCH_VALUE_DEG + (precessionPA(T) - precessionPA(T0)) / 3600 + correctionArcsec / 3600;
}
