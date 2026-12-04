// The rule changes the astrologer chose on 22 Nov 2026 after the classical check, each pinned
// to the verse it follows. Small hand-made charts isolate each rule.

import { describe, expect, it } from "vitest";
import { chartFromLongitudes, type RawPosition } from "../src/astro/chart";
import { SIGNS, type GrahaId } from "../src/astro/constants";
import { gochara } from "../src/astro/gochara";
import { mercuryMaleficCompany, naturalNature } from "../src/astro/nature";
import { findYogas } from "../src/astro/yogas";

const sign = (name: string) => SIGNS.indexOf(name as never);
const at = (s: string, deg: number) => sign(s) * 30 + deg;

/** A chart from sign placements; everything not given goes to quiet default places. */
function chart(lagna: string, place: Partial<Record<GrahaId, [string, number]>>) {
  const base: Record<GrahaId, [string, number]> = {
    Sun: ["Aries", 10], Moon: ["Taurus", 10], Mars: ["Gemini", 10], Mercury: ["Aries", 20], Jupiter: ["Cancer", 10],
    Venus: ["Pisces", 10], Saturn: ["Libra", 10], Rahu: ["Leo", 10], Ketu: ["Aquarius", 10],
  };
  const raw = {} as Record<GrahaId, RawPosition>;
  for (const id of Object.keys(base) as GrahaId[]) {
    const [s, d] = place[id] ?? base[id];
    raw[id] = { lon: at(s, d), retrograde: id === "Rahu" || id === "Ketu" };
  }
  return chartFromLongitudes(at(lagna, 15), raw);
}
const yoga = (c: ReturnType<typeof chart>, id: string) => findYogas(c).find((y) => y.id === id)!;

describe("Mercury with a malefic is a malefic (Phaladeepika 2.27, Brihat Jataka 2.5)", () => {
  it("alone it is a benefic; joined by the Sun, Saturn or a waning Moon it is a malefic", () => {
    const alone = chart("Aries", { Mercury: ["Gemini", 5], Mars: ["Leo", 5] });
    expect(naturalNature("Mercury", alone)).toBe("benefic");
    const withSun = chart("Aries", { Mercury: ["Aries", 20] }); // the Sun is in Aries too
    expect(mercuryMaleficCompany(withSun)).toEqual(["Sun"]);
    expect(naturalNature("Mercury", withSun)).toBe("malefic");
    // Waning Moon (more than 180° ahead of the Sun) joined with Mercury.
    const waning = chart("Aries", { Sun: ["Aries", 1], Moon: ["Capricorn", 10], Mercury: ["Capricorn", 20] });
    expect(naturalNature("Moon", waning)).toBe("malefic");
    expect(naturalNature("Mercury", waning)).toBe("malefic");
    expect(naturalNature("Jupiter", waning)).toBe("benefic");
  });
});

describe("Kemadruma cancellation (BPHS 37.11–13, Brihat Jataka 13.3)", () => {
  // Moon in Leo (5th from an Aries Lagna); nothing in Cancer or Virgo.
  const quiet: Partial<Record<GrahaId, [string, number]>> = {
    Moon: ["Leo", 10], Sun: ["Aries", 10], Mars: ["Gemini", 10], Mercury: ["Aries", 20], Jupiter: ["Libra", 10],
    Venus: ["Pisces", 10], Saturn: ["Sagittarius", 10], Rahu: ["Libra", 20], Ketu: ["Aries", 20],
  };
  it("formed and not cancelled when no planet joins the Moon or sits in a kendra from it", () => {
    const k = yoga(chart("Aries", quiet), "kemadruma");
    expect(k.present).toBe(true);
    expect(k.cancelled).toBeUndefined();
  });
  it("cancelled by a planet in a kendra from the Moon", () => {
    const k = yoga(chart("Aries", { ...quiet, Saturn: ["Aquarius", 10] }), "kemadruma"); // 7th from Leo
    expect(k.present).toBe(true);
    expect(k.cancelled).toEqual(["Saturn is in a kendra from the Moon (BPHS 37.11–13; Phaladeepika 6.5, translator's note)"]);
  });
  it("cancelled when the Moon is in a kendra from the Lagna", () => {
    const k = yoga(chart("Taurus", quiet), "kemadruma"); // Leo is the 4th from Taurus
    expect(k.cancelled!.join(" ")).toMatch(/The Moon is in a kendra from the Lagna, the 4th \(Brihat Jataka 13\.3\)/);
  });
});

describe("Adhi yoga also from the Lagna (Phaladeepika 6.42)", () => {
  it("Mercury, Jupiter and Venus in the 6th, 7th and 8th from the Lagna only", () => {
    // Aries Lagna: Virgo 6th, Libra 7th, Scorpio 8th. The Moon in Aries: same houses from the Moon too, so move the Moon.
    const c = chart("Aries", { Mercury: ["Virgo", 5], Jupiter: ["Libra", 5], Venus: ["Scorpio", 5], Moon: ["Gemini", 5], Sun: ["Leo", 10] });
    const a = yoga(c, "adhi");
    expect(a.present).toBe(true);
    expect(a.name).toBe("Adhi Yoga (from the Lagna)");
  });
});

describe("Pancha Mahapurusha also from the Moon (Phaladeepika 6.4)", () => {
  it("Jupiter in Cancer, a kendra from the Moon but not from the Lagna", () => {
    const c = chart("Taurus", { Jupiter: ["Cancer", 10], Moon: ["Aries", 10] }); // Cancer: 3rd from Taurus, 4th from Aries
    const h = yoga(c, "hamsa");
    expect(h.present).toBe(true);
    expect(h.name).toBe("Hamsa Yoga (from the Moon)");
  });
});

describe("Vesi, Vasi, Ubhayachari labelled (Phaladeepika 6.8)", () => {
  it("Shubha with a benefic, Papa with a malefic", () => {
    const shubha = yoga(chart("Aries", { Sun: ["Aries", 10], Jupiter: ["Taurus", 10], Mercury: ["Leo", 5], Venus: ["Leo", 15], Mars: ["Leo", 20], Saturn: ["Libra", 10] }), "vesi");
    expect(shubha.name).toBe("Vesi Yoga (Shubha)");
    const papa = yoga(chart("Aries", { Sun: ["Aries", 10], Saturn: ["Pisces", 10], Jupiter: ["Cancer", 10], Mercury: ["Leo", 5], Venus: ["Leo", 15], Mars: ["Leo", 20] }), "vasi");
    expect(papa.name).toBe("Vasi Yoga (Papa)");
  });
});

describe("Neecha Bhanga adds Phaladeepika 7.27 and 7.28", () => {
  it("7.28: the debilitated Sun aspected by Venus, lord of Libra", () => {
    // Sun debilitated in Libra; Venus in Aries aspects Libra (7th). Mars (Aries' lord, exaltation lord of the Sun) is kept out of the kendras.
    const c = chart("Gemini", { Sun: ["Libra", 10], Venus: ["Aries", 10], Mars: ["Taurus", 10], Saturn: ["Virgo", 10], Moon: ["Taurus", 20] });
    const nb = yoga(c, "neecha-bhanga");
    expect(nb.present).toBe(true);
    expect(nb.evidence.some((e) => /Venus \(lord of Libra\) aspects it by its 7th aspect \(Phaladeepika 7\.28\)/.test(e))).toBe(true);
  });
});

describe("Rahu and Ketu transit houses as a setting", () => {
  it("the 10th from the Moon is good only with the Phaladeepika option", () => {
    const houses = { Sun: 1, Moon: 2, Mars: 3, Mercury: 5, Jupiter: 6, Venus: 8, Saturn: 9, Rahu: 10, Ketu: 4 } as Record<GrahaId, number>;
    expect(gochara("Rahu", houses).good).toBe(false);
    expect(gochara("Rahu", houses, "samhita").good).toBe(false);
    const pd = gochara("Rahu", houses, "phaladeepika");
    expect(pd.good).toBe(true);
    expect(pd.vedhaHouse).toBe(4); // the Sun's 10–4 pair; Ketu sits there but the nodes never block each other
    expect(pd.blockedBy).toEqual([]);
  });
});
