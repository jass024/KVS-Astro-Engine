// Puts the pieces together: one birth moment + place -> full D1 chart data.

import { type AstroTime, MakeTime } from "astronomy-engine";
import { degInSign, diff180, norm360, signIndex } from "./angles";
import { ascendantSidereal } from "./ascendant";
import { COMBUSTION_ORBS, EXALTATION_SIGN, GRAHAS, type GrahaId } from "./constants";
import { nakshatraOf, type NakshatraInfo } from "./nakshatra";
import { rahuSidereal, type NodeType } from "./nodes";
import { ayanamsaAt, longitudeSpeed, siderealLongitude, type PlanetId } from "./positions";

export interface ChartSettings {
  nodeType: NodeType;
  ayanamsaCorrectionArcsec: number;
}

export const DEFAULT_SETTINGS: ChartSettings = { nodeType: "mean", ayanamsaCorrectionArcsec: 0 };

export interface PointPosition {
  lon: number; // sidereal longitude, [0, 360)
  sign: number; // 0 = Aries
  deg: number; // degrees within the sign
  nakshatra: NakshatraInfo;
}

export interface GrahaPosition extends PointPosition {
  id: GrahaId;
  house: number; // whole-sign house from the Lagna, 1-12
  speed: number | null; // degrees/day; null when unknown (manual positions)
  retrograde: boolean;
  combust: boolean;
  dignity: "exalted" | "debilitated" | null;
}

export interface Chart {
  ascendant: PointPosition;
  grahas: GrahaPosition[];
  ayanamsa: number | null; // degrees; null for manual positions
}

function point(lon: number): PointPosition {
  const l = norm360(lon);
  return { lon: l, sign: signIndex(l), deg: degInSign(l), nakshatra: nakshatraOf(l) };
}

/** Whole-sign house (1-12) of a sign counted from the Lagna sign. */
export function houseFrom(sign: number, lagnaSign: number): number {
  return ((sign - lagnaSign + 12) % 12) + 1;
}

export function isCombust(id: GrahaId, lon: number, sunLon: number, retrograde: boolean): boolean {
  const orb = COMBUSTION_ORBS[id];
  if (!orb) return false;
  return Math.abs(diff180(lon, sunLon)) <= (retrograde ? orb.retro : orb.direct);
}

export function dignityOf(id: GrahaId, sign: number): "exalted" | "debilitated" | null {
  const ex = EXALTATION_SIGN[id];
  if (ex === undefined) return null;
  if (sign === ex) return "exalted";
  if (sign === (ex + 6) % 12) return "debilitated";
  return null;
}

export interface RawPosition {
  lon: number;
  retrograde: boolean;
  speed?: number;
}

/** Build chart data from sidereal longitudes that are already known (also used for test fixtures). */
export function chartFromLongitudes(
  ascLon: number, raw: Record<GrahaId, RawPosition>, ayanamsa: number | null = null,
): Chart {
  const ascendant = point(ascLon);
  const sunLon = raw.Sun.lon;
  const grahas = GRAHAS.map((id): GrahaPosition => {
    const r = raw[id];
    const p = point(r.lon);
    return {
      ...p,
      id,
      house: houseFrom(p.sign, ascendant.sign),
      speed: r.speed ?? null,
      retrograde: r.retrograde,
      combust: isCombust(id, p.lon, sunLon, r.retrograde),
      dignity: dignityOf(id, p.sign),
    };
  });
  return { ascendant, grahas, ayanamsa };
}

/** Sidereal longitudes of all nine grahas at one instant. */
export function grahaLongitudes(time: AstroTime, settings: ChartSettings): Record<GrahaId, RawPosition> {
  const out = {} as Record<GrahaId, RawPosition>;
  const planets = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"] as const satisfies readonly PlanetId[];
  for (const id of planets) {
    const speed = longitudeSpeed(id, time);
    out[id] = {
      lon: siderealLongitude(id, time, settings.ayanamsaCorrectionArcsec),
      speed,
      retrograde: speed < 0,
    };
  }
  const rahu = rahuSidereal(time, settings.nodeType, settings.ayanamsaCorrectionArcsec);
  // Nodes are shown as always retrograde.
  out.Rahu = { lon: rahu, retrograde: true };
  out.Ketu = { lon: norm360(rahu + 180), retrograde: true };
  return out;
}

/**
 * Transit positions at a UTC instant, placed in the houses of a natal Lagna.
 * (The Lagna of the transit moment itself is not used.)
 */
export function computeTransit(utc: Date, natalAscLon: number, settings: ChartSettings = DEFAULT_SETTINGS): Chart {
  const time = MakeTime(utc);
  const ayanamsa = ayanamsaAt(time, settings.ayanamsaCorrectionArcsec);
  return chartFromLongitudes(natalAscLon, grahaLongitudes(time, settings), ayanamsa);
}

/** Full D1 chart for a UTC instant and a place (latitude north-positive, longitude east-positive). */
export function computeChart(
  utc: Date, latitude: number, longitude: number, settings: ChartSettings = DEFAULT_SETTINGS,
): Chart {
  const time = MakeTime(utc);
  const asc = ascendantSidereal(time, latitude, longitude, settings.ayanamsaCorrectionArcsec);
  const ayanamsa = ayanamsaAt(time, settings.ayanamsaCorrectionArcsec);
  return chartFromLongitudes(asc, grahaLongitudes(time, settings), ayanamsa);
}
