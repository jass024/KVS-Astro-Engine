// Section E: nakshatra analysis. For the Lagna and every planet: nakshatra and pada, its lord
// and where that lord is, deity and symbol, Gana, Yoni and Nadi, nature, the pada navamsha,
// the star-lord chain, the planet's relationship with its star lord, the Tara from the birth
// star and the dasha connections. The nakshatra specialities of the Yogas tab are reused.
//
// Tables: NAKSHATRA_INFO (deity, symbol, keywords), NAKSHATRA_GANA, NAKSHATRA_NATURE,
// NAKSHATRA_YONI and NAKSHATRA_NADI, all traditional and editable. Nothing here is taken
// from Nakshatra Chintamani (not part of the reference material).

import { formatDms } from "../astro/angles";
import {
  GRAHAS, NAKSHATRA_NADI, NAKSHATRA_YONI, PLANET_KARAKATVA, SIGN_LORD, SIGNS, type GrahaId,
} from "../astro/constants";
import { STANDING_LABEL, type ChartFacts } from "../astro/facts";
import { taraBala } from "../astro/gochara";
import { HOUSE_SHORT, NAKSHATRA_INFO, ordinal, type Rich } from "../astro/interpretation";
import { NAKSHATRA_NATURE } from "../astro/muhurta";
import { NAKSHATRA_GANA, nakshatraHighlights } from "../astro/nakshatraNotes";
import { compoundRelation, naturalRelation, type Planet7 } from "../astro/strength";
import { vargaSign } from "../astro/vargas";
import type { YogaResult } from "../astro/yogas";
import { isNode, listWords, placeText, planetCapacity, RELATION_WORD, type Row } from "./common";
import type { ReportContext } from "./planets";

const b = (text: string) => ({ b: text });
const SPAN = 40 / 3;
const NATURAL_WORD = { 1: "a friend", 0: "neutral", [-1]: "an enemy" } as Record<number, string>;

export type StarOwner = GrahaId | "Lagna";

export interface StarTableRow {
  who: StarOwner;
  name: string;
  pada: number;
  lord: GrahaId;
  deity: string;
  gana: string;
  yoni: string;
  nadi: string;
  nature: string;
  /** Tara counted from the birth star (Moon's nakshatra). */
  tara: string;
  padaNavamsa: number;
}

export interface StarProfile {
  who: StarOwner;
  rows: Row[];
  synthesis: Rich[];
}

export interface NakshatraReport {
  janma: Rich[];
  table: StarTableRow[];
  profiles: StarProfile[];
  specialities: YogaResult[];
}

/** First two or three significations, for a sentence. */
const signifies = (id: GrahaId) => PLANET_KARAKATVA[id].split(";")[0].split(", ").slice(0, 3).join(", ");

export function nakshatraReport(f: ChartFacts, ctx: ReportContext): NakshatraReport {
  const chart = f.chart;
  const moonStar = f.planets.Moon.g.nakshatra.index;
  const signOf = (id: GrahaId) => f.planets[id].g.sign;
  const owners: StarOwner[] = ["Lagna", ...GRAHAS];
  const pointOf = (who: StarOwner) => (who === "Lagna" ? chart.ascendant : f.planets[who].g);

  const table: StarTableRow[] = owners.map((who) => {
    const pt = pointOf(who);
    const n = pt.nakshatra;
    const tara = taraBala(moonStar, n.index);
    return {
      who, name: n.name, pada: n.pada, lord: n.lord as GrahaId,
      deity: NAKSHATRA_INFO[n.index].deity, gana: NAKSHATRA_GANA[n.index], yoni: NAKSHATRA_YONI[n.index],
      nadi: NAKSHATRA_NADI[n.index], nature: NAKSHATRA_NATURE[n.index],
      tara: `${tara.count} · ${tara.name}`, padaNavamsa: vargaSign(pt.lon, 9),
    };
  });

  const profiles: StarProfile[] = owners.map((who) => {
    const pt = pointOf(who);
    const n = pt.nakshatra;
    const info = NAKSHATRA_INFO[n.index];
    const lordId = n.lord as GrahaId;
    const lord = f.planets[lordId];
    const lordCap = planetCapacity(lord, f);
    const own = who === lordId;
    const into = pt.lon - n.index * SPAN;
    const pn = vargaSign(pt.lon, 9);
    const tara = taraBala(moonStar, n.index);
    const sharing = GRAHAS.filter((id) => id !== who && f.planets[id].g.nakshatra.lord === lordId);
    const name = who === "Lagna" ? "the Lagna" : who;

    const rows: Row[] = [];
    rows.push({ label: "Nakshatra and pada", value: [b(`${n.name} pada ${n.pada}`), ` · ${formatDms(into, false)} into the star (of 13°20′)`] });
    rows.push({ label: "Deity and symbol", value: [`${info.deity}; ${info.symbol} · ${info.keywords}`] });
    rows.push({ label: "Gana, Yoni, Nadi", value: [`${NAKSHATRA_GANA[n.index]} gana · ${NAKSHATRA_YONI[n.index]} yoni · ${NAKSHATRA_NADI[n.index]} nadi · ${NAKSHATRA_NATURE[n.index]} nature`] });
    rows.push({ label: "Star lord", value: own ? ["Itself: it is in its own nakshatra"] : [b(lordId), ` ${placeText(lord)} · ${lordCap.label}`] });
    rows.push({ label: "Star-lord chain", value: [who === "Lagna" ? `Lagna → ${f.planets[lordId].nakshatraChain.join(" → ")}` : f.planets[who].nakshatraChain.join(" → ")] });
    const pnStanding = who === "Lagna" ? null : f.planets[who].vargas.find((v) => v.n === 9)!.standing;
    rows.push({ label: "Pada navamsha", value: [
      `Pada ${n.pada} → `, b(`${SIGNS[pn]} navamsha`), ` (lord ${SIGN_LORD[pn]})`,
      pn === pt.sign ? " · the same sign as in D1 (vargottama)" : "",
      pnStanding ? ` · ${STANDING_LABEL[pnStanding]}` : "",
    ] });
    rows.push({ label: "Tara from the birth star", value: [`${ordinal(tara.count)} star from ${f.planets.Moon.g.nakshatra.name}: ${tara.name}`] });
    if (who !== "Lagna" && !own) {
      if (isNode(who) || isNode(lordId)) {
        rows.push({ label: "Relationship with its star lord", value: ["A node is involved: no friendship is assigned in this tool"] });
      } else {
        const natural = naturalRelation(who as Planet7, lordId as Planet7);
        const back = naturalRelation(lordId as Planet7, who as Planet7);
        const compound = compoundRelation(who as Planet7, lordId as Planet7, signOf);
        rows.push({ label: "Relationship with its star lord", value: [
          `${who} regards ${lordId} as ${NATURAL_WORD[natural]} by nature (${lordId} regards ${who} as ${NATURAL_WORD[back]}); `,
          b(`${RELATION_WORD[compound]}`), " once their placements are counted",
        ] });
      }
    }
    rows.push({ label: "Dasha connections", value: [
      lord.maha ? `${lordId} Mahadasha ${ctx.date(lord.maha.start)} → ${ctx.date(lord.maha.end)}` : f.mahas ? `${lordId} Mahadasha outside the cycle shown` : "Dasha dates need a birth time",
      sharing.length ? ` · other planets in ${lordId}'s stars: ${sharing.join(", ")}` : ` · no other planet is in ${lordId}'s stars`,
    ] });

    // Synthesis (tool wording)
    const synthesis: Rich[] = [];
    synthesis.push(who === "Lagna"
      ? ["The Lagna rises in ", b(n.name), ` (${info.keywords}), whose deity is ${info.deity}: a ${NAKSHATRA_GANA[n.index]} gana, ${NAKSHATRA_NATURE[n.index]} star.`]
      : [b(who), `, the significator of ${signifies(who)}, works through `, b(n.name), ` (${info.keywords}), whose deity is ${info.deity}: a ${NAKSHATRA_GANA[n.index]} gana, ${NAKSHATRA_NATURE[n.index]} star.`]);
    if (own) {
      synthesis.push([`In its own star, ${who} expresses its own nature directly, without another planet in between.`]);
    } else {
      synthesis.push([
        "Its star lord ", b(lordId), ` is ${placeText(lord)}, so ${name}'s results are drawn towards ${HOUSE_SHORT[lord.g.house]} `,
        `(the ${ordinal(lord.g.house)} house) and depend on ${lordId}'s condition, which is ${lordCap.label} (commonly taught: a planet gives the results of its star lord).`,
      ]);
      if (who !== "Lagna" && !isNode(who) && !isNode(lordId)) {
        const compound = compoundRelation(who as Planet7, lordId as Planet7, signOf);
        const easy = compound === "friend" || compound === "greatFriend";
        const hard = compound === "enemy" || compound === "greatEnemy";
        synthesis.push([
          `${who} sees its star lord as ${RELATION_WORD[compound]}. `,
          easy ? "By this tool's reading, the two cooperate and the planet expresses itself with ease."
            : hard ? "By this tool's reading, this adds friction: the planet's expression is pulled between its own nature and the star lord's."
            : "By this tool's reading, the relationship neither helps nor hinders much.",
        ]);
      }
    }
    synthesis.push([
      `Pada ${n.pada} places it in the ${SIGNS[pn]} navamsha`,
      pn === pt.sign ? ", the same sign as in D1 (a vargottama pada, which steadies it)" : "",
      pnStanding ? `, where it is ${STANDING_LABEL[pnStanding]}` : "", ".",
    ]);
    if (lord.maha && !own) {
      synthesis.push([`${lordId}'s Mahadasha (${ctx.date(lord.maha.start)} → ${ctx.date(lord.maha.end)}) brings ${name}'s matters forward, as does ${who === "Lagna" ? "any period of a planet that rules or aspects the Lagna" : `${who}'s own period`} (commonly taught).`]);
    }
    return { who, rows, synthesis };
  });

  // The birth star (Janma nakshatra).
  const m = f.planets.Moon.g.nakshatra;
  const janma: Rich[] = [[
    "The birth star is ", b(`${m.name} pada ${m.pada}`), ` in ${SIGNS[f.planets.Moon.g.sign]}: ${NAKSHATRA_GANA[m.index]} gana, `,
    `${NAKSHATRA_YONI[m.index]} yoni, ${NAKSHATRA_NADI[m.index]} nadi. Its lord `, b(m.lord), " starts the Vimshottari sequence",
    f.mahas ? `: the ${m.lord} Mahadasha was running at birth and ended on ${ctx.date(f.mahas[0].end)}.` : " (dates need a birth time).",
    " Every Tara in the table below is counted from this star.",
  ]];
  const inJanmaLord = GRAHAS.filter((id) => f.planets[id].g.nakshatra.lord === m.lord && id !== "Moon");
  if (inJanmaLord.length) janma.push([`${listWords(inJanmaLord)} ${inJanmaLord.length > 1 ? "are" : "is"} also in a star of ${m.lord}, so ${inJanmaLord.length > 1 ? "they share" : "it shares"} the birth star's lord.`]);

  return { janma, table, profiles, specialities: nakshatraHighlights(chart) };
}
