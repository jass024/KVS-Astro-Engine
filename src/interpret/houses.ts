// Section C: the twelve houses. For each: sign, meaning, lord and where it is, occupants,
// aspects, Sarvashtakavarga, the nakshatras in the sign, yogas touching the lord or the
// occupants, divisional-chart confirmation and the dashas that activate the house.
//
// Divisional charts read per house are the purposes named in the spec (section I):
// D9 for marriage and dharma, D10 for career, D7 for children, D12 for parents. The D9
// position of every house lord is also shown as a check of the lord's strength.

import { signCount } from "../astro/aspects";
import { formatDms } from "../astro/angles";
import { SIGN_LORD, SIGNS, type GrahaId } from "../astro/constants";
import { STANDING_LABEL, type ChartFacts, type HouseFacts } from "../astro/facts";
import { HOUSE_MEANING, HOUSE_SHORT, ordinal, type Rich } from "../astro/interpretation";
import { vargaSign } from "../astro/vargas";
import {
  houseCapacity, listWords, natureOf, placeText, planetCapacity, verdictRich, type Capacity, type Row,
} from "./common";
import type { ReportContext } from "./planets";

const b = (text: string) => ({ b: text });

/** Divisional charts read for a house, with the reason (purposes named in the spec). */
export const HOUSE_VARGAS: Record<number, ReadonlyArray<readonly [number, string]>> = {
  4: [[12, "parents"]],
  5: [[7, "children"]],
  7: [[9, "marriage"]],
  9: [[9, "dharma"], [12, "parents"]],
  10: [[10, "career"]],
};

export interface HouseReport {
  house: number;
  sign: number;
  lord: GrahaId;
  capacity: Capacity;
  rows: Row[];
  synthesis: Rich[];
}

const nakRange = (from: number, to: number) => `${formatDms(from, false)}–${formatDms(to, false)}`;

export function houseReport(f: ChartFacts, house: number, ctx: ReportContext): HouseReport {
  const h: HouseFacts = f.houses[house - 1];
  const lord = f.planets[h.lord];
  const cap = houseCapacity(h, f);
  const lordCap = planetCapacity(lord, f);
  const fromHouse = signCount(h.sign, lord.g.sign);
  const people = [h.lord, ...h.occupants.filter((id) => id !== h.lord)];
  const nameTest = (id: GrahaId) => new RegExp(`\\b${id}\\b`);
  const yogas = f.yogas.filter((y) => y.evidence.some((e) => people.some((id) => nameTest(id).test(e))));

  const rows: Row[] = [];
  rows.push({ label: "Sign", value: [b(SIGNS[h.sign]), ` · ${HOUSE_MEANING[house]}`] });
  rows.push({ label: "Lord", value: [b(lord.id), ` ${placeText(lord)}, the ${ordinal(fromHouse)} from this house · ${natureOf(lord)} · ${lordCap.label}`] });
  rows.push({ label: "Occupants", value: h.occupants.length
    ? [h.occupants.map((id) => `${id} (${natureOf(f.planets[id])})`).join("; ")] : ["None"] });
  rows.push({ label: "Aspected by (Parashari)", value: h.aspectedBy.length
    ? [h.aspectedBy.map((a) => `${a.id} (${ordinal(a.nth)}${a.special ? ", special" : ""}; natural ${f.planets[a.id].natural})`).join("; ")] : ["None"] });
  rows.push({ label: "Sarvashtakavarga", value: [b(`${h.sav} bindus`), " (average 28)"] });
  rows.push({ label: "Nakshatras in the sign", value: [h.nakshatras.map((n) => `${n.name} (${n.lord}) ${nakRange(n.from, n.to)}`).join(" · ")] });
  const starsOf = people.map((id) => `${id} in ${f.planets[id].g.nakshatra.name} (lord ${f.planets[id].nakshatraLord})`);
  rows.push({ label: "Nakshatras of lord and occupants", value: [starsOf.join("; ")] });
  rows.push({ label: "Yogas and doshas involving them", value: yogas.length ? [yogas.map((y) => y.name).join(", ")] : ["None of the library's yogas names the lord or an occupant"] });

  // Divisional-chart confirmation.
  const vargaLines: Rich = [];
  const d9 = lord.vargas.find((v) => v.n === 9)!;
  vargaLines.push(`D9 (strength check): ${lord.id} is in ${SIGNS[d9.sign]}${d9.standing ? `, ${STANDING_LABEL[d9.standing]}` : ""}.`);
  for (const [n, purpose] of HOUSE_VARGAS[house] ?? []) {
    const vl = vargaSign(f.lagna.lon, n);
    const lordIn = lord.vargas.find((v) => v.n === n)!;
    const vargaHouseSign = (vl + house - 1) % 12;
    const vargaLord = f.planets[SIGN_LORD[vargaHouseSign]];
    const vlPlace = vargaLord.vargas.find((v) => v.n === n)!;
    vargaLines.push(
      ` D${n} (${purpose}): the D1 ${ordinal(house)} lord ${lord.id} is in ${SIGNS[lordIn.sign]}, the ${ordinal(lordIn.house)} from the D${n} Lagna${lordIn.standing ? `, ${STANDING_LABEL[lordIn.standing]}` : ""}.`,
      ` In D${n} itself the ${ordinal(house)} house is ${SIGNS[vargaHouseSign]}; its lord ${vargaLord.id} is in the ${ordinal(vlPlace.house)}${vlPlace.standing ? `, ${STANDING_LABEL[vlPlace.standing]}` : ""}.`,
    );
  }
  rows.push({ label: "Divisional charts", value: vargaLines });

  const dashaParts: Rich = [];
  if (f.mahas) {
    const lines = people.map((id) => {
      const m = f.planets[id].maha;
      return m ? `${id} ${ctx.date(m.start)} → ${ctx.date(m.end)}${id === h.lord ? " (lord)" : ""}` : `${id}: outside the cycle shown`;
    });
    dashaParts.push(lines.join("; "));
    const runningHere = ctx.running.filter((id, i, all) => all.indexOf(id) === i && (id === h.lord || h.occupants.includes(id)));
    if (runningHere.length) dashaParts.push(" · ", b(`running now: ${listWords(runningHere)}`));
  } else {
    dashaParts.push("Needs a birth time");
  }
  rows.push({ label: "Mahadashas that activate it", value: dashaParts });

  // ---- Synthesis ----
  const synthesis: Rich[] = [];
  synthesis.push([
    b(`The ${ordinal(house)} house`), ` (${HOUSE_MEANING[house]}) falls in ${SIGNS[h.sign]}. Its lord `, b(lord.id),
    ` is ${placeText(lord)}, the ${ordinal(fromHouse)} from the house`,
    fromHouse === 1 ? ", so it guards its own house" : [6, 8, 12].includes(fromHouse) ? ", a hidden or difficult position from it (commonly taught)" : "",
    `. As ${natureOf(lord)}, it is ${lordCap.label} by this tool's weighing.`,
  ]);
  const occupantsText = h.occupants.filter((id) => id !== h.lord);
  synthesis.push(occupantsText.length || h.aspectedBy.length
    ? [
        occupantsText.length ? `It holds ${listWords(occupantsText.map((id) => `${id} (natural ${f.planets[id].natural})`))}. ` : "No planet other than its lord occupies it. ",
        h.aspectedBy.length ? `It is aspected by ${listWords(h.aspectedBy.map((a) => `${a.id} (natural ${f.planets[a.id].natural})`))}.` : "No planet aspects it.",
      ]
    : ["No planet occupies or aspects it, so its lord carries its results."]);
  synthesis.push([`Weighing these factors (tool synthesis), the ${ordinal(house)} house is `, ...verdictRich(cap)]);
  if (f.mahas && lord.maha) {
    synthesis.push([
      `Its matters (${HOUSE_SHORT[house]}) come forward mainly in the periods of its lord ${lord.id}`,
      occupantsText.length ? ` and of ${listWords(occupantsText)}` : "",
      " (BPHS, Vimshottari dasha: a house gives its results in the periods of its lord and occupants).",
    ]);
  }
  return { house, sign: h.sign, lord: h.lord, capacity: cap, rows, synthesis };
}
