// Section J: the running Vimshottari periods (Mahadasha to Prana) on the selected date, in
// depth. For each lord: lordship, natal placement, strength and dignity, nakshatra links,
// conjunctions and aspects, yogas, the houses it activates, its D9 and D10 condition and its
// transit on the selected date. Then how each period lord sits from the one above it, and a
// combined reading. The natal facts come from the chart facts; the transit from the engine's
// transit analysis (houses from Lagna and Moon, gochara with vedha, contacts with natal points).

import { formatDms } from "../astro/angles";
import { signCount } from "../astro/aspects";
import { SIGNS, type GrahaId } from "../astro/constants";
import type { DashaPeriod } from "../astro/dasha";
import { STANDING_LABEL, type ChartFacts, type PlanetFacts } from "../astro/facts";
import { HOUSE_SHORT, listOrdinals, ordinal, type Rich } from "../astro/interpretation";
import type { TransitAnalysis, TransitRow } from "../astro/transit";
import { compoundRelation, type Planet7 } from "../astro/strength";
import {
  isNode, listWords, natureOf, placeText, planetCapacity, RELATION_WORD, SOURCES, verdictRich, type Capacity, type Row,
} from "./common";
import type { ReportContext } from "./planets";

const b = (text: string) => ({ b: text });

export const LEVEL_NAMES = ["Mahadasha", "Antardasha", "Pratyantardasha", "Sookshma", "Prana"] as const;

export interface LevelReading {
  level: string;
  period: DashaPeriod;
  lord: GrahaId;
  capacity: Capacity;
  /** Houses this period brings forward: ruled and occupied (for a node, its dispositor's too). */
  activates: number[];
  transitGood: boolean | null;
  rows: Row[];
  synthesis: Rich[];
}

export interface LevelLink {
  outer: string;
  inner: string;
  outerLord: GrahaId;
  innerLord: GrahaId;
  /** Sign of the inner lord counted from the outer lord's sign (natal). */
  nth: number;
  tone: "favourable" | "neutral" | "difficult" | "same";
  text: Rich;
}

export interface DashaDepth {
  levels: LevelReading[];
  links: LevelLink[];
  synthesis: Rich[];
}

/** Houses a period lord brings forward. */
function activated(p: PlanetFacts, f: ChartFacts): number[] {
  const houses = new Set<number>([...p.rules, p.g.house]);
  if (isNode(p.id)) for (const h of f.planets[p.dispositor].rules) houses.add(h);
  return [...houses].sort((x, y) => x - y);
}

function transitRows(row: TransitRow | undefined, p: PlanetFacts): { rows: Row[]; good: boolean | null; text: string } {
  if (!row) return { rows: [], good: null, text: "" };
  const t = row.transit;
  const g = row.gochara;
  const blocked = g.good && g.blockedBy.length > 0;
  const gochara = g.good ? (blocked ? `a good house from the Moon, but blocked (vedha) by ${listWords(g.blockedBy)}` : "a good house from the Moon (gochara)") : "not one of its good houses from the Moon (gochara)";
  const contacts = row.conjunctions.map((c) => `${c.point} (${formatDms(Math.abs(c.orb), false)})`);
  const rows: Row[] = [
    { label: "Transit now", value: [
      b(`${SIGNS[t.sign]} ${formatDms(t.deg, false)}`), t.retrograde && !isNode(p.id) ? " retrograde" : "",
      ` · ${ordinal(row.houseFromLagna)} from the Lagna, ${ordinal(row.houseFromMoon)} from the Moon: ${gochara}`,
      ` · Tara ${row.tara.name}`,
      contacts.length ? ` · over natal ${contacts.join(", ")}` : "",
      t.sign === p.g.sign ? " · in its natal sign" : "",
    ] },
  ];
  const good = g.good && !blocked;
  const text = `In transit it is in ${SIGNS[t.sign]}, the ${ordinal(row.houseFromLagna)} from the Lagna and the ${ordinal(row.houseFromMoon)} from the Moon: ${gochara}.`;
  return { rows, good, text };
}

export function dashaDepth(
  f: ChartFacts, running: DashaPeriod[], transit: TransitAnalysis | null, ctx: ReportContext,
): DashaDepth {
  const levels: LevelReading[] = running.map((period, i) => {
    const p = f.planets[period.lord];
    const cap = planetCapacity(p, f);
    const acts = activated(p, f);
    const row = transit?.rows.find((r) => r.transit.id === p.id);
    const tr = transitRows(row, p);
    const d9 = p.vargas.find((v) => v.n === 9)!;
    const d10 = p.vargas.find((v) => v.n === 10)!;
    const star = p.nakshatraLord;

    const rows: Row[] = [
      { label: "Period", value: [b(`${ctx.date(period.start)} → ${ctx.date(period.end)}`)] },
      { label: "Lordship and placement", value: [
        isNode(p.id) ? `A node; acts for its dispositor ${p.dispositor} (lord of the ${listOrdinals(f.planets[p.dispositor].rules)})` : `Lord of the ${listOrdinals(p.rules)}`,
        `; ${placeText(p)} · ${natureOf(p)}`,
      ] },
      { label: "Strength", value: [
        b(cap.label), p.shadbala ? ` · Shadbala ${p.shadbala.ratio.toFixed(2)}×` : "", p.condition.combust ? " · combust" : "",
        p.g.retrograde && !isNode(p.id) ? " · retrograde" : "", p.avasthas ? ` · ${p.avasthas.baladi}, ${p.avasthas.jagradadi}` : "",
      ] },
      { label: "Nakshatra", value: [
        `${p.g.nakshatra.name} pada ${p.g.nakshatra.pada}, ruled by ${star === p.id ? "itself" : star}`,
        p.inItsNakshatras.filter((x) => x !== p.id).length ? ` · planets in its stars: ${p.inItsNakshatras.filter((x) => x !== p.id).join(", ")}` : "",
      ] },
      { label: "Conjunctions and aspects", value: [
        p.conjunctions.length ? `with ${p.conjunctions.map((c) => c.with).join(", ")}` : "alone in its sign",
        "; ", p.aspectsReceived.length ? `aspected by ${p.aspectsReceived.map((a) => `${a.from} (${ordinal(a.nth)})`).join(", ")}` : "no aspect received",
      ] },
      { label: "Yogas and doshas", value: [p.yogas.length ? p.yogas.map((y) => y.name).join(", ") : "none named in the library"] },
      { label: "Houses it activates", value: [acts.map((h) => `${ordinal(h)} (${HOUSE_SHORT[h]})`).join(" · ")] },
      { label: "D9 and D10", value: [
        `D9 ${SIGNS[d9.sign]}, ${ordinal(d9.house)}${d9.standing ? `, ${STANDING_LABEL[d9.standing]}` : ""}`,
        ` · D10 ${SIGNS[d10.sign]}, ${ordinal(d10.house)}${d10.standing ? `, ${STANDING_LABEL[d10.standing]}` : ""}`,
      ] },
      ...tr.rows,
    ];

    const synthesis: Rich[] = [[
      `As ${LEVEL_NAMES[i]} lord, `, b(p.id), ` brings forward ${acts.map((h) => HOUSE_SHORT[h]).join("; ")} (the ${listOrdinals(acts)}). `,
      "Natally it is ", ...verdictRich(cap),
    ]];
    if (tr.text) synthesis.push([tr.text]);
    return { level: LEVEL_NAMES[i], period, lord: p.id, capacity: cap, activates: acts, transitGood: tr.good, rows, synthesis };
  });

  // How each period lord sits from the one above it (BPHS, as commonly taught).
  const links: LevelLink[] = [];
  for (let i = 1; i < levels.length; i++) {
    const outer = f.planets[levels[i - 1].lord];
    const inner = f.planets[levels[i].lord];
    const nth = signCount(outer.g.sign, inner.g.sign);
    const same = outer.id === inner.id;
    // Phaladeepika 20.29: a bhukti lord in the 6th, 8th or 12th from the dasa lord gives unhappy results, elsewhere good.
    const tone: LevelLink["tone"] = same ? "same" : [6, 8, 12].includes(nth) ? "difficult" : "favourable";
    const relation = !same && !isNode(outer.id) && !isNode(inner.id)
      ? ` ${inner.id} sees ${outer.id} as ${RELATION_WORD[compoundRelation(inner.id as Planet7, outer.id as Planet7, (id) => f.planets[id].g.sign)]}.`
      : "";
    links.push({
      outer: levels[i - 1].level, inner: levels[i].level, outerLord: outer.id, innerLord: inner.id, nth, tone,
      text: same
        ? [`${levels[i].level} of the same lord: ${inner.id}'s own results come through undiluted.`]
        : [
            `${inner.id} (${levels[i].level}) is in the ${ordinal(nth)} from ${outer.id} (${levels[i - 1].level}): `, b(tone),
            tone === "difficult" ? " (Phaladeepika 20.29: a sub-period lord in the 6th, 8th or 12th from the main lord gives unhappy results)."
              : " (Phaladeepika 20.29: outside the 6th, 8th and 12th from the main lord the results are good).",
            relation,
          ],
    });
  }

  // Combined reading (tool synthesis).
  const synthesis: Rich[] = [];
  if (levels.length) {
    const [maha, antar] = levels;
    synthesis.push([
      "The ", b(`${maha.lord} Mahadasha`), ` sets the main theme: ${maha.activates.map((h) => HOUSE_SHORT[h]).join("; ")}; its lord is ${maha.capacity.label}.`,
      antar ? [" Within it, the ", b(`${antar.lord} Antardasha`), ` brings ${antar.activates.map((h) => HOUSE_SHORT[h]).join("; ")} to the front; its lord is ${antar.capacity.label}.`] : [],
    ].flat());
    if (links.length) {
      const l = links[0];
      synthesis.push([`${l.innerLord} and ${l.outerLord} relate as `, b(l.tone === "same" ? "the same lord" : l.tone), ` (${ordinal(l.nth)} from each other).`,
        links.slice(1).some((x) => x.tone === "difficult") ? ` Among the shorter periods, ${links.slice(1).filter((x) => x.tone === "difficult").map((x) => `${x.innerLord} from ${x.outerLord}`).join(" and ")} ${links.slice(1).filter((x) => x.tone === "difficult").length > 1 ? "are" : "is"} in a 6/8/12 position.` : ""]);
    }
    const withTransit = levels.filter((x) => x.transitGood !== null);
    if (withTransit.length) {
      const good = withTransit.filter((x) => x.transitGood).map((x) => x.lord);
      const notGood = withTransit.filter((x) => !x.transitGood).map((x) => x.lord);
      synthesis.push([
        "On the selected date, transit support from the Moon (gochara): ",
        good.length ? `good for ${listWords([...new Set(good)])}` : "none of the period lords is in a good house",
        notGood.length ? `; not good for ${listWords([...new Set(notGood)])}` : "", ".",
        " Transits time what the dasha promises; they do not create it (commonly taught).",
      ]);
    }
    const shared = levels.length > 1 ? maha.activates.filter((h) => levels.slice(1).some((x) => x.activates.includes(h))) : [];
    if (shared.length) synthesis.push([`Houses activated by the Mahadasha lord and again by a shorter period: `, b(listOrdinals(shared)), ` (${shared.map((h) => HOUSE_SHORT[h]).join("; ")}). Matters repeated across levels are the most likely to show (tool synthesis).`]);
  }
  return { levels, links, synthesis };
}

export const DASHA_DEPTH_SOURCES = [SOURCES.dasha, SOURCES.starLord];
