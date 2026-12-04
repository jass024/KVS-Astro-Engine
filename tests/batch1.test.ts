import { describe, expect, it } from "vitest";
import { dms } from "../src/astro/angles";
import { ashtakavarga, AV_CONTRIBUTORS, AV_PLANETS, contributes, KAKSHYA_LORDS, transitAshtakavarga } from "../src/astro/ashtakavarga";
import { chartFromLongitudes } from "../src/astro/chart";
import type { GrahaId } from "../src/astro/constants";
import { ASHTOTTARI, dashaLabel, mahadashas, runningDasha, subPeriods, VIMSHOTTARI, YOGINI } from "../src/astro/dasha";
import {
  compoundRelation, naturalRelation, NATURAL_RELATIONS, PLANETS_7, temporalRelation, vimshopakaBala, VIMSHOPAKA_SCHEMES,
} from "../src/astro/strength";
import { findYogas } from "../src/astro/yogas";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

const DAY = 86400000;
const YEAR = 365.25636;
const lonOf = (id: GrahaId) => FIXTURE_A[id].lon;
const signOf = (id: GrahaId) => Math.floor(lonOf(id) / 30);
const natal = chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("planetary relationships (BPHS)", () => {
  it("natural friendships are as in the classical table", () => {
    expect(naturalRelation("Sun", "Moon")).toBe(1);
    expect(naturalRelation("Sun", "Saturn")).toBe(-1);
    expect(naturalRelation("Sun", "Mercury")).toBe(0);
    expect(NATURAL_RELATIONS.Moon.enemies).toEqual([]);
    expect(naturalRelation("Jupiter", "Venus")).toBe(-1);
    expect(naturalRelation("Venus", "Jupiter")).toBe(0);
    expect(naturalRelation("Saturn", "Mars")).toBe(-1);
    for (const p of PLANETS_7) expect(naturalRelation(p, p)).toBe(0);
  });

  it("temporal friends are in the 2nd, 3rd, 4th, 10th, 11th and 12th", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((h) => temporalRelation(0, h - 1))).toEqual(
      [-1, 1, 1, 1, -1, -1, -1, -1, -1, 1, 1, 1],
    );
  });

  it("compound relationship adds the two", () => {
    // Fixture A: Sun in Libra, Mars in Sagittarius (3rd from the Sun): natural friend + temporal friend.
    expect(compoundRelation("Sun", "Mars", signOf)).toBe("greatFriend");
    // Sun and Venus: natural enemy; Venus in Leo is the 11th from Libra: temporal friend -> neutral.
    expect(compoundRelation("Sun", "Venus", signOf)).toBe("neutral");
    // Sun and Saturn: natural enemy; Saturn in Pisces is the 6th from Libra: temporal enemy -> great enemy.
    expect(compoundRelation("Sun", "Saturn", signOf)).toBe("greatEnemy");
  });
});

describe("Vimshopaka Bala", () => {
  it("every scheme has weights adding up to 20", () => {
    for (const weights of Object.values(VIMSHOPAKA_SCHEMES)) expect(sum(Object.values(weights))).toBeCloseTo(20, 9);
    expect(Object.keys(VIMSHOPAKA_SCHEMES.Shodashavarga)).toHaveLength(16);
  });

  it("scores lie between 5 and 20", () => {
    const result = vimshopakaBala(lonOf);
    expect(result.map((r) => r.planet)).toEqual([...PLANETS_7]);
    for (const r of result) {
      for (const score of Object.values(r.score)) {
        expect(score).toBeGreaterThanOrEqual(5);
        expect(score).toBeLessThanOrEqual(20);
      }
    }
  });

  it("one planet worked by hand: Sun in the Shadvarga scheme", () => {
    const sun = vimshopakaBala(lonOf).find((r) => r.planet === "Sun")!;
    // Sun 15°56′46″ Libra. D1 Libra (Venus), D2 Cancer (Moon), D3 Aquarius (Saturn),
    // D9 Aquarius (Saturn), D12 Aries (Mars), D30 Sagittarius (Jupiter).
    // Venus: neutral (10). Moon in Libra with the Sun: natural friend, temporal enemy -> neutral (10).
    // Saturn: great enemy (5). Mars: great friend (18).
    // Jupiter in Leo (11th from the Sun): natural friend + temporal friend -> great friend (18).
    expect(sun.dignity[1]).toBe("neutral");
    expect(sun.dignity[2]).toBe("neutral");
    expect(sun.dignity[3]).toBe("greatEnemy");
    expect(sun.dignity[9]).toBe("greatEnemy");
    expect(sun.dignity[12]).toBe("greatFriend");
    expect(sun.dignity[30]).toBe("greatFriend");
    expect(sun.score.Shadvarga).toBeCloseTo((6 * 10 + 2 * 10 + 4 * 5 + 5 * 5 + 2 * 18 + 1 * 18) / 20, 9);
  });
});

describe("yoga library on Fixture A (Aries Lagna)", () => {
  const yogas = findYogas(natal);
  const get = (id: string) => yogas.find((y) => y.id === id)!;

  it("every yoga has a source, a rule and evidence", () => {
    expect(yogas.length).toBeGreaterThanOrEqual(24);
    for (const y of yogas) {
      expect(y.source.length, y.id).toBeGreaterThan(5);
      expect(y.rule.length, y.id).toBeGreaterThan(20);
      expect(y.evidence.length, y.id).toBeGreaterThan(0);
    }
    expect(new Set(yogas.map((y) => y.id)).size).toBe(yogas.length);
  });

  it("Budhaditya: Sun and Mercury are both in Libra", () => {
    expect(get("budhaditya").present).toBe(true);
    expect(get("budhaditya").evidence).toEqual(["Sun in Libra (7th house)", "Mercury in Libra (7th house)"]);
  });

  it("Gajakesari is absent: Jupiter is in the 11th from the Moon", () => {
    expect(get("gajakesari").present).toBe(false);
    expect(get("gajakesari").evidence[0]).toBe("Jupiter is in the 11th from the Moon (Leo from Libra)");
  });

  it("no Mahapurusha yoga: none of the five is in own or exaltation sign in a kendra", () => {
    for (const id of ["ruchaka", "bhadra", "hamsa", "malavya", "sasa"]) expect(get(id).present, id).toBe(false);
    // Mercury is in a kendra (7th) but in Libra, which is neither its own nor its exaltation sign.
    expect(get("bhadra").evidence[0]).toBe("Mercury in Libra (7th house): not in own or exaltation sign; a kendra from the Lagna; a kendra from the Moon (1st)");
  });

  it("Raja yoga: 7th lord Venus with 9th lord Jupiter in Leo", () => {
    const raja = get("raja");
    expect(raja.present).toBe(true);
    expect(raja.evidence).toContain("7th lord Venus with 9th lord Jupiter: Venus and Jupiter together in Leo");
    // Mercury rules the 3rd and 6th here, so no pair with Mercury is a raja yoga.
    expect(raja.evidence.join(" ")).not.toMatch(/Mercury/);
  });

  it("Vimala is absent and Kemadruma follows the plain rule", () => {
    expect(get("vimala").present).toBe(false);
    expect(get("vimala").evidence).toEqual(["12th lord Jupiter in Leo (5th house)"]);
    // 2nd from the Moon (Scorpio) and 12th (Virgo) hold none of the five planets.
    expect(get("kemadruma").present).toBe(true);
    expect(get("sunapha").present).toBe(false);
  });

  it("Neecha Bhanga: the Sun is debilitated but neither cancelling planet is in a kendra", () => {
    const nb = get("neecha-bhanga");
    // Venus (lord of Libra) is in the 5th from the Lagna and 11th from the Moon;
    // Saturn (exalted in Libra) is in the 12th from the Lagna and 6th from the Moon.
    expect(nb.present).toBe(false);
    // Phaladeepika 7.27 and 7.28 are checked too (decision of 22 Nov 2026); neither holds here.
    expect(nb.evidence).toEqual(["A planet is debilitated, but none of the cancelling conditions holds"]);
  });

  it("a constructed chart triggers Hamsa and Gajakesari", () => {
    const chart = chartFromLongitudes(5, { // Aries Lagna
      ...FIXTURE_A,
      Jupiter: { lon: 90 + 5, retrograde: false }, // exalted in Cancer, the 4th
      Moon: { lon: 180 + 10, retrograde: false }, // Libra: Jupiter is in the 10th from it
    });
    const found = findYogas(chart);
    expect(found.find((y) => y.id === "hamsa")!.present).toBe(true);
    expect(found.find((y) => y.id === "gajakesari")!.present).toBe(true);
    expect(found.find((y) => y.id === "kala-sarpa")!.present).toBe(false);
  });
});

describe("Yogini dasha", () => {
  it("36-year cycle of eight Yoginis", () => {
    expect(sum(Object.values(YOGINI.years) as number[])).toBe(36);
    expect(YOGINI.order).toHaveLength(8);
    expect(dashaLabel(YOGINI, "Moon")).toBe("Mangala (Moon)");
    expect(dashaLabel(VIMSHOTTARI, "Moon")).toBe("Moon");
  });

  it("starting Yogini from the nakshatra number", () => {
    const startAt = (lon: number) => YOGINI.order[YOGINI.start(lon).index];
    expect(startAt(1)).toBe("Mars"); // Ashwini (1): 1 + 3 = 4 -> Bhramari
    expect(startAt(14)).toBe("Mercury"); // Bharani (2): 5 -> Bhadrika
    expect(startAt(66.7 + 1)).toBe("Moon"); // Ardra (6): 9 -> remainder 1 -> Mangala
    expect(startAt(53.4 + 1)).toBe("Rahu"); // Mrigashira (5): 8 -> remainder 0 -> Sankata
    expect(startAt(FIXTURE_A.Moon.lon)).toBe("Sun"); // Swati (15): 18 -> remainder 2 -> Pingala
  });

  it("balance at birth and the following periods", () => {
    const birth = Date.UTC(1967, 10, 2, 11, 39, 41);
    const mahas = mahadashas(FIXTURE_A.Moon.lon, birth, YEAR, undefined, YOGINI);
    expect(mahas[0].lord).toBe("Sun"); // Pingala, 2 years
    const remaining = dms(0, 34, 50) / dms(13, 20); // part of Swati still to run
    expect((mahas[0].end - birth) / DAY / YEAR).toBeCloseTo(remaining * 2, 6);
    expect(mahas.slice(1, 4).map((p) => p.lord)).toEqual(["Jupiter", "Mars", "Mercury"]);
    expect(mahas[mahas.length - 1].end).toBeGreaterThan(birth + 120 * YEAR * DAY);
    const antar = subPeriods(mahas[1], YOGINI); // Dhanya (Jupiter), 3 years
    expect(antar).toHaveLength(8);
    expect(antar[0].lord).toBe("Jupiter");
    expect((antar[0].end - antar[0].start) / DAY / YEAR).toBeCloseTo((3 * 3) / 36, 9);
    expect(antar[7].end).toBe(mahas[1].end);
    expect(runningDasha(mahas, birth + 10 * YEAR * DAY, 3, YOGINI)).toHaveLength(3);
  });
});

describe("Ashtottari dasha", () => {
  it("108-year cycle of eight lords", () => {
    expect(sum(Object.values(ASHTOTTARI.years) as number[])).toBe(108);
    expect(ASHTOTTARI.order).toEqual(["Sun", "Moon", "Mars", "Mercury", "Saturn", "Jupiter", "Rahu", "Venus"]);
  });

  it("star groups counted from Ardra", () => {
    const lordAt = (lon: number) => ASHTOTTARI.order[ASHTOTTARI.start(lon).index];
    expect(lordAt(66.7 + 1)).toBe("Sun"); // Ardra
    expect(lordAt(120 + 1)).toBe("Moon"); // Magha
    expect(lordAt(FIXTURE_A.Moon.lon)).toBe("Mars"); // Swati
    expect(lordAt(270 + 8)).toBe("Saturn"); // Abhijit
    expect(lordAt(1)).toBe("Rahu"); // Ashwini
    expect(lordAt(40 + 1)).toBe("Venus"); // Rohini
  });

  it("elapsed part: Swati is the third of four stars in the Mars group", () => {
    const { elapsed } = ASHTOTTARI.start(FIXTURE_A.Moon.lon);
    const through = 1 - dms(0, 34, 50) / dms(13, 20);
    expect(elapsed).toBeCloseTo((2 + through) / 4, 9);
    expect(ASHTOTTARI.start(66 + 40 / 60 + 0.0001).elapsed).toBeCloseTo(0, 4); // the very start of Ardra
  });

  it("sub-periods fill the parent and use the 108-year proportion", () => {
    const mahas = mahadashas(FIXTURE_A.Moon.lon, 0, YEAR, undefined, ASHTOTTARI);
    const antar = subPeriods(mahas[1], ASHTOTTARI); // Mercury, 17 years
    expect(mahas[1].lord).toBe("Mercury");
    expect(antar[0].lord).toBe("Mercury");
    expect((antar[0].end - antar[0].start) / DAY / YEAR).toBeCloseTo((17 * 17) / 108, 9);
    for (let i = 1; i < antar.length; i++) expect(antar[i].start).toBe(antar[i - 1].end);
    expect(antar[antar.length - 1].end).toBe(mahas[1].end);
  });
});

describe("Kakshya and Ashtakavarga transit scoring", () => {
  const av = ashtakavarga(signOf, Math.floor(FIXTURE_A_ASC / 30));

  it("eight kakshyas of 3°45′ in the classical order", () => {
    expect(KAKSHYA_LORDS).toEqual(["Saturn", "Jupiter", "Mars", "Sun", "Venus", "Mercury", "Moon", "Lagna"]);
    const lord = (deg: number) => transitAshtakavarga("Saturn", 330 + deg, av, signOf, 0).kakshyaLord;
    expect(lord(0)).toBe("Saturn");
    expect(lord(3.74)).toBe("Saturn");
    expect(lord(3.75)).toBe("Jupiter");
    expect(lord(14)).toBe("Sun"); // 11°15′ to 15°00′
    expect(lord(29.99)).toBe("Lagna");
  });

  it("the bindus in a sign equal the number of contributors who give one", () => {
    for (const planet of AV_PLANETS) {
      for (let sign = 0; sign < 12; sign++) {
        const givers = AV_CONTRIBUTORS.filter((c) => contributes(planet, c, sign, signOf, 0));
        expect(givers.length).toBe(av.bav[planet][sign]);
      }
    }
  });

  it("transit Saturn at 14° Pisces for Fixture A", () => {
    const t = transitAshtakavarga("Saturn", 330 + 14, av, signOf, 0);
    expect(t.bav).toBe(2);
    expect(t.sav).toBe(29);
    expect(t.favourable).toBe(false);
    expect(t.kakshya).toBe(4);
    expect(t.kakshyaLord).toBe("Sun");
    // The Sun (in Libra) gives Saturn a bindu in the 1st, 2nd, 4th, 7th, 8th, 10th and 11th; Pisces is the 6th.
    expect(t.kakshyaBindu).toBe(false);
  });
});
