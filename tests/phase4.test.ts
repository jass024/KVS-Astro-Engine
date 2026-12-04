// Phase 4 of the expanded Interpretation page: ten integrated life-area reports (K).

import { describe, expect, it } from "vitest";
import { chartFromLongitudes, computeChart, DEFAULT_SETTINGS } from "../src/astro/chart";
import { findCity } from "../src/astro/cities";
import { LIFE_AREAS, type GrahaId } from "../src/astro/constants";
import { mahadashas, runningDasha } from "../src/astro/dasha";
import { chartFacts } from "../src/astro/facts";
import type { Rich } from "../src/astro/interpretation";
import { shadbala } from "../src/astro/shadbala";
import { formatLocal, localToUtc } from "../src/astro/time";
import { areaLabel, lifeAreaReports } from "../src/interpret/lifeAreas";
import { vargaReadings } from "../src/interpret/vargaReading";
import { yogaDepth } from "../src/interpret/yogaDepth";
import { renderDeep, renderDeepLife } from "../src/ui/deepPanel";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

const text = (r: Rich) => r.map((p) => (typeof p === "string" ? p : p.b)).join("");

const utc = localToUtc({ year: 1998, month: 4, day: 2, hour: 22, minute: 6, utcOffsetMinutes: 330 });
const bikaner = findCity("bikaner")!;
const chart = computeChart(utc, bikaner.lat, bikaner.lon);
const sb = shadbala({ chart, birthUtc: utc, latitude: bikaner.lat, longitude: bikaner.lon, settings: DEFAULT_SETTINGS });
const mahas = mahadashas(chart.grahas.find((g) => g.id === "Moon")!.lon, utc.getTime(), 365.25636);
const f = chartFacts({ chart, shadbala: sb, nodeAspects: "5-7-9", karakaScheme: 7, mahas, conjunctionOrb: 3, birthUtc: utc });
const ctx = { date: (ms: number) => formatLocal(ms, 330, false), running: runningDasha(mahas, Date.UTC(2026, 10, 22, 6), 2).map((p) => p.lord) };
const reports = lifeAreaReports(f, ctx, vargaReadings(f, { utc, latitude: bikaner.lat, longitude: bikaner.lon, ayanamsaCorrectionArcsec: 0 }), yogaDepth(f, ctx));
const area = (id: string) => reports.find((r) => r.def.id === id)!;

describe("life-area definitions", () => {
  it("ten areas, each with main houses, significators and a note", () => {
    expect(LIFE_AREAS.map((a) => a.id)).toEqual([
      "career", "marriage", "finance", "education", "family", "children", "health", "spirituality", "foreign", "property",
    ]);
    for (const a of LIFE_AREAS) {
      expect(a.primary.length, a.id).toBeGreaterThan(0);
      expect(a.karakas.length, a.id).toBeGreaterThan(0);
      expect(a.note.length, a.id).toBeGreaterThan(20);
      for (const h of [...a.primary, ...a.supporting]) expect(h >= 1 && h <= 12).toBe(true);
    }
  });

  it("area labels", () => {
    expect(areaLabel(3)).toBe("well supported");
    expect(areaLabel(2)).toBe("mixed");
    expect(areaLabel(-1)).toBe("mixed");
    expect(areaLabel(-2)).toBe("under pressure");
  });
});

describe("reports for the Bikaner chart", () => {
  it("every report is complete, with no gaps in the text", () => {
    expect(reports).toHaveLength(10);
    for (const r of reports) {
      expect(r.score, r.def.id).toBe(r.points.reduce((s, p) => s + p.points, 0));
      const all = [...r.rows.map((x) => text(x.value)), ...r.synthesis.map(text), ...r.jaimini.map((x) => text(x.value))].join(" ");
      expect(all, r.def.id).not.toMatch(/undefined|NaN|null/);
      // Yogas add at most +1 and doshas at most -1 to an area.
      const yogaPts = r.points.filter((p) => /yoga|Dosha/i.test(p.text) && !/^The |^Significator|^D\d/.test(p.text));
      expect(yogaPts.length, r.def.id).toBeLessThanOrEqual(2);
      for (const p of yogaPts) expect(Math.abs(p.points)).toBe(1);
    }
  });

  it("career: the 10th, D10, the Amatyakaraka and the A10; Saturn's Mahadasha is next", () => {
    const c = area("career");
    expect(c.houses.map((h) => [h.house, h.role])).toEqual([[10, "primary"], [2, "supporting"], [6, "supporting"]]);
    expect(c.vargas.map((v) => v.n)).toEqual([10]);
    expect(c.jaimini.map((r) => r.label)).toEqual(expect.arrayContaining(["AmK (chara karaka)", "Rajya Pada (A10)"]));
    expect(c.periods.find((p) => p.lord === "Jupiter")!.running).toBe(true);
    expect(c.next!.lord).toBe("Saturn");
    // Jaimini yogas are kept in the Jaimini view, not in the Parashari list.
    expect(c.yogas.every((y) => y.kind !== "jaimini")).toBe(true);
  });

  it("marriage: D9, the Upapada and the 2nd from it", () => {
    const m = area("marriage");
    expect(m.vargas.map((v) => v.n)).toEqual([9]);
    expect(m.jaimini.map((r) => r.label)).toEqual(expect.arrayContaining(["DK (chara karaka)", "Upapada (UL)", "2nd from the Upapada"]));
    expect(m.synthesis.map(text).join(" ")).toMatch(/Read with D1/);
  });

  it("health: body areas and the medical caution", () => {
    const h = area("health");
    const rows = Object.fromEntries(h.rows.map((r) => [r.label, text(r.value)]));
    expect(rows["Body areas (Kalapurusha)"]).toMatch(/Lagna Scorpio: genitals · 6th Aries: head/);
    expect(h.synthesis.map(text).join(" ")).toMatch(/never a medical opinion/);
  });

  it("spirituality: the 12th from the Karakamsa", () => {
    expect(area("spirituality").jaimini.some((r) => r.label === "12th from the Karakamsa")).toBe(true);
  });
});

describe("without a birth time", () => {
  it("the sample chart says what it cannot time", () => {
    const a = chartFacts({ chart: chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A), shadbala: null, nodeAspects: "5-7-9", karakaScheme: 7, mahas: null, conjunctionOrb: 3 });
    const actx = { date: (ms: number) => formatLocal(ms, 330, false), running: [] as GrahaId[] };
    const rs = lifeAreaReports(a, actx, vargaReadings(a, null), yogaDepth(a, actx));
    for (const r of rs) {
      expect(r.next).toBeNull();
      expect(text(r.rows.find((x) => x.label === "Periods that activate it")!.value)).toBe("Needs a birth time");
    }
  });
});

describe("page", () => {
  it("draws the Life areas section after the static sections", () => {
    const body = { childElementCount: 0, innerHTML: "" } as unknown as HTMLElement;
    renderDeep(body, {
      chart, shadbala: sb, nodeAspects: "5-7-9", scheme: 7, mahas, orb: 3, running: ctx.running, offsetMinutes: 330,
      birthUtc: utc, place: { latitude: bikaner.lat, longitude: bikaner.lon }, ayanamsaCorrectionArcsec: 0,
    });
    const life = { childElementCount: 0, innerHTML: "" } as unknown as HTMLElement;
    renderDeepLife(life);
    expect(life.innerHTML).toContain('data-sec="life"');
    expect(life.innerHTML.match(/data-area-panel=/g)).toHaveLength(10);
    expect(life.innerHTML).not.toMatch(/undefined|NaN/);
  });
});
