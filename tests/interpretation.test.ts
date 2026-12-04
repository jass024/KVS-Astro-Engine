import { describe, expect, it } from "vitest";
import { chartFromLongitudes, computeChart, DEFAULT_SETTINGS, type RawPosition } from "../src/astro/chart";
import { CITIES, findCity } from "../src/astro/cities";
import { SIGN_LORD, SIGNS, SIGNS_SANSKRIT, type GrahaId } from "../src/astro/constants";
import { DOSHA_YOGA_IDS, detectedYogas, findDoshas, MANGAL_DOSHA_HOUSES } from "../src/astro/doshas";
import {
  chartSummary, dashaBadge, functionalNature, HOUSE_MEANING, HOUSE_SHORT, housesRuled, listOrdinals,
  NAKSHATRA_INFO, readDashaLord, readRunningDasha, SIGN_BODY, SIGN_TEMPERAMENT, type Rich,
} from "../src/astro/interpretation";
import { mahadashas, runningDasha } from "../src/astro/dasha";
import { shadbala } from "../src/astro/shadbala";
import { localToUtc } from "../src/astro/time";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

const text = (rich: Rich) => rich.map((p) => (typeof p === "string" ? p : p.b)).join("");
const bold = (rich: Rich) => rich.filter((p): p is { b: string } => typeof p !== "string").map((p) => p.b);
const sign = (name: string) => SIGNS.indexOf(name as never);

/** Virgo rising at 28°32′ with the placements of the user's example. */
function virgoChart(): ReturnType<typeof chartFromLongitudes> {
  const at = (s: string, deg: number) => sign(s) * 30 + deg;
  const raw: Record<GrahaId, RawPosition> = {
    Sun: { lon: at("Gemini", 25), retrograde: false }, // close to Mercury, more than 11° from Jupiter
    Moon: { lon: at("Pisces", 2), retrograde: false }, // Purva Bhadrapada pada 4
    Mars: { lon: at("Leo", 10), retrograde: false },
    Mercury: { lon: at("Cancer", 1), retrograde: true }, // vargottama, combust
    Jupiter: { lon: at("Cancer", 10), retrograde: false }, // exalted
    Venus: { lon: at("Gemini", 20), retrograde: false },
    Saturn: { lon: at("Aries", 5), retrograde: false },
    Rahu: { lon: at("Aquarius", 15), retrograde: true }, // 6th from Virgo
    Ketu: { lon: at("Leo", 15), retrograde: true },
  };
  return chartFromLongitudes(at("Virgo", 28.539), raw);
}

describe("data tables", () => {
  it("cover every sign, house and nakshatra", () => {
    expect(SIGN_TEMPERAMENT).toHaveLength(12);
    expect(SIGN_BODY).toHaveLength(12);
    expect(SIGNS_SANSKRIT).toHaveLength(12);
    expect(NAKSHATRA_INFO).toHaveLength(27);
    for (let h = 1; h <= 12; h++) {
      expect(HOUSE_MEANING[h].length).toBeGreaterThan(8);
      expect(HOUSE_SHORT[h].length).toBeGreaterThan(3);
    }
    expect(SIGNS_SANSKRIT[5]).toBe("Kanyā");
  });

  it("every city has a state or country", () => {
    for (const c of CITIES) expect(c.region, c.name).not.toBe("");
    expect(findCity("Meerut")!.region).toBe("Uttar Pradesh");
    expect(findCity("Bikaner")!.region).toBe("Rajasthan");
    expect(findCity("London")!.region).toBe("United Kingdom");
  });

  it("ordinal lists read naturally", () => {
    expect(listOrdinals([4, 7])).toBe("4th and 7th");
    expect(listOrdinals([1, 4, 9])).toBe("1st, 4th and 9th");
    expect(listOrdinals([11])).toBe("11th");
  });
});

describe("functional nature (BPHS rules)", () => {
  const cls = (planet: string, lagna: string) => functionalNature(planet as never, sign(lagna)).cls;

  it("the classical yogakarakas", () => {
    expect(cls("Saturn", "Taurus")).toBe("yogakaraka");
    expect(cls("Saturn", "Libra")).toBe("yogakaraka");
    expect(cls("Mars", "Cancer")).toBe("yogakaraka");
    expect(cls("Mars", "Leo")).toBe("yogakaraka");
    expect(cls("Venus", "Capricorn")).toBe("yogakaraka");
    expect(cls("Venus", "Aquarius")).toBe("yogakaraka");
  });

  it("Virgo lagna: Mercury benefic, Jupiter neutral, Saturn mixed, Mars malefic, Venus benefic", () => {
    expect(cls("Mercury", "Virgo")).toBe("benefic");
    expect(cls("Jupiter", "Virgo")).toBe("neutral"); // rules the 4th and 7th only
    expect(functionalNature("Jupiter", sign("Virgo")).reason).toMatch(/natural benefic ruling only kendras/);
    expect(cls("Saturn", "Virgo")).toBe("mixed"); // 5th and 6th
    expect(cls("Mars", "Virgo")).toBe("malefic"); // 3rd and 8th
    expect(cls("Venus", "Virgo")).toBe("benefic"); // 2nd and 9th
    expect(cls("Moon", "Virgo")).toBe("malefic"); // 11th
    expect(cls("Sun", "Virgo")).toBe("neutral"); // 12th
  });

  it("other well-known cases", () => {
    expect(cls("Jupiter", "Leo")).toBe("mixed"); // 5th and 8th
    expect(cls("Jupiter", "Taurus")).toBe("malefic"); // 8th and 11th
    expect(cls("Saturn", "Aries")).toBe("malefic"); // 10th and 11th
    expect(cls("Jupiter", "Aries")).toBe("benefic"); // 9th and 12th
    expect(cls("Venus", "Taurus")).toBe("benefic"); // lagna lord, also 6th
    expect(cls("Mars", "Aries")).toBe("benefic"); // lagna lord, also 8th
    expect(cls("Moon", "Sagittarius")).toBe("neutral"); // 8th only: the Moon has no 8th-lord blemish
  });

  it("houses ruled are counted from the Lagna", () => {
    expect(housesRuled("Jupiter", sign("Virgo"))).toEqual([4, 7]);
    expect(housesRuled("Saturn", sign("Virgo"))).toEqual([5, 6]);
    expect(housesRuled("Rahu", sign("Virgo"))).toEqual([]);
  });
});

describe("dasha badges (this tool's summary label)", () => {
  const plain = { dignity: "", dignityScore: 0, vargottama: false, combust: false, retrograde: false, shadbala: null };
  it("follow the documented rule", () => {
    expect(dashaBadge("neutral", { ...plain, dignityScore: 1 })).toBe("Supportive");
    expect(dashaBadge("neutral", plain)).toBe("Neutral");
    expect(dashaBadge("mixed", plain)).toBe("Mixed");
    expect(dashaBadge("mixed", { ...plain, dignityScore: -1 })).toBe("Challenging");
    expect(dashaBadge("malefic", plain)).toBe("Challenging");
    expect(dashaBadge("malefic", { ...plain, dignityScore: 1 })).toBe("Neutral");
    expect(dashaBadge("benefic", { ...plain, combust: true })).toBe("Neutral");
    expect(dashaBadge("yogakaraka", { ...plain, dignityScore: -1 })).toBe("Supportive");
    expect(dashaBadge("mixed", null)).toBe("Mixed");
  });
});

describe("chart summary of a Virgo chart", () => {
  const chart = virgoChart();
  const summary = chartSummary(chart, null);

  it("ascendant overview", () => {
    const t = text(summary.ascendant);
    expect(t).toMatch(/^Virgo lagna \(Kanyā\), a dual, earth sign\. Analytical, precise and service-minded/);
    expect(t).toMatch(/governs the waist and intestines/);
    expect(t).toMatch(/Mercury is the lagna lord\.$/);
    expect(bold(summary.ascendant)).toContain("Virgo lagna");
  });

  it("lagna lord analysis: placement, conditions and the house meaning", () => {
    const t = text(summary.lagnaLord);
    expect(t).toMatch(/^Lagna lord Mercury is in the 11th \(Cancer\) — in a great enemy's sign, vargottama, combust, retrograde\./);
    expect(t).toMatch(/directs life energy towards gains, income, networks, elder siblings and fulfilment of desires/);
    expect(bold(summary.lagnaLord)).toEqual(["Lagna lord Mercury", "11th", "Cancer"]);
  });

  it("Moon and nakshatra", () => {
    const t = text(summary.moon);
    expect(t).toMatch(/^Moon in Pisces, Purva Bhadrapada nakshatra \(pada 4\)\./);
    expect(t).toMatch(/Aja Ekapada/);
    expect(t).toMatch(/fiery and idealistic; intensity, sacrifice and radical transformation/);
    expect(t).toMatch(/starts from Jupiter\.$/);
  });

  it("without a birth place, strength falls back to Vimshopaka and says so", () => {
    expect(summary.strengthSource).toBe("vimshopaka");
    expect(text(summary.strength)).toMatch(/^Shadbala needs the birth place/);
  });
});

describe("dasha readings for the Virgo chart", () => {
  const chart = virgoChart();

  it("Jupiter: rules 4th and 7th, sits in the 11th, neutral but exalted, so Supportive", () => {
    const r = readDashaLord("Jupiter", chart, null);
    expect(r.badge).toBe("Supportive");
    expect(text(r.text)).toMatch(/^Jupiter rules the 4th and 7th and sits in the 11th \(Cancer\); functionally neutral for this lagna .* — exalted/);
    expect(r.activates.map((a) => `${a.area} (${a.house})`)).toEqual(["home (4)", "marriage (7)", "gains, income (11)"]);
  });

  it("Rahu in the 6th acts for its dispositor Saturn, which is mixed for Virgo", () => {
    const r = readDashaLord("Rahu", chart, null);
    expect(r.badge).toBe("Mixed");
    expect(text(r.text)).toMatch(/^Rahu is a node and sits in the 6th \(Aquarius\) — acts for its dispositor Saturn \(in the 8th house\), which is functionally mixed/);
    expect(r.activates).toEqual([{ house: 6, area: "enemies, disease" }]);
  });
});

describe("summary and dasha from a calculated chart (Bikaner, 1998)", () => {
  const utc = localToUtc({ year: 1998, month: 4, day: 2, hour: 22, minute: 6, utcOffsetMinutes: 330 });
  const city = findCity("Bikaner")!;
  const chart = computeChart(utc, city.lat, city.lon);
  const sb = shadbala({ chart, birthUtc: utc, latitude: city.lat, longitude: city.lon, settings: DEFAULT_SETTINGS });

  it("strength comes from Shadbala: three strongest and two weakest, in order", () => {
    const s = chartSummary(chart, sb);
    expect(s.strengthSource).toBe("shadbala");
    const ranked = [...sb.planets].sort((a, b) => b.ratio - a.ratio);
    const expected = `Strongest planets by Shadbala: ${ranked.slice(0, 3).map((p) => `${p.planet} (${p.ratio.toFixed(2)}×)`).join(", ")}. ` +
      `Weakest: ${ranked.slice(-2).map((p) => `${p.planet} (${p.ratio.toFixed(2)}×)`).join(", ")}.`;
    expect(text(s.strength)).toBe(expected);
    expect(text(s.lagnaLord)).toMatch(/Shadbala \d\.\d\d×/);
  });

  it("five levels of the running Vimshottari dasha, each with a reading", () => {
    const moon = chart.grahas.find((g) => g.id === "Moon")!.lon;
    const mahas = mahadashas(moon, utc.getTime(), 365.25636);
    const running = runningDasha(mahas, Date.UTC(2026, 10, 21), 5);
    expect(running.map((p) => p.level)).toEqual([1, 2, 3, 4, 5]);
    const readings = readRunningDasha(running, chart, sb);
    for (const r of readings) {
      expect(["Supportive", "Neutral", "Mixed", "Challenging"]).toContain(r.badge);
      expect(r.activates.length).toBeGreaterThan(0);
      expect(text(r.text)).toMatch(new RegExp(`^${r.planet} `));
    }
    // The Mahadasha card's houses are those the lord rules plus the one it occupies.
    const maha = readings[0];
    if (maha.planet !== "Rahu" && maha.planet !== "Ketu") {
      const ruled = housesRuled(maha.planet, chart.ascendant.sign);
      const occupied = chart.grahas.find((g) => g.id === maha.planet)!.house;
      expect(maha.activates.map((a) => a.house)).toEqual([...new Set([...ruled, occupied])].sort((a, b) => a - b));
    }
  });
});

describe("doshas and the yoga count", () => {
  const natal = chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A); // Aries Lagna, Mars in Sagittarius (9th)

  it("Fixture A: no Mangal dosha, Grahan dosha with Ketu, and Kemadruma formed but cancelled", () => {
    const doshas = findDoshas(natal);
    const ids = doshas.map((d) => d.id);
    expect(ids).not.toContain("mangal");
    expect(ids).toContain("grahan");
    expect(doshas.find((d) => d.id === "grahan")!.evidence).toEqual(["Sun and Ketu together in Libra", "Moon and Ketu together in Libra"]);
    // The Moon is joined by Mercury: cancelled (BPHS 37.11–13; Brihat Jataka 13.3; decision of 22 Nov 2026).
    const kema = doshas.find((d) => d.id === "kemadruma")!;
    expect(kema.name).toBe("Kemadruma Dosha (cancelled)");
    expect(kema.cancelled!.join(" ")).toMatch(/The Moon is joined by Mercury/);
    for (const d of doshas) expect(d.present).toBe(true);
  });

  it("Mangal dosha when Mars is in a dosha house from the Lagna", () => {
    expect(MANGAL_DOSHA_HOUSES).toEqual([1, 2, 4, 7, 8, 12]);
    const withMars = chartFromLongitudes(FIXTURE_A_ASC, { ...FIXTURE_A, Mars: { lon: 100, retrograde: false } }); // Cancer = 4th
    const mangal = findDoshas(withMars).find((d) => d.id === "mangal")!;
    expect(mangal.evidence[0]).toBe("Mars is in Cancer, the 4th from the Lagna");
    expect(mangal.evidence[1]).toMatch(/^From the Moon: Mars is in the 10th$/);
  });

  it("the yoga count adds D1, D9 and Jaimini Raja Yogas, and never counts doshas", () => {
    const y = detectedYogas(natal);
    expect(y.counts.total).toBe(y.rashi.length + y.navamsha.length + y.jaimini.filter((j) => j.id.startsWith("jaimini-")).length);
    for (const list of [y.rashi, y.navamsha]) for (const yoga of list) expect(DOSHA_YOGA_IDS).not.toContain(yoga.id);
    expect(y.rashi.map((r) => r.id)).toContain("budhaditya");
    expect(y.counts.jaimini).toBeGreaterThan(0);
  });
});

describe("sign lords used by the engine", () => {
  it("Virgo is ruled by Mercury and Pisces by Jupiter", () => {
    expect(SIGN_LORD[sign("Virgo")]).toBe("Mercury");
    expect(SIGN_LORD[sign("Pisces")]).toBe("Jupiter");
  });
});
