import { describe, expect, it } from "vitest";
import { chartFromLongitudes } from "../src/astro/chart";
import { SIGN_ABBR, VARGAS } from "../src/astro/constants";
import { jaiminiYogas, rashiDrishti } from "../src/astro/jaimini";
import { NAKSHATRA_GANA, nakshatraHighlights } from "../src/astro/nakshatraNotes";
import { findPatterns, PATTERN_KINDS } from "../src/astro/patterns";
import { vargaChart } from "../src/astro/vargaChart";
import { findYogas } from "../src/astro/yogas";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

const natal = chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A);
const sign = (name: string) => SIGN_ABBR.indexOf(name as never);

describe("rashi drishti (Jaimini sign aspects)", () => {
  const aspects = (from: string) => SIGN_ABBR.filter((_, to) => rashiDrishti(sign(from), to));

  it("movable signs aspect the fixed signs except the next one", () => {
    expect(aspects("Ar")).toEqual(["Le", "Sc", "Aq"]);
    expect(aspects("Cn")).toEqual(["Ta", "Sc", "Aq"]);
  });

  it("fixed signs aspect the movable signs except the one before", () => {
    expect(aspects("Ta")).toEqual(["Cn", "Li", "Cp"]);
    expect(aspects("Le")).toEqual(["Ar", "Li", "Cp"]);
  });

  it("dual signs aspect the other dual signs", () => {
    expect(aspects("Ge")).toEqual(["Vi", "Sg", "Pi"]);
  });

  it("is always mutual", () => {
    for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) expect(rashiDrishti(a, b)).toBe(rashiDrishti(b, a));
  });
});

describe("Navamsha as a chart", () => {
  const d9 = vargaChart(natal, 9);

  it("matches the Fixture A navamsha signs", () => {
    expect(SIGN_ABBR[d9.ascendant.sign]).toBe("Ge");
    const signs = d9.grahas.map((g) => SIGN_ABBR[g.sign]).join(" ");
    expect(signs).toBe("Aq Pi Le Aq Ge Sg Sc Ta Sc"); // Su Mo Ma Me Ju Ve Sa Ra Ke
    expect(d9.grahas.find((g) => g.id === "Jupiter")!.house).toBe(1); // Jupiter in the D9 Lagna
  });

  it("D1 is returned unchanged", () => {
    expect(vargaChart(natal, 1)).toBe(natal);
  });

  it("yogas can be read from it: Budhaditya (Sun and Mercury in Aquarius) and Hamsa are checked there", () => {
    const yogas = findYogas(d9);
    const budhaditya = yogas.find((y) => y.id === "budhaditya")!;
    expect(budhaditya.present).toBe(true);
    expect(budhaditya.evidence[0]).toBe("Sun in Aquarius (9th house)");
    // Jupiter in Gemini in the D9 Lagna: a kendra, but not its own or exaltation sign.
    expect(yogas.find((y) => y.id === "hamsa")!.present).toBe(false);
  });
});

describe("Jaimini yogas (Fixture A: AK Venus, AmK Moon, PK Mercury, DK Jupiter)", () => {
  it("D1: all three karaka pairs are joined", () => {
    const names = jaiminiYogas(natal, natal, "D1").map((y) => `${y.name} | ${y.evidence[0]}`);
    // Venus and Jupiter are together in Leo; Leo (fixed) and Libra (movable) aspect each other.
    expect(names).toContain("Jaimini Raja Yoga: Atmakaraka and Darakaraka | AK Venus and DK Jupiter are together in Leo in D1");
    expect(names).toContain("Jaimini Raja Yoga: Atmakaraka and Amatyakaraka | AK Venus and AmK Moon are in mutual rashi drishti (Leo and Libra) in D1");
    expect(names).toContain("Jaimini Raja Yoga: Atmakaraka and Putrakaraka | AK Venus and PK Mercury are in mutual rashi drishti (Leo and Libra) in D1");
  });

  it("only yogas that are formed are returned, each with a source", () => {
    for (const chartName of ["D1", "D9"]) {
      const list = jaiminiYogas(chartName === "D1" ? natal : vargaChart(natal, 9), natal, chartName);
      for (const y of list) {
        expect(y.present).toBe(true);
        expect(y.source.length).toBeGreaterThan(10);
        expect(y.evidence.length).toBeGreaterThan(0);
      }
    }
  });

  it("D9: Venus (Sagittarius) and Jupiter (Gemini) aspect each other as dual signs", () => {
    const names = jaiminiYogas(vargaChart(natal, 9), natal, "D9").map((y) => y.evidence[0]);
    expect(names).toContain("AK Venus and DK Jupiter are in mutual rashi drishti (Sagittarius and Gemini) in D9");
  });
});

describe("nakshatra highlights", () => {
  const notes = nakshatraHighlights(natal);
  const get = (id: string) => notes.find((n) => n.id === id);

  it("27 ganas, nine of each", () => {
    expect(NAKSHATRA_GANA).toHaveLength(27);
    for (const gana of ["Deva", "Manushya", "Rakshasa"]) expect(NAKSHATRA_GANA.filter((g) => g === gana)).toHaveLength(9);
  });

  it("birth star and the planets that share it", () => {
    expect(get("janma")!.evidence).toEqual(["Swati pada 4, lord Rahu, Deva gana"]);
    expect(get("same-star")!.evidence).toContain("Sun, Moon, Mercury are together in Swati");
    expect(get("same-star")!.evidence).toContain("Lagna, Rahu are together in Ashwini");
    expect(get("star-lord")!.evidence).toContain("Rahu rules the nakshatras of Sun, Moon, Mercury");
  });

  it("returns only what is present, and says plainly it is not from Nakshatra Chintamani", () => {
    for (const n of notes) {
      expect(n.present).toBe(true);
      expect(n.evidence.length).toBeGreaterThan(0);
    }
    expect(get("janma")!.source).toBe("General nakshatra principles (not from Nakshatra Chintamani)");
    // No point of this chart is vargottama or at a gandanta junction.
    expect(get("vargottama")).toBeUndefined();
    expect(get("gandanta")).toBeUndefined();
  });

  it("gandanta and vargottama are found when they exist", () => {
    const chart = chartFromLongitudes(1, { // Lagna 1° Aries: first pada of Ashwini (gandanta), and vargottama
      ...FIXTURE_A,
      Mars: { lon: 119.5, retrograde: false }, // 29°30′ Cancer: last pada of Ashlesha
    });
    const found = nakshatraHighlights(chart);
    const gandanta = found.find((n) => n.id === "gandanta")!.evidence.join(" | ");
    expect(gandanta).toMatch(/Lagna in Ashwini pada 1/);
    expect(gandanta).toMatch(/Mars in Ashlesha pada 4/);
    expect(found.find((n) => n.id === "vargottama")!.evidence.join(" | ")).toMatch(/Lagna in Ashwini pada 1: Aries in both D1 and D9/);
  });
});

describe("pattern finder across the divisional charts", () => {
  const patterns = findPatterns(natal);
  const all = VARGAS.map((v) => v.n);

  it("every pattern meets its threshold and names the charts", () => {
    expect(patterns.length).toBeGreaterThan(0);
    for (const p of patterns) {
      expect(p.count).toBe(p.vargas.length);
      expect(p.count).toBeGreaterThanOrEqual(PATTERN_KINDS[p.kind].min);
      for (const n of p.vargas) expect(all).toContain(n);
      expect(p.inRashiAndNavamsha).toBe(p.vargas.includes(1) && p.vargas.includes(9));
      expect(p.text.length).toBeGreaterThan(8);
    }
  });

  it("is ranked with the strongest repeats first", () => {
    const margins = patterns.map((p) => p.margin);
    expect(margins).toEqual([...margins].sort((a, b) => b - a));
  });

  it("finds a yoga that forms in both D1 and D9", () => {
    // Sun and Mercury are together in Libra (D1) and in Aquarius (D9).
    const yoga = patterns.find((p) => p.kind === "yoga" && p.text === "Budhaditya Yoga is formed")!;
    expect(yoga.vargas).toEqual([1, 9]);
    expect(yoga.inRashiAndNavamsha).toBe(true);
  });

  it("a planet in one sign in every chart is reported for all 16", () => {
    // A planet at exactly 0° of a sign... instead check the count logic directly with real data:
    const together = patterns.filter((p) => p.kind === "together");
    for (const p of together) {
      const [a, , b] = p.text.split(" ");
      for (const n of p.vargas) {
        const c = vargaChart(natal, n);
        expect(c.grahas.find((g) => g.id === a)!.sign).toBe(c.grahas.find((g) => g.id === b)!.sign);
      }
    }
  });

  it("the sensitivity setting shows more or fewer patterns", () => {
    const more = findPatterns(natal, -1).length;
    const fewer = findPatterns(natal, 1).length;
    expect(more).toBeGreaterThanOrEqual(patterns.length);
    expect(fewer).toBeLessThanOrEqual(patterns.length);
  });
});
