// Kota Chakra (the "fort"): 28 nakshatras, Abhijit included, counted from the birth star
// and arranged in four zones. Transit planets are then read by the zone they occupy
// and by whether they are moving into or out of the fort.
//
// STATUS: the layout below is the commonly taught one (count 4, 11, 18, 25 = Stambha, etc.).
// It has NOT been compared with other software. The Kota Paala is left for the astrologer
// to choose, because its table is not in the project's reference material.

import { norm360, signIndex } from "./angles";
import type { Chart, GrahaPosition } from "./chart";
import { SIGN_LORD, type GrahaId } from "./constants";

/** The 28 nakshatras used in this chakra, index 0 = Ashwini; Abhijit is index 21. */
export const NAKSHATRAS_28 = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu",
  "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra",
  "Swati", "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha", "Uttara Ashadha",
  "Abhijit", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
] as const;

/** Short names that fit inside the diagram. */
export const NAKSHATRAS_28_SHORT = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mriga", "Ardra", "Punarvasu",
  "Pushya", "Ashlesha", "Magha", "P.Phalguni", "U.Phalguni", "Hasta", "Chitra",
  "Swati", "Vishakha", "Anuradha", "Jyeshtha", "Mula", "P.Ashadha", "U.Ashadha",
  "Abhijit", "Shravana", "Dhanishta", "Shatabhi", "P.Bhadra", "U.Bhadra", "Revati",
] as const;

// Abhijit: the last quarter of Uttara Ashadha plus the first 1/15 of Shravana.
export const ABHIJIT_START = 276 + 40 / 60; // 6°40′ Capricorn
export const ABHIJIT_END = 280 + 53 / 60 + 20 / 3600; // 10°53′20″ Capricorn
const SPAN = 40 / 3; // 13°20′

/** Index (0-27) of the nakshatra in the 28-star scheme for a sidereal longitude. */
export function nakshatra28(siderealLon: number): number {
  const lon = norm360(siderealLon);
  if (lon >= ABHIJIT_START && lon < ABHIJIT_END) return 21;
  const index27 = Math.floor(lon / SPAN + 1e-9) % 27; // Uttara Ashadha = 20, Shravana = 21
  return index27 <= 20 ? index27 : index27 + 1;
}

export type KotaZone = "Stambha" | "Madhya" | "Prakara" | "Bahya";
export type KotaPath = "pillar" | "entry" | "exit";

export const KOTA_ZONE_MEANING: Record<KotaZone, string> = {
  Stambha: "inner pillar",
  Madhya: "inside the fort",
  Prakara: "boundary wall",
  Bahya: "outside the fort",
};

// Counts from the birth star (1-28) in each zone.
export const KOTA_ZONES: Record<KotaZone, readonly number[]> = {
  Stambha: [4, 11, 18, 25],
  Madhya: [3, 5, 10, 12, 17, 19, 24, 26],
  Prakara: [2, 6, 9, 13, 16, 20, 23, 27],
  Bahya: [1, 7, 8, 14, 15, 21, 22, 28],
};

// Each side of the fort takes seven stars: three coming in along the corner line,
// the pillar star, then three going out along the middle line.
export const KOTA_SIDES = ["East", "South", "West", "North"] as const;
const ENTRY_CORNER = ["North-east", "South-east", "South-west", "North-west"] as const;

export interface KotaPlace {
  /** Count from the birth star, 1-28. */
  count: number;
  zone: KotaZone;
  path: KotaPath;
  /** The corner line (entry) or side (pillar / exit) the star sits on. */
  line: string;
}

/** Where a star sits in the fort, from its count from the birth star (1-28). */
export function kotaPlace(count: number): KotaPlace {
  const side = Math.floor((count - 1) / 7); // 0 = East group ... 3 = North group
  const step = ((count - 1) % 7) + 1; // 1-7 within the group
  const zone = (Object.keys(KOTA_ZONES) as KotaZone[]).find((z) => KOTA_ZONES[z].includes(count))!;
  if (step === 4) return { count, zone, path: "pillar", line: KOTA_SIDES[side] };
  if (step < 4) return { count, zone, path: "entry", line: ENTRY_CORNER[side] };
  return { count, zone, path: "exit", line: KOTA_SIDES[side] };
}

export interface KotaPlanet extends KotaPlace {
  id: GrahaId;
  nakshatra: number; // index in the 28-star scheme
  retrograde: boolean;
  /** "inward", "outward", or "in the pillar", from the path and the direction of motion. */
  motion: "inward" | "outward" | "in the pillar";
  isKotaSwami: boolean;
}

export interface KotaChakra {
  /** Birth star (28-star index) and the lord of the natal Moon's sign. */
  janma: number;
  kotaSwami: GrahaId;
  /** For each count 1-28 (index 0 = count 1): the star and the planets in it. */
  cells: Array<KotaPlace & { nakshatra: number; planets: KotaPlanet[] }>;
  planets: KotaPlanet[];
}

function motionOf(path: KotaPath, retrograde: boolean): KotaPlanet["motion"] {
  if (path === "pillar") return "in the pillar";
  // A direct planet follows the count (in along the corner, out along the side); a retrograde one reverses.
  return (path === "entry") !== retrograde ? "inward" : "outward";
}

/** Build the Kota Chakra for a natal chart, with the given planets (usually transits) placed in it. */
export function kotaChakra(natal: Chart, planets: GrahaPosition[]): KotaChakra {
  const moon = natal.grahas.find((g) => g.id === "Moon")!;
  const janma = nakshatra28(moon.lon);
  const kotaSwami = SIGN_LORD[signIndex(moon.lon)];

  const placed = planets.map((p): KotaPlanet => {
    const nakshatra = nakshatra28(p.lon);
    const place = kotaPlace(((nakshatra - janma + 28) % 28) + 1);
    return {
      ...place, id: p.id, nakshatra, retrograde: p.retrograde,
      motion: motionOf(place.path, p.retrograde), isKotaSwami: p.id === kotaSwami,
    };
  });

  const cells = Array.from({ length: 28 }, (_, i) => {
    const place = kotaPlace(i + 1);
    return { ...place, nakshatra: (janma + i) % 28, planets: placed.filter((p) => p.count === i + 1) };
  });
  return { janma, kotaSwami, cells, planets: placed };
}
