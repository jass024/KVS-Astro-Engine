import { describe, expect, it } from "vitest";
import { chartFromLongitudes, computeChart, DEFAULT_SETTINGS } from "../src/astro/chart";
import { CITIES, findCity } from "../src/astro/cities";
import { SIGNS } from "../src/astro/constants";
import { outerPlanets } from "../src/astro/outer";
import { localToUtc } from "../src/astro/time";
import { parseBirthDetails } from "../src/ui/pasteDetails";
import { renderPlanetCards } from "../src/ui/planetCards";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

const cityNames = CITIES.map((c) => c.name);
const parse = (text: string) => parseBirthDetails(text, cityNames);

describe("outer planets (optional, shown greyed)", () => {
  // 1 January 2000: Uranus about 14° Aquarius, Neptune about 3° Aquarius, Pluto about 11° Sagittarius (tropical).
  // With the Lahiri ayanamsa of about 23°51′ these are Capricorn, Capricorn and Scorpio.
  const outer = outerPlanets(new Date(Date.UTC(2000, 0, 1, 12)), 0, DEFAULT_SETTINGS);
  const of = (id: string) => outer.find((o) => o.id === id)!;

  it("are in the right signs", () => {
    expect(SIGNS[of("Uranus").sign]).toBe("Capricorn");
    expect(SIGNS[of("Neptune").sign]).toBe("Capricorn");
    expect(SIGNS[of("Pluto").sign]).toBe("Scorpio");
    expect(of("Uranus").deg).toBeGreaterThan(19);
    expect(of("Uranus").deg).toBeLessThan(23);
  });

  it("move slowly and count houses from the given Lagna", () => {
    for (const o of outer) expect(Math.abs(o.speed)).toBeLessThan(0.07);
    expect(of("Pluto").house).toBe(8); // Scorpio from an Aries Lagna
    expect(outerPlanets(new Date(Date.UTC(2000, 0, 1, 12)), 7, DEFAULT_SETTINGS).find((o) => o.id === "Pluto")!.house).toBe(1);
  });
});

describe("paste details", () => {
  it("reads an Indian-style line", () => {
    const p = parse("Name: Ravi Sharma\nDOB: 02/04/1998  TOB: 10:06 PM  POB: Bikaner, Rajasthan");
    expect(p.name).toBe("Ravi Sharma");
    expect(p.date).toBe("1998-04-02");
    expect(p.time).toBe("22:06");
    expect(p.city).toBe("Bikaner");
    expect(p.notes.join(" ")).toMatch(/day\/month\/year/);
  });

  it("reads written dates in either order", () => {
    expect(parse("Born 2nd April 1998 at 22:06 in Jaipur").date).toBe("1998-04-02");
    expect(parse("April 2, 1998, 6:15 am").date).toBe("1998-04-02");
    expect(parse("April 2, 1998, 6:15 am").time).toBe("06:15");
    expect(parse("1998-04-02 22:06:30").time).toBe("22:06:30");
    expect(parse("12 Sept 1985").date).toBe("1985-09-12");
  });

  it("uses month/day only when the day cannot be a month", () => {
    const p = parse("04/25/1990 08:00");
    expect(p.date).toBe("1990-04-25");
    expect(p.notes.join(" ")).toMatch(/month\/day\/year/);
    expect(parse("31/02/1990").date).toBeUndefined(); // no 31st of February
  });

  it("reads 12 am and 12 pm correctly, and dotted times only with am/pm or 'time'", () => {
    expect(parse("01/01/2000 12:05 am").time).toBe("00:05");
    expect(parse("01/01/2000 12:05 pm").time).toBe("12:05");
    expect(parse("01/01/2000 10.30 pm").time).toBe("22:30");
    expect(parse("Time: 22.06").time).toBe("22:06");
    expect(parse("Latitude 28.01").time).toBeUndefined();
  });

  it("reads coordinates in atlas, degree and decimal forms", () => {
    const atlas = parse("Bikaner 28N01 73E22");
    expect(atlas.latitude).toBeCloseTo(28 + 1 / 60, 6);
    expect(atlas.longitude).toBeCloseTo(73 + 22 / 60, 6);
    const degrees = parse("28°01'N 73°22'30\"E");
    expect(degrees.latitude).toBeCloseTo(28 + 1 / 60, 6);
    expect(degrees.longitude).toBeCloseTo(73 + 22.5 / 60, 6);
    const west = parse("40.7128 N, 74.006 W");
    expect(west.latitude).toBeCloseTo(40.7128, 6);
    expect(west.longitude).toBeCloseTo(-74.006, 6);
    const labelled = parse("Latitude: 28.0167 Longitude: 73.375");
    expect(labelled.latitude).toBeCloseTo(28.0167, 6);
    expect(labelled.longitude).toBeCloseTo(73.375, 6);
    expect(labelled.time).toBeUndefined();
  });

  it("reads the UTC offset, and IST", () => {
    expect(parse("UTC+5:30").offset).toBe("+05:30");
    expect(parse("GMT -08:00").offset).toBe("-08:00");
    expect(parse("22:06 IST").offset).toBe("+05:30");
    expect(parse("22:06 IST").time).toBe("22:06");
    expect(parse("born 10:00 UTC+05:45 Kathmandu").time).toBe("10:00");
  });

  it("prefers the longest city name and keeps an unknown place as text", () => {
    expect(parse("Born in New Delhi").city).toBe("New Delhi");
    const unknown = parse("Place of birth: Nokha\n02/04/1998");
    expect(unknown.city).toBeUndefined();
    expect(unknown.placeText).toBe("Nokha");
  });

  it("finds nothing in unrelated text", () => {
    const p = parse("hello there");
    expect([p.date, p.time, p.city, p.latitude, p.longitude, p.offset]).toEqual([undefined, undefined, undefined, undefined, undefined, undefined]);
  });
});

describe("planet cards", () => {
  const natal = chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A);
  const html = renderPlanetCards(natal, { karakaOf: new Map([["Venus", "AK"], ["Moon", "AmK"]]), nodeType: "mean", outer: null });
  const cards = html.split("<article").slice(1);

  it("one card for the Ascendant and one per graha, from the chart data", () => {
    expect(cards).toHaveLength(10);
    expect(cards[0]).toMatch(/Ascendant/);
    expect(cards[0]).toMatch(/09°23′ <span class="pc-sign">Aries<\/span>/);
    expect(cards[0]).toMatch(/Lord Mars <span class="pc-dim">in the 9th<\/span>/);
  });

  it("shows status from the data: debilitated Sun, combust and retrograde Mercury, karakas", () => {
    const card = (name: string) => cards.find((c) => c.includes(`>${name}</span>`))!;
    expect(card("Sun")).toMatch(/pc-bad[^>]*>Debil\./);
    expect(card("Mercury")).toMatch(/>R</);
    expect(card("Mercury")).toMatch(/>C</);
    expect(card("Venus")).toMatch(/pc-karaka[^>]*>AK</);
    expect(card("Moon")).toMatch(/pc-karaka[^>]*>AmK</);
    expect(card("Saturn")).toMatch(/U\. Bhadrapada 4/);
    expect(card("Rahu")).toMatch(/Mean node/);
    expect(card("Rahu")).not.toMatch(/>R</); // nodes are always retrograde; no badge for that
  });

  it("adds the outer planets, greyed, when they are given", () => {
    const utc = localToUtc({ year: 1998, month: 4, day: 2, hour: 22, minute: 6, utcOffsetMinutes: 330 });
    const city = findCity("Bikaner")!;
    const chart = computeChart(utc, city.lat, city.lon);
    const outer = outerPlanets(utc, chart.ascendant.sign, DEFAULT_SETTINGS);
    const withOuter = renderPlanetCards(chart, { karakaOf: new Map(), nodeType: "mean", outer });
    expect(withOuter.split("<article")).toHaveLength(14);
    expect(withOuter.match(/pcard-outer/g)).toHaveLength(3);
    expect(withOuter).toMatch(/\d\.\d\d°\/d</);
  });
});
