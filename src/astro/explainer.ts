// Reading explainer: for one life area it lists the indicators (ranked by strength) and the
// factors that support or oppose them, each with the rule's source. It never gives a verdict:
// the factors are NOT weighed against one another.
//
// Everything is read from the D1 chart with whole-sign houses, natural benefics and malefics,
// and aspects by sign. Functional (lordship-based) benefic and malefic nature is not applied.

import { arudhaPadas } from "./arudha";
import { aspectOn } from "./aspects";
import { naturalNature } from "./nature";
import { ashtakavarga, SAV_TOTAL } from "./ashtakavarga";
import type { Chart, GrahaPosition } from "./chart";
import { EXALTATION_SIGN, SIGN_LORD, SIGNS, type GrahaId } from "./constants";
import type { DashaPeriod } from "./dasha";
import { charaKarakas } from "./karakas";
import { MOOLATRIKONA, type ShadbalaResult } from "./shadbala";
import { compoundRelation, DIGNITY_LABEL, PLANETS_7, vimshopakaBala, type Planet7 } from "./strength";
import { vargaSign } from "./vargas";
import { findYogas } from "./yogas";

export type AreaId = "career" | "marriage" | "health";

interface AreaDef {
  label: string;
  house: number;
  /** Natural significators of the house (BPHS, karakas of the bhavas). */
  karakas: Planet7[];
  /** Divisional chart read for this area, if any. */
  varga: number | null;
  vargaName: string;
  /** Jaimini chara karaka for the area, if any. */
  charaKaraka: string | null;
}

export const AREAS: Record<AreaId, AreaDef> = {
  career: { label: "Career", house: 10, karakas: ["Sun", "Mercury", "Jupiter", "Saturn"], varga: 10, vargaName: "Dashamsha (D10)", charaKaraka: "AmK" },
  marriage: { label: "Marriage", house: 7, karakas: ["Venus"], varga: 9, vargaName: "Navamsha (D9)", charaKaraka: "DK" },
  health: { label: "Health", house: 1, karakas: ["Sun"], varga: null, vargaName: "", charaKaraka: null },
};

export type Side = "supporting" | "opposing" | "context";

export interface Factor {
  side: Side;
  /** Which indicator the factor is about, e.g. "10th lord Saturn". */
  about: string;
  text: string;
  source: string;
}

export interface Indicator {
  planet: GrahaId;
  roles: string[];
  /** Shadbala total ÷ required, when the birth place is known. */
  shadbalaRatio: number | null;
  /** Vimshopaka Bala (Shodashavarga), out of 20; null for Rahu and Ketu. */
  vimshopaka: number | null;
}

export interface Explanation {
  area: AreaId;
  label: string;
  house: number;
  houseSign: number;
  indicators: Indicator[];
  factors: Factor[];
}

export interface ExplainInput {
  chart: Chart;
  shadbala: ShadbalaResult | null;
  /** Dasha periods running on the selected date (Mahadasha first), if known. */
  running: DashaPeriod[];
}

const SRC = {
  lords: "Brihat Parashara Hora Shastra (BPHS), effects of the bhava lords",
  dignity: "BPHS, dignities of the planets (exaltation, own sign, friendship)",
  occupants: "BPHS and Phaladeepika: benefics strengthen the house they occupy; malefics do well in the upachaya houses (3, 6, 10, 11)",
  aspects: "BPHS, graha drishti (aspects of the planets)",
  combust: "BPHS and Phaladeepika: a combust planet loses strength",
  karaka: "BPHS, karakas (natural significators) of the bhavas",
  shadbala: "BPHS, Shadbala: a planet below its required strength gives reduced results",
  vimshopaka: "BPHS, Vimshopaka Bala: 15 to 20 full results, 10 to 15 medium, 5 to 10 small",
  ashtaka: "BPHS, Ashtakavarga: a house with more than the average bindus prospers (practice: 28 or more)",
  varga: "BPHS, use of the divisional charts",
  jaimini: "Jaimini Sutras and BPHS, chara karakas and arudha padas",
  upapada: "BPHS, Upapada chapter: the second from the Upapada shows the stability of marriage",
  dasha: "BPHS, Vimshottari dasha: results of a house come in the periods of its lord, occupants and significators",
} as const;

const KENDRA_TRIKONA = [1, 4, 5, 7, 9, 10];
const DUSTHANA = [6, 8, 12];
const UPACHAYA = [3, 6, 10, 11];
/** Aspect of a planet on a sign; Rahu and Ketu cast no aspects in the Life areas reading. */
const aspectBy = (id: GrahaId, from: number, to: number) => aspectOn(id, from, to, "none");
const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

/** Build the explanation for one life area. */
export function explain(area: AreaId, input: ExplainInput): Explanation {
  const { chart } = input;
  const def = AREAS[area];
  const lagna = chart.ascendant.sign;
  const graha = (id: GrahaId): GrahaPosition => chart.grahas.find((g) => g.id === id)!;
  const sign = (id: GrahaId) => graha(id).sign;
  const count = (from: number, to: number) => ((to - from + 12) % 12) + 1;
  const house = (id: GrahaId) => count(lagna, sign(id));
  const lordOf = (h: number) => SIGN_LORD[(lagna + h - 1) % 12] as Planet7;
  const houseSign = (lagna + def.house - 1) % 12;

  // Natural nature: Mercury joined with a malefic counts as malefic (Phaladeepika 2.27).
  const isBenefic = (id: GrahaId) => naturalNature(id, chart) === "benefic";
  const nature = (id: GrahaId) => (isBenefic(id) ? "natural benefic" : "natural malefic");

  const factors: Factor[] = [];
  const add = (side: Side, about: string, text: string, source: string) => factors.push({ side, about, text, source });
  const roles = new Map<GrahaId, string[]>();
  const role = (id: GrahaId, name: string) => {
    const list = roles.get(id) ?? [];
    if (!list.includes(name)) list.push(name);
    roles.set(id, list);
  };

  /** Standing of a planet by sign in D1, as a factor. */
  const dignityFactor = (id: Planet7, about: string) => {
    const s = sign(id);
    const deg = graha(id).deg;
    const [mtSign, mtFrom, mtTo] = MOOLATRIKONA[id];
    if (EXALTATION_SIGN[id] === s) return add("supporting", about, `${id} is exalted in ${SIGNS[s]}`, SRC.dignity);
    if ((EXALTATION_SIGN[id]! + 6) % 12 === s) return add("opposing", about, `${id} is debilitated in ${SIGNS[s]}`, SRC.dignity);
    if (s === mtSign && deg >= mtFrom && deg < mtTo) return add("supporting", about, `${id} is in its moolatrikona in ${SIGNS[s]}`, SRC.dignity);
    if (SIGN_LORD[s] === id) return add("supporting", about, `${id} is in its own sign ${SIGNS[s]}`, SRC.dignity);
    const relation = compoundRelation(id, SIGN_LORD[s] as Planet7, sign);
    const text = `${id} is in ${SIGNS[s]}, the sign of ${SIGN_LORD[s]}: ${DIGNITY_LABEL[relation].toLowerCase()}'s sign`;
    add(relation === "friend" || relation === "greatFriend" ? "supporting" : relation === "neutral" ? "context" : "opposing", about, text, SRC.dignity);
  };

  /** Where a planet sits, whether it is combust, who is with it and who aspects it. */
  const placementFactors = (id: Planet7, about: string, source: string) => {
    const h = house(id);
    const where = `${id} is in the ${ordinal(h)} house (${SIGNS[sign(id)]})`;
    if (KENDRA_TRIKONA.includes(h)) add("supporting", about, `${where}: a kendra or trikona`, source);
    else if (DUSTHANA.includes(h)) add("opposing", about, `${where}: a dusthana (6th, 8th or 12th)`, source);
    else add("context", about, `${where}`, source);
    dignityFactor(id, about);
    if (graha(id).combust) add("opposing", about, `${id} is combust (close to the Sun)`, SRC.combust);
    if (graha(id).retrograde) add("context", about, `${id} is retrograde`, SRC.dignity);
    for (const other of chart.grahas) {
      if (other.id === id) continue;
      if (other.sign === sign(id)) {
        add(isBenefic(other.id) ? "supporting" : "opposing", about, `${id} is joined by ${other.id}, a ${nature(other.id)}`, SRC.aspects);
      } else if (aspectBy(other.id, other.sign, sign(id))) {
        add(isBenefic(other.id) ? "supporting" : "opposing", about,
          `${id} is aspected by ${other.id} (${ordinal(count(other.sign, sign(id)))} aspect), a ${nature(other.id)}`, SRC.aspects);
      }
    }
  };

  // ---- The house itself ----
  const houseName = `${ordinal(def.house)} house (${SIGNS[houseSign]})`;
  const upachaya = UPACHAYA.includes(def.house);
  for (const g of chart.grahas) {
    if (g.sign === houseSign) {
      role(g.id, `in the ${ordinal(def.house)}`);
      const good = isBenefic(g.id) || upachaya;
      const why = isBenefic(g.id) ? "" : upachaya ? "; the house is an upachaya, where malefics do well" : "";
      add(good ? "supporting" : "opposing", houseName, `${g.id}, a ${nature(g.id)}, occupies the house${why}`, SRC.occupants);
    } else if (aspectBy(g.id, g.sign, houseSign)) {
      add(isBenefic(g.id) ? "supporting" : "opposing", houseName,
        `${g.id}, a ${nature(g.id)}, aspects the house from ${SIGNS[g.sign]} (${ordinal(count(g.sign, houseSign))} aspect)`, SRC.aspects);
    }
  }
  if (!chart.grahas.some((g) => g.sign === houseSign)) add("context", houseName, "No planet occupies the house", SRC.occupants);
  const av = ashtakavarga(sign, lagna);
  const sav = av.sav[houseSign];
  add(sav >= 28 ? "supporting" : sav < 25 ? "opposing" : "context", houseName,
    `Sarvashtakavarga of the house is ${sav} (the average is ${(SAV_TOTAL / 12).toFixed(0)})`, SRC.ashtaka);

  // ---- The house lord ----
  const lord = lordOf(def.house);
  const lordName = `${ordinal(def.house)} lord ${lord}`;
  role(lord, `${ordinal(def.house)} lord`);
  placementFactors(lord, lordName, SRC.lords);

  // ---- Natural significators ----
  // A significator that is also the house lord is already covered above; it is not listed twice.
  const otherKarakas = def.karakas.filter((k) => k !== lord);
  for (const k of def.karakas) role(k, "karaka");
  for (const k of otherKarakas) placementFactors(k, `Karaka ${k}`, SRC.karaka);

  // ---- The divisional chart of the area ----
  if (def.varga) {
    const n = def.varga;
    for (const [id, about] of [[lord, lordName], ...otherKarakas.map((k) => [k, `Karaka ${k}`])] as Array<[Planet7, string]>) {
      const vs = vargaSign(graha(id).lon, n);
      if (EXALTATION_SIGN[id] === vs) add("supporting", about, `In the ${def.vargaName} ${id} is exalted (${SIGNS[vs]})`, SRC.varga);
      else if ((EXALTATION_SIGN[id]! + 6) % 12 === vs) add("opposing", about, `In the ${def.vargaName} ${id} is debilitated (${SIGNS[vs]})`, SRC.varga);
      else if (SIGN_LORD[vs] === id) add("supporting", about, `In the ${def.vargaName} ${id} is in its own sign (${SIGNS[vs]})`, SRC.varga);
      if (n === 9 && vs === sign(id)) add("supporting", about, `${id} is vargottama: the same sign (${SIGNS[vs]}) in D1 and D9`, SRC.varga);
    }
  }

  // ---- Strength of the indicators ----
  const vimshopaka = new Map(vimshopakaBala((id) => graha(id).lon).map((r) => [r.planet as GrahaId, r.score.Shodashavarga]));
  const shad = new Map((input.shadbala?.planets ?? []).map((p) => [p.planet as GrahaId, p.ratio]));
  for (const id of [lord, ...otherKarakas]) {
    const about = id === lord ? lordName : `Karaka ${id}`;
    const ratio = shad.get(id);
    if (ratio !== undefined) {
      add(ratio >= 1 ? "supporting" : "opposing", about,
        `Shadbala of ${id} is ${ratio.toFixed(2)} times its required strength`, SRC.shadbala);
    }
    const score = vimshopaka.get(id)!;
    add(score >= 15 ? "supporting" : score < 10 ? "opposing" : "context", about,
      `Vimshopaka Bala of ${id} is ${score.toFixed(1)} out of 20`, SRC.vimshopaka);
  }

  // ---- Yogas that involve the house lord ----
  for (const yoga of findYogas(chart)) {
    if (!yoga.present || (yoga.id !== "raja" && yoga.id !== "dhana")) continue;
    for (const line of yoga.evidence) {
      if (line.includes(`${ordinal(def.house)} lord`)) add("supporting", lordName, `${yoga.name}: ${line}`, yoga.source);
    }
  }
  for (const [name, h] of [["Harsha", 6], ["Sarala", 8], ["Vimala", 12]] as Array<[string, number]>) {
    if (lordOf(h) === lord && DUSTHANA.includes(house(lord)) && def.house !== h) {
      add("context", lordName, `${lord} also rules the ${ordinal(h)}; placed in a dusthana it forms ${name} Yoga (Viparita Raja)`, "Phaladeepika (Mantreswara), ch. 6");
    }
  }

  // ---- Area-specific rules ----
  if (area === "health") {
    for (const h of [6, 8]) {
      const p = lordOf(h);
      if (p !== lord && house(p) === 1) add("opposing", houseName, `The ${ordinal(h)} lord ${p} occupies the Lagna`, SRC.lords);
    }
    for (const g of chart.grahas) {
      if (!isBenefic(g.id) && house(g.id) === 8) add("opposing", "8th house", `${g.id}, a natural malefic, is in the 8th house`, SRC.occupants);
    }
  }
  const lonOf = (id: GrahaId) => graha(id).lon;
  if (def.charaKaraka) {
    const karaka = charaKarakas(lonOf, 7).find((k) => k.karaka === def.charaKaraka)!;
    const id = karaka.graha as Planet7;
    const about = `${def.charaKaraka === "AmK" ? "Amatyakaraka" : "Darakaraka"} ${id}`;
    role(id, def.charaKaraka === "AmK" ? "Amatyakaraka" : "Darakaraka");
    const h = house(id);
    add(KENDRA_TRIKONA.includes(h) ? "supporting" : DUSTHANA.includes(h) ? "opposing" : "context", about,
      `${id} is the ${def.charaKaraka} (7-karaka scheme), in the ${ordinal(h)} house`, SRC.jaimini);
    dignityFactor(id, about);
  }
  const arudhas = arudhaPadas(lagna, sign);
  if (area === "career") {
    add("context", "Rajya Pada (A10)", `A10, the arudha of the 10th house, falls in ${SIGNS[arudhas[9]]} (${ordinal(count(lagna, arudhas[9]))} house)`, SRC.jaimini);
  }
  if (area === "marriage") {
    const ul = arudhas[11];
    const ulLord = SIGN_LORD[ul] as Planet7;
    add("context", "Upapada (UL)", `The Upapada falls in ${SIGNS[ul]}; its lord is ${ulLord}`, SRC.upapada);
    dignityFactor(ulLord, `Upapada lord ${ulLord}`);
    const second = (ul + 1) % 12;
    const there = chart.grahas.filter((g) => g.sign === second);
    for (const g of there) {
      add(isBenefic(g.id) ? "supporting" : "opposing", "Upapada (UL)",
        `${g.id}, a ${nature(g.id)}, is in the 2nd from the Upapada (${SIGNS[second]})`, SRC.upapada);
    }
    if (there.length === 0) add("context", "Upapada (UL)", `No planet is in the 2nd from the Upapada (${SIGNS[second]})`, SRC.upapada);
  }

  // ---- Timing on the selected date ----
  input.running.slice(0, 3).forEach((period, level) => {
    const held = roles.get(period.lord);
    if (held) {
      add("context", "Timing", `${["Mahadasha", "Antardasha", "Pratyantardasha"][level]} lord ${period.lord} is an indicator here (${held.join(", ")})`, SRC.dasha);
    }
  });

  // ---- Indicators, strongest first ----
  const indicators: Indicator[] = [...roles.entries()].map(([planet, list]) => ({
    planet, roles: list,
    shadbalaRatio: shad.get(planet) ?? null,
    vimshopaka: (PLANETS_7 as readonly string[]).includes(planet) ? vimshopaka.get(planet)! : null,
  }));
  const rank = (i: Indicator) => i.shadbalaRatio ?? (i.vimshopaka !== null ? i.vimshopaka / 20 : -1);
  indicators.sort((a, b) => rank(b) - rank(a));

  return { area, label: def.label, house: def.house, houseSign, indicators, factors };
}
