import { describe, expect, it } from "vitest";
import { chartFromLongitudes, DEFAULT_SETTINGS, type RawPosition } from "../src/astro/chart";
import { GRAHAS, type GrahaId } from "../src/astro/constants";
import type { DashaPeriod } from "../src/astro/dasha";
import { nearbyEvents, stackingScores, type NearbyEvents } from "../src/astro/stacking";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

// Fixture A: Aries Lagna. Lords: 1 Mars (Sg), 2 Venus (Le), 3 Mercury (Li), 4 Moon (Li), 5 Sun (Li),
// 6 Mercury, 7 Venus, 8 Mars, 9 Jupiter (Le), 10 Saturn (Pi), 11 Saturn, 12 Jupiter.
const natal = chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A);
const NONE: NearbyEvents = { ingresses: [], stations: [], eclipses: [] };

/** Transit chart with every planet in Gemini (a quiet sign for this chart) unless placed elsewhere. */
function transitWith(places: Partial<Record<GrahaId, [number, number]>>, sun: [number, number] = [2, 20]) {
  const raw = {} as Record<GrahaId, RawPosition>;
  for (const id of GRAHAS) {
    const [sign, deg] = places[id] ?? (id === "Sun" ? sun : [2, 5]);
    raw[id] = { lon: sign * 30 + deg, retrograde: false };
  }
  return chartFromLongitudes(FIXTURE_A_ASC, raw);
}

const period = (lord: GrahaId, level: number): DashaPeriod => ({ lord, start: 0, end: 1, level });
const score = (house: number, list: ReturnType<typeof stackingScores>) => list.find((h) => h.house === house)!;
const run = (transit: ReturnType<typeof transitWith>, dasha: DashaPeriod[] = [], nearby = NONE) =>
  stackingScores({ natal, transit, dasha, nearby, utcOffsetMinutes: 330 });

describe("stacking score", () => {
  it("returns all 12 houses with their sign lord, highest score first", () => {
    const list = run(transitWith({}));
    expect(list).toHaveLength(12);
    expect(score(1, list).lord).toBe("Mars");
    expect(score(10, list).lord).toBe("Saturn");
    for (let i = 1; i < list.length; i++) expect(list[i - 1].score).toBeGreaterThanOrEqual(list[i].score);
    for (const h of list) expect(h.score).toBe(h.factors.length);
  });

  it("dasha lord ruling or occupying a house counts, with its transit from the Moon", () => {
    // Saturn Mahadasha: Saturn rules the 10th and 11th and sits in the 12th (Pisces).
    const list = run(transitWith({ Saturn: [8, 10] }), [period("Saturn", 1)]); // transit Saturn in Sg = 3rd from Moon
    expect(score(10, list).factors).toContain("Mahadasha lord Saturn rules this house");
    expect(score(11, list).factors).toContain("Mahadasha lord Saturn rules this house");
    expect(score(12, list).factors).toContain("Mahadasha lord Saturn occupies this house");
    expect(score(10, list).factors).toContain("Saturn (dasha lord) transits the 3rd from the Moon: good");
    expect(score(2, list).factors.join(" ")).not.toMatch(/dasha lord/);
  });

  it("Ketu rules no sign, so a Ketu dasha only counts where Ketu sits", () => {
    const list = run(transitWith({}), [period("Ketu", 1), period("Mercury", 2)]);
    const ketuHouses = list.filter((h) => h.factors.some((f) => f.startsWith("Mahadasha lord Ketu"))).map((h) => h.house);
    expect(ketuHouses).toEqual([7]); // natal Ketu in Libra
    // Mercury (Antardasha) rules the 3rd and 6th and occupies the 7th.
    expect(score(3, list).factors).toContain("Antardasha lord Mercury rules this house");
    expect(score(7, list).factors).toContain("Antardasha lord Mercury occupies this house");
  });

  it("slow planet over the house lord", () => {
    // Transit Saturn in Sagittarius, where natal Mars (lord of the 1st and 8th) sits.
    const list = run(transitWith({ Saturn: [8, 15] }));
    expect(score(1, list).factors.join(" ")).toMatch(/Transit Saturn is over the house lord Mars in Sagittarius/);
    expect(score(8, list).factors.join(" ")).toMatch(/Transit Saturn is over the house lord Mars/);
  });

  it("special aspects on the house lord", () => {
    // Transit Saturn in Pisces: its 10th aspect falls on Sagittarius (natal Mars).
    const list = run(transitWith({ Saturn: [11, 14] }));
    expect(score(1, list).factors).toContain("Transit Saturn aspects the house lord Mars by its 10th aspect");
    // Transit Jupiter in Aries: 5th aspect on Leo (natal Venus and Jupiter), 9th on Sagittarius (Mars).
    const j = run(transitWith({ Jupiter: [0, 5] }));
    expect(score(2, j).factors).toContain("Transit Jupiter aspects the house lord Venus by its 5th aspect");
    expect(score(1, j).factors).toContain("Transit Jupiter aspects the house lord Mars by its 9th aspect");
  });

  it("malefics together in a house", () => {
    const list = run(transitWith({ Saturn: [9, 5], Rahu: [9, 20], Ketu: [3, 20] })); // Capricorn = 10th
    expect(score(10, list).factors).toContain("Malefics together in this house: Saturn + Rahu");
  });

  it("Mars debilitated or combust in the house", () => {
    const debilitated = run(transitWith({ Mars: [3, 10] })); // Cancer = 4th house
    expect(score(4, debilitated).factors).toContain("Transit Mars is debilitated in this house");
    const combust = run(transitWith({ Mars: [6, 10] }, [6, 12])); // Mars 2° from the Sun in Libra = 7th
    expect(score(7, combust).factors).toContain("Transit Mars is combust in this house");
  });

  it("double transit of Jupiter and Saturn", () => {
    // Jupiter in Leo (5th house) and Saturn in Aquarius: Saturn's 7th aspect falls on Leo.
    const list = run(transitWith({ Jupiter: [4, 5], Saturn: [10, 5] }));
    expect(score(5, list).factors).toContain("Double transit (modern rule): Jupiter is in it and Saturn aspects it (7th)");
  });

  it("nearby ingresses, stations and eclipses are attached to the right house", () => {
    const at = Date.UTC(2026, 10, 15);
    const nearby: NearbyEvents = {
      ingresses: [{ id: "Rahu", sign: 9, time: Date.UTC(2026, 11, 5) }], // Capricorn = 10th
      stations: [{ id: "Jupiter", sign: 4, time: Date.UTC(2026, 11, 13), turns: "retrograde" }], // Leo = 5th
      eclipses: [{ solar: true, lon: 11 * 30 + 14.8, time: at }], // 14°48′ Pisces: 1°24′ from natal Saturn
    };
    const list = run(transitWith({}), [], nearby);
    expect(score(10, list).factors).toContain("Rahu enters this house on 5 Dec 2026");
    expect(score(5, list).factors).toContain("Jupiter turns retrograde in this house on 13 Dec 2026");
    // Saturn is lord of the 10th and 11th.
    expect(score(10, list).factors.join(" ")).toMatch(/Solar eclipse on 15 Nov 2026 within 01°2\d′ of the house lord Saturn/);
    expect(score(11, list).factors.join(" ")).toMatch(/Solar eclipse/);
    expect(score(1, list).factors.join(" ")).not.toMatch(/eclipse/);
  });
});

describe("nearby events from the real sky", () => {
  it("around 15 Nov 2026: Rahu/Ketu change sign on 5 Dec and Jupiter turns retrograde on 13 Dec", () => {
    const near = nearbyEvents(Date.UTC(2026, 10, 15), DEFAULT_SETTINGS);
    const day = (ms: number) => new Date(ms + 330 * 60000).toISOString().slice(0, 10);
    expect(near.ingresses.map((e) => `${e.id} ${e.sign} ${day(e.time)}`)).toEqual(
      expect.arrayContaining(["Rahu 9 2026-12-05", "Ketu 3 2026-12-05"]),
    );
    const jupiter = near.stations.find((s) => s.id === "Jupiter")!;
    expect(jupiter.turns).toBe("retrograde");
    expect(Math.abs(Date.parse(day(jupiter.time)) - Date.parse("2026-12-13"))).toBeLessThanOrEqual(86400000);
  });

  it("finds the 29 Mar 2025 solar eclipse in mid-Pisces", () => {
    const near = nearbyEvents(Date.UTC(2025, 2, 20), DEFAULT_SETTINGS);
    const solar = near.eclipses.find((e) => e.solar)!;
    expect(Math.floor(solar.lon / 30)).toBe(11);
    expect(solar.lon % 30).toBeGreaterThan(12);
    expect(solar.lon % 30).toBeLessThan(17);
  });
});
