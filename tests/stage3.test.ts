import { describe, expect, it } from "vitest";
import { MakeTime } from "astronomy-engine";
import { chartFromLongitudes, DEFAULT_SETTINGS, grahaLongitudes, type RawPosition } from "../src/astro/chart";
import { GOCHARA_GOOD_HOUSES, GRAHAS, VEDHA_PAIRS, type GrahaId } from "../src/astro/constants";
import { gochara, taraBala } from "../src/astro/gochara";
import { stepTime } from "../src/astro/time";
import { analyseTransit, aspectHouses, DEFAULT_TRANSIT_OPTIONS } from "../src/astro/transit";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

const natal = chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A); // Aries Lagna, Moon in Libra (Swati)

/** A transit chart with every planet parked in Capricorn except the ones given (sign index, degree). */
function transitWith(places: Partial<Record<GrahaId, [number, number]>>): ReturnType<typeof chartFromLongitudes> {
  const raw = {} as Record<GrahaId, RawPosition>;
  for (const id of GRAHAS) {
    const [sign, deg] = places[id] ?? [9, 1];
    raw[id] = { lon: sign * 30 + deg, retrograde: false };
  }
  return chartFromLongitudes(FIXTURE_A_ASC, raw);
}

const houses = (over: Partial<Record<GrahaId, number>>): Record<GrahaId, number> => ({
  Sun: 1, Moon: 1, Mars: 1, Mercury: 1, Jupiter: 1, Venus: 1, Saturn: 1, Rahu: 1, Ketu: 1, ...over,
});

describe("gochara tables", () => {
  it("every vedha pair starts from a good house, and every good house has a pair", () => {
    for (const id of GRAHAS) {
      expect(VEDHA_PAIRS[id].map(([good]) => good).sort((a, b) => a - b)).toEqual([...GOCHARA_GOOD_HOUSES[id]]);
    }
  });

  it("matches the spec for Jupiter and Saturn", () => {
    expect(GOCHARA_GOOD_HOUSES.Jupiter).toEqual([2, 5, 7, 9, 11]);
    expect(GOCHARA_GOOD_HOUSES.Saturn).toEqual([3, 6, 11]);
    expect(VEDHA_PAIRS.Jupiter).toEqual([[2, 12], [5, 4], [7, 3], [9, 10], [11, 8]]);
  });
});

describe("gochara + vedha", () => {
  it("good house with nothing in the vedha house", () => {
    const r = gochara("Jupiter", houses({ Jupiter: 5, Mars: 9 }));
    expect(r).toEqual({ good: true, vedhaHouse: 4, blockedBy: [] });
  });

  it("good house blocked by a planet in the vedha house", () => {
    const r = gochara("Jupiter", houses({ Jupiter: 5, Mars: 4, Venus: 4 }));
    expect(r.good).toBe(true);
    expect(r.blockedBy).toEqual(["Mars", "Venus"]);
  });

  it("bad house", () => {
    expect(gochara("Saturn", houses({ Saturn: 8 }))).toEqual({ good: false, vedhaHouse: null, blockedBy: [] });
  });

  it("no vedha between Sun and Saturn, or Moon and Mercury", () => {
    // Sun in the 3rd is blocked from the 9th - but not by Saturn.
    expect(gochara("Sun", houses({ Sun: 3, Saturn: 9 })).blockedBy).toEqual([]);
    expect(gochara("Sun", houses({ Sun: 3, Mars: 9 })).blockedBy).toEqual(["Mars"]);
    // Saturn in the 3rd is blocked from the 12th - but not by the Sun.
    expect(gochara("Saturn", houses({ Saturn: 3, Sun: 12 })).blockedBy).toEqual([]);
    // Moon in the 7th is blocked from the 2nd - but not by Mercury.
    expect(gochara("Moon", houses({ Moon: 7, Mercury: 2 })).blockedBy).toEqual([]);
    expect(gochara("Mercury", houses({ Mercury: 2, Moon: 5 })).blockedBy).toEqual([]);
  });

  it("Rahu and Ketu do not block each other", () => {
    expect(gochara("Ketu", houses({ Ketu: 11, Rahu: 5 })).blockedBy).toEqual([]);
    expect(gochara("Rahu", houses({ Rahu: 11, Ketu: 5 })).blockedBy).toEqual([]);
  });

  it("Rahu and Ketu follow Saturn", () => {
    expect(gochara("Rahu", houses({ Rahu: 11, Jupiter: 5 }))).toEqual({ good: true, vedhaHouse: 5, blockedBy: ["Jupiter"] });
    expect(gochara("Ketu", houses({ Ketu: 4 })).good).toBe(false);
  });
});

describe("Tara Bala", () => {
  it("counts from the birth star, both stars included", () => {
    expect(taraBala(14, 14)).toEqual({ count: 1, tara: 1, name: "Janma" }); // Swati -> Swati
    expect(taraBala(14, 15)).toMatchObject({ count: 2, name: "Sampat" });
    expect(taraBala(14, 22)).toMatchObject({ count: 9, name: "Param Mitra" });
    expect(taraBala(14, 23)).toMatchObject({ count: 10, name: "Janma" });
    expect(taraBala(14, 13)).toMatchObject({ count: 27, name: "Param Mitra" }); // wraps round
    expect(taraBala(14, 20)).toMatchObject({ count: 7, name: "Naidhana" });
  });
});

describe("aspects", () => {
  it("special aspects and the Rahu/Ketu setting", () => {
    expect(aspectHouses("Mars", "5-7-9")).toEqual([4, 7, 8]);
    expect(aspectHouses("Jupiter", "5-7-9")).toEqual([5, 7, 9]);
    expect(aspectHouses("Saturn", "5-7-9")).toEqual([3, 7, 10]);
    expect(aspectHouses("Venus", "5-7-9")).toEqual([7]);
    expect(aspectHouses("Rahu", "5-7-9")).toEqual([5, 7, 9]);
    expect(aspectHouses("Ketu", "7")).toEqual([7]);
    expect(aspectHouses("Rahu", "none")).toEqual([]);
  });

  it("transit Saturn in Pisces repeats the natal 10th aspect on Mars (the spec's example)", () => {
    const { rows } = analyseTransit(natal, transitWith({ Saturn: [11, 14] }));
    const saturn = rows.find((r) => r.transit.id === "Saturn")!;
    expect(saturn.aspects).toContainEqual({ natal: "Mars", aspect: 10, repeatsNatal: true });
  });

  it("transit Saturn from another sign can repeat it by a different aspect", () => {
    // Saturn in Gemini aspects Sagittarius (Mars) by the 7th; natal Saturn aspects Mars too.
    const { rows } = analyseTransit(natal, transitWith({ Saturn: [2, 5] }));
    const saturn = rows.find((r) => r.transit.id === "Saturn")!;
    expect(saturn.aspects).toContainEqual({ natal: "Mars", aspect: 7, repeatsNatal: true });
    // It also aspects Leo (3rd) where Jupiter and Venus sit; natal Saturn does not aspect Leo.
    expect(saturn.aspects).toContainEqual({ natal: "Jupiter", aspect: 3, repeatsNatal: false });
  });

  it("the Rahu/Ketu setting changes their aspects", () => {
    // Rahu in Gemini: 5th = Libra (Sun, Moon, Mercury, Ketu), 7th = Sagittarius (Mars).
    const on = analyseTransit(natal, transitWith({ Rahu: [2, 5] }));
    expect(on.rows.find((r) => r.transit.id === "Rahu")!.aspects.map((a) => a.natal)).toEqual(
      ["Sun", "Moon", "Mars", "Mercury", "Ketu"],
    );
    const off = analyseTransit(natal, transitWith({ Rahu: [2, 5] }), { ...DEFAULT_TRANSIT_OPTIONS, nodeAspects: "none" });
    expect(off.rows.find((r) => r.transit.id === "Rahu")!.aspects).toEqual([]);
  });
});

describe("transit rows", () => {
  it("houses from Lagna and from the natal Moon", () => {
    const { rows } = analyseTransit(natal, transitWith({ Jupiter: [4, 2] })); // Leo
    const jupiter = rows.find((r) => r.transit.id === "Jupiter")!;
    expect(jupiter.houseFromLagna).toBe(5); // Leo from Aries
    expect(jupiter.houseFromMoon).toBe(11); // Leo from Libra
    expect(jupiter.gochara.good).toBe(true);
  });

  it("conjunctions use the orb, and include the Lagna", () => {
    // Natal Saturn 13°23′54″ Pisces; natal Lagna 9°23′21″ Aries.
    const t = transitWith({ Saturn: [11, 14], Mars: [0, 8], Venus: [11, 18] });
    const { rows } = analyseTransit(natal, t);
    const by = (id: GrahaId) => rows.find((r) => r.transit.id === id)!.conjunctions;
    expect(by("Saturn").map((c) => c.point)).toEqual(["Saturn"]);
    expect(by("Saturn")[0].orb).toBeCloseTo(14 - (13 + 23 / 60 + 54 / 3600), 6);
    expect(by("Mars").map((c) => c.point)).toEqual(["Lagna"]);
    expect(by("Venus")).toEqual([]); // 4.6° away: outside the 3° orb
    const wide = analyseTransit(natal, t, { ...DEFAULT_TRANSIT_OPTIONS, conjunctionOrb: 5 });
    expect(wide.rows.find((r) => r.transit.id === "Venus")!.conjunctions.map((c) => c.point)).toEqual(["Saturn"]);
  });
});

describe("status badges (natal Moon in Libra)", () => {
  const labels = (places: Partial<Record<GrahaId, [number, number]>>) =>
    analyseTransit(natal, transitWith({ Jupiter: [0, 1], ...places })).badges.map((b) => b.label);

  it("Sade Sati phases", () => {
    expect(labels({ Saturn: [5, 10] })).toEqual(["Sade Sati · 1st phase"]); // Virgo
    expect(labels({ Saturn: [6, 10] })).toEqual(["Sade Sati · 2nd phase"]); // Libra
    expect(labels({ Saturn: [7, 10] })).toEqual(["Sade Sati · 3rd phase"]); // Scorpio
  });

  it("Ashtama and Kantaka Shani", () => {
    expect(labels({ Saturn: [1, 10] })).toEqual(["Ashtama Shani"]); // Taurus = 8th
    expect(labels({ Saturn: [9, 10] })).toEqual(["Kantaka Shani"]); // Capricorn = 4th
    expect(labels({ Saturn: [0, 10] })).toEqual(["Kantaka Shani"]); // Aries = 7th
    expect(labels({ Saturn: [3, 10] })).toEqual(["Kantaka Shani"]); // Cancer = 10th
  });

  it("returns", () => {
    expect(labels({ Saturn: [11, 2] })).toEqual(["Saturn return"]); // Pisces, far from the degree
    const near = analyseTransit(natal, transitWith({ Saturn: [11, 14], Jupiter: [4, 20] })).badges;
    expect(near.map((b) => b.label)).toEqual(["Saturn return", "Jupiter return"]);
    expect(near[0].detail).toMatch(/within 0\.6°/);
    expect(near[1].detail).toBe("in its natal sign");
  });

  it("real sky on 2026-11-15: Saturn in Pisces and Jupiter in Leo are both returns for this chart", () => {
    const raw = grahaLongitudes(MakeTime(new Date(Date.UTC(2026, 10, 15, 12))), DEFAULT_SETTINGS);
    const real = analyseTransit(natal, chartFromLongitudes(FIXTURE_A_ASC, raw));
    expect(real.badges.map((b) => b.label)).toEqual(["Saturn return", "Jupiter return"]);
    expect(real.rows).toHaveLength(9);
  });
});

describe("time steps", () => {
  const at = (iso: string) => new Date(iso);

  it("hours, days and weeks", () => {
    expect(stepTime(at("2026-11-15T12:00:00Z"), "hour", -1, 330).toISOString()).toBe("2026-11-15T11:00:00.000Z");
    expect(stepTime(at("2026-11-15T12:00:00Z"), "day", 1, 330).toISOString()).toBe("2026-11-16T12:00:00.000Z");
    expect(stepTime(at("2026-11-15T12:00:00Z"), "week", -1, 330).toISOString()).toBe("2026-11-08T12:00:00.000Z");
  });

  it("months and years keep the local day and time", () => {
    // 2026-01-31 23:00 IST = 17:30 UTC. One month later = 28 Feb 23:00 IST.
    expect(stepTime(at("2026-01-31T17:30:00Z"), "month", 1, 330).toISOString()).toBe("2026-02-28T17:30:00.000Z");
    expect(stepTime(at("2024-02-29T06:00:00Z"), "year", 1, 0).toISOString()).toBe("2025-02-28T06:00:00.000Z");
    expect(stepTime(at("2026-01-15T06:00:00Z"), "month", -1, 0).toISOString()).toBe("2025-12-15T06:00:00.000Z");
    // 00:30 IST on 1 March is still 28 Feb in UTC; the local date is what counts.
    expect(stepTime(at("2026-02-28T19:00:00Z"), "month", 1, 330).toISOString()).toBe("2026-03-31T19:00:00.000Z");
  });

  it("stays inside 1800-2100", () => {
    expect(stepTime(at("2100-06-01T00:00:00Z"), "year", 1, 0).getUTCFullYear()).toBe(2100);
    expect(stepTime(at("1800-06-01T00:00:00Z"), "year", -1, 0).getUTCFullYear()).toBe(1800);
  });
});
