// Sidereal longitudes, speed, retrograde flag. Spec: CLAUDE.md section 4.3.
//
// Longitudes are geocentric and apparent (light-time and aberration applied),
// measured on the true ecliptic of date, then the ayanamsa is subtracted
// (exactly as written in the spec).

import { type AstroTime, Body, Ecliptic, GeoVector } from "astronomy-engine";
import { diff180, norm360 } from "./angles";
import { lahiriAyanamsa } from "./ayanamsa";

const BODY = {
  Sun: Body.Sun, Moon: Body.Moon, Mars: Body.Mars, Mercury: Body.Mercury,
  Jupiter: Body.Jupiter, Venus: Body.Venus, Saturn: Body.Saturn,
  // Optional outer planets (spec 4.3): shown greyed, never used in the classical rules.
  Uranus: Body.Uranus, Neptune: Body.Neptune, Pluto: Body.Pluto,
} as const;

export type PlanetId = keyof typeof BODY;

/** Julian centuries (TT) from J2000. */
export function centuriesTT(time: AstroTime): number {
  return time.tt / 36525;
}

/** The ayanamsa in use at an instant (degrees), including the manual correction. */
export function ayanamsaAt(time: AstroTime, ayanamsaCorrectionArcsec = 0): number {
  return lahiriAyanamsa(centuriesTT(time), ayanamsaCorrectionArcsec);
}

/** Tropical longitude on the true ecliptic of date (degrees). */
export function tropicalLongitude(planet: PlanetId, time: AstroTime): number {
  return norm360(Ecliptic(GeoVector(BODY[planet], time, true)).elon);
}

/** Sidereal (Lahiri) longitude in degrees, [0, 360). */
export function siderealLongitude(planet: PlanetId, time: AstroTime, ayanamsaCorrectionArcsec = 0): number {
  return norm360(tropicalLongitude(planet, time) - lahiriAyanamsa(centuriesTT(time), ayanamsaCorrectionArcsec));
}

/**
 * Speed in sidereal longitude, degrees per day (finite difference, wrap-safe).
 * Step is ±1 hour for the Moon and ±0.5 day for the others. Retrograde = speed < 0.
 */
export function longitudeSpeed(planet: PlanetId, time: AstroTime): number {
  const h = planet === "Moon" ? 1 / 24 : 0.5;
  const a = siderealLongitude(planet, time.AddDays(-h));
  const b = siderealLongitude(planet, time.AddDays(h));
  return diff180(b, a) / (2 * h);
}
