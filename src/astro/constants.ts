// Signs, nakshatras, lords, dignities and rule tables.
// Spec: CLAUDE.md section 3 - all astrology rules live here as data,
// so a rule can be corrected without touching logic. More tables are added per stage.

export const SIGNS = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
] as const;

/** Sanskrit names of the signs, in the same order. */
export const SIGNS_SANSKRIT = [
  "Meṣa", "Vṛṣabha", "Mithuna", "Karka", "Siṃha", "Kanyā",
  "Tulā", "Vṛścika", "Dhanu", "Makara", "Kumbha", "Mīna",
] as const;

export const SIGN_ABBR = [
  "Ar", "Ta", "Ge", "Cn", "Le", "Vi", "Li", "Sc", "Sg", "Cp", "Aq", "Pi",
] as const;

export const NAKSHATRAS = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra",
  "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni",
  "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha",
  "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
] as const;

// Nakshatra lord cycle starting with Ashwini (repeats three times).
export const NAKSHATRA_LORD_CYCLE = [
  "Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury",
] as const;

export type GrahaId =
  | "Sun" | "Moon" | "Mars" | "Mercury" | "Jupiter" | "Venus" | "Saturn" | "Rahu" | "Ketu";

// Display order used in tables and charts.
export const GRAHAS: readonly GrahaId[] = [
  "Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu",
];

export const GRAHA_ABBR: Record<GrahaId, string> = {
  Sun: "Su", Moon: "Mo", Mars: "Ma", Mercury: "Me", Jupiter: "Ju",
  Venus: "Ve", Saturn: "Sa", Rahu: "Ra", Ketu: "Ke",
};

// Combustion orbs from the Sun, in degrees (classical, editable). Spec 4.3.
// "retro" is used when the planet is retrograde.
export const COMBUSTION_ORBS: Partial<Record<GrahaId, { direct: number; retro: number }>> = {
  Moon: { direct: 12, retro: 12 },
  Mars: { direct: 17, retro: 17 },
  Mercury: { direct: 14, retro: 12 },
  Jupiter: { direct: 11, retro: 11 },
  Venus: { direct: 10, retro: 8 },
  Saturn: { direct: 15, retro: 15 },
};

// Exaltation sign (index 0 = Aries). Debilitation is the opposite sign.
// Rahu/Ketu are left out because traditions differ.
export const EXALTATION_SIGN: Partial<Record<GrahaId, number>> = {
  Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6,
};

// Sign lords (index 0 = Aries). Scorpio -> Mars and Aquarius -> Saturn by default. Spec 4.8.
export const SIGN_LORD: readonly GrahaId[] = [
  "Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
  "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter",
];

// ---- Divisional charts (Parashari rules). Spec 4.7. ----
// Sign index 0 = Aries. "Odd" signs are Aries, Gemini, Leo, Libra, Sagittarius, Aquarius.
// The sign is cut into n equal parts; p = part index (0-based). Varga sign = (start + p * step) mod 12.
//   offset:   start = own sign + offset (odd / even sign)
//   parity:   start = fixed sign for odd / even signs
//   element:  start = fixed sign for fire / earth / air / water signs
//   modality: start = fixed sign for movable / fixed / dual signs
//   table:    the result sign is listed for every part (odd / even signs)
//   unequal:  parts of unequal size: [end degree, result sign]
export type VargaRule =
  | { type: "offset"; odd: number; even: number; step?: number }
  | { type: "parity"; odd: number; even: number }
  | { type: "element"; starts: readonly [number, number, number, number] }
  | { type: "modality"; starts: readonly [number, number, number] }
  | { type: "table"; odd: readonly number[]; even: readonly number[] }
  | { type: "unequal"; odd: ReadonlyArray<readonly [number, number]>; even: ReadonlyArray<readonly [number, number]> };

export interface VargaDef {
  n: number;
  name: string;
  rule: VargaRule;
}

const AR = 0, TA = 1, GE = 2, CN = 3, LE = 4, VI = 5, LI = 6, SC = 7, SG = 8, CP = 9, AQ = 10, PI = 11;

export const VARGAS: readonly VargaDef[] = [
  { n: 1, name: "Rashi", rule: { type: "offset", odd: 0, even: 0 } },
  { n: 2, name: "Hora", rule: { type: "table", odd: [LE, CN], even: [CN, LE] } },
  { n: 3, name: "Drekkana", rule: { type: "offset", odd: 0, even: 0, step: 4 } }, // same sign, 5th, 9th
  { n: 4, name: "Chaturthamsha", rule: { type: "offset", odd: 0, even: 0, step: 3 } }, // same, 4th, 7th, 10th
  { n: 7, name: "Saptamsha", rule: { type: "offset", odd: 0, even: 6 } },
  { n: 9, name: "Navamsha", rule: { type: "element", starts: [AR, CP, LI, CN] } },
  { n: 10, name: "Dashamsha", rule: { type: "offset", odd: 0, even: 8 } },
  { n: 12, name: "Dwadashamsha", rule: { type: "offset", odd: 0, even: 0 } },
  { n: 16, name: "Shodashamsha", rule: { type: "modality", starts: [AR, LE, SG] } },
  { n: 20, name: "Vimshamsha", rule: { type: "modality", starts: [AR, SG, LE] } },
  { n: 24, name: "Chaturvimshamsha", rule: { type: "parity", odd: LE, even: CN } },
  { n: 27, name: "Bhamsha", rule: { type: "element", starts: [AR, CN, LI, CP] } },
  {
    n: 30, name: "Trimshamsha",
    rule: {
      type: "unequal",
      odd: [[5, AR], [10, AQ], [18, SG], [25, GE], [30, LI]],
      even: [[5, TA], [12, VI], [20, PI], [25, CP], [30, SC]],
    },
  },
  { n: 40, name: "Khavedamsha", rule: { type: "parity", odd: AR, even: LI } },
  { n: 45, name: "Akshavedamsha", rule: { type: "modality", starts: [AR, LE, SG] } },
  { n: 60, name: "Shashtiamsha", rule: { type: "offset", odd: 0, even: 0 } },
];

// Chara karaka names, highest degree first. Spec 4.9.
export const KARAKAS_7 = ["AK", "AmK", "BK", "MK", "PK", "GK", "DK"] as const;
export const KARAKAS_8 = ["AK", "AmK", "BK", "MK", "PiK", "PK", "GK", "DK"] as const;

export const KARAKA_FULL_NAME: Record<string, string> = {
  AK: "Atma", AmK: "Amatya", BK: "Bhratri", MK: "Matri",
  PiK: "Pitri", PK: "Putra", GK: "Gnati", DK: "Dara",
};

// ---- Vimshottari dasha. Spec 4.10. ----
// The order of lords is NAKSHATRA_LORD_CYCLE (Ketu, Venus, Sun, ...). Total 120 years.
export const DASHA_YEARS: Record<GrahaId, number> = {
  Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17,
};

// Length of one dasha "year" in days (setting). The first entry is the default.
export const DASHA_YEAR_LENGTHS = [
  { days: 365.25636, label: "365.25636 days (sidereal year)" },
  { days: 365.25, label: "365.25 days (Julian year)" },
  { days: 365.2425, label: "365.2425 days (calendar year)" },
  { days: 360, label: "360 days (Savana year)" },
] as const;

export const DASHA_LEVELS = ["Mahadasha", "Antardasha", "Pratyantardasha", "Sookshma"] as const;

// ---- Transits. Spec 5.2 and 5.3. ----

// Gochara (Brihat Samhita): good houses counted from the natal Moon.
export const GOCHARA_GOOD_HOUSES: Record<GrahaId, readonly number[]> = {
  Sun: [3, 6, 10, 11],
  Moon: [1, 3, 6, 7, 10, 11],
  Mars: [3, 6, 11],
  Mercury: [2, 4, 6, 8, 10, 11],
  Jupiter: [2, 5, 7, 9, 11],
  Venus: [1, 2, 3, 4, 5, 8, 9, 11, 12],
  Saturn: [3, 6, 11],
  Rahu: [3, 6, 11],
  Ketu: [3, 6, 11],
};

// Vedha: [good house, blocking house], both counted from the natal Moon.
// A good transit is blocked when another planet transits the blocking house.
const SATURN_VEDHA: ReadonlyArray<readonly [number, number]> = [[3, 12], [6, 9], [11, 5]];
export const VEDHA_PAIRS: Record<GrahaId, ReadonlyArray<readonly [number, number]>> = {
  Sun: [[3, 9], [6, 12], [10, 4], [11, 5]],
  Moon: [[1, 5], [3, 9], [6, 12], [7, 2], [10, 4], [11, 8]],
  Mars: SATURN_VEDHA,
  Mercury: [[2, 5], [4, 3], [6, 9], [8, 1], [10, 8], [11, 12]],
  Jupiter: [[2, 12], [5, 4], [7, 3], [9, 10], [11, 8]],
  Venus: [[1, 8], [2, 7], [3, 1], [4, 10], [5, 9], [8, 5], [9, 11], [11, 3], [12, 6]],
  Saturn: SATURN_VEDHA,
  Rahu: SATURN_VEDHA, // nodes follow Saturn
  Ketu: SATURN_VEDHA,
};

// Rahu and Ketu's good transit houses differ between texts, so they are a setting.
// "samhita" (default, as in the project spec, after Brihat Samhita): 3, 6, 11 with Saturn's vedha.
// "phaladeepika": Phaladeepika 26.2 says Rahu and Ketu are like the Sun, read here as the Sun's
// good houses (3, 6, 10, 11) and the Sun's vedha pairs.
export const NODE_GOCHARA_OPTIONS = {
  samhita: { label: "3, 6, 11 (Brihat Samhita)", houses: [3, 6, 11], vedha: SATURN_VEDHA },
  phaladeepika: { label: "3, 6, 10, 11, like the Sun (Phaladeepika 26.2)", houses: [3, 6, 10, 11], vedha: [[3, 9], [6, 12], [10, 4], [11, 5]] },
} as const satisfies Record<string, { label: string; houses: readonly number[]; vedha: ReadonlyArray<readonly [number, number]> }>;
export type NodeGocharaOption = keyof typeof NODE_GOCHARA_OPTIONS;

/** Good transit houses from the natal Moon, with Rahu and Ketu as set. */
export function gocharaGoodHouses(id: GrahaId, nodeGochara: NodeGocharaOption = "samhita"): readonly number[] {
  return id === "Rahu" || id === "Ketu" ? NODE_GOCHARA_OPTIONS[nodeGochara].houses : GOCHARA_GOOD_HOUSES[id];
}

/** Vedha pairs, with Rahu and Ketu as set. */
export function vedhaPairs(id: GrahaId, nodeGochara: NodeGocharaOption = "samhita"): ReadonlyArray<readonly [number, number]> {
  return id === "Rahu" || id === "Ketu" ? NODE_GOCHARA_OPTIONS[nodeGochara].vedha : VEDHA_PAIRS[id];
}

// Pairs that never cause vedha to each other.
export const VEDHA_EXEMPT: ReadonlyArray<readonly [GrahaId, GrahaId]> = [
  ["Sun", "Saturn"],
  ["Moon", "Mercury"],
  // Rahu and Ketu are always opposite, so they would block each other permanently (11th-5th).
  ["Rahu", "Ketu"],
];

// Tara Bala: count from the birth star to the transit star, then the remainder on dividing by 9.
export const TARA_NAMES = [
  "Janma", "Sampat", "Vipat", "Kshema", "Pratyak", "Sadhana", "Naidhana", "Mitra", "Param Mitra",
] as const;

// Special stars, counted from the birth star (spec section 6). The value is the
// name where the spec gives one; an empty name is flagged by number only.
export const SPECIAL_TARAS: Record<number, string> = {
  1: "Janma", 10: "", 16: "", 18: "", 22: "Vainashika", 25: "",
};

// Graha drishti by sign: which houses (counted from itself) each planet aspects.
export const GRAHA_ASPECTS: Record<Exclude<GrahaId, "Rahu" | "Ketu">, readonly number[]> = {
  Sun: [7], Moon: [7], Mercury: [7], Venus: [7],
  Mars: [4, 7, 8],
  Jupiter: [5, 7, 9],
  Saturn: [3, 7, 10],
};

// Rahu/Ketu aspects differ between traditions, so this is a setting.
export const NODE_ASPECT_OPTIONS = {
  "5-7-9": { label: "5th, 7th and 9th", houses: [5, 7, 9] },
  "7": { label: "7th only", houses: [7] },
  none: { label: "No aspects", houses: [] },
} as const;
export type NodeAspectOption = keyof typeof NODE_ASPECT_OPTIONS;

// Default orb (degrees) for "transit planet conjunct natal point".
export const DEFAULT_CONJUNCTION_ORB = 3;

// Lahiri (Chitrapaksha) ayanamsa definition. Spec 4.2.
export const LAHIRI_EPOCH_JD_TT = 2435553.5; // 1956-03-21 00:00 TT
export const LAHIRI_EPOCH_VALUE_DEG = 23 + 15 / 60 + 0.658 / 3600; // 23d 15m 00.658s

// ---- Nakshatra tables used by the Nakshatra analysis (Phase 2, approved 22 Nov 2026) ----
// Standard Ashtakoota tables as commonly taught. Animal only: the male/female pairing of
// the yonis differs between sources and is only needed for matching, so it is left out.

/** Yoni (animal) of each nakshatra, index 0 = Ashwini. */
export const NAKSHATRA_YONI: readonly string[] = [
  "Horse", "Elephant", "Sheep", "Serpent", "Serpent", "Dog", "Cat", "Sheep", "Cat",
  "Rat", "Rat", "Cow", "Buffalo", "Tiger", "Buffalo", "Tiger", "Deer", "Deer",
  "Dog", "Monkey", "Mongoose", "Monkey", "Lion", "Horse", "Lion", "Cow", "Elephant",
];

/** Nadi of each nakshatra: Adi (Vata), Madhya (Pitta), Antya (Kapha); the order zig-zags in sixes. */
export const NAKSHATRA_NADI: readonly string[] = Array.from({ length: 27 }, (_, i) =>
  ["Adi (Vata)", "Madhya (Pitta)", "Antya (Kapha)", "Antya (Kapha)", "Madhya (Pitta)", "Adi (Vata)"][i % 6]);

// ---- Natural significations (karakatva) of the planets ----
// A short summary as commonly taught from BPHS and Phaladeepika on karakatva; not a
// quotation, and deliberately limited to significations those texts broadly agree on.
// Edit freely: the Interpretation page reads them from here.
export const PLANET_KARAKATVA: Record<GrahaId, string> = {
  Sun: "the soul, father, authority and government, vitality, honour and leadership; bones and the right eye",
  Moon: "the mind, mother, emotions, nourishment, comfort and the public; bodily fluids and the left eye",
  Mars: "courage, energy, younger siblings, land and property, conflict, discipline and surgery; blood",
  Mercury: "intellect, speech, learning, writing, trade and calculation, friends and humour; the skin and nerves",
  Jupiter: "wisdom, teachers, dharma, children, wealth and good fortune; for a woman, the husband; the liver",
  Venus: "the spouse (for a man, the wife), love, beauty, the arts, comforts, vehicles and luxury; the reproductive system",
  Saturn: "longevity, labour and service, discipline, delay, sorrow, old age and chronic illness; the legs",
  Rahu: "the foreign and unconventional, ambition and obsession, sudden events, poison and confusion",
  Ketu: "detachment, spirituality and liberation (moksha), sudden loss, research and hidden knowledge",
};

// ---- What each divisional chart is read for (Phase 3) ----
// Purposes as commonly taught from BPHS (the Shodashavarga chapter). `houses` are the houses
// read in that chart for its purpose; `karakas` are the natural significators checked there
// (BPHS sthira karakas; career as in the Life areas tab). Editable.
export const VARGA_PURPOSES: Record<number, { purpose: string; houses: readonly number[]; karakas: readonly GrahaId[] }> = {
  1: { purpose: "the body and the whole life: the foundation that every other chart refines", houses: [1], karakas: [] },
  2: { purpose: "wealth", houses: [], karakas: [] },
  3: { purpose: "siblings, courage and initiative", houses: [3], karakas: ["Mars"] },
  4: { purpose: "fortune, property and home", houses: [4], karakas: [] },
  7: { purpose: "children", houses: [5], karakas: ["Jupiter"] },
  9: { purpose: "marriage and the spouse, dharma, and the real strength of each planet", houses: [7, 9], karakas: ["Venus", "Jupiter"] },
  10: { purpose: "career, status and actions in the world", houses: [10], karakas: ["Sun", "Mercury", "Jupiter", "Saturn"] },
  12: { purpose: "parents and lineage", houses: [4, 9], karakas: ["Moon", "Sun"] },
  16: { purpose: "vehicles, comforts and happiness", houses: [4], karakas: ["Venus"] },
  20: { purpose: "spiritual practice and devotion", houses: [], karakas: [] },
  24: { purpose: "education and learning", houses: [4, 5], karakas: ["Mercury", "Jupiter"] },
  27: { purpose: "general strengths and weaknesses", houses: [], karakas: [] },
  30: { purpose: "misfortunes and difficulties", houses: [], karakas: [] },
  40: { purpose: "auspicious and inauspicious effects from the mother's side", houses: [], karakas: [] },
  45: { purpose: "auspicious and inauspicious effects from the father's side; character", houses: [], karakas: [] },
  60: { purpose: "past karma; a fine check on every matter (needs a very accurate birth time)", houses: [], karakas: [] },
};

// ---- The ten life areas of the Interpretation page (Phase 4) ----
// Which houses, significators (karakas), divisional charts and Jaimini points are read for each
// area. Bhava significations as commonly taught from BPHS; edit freely. `primary` houses carry
// twice the weight of `supporting` ones in the tool's weighing.
export interface LifeAreaDef {
  id: string;
  label: string;
  primary: readonly number[];
  supporting: readonly number[];
  karakas: readonly GrahaId[];
  vargas: readonly number[];
  /** Jaimini chara karaka read for the area (7-karaka names; PiK exists only in the 8 scheme). */
  charaKaraka: string | null;
  /** House whose arudha pada is read (10 = A10, 12 = Upapada), or null. */
  arudha: number | null;
  /** Why the houses were chosen, and any caution. */
  note: string;
}

export const LIFE_AREAS: readonly LifeAreaDef[] = [
  { id: "career", label: "Career and profession", primary: [10], supporting: [2, 6], karakas: ["Sun", "Mercury", "Jupiter", "Saturn"], vargas: [10], charaKaraka: "AmK", arudha: 10,
    note: "The 10th is action and status; with the 2nd and 6th it forms the artha trikona (earning, service)." },
  { id: "marriage", label: "Marriage and relationships", primary: [7], supporting: [2, 8], karakas: ["Venus", "Jupiter"], vargas: [9], charaKaraka: "DK", arudha: 12,
    note: "The 7th is the partner; the 2nd is family life and the 8th the longevity of the marriage. Venus signifies the wife and Jupiter the husband; the tool does not know the native's sex, so both are read." },
  { id: "finance", label: "Finance and wealth", primary: [2, 11], supporting: [5, 9], karakas: ["Jupiter"], vargas: [2], charaKaraka: null, arudha: null,
    note: "The 2nd is accumulated wealth and the 11th gains; the 5th and 9th are the other Dhana houses (fortune, merit)." },
  { id: "education", label: "Education", primary: [4, 5], supporting: [2, 9], karakas: ["Mercury", "Jupiter"], vargas: [24], charaKaraka: null, arudha: null,
    note: "The 4th is schooling and the 5th intelligence; the 2nd is early learning and speech, the 9th higher learning." },
  { id: "family", label: "Family and parents", primary: [4, 9], supporting: [2], karakas: ["Moon", "Sun"], vargas: [12], charaKaraka: "MK", arudha: null,
    note: "The 4th is the mother (Moon) and the 9th the father (Sun); some traditions read the father from the 10th. The 2nd is the family." },
  { id: "children", label: "Children", primary: [5], supporting: [9], karakas: ["Jupiter"], vargas: [7], charaKaraka: "PK", arudha: null,
    note: "The 5th is children; the 9th is the 5th from the 5th (bhavat bhavam)." },
  { id: "health", label: "Health indications", primary: [1, 6], supporting: [8, 12], karakas: ["Sun", "Moon"], vargas: [], charaKaraka: null, arudha: null,
    note: "The 1st is the body and vitality, the 6th illness, the 8th chronic matters and longevity, the 12th hospitalisation. Astrological indications only, never a medical opinion. D30 (misfortunes) is read in the Divisional charts section." },
  { id: "spirituality", label: "Spirituality", primary: [9, 12], supporting: [5], karakas: ["Jupiter", "Ketu"], vargas: [20], charaKaraka: "AK", arudha: null,
    note: "The 9th is dharma, the 12th liberation (moksha) and the 5th mantra and devotion. In Jaimini the Karakamsa and the 12th from it are read." },
  { id: "foreign", label: "Foreign travel and settlement", primary: [12], supporting: [9, 3], karakas: ["Rahu"], vargas: [], charaKaraka: null, arudha: null,
    note: "The 12th is foreign residence, the 9th long journeys and the 3rd short travel; Rahu signifies the foreign." },
  { id: "property", label: "Property and assets", primary: [4], supporting: [2, 11], karakas: ["Mars", "Venus"], vargas: [4, 16], charaKaraka: null, arudha: null,
    note: "The 4th is land, home and vehicles; the 2nd and 11th are assets and gains. Mars signifies land and Venus vehicles." },
];
