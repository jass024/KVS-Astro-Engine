import { describe, expect, it } from "vitest";
import { MakeTime } from "astronomy-engine";
import { diff180, dms, formatDms, norm360 } from "../src/astro/angles";
import { ascendantFromRamc, ascendantSidereal } from "../src/astro/ascendant";
import { lahiriAyanamsa } from "../src/astro/ayanamsa";
import { chartFromLongitudes, computeChart, DEFAULT_SETTINGS, grahaLongitudes } from "../src/astro/chart";
import { GRAHAS } from "../src/astro/constants";
import { nakshatraOf } from "../src/astro/nakshatra";
import { rahuSidereal } from "../src/astro/nodes";
import { siderealLongitude } from "../src/astro/positions";
import { historicalOffsetWarning, julianDay, localToUtc, parseUtcOffset } from "../src/astro/time";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

const ARCSEC = 1 / 3600;

describe("time", () => {
  it("converts local time + offset to UTC and Julian Day", () => {
    const utc = localToUtc({ year: 2000, month: 1, day: 1, hour: 17, minute: 30, utcOffsetMinutes: 330 });
    expect(utc.toISOString()).toBe("2000-01-01T12:00:00.000Z");
    expect(julianDay(utc)).toBeCloseTo(2451545.0, 9);
  });

  it("handles dates across midnight and old years", () => {
    const utc = localToUtc({ year: 1850, month: 3, day: 1, hour: 2, minute: 0, utcOffsetMinutes: 330 });
    expect(utc.toISOString()).toBe("1850-02-28T20:30:00.000Z");
  });

  it("parses UTC offsets", () => {
    expect(parseUtcOffset("+05:30")).toBe(330);
    expect(parseUtcOffset("5.5")).toBe(330);
    expect(parseUtcOffset("-08:00")).toBe(-480);
    expect(parseUtcOffset("+0530")).toBe(330);
    expect(parseUtcOffset("abc")).toBeNull();
    expect(parseUtcOffset("+25:00")).toBeNull();
  });

  it("warns about historical Indian offsets", () => {
    const base = { hour: 6, minute: 0, utcOffsetMinutes: 330 };
    expect(historicalOffsetWarning({ ...base, year: 1943, month: 5, day: 1 }, 19, 73)).toMatch(/06:30/);
    expect(historicalOffsetWarning({ ...base, year: 1930, month: 5, day: 1 }, 19, 73)).toMatch(/1947/);
    expect(historicalOffsetWarning({ ...base, year: 1980, month: 5, day: 1 }, 19, 73)).toBeNull();
    expect(historicalOffsetWarning({ ...base, year: 1930, month: 5, day: 1 }, 51.5, 0)).toBeNull();
  });
});

describe("ayanamsa (Lahiri)", () => {
  it("equals 23°15′00.658″ at the 1956-03-21 epoch", () => {
    const T0 = (2435553.5 - 2451545.0) / 36525;
    expect(lahiriAyanamsa(T0)).toBeCloseTo(dms(23, 15, 0.658), 9);
  });

  it("is about 23°51′ at J2000", () => {
    expect(formatDms(lahiriAyanamsa(0), false)).toBe("23°51′");
  });

  it("applies the manual correction in arcseconds", () => {
    expect(lahiriAyanamsa(0, 36) - lahiriAyanamsa(0)).toBeCloseTo(0.01, 9);
  });
});

describe("nakshatra", () => {
  it("Fixture A Moon is Swati pada 4, lord Rahu", () => {
    const n = nakshatraOf(FIXTURE_A.Moon.lon);
    expect([n.name, n.pada, n.lord]).toEqual(["Swati", 4, "Rahu"]);
  });

  it("handles boundaries", () => {
    expect(nakshatraOf(0)).toMatchObject({ name: "Ashwini", pada: 1, lord: "Ketu" });
    expect(nakshatraOf(dms(13, 20))).toMatchObject({ name: "Bharani", pada: 1, lord: "Venus" });
    expect(nakshatraOf(dms(3, 19, 59))).toMatchObject({ name: "Ashwini", pada: 1 });
    expect(nakshatraOf(dms(3, 20))).toMatchObject({ name: "Ashwini", pada: 2 });
    expect(nakshatraOf(359.999)).toMatchObject({ name: "Revati", pada: 4, lord: "Mercury" });
  });
});

describe("ascendant", () => {
  it("matches the geometry at simple points", () => {
    // At the equator with 0° Capricorn on the meridian, 0° Aries rises.
    expect(diff180(ascendantFromRamc(270, 23.44, 0), 0)).toBeCloseTo(0, 9);
    // With 0° Cancer on the meridian, 0° Libra rises.
    expect(ascendantFromRamc(90, 23.44, 0)).toBeCloseTo(180, 9);
  });

  it("the Sun is on the Lagna at sunrise (within ~1.5°, refraction ignored)", () => {
    // Delhi, 2024-03-20: sunrise about 06:26 IST = 00:56 UTC.
    const time = MakeTime(new Date(Date.UTC(2024, 2, 20, 0, 56)));
    const asc = ascendantSidereal(time, 28.6139, 77.209);
    const sun = siderealLongitude("Sun", time);
    expect(Math.abs(diff180(asc, sun))).toBeLessThan(1.5);
  });

  it("moves through all 12 signs in one day", () => {
    const signs = new Set<number>();
    for (let h = 0; h < 24; h += 0.5) {
      const time = MakeTime(new Date(Date.UTC(2024, 5, 1, 0, h * 60)));
      signs.add(Math.floor(ascendantSidereal(time, 19.076, 72.8777) / 30));
    }
    expect(signs.size).toBe(12);
  });
});

describe("Fixture A - chart data from the given positions", () => {
  const chart = chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A);
  const by = Object.fromEntries(chart.grahas.map((g) => [g.id, g]));

  it("places every graha in the right whole-sign house from an Aries Lagna", () => {
    expect(chart.ascendant.sign).toBe(0);
    expect(GRAHAS.map((id) => by[id].house)).toEqual([7, 7, 9, 7, 5, 5, 12, 1, 7]);
  });

  it("flags combustion and dignity", () => {
    expect(by.Moon.combust).toBe(true); // 3.5° from the Sun
    expect(by.Mercury.combust).toBe(true); // 1.9° from the Sun
    expect(by.Mars.combust).toBe(false);
    expect(by.Sun.dignity).toBe("debilitated"); // Sun in Libra
    expect(by.Jupiter.dignity).toBeNull();
  });
});

describe("Fixture A - positions computed by the engine", () => {
  // The fixture has no birth data, but the Moon's degree pins the moment to
  // within a few seconds. Find that moment, then compare every other body.
  const target = FIXTURE_A.Moon.lon;
  const moonError = (ms: number) => diff180(siderealLongitude("Moon", MakeTime(new Date(ms))), target);
  let lo = Date.UTC(1967, 9, 28);
  let hi = Date.UTC(1967, 10, 6);
  for (let t = lo + 3600000; t <= hi; t += 3600000) {
    if (moonError(t) > 0 && moonError(t - 3600000) <= 0) {
      lo = t - 3600000;
      hi = t;
      break;
    }
  }
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (moonError(mid) > 0) hi = mid;
    else lo = mid;
  }
  const computed = grahaLongitudes(MakeTime(new Date(lo)), DEFAULT_SETTINGS);

  it("every graha is within 15″ of the user's software (no ayanamsa correction)", () => {
    for (const id of GRAHAS) {
      const error = Math.abs(diff180(computed[id].lon, FIXTURE_A[id].lon));
      expect(error, `${id} differs by ${(error * 3600).toFixed(1)}″`).toBeLessThan(15 * ARCSEC);
    }
  });

  it("retrograde flags match (Mercury and Saturn retrograde)", () => {
    for (const id of GRAHAS) expect(computed[id].retrograde, id).toBe(FIXTURE_A[id].retrograde);
  });
});

describe("nodes", () => {
  const time = MakeTime(new Date(Date.UTC(2026, 0, 1)));

  it("true node stays within 2° of the mean node", () => {
    for (let d = 0; d < 400; d += 7) {
      const t = time.AddDays(d);
      expect(Math.abs(diff180(rahuSidereal(t, "true"), rahuSidereal(t, "mean")))).toBeLessThan(2);
    }
  });

  it("mean Rahu moves backwards about 19.3° per year", () => {
    const moved = diff180(rahuSidereal(time.AddDays(365.25), "mean"), rahuSidereal(time, "mean"));
    expect(moved).toBeCloseTo(-19.35, 1);
  });
});

describe("Fixture B - spot checks (full event scanner comes in Stage 4)", () => {
  const sat = (y: number, m: number, d: number) => siderealLongitude("Saturn", MakeTime(new Date(Date.UTC(y, m - 1, d))));

  it("Saturn enters Pisces on 2025-03-29 (±1 day)", () => {
    expect(sat(2025, 3, 28)).toBeLessThan(330);
    expect(sat(2025, 3, 30, )).toBeGreaterThan(330);
  });

  it("mean Rahu enters Capricorn on 2026-12-05 (±1 day)", () => {
    const rahu = (d: number) => rahuSidereal(MakeTime(new Date(Date.UTC(2026, 11, d))), "mean");
    expect(rahu(4)).toBeGreaterThan(300); // still Aquarius
    expect(rahu(6, )).toBeLessThan(300); // Capricorn
  });
});

describe("computeChart", () => {
  it("returns a complete chart with Ketu opposite Rahu", () => {
    const chart = computeChart(new Date(Date.UTC(2000, 0, 1, 12)), 28.6139, 77.209);
    expect(chart.grahas).toHaveLength(9);
    const rahu = chart.grahas.find((g) => g.id === "Rahu")!;
    const ketu = chart.grahas.find((g) => g.id === "Ketu")!;
    expect(norm360(ketu.lon - rahu.lon)).toBeCloseTo(180, 9);
    expect(chart.ayanamsa).toBeCloseTo(lahiriAyanamsa(0), 6);
  });
});
