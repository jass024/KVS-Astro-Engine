import { describe, expect, it } from "vitest";
import { chartFromLongitudes, computeChart, DEFAULT_SETTINGS } from "../src/astro/chart";
import { findCity } from "../src/astro/cities";
import { AREAS, explain, type AreaId } from "../src/astro/explainer";
import { shadbala } from "../src/astro/shadbala";
import { localToUtc } from "../src/astro/time";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

// Fixture A: Aries Lagna. Sun, Moon, Mercury, Ketu in Libra (7th); Mars in Sagittarius (9th);
// Jupiter, Venus in Leo (5th); Saturn in Pisces (12th); Rahu in Aries (1st).
const natal = chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A);
const run = (area: AreaId) => explain(area, { chart: natal, shadbala: null, running: [] });
const texts = (area: AreaId, side: string) => run(area).factors.filter((f) => f.side === side).map((f) => f.text);

describe("reading explainer", () => {
  it("covers three areas, and every factor names its subject and its source", () => {
    expect(Object.keys(AREAS)).toEqual(["career", "marriage", "health"]);
    for (const area of Object.keys(AREAS) as AreaId[]) {
      const result = run(area);
      expect(result.factors.length).toBeGreaterThan(8);
      for (const f of result.factors) {
        expect(f.about.length).toBeGreaterThan(2);
        expect(f.text.length).toBeGreaterThan(8);
        expect(f.source.length).toBeGreaterThan(10);
        expect(["supporting", "opposing", "context"]).toContain(f.side);
      }
      // No verdict of any kind is produced: only indicators and factors.
      expect(Object.keys(result).sort()).toEqual(["area", "factors", "house", "houseSign", "indicators", "label"]);
    }
  });

  it("career: the 10th lord Saturn in the 12th is an opposing factor, with its source", () => {
    const career = run("career");
    expect(career.house).toBe(10);
    expect(career.houseSign).toBe(9); // Capricorn
    const f = career.factors.find((x) => x.text.startsWith("Saturn is in the 12th house"))!;
    expect(f.side).toBe("opposing");
    expect(f.about).toBe("10th lord Saturn");
    expect(f.source).toMatch(/bhava lords/);
    expect(texts("career", "context")).toContain("No planet occupies the house");
    // Mars in Sagittarius aspects Capricorn? No: Capricorn is the 2nd from it. Saturn in Pisces aspects it? 11th: no.
    // Jupiter in Leo: Capricorn is the 6th: no. So no aspect lines on the house except those that apply.
    expect(texts("career", "context").some((t) => t.startsWith("A10, the arudha of the 10th house, falls in Taurus"))).toBe(true);
  });

  it("career: karakas are read too, and the Sun is debilitated", () => {
    const opposing = texts("career", "opposing");
    expect(opposing).toContain("Sun is debilitated in Libra");
    expect(opposing).toContain("Mercury is combust (close to the Sun)");
    const supporting = texts("career", "supporting");
    expect(supporting).toContain("Jupiter is in the 5th house (Leo): a kendra or trikona");
    // The Amatyakaraka in the 7-karaka scheme is the Moon (Fixture A).
    expect(run("career").factors.some((f) => f.about === "Amatyakaraka Moon")).toBe(true);
  });

  it("marriage: malefics in the 7th oppose, benefics support, and the Upapada is read", () => {
    const supporting = texts("marriage", "supporting");
    const opposing = texts("marriage", "opposing");
    // Mercury is joined by the Sun and Ketu, so it counts as a malefic (Phaladeepika 2.27; decision of 22 Nov 2026).
    expect(opposing).toContain("Mercury, a natural malefic, occupies the house");
    expect(supporting).toContain("Moon, a natural benefic, occupies the house"); // the Moon is waxing (just past new)
    expect(opposing).toContain("Sun, a natural malefic, occupies the house");
    expect(opposing).toContain("Ketu, a natural malefic, occupies the house");
    // The 7th lord Venus with the 9th lord Jupiter in Leo is the raja yoga found earlier.
    expect(supporting.some((t) => t.startsWith("Raja Yoga (kendra and trikona lords): 7th lord Venus with 9th lord Jupiter"))).toBe(true);
    const context = texts("marriage", "context");
    expect(context).toContain("The Upapada falls in Capricorn; its lord is Saturn");
    expect(run("marriage").factors.some((f) => f.about === "Darakaraka Jupiter")).toBe(true);
  });

  it("health: Rahu in the Lagna opposes; the Lagna lord Mars in the 9th supports", () => {
    expect(texts("health", "opposing")).toContain("Rahu, a natural malefic, occupies the house");
    expect(texts("health", "supporting")).toContain("Mars is in the 9th house (Sagittarius): a kendra or trikona");
  });

  it("indicators are ranked by strength, strongest first", () => {
    const career = run("career");
    const names = career.indicators.map((i) => i.planet);
    expect(names).toEqual(expect.arrayContaining(["Saturn", "Sun", "Mercury", "Jupiter", "Moon"]));
    const scores = career.indicators.filter((i) => i.vimshopaka !== null).map((i) => i.vimshopaka!);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(career.indicators.find((i) => i.planet === "Saturn")!.roles).toContain("10th lord");
    for (const i of career.indicators) expect(i.shadbalaRatio).toBeNull(); // no birth place for the fixture
  });

  it("with a birth place, Shadbala joins the factors and the ranking; dasha lords are flagged", () => {
    const birthUtc = localToUtc({ year: 1998, month: 4, day: 2, hour: 22, minute: 6, utcOffsetMinutes: 330 });
    const city = findCity("Bikaner")!;
    const chart = computeChart(birthUtc, city.lat, city.lon);
    const sb = shadbala({ chart, birthUtc, latitude: city.lat, longitude: city.lon, settings: DEFAULT_SETTINGS });
    // Scorpio Lagna: the 10th is Leo, its lord the Sun.
    const result = explain("career", { chart, shadbala: sb, running: [{ lord: "Sun", start: 0, end: 1, level: 1 }] });
    expect(result.factors.some((f) => /^Shadbala of Sun is \d\.\d\d times its required strength$/.test(f.text))).toBe(true);
    const ratios = result.indicators.map((i) => i.shadbalaRatio!);
    expect(ratios).toEqual([...ratios].sort((a, b) => b - a));
    // The Sun is both the 10th lord and a karaka: its factors appear once, under the lord.
    expect(result.factors.some((f) => f.about === "Karaka Sun")).toBe(false);
    const seen = result.factors.map((f) => `${f.about}|${f.text}`);
    expect(new Set(seen).size).toBe(seen.length);
    const timing = result.factors.find((f) => f.about === "Timing")!;
    expect(timing.side).toBe("context");
    expect(timing.text).toMatch(/^Mahadasha lord Sun is an indicator here \(10th lord, karaka\)$/);
  });
});
