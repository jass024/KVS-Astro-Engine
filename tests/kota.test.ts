import { describe, expect, it } from "vitest";
import { dms } from "../src/astro/angles";
import { chartFromLongitudes, type RawPosition } from "../src/astro/chart";
import { GRAHAS, type GrahaId } from "../src/astro/constants";
import { KOTA_ZONES, kotaChakra, kotaPlace, nakshatra28, NAKSHATRAS_28, NAKSHATRAS_28_SHORT } from "../src/astro/kota";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

const name = (lon: number) => NAKSHATRAS_28[nakshatra28(lon)];
const CP = 270; // 0° Capricorn

describe("28-nakshatra scheme with Abhijit", () => {
  it("has 28 names and Abhijit between Uttara Ashadha and Shravana", () => {
    expect(NAKSHATRAS_28).toHaveLength(28);
    expect(NAKSHATRAS_28_SHORT).toHaveLength(28);
    expect(NAKSHATRAS_28.slice(20, 23)).toEqual(["Uttara Ashadha", "Abhijit", "Shravana"]);
  });

  it("Abhijit runs from 6°40′ to 10°53′20″ Capricorn", () => {
    expect(name(CP + dms(6, 39, 59))).toBe("Uttara Ashadha");
    expect(name(CP + dms(6, 40))).toBe("Abhijit");
    expect(name(CP + dms(10, 53, 19))).toBe("Abhijit");
    expect(name(CP + dms(10, 53, 21))).toBe("Shravana");
  });

  it("all other stars are unchanged", () => {
    expect(name(0)).toBe("Ashwini");
    expect(name(dms(13, 20))).toBe("Bharani");
    expect(name(FIXTURE_A.Moon.lon)).toBe("Swati");
    expect(name(CP + 20)).toBe("Shravana");
    expect(name(CP + dms(23, 20))).toBe("Dhanishta");
    expect(name(359.9)).toBe("Revati");
  });
});

describe("zones of the fort", () => {
  it("28 counts split 4 + 8 + 8 + 8 with nothing repeated", () => {
    const all = Object.values(KOTA_ZONES).flat();
    expect(all).toHaveLength(28);
    expect([...all].sort((a, b) => a - b)).toEqual(Array.from({ length: 28 }, (_, i) => i + 1));
    expect(KOTA_ZONES.Stambha).toEqual([4, 11, 18, 25]);
  });

  it("each side goes outside, wall, inside, pillar, inside, wall, outside", () => {
    const zones = [1, 2, 3, 4, 5, 6, 7].map((c) => kotaPlace(c).zone);
    expect(zones).toEqual(["Bahya", "Prakara", "Madhya", "Stambha", "Madhya", "Prakara", "Bahya"]);
    for (const offset of [7, 14, 21]) {
      expect([1, 2, 3, 4, 5, 6, 7].map((c) => kotaPlace(c + offset).zone)).toEqual(zones);
    }
  });

  it("entry is along the corner line, exit along the side", () => {
    expect(kotaPlace(1)).toMatchObject({ path: "entry", line: "North-east" });
    expect(kotaPlace(4)).toMatchObject({ path: "pillar", line: "East", zone: "Stambha" });
    expect(kotaPlace(7)).toMatchObject({ path: "exit", line: "East" });
    expect(kotaPlace(8)).toMatchObject({ path: "entry", line: "South-east" });
    expect(kotaPlace(14)).toMatchObject({ path: "exit", line: "South" });
    expect(kotaPlace(22)).toMatchObject({ path: "entry", line: "North-west" });
    expect(kotaPlace(28)).toMatchObject({ path: "exit", line: "North", zone: "Bahya" });
  });
});

describe("Kota Chakra of Fixture A (Moon in Swati, Libra)", () => {
  const natal = chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A);

  function withPlanets(places: Partial<Record<GrahaId, { lon: number; retrograde?: boolean }>>) {
    const raw = {} as Record<GrahaId, RawPosition>;
    for (const id of GRAHAS) raw[id] = { lon: places[id]?.lon ?? 0, retrograde: places[id]?.retrograde ?? false };
    return kotaChakra(natal, chartFromLongitudes(FIXTURE_A_ASC, raw).grahas);
  }

  it("starts from the birth star and names Venus as Kota Swami", () => {
    const kota = withPlanets({});
    expect(NAKSHATRAS_28[kota.janma]).toBe("Swati");
    expect(kota.kotaSwami).toBe("Venus"); // lord of Libra
    expect(kota.cells).toHaveLength(28);
    expect(NAKSHATRAS_28[kota.cells[0].nakshatra]).toBe("Swati");
    expect(NAKSHATRAS_28[kota.cells[3].nakshatra]).toBe("Jyeshtha"); // 4th from Swati: a pillar star
    expect(kota.cells[3].zone).toBe("Stambha");
    // Abhijit is counted: Swati(1) ... Uttara Ashadha(7), Abhijit(8), Shravana(9).
    expect(NAKSHATRAS_28[kota.cells[7].nakshatra]).toBe("Abhijit");
    expect(NAKSHATRAS_28[kota.cells[8].nakshatra]).toBe("Shravana");
  });

  it("places a planet by its count from the birth star", () => {
    const kota = withPlanets({
      Saturn: { lon: 330 + 14 }, // 14° Pisces = Uttara Bhadrapada
      Jupiter: { lon: 120 + 1.5 }, // Magha
    });
    const saturn = kota.planets.find((p) => p.id === "Saturn")!;
    // Swati is star 15 of 28 (index 14); Uttara Bhadrapada is index 26: count 13.
    expect(saturn.count).toBe(13);
    expect(saturn).toMatchObject({ zone: "Prakara", path: "exit", line: "South", motion: "outward" });
    const jupiter = kota.planets.find((p) => p.id === "Jupiter")!;
    // Magha is index 9: (9 - 14 + 28) % 28 + 1 = 24.
    expect(jupiter.count).toBe(24);
    expect(jupiter).toMatchObject({ zone: "Madhya", path: "entry", line: "North-west", motion: "inward" });
    expect(kota.cells[12].planets.map((p) => p.id)).toContain("Saturn");
  });

  it("a retrograde planet moves the other way", () => {
    const kota = withPlanets({ Saturn: { lon: 330 + 14, retrograde: true }, Mars: { lon: 232 } }); // Mars in Jyeshtha
    expect(kota.planets.find((p) => p.id === "Saturn")!.motion).toBe("inward");
    expect(kota.planets.find((p) => p.id === "Mars")!).toMatchObject({ zone: "Stambha", motion: "in the pillar" });
  });

  it("marks the Kota Swami", () => {
    const kota = withPlanets({});
    expect(kota.planets.filter((p) => p.isKotaSwami).map((p) => p.id)).toEqual(["Venus"]);
  });
});
