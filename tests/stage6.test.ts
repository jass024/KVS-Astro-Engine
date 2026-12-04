import { describe, expect, it } from "vitest";
import {
  ashtakavarga, ASHTAKAVARGA, AV_CONTRIBUTORS, AV_PLANETS, BAV_TOTALS, SAV_TOTAL,
} from "../src/astro/ashtakavarga";
import type { GrahaId } from "../src/astro/constants";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);

describe("Ashtakavarga tables (BPHS)", () => {
  it("every planet has a list for all eight contributors, with valid houses and no repeats", () => {
    for (const planet of AV_PLANETS) {
      for (const contributor of AV_CONTRIBUTORS) {
        const houses = ASHTAKAVARGA[planet][contributor];
        expect(houses.length, `${planet} from ${contributor}`).toBeGreaterThan(0);
        expect(new Set(houses).size).toBe(houses.length);
        for (const h of houses) expect(h >= 1 && h <= 12).toBe(true);
      }
    }
  });

  it("table totals are the classical ones: 48, 49, 39, 54, 56, 52, 39 (337 in all)", () => {
    for (const planet of AV_PLANETS) {
      const total = sum(AV_CONTRIBUTORS.map((c) => ASHTAKAVARGA[planet][c].length));
      expect(total, planet).toBe(BAV_TOTALS[planet]);
    }
    expect(sum(Object.values(BAV_TOTALS))).toBe(SAV_TOTAL);
  });
});

describe("Ashtakavarga of a chart", () => {
  const signOf = (id: GrahaId) => Math.floor(FIXTURE_A[id].lon / 30);
  const av = ashtakavarga(signOf, Math.floor(FIXTURE_A_ASC / 30));

  it("each BAV adds up to its fixed total and the SAV to 337", () => {
    for (const planet of AV_PLANETS) expect(sum(av.bav[planet]), planet).toBe(BAV_TOTALS[planet]);
    expect(sum(av.sav)).toBe(SAV_TOTAL);
  });

  it("no sign has more than 8 bindus in a BAV, and the SAV is the column sum", () => {
    for (let sign = 0; sign < 12; sign++) {
      for (const planet of AV_PLANETS) {
        expect(av.bav[planet][sign]).toBeGreaterThanOrEqual(0);
        expect(av.bav[planet][sign]).toBeLessThanOrEqual(8);
      }
      expect(av.sav[sign]).toBe(sum(AV_PLANETS.map((p) => av.bav[p][sign])));
    }
  });

  it("one cell worked by hand: Sun's BAV in Aries for Fixture A is 3", () => {
    // Sun in Libra: Aries is the 7th -> yes. Moon in Libra: 7th -> no. Mars in Sagittarius: 5th -> no.
    // Mercury in Libra: 7th -> no. Jupiter in Leo: 9th -> yes. Venus in Leo: 9th -> no.
    // Saturn in Pisces: 2nd -> yes. Lagna in Aries: 1st -> no.
    expect(av.bav.Sun[0]).toBe(3);
  });

  it("totals hold for any arrangement of planets", () => {
    for (let seed = 0; seed < 50; seed++) {
      const place = (id: GrahaId) => (id.charCodeAt(0) * 7 + id.length * seed + seed * seed) % 12;
      const any = ashtakavarga(place, seed % 12);
      for (const planet of AV_PLANETS) expect(sum(any.bav[planet])).toBe(BAV_TOTALS[planet]);
      expect(sum(any.sav)).toBe(SAV_TOTAL);
    }
  });
});
