// A real chart checked by the user against AstroSage and Drik Panchang:
// 2 April 1998, 22:06 IST, Bikaner (Rajasthan).
//   D9:  Venus in the 4th house, Moon in the 5th.
//   D10: Leo is the 2nd house (so the D10 Lagna is Cancer).

import { MakeTime, SiderealTime } from "astronomy-engine";
import { describe, expect, it } from "vitest";
import { computeChart, houseFrom } from "../src/astro/chart";
import { CITIES, findCity } from "../src/astro/cities";
import { SIGNS } from "../src/astro/constants";
import { localToUtc } from "../src/astro/time";
import { vargaSign } from "../src/astro/vargas";

const utc = localToUtc({ year: 1998, month: 4, day: 2, hour: 22, minute: 6, utcOffsetMinutes: 330 });
const bikaner = findCity("bikaner")!;
const chart = computeChart(utc, bikaner.lat, bikaner.lon);
const lon = (id: string) => chart.grahas.find((g) => g.id === id)!.lon;
const houseIn = (n: number, longitude: number) => houseFrom(vargaSign(longitude, n), vargaSign(chart.ascendant.lon, n));

describe("Bikaner chart matches AstroSage and Drik Panchang", () => {
  it("D1 Lagna is early Scorpio", () => {
    expect(SIGNS[chart.ascendant.sign]).toBe("Scorpio");
    expect(chart.ascendant.deg).toBeGreaterThan(0.5);
    expect(chart.ascendant.deg).toBeLessThan(1.7);
  });

  it("local sidereal time matches AstroSage's printout (10.12.47) to the second", () => {
    // The Lagna rests on this. A tool compared on 28 Nov 2026 showed the Lagna about 10′ further on
    // because its sidereal time ran ~48 s fast; ours must stay on the standard value.
    const lst = (((SiderealTime(MakeTime(utc)) + bikaner.lon / 15) % 24) + 24) % 24;
    const astroSage = 10 + 12 / 60 + 47 / 3600;
    expect(Math.abs(lst - astroSage) * 3600).toBeLessThan(1);
  });

  it("Lagna is within 1′ of AstroSage (1°09′08″ Scorpio) with AstroSage's Bikaner coordinates", () => {
    const gap = Math.abs(chart.ascendant.lon - (210 + 1 + 9 / 60 + 8 / 3600)) * 3600;
    expect(gap, `Lagna differs by ${gap.toFixed(0)}″`).toBeLessThan(60);
  });

  it("D9: Venus in the 4th house, Moon in the 5th", () => {
    expect(houseIn(9, lon("Venus"))).toBe(4);
    expect(houseIn(9, lon("Moon"))).toBe(5);
  });

  it("D10: Leo is the 2nd house", () => {
    const d10Lagna = vargaSign(chart.ascendant.lon, 10);
    expect(SIGNS[d10Lagna]).toBe("Cancer");
    expect(houseFrom(SIGNS.indexOf("Leo"), d10Lagna)).toBe(2);
  });

  it("the wrong place gives a different D9 and D10 Lagna (why the place must be right)", () => {
    const delhi = findCity("New Delhi")!;
    const wrong = computeChart(utc, delhi.lat, delhi.lon);
    expect(SIGNS[vargaSign(wrong.ascendant.lon, 9)]).toBe("Leo");
    expect(SIGNS[vargaSign(wrong.ascendant.lon, 10)]).toBe("Leo");
  });
});

describe("city list", () => {
  it("finds cities whatever the capitals or spacing", () => {
    expect(findCity("  BIKANER ")?.lon).toBeCloseTo(73.375, 4);
    expect(findCity("new   delhi")?.name).toBe("New Delhi");
    expect(findCity("Atlantis")).toBeNull();
    expect(findCity("")).toBeNull();
  });

  it("has sensible values and no duplicate names", () => {
    const names = CITIES.map((c) => c.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
    for (const c of CITIES) {
      expect(Math.abs(c.lat), c.name).toBeLessThanOrEqual(66);
      expect(Math.abs(c.lon), c.name).toBeLessThanOrEqual(180);
      expect(Math.abs(c.offsetMinutes), c.name).toBeLessThanOrEqual(14 * 60);
    }
    // Every Indian city (rough bounding box) uses +05:30.
    for (const c of CITIES) {
      if (c.lat > 8 && c.lat < 35 && c.lon > 69 && c.lon < 84 && !["Kathmandu", "Colombo", "Lahore"].includes(c.name)) {
        expect(c.offsetMinutes, c.name).toBe(330);
      }
    }
  });
});
