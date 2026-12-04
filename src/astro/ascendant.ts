// Lagna from sidereal time, latitude, obliquity. Spec: CLAUDE.md section 4.5.

import { type AstroTime, SiderealTime, e_tilt } from "astronomy-engine";
import { DEG, norm360 } from "./angles";
import { lahiriAyanamsa } from "./ayanamsa";
import { centuriesTT } from "./positions";

/**
 * Tropical ascendant from RAMC, obliquity and geographic latitude (all degrees).
 * Asc = atan2( cos(RAMC), -( sin(RAMC)·cos ε + tan φ·sin ε ) )
 */
export function ascendantFromRamc(ramc: number, obliquity: number, latitude: number): number {
  const r = ramc * DEG;
  const e = obliquity * DEG;
  const y = Math.cos(r);
  const x = -(Math.sin(r) * Math.cos(e) + Math.tan(latitude * DEG) * Math.sin(e));
  return norm360(Math.atan2(y, x) / DEG);
}

/** Sidereal (Lahiri) Lagna in degrees. Longitude is east-positive. */
export function ascendantSidereal(
  time: AstroTime, latitude: number, longitude: number, ayanamsaCorrectionArcsec = 0,
): number {
  const tilt = e_tilt(time);
  // Local apparent sidereal time x 15 = RAMC.
  const ramc = norm360(SiderealTime(time) * 15 + longitude);
  const tropical = ascendantFromRamc(ramc, tilt.tobl, latitude);
  return norm360(tropical - lahiriAyanamsa(centuriesTT(time), ayanamsaCorrectionArcsec));
}

/**
 * Tropical Midheaven (MC) from RAMC and obliquity, in degrees:
 * MC = atan2( sin(RAMC), cos(RAMC)·cos ε ).
 */
export function midheavenFromRamc(ramc: number, obliquity: number): number {
  const r = ramc * DEG;
  return norm360(Math.atan2(Math.sin(r), Math.cos(r) * Math.cos(obliquity * DEG)) / DEG);
}

/** Sidereal (Lahiri) Midheaven in degrees. Longitude is east-positive. */
export function midheavenSidereal(time: AstroTime, longitude: number, ayanamsaCorrectionArcsec = 0): number {
  const tilt = e_tilt(time);
  const ramc = norm360(SiderealTime(time) * 15 + longitude);
  return norm360(midheavenFromRamc(ramc, tilt.tobl) - lahiriAyanamsa(centuriesTT(time), ayanamsaCorrectionArcsec));
}
