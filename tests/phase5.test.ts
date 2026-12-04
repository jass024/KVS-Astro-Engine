// Phase 5: the classical reference library and the matcher that finds the references that
// apply to a chart.

import { describe, expect, it } from "vitest";
import { chartFromLongitudes, computeChart, DEFAULT_SETTINGS } from "../src/astro/chart";
import { findCity } from "../src/astro/cities";
import { mahadashas } from "../src/astro/dasha";
import { chartFacts } from "../src/astro/facts";
import { shadbala } from "../src/astro/shadbala";
import { localToUtc } from "../src/astro/time";
import { findYogas } from "../src/astro/yogas";
import { citation, classicalFor, classicalForYoga, ENTRIES, TEXTS } from "../src/knowledge/library";
import { renderDeep, renderDeepLife } from "../src/ui/deepPanel";
import { renderLibrary } from "../src/ui/yogasPanel";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

const utc = localToUtc({ year: 1998, month: 4, day: 2, hour: 22, minute: 6, utcOffsetMinutes: 330 });
const bikaner = findCity("bikaner")!;
const chart = computeChart(utc, bikaner.lat, bikaner.lon);
const sb = shadbala({ chart, birthUtc: utc, latitude: bikaner.lat, longitude: bikaner.lon, settings: DEFAULT_SETTINGS });
const mahas = mahadashas(chart.grahas.find((g) => g.id === "Moon")!.lon, utc.getTime(), 365.25636);
const B = chartFacts({ chart, shadbala: sb, nodeAspects: "5-7-9", karakaScheme: 7, mahas, conjunctionOrb: 3, birthUtc: utc });
const ids = (list: ReturnType<typeof classicalFor>) => list.map((m) => m.entry.id);

describe("the library", () => {
  it("every entry is complete and points at a text that was read", () => {
    const seen = new Set<string>();
    for (const e of ENTRIES) {
      expect(seen.has(e.id), e.id).toBe(false);
      seen.add(e.id);
      expect(TEXTS[e.text], e.id).toBeDefined();
      expect(e.url, e.id).toMatch(/^https:\/\//);
      expect(e.verses.length, e.id).toBeGreaterThan(0);
      expect(e.paraphrase.length, e.id).toBeGreaterThan(30);
      if (e.tool === "differs") expect(e.toolNote, e.id).toBeTruthy();
    }
    expect(ENTRIES.length).toBeGreaterThanOrEqual(40);
  });

  it("every yoga id it refers to exists in the yoga library or the doshas", () => {
    const known = new Set([...findYogas(chart).map((y) => y.id), "mangal", "grahan"]);
    for (const e of ENTRIES) {
      if (e.applies.kind !== "yoga") continue;
      for (const id of e.applies.ids) expect(known.has(id), `${e.id} → ${id}`).toBe(true);
    }
  });

  it("citations name the text, the verse and the translator", () => {
    expect(citation(ENTRIES.find((e) => e.id === "pd-6-14")!)).toBe("Phaladeepika (Mantreswara) 6.14, tr. V. Subrahmanya Sastri");
    expect(citation(ENTRIES.find((e) => e.id === "bj-13-3")!)).toBe("Brihat Jataka (Varahamihira) 13.3, tr. Michael D. Neely");
    expect(classicalForYoga("gajakesari").map((e) => e.id)).toContain("pd-6-14");
  });

  it("after the decisions of 22 Nov 2026 only Harsha/Sarala/Vimala still differ, and Rahu/Ketu transits are a setting", () => {
    const status = (id: string) => ENTRIES.find((e) => e.id === id)!.tool;
    expect(ENTRIES.filter((e) => e.tool === "differs").map((e) => e.id)).toEqual(["pd-6-57"]);
    for (const id of ["pd-20-29", "pd-2-27", "bj-2-5", "pd-6-42", "pd-6-5-note", "pd-6-1-4", "pd-7-27", "pd-6-8", "bphs-37-11", "bj-13-3"]) {
      expect(status(id), id).toBe("matches");
    }
    expect(status("pd-26-2")).toBe("related");
  });
});

describe("matching to a chart", () => {
  it("Bikaner: Mercury's company, Kemadruma, Neecha Bhanga and Budhaditya", () => {
    const m = classicalFor(B);
    const why = (id: string) => m.find((x) => x.entry.id === id)?.why ?? "";
    expect(why("pd-2-27")).toMatch(/Mercury is joined by .*(Sun|Mars|Saturn)/);
    expect(ids(m)).toEqual(expect.arrayContaining(["pd-6-5-note", "bj-13-3", "bphs-37-11", "pd-7-26", "pd-7-27", "bj-14-1"]));
    expect(why("pd-7-27")).toMatch(/Debilitated in this chart: Mercury/);
    // Gajakesari is not formed in this chart, so its reference does not apply.
    expect(ids(m)).not.toContain("pd-6-14");
  });

  it("Fixture A: the Sun and Mercury together in Libra", () => {
    const A = chartFacts({ chart: chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A), shadbala: null, nodeAspects: "5-7-9", karakaScheme: 7, mahas: null, conjunctionOrb: 3 });
    const m = classicalFor(A);
    expect(m.find((x) => x.entry.id === "bj-14-1")!.why).toBe("Sun and Mercury are together in the 7th house.");
  });
});

describe("page", () => {
  it("shows the references in the yoga cards, a Classical references section and the Library", () => {
    const body = { childElementCount: 0, innerHTML: "" } as unknown as HTMLElement;
    renderDeep(body, {
      chart, shadbala: sb, nodeAspects: "5-7-9", scheme: 7, mahas, orb: 3, running: [], offsetMinutes: 330,
      birthUtc: utc, place: { latitude: bikaner.lat, longitude: bikaner.lon }, ayanamsaCorrectionArcsec: 0,
    });
    expect(body.innerHTML).toContain("Classical references");
    const life = { childElementCount: 0, innerHTML: "" } as unknown as HTMLElement;
    renderDeepLife(life);
    expect(life.innerHTML).toContain('data-sec="classical"');
    expect(life.innerHTML).toContain("Where the texts differ from the tool");
    expect(life.innerHTML).toContain('rel="noopener noreferrer"');
    expect(renderLibrary(chart)).toContain("Classical references");
  });
});
