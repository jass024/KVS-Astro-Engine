// Phase 2 of the expanded Interpretation page (approved 22 Nov 2026): avasthas, Yoni and
// Nadi, natural significations, planetary war, and the Nakshatra analysis section.

import { describe, expect, it } from "vitest";
import { baladi, jagradadi, avasthasOf } from "../src/astro/avasthas";
import { chartFromLongitudes, computeChart, DEFAULT_SETTINGS } from "../src/astro/chart";
import { findCity } from "../src/astro/cities";
import { GRAHAS, NAKSHATRA_NADI, NAKSHATRA_YONI, NAKSHATRAS, PLANET_KARAKATVA, SIGNS, type GrahaId } from "../src/astro/constants";
import { mahadashas } from "../src/astro/dasha";
import { chartFacts } from "../src/astro/facts";
import type { Rich } from "../src/astro/interpretation";
import { shadbala } from "../src/astro/shadbala";
import { formatLocal, localToUtc } from "../src/astro/time";
import { planetaryWars } from "../src/astro/yuddha";
import { planetCapacity } from "../src/interpret/common";
import { nakshatraReport } from "../src/interpret/nakshatras";
import { planetProfile } from "../src/interpret/planets";
import { conjunctionReport } from "../src/interpret/relations";
import { strengthReport } from "../src/interpret/strengthReport";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

const text = (r: Rich) => r.map((p) => (typeof p === "string" ? p : p.b)).join("");
const sign = (name: string) => SIGNS.indexOf(name as never);
const star = (name: string) => NAKSHATRAS.indexOf(name as never);

const utc = localToUtc({ year: 1998, month: 4, day: 2, hour: 22, minute: 6, utcOffsetMinutes: 330 });
const bikaner = findCity("bikaner")!;
const bChart = computeChart(utc, bikaner.lat, bikaner.lon);
const bShadbala = shadbala({ chart: bChart, birthUtc: utc, latitude: bikaner.lat, longitude: bikaner.lon, settings: DEFAULT_SETTINGS });
const bMahas = mahadashas(bChart.grahas.find((g) => g.id === "Moon")!.lon, utc.getTime(), 365.25636);
const facts = (warRule: "latitude" | "brightness" | "none" = "latitude", birthUtc: Date | null = utc) =>
  chartFacts({ chart: bChart, shadbala: bShadbala, nodeAspects: "5-7-9", karakaScheme: 7, mahas: bMahas, conjunctionOrb: 3, birthUtc, warRule });
const ctx = { date: (ms: number) => formatLocal(ms, 330, false), running: [] as GrahaId[] };

describe("avasthas", () => {
  it("Baladi runs forward in odd signs and backward in even signs", () => {
    expect(baladi(sign("Aries"), 3)).toBe("Bala");
    expect(baladi(sign("Aries"), 8)).toBe("Kumara");
    expect(baladi(sign("Aries"), 15)).toBe("Yuva");
    expect(baladi(sign("Aries"), 20)).toBe("Vriddha");
    expect(baladi(sign("Aries"), 29.9)).toBe("Mrita");
    expect(baladi(sign("Taurus"), 3)).toBe("Mrita");
    expect(baladi(sign("Taurus"), 15)).toBe("Yuva");
    expect(baladi(sign("Taurus"), 27)).toBe("Bala");
  });

  it("Jagradadi by own or exaltation sign, natural friendship and debilitation", () => {
    expect(jagradadi("Sun", sign("Leo"))).toBe("Jagrat");
    expect(jagradadi("Sun", sign("Aries"))).toBe("Jagrat");
    expect(jagradadi("Sun", sign("Libra"))).toBe("Sushupti");
    expect(jagradadi("Sun", sign("Taurus"))).toBe("Sushupti"); // Venus is the Sun's enemy
    expect(jagradadi("Sun", sign("Gemini"))).toBe("Swapna"); // Mercury is neutral to the Sun
    expect(jagradadi("Sun", sign("Cancer"))).toBe("Swapna"); // the Moon is a friend
    expect(avasthasOf("Rahu", 0, 10)).toBeNull();
  });
});

describe("tables", () => {
  it("Yoni and Nadi cover all 27 nakshatras", () => {
    expect(NAKSHATRA_YONI).toHaveLength(27);
    expect(NAKSHATRA_NADI).toHaveLength(27);
    expect(NAKSHATRA_YONI[star("Ashwini")]).toBe("Horse");
    expect(NAKSHATRA_YONI[star("Revati")]).toBe("Elephant");
    expect(NAKSHATRA_YONI[star("Uttara Ashadha")]).toBe("Mongoose");
    expect(NAKSHATRA_NADI[star("Ashwini")]).toMatch(/^Adi/);
    expect(NAKSHATRA_NADI[star("Mrigashira")]).toMatch(/^Madhya/);
    expect(NAKSHATRA_NADI[star("Jyeshtha")]).toMatch(/^Adi/);
    expect(NAKSHATRA_NADI[star("Revati")]).toMatch(/^Antya/);
    for (const nadi of ["Adi", "Madhya", "Antya"]) expect(NAKSHATRA_NADI.filter((n) => n.startsWith(nadi))).toHaveLength(9);
    // Each yoni animal appears exactly twice, except the mongoose.
    const counts = new Map<string, number>();
    for (const y of NAKSHATRA_YONI) counts.set(y, (counts.get(y) ?? 0) + 1);
    for (const [animal, n] of counts) expect(n, animal).toBe(animal === "Mongoose" ? 1 : 2);
  });

  it("ordinals above twenty, and a malefic's other lordship is named", async () => {
    const { ordinal, functionalNature } = await import("../src/astro/interpretation");
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 27].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "27th"]);
    expect(functionalNature("Saturn", sign("Scorpio")).reason).toBe("rules the 3rd; it also rules the 4th, a kendra, which is neutral by itself");
  });

  it("significations for all nine grahas", () => {
    for (const id of GRAHAS) expect(PLANET_KARAKATVA[id].length, id).toBeGreaterThan(30);
  });
});

describe("planetary war", () => {
  it("Mars and Saturn are at war in the Bikaner chart; each rule picks its winner", () => {
    const [byLat] = planetaryWars(bChart, utc, "latitude");
    expect([byLat.a.id, byLat.b.id]).toEqual(["Mars", "Saturn"]);
    expect(byLat.gap).toBeLessThan(0.25);
    const north = byLat.a.latitude! >= byLat.b.latitude! ? byLat.a.id : byLat.b.id;
    expect(byLat.winner).toBe(north);
    const [byMag] = planetaryWars(bChart, utc, "brightness");
    const brighter = byMag.a.magnitude! <= byMag.b.magnitude! ? byMag.a.id : byMag.b.id;
    expect(byMag.winner).toBe(brighter);
    const [none] = planetaryWars(bChart, utc, "none");
    expect(none.winner).toBeNull();
    const [noTime] = planetaryWars(bChart, null, "latitude");
    expect(noTime.winner).toBeNull();
    expect(noTime.undecided).toMatch(/birth time/);
  });

  it("the weighing adds +1 for the winner and -1 for the defeated planet", () => {
    const f = facts("latitude");
    const war = f.wars[0];
    const loser = war.winner === war.a.id ? war.b.id : war.a.id;
    expect(planetCapacity(f.planets[war.winner!], f).points).toContainEqual(expect.objectContaining({ points: 1, text: expect.stringMatching(/^Wins its planetary war/) }));
    expect(planetCapacity(f.planets[loser], f).points).toContainEqual(expect.objectContaining({ points: -1, text: expect.stringMatching(/^Defeated/) }));
    const undecided = facts("none");
    expect(planetCapacity(undecided.planets.Mars, undecided).points.some((p) => /planetary war/.test(p.text))).toBe(false);
  });

  it("the conjunction report names the winner and the rule", () => {
    const pisces = conjunctionReport(facts("latitude")).find((g) => SIGNS[g.sign] === "Pisces")!;
    const words = pisces.synthesis.map(text).join(" ");
    expect(words).toMatch(/planetary war/);
    expect(words).toMatch(/wins/);
    expect(words).toMatch(/latitude [+−]\d/);
  });

  it("Fixture A (typed-in positions) has no war", () => {
    const chart = chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A);
    expect(planetaryWars(chart, null, "latitude")).toEqual([]);
  });
});

describe("profiles and strength show the new facts", () => {
  it("planet profile rows", () => {
    const p = planetProfile(facts(), "Mars", ctx);
    const rows = Object.fromEntries(p.rows.map((r) => [r.label, text(r.value)]));
    expect(rows["Natural significations"]).toMatch(/courage/);
    expect(rows.Avasthas).toMatch(/by Baladi.*by Jagradadi/);
    expect(rows["Planetary war"]).toMatch(/With Saturn/);
    expect(rows["Nakshatra and pada"]).toMatch(/gana, .* yoni, .* nadi/);
    expect(p.synthesis.map(text)[0]).toMatch(/^Mars signifies courage/);
    const rahu = planetProfile(facts(), "Rahu", ctx);
    expect(Object.fromEntries(rahu.rows.map((r) => [r.label, text(r.value)])).Avasthas).toMatch(/Not given to Rahu and Ketu/);
  });

  it("strength rows carry avasthas and the war result", () => {
    const s = strengthReport(facts());
    const mars = s.rows.find((r) => r.id === "Mars")!;
    expect(["Bala", "Kumara", "Yuva", "Vriddha", "Mrita"]).toContain(mars.baladi);
    expect(mars.war).toMatch(/^(won against Saturn|defeated by Saturn)$/);
    expect(s.measures.find((m) => m.name === "Avasthas")!.text).toMatch(/Deeptadi, Lajjitadi and Shayanadi are not calculated/);
  });
});

describe("nakshatra analysis", () => {
  const r = nakshatraReport(facts(), ctx);

  it("birth star and the table", () => {
    expect(text(r.janma[0])).toMatch(/^The birth star is Mrigashira pada 4/);
    expect(r.table).toHaveLength(10);
    const lagna = r.table.find((t) => t.who === "Lagna")!;
    expect(lagna.name).toBe("Vishakha");
    expect(lagna.tara).toBe("12 · Vipat"); // Mrigashira (5th) to Vishakha (16th) is the 12th star
    expect(r.table.find((t) => t.who === "Moon")!.tara).toBe("1 · Janma");
  });

  it("profiles for the Lagna and every planet, with the star lord and relationship", () => {
    expect(r.profiles.map((p) => p.who)).toEqual(["Lagna", ...GRAHAS]);
    const mercury = r.profiles.find((p) => p.who === "Mercury")!;
    expect(Object.fromEntries(mercury.rows.map((x) => [x.label, text(x.value)]))["Star lord"]).toMatch(/own nakshatra/);
    const sun = r.profiles.find((p) => p.who === "Sun")!;
    const sunRows = Object.fromEntries(sun.rows.map((x) => [x.label, text(x.value)]));
    expect(sunRows["Relationship with its star lord"]).toMatch(/Sun regards Mercury as neutral by nature/);
    for (const p of r.profiles) {
      expect([...p.rows.map((x) => text(x.value)), ...p.synthesis.map(text)].join(" "), p.who).not.toMatch(/undefined|NaN|null/);
    }
  });

  it("reuses the nakshatra specialities", () => {
    expect(r.specialities.some((s) => s.id === "janma")).toBe(true);
  });
});
