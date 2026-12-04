// Shared pieces of the Interpretation workspace: the label every statement carries, where its
// rule comes from, and the tool's own weighing of a planet's and a house's capacity.
//
// Three labels (shown in the UI):
//   classical - a rule from a named text with edition, chapter and verse, entered from the
//               astrologer's own books (none are entered yet: Phase 5)
//   taught    - a standard rule cited by text and chapter as commonly taught; verse not entered
//   tool      - this tool's weighing or wording; never presented as a classical rule

import { signCount } from "../astro/aspects";
import { formatDms } from "../astro/angles";
import { GRAHAS, SIGNS, type GrahaId } from "../astro/constants";
import { STANDING_LABEL, type ChartFacts, type HouseFacts, type PlanetFacts } from "../astro/facts";
import type { Dignity } from "../astro/strength";
import { HOUSE_SHORT, ordinal, type Rich } from "../astro/interpretation";

export type Tier = "classical" | "taught" | "tool";
export type Weight = "supporting" | "opposing" | "context";

export const TIER_LABEL: Record<Tier, string> = {
  classical: "Classical", taught: "Commonly taught", tool: "Tool synthesis",
};

/** One labelled statement with its source. */
export interface Finding {
  weight: Weight;
  text: string;
  tier: Tier;
  source: string;
}

/** A row of a facts table: a label and its value. */
export interface Row {
  label: string;
  value: Rich;
}

/** Sources, at the level of text and chapter as commonly cited. No verse numbers are given. */
export const SOURCES = {
  lordship: "BPHS, effects of the bhava lords; functional nature by lordship (as commonly summarised)",
  dignity: "BPHS, exaltation, moolatrikona, own sign and planetary friendship",
  aspects: "BPHS, graha drishti",
  occupants: "BPHS and Phaladeepika: benefics strengthen a house; malefics do well in the upachayas (3, 6, 10, 11)",
  houses: "BPHS: kendras (1, 4, 7, 10) and trikonas (1, 5, 9) are auspicious; the 6th, 8th and 12th are dusthanas",
  combust: "BPHS and Phaladeepika: a combust planet loses strength",
  vargottama: "Commonly taught: a planet in the same sign in D1 and D9 (vargottama) gains strength",
  navamsha: "BPHS, use of the divisional charts: the Navamsha confirms a planet's strength",
  shadbala: "BPHS, Shadbala: a planet below its required strength gives reduced results",
  ishta: "BPHS, Ishta and Kashta Phala",
  vimshopaka: "BPHS, Vimshopaka Bala: 15 to 20 full results, 10 to 15 medium, 5 to 10 small",
  ashtaka: "BPHS, Ashtakavarga: a sign with more bindus gives better results (practice: SAV 28 or more)",
  bhavaLord: "Commonly taught: a house suffers when its lord is in the 6th, 8th or 12th from it, and prospers when its lord is in a kendra or trikona from it",
  dasha: "BPHS, Vimshottari dasha: a planet gives its results in its own periods",
  starLord: "Commonly taught: a planet gives results through the nakshatra lord it occupies; planets in its nakshatras carry its themes",
  dispositor: "Commonly taught: a planet's results depend on the condition of its dispositor (the lord of the sign it occupies)",
  neechaBhanga: "BPHS and Phaladeepika, Neecha Bhanga (cancellation of debilitation), as in the yoga library",
  yuddha: "Commonly taught (Surya Siddhanta, BPHS): in a planetary war the winner gains strength and the defeated planet loses it; who wins depends on the rule chosen",
  avastha: "BPHS, Baladi and Jagradadi avasthas (as commonly taught)",
  karakatva: "BPHS and Phaladeepika on karakatva, summarised (as commonly taught)",
  nakshatra: "Nakshatra deity, symbol, Gana, Yoni and Nadi: traditional tables (as commonly taught)",
  jaimini: "Jaimini Sutras, rashi drishti, arudha and chara karakas (as commonly taught)",
  sandhi: "Commonly taught: the first and last degree of a sign is a junction (sandhi)",
  tool: "This tool's weighing of the factors listed; not a classical rule",
} as const;

export const KENDRA_TRIKONA = [1, 4, 5, 7, 9, 10];
const KENDRAS = [1, 4, 7, 10];
const TRIKONAS = [1, 5, 9];

/** "a kendra", "a trikona" or "a kendra and a trikona" for a house counted from somewhere. */
export function angleWord(h: number): string {
  const k = KENDRAS.includes(h);
  const t = TRIKONAS.includes(h);
  return k && t ? "both a kendra and a trikona" : k ? "a kendra" : t ? "a trikona" : "";
}

/** How one planet regards another: "a great friend", "a friend", "neutral", "an enemy", "a great enemy". */
export const RELATION_WORD: Record<Dignity, string> = {
  own: "its own", greatFriend: "a great friend", friend: "a friend", neutral: "neutral", enemy: "an enemy", greatEnemy: "a great enemy",
};

/** "a natural benefic and functionally malefic", "a natural malefic and a yogakaraka". */
export function natureSentence(p: PlanetFacts): string {
  const fn = p.functional.cls === "yogakaraka" ? "a yogakaraka" : `functionally ${p.functional.cls}`;
  return `a natural ${p.natural} and ${fn}`;
}
export const DUSTHANA = [6, 8, 12];
export const UPACHAYA = [3, 6, 10, 11];

export const isNode = (id: GrahaId) => id === "Rahu" || id === "Ketu";
export const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const listWords = (items: string[]) =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
export const deg = (d: number) => formatDms(d, false);

/** "Saturn (natural malefic, functionally a yogakaraka)" */
export function natureOf(p: PlanetFacts): string {
  const fn = p.functional.cls === "yogakaraka" ? "a yogakaraka" : `functionally ${p.functional.cls}`;
  return `natural ${p.natural}, ${fn}`;
}

/** "rules the 4th and 11th (home; gains, income)" or "rules no sign". */
export function rulesText(p: PlanetFacts): string {
  if (!p.rules.length) return "rules no sign";
  const words = p.rules.map(ordinal);
  return `rules the ${listWords(words)} (${p.rules.map((h) => HOUSE_SHORT[h]).join("; ")})`;
}

/** "in the 7th house (Libra), in a friend's sign" */
export function placeText(p: PlanetFacts): string {
  const standing = p.standing ? `, ${STANDING_LABEL[p.standing]}` : "";
  return `in the ${ordinal(p.g.house)} house (${SIGNS[p.g.sign]} ${deg(p.g.deg)})${standing}`;
}

// ---- Capacity: the tool's own weighing (labelled "Tool synthesis" everywhere it is shown) ----

export type CapacityLabel = "well supported" | "mixed" | "under pressure";

export interface CapacityPoint {
  text: string;
  points: number;
  source: string;
}

export interface Capacity {
  score: number;
  label: CapacityLabel;
  points: CapacityPoint[];
}

/** 3 or more points: well supported; -1 or less: under pressure; otherwise mixed. */
export function capacityLabel(score: number): CapacityLabel {
  return score >= 3 ? "well supported" : score <= -1 ? "under pressure" : "mixed";
}

function capacity(points: CapacityPoint[]): Capacity {
  const score = points.reduce((sum, p) => sum + p.points, 0);
  return { score, label: capacityLabel(score), points };
}

/**
 * How well placed a planet is to give its results, by this tool's weighing:
 *   sign standing: exalted, moolatrikona or own +2; friend or great friend +1; enemy -1; debilitated -2
 *   debilitation cancelled in the yoga library (Neecha Bhanga) +1
 *   house: a natural malefic in an upachaya (3, 6, 10, 11) +1; otherwise kendra or trikona +1, dusthana -1
 *   vargottama +1; otherwise exalted, moolatrikona or own sign in D9 +1, debilitated in D9 -1
 *   combust -1
 *   planetary war (two of Mars to Saturn within 1°): winner +1, defeated -1, by the rule chosen
 *   Shadbala at or above its minimum +1, below -1 (Vimshopaka 15+ / below 10 when there is no Shadbala)
 *   joined or aspected by a natural benefic +1; by a natural malefic -1 (the Sun is not counted again for a combust planet)
 *   Rahu and Ketu: their dispositor's capacity (+1 well supported, -1 under pressure)
 * Retrograde motion is shown but not scored, because its meaning differs between traditions.
 */
export function planetCapacity(p: PlanetFacts, f: ChartFacts): Capacity {
  const points: CapacityPoint[] = [];
  const add = (text: string, n: number, source: string) => { if (n !== 0) points.push({ text, points: n, source }); };

  if (isNode(p.id)) {
    const d = planetCapacity(f.planets[p.dispositor], f);
    add(`Acts for its dispositor ${p.dispositor}, which is ${d.label}`, d.label === "well supported" ? 1 : d.label === "under pressure" ? -1 : 0, SOURCES.dispositor);
  } else if (p.standing) {
    const s = p.standing;
    const n = s === "exalted" || s === "moolatrikona" || s === "own" ? 2
      : s === "greatFriend" || s === "friend" ? 1
      : s === "debilitated" ? -2 : s === "enemy" || s === "greatEnemy" ? -1 : 0;
    add(`${capitalise(STANDING_LABEL[s])} (${SIGNS[p.g.sign]})`, n, SOURCES.dignity);
    if (s === "debilitated") {
      const cancelled = p.yogas.some((y) => y.id === "neecha-bhanga" && !y.name.endsWith("(D9)") &&
        y.evidence.some((e) => e.startsWith(`${p.id} is debilitated`)));
      if (cancelled) add("Its debilitation is cancelled (Neecha Bhanga)", 1, SOURCES.neechaBhanga);
    }
  }

  const h = p.g.house;
  if (p.natural === "malefic" && UPACHAYA.includes(h)) add(`In the ${ordinal(h)}, an upachaya, where a natural malefic does well`, 1, SOURCES.occupants);
  else if (KENDRA_TRIKONA.includes(h)) add(`In the ${ordinal(h)}, ${angleWord(h)}`, 1, SOURCES.houses);
  else if (DUSTHANA.includes(h)) add(`In the ${ordinal(h)}, a dusthana`, -1, SOURCES.houses);

  if (!isNode(p.id)) {
    const d9 = p.vargas.find((v) => v.n === 9)!;
    if (p.condition.vargottama) add(`Vargottama: ${SIGNS[p.g.sign]} in both D1 and D9`, 1, SOURCES.vargottama);
    else if (d9.standing === "exalted" || d9.standing === "own") add(`In D9 it is ${STANDING_LABEL[d9.standing]} (${SIGNS[d9.sign]})`, 1, SOURCES.navamsha);
    else if (d9.standing === "debilitated") add(`In D9 it is debilitated (${SIGNS[d9.sign]})`, -1, SOURCES.navamsha);
  }

  if (p.condition.combust) add(`Combust: ${deg(p.sunGap!)} from the Sun (orb ${p.combustOrb}°)`, -1, SOURCES.combust);
  if (p.war?.winner) {
    const other = p.war.a.id === p.id ? p.war.b.id : p.war.a.id;
    add(p.war.winner === p.id ? `Wins its planetary war with ${other}` : `Defeated in its planetary war with ${other}`, p.war.winner === p.id ? 1 : -1, SOURCES.yuddha);
  }

  if (p.shadbala) {
    const r = p.shadbala.ratio;
    add(r >= 1 ? `Shadbala ${r.toFixed(2)}× its required minimum` : `Shadbala below its required minimum (${r.toFixed(2)}×)`, r >= 1 ? 1 : -1, SOURCES.shadbala);
  } else if (p.vimshopaka && f.strengthSource === "vimshopaka") {
    const v = p.vimshopaka.score.Shodashavarga;
    add(`Vimshopaka Bala ${v.toFixed(1)} of 20`, v >= 15 ? 1 : v < 10 ? -1 : 0, SOURCES.vimshopaka);
  }

  const influencers = [
    ...p.conjunctions.map((c) => c.with),
    ...p.aspectsReceived.map((a) => a.from),
  ].filter((id, i, all) => all.indexOf(id) === i && !(id === "Sun" && p.condition.combust));
  const benefics = influencers.filter((id) => f.planets[id].natural === "benefic");
  const malefics = influencers.filter((id) => f.planets[id].natural === "malefic");
  if (benefics.length) add(`Joined or aspected by natural benefic${benefics.length > 1 ? "s" : ""} ${listWords(benefics)}`, 1, SOURCES.aspects);
  if (malefics.length) add(`Joined or aspected by natural malefic${malefics.length > 1 ? "s" : ""} ${listWords(malefics)}`, -1, SOURCES.aspects);

  return capacity(points);
}

/**
 * How well supported a house is, by this tool's weighing:
 *   its lord well supported +1 / under pressure -1
 *   its lord in a kendra or trikona from the house +1; in the 6th, 8th or 12th from it -1
 *   each occupant other than the lord: natural benefic +1; natural malefic +1 in an upachaya, else -1
 *   aspected by natural benefics +1; by natural malefics -1
 *   Sarvashtakavarga 28 or more +1; below 25 -1
 */
export function houseCapacity(h: HouseFacts, f: ChartFacts): Capacity {
  const points: CapacityPoint[] = [];
  const add = (text: string, n: number, source: string) => { if (n !== 0) points.push({ text, points: n, source }); };
  const lord = f.planets[h.lord];
  const lc = planetCapacity(lord, f);
  add(`Its lord ${h.lord} is ${lc.label}`, lc.label === "well supported" ? 1 : lc.label === "under pressure" ? -1 : 0, SOURCES.tool);
  const fromHouse = signCount(h.sign, lord.g.sign);
  if (DUSTHANA.includes(fromHouse)) add(`Its lord is in the ${ordinal(fromHouse)} from the house`, -1, SOURCES.bhavaLord);
  else if (KENDRA_TRIKONA.includes(fromHouse)) {
    add(fromHouse === 1 ? "Its lord is in the house itself" : `Its lord is in the ${ordinal(fromHouse)} from the house, ${angleWord(fromHouse)} from it`, 1, SOURCES.bhavaLord);
  }
  for (const id of h.occupants) {
    if (id === h.lord) continue;
    const o = f.planets[id];
    if (o.natural === "benefic") add(`${id}, a natural benefic, occupies it`, 1, SOURCES.occupants);
    else if (UPACHAYA.includes(h.house)) add(`${id}, a natural malefic, occupies an upachaya`, 1, SOURCES.occupants);
    else add(`${id}, a natural malefic, occupies it`, -1, SOURCES.occupants);
  }
  const benefics = h.aspectedBy.filter((a) => f.planets[a.id].natural === "benefic").map((a) => a.id);
  const malefics = h.aspectedBy.filter((a) => f.planets[a.id].natural === "malefic").map((a) => a.id);
  if (benefics.length) add(`Aspected by natural benefic${benefics.length > 1 ? "s" : ""} ${listWords(benefics)}`, 1, SOURCES.aspects);
  if (malefics.length) add(`Aspected by natural malefic${malefics.length > 1 ? "s" : ""} ${listWords(malefics)}`, -1, SOURCES.aspects);
  add(`Sarvashtakavarga ${h.sav} bindus`, h.sav >= 28 ? 1 : h.sav < 25 ? -1 : 0, SOURCES.ashtaka);
  return capacity(points);
}

/** The two or three heaviest points on each side, for a one-line verdict. */
export function topPoints(c: Capacity, n = 3): { plus: string[]; minus: string[] } {
  // Lower-case the first letter inside a sentence, but never a planet's name.
  // Keep capitals on planets, strength names, divisional charts and yoga or dosha names.
  const keep = [...GRAHAS, "Shadbala", "Sarvashtakavarga", "Vimshopaka", "Strong-potential"];
  const proper = (text: string) =>
    keep.some((w) => text.startsWith(w)) || /^D\d/.test(text) || /^[A-Z][\w-]*( [\w-]+){0,3} (Yoga|Dosha)\b/.test(text);
  const inline = (text: string) => (proper(text) ? text : text.charAt(0).toLowerCase() + text.slice(1));
  const plus = c.points.filter((p) => p.points > 0).sort((a, b) => b.points - a.points).slice(0, n).map((p) => inline(p.text));
  const minus = c.points.filter((p) => p.points < 0).sort((a, b) => a.points - b.points).slice(0, n).map((p) => inline(p.text));
  return { plus, minus };
}

export const scoreText = (score: number) => (score > 0 ? `+${score}` : score < 0 ? `−${-score}` : "0");

/** "mixed (+1). For: …. Against: …." as rich text. */
export function verdictRich(c: Capacity): Rich {
  const { plus, minus } = topPoints(c);
  const parts: Rich = [{ b: `${c.label} (${scoreText(c.score)})` }, "."];
  if (plus.length) parts.push(" For: ", plus.join("; "), ".");
  if (minus.length) parts.push(" Against: ", minus.join("; "), ".");
  return parts;
}
