// Section A: the Lagna. The rising sign and degree, its nakshatra, the Lagna lord, the
// planets occupying and aspecting the Lagna and its lord, the Navamsha and Dashamsha Lagnas,
// and a Jaimini view kept apart. The synthesis is the tool's wording of these facts.

import { formatDms } from "../astro/angles";
import { signCount } from "../astro/aspects";
import { SIGNS, SIGNS_SANSKRIT } from "../astro/constants";
import { STANDING_LABEL, type ChartFacts } from "../astro/facts";
import { HOUSE_MEANING, NAKSHATRA_INFO, SIGN_BODY, SIGN_TEMPERAMENT, ordinal, type Rich } from "../astro/interpretation";
import {
  capitalise, deg, houseCapacity, listWords, natureOf, placeText, planetCapacity, verdictRich, type Capacity, type Row,
} from "./common";

const MODALITY = ["movable", "fixed", "dual"] as const;
const ELEMENT = ["fire", "earth", "air", "water"] as const;
const b = (text: string) => ({ b: text });

export interface LagnaReport {
  rows: Row[];
  jaimini: Row[];
  /** The Lagna as the 1st house. */
  capacity: Capacity;
  lordCapacity: Capacity;
  /** Within 1° of a sign boundary. */
  sandhi: boolean;
  synthesis: Rich[];
}

export function lagnaReport(f: ChartFacts): LagnaReport {
  const L = f.lagna;
  const asc = f.chart.ascendant;
  const first = f.houses[0];
  const lord = f.planets[L.lord];
  const lordCap = planetCapacity(lord, f);
  const cap = houseCapacity(first, f);
  const star = f.planets[L.nakshatraLord];
  const info = NAKSHATRA_INFO[asc.nakshatra.index];
  const lordD9 = lord.vargas.find((v) => v.n === 9)!;
  const sandhi = L.deg < 1 || L.deg > 29;
  const describe = (id: keyof typeof f.planets) => `${id} (${natureOf(f.planets[id])})`;

  const rows: Row[] = [
    { label: "Ascendant", value: [b(`${SIGNS[L.sign]} (${SIGNS_SANSKRIT[L.sign]})`), ` ${formatDms(L.deg)}`, sandhi ? " · within 1° of the sign boundary (sandhi)" : ""] },
    { label: "Sign nature", value: [`${capitalise(MODALITY[L.sign % 3])}, ${ELEMENT[L.sign % 4]} · Kalapurusha body area: ${SIGN_BODY[L.sign]}`] },
    { label: "Rising nakshatra", value: [b(`${asc.nakshatra.name} pada ${asc.nakshatra.pada}`), ` · lord ${star.id} ${placeText(star)}`] },
    { label: "Lagna lord", value: [b(lord.id), ` ${placeText(lord)}`, lord.condition.combust ? " · combust" : "", lord.g.retrograde ? " · retrograde" : ""] },
    { label: "Lagna lord's strength", value: lord.shadbala
      ? [`Shadbala ${lord.shadbala.ratio.toFixed(2)}× its minimum · Ishta ${lord.shadbala.ishta.toFixed(1)}, Kashta ${lord.shadbala.kashta.toFixed(1)}`]
      : [`Vimshopaka ${lord.vimshopaka!.score.Shodashavarga.toFixed(1)} of 20 (Shadbala needs the birth place)`] },
    { label: "Planets in the Lagna", value: first.occupants.length ? [first.occupants.map(describe).join("; ")] : ["None"] },
    { label: "Aspects on the Lagna", value: first.aspectedBy.length
      ? [first.aspectedBy.map((a) => `${a.id} (${ordinal(a.nth)} aspect)`).join("; ")] : ["None"] },
    { label: "On the Lagna lord", value: [
      lord.conjunctions.length ? `joined by ${lord.conjunctions.map((c) => `${c.with} (${deg(c.gap)})`).join(", ")}` : "not joined by any planet",
      "; ",
      lord.aspectsReceived.length ? `aspected by ${lord.aspectsReceived.map((a) => `${a.from} (${ordinal(a.nth)})`).join(", ")}` : "not aspected",
    ] },
    { label: "Navamsha (D9)", value: [
      `D9 Lagna ${SIGNS[L.d9]}${L.d9 === L.sign ? " (vargottama Lagna)" : ""} · Lagna lord in D9: ${SIGNS[lordD9.sign]}`,
      lordD9.standing ? `, ${STANDING_LABEL[lordD9.standing]}` : "", `, the ${ordinal(lordD9.house)} from the D9 Lagna`,
    ] },
    { label: "Dashamsha (D10)", value: [`D10 Lagna ${SIGNS[L.d10]} · Lagna lord in D10: ${SIGNS[lord.vargas.find((v) => v.n === 10)!.sign]}`] },
  ];

  // Jaimini: arudha, upapada, karakamsa and rashi drishti on the Lagna sign.
  const al = f.arudhas[0];
  const inAl = f.chart.grahas.filter((x) => x.sign === al).map((x) => x.id);
  const ak = Object.values(f.planets).find((p) => p.karaka === "AK");
  const jaimini: Row[] = [
    { label: "Arudha Lagna (AL)", value: [b(SIGNS[al]), `, the ${ordinal(signCount(L.sign, al))} from the Lagna · planets in it: ${inAl.length ? inAl.join(", ") : "none"}`] },
    { label: "Upapada (UL)", value: [b(SIGNS[f.arudhas[11]]), `, the ${ordinal(signCount(L.sign, f.arudhas[11]))} from the Lagna`] },
    ...(ak ? [{ label: "Karakamsa", value: [`The Atmakaraka ${ak.id} is in `, b(SIGNS[ak.vargas.find((v) => v.n === 9)!.sign]), " in D9"] as Rich }] : []),
    { label: "Rashi drishti on the Lagna sign", value: [first.jaiminiFrom.length ? first.jaiminiFrom.join(", ") : "none"] },
  ];

  // ---- Synthesis ----
  const synthesis: Rich[] = [];
  synthesis.push([
    b(`${SIGNS[L.sign]} rises`), ` at ${formatDms(L.deg, false)}, in `, b(`${asc.nakshatra.name} pada ${asc.nakshatra.pada}`), ". ",
    `${SIGNS[L.sign]} is a ${MODALITY[L.sign % 3]}, ${ELEMENT[L.sign % 4]} sign: ${SIGN_TEMPERAMENT[L.sign]}. `,
    `The rising nakshatra adds its own colour: ${info.keywords}.`,
    sandhi ? " The Lagna is within 1° of the sign boundary, so a birth-time error of a few minutes could change the rising sign; check the birth time before relying on Lagna-based judgements (commonly taught: sandhi)." : "",
  ]);
  synthesis.push([
    "The Lagna lord ", b(lord.id), ` is ${placeText(lord)}, so the native's energy and direction turn towards ${HOUSE_MEANING[lord.g.house]}. `,
    "Weighing its condition (tool synthesis), the Lagna lord is ", ...verdictRich(lordCap),
  ]);

  const benefic = [...first.occupants, ...first.aspectedBy.map((a) => a.id)].filter((id, i, all) => all.indexOf(id) === i);
  if (benefic.length) {
    const good = benefic.filter((id) => f.planets[id].natural === "benefic");
    const bad = benefic.filter((id) => f.planets[id].natural === "malefic");
    synthesis.push([
      "Planets touching the Lagna: ", benefic.map(describe).join("; "), ". ",
      good.length ? `Natural benefic influence comes from ${listWords(good)}` : "No natural benefic touches the Lagna",
      bad.length ? `; natural malefic influence from ${listWords(bad)}.` : ".",
      " Their functional nature for this Lagna is given beside each name: a natural malefic that is functionally benefic still helps in its own way, and the reverse.",
    ]);
  } else {
    synthesis.push(["No planet occupies or aspects the Lagna, so the Lagna lord's condition carries the main weight."]);
  }

  synthesis.push([
    `In the Navamsha the Lagna is ${SIGNS[L.d9]}`, L.d9 === L.sign ? " (vargottama, which steadies the Lagna)" : "",
    `, and the Lagna lord is ${SIGNS[lordD9.sign]}${lordD9.standing ? `, ${STANDING_LABEL[lordD9.standing]}` : ""}`,
    lordD9.standing === "exalted" || lordD9.standing === "own" ? ": the D9 confirms its strength."
      : lordD9.standing === "debilitated" ? ": the D9 does not confirm its strength." : ".",
    " The D9 confirms or qualifies D1; it does not replace it.",
  ]);
  synthesis.push(["Taking the Lagna as a house (tool synthesis), it is ", ...verdictRich(cap)]);

  return { rows, jaimini, capacity: cap, lordCapacity: lordCap, sandhi, synthesis };
}
