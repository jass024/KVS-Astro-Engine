// Graha yuddha (planetary war). Phase 2, approved 22 Nov 2026.
//
// A war is two of Mars, Mercury, Jupiter, Venus and Saturn within 1° of longitude (the Sun,
// the Moon and the nodes take no part), as commonly taught. Who wins differs between texts,
// so it is a setting:
//   latitude   (default) the planet further north in ecliptic latitude wins
//   brightness the brighter planet (smaller apparent magnitude) wins
//   none       the winner is not decided
// Latitude and magnitude come from Astronomy Engine at the birth moment, so a chart typed in
// from positions (no birth time) shows the war without a winner. Shadbala's Yuddha Bala is
// still not computed; this module only reports the war.

import { Body, Ecliptic, GeoVector, Illumination, MakeTime } from "astronomy-engine";
import { diff180 } from "./angles";
import type { Chart } from "./chart";
import type { GrahaId } from "./constants";

export type WarRule = "latitude" | "brightness" | "none";

export const WAR_RULES: Record<WarRule, string> = {
  latitude: "The planet further north in ecliptic latitude wins",
  brightness: "The brighter planet (smaller magnitude) wins",
  none: "Do not decide a winner",
};

export const WAR_PLANETS: readonly GrahaId[] = ["Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
export const WAR_ORB = 1;

export interface WarSide {
  id: GrahaId;
  /** Geocentric ecliptic latitude of date, degrees (north positive); null without a birth time. */
  latitude: number | null;
  /** Apparent visual magnitude (smaller is brighter); null without a birth time. */
  magnitude: number | null;
}

export interface PlanetaryWar {
  a: WarSide;
  b: WarSide;
  /** Longitude gap in degrees. */
  gap: number;
  winner: GrahaId | null;
  rule: WarRule;
  /** Why there is no winner, when there is none. */
  undecided: string | null;
}

function side(id: GrahaId, utc: Date | null): WarSide {
  if (!utc) return { id, latitude: null, magnitude: null };
  const body = Body[id as keyof typeof Body];
  const time = MakeTime(utc);
  return {
    id,
    latitude: Ecliptic(GeoVector(body, time, true)).elat,
    magnitude: Illumination(body, time).mag,
  };
}

/** Every planetary war in a chart, with the winner by the chosen rule. */
export function planetaryWars(chart: Chart, utc: Date | null, rule: WarRule): PlanetaryWar[] {
  const wars: PlanetaryWar[] = [];
  const list = chart.grahas.filter((g) => WAR_PLANETS.includes(g.id));
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const gap = Math.abs(diff180(list[i].lon, list[j].lon));
      if (gap > WAR_ORB) continue;
      const a = side(list[i].id, utc);
      const b = side(list[j].id, utc);
      let winner: GrahaId | null = null;
      let undecided: string | null = null;
      if (rule === "none") undecided = "No winner is decided (setting).";
      else if (!utc) undecided = "The winner needs a birth time (latitude and brightness are not known for typed-in positions).";
      else if (rule === "latitude") winner = a.latitude! >= b.latitude! ? a.id : b.id;
      else winner = a.magnitude! <= b.magnitude! ? a.id : b.id;
      wars.push({ a, b, gap, winner, rule, undecided });
    }
  }
  return wars;
}
