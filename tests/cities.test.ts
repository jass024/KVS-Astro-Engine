// The place list: every Indian district headquarters and town of 5,000+ people (GeoNames, CC BY 4.0),
// the hand-checked list kept in front, aliases for other spellings, and the paste box.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CITIES, CITY_ALIASES, cityLabel, findCity, PLACE_NAMES } from "../src/astro/cities";
import { parseBirthDetails } from "../src/ui/pasteDetails";

const rows = (file: string) =>
  readFileSync(new URL(`../tools/${file}`, import.meta.url), "utf8")
    .split("\n")
    .filter((l) => l.trim() && !l.startsWith("#"))
    .map((l) => l.split("|").map((x) => x.trim()));

describe("the list", () => {
  it("holds thousands of places with unique names and coordinates inside India", () => {
    expect(CITIES.length).toBeGreaterThan(6500);
    const names = CITIES.map((c) => c.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
    for (const c of CITIES.filter((x) => x.offsetMinutes === 330)) {
      expect(c.lat, c.name).toBeGreaterThan(6);
      expect(c.lat, c.name).toBeLessThan(37.5);
      expect(c.lon, c.name).toBeGreaterThan(68);
      expect(c.lon, c.name).toBeLessThan(97.5);
    }
  });

  it("keeps the hand-checked (AstroSage) coordinates in front", () => {
    const b = findCity("Bikaner")!;
    expect([b.lat, b.lon]).toEqual([28.0167, 73.375]);
    expect(findCity("Bikaner, Rajasthan")).toBe(b);
    expect(cityLabel(b)).toBe("Bikaner, Rajasthan");
    expect(CITIES.filter((c) => c.name.startsWith("Bikaner"))).toHaveLength(1);
  });

  it("keeps foreign capitals' names for the capitals", () => {
    expect(findCity("Dhaka")!.region).toBe("Bangladesh");
    expect(findCity("Dhaka, Bihar")!.region).toBe("Bihar");
    expect(findCity("Doha")!.region).toBe("Qatar");
  });

  it("tells apart towns that share a name", () => {
    const bihar = findCity("Aurangabad, Bihar")!;
    const maha = findCity("Aurangabad, Maharashtra")!;
    expect([bihar.region, maha.region]).toEqual(["Bihar", "Maharashtra"]);
    expect(cityLabel(maha)).toBe("Aurangabad, Maharashtra");
    // Two district headquarters of one name in one state both carry their district.
    expect(findCity("Akbarpur, Ambedkar Nagar, Uttar Pradesh")!.lon).toBeCloseTo(82.534, 2);
    expect(findCity("Akbarpur, Kanpur Dehat, Uttar Pradesh")!.lon).toBeCloseTo(79.949, 2);
    expect(findCity("Akbarpur, Uttar Pradesh")).toBeNull();
  });

  it("finds places by old names and other spellings", () => {
    expect(findCity("Bombay")!.name).toBe("Mumbai");
    expect(findCity("Gurgaon")!.name).toBe("Gurugram");
    expect(findCity("Belgaum")!.name).toBe("Belagavi");
    expect(findCity("Kyelang")!.name).toBe("Keylong");
    expect(findCity("Kulu")!.name).toBe("Kullu");
    expect(findCity("Nimach")!.name).toBe("Neemuch");
    expect(findCity("Neemuch")!.region).toBe("Madhya Pradesh");
    expect(findCity("Chapra, Bihar")!.name).toBe("Chhapra, Bihar");
    expect(CITY_ALIASES.length).toBeGreaterThan(100);
    expect(PLACE_NAMES.length).toBe(CITIES.length + CITY_ALIASES.length);
  });

  it("uses the corrected points, not GeoNames' misplaced duplicates", () => {
    const near = (name: string, lat: number, lon: number) => {
      const c = findCity(name)!;
      expect(Math.abs(c.lat - lat) + Math.abs(c.lon - lon), name).toBeLessThan(0.03);
    };
    near("Tiruvallur", 13.144, 79.909); // not Thiruvarur, 300 km south
    near("Sibsagar", 26.984, 94.638); // not Jorhat
    near("Mangaldoi", 26.43, 92.03); // not Tezpur
    near("Kothagudem", 17.55, 80.62);
    near("Hamren", 25.923, 92.608);
    near("Aalo", 28.171, 94.8);
    near("Champhai", 23.456, 93.329);
    near("New Tehri", 30.377, 78.437);
    near("Fatehgarh Sahib", 30.647, 76.393);
    for (const gone of ["Jining", "Ngur", "Shahdara"]) expect(findCity(gone), gone).toBeNull();
  });
});

describe("every district headquarters", () => {
  const hq = rows("india_district_hq.txt");
  const report = rows("india_hq_places.txt");

  it("has a row in the check list, and only the four without coordinates are missing", () => {
    expect(hq).toHaveLength(789);
    expect(report).toHaveLength(789);
    expect(report.filter((r) => r[6] === "none").map((r) => r[2])).toEqual([
      "Napangphung", "Sankardev Nagar", "Vasant Vihar", "Rajouri Garden",
    ]);
  });

  it("is in the place list where the check list says, in the right state", () => {
    const wrong: string[] = [];
    for (const [state, district, name, shown, lat, lon, how] of report) {
      if (how === "none") continue;
      const c = findCity(shown.replace(" (hand-checked list)", ""));
      const stateOk = c && (c.region === state || (state === "Delhi" && c.region === "Delhi"));
      if (!c || !stateOk || Math.abs(c.lat - Number(lat)) > 1e-4 || Math.abs(c.lon - Number(lon)) > 1e-4)
        wrong.push(`${name} (${district}, ${state}) -> ${shown}: ${c ? `${c.region} ${c.lat},${c.lon}` : "not found"}`);
    }
    expect(wrong).toEqual([]);
  });

  it("can be found by the name in the district list", () => {
    // The district list gives the district's own name as headquarters for these two; the offices are
    // in Ramanagara and Bhinga (22-40 km away), so the names are not made aliases: someone born in
    // south Bengaluru or in Shravasti town must not land there.
    const notAliased = ["Bengaluru South", "Shravasti"];
    const lost: string[] = [];
    for (const [state, district, name, , , , how] of report) {
      if (how === "none" || notAliased.includes(name)) continue;
      const n = name.replace(/\s*\(.*\)/, "");
      if (!findCity(n) && !findCity(`${n}, ${state}`) && !findCity(`${n}, ${district}, ${state}`)) lost.push(`${n} (${state})`);
    }
    expect(lost).toEqual([]);
  });
});

describe("the paste box with thousands of names", () => {
  it("finds the place, and short town names do not hijack other words", () => {
    expect(parseBirthDetails("Name: Una Sharma, DOB 02/04/1998, 10:06 pm, Place: Bikaner", PLACE_NAMES).city).toBe("Bikaner");
    expect(parseBirthDetails("Born in Phalodi on 2 April 1998 at 10:06 pm", PLACE_NAMES).city).toBe("Phalodi");
    expect(parseBirthDetails("Ravi was born on 2 April 1998 at 10:06 pm in Bombay", PLACE_NAMES).city).toBe("Bombay");
  });

  it("reads a town with its state, with or without a comma", () => {
    expect(parseBirthDetails("DOB 2/4/1998 10:06 pm, place of birth: Mau, Uttar Pradesh", PLACE_NAMES).city).toBe("Mau, Uttar Pradesh");
    expect(parseBirthDetails("DOB 2/4/1998 10:06 pm, place of birth: Mau Uttar Pradesh", PLACE_NAMES).city).toBe("Mau, Uttar Pradesh");
  });

  it("leaves a name shared by several towns for the user to pick", () => {
    const p = parseBirthDetails("DOB 2/4/1998 10:06 pm, place of birth: Mau", PLACE_NAMES);
    expect(p.city).toBeUndefined();
    expect(p.placeText).toBe("Mau");
  });
});
