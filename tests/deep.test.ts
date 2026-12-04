// Phase 1 of the expanded Interpretation page: the chart facts layer and sections A, B, C, D,
// F and G. Checked against two charts the astrologer has already verified: Fixture A
// (positions from the reference software) and the Bikaner chart (2 April 1998, 22:06 IST).

import { describe, expect, it } from "vitest";
import { aspectHouses, aspectOn, signCount, specialAspectHouses } from "../src/astro/aspects";
import { chartFromLongitudes, computeChart, DEFAULT_SETTINGS } from "../src/astro/chart";
import { findCity } from "../src/astro/cities";
import { SIGNS, type GrahaId } from "../src/astro/constants";
import { mahadashas, runningDasha } from "../src/astro/dasha";
import { chartFacts } from "../src/astro/facts";
import type { Rich } from "../src/astro/interpretation";
import { shadbala } from "../src/astro/shadbala";
import { formatLocal, localToUtc } from "../src/astro/time";
import { capacityLabel, planetCapacity } from "../src/interpret/common";
import { houseReport } from "../src/interpret/houses";
import { lagnaReport } from "../src/interpret/lagna";
import { planetProfile } from "../src/interpret/planets";
import { aspectReport, conjunctionReport } from "../src/interpret/relations";
import { strengthReport } from "../src/interpret/strengthReport";
import { renderDeep } from "../src/ui/deepPanel";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

const text = (r: Rich) => r.map((p) => (typeof p === "string" ? p : p.b)).join("");
const sign = (name: string) => SIGNS.indexOf(name as never);

// ---- Bikaner: a calculated chart with Shadbala and dashas ----
const utc = localToUtc({ year: 1998, month: 4, day: 2, hour: 22, minute: 6, utcOffsetMinutes: 330 });
const bikaner = findCity("bikaner")!;
const bChart = computeChart(utc, bikaner.lat, bikaner.lon);
const bShadbala = shadbala({ chart: bChart, birthUtc: utc, latitude: bikaner.lat, longitude: bikaner.lon, settings: DEFAULT_SETTINGS });
const bMahas = mahadashas(bChart.grahas.find((g) => g.id === "Moon")!.lon, utc.getTime(), 365.25636);
const B = chartFacts({ chart: bChart, shadbala: bShadbala, nodeAspects: "5-7-9", karakaScheme: 7, mahas: bMahas, conjunctionOrb: 3, birthUtc: utc });
const bCtx = { date: (ms: number) => formatLocal(ms, 330, false), running: runningDasha(bMahas, Date.UTC(2026, 10, 21), 2).map((p) => p.lord) };

// ---- Fixture A: typed-in positions, no birth time or place ----
const aChart = chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A);
const A = chartFacts({ chart: aChart, shadbala: null, nodeAspects: "5-7-9", karakaScheme: 7, mahas: null, conjunctionOrb: 3 });
const aCtx = { date: (ms: number) => formatLocal(ms, 330, false), running: [] as GrahaId[] };

describe("one shared aspect table", () => {
  it("gives the classical sign aspects", () => {
    expect(aspectHouses("Saturn", "none")).toEqual([3, 7, 10]);
    expect(aspectHouses("Rahu", "5-7-9")).toEqual([5, 7, 9]);
    expect(aspectHouses("Ketu", "none")).toEqual([]);
    expect(specialAspectHouses("Mars")).toEqual([4, 8]);
    expect(specialAspectHouses("Venus")).toEqual([]);
    expect(signCount(0, 0)).toBe(1);
    expect(signCount(11, 0)).toBe(2);
    expect(aspectOn("Jupiter", sign("Leo"), sign("Sagittarius"), "none")).toBe(5);
    expect(aspectOn("Venus", sign("Leo"), sign("Sagittarius"), "none")).toBe(0);
  });
});

describe("chart facts: Bikaner", () => {
  it("lordships for a Scorpio Lagna", () => {
    expect(SIGNS[B.lagna.sign]).toBe("Scorpio");
    expect(B.planets.Mars.rules).toEqual([1, 6]);
    expect(B.planets.Mercury.rules).toEqual([8, 11]);
    expect(B.planets.Saturn.rules).toEqual([3, 4]);
    expect(B.planets.Rahu.rules).toEqual([]);
    expect(B.houses[9].lord).toBe("Sun");
  });

  it("dispositor and nakshatra chains", () => {
    const me = B.planets.Mercury;
    expect(me.dispositor).toBe("Jupiter");
    expect(me.dispositorChain).toEqual(["Mercury", "Jupiter", "Saturn", "Jupiter"]);
    expect(me.dispositorChainEnd).toBe("loop");
    expect(me.g.nakshatra.name).toBe("Revati");
    expect(me.nakshatraLord).toBe("Mercury");
    expect(me.inItsNakshatras).toEqual(expect.arrayContaining(["Sun", "Mars", "Mercury", "Saturn"]));
  });

  it("conjunctions and the planetary-war flag", () => {
    const sa = B.planets.Saturn.conjunctions.find((c) => c.with === "Mars")!;
    expect(sa.gap).toBeLessThan(0.25);
    const pisces = conjunctionReport(B).find((g) => SIGNS[g.sign] === "Pisces")!;
    expect(pisces.members).toEqual(expect.arrayContaining(["Sun", "Mercury", "Saturn", "Mars"]));
    expect(pisces.war.map((w) => [w.a.id, w.b.id])).toEqual([["Mars", "Saturn"]]);
    expect(pisces.combust.map((c) => c.id).sort()).toEqual(["Mars", "Mercury", "Saturn"]);
  });

  it("aspects by sign, with the degree value and mutual flag", () => {
    const moon = B.planets.Moon.aspectsReceived.find((a) => a.from === "Mars")!;
    expect(moon.nth).toBe(4);
    expect(moon.special).toBe(true);
    expect(moon.value).toBeGreaterThanOrEqual(0);
    const tenth = B.houses[9];
    expect(tenth.occupants).toEqual(["Rahu"]);
    expect(tenth.aspectedBy.map((a) => a.id).sort()).toEqual(["Jupiter", "Ketu", "Venus"]);
    expect(aspectReport(B).mutual).toContainEqual({ a: "Jupiter", b: "Rahu", nthA: 7, nthB: 7 });
    expect(B.houses[0].occupants).toEqual([]);
    expect(B.houses[0].aspectedBy).toEqual([]);
  });

  it("divisional charts match what was checked against AstroSage and Drik Panchang", () => {
    const d9 = (id: GrahaId) => B.planets[id].vargas.find((v) => v.n === 9)!;
    expect(d9("Venus").house).toBe(4);
    expect(d9("Moon").house).toBe(5);
    expect(SIGNS[B.lagna.d10]).toBe("Cancer");
    expect(B.planets.Mars.condition.vargottama).toBe(true);
  });

  it("Ashtakavarga and nakshatra spans add up", () => {
    expect(B.houses.reduce((s, h) => s + h.sav, 0)).toBe(337);
    for (const h of B.houses) expect(h.nakshatras.reduce((s, n) => s + (n.to - n.from), 0)).toBeCloseTo(30, 9);
  });

  it("Mercury's weighing lists every factor it used", () => {
    const cap = planetCapacity(B.planets.Mercury, B);
    const texts = cap.points.map((p) => p.text).join(" | ");
    expect(texts).toMatch(/Debilitated/);
    expect(texts).toMatch(/Neecha Bhanga/);
    expect(texts).toMatch(/Combust/);
    expect(texts).toMatch(/Shadbala below/);
    expect(cap.score).toBe(cap.points.reduce((s, p) => s + p.points, 0));
    expect(cap.label).toBe("under pressure");
  });
});

describe("chart facts: Fixture A", () => {
  it("arudhas and karakas agree with the fixture", () => {
    expect(SIGNS[A.arudhas[0]]).toBe("Leo");
    expect(SIGNS[A.arudhas[11]]).toBe("Capricorn");
    expect(A.planets.Venus.karaka).toBe("AK");
    expect(A.planets.Moon.karaka).toBe("AmK");
  });

  it("aspects on the Lagna and the Mars–Saturn mutual aspect", () => {
    expect(A.houses[0].occupants).toEqual(["Rahu"]);
    expect(A.houses[0].aspectedBy.map((a) => a.id).sort()).toEqual(["Jupiter", "Ketu", "Mercury", "Moon", "Sun"]);
    expect(aspectReport(A).mutual).toContainEqual({ a: "Mars", b: "Saturn", nthA: 4, nthB: 10 });
  });

  it("works without Shadbala or dashas, and says so", () => {
    expect(A.strengthSource).toBe("vimshopaka");
    const me = planetProfile(A, "Mercury", aCtx);
    const rows = Object.fromEntries(me.rows.map((r) => [r.label, text(r.value)]));
    expect(rows.Shadbala).toMatch(/Needs the birth place/);
    expect(rows.Vimshottari).toMatch(/Needs a birth time/);
    expect(rows["Motion and combustion"]).toMatch(/Retrograde.*combust: 01°55′ from the Sun \(orb 12°\)/);
  });

  it("Lagna report: Jaimini view kept separate, Karakamsa Sagittarius", () => {
    const r = lagnaReport(A);
    const j = Object.fromEntries(r.jaimini.map((x) => [x.label, text(x.value)]));
    expect(j["Arudha Lagna (AL)"]).toMatch(/^Leo/);
    expect(j.Karakamsa).toMatch(/Venus is in Sagittarius in D9/);
    expect(r.rows.map((x) => x.label)).not.toContain("Arudha Lagna (AL)");
  });

  it("Libra conjunction: close pair and combustion", () => {
    const libra = conjunctionReport(A).find((g) => SIGNS[g.sign] === "Libra")!;
    expect(libra.members).toEqual(["Ketu", "Mercury", "Sun", "Moon"]);
    expect(libra.pairs[0]).toMatchObject({ a: "Mercury", b: "Sun", close: true });
    expect(libra.war).toEqual([]);
  });
});

describe("reports", () => {
  it("capacity labels", () => {
    expect(capacityLabel(3)).toBe("well supported");
    expect(capacityLabel(2)).toBe("mixed");
    expect(capacityLabel(0)).toBe("mixed");
    expect(capacityLabel(-1)).toBe("under pressure");
  });

  it("a profile for every planet and every house, with no gaps in the text", () => {
    for (const f of [B, A]) {
      const ctx = f === B ? bCtx : aCtx;
      for (const id of Object.keys(f.planets) as GrahaId[]) {
        const p = planetProfile(f, id, ctx);
        expect(p.rows.length).toBeGreaterThanOrEqual(15);
        const all = [...p.rows.map((r) => text(r.value)), ...p.synthesis.map(text)].join(" ");
        expect(all, id).not.toMatch(/undefined|NaN|null/);
      }
      for (let h = 1; h <= 12; h++) {
        const r = houseReport(f, h, ctx);
        expect([...r.rows.map((x) => text(x.value)), ...r.synthesis.map(text)].join(" "), `house ${h}`).not.toMatch(/undefined|NaN|null/);
      }
    }
  });

  it("house 10 of Bikaner reads D10 for career", () => {
    const r = houseReport(B, 10, bCtx);
    const rows = Object.fromEntries(r.rows.map((x) => [x.label, text(x.value)]));
    expect(rows["Divisional charts"]).toMatch(/D10 \(career\)/);
    expect(rows["Divisional charts"]).toMatch(/In D10 itself the 10th house is Aries/);
    expect(rows.Lord).toMatch(/the 8th from this house/);
  });

  it("strength table ranks Shadbala and explains each measure", () => {
    const s = strengthReport(B);
    expect(s.rows).toHaveLength(7);
    expect(s.rows.map((r) => r.shadbala!.rank).sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(s.measures.map((m) => m.name)).toEqual(expect.arrayContaining(["Shadbala", "Ishta and Kashta Phala", "Vargottama", "Avasthas"]));
    expect(strengthReport(A).rows.every((r) => r.shadbala === null)).toBe(true);
  });

  it("the page section renders all six parts for both charts", () => {
    for (const [chart, sb, mahas, birthUtc] of [[bChart, bShadbala, bMahas, utc], [aChart, null, null, null]] as const) {
      const target = { childElementCount: 0, innerHTML: "" } as unknown as HTMLElement;
      const place = birthUtc ? { latitude: bikaner.lat, longitude: bikaner.lon } : null;
      renderDeep(target, { chart, shadbala: sb, nodeAspects: "5-7-9", scheme: 7, mahas, orb: 3, running: [], offsetMinutes: 330, birthUtc, place, ayanamsaCorrectionArcsec: 0 });
      for (const sec of ["lagna", "planets", "houses", "aspects", "nakshatras", "conjunctions", "strength", "yogas", "vargas"]) {
        expect(target.innerHTML).toContain(`data-sec="${sec}"`);
      }
      expect(target.innerHTML).not.toMatch(/undefined|NaN/);
    }
  });
});
