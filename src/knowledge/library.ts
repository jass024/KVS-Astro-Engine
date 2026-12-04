// The classical reference library (Phase 5, started 22 Nov 2026).
//
// Every entry names the text, the translator and edition that was actually read, the chapter
// and the verse numbers AS PRINTED in that copy, a short paraphrase in this tool's own words
// (no translation text is copied), and how the tool's own rule compares: "matches",
// "differs" (the text says something the tool does not do) or "related" (relevant background).
// Nothing here was written from memory: each reference was read in the source listed, and
// three were re-checked by hand (Phaladeepika 6.5, 6.14 and 6.19).
//
// Saravali and Jataka Parijata are not included yet: no freely readable English text of either
// was found online (Saravali only as a Sanskrit scan). Their entries can be added from the
// astrologer's own copies in the same format.

import type { GrahaId } from "../astro/constants";
import type { ChartFacts } from "../astro/facts";
import { ordinal } from "../astro/interpretation";

export type TextId = "PD" | "BJ" | "BPHS";

export interface ClassicalText {
  title: string;
  translator: string;
  edition: string;
  url: string;
  /** How reliable the copy's numbering is. */
  caution: string;
}

export const TEXTS: Record<TextId, ClassicalText> = {
  PD: {
    title: "Phaladeepika (Mantreswara)",
    translator: "V. Subrahmanya Sastri",
    edition: "2nd edition, 1950, read on wisdomlib.org",
    url: "https://www.wisdomlib.org/hinduism/book/phaladeepika-by-mantreswara-text-and-translation",
    caution: "wisdomlib's text is OCR and marked not proofread; verse numbers are as printed there and should be checked against the printed book.",
  },
  BJ: {
    title: "Brihat Jataka (Varahamihira)",
    translator: "Michael D. Neely",
    edition: "Sanskrit/English, republished with permission on wisdomlib.org (one page per verse)",
    url: "https://www.wisdomlib.org/hinduism/book/brihat-jataka-by-varahamihira-sanskrit-english",
    caution: "Some points come from the translator's word-for-word notes rather than the verse translation; this is said where it applies.",
  },
  BPHS: {
    title: "Brihat Parashara Hora Shastra",
    translator: "R. Santhanam (as its editorial notes indicate)",
    edition: "plain-text copy on archive.org (\"ParasharaHoraSastra\"); edition and year are not stated in the copy read",
    url: "https://archive.org/details/ParasharaHoraSastra",
    caution: "OCR text with garbled verse numbers in places; check against the printed Santhanam edition.",
  },
};

export type ToolStatus = "matches" | "differs" | "related";

/** When an entry applies to a chart. */
export type Applies =
  | { kind: "yoga"; ids: readonly string[] }
  | { kind: "conjunction"; a: GrahaId; b: GrahaId }
  | { kind: "planet"; planet: GrahaId }
  | { kind: "mercury-with-malefic" }
  | { kind: "lord-in-dusthana" }
  | { kind: "debilitated" }
  | { kind: "always"; topic: string };

export interface ClassicalEntry {
  id: string;
  text: TextId;
  chapter: number;
  chapterTitle: string;
  /** Verse numbers as printed in the copy read. */
  verses: string;
  topic: string;
  /** In this tool's own words. */
  paraphrase: string;
  tool: ToolStatus;
  toolNote?: string;
  applies: Applies;
  /** The page read (chapter page, or the verse page for Brihat Jataka). */
  url: string;
}

const PD_CH = (doc: string) => `https://www.wisdomlib.org/hinduism/book/phaladeepika-by-mantreswara-text-and-translation/d/${doc}.html`;
const BJ_V = (doc: string) => `https://www.wisdomlib.org/hinduism/book/brihat-jataka-by-varahamihira-sanskrit-english/d/${doc}.html`;
const BPHS_URL = TEXTS.BPHS.url;
const PD6 = PD_CH("doc1621578");

export const ENTRIES: readonly ClassicalEntry[] = [
  // ---- Phaladeepika, ch. 6: Yogas and their effects ----
  { id: "pd-6-5", text: "PD", chapter: 6, chapterTitle: "Yogas and their effects", verses: "5", topic: "Sunapha, Anapha, Durudhura, Kemadruma",
    paraphrase: "Planets other than the Sun in the 2nd, the 12th or both from the Moon give Sunapha, Anapha and Durudhura; when none of the three is formed, the yoga is Kemadruma.",
    tool: "matches", toolNote: "The verse does not say whether Rahu and Ketu count; the tool leaves them out.",
    applies: { kind: "yoga", ids: ["sunapha", "anapha", "durudhura", "kemadruma"] }, url: PD6 },
  { id: "pd-6-5-note", text: "PD", chapter: 6, chapterTitle: "Yogas and their effects", verses: "5 (translator's note)", topic: "Kemadruma cancelled",
    paraphrase: "Some authorities hold that Kemadruma does not arise when the Moon or a kendra is joined by a planet, or when planets occupy a kendra from the Moon.",
    tool: "matches", toolNote: "Adopted 22 Nov 2026: the tool marks Kemadruma cancelled when a planet joins the Moon or is in a kendra from it. The note's \"a kendra joined by a planet\" is read as a kendra from the Moon.",
    applies: { kind: "yoga", ids: ["kemadruma"] }, url: PD6 },
  { id: "pd-6-14", text: "PD", chapter: 6, chapterTitle: "Yogas and their effects", verses: "14", topic: "Kesari (Gajakesari) and Shakata",
    paraphrase: "The Moon in a kendra from Jupiter gives Kesari yoga. The Moon in the 6th, 8th or 12th from Jupiter gives Shakata, which does not arise if the Moon is in a kendra from the Lagna.",
    tool: "matches", applies: { kind: "yoga", ids: ["gajakesari", "shakata"] }, url: PD6 },
  { id: "pd-6-8", text: "PD", chapter: 6, chapterTitle: "Yogas and their effects", verses: "8", topic: "Vesi, Vasi, Ubhayachari",
    paraphrase: "Benefics other than the Moon in the 2nd, the 12th or both from the Sun give the auspicious Vesi, Vasi and Ubhayachari; malefics there give their inauspicious counterparts.",
    tool: "matches", toolNote: "Adopted 22 Nov 2026: the tool still forms them with any planet (BPHS 38.1) and labels each as the Shubha, Papa or mixed version.",
    applies: { kind: "yoga", ids: ["vesi", "vasi", "ubhayachari"] }, url: PD6 },
  { id: "pd-6-19", text: "PD", chapter: 6, chapterTitle: "Yogas and their effects", verses: "19", topic: "Amala",
    paraphrase: "Benefics in the 10th house from the Lagna or from the Moon give Amala yoga.",
    tool: "matches", applies: { kind: "yoga", ids: ["amala"] }, url: PD6 },
  { id: "pd-6-42", text: "PD", chapter: 6, chapterTitle: "Yogas and their effects", verses: "42", topic: "Adhi",
    paraphrase: "Benefics in the 6th, 7th and 8th from the Moon, or from the Lagna, give Adhi yoga.",
    tool: "matches", toolNote: "Adopted 22 Nov 2026: the tool also counts from the Lagna. It reads \"benefics\" as Mercury, Jupiter and Venus, all three.",
    applies: { kind: "yoga", ids: ["adhi"] }, url: PD6 },
  { id: "pd-6-1-4", text: "PD", chapter: 6, chapterTitle: "Yogas and their effects", verses: "1, 4", topic: "Pancha Mahapurusha",
    paraphrase: "Mars, Mercury, Jupiter, Venus or Saturn in its own or exaltation sign in a kendra gives Ruchaka, Bhadra, Hamsa, Malavya or Sasa; verse 4 allows the kendra to be counted from the Moon as well.",
    tool: "matches", toolNote: "Adopted 22 Nov 2026: the tool also counts from the Moon and labels such yogas \"(from the Moon)\".",
    applies: { kind: "yoga", ids: ["ruchaka", "bhadra", "hamsa", "malavya", "sasa"] }, url: PD6 },
  { id: "pd-6-32", text: "PD", chapter: 6, chapterTitle: "Yogas and their effects", verses: "32–33", topic: "Parivartana: Maha, Dainya, Khala",
    paraphrase: "Two house lords each occupying the other's house: Dainya when the lord of the 6th, 8th or 12th is one of them, Khala when the 3rd lord is, Maha otherwise.",
    tool: "matches", applies: { kind: "yoga", ids: ["parivartana"] }, url: PD6 },
  { id: "pd-6-57", text: "PD", chapter: 6, chapterTitle: "Yogas and their effects", verses: "57 (results 63, 65, 69)", topic: "Harsha, Sarala, Vimala",
    paraphrase: "Yogas arise when house lords occupy the 6th, 8th or 12th, or when the houses are afflicted by malefics; by the order of the list Harsha belongs to the 6th, Sarala to the 8th and Vimala to the 12th.",
    tool: "differs", toolNote: "Kept as before at the astrologer's choice (22 Nov 2026): the tool checks only the lord's placement, not the malefic-affliction alternative. The name for each house follows the order of the verse.",
    applies: { kind: "yoga", ids: ["harsha", "sarala", "vimala"] }, url: PD6 },

  // ---- Phaladeepika, ch. 7: Maharajayogas ----
  { id: "pd-7-26", text: "PD", chapter: 7, chapterTitle: "Maharajayogas", verses: "26, 29", topic: "Neecha Bhanga Raja Yoga",
    paraphrase: "A debilitated planet whose debilitation-sign lord, or exaltation-sign lord, is in a kendra from the Lagna or the Moon gives royal status.",
    tool: "matches", toolNote: "For the second condition the tool uses the planet exalted in the debilitation sign, the variant reading given in the translator's footnote.",
    applies: { kind: "yoga", ids: ["neecha-bhanga"] }, url: PD_CH("doc1621579") },
  { id: "pd-7-27", text: "PD", chapter: 7, chapterTitle: "Maharajayogas", verses: "27, 28", topic: "Further Neecha Bhanga conditions",
    paraphrase: "Debilitation is also redeemed when the lords of the debilitation and exaltation signs are in kendras from each other (27), or when the debilitated planet is aspected by the lord of its debilitation sign (28).",
    tool: "matches", toolNote: "Adopted 22 Nov 2026: both conditions are checked and named in the yoga's evidence.",
    applies: { kind: "debilitated" }, url: PD_CH("doc1621579") },

  // ---- Phaladeepika, ch. 2: Planets ----
  { id: "pd-2-27", text: "PD", chapter: 2, chapterTitle: "Planets and their varieties", verses: "27", topic: "Natural malefics, and Mercury",
    paraphrase: "The waning Moon, the Sun, Mars, Rahu, Ketu and Saturn are malefics; Mercury joined with any of them becomes malefic too.",
    tool: "matches", toolNote: "Adopted 22 Nov 2026: the tool now counts Mercury joined by a malefic as a malefic.",
    applies: { kind: "mercury-with-malefic" }, url: PD_CH("doc1621574") },
  { id: "pd-2-21", text: "PD", chapter: 2, chapterTitle: "Planets and their varieties", verses: "21–23", topic: "Natural and temporary friendship",
    paraphrase: "Each planet's natural friends, neutrals and enemies (21–22); planets 2nd, 3rd, 4th, 10th, 11th or 12th from each other are friends for the time being (23).",
    tool: "matches", applies: { kind: "always", topic: "dignity" }, url: PD_CH("doc1621574") },
  { id: "pd-2-23", text: "PD", chapter: 2, chapterTitle: "Planets and their varieties", verses: "23", topic: "Aspects",
    paraphrase: "Every planet aspects the 7th fully; Saturn also the 3rd and 10th, Jupiter the 5th and 9th, Mars the 4th and 8th; other houses receive partial aspects.",
    tool: "matches", applies: { kind: "always", topic: "aspects" }, url: PD_CH("doc1621574") },
  ...([
    ["Sun", "1", "father, gold and copper, courage, royal service and authority"],
    ["Moon", "2", "the mother, peace of mind, water, food and milk, and fame"],
    ["Mars", "3", "strength, brothers, land, weapons and battle, enemies"],
    ["Mercury", "4", "learning, intelligence and eloquence, the arts, the maternal uncle, friends"],
    ["Jupiter", "5", "knowledge, good qualities, sons, wisdom and reverence"],
    ["Venus", "6", "wealth, vehicles, ornaments, the wife and marriage, music and pleasures"],
    ["Saturn", "7", "longevity and death, sickness, poverty and debt, servitude and labour"],
  ] as const).map(([planet, verse, what]): ClassicalEntry => ({
    id: `pd-2-${verse}`, text: "PD", chapter: 2, chapterTitle: "Planets and their varieties", verses: verse, topic: `What ${planet} signifies`,
    paraphrase: `${planet} is consulted for ${what}.`,
    tool: "related", toolNote: "The tool's short list of significations is in PLANET_KARAKATVA (constants.ts).",
    applies: { kind: "planet", planet }, url: PD_CH("doc1621574"),
  })),

  // ---- Phaladeepika, ch. 15: studying the bhavas ----
  { id: "pd-15-1", text: "PD", chapter: 15, chapterTitle: "Method of studying the effects of the Bhavas", verses: "1–2", topic: "Benefics and malefics on a house",
    paraphrase: "A house gives full good results when occupied or aspected by benefics or by its own lord and free of malefics; benefics or its lord in the kendras and trikonas from it help it.",
    tool: "matches", toolNote: "The house weighing scores benefic and malefic occupants and aspects.",
    applies: { kind: "always", topic: "houses" }, url: PD_CH("doc1621587") },
  { id: "pd-15-5", text: "PD", chapter: 15, chapterTitle: "Method of studying the effects of the Bhavas", verses: "5", topic: "A house lord in the 6th, 8th or 12th",
    paraphrase: "A house whose lord is in the 6th, 8th or 12th suffers, unless a benefic aspect saves it.",
    tool: "related", toolNote: "The tool counts the 6th, 8th and 12th from the house itself; check which reckoning your edition intends.",
    applies: { kind: "lord-in-dusthana" }, url: PD_CH("doc1621587") },
  { id: "pd-15-17", text: "PD", chapter: 15, chapterTitle: "Method of studying the effects of the Bhavas", verses: "17", topic: "Karakas of the twelve houses",
    paraphrase: "Significators from the 1st house on: Sun; Jupiter; Mars; Moon and Mercury; Jupiter; Saturn and Mars; Venus; Saturn; Sun and Jupiter; Jupiter, Sun, Mercury and Saturn; Jupiter; Saturn.",
    tool: "related", toolNote: "The life-area reports use some different significators: property Mars and Venus, health Sun and Moon, spirituality Jupiter and Ketu, foreign travel Rahu (LIFE_AREAS in constants.ts).",
    applies: { kind: "always", topic: "houses" }, url: PD_CH("doc1621587") },
  { id: "pd-15-20", text: "PD", chapter: 15, chapterTitle: "Method of studying the effects of the Bhavas", verses: "20–21", topic: "Reading a house as a Lagna, and from its karaka",
    paraphrase: "Treat the house as the Lagna and read its twelve houses from it; relatives are also read by taking the sign of their karaka as the Lagna.",
    tool: "related", toolNote: "The tool reads each lord's position from its house, but does not yet read houses from their karakas.",
    applies: { kind: "always", topic: "houses" }, url: PD_CH("doc1621587") },

  // ---- Phaladeepika, ch. 20: dasas and bhuktis ----
  { id: "pd-20-29", text: "PD", chapter: 20, chapterTitle: "Dasas of the several Bhava-lords and their Bhuktis", verses: "29", topic: "Sub-period lord counted from the period lord",
    paraphrase: "A bhukti lord in the 6th, 8th or 12th from the dasa lord gives unhappy results; in other positions the results are good.",
    tool: "matches", toolNote: "Adopted 22 Nov 2026: outside the 6th, 8th and 12th the daśā in depth calls the position favourable.",
    applies: { kind: "always", topic: "dasha" }, url: PD_CH("doc1621592") },
  { id: "pd-20-42", text: "PD", chapter: 20, chapterTitle: "Dasas of the several Bhava-lords and their Bhuktis", verses: "42, 49", topic: "Kendra and trikona lords in dasas",
    paraphrase: "A trikona lord in a kendra, or a kendra lord in a trikona, is auspicious; a trikona lord's dasa with a kendra lord's bhukti, and the reverse, is good.",
    tool: "related", applies: { kind: "always", topic: "dasha" }, url: PD_CH("doc1621592") },
  { id: "pd-20-30", text: "PD", chapter: 20, chapterTitle: "Dasas of the several Bhava-lords and their Bhuktis", verses: "30", topic: "Good influence graded by dignity",
    paraphrase: "A planet's good influence is greatest in exaltation and falls step by step through moolatrikona, own, friendly and enemy signs to nothing in debilitation; the reverse holds for malefics.",
    tool: "related", toolNote: "The tool's weighing scores dignity as +2, +1, −1 or −2 instead of fractions.",
    applies: { kind: "always", topic: "dignity" }, url: PD_CH("doc1621592") },

  // ---- Phaladeepika, ch. 26: transits ----
  { id: "pd-26-2", text: "PD", chapter: 26, chapterTitle: "Transits of Planets", verses: "2–5", topic: "Good transit houses from the Moon",
    paraphrase: "Good houses from the natal Moon: Sun 3, 6, 10, 11; Moon 1, 3, 6, 7, 10, 11; Mars and Saturn 3, 6, 11; Mercury 2, 4, 6, 8, 10, 11; Jupiter 2, 5, 7, 9, 11; Venus all but 6, 7 and 10; Rahu and Ketu like the Sun.",
    tool: "related", toolNote: "Matches the tool for the seven planets. For Rahu and Ketu this verse is a setting in the Transit tab (added 22 Nov 2026); the default stays 3, 6 and 11 from the project spec (Brihat Samhita).",
    applies: { kind: "always", topic: "transits" }, url: PD_CH("doc1621598") },
  { id: "pd-26-3", text: "PD", chapter: 26, chapterTitle: "Transits of Planets", verses: "3–8", topic: "Vedha (obstruction)",
    paraphrase: "Each good transit house has a blocking house (for the Sun: 3–9, 6–12, 10–4, 11–5, and so on for each planet); there is no vedha between the Sun and Saturn, nor between the Moon and Mercury.",
    tool: "matches", toolNote: "Every vedha pair in the tool's table agrees with these verses.",
    applies: { kind: "always", topic: "transits" }, url: PD_CH("doc1621598") },

  // ---- Brihat Jataka (Neely) ----
  { id: "bj-2-5", text: "BJ", chapter: 2, chapterTitle: "Planets", verses: "2.5 (translator's notes)", topic: "Natural malefics, and Mercury",
    paraphrase: "The waning Moon, the Sun, Mars and Saturn are malefics, and so is Mercury when joined with them.",
    tool: "matches", toolNote: "Adopted 22 Nov 2026 (with Phaladeepika 2.27).",
    applies: { kind: "mercury-with-malefic" }, url: BJ_V("doc1501588") },
  { id: "bj-2-13", text: "BJ", chapter: 2, chapterTitle: "Planets", verses: "2.13", topic: "Aspects",
    paraphrase: "Aspects fall on the 3rd and 10th, the 5th and 9th, the 4th and 8th and, fully, the 7th; Saturn, Jupiter and Mars have special aspects.",
    tool: "matches", applies: { kind: "always", topic: "aspects" }, url: BJ_V("doc1501596") },
  { id: "bj-2-16", text: "BJ", chapter: 2, chapterTitle: "Planets", verses: "2.16–2.18", topic: "Natural and temporary friendship",
    paraphrase: "Each planet's natural friends, neutrals and enemies (2.16–2.17); planets 2nd, 3rd, 4th, 10th, 11th or 12th from one another are temporary friends (2.18).",
    tool: "matches", applies: { kind: "always", topic: "dignity" }, url: BJ_V("doc1501599") },
  { id: "bj-2-1", text: "BJ", chapter: 2, chapterTitle: "Planets", verses: "2.1", topic: "What each planet is",
    paraphrase: "The Sun is the soul, the Moon the mind, Mars strength, Mercury speech, Jupiter knowledge and happiness, Venus desire and Saturn sorrow.",
    tool: "related", applies: { kind: "always", topic: "planets" }, url: BJ_V("doc1501584") },
  { id: "bj-13-3", text: "BJ", chapter: 13, chapterTitle: "Moon Yogas", verses: "13.3", topic: "Sunapha, Anapha, Durudhura, Kemadruma",
    paraphrase: "Planets other than the Sun in the 2nd, 12th or both from the Moon give Sunapha, Anapha and Durudhura; otherwise the yoga is Kemadruma, which does not hold when the Moon is in a kendra or joined by a planet.",
    tool: "matches", toolNote: "Adopted 22 Nov 2026: the cancellation in this verse is checked.",
    applies: { kind: "yoga", ids: ["sunapha", "anapha", "durudhura", "kemadruma"] }, url: BJ_V("doc1501763") },
  { id: "bj-13-2", text: "BJ", chapter: 13, chapterTitle: "Moon Yogas", verses: "13.2", topic: "Adhi",
    paraphrase: "Benefics in the 6th, 7th and 8th from the Moon give Adhi yoga.",
    tool: "matches", toolNote: "The tool reads \"benefics\" as Mercury, Jupiter and Venus, all three.",
    applies: { kind: "yoga", ids: ["adhi"] }, url: BJ_V("doc1501762") },
  { id: "bj-14-1", text: "BJ", chapter: 14, chapterTitle: "Two Planet Yogas", verses: "14.1", topic: "The Sun with Mercury",
    paraphrase: "The Sun joined with Mercury makes the native clever, intelligent, well known and comfortable.",
    tool: "related", toolNote: "The tool reports this conjunction as Budhaditya Yoga.",
    applies: { kind: "conjunction", a: "Sun", b: "Mercury" }, url: BJ_V("doc1501770") },
  { id: "bj-14-2", text: "BJ", chapter: 14, chapterTitle: "Two Planet Yogas", verses: "14.2", topic: "The Moon with Mars",
    paraphrase: "The Moon joined with Mars: the verse lists trading occupations and some adversity concerning the mother.",
    tool: "related", toolNote: "The tool reports this conjunction as Chandra-Mangala Yoga.",
    applies: { kind: "conjunction", a: "Moon", b: "Mars" }, url: BJ_V("doc1501771") },

  // ---- BPHS (archive.org copy) ----
  { id: "bphs-45-3", text: "BPHS", chapter: 45, chapterTitle: "Avasthas", verses: "3–4", topic: "Baladi avasthas",
    paraphrase: "Bala, Kumara, Yuva, Vriddha and Mrita run in 6° parts in odd signs and in reverse in even signs; they give a quarter, half, full, negligible and no results.",
    tool: "matches", applies: { kind: "always", topic: "avasthas" }, url: BPHS_URL },
  { id: "bphs-45-5", text: "BPHS", chapter: 45, chapterTitle: "Avasthas", verses: "5–6", topic: "Jagradadi avasthas",
    paraphrase: "In its own or exaltation sign a planet is awake, in a friend's or neutral sign dreaming, in an enemy's sign or debilitation asleep; the results are full, medium and nil.",
    tool: "matches", applies: { kind: "always", topic: "avasthas" }, url: BPHS_URL },
  { id: "bphs-34-2", text: "BPHS", chapter: 34, chapterTitle: "Yogakarakas", verses: "2–7, 14", topic: "Functional nature by lordship",
    paraphrase: "Trikona lords give good results; lords of the 3rd, 6th and 11th give evil; benefics owning kendras lose their goodness and malefics owning kendras cease to be harmful; the 8th lord is not auspicious, but the Sun and Moon are free of that blemish.",
    tool: "matches", applies: { kind: "always", topic: "functional" }, url: BPHS_URL },
  { id: "bphs-34-8", text: "BPHS", chapter: 34, chapterTitle: "Yogakarakas", verses: "8–10", topic: "Natural nature for lordship results",
    paraphrase: "Jupiter and Venus are benefic, the Moon middling, Mercury neutral, and the Sun, Saturn and Mars malefic.",
    tool: "related", toolNote: "The tool's natural-benefic rule follows Phaladeepika 2.27: Mercury is a benefic unless joined by a malefic, the Moon when waxing.",
    applies: { kind: "always", topic: "functional" }, url: BPHS_URL },
  { id: "bphs-26-2", text: "BPHS", chapter: 26, chapterTitle: "Graha Drishti", verses: "2–5", topic: "Aspects",
    paraphrase: "All planets aspect the 7th fully; Saturn, Jupiter and Mars have special full aspects on the 3rd and 10th, the 5th and 9th, and the 4th and 8th.",
    tool: "matches", applies: { kind: "always", topic: "aspects" }, url: BPHS_URL },
  { id: "bphs-37-7", text: "BPHS", chapter: 37, chapterTitle: "Lunar Yogas", verses: "7–10", topic: "Sunapha, Anapha, Durudhura",
    paraphrase: "A planet other than the Sun in the 2nd, the 12th or both from the Moon gives Sunapha, Anapha and Durudhura.",
    tool: "matches", applies: { kind: "yoga", ids: ["sunapha", "anapha", "durudhura"] }, url: BPHS_URL },
  { id: "bphs-37-11", text: "BPHS", chapter: 37, chapterTitle: "Lunar Yogas", verses: "11–13", topic: "Kemadruma",
    paraphrase: "Kemadruma arises when, apart from the Sun, no planet is in the 2nd or 12th from the Moon, nor in a kendra from it.",
    tool: "matches", toolNote: "Adopted 22 Nov 2026: a planet in a kendra from the Moon (or with it) cancels Kemadruma.",
    applies: { kind: "yoga", ids: ["kemadruma"] }, url: BPHS_URL },
  { id: "bphs-38-1", text: "BPHS", chapter: 38, chapterTitle: "Solar Yogas", verses: "1–3", topic: "Vesi, Vasi, Ubhayachari",
    paraphrase: "A planet other than the Moon in the 2nd, the 12th or both from the Sun gives Vesi, Vasi and Ubhayachari.",
    tool: "matches", applies: { kind: "yoga", ids: ["vesi", "vasi", "ubhayachari"] }, url: BPHS_URL },
  { id: "bphs-30-1", text: "BPHS", chapter: 30, chapterTitle: "Upapada", verses: "1–12", topic: "The Upapada and the 2nd from it",
    paraphrase: "Benefics on or aspecting the Upapada, and a benefic sign or influence in the 2nd from it, favour marriage and children; malefics or a debilitated planet in the 2nd from it harm the marriage.",
    tool: "matches", toolNote: "The marriage report reads the 2nd from the Upapada.",
    applies: { kind: "always", topic: "marriage" }, url: BPHS_URL },
];

// ---- Matching an entry to a chart ----

export interface ClassicalMatch {
  entry: ClassicalEntry;
  /** Why it applies to this chart, in plain words. */
  why: string;
}

const MALEFIC_COMPANY: readonly GrahaId[] = ["Sun", "Mars", "Saturn", "Rahu", "Ketu"];

/** The entries that apply to a chart, each with the reason. */
export function classicalFor(f: ChartFacts): ClassicalMatch[] {
  const out: ClassicalMatch[] = [];
  for (const entry of ENTRIES) {
    const a = entry.applies;
    let why: string | null = null;
    if (a.kind === "yoga") {
      const formed = f.yogas.filter((y) => a.ids.includes(y.id)).map((y) => y.name);
      if (formed.length) why = `Formed in this chart: ${formed.join(", ")}.`;
    } else if (a.kind === "conjunction") {
      const c = f.planets[a.a].conjunctions.find((x) => x.with === a.b);
      if (c) why = `${a.a} and ${a.b} are together in the ${ordinal(f.planets[a.a].g.house)} house.`;
    } else if (a.kind === "planet") {
      const p = f.planets[a.planet];
      why = `${a.planet} is in the ${ordinal(p.g.house)} house of this chart.`;
    } else if (a.kind === "mercury-with-malefic") {
      const company = f.planets.Mercury.conjunctions.map((c) => c.with)
        .filter((id) => MALEFIC_COMPANY.includes(id) || (id === "Moon" && !f.waxingMoon));
      if (company.length) why = `Mercury is joined by ${company.join(", ")} in this chart.`;
    } else if (a.kind === "lord-in-dusthana") {
      const hit = f.houses.filter((h) => {
        const lord = f.planets[h.lord];
        const n = ((lord.g.sign - h.sign + 12) % 12) + 1;
        return [6, 8, 12].includes(n);
      }).map((h) => ordinal(h.house));
      if (hit.length) why = `The lords of the ${hit.join(", ")} are in the 6th, 8th or 12th from their houses.`;
    } else if (a.kind === "debilitated") {
      const deb = Object.values(f.planets).filter((p) => p.standing === "debilitated").map((p) => p.id);
      if (deb.length) why = `Debilitated in this chart: ${deb.join(", ")}.`;
    } else {
      why = `Used by the tool for ${a.topic}.`;
    }
    if (why) out.push({ entry, why });
  }
  return out;
}

/** Entries about one yoga or dosha (by its library id). */
export function classicalForYoga(id: string): ClassicalEntry[] {
  return ENTRIES.filter((e) => e.applies.kind === "yoga" && e.applies.ids.includes(id));
}

/** "Phaladeepika (Mantreswara) 6.14, tr. V. Subrahmanya Sastri" */
export function citation(e: ClassicalEntry): string {
  const t = TEXTS[e.text];
  const where = e.text === "BJ" ? e.verses : `${e.chapter}.${e.verses}`;
  return `${t.title} ${where}, tr. ${t.translator}`;
}
