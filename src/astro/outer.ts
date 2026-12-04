// Uranus, Neptune and Pluto (spec 4.3: optional, shown greyed). They are computed with the
// same engine, ayanamsa and conventions as the seven planets, but no classical rule uses them.

import { MakeTime } from "astronomy-engine";
import { degInSign, signIndex } from "./angles";
import type { ChartSettings } from "./chart";
import { nakshatraOf, type NakshatraInfo } from "./nakshatra";
import { longitudeSpeed, siderealLongitude } from "./positions";

export const OUTER_PLANETS = ["Uranus", "Neptune", "Pluto"] as const;
export type OuterId = (typeof OUTER_PLANETS)[number];

export interface OuterPosition {
  id: OuterId;
  lon: number;
  sign: number;
  deg: number;
  /** Whole-sign house from the given Lagna sign. */
  house: number;
  nakshatra: NakshatraInfo;
  speed: number;
  retrograde: boolean;
}

/** Sidereal positions of the outer planets at a UTC instant. */
export function outerPlanets(utc: Date, lagnaSign: number, settings: ChartSettings): OuterPosition[] {
  const time = MakeTime(utc);
  return OUTER_PLANETS.map((id) => {
    const lon = siderealLongitude(id, time, settings.ayanamsaCorrectionArcsec);
    const speed = longitudeSpeed(id, time);
    const sign = signIndex(lon);
    return {
      id, lon, sign, deg: degInSign(lon), house: ((sign - lagnaSign + 12) % 12) + 1,
      nakshatra: nakshatraOf(lon), speed, retrograde: speed < 0,
    };
  });
}
