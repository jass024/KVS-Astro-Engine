// Yoga rules library. Every yoga carries its source, its rule in words, and the exact
// placements that triggered it (or why it was not found), so nothing is a black box.
//
// All rules use the D1 chart with whole-sign houses. Sources are named at the level of
// text and chapter as commonly cited; verse numbers are not given. Cancellations that are
// not evaluated are stated in the rule text.

import type { Chart } from "./chart";
import { EXALTATION_SIGN, SIGN_LORD, SIGNS, type GrahaId } from "./constants";
import { PLANETS_7, type Planet7 } from "./strength";
import { aspectOn } from "./aspects";
import { naturalNature } from "./nature";

export interface YogaResult {
  id: string;
  name: string;
  group: string;
  source: string;
  rule: string;
  present: boolean;
  /** What triggered it, or the reason it was not found. */
  evidence: string[];
  /** Formed, but cancelled by the reasons given (each with its verse). */
  cancelled?: string[];
}

const OWN_SIGNS: Record<Planet7, number[]> = {
  Sun: [4], Moon: [3], Mars: [0, 7], Mercury: [2, 5], Jupiter: [8, 11], Venus: [1, 6], Saturn: [9, 10],
};
const KENDRA = [1, 4, 7, 10];
const TRIKONA = [1, 5, 9];
const DUSTHANA = [6, 8, 12];
const NATURAL_BENEFICS: Planet7[] = ["Mercury", "Jupiter", "Venus"];
const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
const list = (items: string[]) => items.join(", ");

const BPHS = "Brihat Parashara Hora Shastra";
const PD = "Phaladeepika (Mantreswara)";

/** Evaluate every yoga in the library for a chart. */
export function findYogas(chart: Chart): YogaResult[] {
  const lagna = chart.ascendant.sign;
  const sign = (id: GrahaId) => chart.grahas.find((g) => g.id === id)!.sign;
  const count = (from: number, to: number) => ((to - from + 12) % 12) + 1;
  const house = (id: GrahaId) => count(lagna, sign(id));
  const fromMoon = (id: GrahaId) => count(sign("Moon"), sign(id));
  const lord = (h: number) => SIGN_LORD[(lagna + h - 1) % 12] as Planet7;
  const where = (id: GrahaId) => `${id} in ${SIGNS[sign(id)]} (${ordinal(house(id))} house)`;
  const dignified = (id: Planet7) => OWN_SIGNS[id].includes(sign(id)) || EXALTATION_SIGN[id] === sign(id);
  const out: YogaResult[] = [];
  const add = (
    id: string, name: string, group: string, source: string, rule: string, present: boolean, evidence: string[],
    cancelled?: string[],
  ) => out.push({ id, name, group, source, rule, present, evidence, ...(cancelled?.length ? { cancelled } : {}) });

  /** How two different planets are linked: same sign, mutual 7th aspect, or exchange of signs. */
  const link = (a: Planet7, b: Planet7): string | null => {
    if (a === b) return null;
    if (sign(a) === sign(b)) return `${a} and ${b} together in ${SIGNS[sign(a)]}`;
    if (count(sign(a), sign(b)) === 7) return `${a} (${SIGNS[sign(a)]}) and ${b} (${SIGNS[sign(b)]}) aspect each other (7th)`;
    if (SIGN_LORD[sign(a)] === b && SIGN_LORD[sign(b)] === a) return `${a} and ${b} exchange signs (${SIGNS[sign(a)]} and ${SIGNS[sign(b)]})`;
    return null;
  };

  // ---- Pancha Mahapurusha ----
  const MAHAPURUSHA: Array<[string, Planet7]> = [
    ["Ruchaka", "Mars"], ["Bhadra", "Mercury"], ["Hamsa", "Jupiter"], ["Malavya", "Venus"], ["Sasa", "Saturn"],
  ];
  for (const [name, p] of MAHAPURUSHA) {
    const strong = dignified(p);
    const kendra = KENDRA.includes(house(p));
    const kendraMoon = KENDRA.includes(fromMoon(p));
    add(
      name.toLowerCase(), kendra || !kendraMoon ? `${name} Yoga` : `${name} Yoga (from the Moon)`, "Pancha Mahapurusha",
      `${BPHS}, Pancha Mahapurusha Yoga chapter; ${PD}, ch. 6, vv. 1 and 4`,
      `${p} in its own or exaltation sign, and in a kendra (1st, 4th, 7th or 10th) from the Lagna, or from the Moon (Phaladeepika 6.4).`,
      strong && (kendra || kendraMoon),
      [`${where(p)}: ${strong ? "own or exaltation sign" : "not in own or exaltation sign"}; ` +
        `${kendra ? "a kendra from the Lagna" : "not a kendra from the Lagna"}; ` +
        `${kendraMoon ? `a kendra from the Moon (${ordinal(fromMoon(p))})` : "not a kendra from the Moon"}`],
    );
  }

  // ---- Moon yogas ----
  const jupiterFromMoon = fromMoon("Jupiter");
  add(
    "gajakesari", "Gajakesari Yoga", "Moon yogas", `${BPHS}, Chandra Yoga chapter; ${PD}, ch. 6`,
    "Jupiter in a kendra (1st, 4th, 7th or 10th) counted from the Moon.",
    KENDRA.includes(jupiterFromMoon),
    [`Jupiter is in the ${ordinal(jupiterFromMoon)} from the Moon (${SIGNS[sign("Jupiter")]} from ${SIGNS[sign("Moon")]})`],
  );
  const five: Planet7[] = ["Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
  const second = five.filter((p) => fromMoon(p) === 2);
  const twelfth = five.filter((p) => fromMoon(p) === 12);
  const moonSource = `${BPHS}, Chandra Yoga chapter; Brihat Jataka, ch. 13`;
  const sideEvidence = [
    `2nd from the Moon: ${second.length ? list(second) : "empty"}`,
    `12th from the Moon: ${twelfth.length ? list(twelfth) : "empty"}`,
  ];
  add("sunapha", "Sunapha Yoga", "Moon yogas", moonSource,
    "A planet other than the Sun in the 2nd from the Moon, with none in the 12th (Rahu and Ketu not counted).",
    second.length > 0 && twelfth.length === 0, sideEvidence);
  add("anapha", "Anapha Yoga", "Moon yogas", moonSource,
    "A planet other than the Sun in the 12th from the Moon, with none in the 2nd (Rahu and Ketu not counted).",
    twelfth.length > 0 && second.length === 0, sideEvidence);
  add("durudhura", "Durudhura Yoga", "Moon yogas", moonSource,
    "Planets other than the Sun in both the 2nd and the 12th from the Moon.",
    second.length > 0 && twelfth.length > 0, sideEvidence);
  const kemaFormed = second.length === 0 && twelfth.length === 0;
  const kemaCancel: string[] = [];
  if (kemaFormed) {
    const withMoon = five.filter((p) => sign(p) === sign("Moon"));
    const kendraFromMoon = five.filter((p) => [4, 7, 10].includes(fromMoon(p)));
    if (withMoon.length) kemaCancel.push(`The Moon is joined by ${list(withMoon)} (BPHS 37.11–13; Brihat Jataka 13.3)`);
    if (kendraFromMoon.length) {
      kemaCancel.push(`${list(kendraFromMoon)} ${kendraFromMoon.length > 1 ? "are" : "is"} in a kendra from the Moon (BPHS 37.11–13; Phaladeepika 6.5, translator's note)`);
    }
    if (KENDRA.includes(house("Moon"))) kemaCancel.push(`The Moon is in a kendra from the Lagna, the ${ordinal(house("Moon"))} (Brihat Jataka 13.3)`);
  }
  add("kemadruma", "Kemadruma Yoga", "Moon yogas", `${moonSource}; ${PD}, ch. 6, v. 5`,
    "No planet other than the Sun in the 2nd or the 12th from the Moon (Rahu and Ketu not counted). It is cancelled when a planet other than the Sun joins the Moon or is in a kendra from it (BPHS 37.11–13; Brihat Jataka 13.3), or when the Moon is in a kendra from the Lagna (Brihat Jataka 13.3).",
    kemaFormed, [...sideEvidence, ...kemaCancel.map((c) => `Cancelled: ${c}`)], kemaCancel);
  const adhiMoon = NATURAL_BENEFICS.every((p) => [6, 7, 8].includes(fromMoon(p)));
  const adhiLagna = NATURAL_BENEFICS.every((p) => [6, 7, 8].includes(house(p)));
  add("adhi", adhiMoon ? (adhiLagna ? "Adhi Yoga (from the Moon and the Lagna)" : "Adhi Yoga") : "Adhi Yoga (from the Lagna)", "Moon yogas",
    `${BPHS}, Chandra Yoga chapter; ${PD}, ch. 6, v. 42; Brihat Jataka 13.2`,
    "Mercury, Jupiter and Venus all placed in the 6th, 7th or 8th from the Moon, or from the Lagna (Phaladeepika 6.42).",
    adhiMoon || adhiLagna,
    NATURAL_BENEFICS.map((p) => `${p} is in the ${ordinal(fromMoon(p))} from the Moon and the ${ordinal(house(p))} from the Lagna`));
  const moonFromJupiter = count(sign("Jupiter"), sign("Moon"));
  const moonKendra = KENDRA.includes(house("Moon"));
  add("shakata", "Shakata Yoga", "Moon yogas", `${PD}, ch. 6`,
    "The Moon in the 6th, 8th or 12th from Jupiter; cancelled when the Moon is in a kendra from the Lagna.",
    DUSTHANA.includes(moonFromJupiter) && !moonKendra,
    [`The Moon is in the ${ordinal(moonFromJupiter)} from Jupiter`, `The Moon is in the ${ordinal(house("Moon"))} house${moonKendra ? " (a kendra: cancels)" : ""}`]);

  // ---- Sun yogas ----
  const others: Planet7[] = ["Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
  const fromSun = (p: Planet7) => count(sign("Sun"), sign(p));
  const sun2 = others.filter((p) => fromSun(p) === 2);
  const sun12 = others.filter((p) => fromSun(p) === 12);
  const sunEvidence = [
    `2nd from the Sun: ${sun2.length ? list(sun2) : "empty"}`,
    `12th from the Sun: ${sun12.length ? list(sun12) : "empty"}`,
  ];
  const sunSource = `${BPHS}, Ravi Yoga chapter (38.1); ${PD}, ch. 6, v. 8`;
  // Phaladeepika 6.8: with benefics the auspicious (Shubha) version, with malefics the inauspicious (Papa) one.
  const version = (planets: Planet7[]) => {
    const natures = planets.map((p) => naturalNature(p, chart));
    return natures.every((n) => n === "benefic") ? "Shubha" : natures.every((n) => n === "malefic") ? "Papa" : "mixed";
  };
  const versionNote = (planets: Planet7[]) => {
    const v = version(planets);
    return v === "Shubha" ? "Shubha (benefic) version: every planet involved is a natural benefic (Phaladeepika 6.8)"
      : v === "Papa" ? "Papa (malefic) version: every planet involved is a natural malefic (Phaladeepika 6.8)"
      : "Both benefics and malefics are involved; Phaladeepika 6.8 names only the purely benefic and purely malefic versions";
  };
  const sunRule = (what: string) => `${what} (BPHS 38.1). Phaladeepika 6.8 calls it the Shubha version with benefics and the Papa version with malefics.`;
  const vesi = sun2.length > 0 && sun12.length === 0;
  const vasi = sun12.length > 0 && sun2.length === 0;
  const ubhaya = sun2.length > 0 && sun12.length > 0;
  add("vesi", vesi ? `Vesi Yoga (${version(sun2)})` : "Vesi Yoga", "Sun yogas", sunSource, sunRule("A planet other than the Moon in the 2nd from the Sun, with none in the 12th"),
    vesi, vesi ? [...sunEvidence, versionNote(sun2)] : sunEvidence);
  add("vasi", vasi ? `Vasi Yoga (${version(sun12)})` : "Vasi Yoga", "Sun yogas", sunSource, sunRule("A planet other than the Moon in the 12th from the Sun, with none in the 2nd"),
    vasi, vasi ? [...sunEvidence, versionNote(sun12)] : sunEvidence);
  add("ubhayachari", ubhaya ? `Ubhayachari Yoga (${version([...sun2, ...sun12])})` : "Ubhayachari Yoga", "Sun yogas", sunSource,
    sunRule("Planets other than the Moon in both the 2nd and the 12th from the Sun"),
    ubhaya, ubhaya ? [...sunEvidence, versionNote([...sun2, ...sun12])] : sunEvidence);
  add("budhaditya", "Budhaditya Yoga", "Sun yogas", "Traditional; widely cited in later works",
    "The Sun and Mercury in the same sign.", sign("Sun") === sign("Mercury"), [where("Sun"), where("Mercury")]);

  // ---- Conjunction yogas ----
  add("chandra-mangala", "Chandra-Mangala Yoga", "Conjunctions", `${PD}, ch. 6`,
    "The Moon and Mars in the same sign.", sign("Moon") === sign("Mars"), [where("Moon"), where("Mars")]);
  add("guru-chandala", "Guru-Chandala Yoga", "Conjunctions", "Later tradition; not in the early classical texts",
    "Jupiter in the same sign as Rahu.", sign("Jupiter") === sign("Rahu"), [where("Jupiter"), where("Rahu")]);

  // ---- Amala ----
  const amala: string[] = [];
  for (const p of NATURAL_BENEFICS) {
    if (naturalNature(p, chart) !== "benefic") continue;
    if (house(p) === 10) amala.push(`${p} is in the 10th from the Lagna`);
    if (fromMoon(p) === 10) amala.push(`${p} is in the 10th from the Moon`);
  }
  add("amala", "Amala Yoga", "House yogas", `${BPHS}, yoga chapters; ${PD}, ch. 6, v. 19`,
    "A natural benefic (Jupiter, Venus, or Mercury when it is not joined by a malefic) in the 10th from the Lagna or from the Moon.",
    amala.length > 0, amala.length ? amala : ["No natural benefic in the 10th from the Lagna or the Moon"]);

  // ---- Raja yoga: kendra and trikona lords ----
  const raja: string[] = [];
  for (const k of KENDRA) {
    for (const t of TRIKONA) {
      if (k === 1 && t === 1) continue;
      const a = lord(k);
      const b = lord(t);
      if (a === b) {
        if (k !== 1 && t !== 1) raja.push(`${a} rules both the ${ordinal(k)} (kendra) and the ${ordinal(t)} (trikona): a yogakaraka`);
        continue;
      }
      const how = link(a, b);
      if (how) raja.push(`${ordinal(k)} lord ${a} with ${ordinal(t)} lord ${b}: ${how}`);
    }
  }
  add("raja", "Raja Yoga (kendra and trikona lords)", "Raja and Dhana yogas", `${BPHS}, Raja Yoga chapter`,
    "The lord of a kendra (1st, 4th, 7th, 10th) and the lord of a trikona (1st, 5th, 9th) joined: in the same sign, in mutual 7th aspect, or exchanging signs. One planet ruling both a kendra and a trikona is a yogakaraka.",
    raja.length > 0, raja.length ? [...new Set(raja)] : ["No kendra lord is joined with a trikona lord"]);

  // ---- Dhana yoga ----
  const dhana: string[] = [];
  const wealth = [2, 5, 9, 11];
  for (let i = 0; i < wealth.length; i++) {
    for (let j = i + 1; j < wealth.length; j++) {
      const how = link(lord(wealth[i]), lord(wealth[j]));
      if (how) dhana.push(`${ordinal(wealth[i])} lord ${lord(wealth[i])} with ${ordinal(wealth[j])} lord ${lord(wealth[j])}: ${how}`);
    }
  }
  add("dhana", "Dhana Yoga", "Raja and Dhana yogas", `${BPHS}, Dhana Yoga chapter`,
    "The lords of the 2nd, 5th, 9th and 11th joined with one another: in the same sign, in mutual 7th aspect, or exchanging signs.",
    dhana.length > 0, dhana.length ? dhana : ["None of the 2nd, 5th, 9th and 11th lords are joined"]);

  // ---- Viparita Raja ----
  const VIPARITA: Array<[string, number]> = [["Harsha", 6], ["Sarala", 8], ["Vimala", 12]];
  for (const [name, h] of VIPARITA) {
    const p = lord(h);
    add(name.toLowerCase(), `${name} Yoga (Viparita Raja)`, "Raja and Dhana yogas", `${PD}, ch. 6`,
      `The lord of the ${ordinal(h)} placed in the 6th, 8th or 12th house.`,
      DUSTHANA.includes(house(p)), [`${ordinal(h)} lord ${where(p)}`]);
  }

  // ---- Parivartana (exchange) ----
  const exchanges: string[] = [];
  for (let i = 0; i < PLANETS_7.length; i++) {
    for (let j = i + 1; j < PLANETS_7.length; j++) {
      const a = PLANETS_7[i];
      const b = PLANETS_7[j];
      if (SIGN_LORD[sign(a)] !== b || SIGN_LORD[sign(b)] !== a) continue;
      const hs = [house(a), house(b)];
      const kind = hs.some((h) => DUSTHANA.includes(h)) ? "Dainya" : hs.includes(3) ? "Khala" : "Maha";
      exchanges.push(`${kind} Parivartana: ${a} in ${SIGNS[sign(a)]} (${ordinal(hs[0])}) and ${b} in ${SIGNS[sign(b)]} (${ordinal(hs[1])})`);
    }
  }
  add("parivartana", "Parivartana Yoga (exchange of signs)", "Raja and Dhana yogas", `${PD}, ch. 6`,
    "Two planets each in a sign ruled by the other. Dainya when the 6th, 8th or 12th house is involved; Khala when the 3rd is involved; otherwise Maha.",
    exchanges.length > 0, exchanges.length ? exchanges : ["No two planets exchange signs"]);

  // ---- Neecha Bhanga ----
  const bhanga: string[] = [];
  let anyDebilitated = false;
  for (const p of PLANETS_7) {
    const fall = (EXALTATION_SIGN[p]! + 6) % 12;
    if (sign(p) !== fall) continue;
    anyDebilitated = true;
    const dispositor = SIGN_LORD[fall] as Planet7;
    const exaltedThere = PLANETS_7.find((q) => EXALTATION_SIGN[q] === fall);
    for (const q of [dispositor, exaltedThere]) {
      if (!q || q === p) continue;
      const role = q === dispositor ? `lord of ${SIGNS[fall]}` : `the planet exalted in ${SIGNS[fall]}`;
      if (KENDRA.includes(house(q))) bhanga.push(`${p} is debilitated in ${SIGNS[fall]}; ${q} (${role}) is in a kendra from the Lagna (${ordinal(house(q))})`);
      if (KENDRA.includes(fromMoon(q))) bhanga.push(`${p} is debilitated in ${SIGNS[fall]}; ${q} (${role}) is in a kendra from the Moon (${ordinal(fromMoon(q))})`);
    }
    // Phaladeepika 7.27: the lords of the debilitation and exaltation signs in kendras from each other.
    const exaltLord = SIGN_LORD[EXALTATION_SIGN[p]!] as Planet7;
    if (exaltLord !== dispositor && KENDRA.includes(count(sign(dispositor), sign(exaltLord)))) {
      bhanga.push(`${p} is debilitated in ${SIGNS[fall]}; ${dispositor} (lord of ${SIGNS[fall]}) and ${exaltLord} (lord of ${SIGNS[EXALTATION_SIGN[p]!]}, its exaltation sign) are in kendras from each other (Phaladeepika 7.27)`);
    }
    // Phaladeepika 7.28: the debilitated planet aspected by the lord of its debilitation sign.
    const nth = dispositor !== p ? aspectOn(dispositor, sign(dispositor), sign(p), "none") : 0;
    if (nth) bhanga.push(`${p} is debilitated in ${SIGNS[fall]}; ${dispositor} (lord of ${SIGNS[fall]}) aspects it by its ${ordinal(nth)} aspect (Phaladeepika 7.28)`);
  }
  add("neecha-bhanga", "Neecha Bhanga Raja Yoga", "Raja and Dhana yogas", `${PD}, ch. 7, vv. 26–29`,
    "A debilitated planet whose debilitation is cancelled: the lord of its debilitation sign, or the planet exalted in that sign, is in a kendra from the Lagna or from the Moon (Phaladeepika 7.26, 7.29); or the lords of its debilitation and exaltation signs are in kendras from each other (7.27); or the lord of its debilitation sign aspects it (7.28).",
    bhanga.length > 0,
    bhanga.length ? [...new Set(bhanga)] : [anyDebilitated ? "A planet is debilitated, but none of the cancelling conditions holds" : "No planet is debilitated"]);

  // ---- Kala Sarpa ----
  const arc = (id: GrahaId) => (chart.grahas.find((g) => g.id === id)!.lon - chart.grahas.find((g) => g.id === "Rahu")!.lon + 360) % 360;
  const sides = PLANETS_7.map((p) => arc(p) < 180);
  const allOneSide = sides.every((s) => s) || sides.every((s) => !s);
  add("kala-sarpa", "Kala Sarpa Yoga", "Other", "Modern; not found in the classical texts",
    "All seven planets on one side of the Rahu-Ketu axis, by degree.",
    allOneSide,
    [allOneSide ? "All seven planets lie in one half between Rahu and Ketu" : `Planets on the other side: ${list(PLANETS_7.filter((_, i) => sides[i] !== sides[0]))}`]);

  return out;
}
