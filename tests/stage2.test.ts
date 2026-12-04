import { describe, expect, it } from "vitest";
import { dms } from "../src/astro/angles";
import { arudhaPadas } from "../src/astro/arudha";
import { GRAHAS, SIGN_ABBR, VARGAS, type GrahaId } from "../src/astro/constants";
import { charaKarakas, karakamsaSign } from "../src/astro/karakas";
import { vargaDegree, vargaSign } from "../src/astro/vargas";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

const lonOf = (id: GrahaId) => FIXTURE_A[id].lon;
const at = (sign: string, d: number, m = 0, s = 0) => SIGN_ABBR.indexOf(sign as never) * 30 + dms(d, m, s);
const name = (sign: number) => SIGN_ABBR[sign];

describe("Fixture A - varga signs", () => {
  // Order: As Su Mo Ma Me Ju Ve Sa Ra Ke
  const lons = [FIXTURE_A_ASC, ...GRAHAS.map(lonOf)];
  const expected: Record<number, string> = {
    2: "Le Cn Cn Le Le Le Cn Cn Le Le",
    9: "Ge Aq Pi Le Aq Ge Sg Sc Ta Sc",
    10: "Cn Pi Ar Ar Aq Li Ta Pi Ta Sc",
  };
  for (const [n, row] of Object.entries(expected)) {
    it(`D${n}`, () => {
      expect(lons.map((l) => name(vargaSign(l, Number(n)))).join(" ")).toBe(row);
    });
  }
});

describe("varga rules", () => {
  const cases: Array<[number, number, string]> = [
    [1, at("Li", 15), "Li"],
    [2, at("Ar", 14, 59), "Le"], [2, at("Ar", 15), "Cn"], [2, at("Ta", 1), "Cn"], [2, at("Ta", 20), "Le"],
    [3, at("Ar", 5), "Ar"], [3, at("Ar", 15), "Le"], [3, at("Ar", 25), "Sg"], [3, at("Sc", 12), "Pi"],
    [4, at("Ar", 8), "Cn"], [4, at("Ar", 16), "Li"], [4, at("Ar", 23), "Cp"], [4, at("Pi", 29), "Sg"],
    [7, at("Ar", 0), "Ar"], [7, at("Ar", 29), "Li"], [7, at("Ta", 0), "Sc"], [7, at("Ta", 29), "Ta"],
    [9, at("Ar", 0), "Ar"], [9, at("Ta", 0), "Cp"], [9, at("Ge", 0), "Li"], [9, at("Cn", 0), "Cn"],
    [9, at("Sg", 29, 59), "Sg"], [9, at("Pi", 29, 59), "Pi"],
    [10, at("Ar", 0), "Ar"], [10, at("Ta", 0), "Cp"], [10, at("Ta", 29), "Li"], [10, at("Vi", 4), "Ge"],
    [12, at("Pi", 29), "Aq"], [12, at("Le", 2, 30), "Vi"],
    [16, at("Ar", 0), "Ar"], [16, at("Ta", 0), "Le"], [16, at("Ge", 0), "Sg"], [16, at("Cn", 1, 53), "Ta"],
    [20, at("Ar", 0), "Ar"], [20, at("Ta", 0), "Sg"], [20, at("Ge", 0), "Le"], [20, at("Ge", 1, 30), "Vi"],
    [24, at("Ar", 0), "Le"], [24, at("Ta", 0), "Cn"], [24, at("Ta", 1, 15), "Le"],
    [27, at("Ar", 0), "Ar"], [27, at("Ta", 0), "Cn"], [27, at("Ge", 0), "Li"], [27, at("Cn", 0), "Cp"],
    [30, at("Ar", 4), "Ar"], [30, at("Ar", 7), "Aq"], [30, at("Ar", 12), "Sg"], [30, at("Ar", 20), "Ge"], [30, at("Ar", 27), "Li"],
    [30, at("Ta", 4), "Ta"], [30, at("Ta", 7), "Vi"], [30, at("Ta", 15), "Pi"], [30, at("Ta", 22), "Cp"], [30, at("Ta", 27), "Sc"],
    [30, at("Ar", 5), "Aq"], [30, at("Ta", 12), "Pi"],
    [40, at("Ar", 0), "Ar"], [40, at("Ta", 0), "Li"], [40, at("Ar", 0, 45), "Ta"],
    [45, at("Ar", 0), "Ar"], [45, at("Ta", 0), "Le"], [45, at("Ge", 0), "Sg"], [45, at("Ge", 0, 40), "Cp"],
    [60, at("Ar", 0, 40), "Ta"], [60, at("Ar", 29, 59), "Pi"], [60, at("Pi", 0, 10), "Pi"],
  ];
  it.each(cases)("D%i of longitude %f is %s", (n, lon, sign) => {
    expect(name(vargaSign(lon, n))).toBe(sign);
  });

  it("covers all 16 charts in the spec", () => {
    expect(VARGAS.map((v) => v.n)).toEqual([1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60]);
  });

  it("varga degree is (d × N) mod 30, and empty for D30", () => {
    expect(vargaDegree(FIXTURE_A_ASC, 9)).toBeCloseTo((dms(9, 23, 21) * 9) % 30, 9);
    expect(vargaDegree(FIXTURE_A_ASC, 1)).toBeCloseTo(dms(9, 23, 21), 9);
    expect(vargaDegree(FIXTURE_A_ASC, 30)).toBeNull();
  });

  it("exact part boundaries go to the next part", () => {
    expect(name(vargaSign(at("Ar", 3, 20), 9))).toBe("Ta");
    expect(name(vargaSign(at("Ar", 6, 40), 9))).toBe("Ge");
    expect(name(vargaSign(at("Ar", 3), 10))).toBe("Ta");
  });
});

describe("Fixture A - Jaimini", () => {
  const signOf = (id: GrahaId) => Math.floor(lonOf(id) / 30);
  const arudhas = arudhaPadas(Math.floor(FIXTURE_A_ASC / 30), signOf);

  it("arudha padas", () => {
    expect(name(arudhas[0])).toBe("Le"); // AL
    expect(name(arudhas[1])).toBe("Le"); // A2
    expect(name(arudhas[6])).toBe("Ge"); // A7
    expect(name(arudhas[9])).toBe("Ta"); // A10
    expect(name(arudhas[10])).toBe("Ar"); // A11
    expect(name(arudhas[11])).toBe("Cp"); // UL
    expect(arudhas).toHaveLength(12);
  });

  it("an arudha never falls in its own house or the 7th from it", () => {
    for (let lagna = 0; lagna < 12; lagna++) {
      for (let shift = 0; shift < 12; shift++) {
        const a = arudhaPadas(lagna, (id) => (GRAHAS.indexOf(id) * 5 + shift) % 12);
        a.forEach((sign, i) => {
          const house = (lagna + i) % 12;
          expect(sign).not.toBe(house);
          expect(sign).not.toBe((house + 6) % 12);
        });
      }
    }
  });

  it("chara karakas, 7-scheme", () => {
    const k = charaKarakas(lonOf, 7);
    expect(k.map((x) => `${x.karaka} ${x.graha}`)).toEqual([
      "AK Venus", "AmK Moon", "BK Sun", "MK Mars", "PK Mercury", "GK Saturn", "DK Jupiter",
    ]);
    expect(name(karakamsaSign(lonOf, 7))).toBe("Sg");
  });

  it("chara karakas, 8-scheme ranks Rahu by 30° minus its degree", () => {
    const k = charaKarakas(lonOf, 8);
    expect(k).toHaveLength(8);
    // Rahu at 3°43′54″ counts as 26°16′06″: second after Venus (29°32′).
    expect(k.map((x) => `${x.karaka} ${x.graha}`)).toEqual([
      "AK Venus", "AmK Rahu", "BK Moon", "MK Sun", "PiK Mars", "PK Mercury", "GK Saturn", "DK Jupiter",
    ]);
  });
});
