import { describe, expect, it } from "vitest";
import { dms } from "../src/astro/angles";
import { DASHA_YEARS, DASHA_YEAR_LENGTHS } from "../src/astro/constants";
import { mahadashas, runningDasha, runningPath, subPeriods, type DashaPeriod } from "../src/astro/dasha";
import { FIXTURE_A } from "./fixtures/fixtureA";

const DAY = 86400000;
const MINUTE = 60000;
const SIDEREAL = 365.25636;
/** Local clock time (as written by the user's software) -> a timestamp. The zone cancels out in differences. */
const clock = (text: string) => Date.parse(`${text}:00Z`);

describe("Vimshottari tables", () => {
  it("years total 120 and the default year is 365.25636 days", () => {
    expect(Object.values(DASHA_YEARS).reduce((a, b) => a + b, 0)).toBe(120);
    expect(DASHA_YEAR_LENGTHS[0].days).toBe(SIDEREAL);
    expect(DASHA_YEAR_LENGTHS.map((y) => y.days)).toEqual([365.25636, 365.25, 365.2425, 360]);
  });
});

describe("Fixture A - period lengths match the user's software (365.25636-day year)", () => {
  // The software shows Ketu Mahadasha 2020-08-15 06:51 -> 2027-08-16 01:55
  // and Ketu-Mercury Antardasha 2026-08-18 20:49 -> 2027-08-16 01:55.
  const start = clock("2020-08-15T06:51");
  const ketu: DashaPeriod = { lord: "Ketu", start, end: start + 7 * SIDEREAL * DAY, level: 1 };

  it("Ketu Mahadasha of 7 years ends 2027-08-16 01:55", () => {
    expect(Math.abs(ketu.end - clock("2027-08-16T01:55"))).toBeLessThan(MINUTE);
  });

  it("Ketu-Mercury Antardasha runs 2026-08-18 20:49 to 2027-08-16 01:55", () => {
    const antar = subPeriods(ketu);
    expect(antar.map((p) => p.lord)).toEqual([
      "Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury",
    ]);
    const mercury = antar[8];
    expect(Math.abs(mercury.start - clock("2026-08-18T20:49"))).toBeLessThan(MINUTE);
    expect(mercury.end).toBe(ketu.end);
    expect((mercury.end - mercury.start) / DAY).toBeCloseTo(362.2, 1);
  });

  it("a 365.25-day year would NOT match (so the year length matters)", () => {
    const end = start + 7 * 365.25 * DAY;
    expect(Math.abs(end - clock("2027-08-16T01:55"))).toBeGreaterThan(60 * MINUTE);
  });
});

describe("Fixture A - dasha from the Moon's position", () => {
  // The moment at which the engine's Moon equals the fixture Moon (found in the Stage 1 test).
  const birth = Date.UTC(1967, 10, 2, 11, 39, 41);
  const mahas = mahadashas(FIXTURE_A.Moon.lon, birth, SIDEREAL);

  it("starts in Rahu (Swati) with the right balance", () => {
    expect(mahas[0].lord).toBe("Rahu");
    // Remaining arc of Swati: 20°00′ - 19°25′10″ = 0°34′50″ of 13°20′, times 18 years.
    const balanceYears = (dms(0, 34, 50) / dms(13, 20)) * 18;
    expect((mahas[0].end - birth) / DAY / SIDEREAL).toBeCloseTo(balanceYears, 6);
    expect(mahas[0].start).toBeLessThan(birth);
  });

  it("follows the Vimshottari order and covers a full cycle", () => {
    expect(mahas.map((p) => p.lord)).toEqual([
      "Rahu", "Jupiter", "Saturn", "Mercury", "Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu",
    ]);
    for (let i = 1; i < mahas.length; i++) expect(mahas[i].start).toBe(mahas[i - 1].end);
    expect((mahas[9].start - mahas[0].start) / DAY / SIDEREAL).toBeCloseTo(120 - 18 + 18, 6);
  });

  it("Ketu Mahadasha begins on 2020-08-15, as in the user's software", () => {
    // The software shows 2020-08-15 06:51 (taken as IST = 01:21 UTC). One arcsecond of
    // Moon longitude moves this date by about 3.3 hours, so only a few hours' agreement is possible.
    const ketu = mahas[4];
    expect(ketu.lord).toBe("Ketu");
    const hoursOff = (ketu.start - Date.UTC(2020, 7, 15, 1, 21)) / 3600000;
    expect(Math.abs(hoursOff), `Ketu starts ${hoursOff.toFixed(1)} h from the software's time`).toBeLessThan(6);
  });

  it("running dasha on 2026-11-15 is Ketu - Mercury", () => {
    const at = Date.UTC(2026, 10, 15, 12);
    const running = runningDasha(mahas, at);
    expect(running.map((p) => p.lord).slice(0, 2)).toEqual(["Ketu", "Mercury"]);
    expect(running).toHaveLength(4);
    expect(running.map((p) => p.level)).toEqual([1, 2, 3, 4]);
    for (const p of running) expect(p.start <= at && at < p.end).toBe(true);
    // Each level sits inside the one above it.
    for (let i = 1; i < 4; i++) {
      expect(running[i].start).toBeGreaterThanOrEqual(running[i - 1].start);
      expect(running[i].end).toBeLessThanOrEqual(running[i - 1].end);
    }
    expect(runningPath(mahas, at).slice(0, 2)).toEqual([4, 8]);
  });

  it("nothing is running before the first Mahadasha or after the last", () => {
    expect(runningDasha(mahas, mahas[0].start - DAY)).toEqual([]);
    expect(runningDasha(mahas, mahas[9].end + DAY)).toEqual([]);
  });
});

describe("sub-periods", () => {
  const parent: DashaPeriod = { lord: "Venus", start: 0, end: 20 * SIDEREAL * DAY, level: 1 };

  it("are contiguous, fill the parent, and are proportional to the lords' years", () => {
    const antar = subPeriods(parent);
    expect(antar[0].lord).toBe("Venus");
    expect(antar[0].start).toBe(parent.start);
    expect(antar[8].end).toBe(parent.end);
    for (let i = 1; i < 9; i++) expect(antar[i].start).toBe(antar[i - 1].end);
    // Venus-Venus = 20 x 20 / 120 years = 3y 4m.
    expect((antar[0].end - antar[0].start) / DAY / SIDEREAL).toBeCloseTo((20 * 20) / 120, 9);
    // Venus-Sun = 20 x 6 / 120 = 1 year.
    expect((antar[1].end - antar[1].start) / DAY / SIDEREAL).toBeCloseTo(1, 9);
  });

  it("work the same way at the third and fourth levels", () => {
    const pratyantar = subPeriods(subPeriods(parent)[1]); // Venus-Sun
    expect(pratyantar[0].lord).toBe("Sun");
    expect(pratyantar[0].level).toBe(3);
    // Venus-Sun-Sun = 1 year x 6 / 120 = 18.26 days.
    expect((pratyantar[0].end - pratyantar[0].start) / DAY).toBeCloseTo(SIDEREAL * 0.05, 6);
    const sookshma = subPeriods(pratyantar[0]);
    expect(sookshma[0].level).toBe(4);
    expect(sookshma[8].end).toBe(pratyantar[0].end);
  });

  it("the year-length setting scales every period", () => {
    const a = mahadashas(100, 0, 365.25636);
    const b = mahadashas(100, 0, 360);
    expect((b[1].end - b[1].start) / (a[1].end - a[1].start)).toBeCloseTo(360 / 365.25636, 12);
  });
});
