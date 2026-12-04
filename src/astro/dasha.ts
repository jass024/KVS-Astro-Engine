// Nakshatra dashas: Vimshottari, Yogini and Ashtottari, each with Maha / Antar /
// Pratyantar / Sookshma levels. Spec: CLAUDE.md section 4.10 (Vimshottari).
//
// STATUS: Vimshottari is checked against the user's software (period lengths).
// Yogini and Ashtottari follow the commonly taught rules and are NOT yet verified.
// Kalachakra dasha is deliberately not included: its pada tables are not in the
// project's reference material and must not be reconstructed from memory.

import { norm360 } from "./angles";
import { DASHA_YEARS, NAKSHATRA_LORD_CYCLE, type GrahaId } from "./constants";
import { ABHIJIT_END, ABHIJIT_START, nakshatra28 } from "./kota";

const DAY_MS = 86400000;
const NAKSHATRA_SPAN = 40 / 3; // 13°20′

export interface DashaPeriod {
  lord: GrahaId;
  /** UTC milliseconds. */
  start: number;
  end: number;
  /** 1 = Mahadasha, 2 = Antardasha, 3 = Pratyantardasha, 4 = Sookshma. */
  level: number;
}

export type DashaSystemId = "vimshottari" | "yogini" | "ashtottari";

export interface DashaSystem {
  id: DashaSystemId;
  name: string;
  /** Lords in dasha order. */
  order: readonly GrahaId[];
  /** Years of each lord's Mahadasha. */
  years: Partial<Record<GrahaId, number>>;
  /** Length of the whole cycle in years. */
  total: number;
  /** Optional names for the periods (the Yoginis). */
  labels?: Partial<Record<GrahaId, string>>;
  /** Which lord's dasha runs at birth, and what fraction of it is already over. */
  start: (moonLon: number) => { index: number; elapsed: number };
  note: string;
}

const fractionOfNakshatra = (moonLon: number) => {
  const position = norm360(moonLon) / NAKSHATRA_SPAN;
  const nakshatra = Math.floor(position + 1e-12);
  return { nakshatra, elapsed: Math.max(0, position - nakshatra) };
};

export const VIMSHOTTARI: DashaSystem = {
  id: "vimshottari",
  name: "Vimshottari (120 years)",
  order: NAKSHATRA_LORD_CYCLE as readonly GrahaId[],
  years: DASHA_YEARS,
  total: 120,
  start: (moonLon) => {
    const { nakshatra, elapsed } = fractionOfNakshatra(moonLon);
    return { index: nakshatra % 9, elapsed };
  },
  note: "Lord of the Moon's nakshatra starts the cycle (BPHS).",
};

export const YOGINI: DashaSystem = {
  id: "yogini",
  name: "Yogini (36 years)",
  order: ["Moon", "Sun", "Jupiter", "Mars", "Mercury", "Saturn", "Venus", "Rahu"],
  years: { Moon: 1, Sun: 2, Jupiter: 3, Mars: 4, Mercury: 5, Saturn: 6, Venus: 7, Rahu: 8 },
  total: 36,
  labels: {
    Moon: "Mangala", Sun: "Pingala", Jupiter: "Dhanya", Mars: "Bhramari",
    Mercury: "Bhadrika", Saturn: "Ulka", Venus: "Siddha", Rahu: "Sankata",
  },
  start: (moonLon) => {
    // Nakshatra number (Ashwini = 1) plus 3, divided by 8: remainder 1 = Mangala ... 0 = Sankata.
    const { nakshatra, elapsed } = fractionOfNakshatra(moonLon);
    return { index: (((nakshatra + 1 + 3) % 8) + 7) % 8, elapsed };
  },
  note: "Starting Yogini = (nakshatra number + 3) divided by 8; remainder 1 Mangala to 0 Sankata.",
};

// Ashtottari: each lord has a group of 3 or 4 stars (Abhijit included), starting from Ardra.
// Indexes are in the 28-star scheme (0 = Ashwini, 21 = Abhijit).
const ASHTOTTARI_GROUPS: ReadonlyArray<readonly number[]> = [
  [5, 6, 7, 8], // Sun: Ardra, Punarvasu, Pushya, Ashlesha
  [9, 10, 11], // Moon: Magha, Purva Phalguni, Uttara Phalguni
  [12, 13, 14, 15], // Mars: Hasta, Chitra, Swati, Vishakha
  [16, 17, 18], // Mercury: Anuradha, Jyeshtha, Mula
  [19, 20, 21, 22], // Saturn: Purva Ashadha, Uttara Ashadha, Abhijit, Shravana
  [23, 24, 25], // Jupiter: Dhanishta, Shatabhisha, Purva Bhadrapada
  [26, 27, 0, 1], // Rahu: Uttara Bhadrapada, Revati, Ashwini, Bharani
  [2, 3, 4], // Venus: Krittika, Rohini, Mrigashira
];

/** Start and end longitude of a star in the 28-star scheme. */
function span28(index: number): [number, number] {
  if (index === 20) return [20 * NAKSHATRA_SPAN, ABHIJIT_START]; // Uttara Ashadha, first three padas
  if (index === 21) return [ABHIJIT_START, ABHIJIT_END];
  if (index === 22) return [ABHIJIT_END, 22 * NAKSHATRA_SPAN]; // Shravana after Abhijit
  const i27 = index <= 19 ? index : index - 1;
  return [i27 * NAKSHATRA_SPAN, (i27 + 1) * NAKSHATRA_SPAN];
}

export const ASHTOTTARI: DashaSystem = {
  id: "ashtottari",
  name: "Ashtottari (108 years)",
  order: ["Sun", "Moon", "Mars", "Mercury", "Saturn", "Jupiter", "Rahu", "Venus"],
  years: { Sun: 6, Moon: 15, Mars: 8, Mercury: 17, Saturn: 10, Jupiter: 19, Rahu: 12, Venus: 21 },
  total: 108,
  start: (moonLon) => {
    const lon = norm360(moonLon);
    const star = nakshatra28(lon);
    const index = ASHTOTTARI_GROUPS.findIndex((group) => group.includes(star));
    const group = ASHTOTTARI_GROUPS[index];
    const [from, to] = span28(star);
    // Each star of the group takes an equal share of the lord's years.
    const elapsed = (group.indexOf(star) + (lon - from) / (to - from)) / group.length;
    return { index, elapsed };
  },
  note: "Star groups counted from Ardra with Abhijit; each star of a group takes an equal share of the lord's years. Applied to every chart (the classical conditions for using Ashtottari are not checked).",
};

export const DASHA_SYSTEMS: Record<DashaSystemId, DashaSystem> = {
  vimshottari: VIMSHOTTARI, yogini: YOGINI, ashtottari: ASHTOTTARI,
};

/** "Mangala (Moon)" for Yogini, plain lord name otherwise. */
export function dashaLabel(system: DashaSystem, lord: GrahaId): string {
  const label = system.labels?.[lord];
  return label ? `${label} (${lord})` : lord;
}

/**
 * Mahadashas from the one running at birth onwards.
 *
 * Balance at birth = the part of the first lord's dasha not yet elapsed, so the
 * first Mahadasha is taken to have started before birth.
 *
 * @param moonLon  natal Moon, sidereal longitude in degrees
 * @param birthMs  birth instant, UTC milliseconds
 * @param yearDays length of a dasha year in days
 * @param count    how many Mahadashas to return; by default enough to cover 120 years from birth
 */
export function mahadashas(
  moonLon: number, birthMs: number, yearDays: number, count?: number, system: DashaSystem = VIMSHOTTARI,
): DashaPeriod[] {
  const begin = system.start(moonLon);
  let lordIndex = begin.index;
  const yearMs = yearDays * DAY_MS;
  let start = birthMs - begin.elapsed * system.years[system.order[lordIndex]]! * yearMs;
  const wanted = count ?? (system.id === "vimshottari" ? 10 : Infinity);

  const periods: DashaPeriod[] = [];
  while (periods.length < wanted && (count !== undefined || system.id === "vimshottari" || start < birthMs + 120 * yearMs)) {
    const lord = system.order[lordIndex];
    const end = start + system.years[lord]! * yearMs;
    periods.push({ lord, start, end, level: 1 });
    start = end;
    lordIndex = (lordIndex + 1) % system.order.length;
  }
  return periods;
}

/**
 * The sub-periods of any period. They start with the parent's own lord and each
 * takes (its years / cycle length) of the parent's length. Works at every level.
 */
export function subPeriods(parent: DashaPeriod, system: DashaSystem = VIMSHOTTARI): DashaPeriod[] {
  const length = parent.end - parent.start;
  const n = system.order.length;
  const first = system.order.indexOf(parent.lord);
  const periods: DashaPeriod[] = [];
  let years = 0;
  for (let i = 0; i < n; i++) {
    const lord = system.order[(first + i) % n];
    const start = parent.start + (length * years) / system.total;
    years += system.years[lord]!;
    // The last sub-period ends exactly where the parent ends.
    const end = i === n - 1 ? parent.end : parent.start + (length * years) / system.total;
    periods.push({ lord, start, end, level: parent.level + 1 });
  }
  return periods;
}

/**
 * The periods running at a given instant: Mahadasha, Antardasha, Pratyantardasha, Sookshma.
 * Returns an empty list when the instant is outside the Mahadashas given.
 */
export function runningDasha(
  mahas: DashaPeriod[], atMs: number, levels = 4, system: DashaSystem = VIMSHOTTARI,
): DashaPeriod[] {
  const inside = (p: DashaPeriod) => atMs >= p.start && atMs < p.end;
  const running: DashaPeriod[] = [];
  let candidates = mahas;
  for (let level = 1; level <= levels; level++) {
    const current = candidates.find(inside);
    if (!current) break;
    running.push(current);
    candidates = subPeriods(current, system);
  }
  return running;
}

/** Index of each running period within its parent's list (used to open the timeline at "now"). */
export function runningPath(mahas: DashaPeriod[], atMs: number, system: DashaSystem = VIMSHOTTARI): number[] {
  const path: number[] = [];
  let candidates = mahas;
  for (let level = 1; level <= 4; level++) {
    const index = candidates.findIndex((p) => atMs >= p.start && atMs < p.end);
    if (index < 0) break;
    path.push(index);
    candidates = subPeriods(candidates[index], system);
  }
  return path;
}
