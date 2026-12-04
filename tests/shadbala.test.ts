import { describe, expect, it } from "vitest";
import { MakeTime } from "astronomy-engine";
import { ascendantSidereal, midheavenFromRamc, midheavenSidereal } from "../src/astro/ascendant";
import { computeChart, DEFAULT_SETTINGS } from "../src/astro/chart";
import { findCity } from "../src/astro/cities";
import {
  drishtiValue, EXALTATION_POINT, NAISARGIKA, REQUIRED, shadbala, SHADBALA_ROWS,
} from "../src/astro/shadbala";
import { PLANETS_7 } from "../src/astro/strength";
import { localToUtc } from "../src/astro/time";

// 2 April 1998, 22:06 IST, Bikaner: a Thursday night, about three and a half hours after sunset.
const birthUtc = localToUtc({ year: 1998, month: 4, day: 2, hour: 22, minute: 6, utcOffsetMinutes: 330 });
const bikaner = findCity("Bikaner")!;
const chart = computeChart(birthUtc, bikaner.lat, bikaner.lon);
const result = shadbala({ chart, birthUtc, latitude: bikaner.lat, longitude: bikaner.lon, settings: DEFAULT_SETTINGS });
const of = (planet: string) => result.planets.find((p) => p.planet === planet)!;

describe("aspect strength (sputa drishti)", () => {
  it("follows the classical curve", () => {
    expect(drishtiValue(0)).toBe(0);
    expect(drishtiValue(30)).toBe(0);
    expect(drishtiValue(60)).toBe(15);
    expect(drishtiValue(90)).toBe(45);
    expect(drishtiValue(120)).toBe(30);
    expect(drishtiValue(150)).toBe(0);
    expect(drishtiValue(180)).toBe(60);
    expect(drishtiValue(240)).toBe(30);
    expect(drishtiValue(300)).toBe(0);
    expect(drishtiValue(-180)).toBe(60); // angles wrap round
  });

  it("special aspects of Mars, Jupiter and Saturn are full", () => {
    expect(drishtiValue(90, "Mars")).toBe(60); // 4th
    expect(drishtiValue(210, "Mars")).toBe(60); // 8th
    expect(drishtiValue(120, "Jupiter")).toBe(60); // 5th
    expect(drishtiValue(240, "Jupiter")).toBe(60); // 9th
    expect(drishtiValue(60, "Saturn")).toBe(60); // 3rd
    expect(drishtiValue(270, "Saturn")).toBe(60); // 10th
    expect(drishtiValue(90, "Sun")).toBe(45); // no special aspect
  });
});

describe("Midheaven", () => {
  it("matches the geometry at simple points", () => {
    expect(midheavenFromRamc(0, 23.44)).toBeCloseTo(0, 9);
    expect(midheavenFromRamc(90, 23.44)).toBeCloseTo(90, 9);
    expect(midheavenFromRamc(180, 23.44)).toBeCloseTo(180, 9);
    expect(midheavenFromRamc(270, 23.44)).toBeCloseTo(270, 9);
  });

  it("is roughly a quarter-circle before the Lagna", () => {
    const time = MakeTime(birthUtc);
    const asc = ascendantSidereal(time, bikaner.lat, bikaner.lon);
    const mc = midheavenSidereal(time, bikaner.lon);
    const gap = (asc - mc + 360) % 360;
    expect(gap).toBeGreaterThan(60);
    expect(gap).toBeLessThan(120);
  });
});

describe("fixed tables", () => {
  it("natural strengths run from the Sun (60) down to Saturn (8.57)", () => {
    expect(NAISARGIKA.Sun).toBe(60);
    expect(NAISARGIKA.Saturn).toBeCloseTo(60 / 7, 2);
    const order = [...PLANETS_7].sort((a, b) => NAISARGIKA[b] - NAISARGIKA[a]);
    expect(order).toEqual(["Sun", "Moon", "Venus", "Jupiter", "Mercury", "Mars", "Saturn"]);
  });

  it("exaltation points and required strengths", () => {
    expect(EXALTATION_POINT).toEqual({ Sun: 10, Moon: 33, Mars: 298, Mercury: 165, Jupiter: 95, Venus: 357, Saturn: 200 });
    expect(REQUIRED).toEqual({ Sun: 390, Moon: 360, Mars: 300, Mercury: 420, Jupiter: 390, Venus: 330, Saturn: 300 });
  });
});

describe("Shadbala of the Bikaner chart", () => {
  it("reads the birth moment correctly: Thursday night, first third, Mars hora", () => {
    expect(result.facts.dayBirth).toBe(false);
    expect(result.facts.third).toBe(1);
    expect(result.facts.weekdayLord).toBe("Jupiter");
    // About 15.7 hours after sunrise: the 16th hora of a Thursday. Counting Jupiter, Mars, Sun, Venus,
    // Mercury, Moon, Saturn round twice and on, the 16th is Mars.
    expect(result.facts.horaLord).toBe("Mars");
  });

  it("gives the time-lord strengths to the right planets", () => {
    expect(of("Jupiter").parts.vara).toBe(45);
    expect(of("Mars").parts.hora).toBe(60);
    expect(of("Moon").parts.tribhaga).toBe(60); // first third of the night
    expect(of("Jupiter").parts.tribhaga).toBe(60); // Jupiter always
    expect(of("Sun").parts.tribhaga).toBe(0);
    expect(PLANETS_7.filter((p) => of(p).parts.vara > 0)).toEqual(["Jupiter"]);
    expect(PLANETS_7.filter((p) => of(p).parts.hora > 0)).toEqual(["Mars"]);
  });

  it("night birth: the Moon, Mars and Saturn have more day/night strength than the Sun, Jupiter and Venus", () => {
    expect(of("Mercury").parts.natonnata).toBe(60);
    expect(of("Moon").parts.natonnata).toBeGreaterThan(30);
    expect(of("Sun").parts.natonnata).toBeLessThan(30);
    expect(of("Moon").parts.natonnata + of("Sun").parts.natonnata).toBeCloseTo(60, 6);
  });

  it("Paksha: benefics and malefics add up to 60, and the Moon is doubled", () => {
    expect(of("Jupiter").parts.paksha + of("Saturn").parts.paksha).toBeCloseTo(60, 9);
    expect(of("Moon").parts.paksha).toBeCloseTo(of("Jupiter").parts.paksha * 2, 9);
    expect(of("Jupiter").parts.paksha).toBeCloseTo(result.facts.moonPhaseAngle / 3, 9);
  });

  it("position strengths worked by hand", () => {
    // Lagna Scorpio. Venus in Aquarius = 4th house (kendra, 60). Sun in Pisces = 5th (30). Moon in Gemini = 8th (30).
    expect(of("Venus").parts.kendradi).toBe(60);
    expect(of("Sun").parts.kendradi).toBe(30);
    expect(of("Moon").parts.kendradi).toBe(30);
    // Mars at 28°23′ Pisces: about 0.4° past its debilitation-opposite... it is 89.6° from 28° Cancer.
    const mars = chart.grahas.find((g) => g.id === "Mars")!.lon;
    const fromDebilitation = Math.abs(((mars - 118 + 540) % 360) - 180);
    expect(of("Mars").parts.uchcha).toBeCloseTo(fromDebilitation / 3, 9);
    // Drekkana: the Sun (male) at 18°53′ is in the second decanate: 0. Saturn (neuter) at 28° is in the third: 0.
    expect(of("Sun").parts.drekkana).toBe(0);
    expect(of("Saturn").parts.drekkana).toBe(0);
    // Moon (female) at 4°43′ Gemini is in the first decanate: 0. Mercury (neuter) at 25° is in the third: 0.
    expect(of("Moon").parts.drekkana).toBe(0);
  });

  it("every part is inside its limits and the totals add up", () => {
    for (const p of result.planets) {
      const sumOfParts = Object.values(p.parts).reduce((a, b) => a + b, 0);
      expect(p.total, p.planet).toBeCloseTo(sumOfParts, 9);
      expect(p.total).toBeCloseTo(p.sthana + p.dig + p.kala + p.cheshta + p.naisargika + p.drik, 9);
      expect(p.rupas).toBeCloseTo(p.total / 60, 9);
      expect(p.ratio).toBeCloseTo(p.total / REQUIRED[p.planet], 9);
      for (const key of ["uchcha", "dig", "cheshta", "natonnata", "hora", "tribhaga"]) {
        expect(p.parts[key], `${p.planet} ${key}`).toBeGreaterThanOrEqual(0);
        expect(p.parts[key], `${p.planet} ${key}`).toBeLessThanOrEqual(60 + 1e-9);
      }
      expect(p.parts.saptavargaja).toBeGreaterThanOrEqual(7 * 1.875);
      expect(p.parts.saptavargaja).toBeLessThanOrEqual(45 + 6 * 30);
      expect(Math.abs(p.parts.drik)).toBeLessThanOrEqual(90);
      expect(p.ishta).toBeGreaterThanOrEqual(0);
      expect(p.ishta).toBeLessThanOrEqual(60);
      expect(p.kashta).toBeGreaterThanOrEqual(0);
      expect(p.kashta).toBeLessThanOrEqual(60);
      // Totals of a real chart fall in a sensible band (a few rupas to about ten).
      expect(p.rupas).toBeGreaterThan(3);
      expect(p.rupas).toBeLessThan(11);
    }
  });

  it("the breakdown table lists every part that is computed", () => {
    const keys = SHADBALA_ROWS.map((row) => row[0]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of Object.keys(of("Sun").parts)) expect(keys).toContain(key);
    expect(of("Sun").parts.abda).toBe(0);
    expect(of("Sun").parts.masa).toBe(0);
  });

  it("the Sun and Moon borrow their Cheshta Bala", () => {
    expect(of("Sun").parts.cheshta).toBeCloseTo(of("Sun").parts.ayana / 2, 9);
    expect(of("Moon").parts.cheshta).toBeCloseTo(of("Moon").parts.paksha / 2, 9);
  });
});
