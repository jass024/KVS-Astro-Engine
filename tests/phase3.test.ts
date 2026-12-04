// Phase 3 of the expanded Interpretation page: yogas and doshas in depth (H), divisional
// charts read against D1 with birth-time sensitivity (I), and the dasha in depth with
// transits (J). Checked on the Bikaner chart and Fixture A.

import { describe, expect, it } from "vitest";
import { chartFromLongitudes, computeChart, computeTransit, DEFAULT_SETTINGS } from "../src/astro/chart";
import { findCity } from "../src/astro/cities";
import { SIGNS, VARGAS, VARGA_PURPOSES, type GrahaId } from "../src/astro/constants";
import { mahadashas, runningDasha } from "../src/astro/dasha";
import { chartFacts } from "../src/astro/facts";
import type { Rich } from "../src/astro/interpretation";
import { shadbala } from "../src/astro/shadbala";
import { formatLocal, localToUtc } from "../src/astro/time";
import { analyseTransit } from "../src/astro/transit";
import { dashaDepth } from "../src/interpret/dashaDepth";
import { degreesToChange, lagnaRate, vargaReadings } from "../src/interpret/vargaReading";
import { yogaDepth } from "../src/interpret/yogaDepth";
import { renderDeep, renderDeepDasha } from "../src/ui/deepPanel";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

const text = (r: Rich) => r.map((p) => (typeof p === "string" ? p : p.b)).join("");

const utc = localToUtc({ year: 1998, month: 4, day: 2, hour: 22, minute: 6, utcOffsetMinutes: 330 });
const bikaner = findCity("bikaner")!;
const chart = computeChart(utc, bikaner.lat, bikaner.lon);
const sb = shadbala({ chart, birthUtc: utc, latitude: bikaner.lat, longitude: bikaner.lon, settings: DEFAULT_SETTINGS });
const mahas = mahadashas(chart.grahas.find((g) => g.id === "Moon")!.lon, utc.getTime(), 365.25636);
const f = chartFacts({ chart, shadbala: sb, nodeAspects: "5-7-9", karakaScheme: 7, mahas, conjunctionOrb: 3, birthUtc: utc });
const now = Date.UTC(2026, 10, 22, 6);
const running = runningDasha(mahas, now, 5);
const ctx = { date: (ms: number) => formatLocal(ms, 330, false), running: running.slice(0, 2).map((p) => p.lord) };
const moment = { utc, latitude: bikaner.lat, longitude: bikaner.lon, ayanamsaCorrectionArcsec: 0 };

describe("H. yogas and doshas in depth", () => {
  const all = yogaDepth(f, ctx);

  it("every formed yoga gets a potential; doshas and Jaimini highlights do not", () => {
    for (const d of all) {
      if (d.kind === "dosha" || d.highlight) expect(d.potential, d.yoga.name).toBeNull();
      else expect(["strong", "moderate", "weak"], d.yoga.name).toContain(d.potential);
    }
  });

  it("the Raja Yoga is confirmed in D9 and penalised for Venus's 12th-house lordship", () => {
    const raja = all.find((d) => d.yoga.id === "raja" && d.chartName === "D1")!;
    expect(raja.alsoIn).toBe("D9");
    expect(raja.potentialPoints).toContainEqual({ text: "Also formed in D9", points: 1 });
    expect(raja.potentialPoints.some((p) => /^Venus also rules the 12th/.test(p.text) && p.points === -1)).toBe(true);
    // Mars rules the 6th but is the Lagna lord, so it is not penalised.
    expect(raja.potentialPoints.some((p) => /^Mars also rules/.test(p.text))).toBe(false);
  });

  it("a yoga formed by a planet under pressure is not called strong", () => {
    const budha = all.find((d) => d.yoga.id === "budhaditya")!;
    expect(budha.participants.map((p) => p.id)).toContain("Mercury");
    expect(budha.potential).not.toBe("strong");
    // Mercury is joined by malefics, so it no longer forms Amala (Phaladeepika 2.27).
    expect(all.some((d) => d.yoga.id === "amala")).toBe(false);
  });

  it("doshas state their cancellation status, with the verses", () => {
    const kema = all.find((d) => d.yoga.id === "kemadruma")!;
    expect(kema.kind).toBe("dosha");
    // Mars, Mercury and Saturn are in the 10th from the Moon (BPHS 37.11–13).
    expect(kema.cancellation).toMatch(/^Cancelled: .*in a kendra from the Moon \(BPHS 37\.11–13/);
    expect(text(kema.synthesis[0])).toMatch(/is formed but cancelled in the Rashi chart/);
    const mangal = all.find((d) => d.yoga.id === "mangal");
    if (mangal) expect(mangal.cancellation).toMatch(/not evaluated/);
  });

  it("timing lists the Mahadashas of the planets involved", () => {
    const vasi = all.find((d) => d.yoga.id === "vasi")!;
    expect(text(vasi.timing)).toMatch(/Jupiter 10 Apr 2017 → 10 Apr 2033/);
  });
});

describe("I. divisional charts", () => {
  it("degrees to the next change of a varga sign", () => {
    expect(degreesToChange(0.5, 1, -1)).toBeCloseTo(0.5, 4);
    expect(degreesToChange(0.5, 1, 1)).toBeCloseTo(29.5, 4);
    expect(degreesToChange(1, 9, -1)).toBeCloseTo(1, 4);
    expect(degreesToChange(1, 9, 1)).toBeCloseTo(10 / 3 - 1, 4);
    expect(degreesToChange(0.1, 60, 1)).toBeCloseTo(0.4, 4);
  });

  it("the Lagna's speed and the D1 and D60 sensitivity for Bikaner", () => {
    const rate = lagnaRate(moment);
    expect(rate).toBeGreaterThan(0.1);
    expect(rate).toBeLessThan(0.6);
    const rs = vargaReadings(f, moment);
    const d1 = rs.find((r) => r.n === 1)!;
    // Lagna at Scorpio 1°08′: a few minutes earlier and the Lagna is Libra.
    expect(d1.sensitivity!.earlier).toBeGreaterThan(3);
    expect(d1.sensitivity!.earlier).toBeLessThan(8);
    const d60 = rs.find((r) => r.n === 60)!;
    expect(Math.min(d60.sensitivity!.earlier, d60.sensitivity!.later)).toBeLessThan(2);
    expect(d60.synthesis.map(text).join(" ")).toMatch(/very sensitive to the birth time/);
  });

  it("every divisional chart is read, by its purpose and against D1", () => {
    const rs = vargaReadings(f, moment);
    expect(rs.map((r) => r.n)).toEqual(VARGAS.map((v) => v.n));
    for (const r of rs) expect(r.purpose).toBe(VARGA_PURPOSES[r.n].purpose);
    const d10 = rs.find((r) => r.n === 10)!;
    expect(SIGNS[d10.lagna]).toBe("Cancer");
    expect(d10.houses.map((h) => h.house)).toEqual([10]);
    expect(d10.d1.map((x) => x.house)).toEqual([10]);
    const d9 = rs.find((r) => r.n === 9)!;
    expect(d9.houses.map((h) => h.house)).toEqual([7, 9]);
    expect(d9.karakas.map((k) => k.id)).toEqual(["Venus", "Jupiter"]);
    const d7 = rs.find((r) => r.n === 7)!;
    expect(d7.houses[0]).toMatchObject({ house: 5, lord: "Mercury", lordStanding: "debilitated" });
    expect(d7.synthesis.map(text).join(" ")).toMatch(/Read with D1/);
    expect(rs.find((r) => r.n === 1)!.support).toBeNull();
  });

  it("without a birth time the sensitivity is not guessed", () => {
    const a = chartFacts({ chart: chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A), shadbala: null, nodeAspects: "5-7-9", karakaScheme: 7, mahas: null, conjunctionOrb: 3 });
    const rs = vargaReadings(a, null);
    expect(rs.every((r) => r.sensitivity === null)).toBe(true);
    expect(rs[0].synthesis.map(text).join(" ")).toMatch(/needs a birth time and place/);
  });
});

describe("J. dasha in depth", () => {
  const transit = analyseTransit(chart, computeTransit(new Date(now), chart.ascendant.lon), { conjunctionOrb: 3, nodeAspects: "5-7-9" });
  const d = dashaDepth(f, running, transit, ctx);

  it("reads all five running levels with their transit", () => {
    expect(d.levels.map((l) => l.lord)).toEqual(running.map((p) => p.lord));
    expect(d.levels).toHaveLength(5);
    for (const l of d.levels) {
      expect(l.rows.map((r) => r.label)).toEqual(expect.arrayContaining(["Lordship and placement", "Nakshatra", "D9 and D10", "Transit now"]));
      expect(l.transitGood === true || l.transitGood === false).toBe(true);
    }
    expect(d.levels[0].activates).toEqual([2, 4, 5]); // Jupiter rules the 2nd and 5th, sits in the 4th
  });

  it("places each period lord from the one above it", () => {
    expect(d.links).toHaveLength(4);
    for (const l of d.links) {
      // Phaladeepika 20.29 (decision of 22 Nov 2026): only the 6th, 8th and 12th are difficult.
      const expected = l.outerLord === l.innerLord ? "same" : [6, 8, 12].includes(l.nth) ? "difficult" : "favourable";
      expect(l.tone).toBe(expected);
    }
    expect(text(d.synthesis[0])).toMatch(/Mahadasha/);
  });

  it("works without a transit and without a birth time", () => {
    const noTransit = dashaDepth(f, running, null, ctx);
    expect(noTransit.levels.every((l) => l.transitGood === null)).toBe(true);
    expect(dashaDepth(f, [], null, ctx).levels).toEqual([]);
  });

  it("the page draws H and I with the static sections and J in its own container", () => {
    const body = { childElementCount: 0, innerHTML: "" } as unknown as HTMLElement;
    renderDeep(body, {
      chart, shadbala: sb, nodeAspects: "5-7-9", scheme: 7, mahas, orb: 3, running: ctx.running as GrahaId[], offsetMinutes: 330,
      birthUtc: utc, place: { latitude: bikaner.lat, longitude: bikaner.lon }, ayanamsaCorrectionArcsec: 0,
    });
    expect(body.innerHTML).toContain('data-sec="yogas"');
    expect(body.innerHTML).toContain('data-sec="vargas"');
    const dasha = { innerHTML: "" } as unknown as HTMLElement;
    renderDeepDasha(dasha, { running, transit, dateLabel: "22 Nov 2026" });
    expect(dasha.innerHTML).toContain('data-sec="dasha"');
    expect(dasha.innerHTML).not.toMatch(/undefined|NaN/);
    renderDeepDasha(dasha, { running: [], transit: null, dateLabel: "" });
    expect(dasha.innerHTML).toMatch(/need a birth time/);
  });
});
