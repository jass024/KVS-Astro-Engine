// The plain-language chart reading: complete, specific to the chart, free of gaps and
// repetition, with its evidence kept separate.

import { describe, expect, it } from "vitest";
import { chartFromLongitudes, computeChart, DEFAULT_SETTINGS } from "../src/astro/chart";
import { findCity } from "../src/astro/cities";
import { mahadashas, runningDasha } from "../src/astro/dasha";
import { chartFacts } from "../src/astro/facts";
import { shadbala } from "../src/astro/shadbala";
import { formatLocal, localToUtc } from "../src/astro/time";
import { vargaReadings } from "../src/interpret/vargaReading";
import { yogaDepth } from "../src/interpret/yogaDepth";
import { consultation, type Consultation } from "../src/reading/consultation";
import { andList, flatList, plainYoga, possessive } from "../src/reading/prose";
import { renderConsultation, renderDeep } from "../src/ui/deepPanel";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

const utc = localToUtc({ year: 1998, month: 4, day: 2, hour: 22, minute: 6, utcOffsetMinutes: 330 });
const bikaner = findCity("bikaner")!;
const chart = computeChart(utc, bikaner.lat, bikaner.lon);
const sb = shadbala({ chart, birthUtc: utc, latitude: bikaner.lat, longitude: bikaner.lon, settings: DEFAULT_SETTINGS });
const mahas = mahadashas(chart.grahas.find((g) => g.id === "Moon")!.lon, utc.getTime(), 365.25636);
const B = chartFacts({ chart, shadbala: sb, nodeAspects: "5-7-9", karakaScheme: 7, mahas, conjunctionOrb: 3, birthUtc: utc });
const bCtx = { date: (ms: number) => formatLocal(ms, 330, false), running: runningDasha(mahas, Date.UTC(2026, 10, 22, 6), 2).map((p) => p.lord) };
const K = consultation(B, bCtx, vargaReadings(B, { utc, latitude: bikaner.lat, longitude: bikaner.lon, ayanamsaCorrectionArcsec: 0 }), yogaDepth(B, bCtx));

const A = chartFacts({ chart: chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A), shadbala: null, nodeAspects: "5-7-9", karakaScheme: 7, mahas: null, conjunctionOrb: 3 });
const aCtx = { date: (ms: number) => formatLocal(ms, 330, false), running: [] };
const KA = consultation(A, aCtx, vargaReadings(A, null), yogaDepth(A, aCtx));

const allText = (k: Consultation) => [
  ...k.overview, ...k.now, ...k.attention,
  ...k.areas.flatMap((a) => [a.intro, ...a.parts.map((p) => p.text)]),
  ...k.planets.flatMap((p) => [p.headline, ...p.paragraphs]),
];

describe("writing helpers", () => {
  it("lists, flattened lists, yoga names and possessives", () => {
    expect(andList(["a", "b", "c"])).toBe("a, b and c");
    expect(flatList(["money and family", "creativity and learning"])).toBe("money, family, creativity and learning");
    expect(plainYoga("Vasi Yoga (Shubha)")).toBe("Vasi Yoga");
    expect(possessive("Pisces")).toBe("Pisces'");
    expect(possessive("Leo")).toBe("Leo's");
  });
});

describe("the consultation for the Bikaner chart", () => {
  it("has every part, and no gaps or broken punctuation", () => {
    expect(K.overview).toHaveLength(3);
    expect(K.areas).toHaveLength(10);
    expect(K.planets).toHaveLength(9);
    for (const t of allText(K)) {
      expect(t, t.slice(0, 60)).not.toMatch(/undefined|NaN|null|\s,|\.\.|  /);
      expect(t.trim().length, t.slice(0, 60)).toBeGreaterThan(10);
    }
  });

  it("opens with the Ascendant, its ruler and the Moon", () => {
    expect(K.overview[0]).toMatch(/^You have Scorpio rising/);
    expect(K.overview[0]).toMatch(/The ruler of your Ascendant, Mars, sits in the 5th house/);
    expect(K.overview[1]).toMatch(/^Your Moon .* is in Gemini, in Mrigashira/);
  });

  it("places the reader in their current periods and names the next change", () => {
    expect(K.now[0]).toMatch(/^You are in the main period of Jupiter, which runs until 10 Apr 2033/);
    expect(K.now.join(" ")).toMatch(/sub-period of Venus/);
    expect(K.now.join(" ")).toMatch(/Saturn's main period begins/);
  });

  it("orders the planets by importance: Ascendant ruler, Moon, then the running period lords", () => {
    expect(K.planets.slice(0, 4).map((p) => p.id)).toEqual(["Mars", "Moon", "Jupiter", "Venus"]);
  });

  it("every life area has favourable, challenging and concluding parts, without repeating itself", () => {
    for (const a of K.areas) {
      const titles = a.parts.map((p) => p.title);
      expect(titles, a.id).toEqual(expect.arrayContaining(["What works in your favour", "Opportunities", "Challenges", "What needs attention", "Overall"]));
      const sentences = a.parts.filter((p) => p.title !== "What needs attention" && p.title !== "Where the chart pulls both ways")
        .flatMap((p) => p.text.split(/(?<=\.)\s+/));
      expect(new Set(sentences).size, a.id).toBe(sentences.length);
      expect(a.evidence.length, a.id).toBeGreaterThan(3);
    }
    expect(K.areas.find((a) => a.id === "health")!.parts.find((p) => p.title === "Overall")!.text).toMatch(/never a medical opinion/);
  });

  it("reads Mercury as a planet under strain, with its cancellation and its weak setting", () => {
    const m = K.planets.find((p) => p.id === "Mercury")!;
    expect(m.tone).toBe("strained");
    const text = m.paragraphs.join(" ");
    expect(text).toMatch(/Pisces is the sign where Mercury is weakest/);
    expect(text).toMatch(/technically cancelled \(Neecha Bhanga\)/);
    expect(text).toMatch(/overshadowed/);
    // The technical facts are kept apart from the reading.
    expect(m.evidence.map((e) => e.label)).toEqual(expect.arrayContaining(["Houses ruled", "Placement", "Nakshatra", "Strength"]));
  });

  it("points to the time-sensitive Ascendant", () => {
    expect(K.attention.join(" ")).toMatch(/birth time is off by about 5 minutes/);
  });
});

describe("specific to each chart", () => {
  it("two different charts get different readings, even for the same planet", () => {
    expect(KA.overview[0]).toMatch(/^You have Aries rising/);
    expect(KA.overview[0]).not.toBe(K.overview[0]);
    const jb = K.planets.find((p) => p.id === "Jupiter")!.paragraphs.join(" ");
    const ja = KA.planets.find((p) => p.id === "Jupiter")!.paragraphs.join(" ");
    expect(ja).not.toBe(jb);
  });

  it("a chart without a birth time says what it cannot time", () => {
    expect(KA.now.join(" ")).toMatch(/needs a birth time/);
    for (const t of allText(KA)) expect(t).not.toMatch(/undefined|NaN|null/);
  });
});

describe("page", () => {
  it("draws the reading with its parts and folded evidence", () => {
    const body = { childElementCount: 0, innerHTML: "" } as unknown as HTMLElement;
    renderDeep(body, {
      chart, shadbala: sb, nodeAspects: "5-7-9", scheme: 7, mahas, orb: 3, running: bCtx.running, offsetMinutes: 330,
      birthUtc: utc, place: { latitude: bikaner.lat, longitude: bikaner.lon }, ayanamsaCorrectionArcsec: 0,
    });
    const reading = { childElementCount: 0, innerHTML: "" } as unknown as HTMLElement;
    renderConsultation(reading);
    for (const h of ["Where you stand now", "Your life, area by area", "The planets, one by one", "Points that need attention"]) expect(reading.innerHTML).toContain(h);
    expect(reading.innerHTML.match(/data-rarea-panel=/g)).toHaveLength(10);
    expect(reading.innerHTML).toContain("Astrological factors considered");
    expect(reading.innerHTML).not.toMatch(/undefined|NaN/);
  });
});
