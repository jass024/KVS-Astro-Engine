// Interpretation engine for the Interpretation page: the chart summary and the reading of
// each running dasha lord. Everything is assembled from calculated chart facts and the data
// tables below; nothing is a free-form prediction.
//
// Sources:
//   - Sign nature (movable/fixed/dual, element) and the Kalapurusha body areas: BPHS.
//   - Functional benefic/malefic nature by lordship: BPHS, chapter on yogakarakas (as commonly summarised).
//   - Sign temperament keywords, house meanings and nakshatra keywords: general descriptions as
//     commonly taught. They are short summaries, not quotations, and can be edited here.
//   - The badge on each dasha (Supportive / Neutral / Mixed / Challenging) is THIS TOOL'S summary
//     label, worked out by the rule in dashaBadge(); it is not a classical term.

import { dignityOf, type Chart, type GrahaPosition } from "./chart";
import { SIGN_LORD, SIGNS, SIGNS_SANSKRIT, type GrahaId } from "./constants";
import type { DashaPeriod } from "./dasha";
import { NAKSHATRA_NATURE } from "./muhurta";
import { NAKSHATRA_GANA } from "./nakshatraNotes";
import { MOOLATRIKONA, type ShadbalaResult } from "./shadbala";
import { compoundRelation, vimshopakaBala, type Planet7 } from "./strength";
import { vargaSign } from "./vargas";

// ---- Data tables ----

/** Temperament keywords of each rising sign (general descriptions). */
export const SIGN_TEMPERAMENT: readonly string[] = [
  "energetic, pioneering and direct; quick to act",
  "steady, practical and comfort-loving; loyal and patient",
  "communicative, curious and versatile; a restless mind",
  "caring, sensitive and protective; attached to home",
  "confident, generous and authoritative; seeks recognition",
  "analytical, precise and service-minded; health-conscious and critical",
  "balanced, diplomatic and relationship-minded; values fairness",
  "intense, private and determined; probing",
  "principled, optimistic and philosophical; seeks wider horizons",
  "disciplined, ambitious and practical; a patient builder",
  "independent, humanitarian and unconventional; a systematic thinker",
  "compassionate, imaginative and spiritual; adaptable",
];

/** Body area of each sign in the Kalapurusha (BPHS). */
export const SIGN_BODY: readonly string[] = [
  "head", "face", "shoulders and arms", "heart and chest", "stomach", "waist and intestines",
  "lower abdomen", "genitals", "thighs", "knees", "calves and ankles", "feet",
];

const MODALITY = ["movable", "fixed", "dual"] as const;
const ELEMENT = ["fire", "earth", "air", "water"] as const;

/** What each house stands for, used in sentences (general descriptions). */
export const HOUSE_MEANING: Record<number, string> = {
  1: "the self, body, health and personal direction",
  2: "wealth, family, speech and food",
  3: "courage, siblings, communication and self-effort",
  4: "home, mother, property, vehicles and inner contentment",
  5: "children, intelligence, creativity and past merit",
  6: "service, competition, health battles, debts and overcoming enemies",
  7: "marriage, partnerships, contracts and public dealings",
  8: "longevity, transformation, research, inheritance and hidden matters",
  9: "fortune, father, teachers, dharma and higher learning",
  10: "career, status, authority and public action",
  11: "gains, income, networks, elder siblings and fulfilment of desires",
  12: "expenses, foreign lands, retreat, sleep and liberation",
};

/** Short life-area labels for the "Activates" line. */
export const HOUSE_SHORT: Record<number, string> = {
  1: "self, body", 2: "wealth, family", 3: "siblings, courage", 4: "home", 5: "children, intellect",
  6: "enemies, disease", 7: "marriage", 8: "longevity, hidden matters", 9: "fortune, father",
  10: "career", 11: "gains, income", 12: "losses, expenses",
};

/** Deity, symbol and keywords of each nakshatra (deity and symbol traditional; keywords general). */
export const NAKSHATRA_INFO: ReadonlyArray<{ deity: string; symbol: string; keywords: string }> = [
  { deity: "the Ashwini Kumaras", symbol: "a horse's head", keywords: "swift, pioneering and healing" },
  { deity: "Yama", symbol: "the yoni", keywords: "restraint, endurance and transformation through responsibility" },
  { deity: "Agni", symbol: "a razor or flame", keywords: "sharp, purifying and decisive" },
  { deity: "Brahma (Prajapati)", symbol: "a chariot", keywords: "creative, sensual and growth-oriented" },
  { deity: "Soma", symbol: "a deer's head", keywords: "curious, searching and gentle" },
  { deity: "Rudra", symbol: "a teardrop", keywords: "intense and stormy; renewal through upheaval" },
  { deity: "Aditi", symbol: "a quiver of arrows", keywords: "restorative and generous; a return to goodness" },
  { deity: "Brihaspati", symbol: "a cow's udder", keywords: "nourishing, devoted and protective" },
  { deity: "the Nagas", symbol: "a coiled serpent", keywords: "penetrating, perceptive and self-protective" },
  { deity: "the Pitris", symbol: "a throne", keywords: "regal and ancestral; respect for tradition and authority" },
  { deity: "Bhaga", symbol: "the front legs of a bed", keywords: "pleasure-loving, creative and relaxed" },
  { deity: "Aryaman", symbol: "the back legs of a bed", keywords: "dependable, helpful and bound by agreements" },
  { deity: "Savitar", symbol: "a hand", keywords: "skilful, practical and resourceful" },
  { deity: "Tvashtar", symbol: "a bright jewel", keywords: "artistic, design-minded and striking" },
  { deity: "Vayu", symbol: "a young shoot in the wind", keywords: "independent, adaptable and trade-minded" },
  { deity: "Indra and Agni", symbol: "a triumphal arch", keywords: "goal-driven, ambitious and determined" },
  { deity: "Mitra", symbol: "a lotus", keywords: "devoted, friendly and cooperative" },
  { deity: "Indra", symbol: "an earring", keywords: "protective, senior and responsible" },
  { deity: "Nirriti", symbol: "tied roots", keywords: "investigative; getting to the root of things" },
  { deity: "Apas, the waters", symbol: "a winnowing fan", keywords: "invigorating, persuasive and undefeated in spirit" },
  { deity: "the Vishvedevas", symbol: "an elephant's tusk", keywords: "steadfast and principled; lasting victory" },
  { deity: "Vishnu", symbol: "an ear", keywords: "listening, learning and connecting" },
  { deity: "the Vasus", symbol: "a drum", keywords: "rhythmic, prosperous and community-minded" },
  { deity: "Varuna", symbol: "an empty circle", keywords: "healing, private and independent" },
  { deity: "Aja Ekapada", symbol: "the front legs of a funeral cot", keywords: "fiery and idealistic; intensity, sacrifice and radical transformation" },
  { deity: "Ahir Budhnya", symbol: "the back legs of a funeral cot", keywords: "deep, calm and self-controlled" },
  { deity: "Pushan", symbol: "a fish", keywords: "gentle, guiding and protective" },
];

// ---- Small helpers ----

/** Rich text: plain strings and bold pieces, rendered by the UI (which escapes them). */
export type Rich = Array<string | { b: string }>;

/** 1st, 2nd, 3rd, 4th … 11th, 12th, 13th … 21st, 22nd, 23rd. */
export const ordinal = (n: number) => {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const last = n % 10;
  return `${n}${teen ? "th" : last === 1 ? "st" : last === 2 ? "nd" : last === 3 ? "rd" : "th"}`;
};

/** "4th and 7th", "1st, 4th and 9th". */
export function listOrdinals(houses: number[]): string {
  const words = houses.map(ordinal);
  return words.length <= 1 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const KENDRAS = [4, 7, 10];
const TRIKONAS = [5, 9];
const UPACHAYA_BAD = [3, 6, 11];
const NATURAL_BENEFICS: GrahaId[] = ["Jupiter", "Venus", "Mercury", "Moon"];

/** Houses (1-12) whose sign a planet rules, counted from the Lagna. */
export function housesRuled(planet: GrahaId, lagnaSign: number): number[] {
  const out: number[] = [];
  for (let h = 1; h <= 12; h++) if (SIGN_LORD[(lagnaSign + h - 1) % 12] === planet) out.push(h);
  return out;
}

// ---- Functional nature (BPHS, yogakaraka rules as commonly summarised) ----

export type FunctionalClass = "yogakaraka" | "benefic" | "neutral" | "mixed" | "malefic";

export interface FunctionalNature {
  cls: FunctionalClass;
  houses: number[];
  /** Why, in plain words. */
  reason: string;
}

/** Functional nature of one of the seven planets for a rising sign. */
export function functionalNature(planet: Planet7, lagnaSign: number): FunctionalNature {
  const houses = housesRuled(planet, lagnaSign);
  const kendra = houses.filter((h) => KENDRAS.includes(h));
  const trikona = houses.filter((h) => TRIKONAS.includes(h));
  const bad = houses.filter((h) => UPACHAYA_BAD.includes(h));
  // The Sun and Moon are free of the blemish of 8th lordship; so is the lord of the Lagna.
  const eighth = houses.includes(8) && !houses.includes(1) && planet !== "Sun" && planet !== "Moon";
  const trouble = [...bad, ...(eighth ? [8] : [])].sort((x, y) => x - y);

  if (houses.includes(1)) return { cls: "benefic", houses, reason: "the lord of the Lagna is always auspicious" };
  if (kendra.length && trikona.length) {
    return { cls: "yogakaraka", houses, reason: `rules a kendra, the ${listOrdinals(kendra)}, and a trikona, the ${listOrdinals(trikona)}` };
  }
  if (trikona.length && trouble.length) {
    return { cls: "mixed", houses, reason: `rules a trikona, the ${listOrdinals(trikona)}, and also the ${listOrdinals(trouble)}` };
  }
  if (trikona.length) return { cls: "benefic", houses, reason: `rules a trikona, the ${listOrdinals(trikona)}` };
  if (trouble.length) {
    const others = houses.filter((h) => !trouble.includes(h));
    const also = others.length
      ? `; it also rules the ${listOrdinals(others)}, ${others.every((h) => KENDRAS.includes(h)) ? "a kendra, which is neutral by itself" : "which is neutral by itself"}`
      : "";
    return { cls: "malefic", houses, reason: `rules the ${listOrdinals(trouble)}${also}` };
  }
  if (kendra.length) {
    return NATURAL_BENEFICS.includes(planet)
      ? { cls: "neutral", houses, reason: "a natural benefic ruling only kendras loses its beneficence" }
      : { cls: "neutral", houses, reason: "a natural malefic ruling only kendras loses its maleficence" };
  }
  if (houses.includes(8)) return { cls: "neutral", houses, reason: "the Sun and Moon carry no blemish from ruling the 8th" };
  return { cls: "neutral", houses, reason: "rules only the 2nd or 12th, which act through association" };
}

// ---- Planet condition ----

export interface Condition {
  /** "exalted", "own sign", "in a friend's sign", ... */
  dignity: string;
  /** Exalted, own sign or moolatrikona (+1), debilitated (-1), else 0. */
  dignityScore: number;
  vargottama: boolean;
  combust: boolean;
  retrograde: boolean;
  /** Shadbala total / required, when known. */
  shadbala: number | null;
}

export function condition(g: GrahaPosition, chart: Chart, shadbala: ShadbalaResult | null): Condition {
  const node = g.id === "Rahu" || g.id === "Ketu";
  const signOf = (id: GrahaId) => chart.grahas.find((x) => x.id === id)!.sign;
  let dignity = "";
  let dignityScore = 0;
  if (!node) {
    const d = dignityOf(g.id, g.sign);
    const mt = MOOLATRIKONA[g.id as Planet7];
    if (d === "exalted") { dignity = "exalted"; dignityScore = 1; }
    else if (d === "debilitated") { dignity = "debilitated"; dignityScore = -1; }
    else if (g.sign === mt[0] && g.deg >= mt[1] && g.deg < mt[2]) { dignity = "in its moolatrikona"; dignityScore = 1; }
    else if (SIGN_LORD[g.sign] === g.id) { dignity = "in its own sign"; dignityScore = 1; }
    else {
      const rel = compoundRelation(g.id as Planet7, SIGN_LORD[g.sign] as Planet7, signOf);
      dignity = rel === "greatFriend" ? "in a great friend's sign" : rel === "friend" ? "in a friend's sign"
        : rel === "neutral" ? "in a neutral sign" : rel === "enemy" ? "in an enemy's sign" : "in a great enemy's sign";
    }
  }
  return {
    dignity, dignityScore,
    vargottama: vargaSign(g.lon, 9) === g.sign,
    combust: g.combust && g.id !== "Sun",
    retrograde: g.retrograde && !node,
    shadbala: node ? null : shadbala?.planets.find((p) => p.planet === g.id)?.ratio ?? null,
  };
}

/** "exalted, vargottama, combust, retrograde, Shadbala 1.02×" as rich text pieces. */
function conditionRich(c: Condition): Rich {
  const parts: Rich = [];
  const words = [c.dignity, c.vargottama ? "vargottama" : "", c.combust ? "combust" : "", c.retrograde ? "retrograde" : ""].filter(Boolean);
  if (words.length) parts.push(words.join(", "));
  if (c.shadbala !== null) {
    if (parts.length) parts.push(", ");
    parts.push({ b: `Shadbala ${c.shadbala.toFixed(2)}×` });
  }
  return parts;
}

// ---- Chart summary ----

export interface ChartSummary {
  ascendant: Rich;
  lagnaLord: Rich;
  moon: Rich;
  strength: Rich;
  /** "shadbala" when the birth place was known, else "vimshopaka". */
  strengthSource: "shadbala" | "vimshopaka";
}

export function chartSummary(chart: Chart, shadbala: ShadbalaResult | null): ChartSummary {
  const lagna = chart.ascendant.sign;
  const g = (id: GrahaId) => chart.grahas.find((x) => x.id === id)!;
  const lord = SIGN_LORD[lagna] as Planet7;

  const ascendant: Rich = [
    { b: `${SIGNS[lagna]} lagna` }, ` (${SIGNS_SANSKRIT[lagna]}), a ${MODALITY[lagna % 3]}, ${ELEMENT[lagna % 4]} sign. `,
    `${capitalise(SIGN_TEMPERAMENT[lagna])}. `,
    `In the Kalapurusha ${SIGNS[lagna]} governs the `, { b: SIGN_BODY[lagna] }, ", the area to watch for health. ",
    { b: lord }, " is the lagna lord.",
  ];

  const lg = g(lord);
  const lc = condition(lg, chart, shadbala);
  const cond = conditionRich(lc);
  const lagnaLord: Rich = [
    { b: `Lagna lord ${lord}` }, " is in the ", { b: ordinal(lg.house) }, " (", { b: SIGNS[lg.sign] }, ")",
    ...(cond.length ? [" — ", ...cond] : []), ". ",
    `Lagna lord in the ${ordinal(lg.house)} directs life energy towards ${HOUSE_MEANING[lg.house]}; the native actively shapes these matters.`,
  ];

  const m = g("Moon");
  const n = m.nakshatra;
  const info = NAKSHATRA_INFO[n.index];
  const elongation = (m.lon - g("Sun").lon + 360) % 360;
  const moon: Rich = [
    { b: `Moon in ${SIGNS[m.sign]}` }, ", ", { b: n.name }, " nakshatra (", { b: `pada ${n.pada}` }, "). ",
    `${n.name}, ruled by ${info.deity} with ${info.symbol} as its symbol, is a ${NAKSHATRA_GANA[n.index]} gana, `,
    `${NAKSHATRA_NATURE[n.index]} star: ${info.keywords}. `,
    `The Moon is ${elongation < 180 ? "waxing (Shukla paksha)" : "waning (Krishna paksha)"}. `,
    "The Vimshottari sequence starts from ", { b: n.lord }, ".",
  ];

  let strength: Rich;
  let strengthSource: ChartSummary["strengthSource"];
  const list = (items: Array<{ name: string; value: string }>): Rich =>
    items.flatMap((x, i) => [...(i ? [", "] : []), { b: x.name }, ` (${x.value})`]);
  if (shadbala) {
    const ranked = [...shadbala.planets].sort((a, b) => b.ratio - a.ratio);
    const top = ranked.slice(0, 3).map((p) => ({ name: p.planet, value: `${p.ratio.toFixed(2)}×` }));
    const weak = ranked.slice(-2).map((p) => ({ name: p.planet, value: `${p.ratio.toFixed(2)}×` }));
    strength = ["Strongest planets by Shadbala: ", ...list(top), ". Weakest: ", ...list(weak), "."];
    strengthSource = "shadbala";
  } else {
    const ranked = vimshopakaBala((id) => g(id).lon).sort((a, b) => b.score.Shodashavarga - a.score.Shodashavarga);
    const fmt = (r: (typeof ranked)[number]) => ({ name: r.planet, value: `${r.score.Shodashavarga.toFixed(1)} of 20` });
    strength = [
      "Shadbala needs the birth place, so strength is shown by Vimshopaka Bala. Strongest: ",
      ...list(ranked.slice(0, 3).map(fmt)), ". Weakest: ", ...list(ranked.slice(-2).map(fmt)), ".",
    ];
    strengthSource = "vimshopaka";
  }
  return { ascendant, lagnaLord, moon, strength, strengthSource };
}

// ---- Dasha lords ----

export type DashaBadge = "Supportive" | "Neutral" | "Mixed" | "Challenging";

const CLASS_SCORE: Record<FunctionalClass, number> = { yogakaraka: 2, benefic: 1, neutral: 0, mixed: 0, malefic: -1 };

/**
 * The badge on a dasha card (this tool's summary label): functional nature (yogakaraka +2,
 * benefic +1, neutral and mixed 0, malefic -1), plus 1 for exalted / own sign / moolatrikona,
 * minus 1 for debilitated, minus 1 for combust. 1 or more: Supportive; -1 or less: Challenging;
 * 0: Mixed when the nature is mixed, otherwise Neutral.
 */
export function dashaBadge(cls: FunctionalClass, c: Condition | null): DashaBadge {
  const score = CLASS_SCORE[cls] + (c ? c.dignityScore - (c.combust ? 1 : 0) : 0);
  if (score >= 1) return "Supportive";
  if (score <= -1) return "Challenging";
  return cls === "mixed" ? "Mixed" : "Neutral";
}

export interface DashaReading {
  planet: GrahaId;
  badge: DashaBadge;
  text: Rich;
  /** Houses activated, in order, with their short life areas. */
  activates: Array<{ house: number; area: string }>;
}

export function readDashaLord(planet: GrahaId, chart: Chart, shadbala: ShadbalaResult | null): DashaReading {
  const lagna = chart.ascendant.sign;
  const g = chart.grahas.find((x) => x.id === planet)!;
  const node = planet === "Rahu" || planet === "Ketu";

  if (node) {
    const dispositor = SIGN_LORD[g.sign] as Planet7;
    const nature = functionalNature(dispositor, lagna);
    const dh = chart.grahas.find((x) => x.id === dispositor)!.house;
    return {
      planet,
      badge: dashaBadge(nature.cls, null),
      text: [
        { b: planet }, " is a node and sits in the ", { b: ordinal(g.house) }, " (", SIGNS[g.sign], ") — acts for its dispositor ",
        { b: dispositor }, ` (in the ${ordinal(dh)} house), which is functionally ${nature.cls} for this lagna (${nature.reason}).`,
      ],
      activates: [{ house: g.house, area: HOUSE_SHORT[g.house] }],
    };
  }

  const nature = functionalNature(planet as Planet7, lagna);
  const c = condition(g, chart, shadbala);
  const cond = conditionRich(c);
  const natureWords = nature.cls === "yogakaraka" ? "a yogakaraka" : `functionally ${nature.cls}`;
  const houses = [...new Set([...nature.houses, g.house])].sort((a, b) => a - b);
  return {
    planet,
    badge: dashaBadge(nature.cls, c),
    text: [
      { b: planet }, " rules the ", { b: listOrdinals(nature.houses) }, " and sits in the ", { b: ordinal(g.house) },
      ` (${SIGNS[g.sign]}); ${natureWords} for this lagna (${nature.reason})`,
      ...(cond.length ? [" — ", ...cond] : []), ".",
    ],
    activates: houses.map((h) => ({ house: h, area: HOUSE_SHORT[h] })),
  };
}

/** Readings for each running period, from the Mahadasha down. */
export function readRunningDasha(running: DashaPeriod[], chart: Chart, shadbala: ShadbalaResult | null): Array<DashaReading & { period: DashaPeriod }> {
  return running.map((period) => ({ period, ...readDashaLord(period.lord, chart, shadbala) }));
}
