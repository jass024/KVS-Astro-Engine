// Ashtakavarga: Bhinnashtakavarga (BAV) of the seven planets and Sarvashtakavarga (SAV).
// Spec: CLAUDE.md section 10, Stage 6. The contribution tables are data (below);
// this file only applies them.
//
// STATUS: the tables are the standard BPHS ones and their totals are checked
// (48, 49, 39, 54, 56, 52, 39 = 337), but the cell-by-cell result has NOT yet been
// compared with Jagannatha Hora output. Treat as unverified until that is done.

import type { GrahaId } from "./constants";

export type AvPlanet = "Sun" | "Moon" | "Mars" | "Mercury" | "Jupiter" | "Venus" | "Saturn";
export type AvContributor = AvPlanet | "Lagna";

export const AV_PLANETS: readonly AvPlanet[] = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
export const AV_CONTRIBUTORS: readonly AvContributor[] = [...AV_PLANETS, "Lagna"];

/**
 * BPHS benefic places. ASHTAKAVARGA[planet][contributor] lists the houses, counted
 * from the contributor's sign, where that contributor gives one bindu (point) in
 * the planet's Bhinnashtakavarga.
 */
export const ASHTAKAVARGA: Record<AvPlanet, Record<AvContributor, readonly number[]>> = {
  Sun: {
    Sun: [1, 2, 4, 7, 8, 9, 10, 11],
    Moon: [3, 6, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [3, 5, 6, 9, 10, 11, 12],
    Jupiter: [5, 6, 9, 11],
    Venus: [6, 7, 12],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [3, 4, 6, 10, 11, 12],
  },
  Moon: {
    Sun: [3, 6, 7, 8, 10, 11],
    Moon: [1, 3, 6, 7, 10, 11],
    Mars: [2, 3, 5, 6, 9, 10, 11],
    Mercury: [1, 3, 4, 5, 7, 8, 10, 11],
    Jupiter: [1, 4, 7, 8, 10, 11, 12],
    Venus: [3, 4, 5, 7, 9, 10, 11],
    Saturn: [3, 5, 6, 11],
    Lagna: [3, 6, 10, 11],
  },
  Mars: {
    Sun: [3, 5, 6, 10, 11],
    Moon: [3, 6, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [3, 5, 6, 11],
    Jupiter: [6, 10, 11, 12],
    Venus: [6, 8, 11, 12],
    Saturn: [1, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 3, 6, 10, 11],
  },
  Mercury: {
    Sun: [5, 6, 9, 11, 12],
    Moon: [2, 4, 6, 8, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [1, 3, 5, 6, 9, 10, 11, 12],
    Jupiter: [6, 8, 11, 12],
    Venus: [1, 2, 3, 4, 5, 8, 9, 11],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 2, 4, 6, 8, 10, 11],
  },
  Jupiter: {
    Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11],
    Moon: [2, 5, 7, 9, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [1, 2, 4, 5, 6, 9, 10, 11],
    Jupiter: [1, 2, 3, 4, 7, 8, 10, 11],
    Venus: [2, 5, 6, 9, 10, 11],
    Saturn: [3, 5, 6, 12],
    Lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  },
  Venus: {
    Sun: [8, 11, 12],
    Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12],
    Mars: [3, 5, 6, 9, 11, 12],
    Mercury: [3, 5, 6, 9, 11],
    Jupiter: [5, 8, 9, 10, 11],
    Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11],
    Saturn: [3, 4, 5, 8, 9, 10, 11],
    Lagna: [1, 2, 3, 4, 5, 8, 9, 11],
  },
  Saturn: {
    Sun: [1, 2, 4, 7, 8, 10, 11],
    Moon: [3, 6, 11],
    Mars: [3, 5, 6, 10, 11, 12],
    Mercury: [6, 8, 9, 10, 11, 12],
    Jupiter: [5, 6, 11, 12],
    Venus: [6, 11, 12],
    Saturn: [3, 5, 6, 11],
    Lagna: [1, 3, 4, 6, 10, 11],
  },
};

/** The fixed total of each planet's BAV, whatever the chart. */
export const BAV_TOTALS: Record<AvPlanet, number> = {
  Sun: 48, Moon: 49, Mars: 39, Mercury: 54, Jupiter: 56, Venus: 52, Saturn: 39,
};
export const SAV_TOTAL = 337;

export interface Ashtakavarga {
  /** bav[planet][sign] = bindus in that sign (index 0 = Aries). */
  bav: Record<AvPlanet, number[]>;
  /** sav[sign] = sum of the seven BAVs in that sign. */
  sav: number[];
}

/**
 * Compute the BAV of the seven planets and the SAV.
 * @param signOf     D1 sign (0 = Aries) of each planet
 * @param lagnaSign  D1 sign of the Lagna
 */
export function ashtakavarga(signOf: (id: GrahaId) => number, lagnaSign: number): Ashtakavarga {
  const place = (c: AvContributor) => (c === "Lagna" ? lagnaSign : signOf(c));
  const bav = {} as Record<AvPlanet, number[]>;
  const sav = new Array<number>(12).fill(0);
  for (const planet of AV_PLANETS) {
    const row = new Array<number>(12).fill(0);
    for (const contributor of AV_CONTRIBUTORS) {
      const from = place(contributor);
      for (const house of ASHTAKAVARGA[planet][contributor]) row[(from + house - 1) % 12] += 1;
    }
    bav[planet] = row;
    row.forEach((bindus, sign) => { sav[sign] += bindus; });
  }
  return { bav, sav };
}

// ---- Kakshya and Ashtakavarga-based transit scoring ----

/** The eight kakshyas of a sign (3°45′ each), in order. BPHS, Ashtakavarga chapters. */
export const KAKSHYA_LORDS: readonly AvContributor[] = [
  "Saturn", "Jupiter", "Mars", "Sun", "Venus", "Mercury", "Moon", "Lagna",
];

/** A transit with this many bindus or more in the planet's own BAV is counted as favourable. */
export const BAV_FAVOURABLE_FROM = 4;

/** Does `contributor` give a bindu in `sign` in `planet`'s BAV? (One cell of the prastara chart.) */
export function contributes(
  planet: AvPlanet, contributor: AvContributor, sign: number,
  signOf: (id: GrahaId) => number, lagnaSign: number,
): boolean {
  const from = contributor === "Lagna" ? lagnaSign : signOf(contributor);
  const house = ((sign - from + 12) % 12) + 1;
  return ASHTAKAVARGA[planet][contributor].includes(house);
}

export interface TransitAv {
  /** Bindus in the transit sign in the planet's own BAV (0-8). */
  bav: number;
  /** SAV of the transit sign. */
  sav: number;
  favourable: boolean;
  /** 1-8: which 3°45′ part of the sign the planet is in. */
  kakshya: number;
  kakshyaLord: AvContributor;
  /** True when the kakshya lord gave a bindu in this sign in the planet's BAV. */
  kakshyaBindu: boolean;
}

/** Ashtakavarga reading of one transiting planet at a sidereal longitude. */
export function transitAshtakavarga(
  planet: AvPlanet, transitLon: number, av: Ashtakavarga,
  signOf: (id: GrahaId) => number, lagnaSign: number,
): TransitAv {
  const lon = ((transitLon % 360) + 360) % 360;
  const sign = Math.floor(lon / 30) % 12;
  const kakshya = Math.min(7, Math.floor((lon % 30) / 3.75 + 1e-9));
  const kakshyaLord = KAKSHYA_LORDS[kakshya];
  const bav = av.bav[planet][sign];
  return {
    bav, sav: av.sav[sign], favourable: bav >= BAV_FAVOURABLE_FROM,
    kakshya: kakshya + 1, kakshyaLord,
    kakshyaBindu: contributes(planet, kakshyaLord, sign, signOf, lagnaSign),
  };
}
