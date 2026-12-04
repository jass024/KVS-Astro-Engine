// Section B: a profile for every planet, built from the chart facts in the order of the
// method: natural nature, functional lordship, sign, house, dispositor, nakshatra lord and
// pada, conjunctions, aspects received and cast, dignity, strength, combustion and
// retrogression, divisional charts, yogas and dasha. The closing synthesis says how these
// interact; it is labelled as the tool's wording.

import { formatDms } from "../astro/angles";
import { BALADI_INFO, JAGRADADI_INFO } from "../astro/avasthas";
import {
  KARAKA_FULL_NAME, NAKSHATRA_NADI, NAKSHATRA_YONI, PLANET_KARAKATVA, SIGNS, SIGNS_SANSKRIT, type GrahaId,
} from "../astro/constants";
import { NAKSHATRA_GANA } from "../astro/nakshatraNotes";
import { mercuryMaleficCompany } from "../astro/nature";
import { WAR_RULES } from "../astro/yuddha";
import { STANDING_LABEL, type ChartFacts, type PlanetFacts } from "../astro/facts";
import { HOUSE_MEANING, HOUSE_SHORT, NAKSHATRA_INFO, listOrdinals, ordinal, type Rich } from "../astro/interpretation";
import {
  capitalise, deg, isNode, listWords, natureOf, natureSentence, placeText, planetCapacity, RELATION_WORD, verdictRich,
  type Capacity, type Row,
} from "./common";

/** What the reports need from the page: date formatting and the running dasha lords. */
export interface ReportContext {
  /** A UTC instant as a local date in the chart's UTC offset. */
  date: (ms: number) => string;
  /** Lords of the Mahadasha and Antardasha running on the selected date (empty without a birth time). */
  running: GrahaId[];
}

export interface PlanetProfile {
  id: GrahaId;
  capacity: Capacity;
  rows: Row[];
  synthesis: Rich[];
}

const b = (text: string) => ({ b: text });

/** "Venus in the 7th (Libra), in its own sign" for a related planet. */
function whereRich(p: PlanetFacts): Rich {
  return [b(p.id), ` ${placeText(p)}`];
}

function dashaRich(p: PlanetFacts, f: ChartFacts, ctx: ReportContext): Rich {
  if (!p.maha) return [f.mahas ? "No Mahadasha within the 120-year cycle shown." : "Needs a birth time."];
  const out: Rich = [`Mahadasha ${ctx.date(p.maha.start)} → ${ctx.date(p.maha.end)}`];
  if (ctx.running.includes(p.id)) out.push(" · ", b("a running dasha lord on the selected date"));
  return out;
}

export function planetProfile(f: ChartFacts, id: GrahaId, ctx: ReportContext): PlanetProfile {
  const p = f.planets[id];
  const g = p.g;
  const node = isNode(id);
  const cap = planetCapacity(p, f);
  const disp = f.planets[p.dispositor];
  const star = f.planets[p.nakshatraLord];
  const info = NAKSHATRA_INFO[g.nakshatra.index];
  const d9 = p.vargas.find((v) => v.n === 9)!;

  // ---- Facts, one row per point of the method ----
  const rows: Row[] = [];
  const row = (label: string, value: Rich) => rows.push({ label, value });

  row("Natural nature", [
    `Natural ${p.natural}`,
    id === "Moon" ? (f.waxingMoon ? " (a waxing Moon)" : " (a waning Moon)") : "",
    id === "Mercury" ? (p.natural === "malefic"
      ? ` (joined by ${listWords(mercuryMaleficCompany(f.chart))}: Mercury with a malefic is a malefic, Phaladeepika 2.27)`
      : " (not joined by a malefic; joined with one it would be a malefic, Phaladeepika 2.27)") : "",
  ]);
  row("Natural significations", [PLANET_KARAKATVA[id], " (commonly taught)"]);
  row(`Functional nature (${SIGNS[f.lagna.sign]} lagna)`, [b(p.functional.cls === "yogakaraka" ? "Yogakaraka" : capitalise(p.functional.cls)), `: ${p.functional.reason}`]);
  row("Houses ruled", node ? ["None: Rahu and Ketu rule no sign here"] : [b(listOrdinals(p.rules)), ` (${p.rules.map((h) => HOUSE_SHORT[h]).join("; ")})`]);
  row("House", [b(ordinal(g.house)), `: ${HOUSE_MEANING[g.house]}`]);
  row("Sign", [b(SIGNS[g.sign]), ` (${SIGNS_SANSKRIT[g.sign]}) ${formatDms(g.deg)}`]);
  row("Longitude", [`${formatDms(g.lon)} sidereal (Lahiri)`]);
  row("Nakshatra and pada", [
    b(`${g.nakshatra.name} pada ${g.nakshatra.pada}`), ` · deity ${info.deity}, symbol ${info.symbol}`,
    ` · ${NAKSHATRA_GANA[g.nakshatra.index]} gana, ${NAKSHATRA_YONI[g.nakshatra.index]} yoni, ${NAKSHATRA_NADI[g.nakshatra.index]} nadi`,
  ]);
  row("Nakshatra lord", [
    ...(p.nakshatraLord === id ? ["Itself (it is in its own nakshatra)"] : whereRich(star)),
    ` · chain: ${p.nakshatraChain.join(" → ")}`,
  ]);
  row("Sign dispositor", [
    ...(p.dispositor === id ? ["Itself (in its own sign)"] : whereRich(disp)),
    ` · chain: ${p.dispositorChain.join(" → ")}${p.dispositorChainEnd === "own sign" ? " (ends in its own sign)" : " (the chain loops)"}`,
  ]);
  row("Conjunctions (same sign)", p.conjunctions.length
    ? p.conjunctions.flatMap((c, i) => [
        ...(i ? [" · "] : []), b(c.with), ` ${deg(c.gap)} apart${c.gap <= f.conjunctionOrb ? " (close)" : ""}`,
        c.relation ? `, seen by ${id} as ${RELATION_WORD[c.relation]}` : "",
      ])
    : ["None: it is alone in its sign"]);
  row("Aspects received (Parashari)", p.aspectsReceived.length
    ? p.aspectsReceived.flatMap((a, i) => [
        ...(i ? [" · "] : []), b(a.from), ` ${ordinal(a.nth)} aspect${a.special ? " (special)" : ""}`,
        a.value !== null ? `, ${a.value.toFixed(0)} of 60 virupas` : "", a.mutual ? ", mutual" : "",
      ])
    : ["None"]);
  row("Aspects cast (Parashari)", p.aspectsCast.length
    ? p.aspectsCast.flatMap((a, i) => [
        ...(i ? [" · "] : []), `${ordinal(a.nth)} on the `, b(`${ordinal(a.house)} house`), ` (${SIGNS[a.sign]})`,
        a.planets.length ? `: ${a.planets.join(", ")}` : "",
      ])
    : ["None (the Rahu/Ketu aspect setting is “No aspects”)"]);
  row("Dignity", node
    ? ["No dignity is assigned to Rahu and Ketu in this tool (traditions differ)"]
    : [b(capitalise(STANDING_LABEL[p.standing!])), p.condition.vargottama ? " · vargottama" : "",
       ` · in D9: ${SIGNS[d9.sign]}${d9.standing ? `, ${STANDING_LABEL[d9.standing]}` : ""}`]);
  row("Motion and combustion", [
    node ? "Always retrograde (mean motion)" : g.retrograde ? b("Retrograde") : "Direct",
    g.speed !== null ? `, ${g.speed.toFixed(3)}°/day` : "",
    p.sunGap !== null && p.combustOrb !== null
      ? ` · ${p.condition.combust ? "combust" : "not combust"}: ${deg(p.sunGap)} from the Sun (orb ${p.combustOrb}°)`
      : "",
  ]);
  if (!node) {
    const s = p.shadbala;
    row("Shadbala", s
      ? [b(`${s.rupas.toFixed(2)} rupas`), `, ${s.ratio.toFixed(2)}× its minimum of ${(s.required / 60).toFixed(1)} rupas`,
         ` · Ishta ${s.ishta.toFixed(1)}, Kashta ${s.kashta.toFixed(1)}`]
      : ["Needs the birth place (not available for this chart)"]);
    row("Other strength", [
      `Vimshopaka ${p.vimshopaka!.score.Shodashavarga.toFixed(1)} of 20 (Shodashavarga)`,
      ` · its own Ashtakavarga: ${p.bavBindus} of 8 bindus in ${SIGNS[g.sign]}`,
      ` · Sarvashtakavarga of the sign: ${p.savBindus}`,
    ]);
  } else {
    row("Other strength", [`Sarvashtakavarga of the sign: ${p.savBindus}`]);
  }
  const av = p.avasthas;
  row("Avasthas", av
    ? [b(av.baladi), ` (${BALADI_INFO[av.baladi].meaning}) by Baladi: ${BALADI_INFO[av.baladi].result}`,
       " · ", b(av.jagradadi), ` (${JAGRADADI_INFO[av.jagradadi].meaning}) by Jagradadi: ${JAGRADADI_INFO[av.jagradadi].result}`]
    : ["Not given to Rahu and Ketu in this tool (traditions differ)"]);
  if (p.war) {
    const other = p.war.a.id === id ? p.war.b.id : p.war.a.id;
    row("Planetary war", [
      `With ${other}, ${deg(p.war.gap)} apart · `,
      p.war.winner ? b(p.war.winner === id ? "it wins" : "it is defeated") : p.war.undecided ?? "",
      p.war.winner ? ` · rule: ${WAR_RULES[p.war.rule].toLowerCase()}` : "",
    ]);
  }
  row("Yogas and doshas", p.yogas.length ? [p.yogas.map((y) => y.name).join(", ")] : ["None of the library's yogas names it"]);
  row("Vimshottari", [
    ...dashaRich(p, f, ctx),
    p.inItsNakshatras.length ? ` · planets in its nakshatras: ${p.inItsNakshatras.join(", ")}` : " · no planet is in its nakshatras",
  ]);
  row("Jaimini (separate system)", [
    p.karaka ? `Chara karaka: ${p.karaka} (${KARAKA_FULL_NAME[p.karaka]}karaka)` : "Not a chara karaka in the chosen scheme",
    ` · rashi drishti from: ${p.jaiminiFrom.length ? p.jaiminiFrom.join(", ") : "none"}`,
  ]);

  // ---- Synthesis (tool wording; each sentence restates the facts above) ----
  const synthesis: Rich[] = [];
  if (node) {
    synthesis.push([
      b(id), ` signifies ${PLANET_KARAKATVA[id].split(";")[0]}. It is ${natureSentence(p)} for ${SIGNS[f.lagna.sign]} lagna (${p.functional.reason}). `,
      `Placed in the ${ordinal(g.house)} house (${HOUSE_SHORT[g.house]}), it gives the results of that house, coloured by its dispositor `,
      b(disp.id), ` (${listOrdinals(disp.rules)} lord) and its nakshatra lord `, b(star.id), ".",
    ]);
  } else {
    const rulesShort = p.rules.map((h) => HOUSE_SHORT[h]).join("; ");
    synthesis.push([
      b(id), ` signifies ${PLANET_KARAKATVA[id].split(";")[0]}. It is ${natureSentence(p)} for ${SIGNS[f.lagna.sign]} lagna (${p.functional.reason}). `,
      `As lord of the ${listOrdinals(p.rules)} (${rulesShort}) it brings these matters into the `,
      b(`${ordinal(g.house)} house`), ` (${HOUSE_SHORT[g.house]})`,
      p.rules.includes(g.house) ? ", a house it rules itself, which strengthens that house's matters." : ", linking the two.",
    ]);
  }

  const filters: Rich = [];
  if (p.dispositor === id) filters.push("It is in its own sign, so it is its own dispositor. ");
  else filters.push("Its dispositor ", b(disp.id), ` is ${placeText(disp)}; by this tool's weighing it is ${planetCapacity(disp, f).label}. `);
  if (p.nakshatraLord === id) filters.push("It is in its own nakshatra. ");
  else if (p.nakshatraLord !== p.dispositor) filters.push("Its nakshatra lord ", b(star.id), ` is ${placeText(star)}; it is ${planetCapacity(star, f).label}. `);
  else filters.push(`${star.id} is also its nakshatra lord, so that planet's condition counts twice. `);
  filters.push("A planet acts through these two, so their condition qualifies its own (commonly taught).");
  synthesis.push(filters);

  const influencers = [
    ...p.conjunctions.map((c) => ({ id: c.with, how: `joined ${deg(c.gap)} away` })),
    ...p.aspectsReceived.map((a) => ({ id: a.from, how: `${ordinal(a.nth)} aspect` })),
  ];
  if (influencers.length) {
    const influence: Rich = ["Influences on it: "];
    influencers.forEach((x, i) => {
      const o = f.planets[x.id];
      influence.push(...(i ? ["; "] : []), b(x.id), ` (${x.how}; ${natureOf(o)})`);
    });
    influence.push(". ");
    const doubleEdged = influencers
      .map((x) => f.planets[x.id])
      .filter((o, i, all) => all.indexOf(o) === i)
      .filter((o) => (o.natural === "malefic" && (o.functional.cls === "benefic" || o.functional.cls === "yogakaraka")) ||
        (o.natural === "benefic" && o.functional.cls === "malefic"));
    for (const o of doubleEdged) {
      influence.push(`${o.id} is a natural ${o.natural} but ${o.functional.cls === "yogakaraka" ? "a yogakaraka" : `functionally ${o.functional.cls}`} here, so its influence works both ways. `);
    }
    synthesis.push(influence);
  } else {
    synthesis.push(["No planet joins or aspects it, so its own sign, house and strength decide its results."]);
  }

  const weigh: Rich = ["Weighing these factors (tool synthesis), it is ", ...verdictRich(cap)];
  if (av) {
    weigh.push(` By Baladi avastha it is ${av.baladi} (${BALADI_INFO[av.baladi].meaning}), said to give ${BALADI_INFO[av.baladi].result}; `,
      `by Jagradadi it is ${av.jagradadi} (${JAGRADADI_INFO[av.jagradadi].meaning}), said to give ${JAGRADADI_INFO[av.jagradadi].result} (commonly taught; shown, not scored).`);
  }
  if (g.retrograde && !node) weigh.push(" It is retrograde; texts differ on what that changes, so it is not scored.");
  synthesis.push(weigh);

  const timing: Rich = [];
  if (p.maha) {
    timing.push(`Its Vimshottari Mahadasha runs ${ctx.date(p.maha.start)} → ${ctx.date(p.maha.end)}.`);
    if (ctx.running.includes(id)) timing.push(" ", b("It is a running dasha lord on the selected date."));
  } else if (!f.mahas) {
    timing.push("Dasha timing needs a birth time.");
  }
  if (p.inItsNakshatras.filter((x) => x !== id).length) {
    timing.push(` ${listWords(p.inItsNakshatras.filter((x) => x !== id))} ${p.inItsNakshatras.filter((x) => x !== id).length > 1 ? "sit" : "sits"} in its nakshatras and also carry its themes in their periods (commonly taught).`);
  }
  if (p.yogas.length) timing.push(` It takes part in ${listWords(p.yogas.map((y) => y.name))}.`);
  if (timing.length) synthesis.push(timing);

  return { id, capacity: cap, rows, synthesis };
}
