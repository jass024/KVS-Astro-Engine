// Planetary relationships and Vimshopaka Bala (strength across the divisional charts).
// Source: Brihat Parashara Hora Shastra (BPHS): natural and temporal friendship
// (chapter on the nature of the planets) and Vimshopaka Bala (Shodasha Varga Viveka).
//
// STATUS: built from the BPHS rules as commonly taught; not yet compared with Jagannatha Hora.

import { SIGN_LORD, type GrahaId } from "./constants";
import { vargaSign } from "./vargas";

export type Planet7 = "Sun" | "Moon" | "Mars" | "Mercury" | "Jupiter" | "Venus" | "Saturn";
export const PLANETS_7: readonly Planet7[] = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];

/** Natural (permanent) friends and enemies; everyone else is neutral. BPHS. */
export const NATURAL_RELATIONS: Record<Planet7, { friends: Planet7[]; enemies: Planet7[] }> = {
  Sun: { friends: ["Moon", "Mars", "Jupiter"], enemies: ["Venus", "Saturn"] },
  Moon: { friends: ["Sun", "Mercury"], enemies: [] },
  Mars: { friends: ["Sun", "Moon", "Jupiter"], enemies: ["Mercury"] },
  Mercury: { friends: ["Sun", "Venus"], enemies: ["Moon"] },
  Jupiter: { friends: ["Sun", "Moon", "Mars"], enemies: ["Mercury", "Venus"] },
  Venus: { friends: ["Mercury", "Saturn"], enemies: ["Sun", "Moon"] },
  Saturn: { friends: ["Mercury", "Venus"], enemies: ["Sun", "Moon", "Mars"] },
};

/** +1 friend, 0 neutral, -1 enemy: how `planet` regards `other`. */
export function naturalRelation(planet: Planet7, other: Planet7): number {
  const r = NATURAL_RELATIONS[planet];
  return r.friends.includes(other) ? 1 : r.enemies.includes(other) ? -1 : 0;
}

/** Temporal friendship: a planet in the 2nd, 3rd, 4th, 10th, 11th or 12th from another is its friend (+1), else enemy (-1). */
export function temporalRelation(planetSign: number, otherSign: number): number {
  const house = ((otherSign - planetSign + 12) % 12) + 1;
  return [2, 3, 4, 10, 11, 12].includes(house) ? 1 : -1;
}

export type Dignity = "own" | "greatFriend" | "friend" | "neutral" | "enemy" | "greatEnemy";

export const DIGNITY_LABEL: Record<Dignity, string> = {
  own: "Own", greatFriend: "Great friend", friend: "Friend", neutral: "Neutral", enemy: "Enemy", greatEnemy: "Great enemy",
};
export const DIGNITY_SHORT: Record<Dignity, string> = {
  own: "Own", greatFriend: "GF", friend: "F", neutral: "N", enemy: "E", greatEnemy: "GE",
};
/** Vimshopaka points for a planet's standing in one divisional chart. BPHS. */
export const DIGNITY_POINTS: Record<Dignity, number> = {
  own: 20, greatFriend: 18, friend: 15, neutral: 10, enemy: 7, greatEnemy: 5,
};

/** Compound relationship = natural + temporal (temporal is judged from the D1 signs). */
export function compoundRelation(planet: Planet7, other: Planet7, d1SignOf: (id: GrahaId) => number): Dignity {
  const total = naturalRelation(planet, other) + temporalRelation(d1SignOf(planet), d1SignOf(other));
  return total >= 2 ? "greatFriend" : total === 1 ? "friend" : total === 0 ? "neutral" : total === -1 ? "enemy" : "greatEnemy";
}

/** A planet's standing in the divisional chart D-n: own sign, or its relationship with the sign's lord. */
export function vargaDignity(
  planet: Planet7, n: number, lonOf: (id: GrahaId) => number, d1SignOf: (id: GrahaId) => number,
): Dignity {
  const lord = SIGN_LORD[vargaSign(lonOf(planet), n)] as Planet7;
  return lord === planet ? "own" : compoundRelation(planet, lord, d1SignOf);
}

/** Weights of each divisional chart in the four Vimshopaka schemes (each adds up to 20). BPHS. */
export const VIMSHOPAKA_SCHEMES: Record<string, Record<number, number>> = {
  Shadvarga: { 1: 6, 2: 2, 3: 4, 9: 5, 12: 2, 30: 1 },
  Saptavarga: { 1: 5, 2: 2, 3: 3, 7: 2.5, 9: 4.5, 12: 2, 30: 1 },
  Dashavarga: { 1: 3, 2: 1.5, 3: 1.5, 7: 1.5, 9: 1.5, 10: 1.5, 12: 1.5, 16: 1.5, 30: 1.5, 60: 5 },
  Shodashavarga: {
    1: 3.5, 2: 1, 3: 1, 4: 0.5, 7: 0.5, 9: 3, 10: 0.5, 12: 0.5,
    16: 2, 20: 0.5, 24: 0.5, 27: 0.5, 30: 1, 40: 0.5, 45: 0.5, 60: 4,
  },
};
export const VIMSHOPAKA_NAMES = Object.keys(VIMSHOPAKA_SCHEMES);
const ALL_VARGAS = Object.keys(VIMSHOPAKA_SCHEMES.Shodashavarga).map(Number);

export interface VimshopakaResult {
  planet: Planet7;
  /** Standing in each of the 16 divisional charts. */
  dignity: Record<number, Dignity>;
  /** Score out of 20 in each scheme. */
  score: Record<string, number>;
}

/** Vimshopaka Bala of the seven planets: sum of (weight x points) / 20 over the charts of each scheme. */
export function vimshopakaBala(lonOf: (id: GrahaId) => number): VimshopakaResult[] {
  const d1SignOf = (id: GrahaId) => Math.floor((((lonOf(id) % 360) + 360) % 360) / 30);
  return PLANETS_7.map((planet) => {
    const dignity: Record<number, Dignity> = {};
    for (const n of ALL_VARGAS) dignity[n] = vargaDignity(planet, n, lonOf, d1SignOf);
    const score: Record<string, number> = {};
    for (const [name, weights] of Object.entries(VIMSHOPAKA_SCHEMES)) {
      let total = 0;
      for (const [n, weight] of Object.entries(weights)) total += weight * DIGNITY_POINTS[dignity[Number(n)]];
      score[name] = total / 20;
    }
    return { planet, dignity, score };
  });
}
