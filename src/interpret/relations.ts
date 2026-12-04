// Sections D and F: graha drishti and conjunctions.
//
// Parashari aspects are by sign (shared table in astro/aspects.ts), with the degree-based
// value (sputa drishti, 0-60 virupas) shown beside them. Jaimini rashi drishti is a separate
// system and is reported in its own table, never mixed with the Parashari aspects.

import { GRAHAS, SIGNS, type GrahaId } from "../astro/constants";
import type { AspectLink, ChartFacts } from "../astro/facts";
import { HOUSE_SHORT, listOrdinals, ordinal, type Rich } from "../astro/interpretation";
import { rashiDrishti } from "../astro/jaimini";
import type { Dignity } from "../astro/strength";
import { WAR_RULES, type PlanetaryWar, type WarSide } from "../astro/yuddha";
import { deg, isNode, listWords, natureOf, RELATION_WORD } from "./common";

const b = (text: string) => ({ b: text });

// ---- D. Graha drishti ----

export interface MatrixCell {
  to: GrahaId;
  kind: "self" | "same sign" | "aspect" | "none";
  link: AspectLink | null;
}

export interface Influence {
  house: number;
  sign: number;
  occupants: GrahaId[];
  aspecting: Array<{ id: GrahaId; nth: number }>;
  benefics: GrahaId[];
  malefics: GrahaId[];
  /** Tool synthesis: which side has more planets. */
  balance: "mostly benefic" | "mostly malefic" | "evenly mixed";
}

export interface JaiminiRow {
  sign: number;
  house: number;
  planets: GrahaId[];
  /** Signs this sign aspects by rashi drishti, with the planets in them. */
  aspects: Array<{ sign: number; planets: GrahaId[] }>;
}

export interface AspectReport {
  matrix: Array<{ from: GrahaId; cells: MatrixCell[] }>;
  mutual: Array<{ a: GrahaId; b: GrahaId; nthA: number; nthB: number }>;
  /** Houses with two or more planets occupying or aspecting them. */
  influences: Influence[];
  jaimini: JaiminiRow[];
  /** Notes on the conventions used. */
  notes: string[];
}

export function aspectReport(f: ChartFacts): AspectReport {
  const matrix = GRAHAS.map((from) => ({
    from,
    cells: GRAHAS.map((to): MatrixCell => {
      if (from === to) return { to, kind: "self", link: null };
      const link = f.aspects.find((a) => a.from === from && a.to === to) ?? null;
      if (link) return { to, kind: "aspect", link };
      if (f.planets[from].g.sign === f.planets[to].g.sign) return { to, kind: "same sign", link: null };
      return { to, kind: "none", link: null };
    }),
  }));

  const mutual: AspectReport["mutual"] = [];
  for (const a of f.aspects) {
    if (!a.mutual || GRAHAS.indexOf(a.from) > GRAHAS.indexOf(a.to)) continue;
    const back = f.aspects.find((x) => x.from === a.to && x.to === a.from)!;
    mutual.push({ a: a.from, b: a.to, nthA: a.nth, nthB: back.nth });
  }

  const influences: Influence[] = [];
  for (const h of f.houses) {
    const ids = [...h.occupants, ...h.aspectedBy.map((a) => a.id)];
    if (ids.length < 2) continue;
    const benefics = ids.filter((id) => f.planets[id].natural === "benefic");
    const malefics = ids.filter((id) => f.planets[id].natural === "malefic");
    influences.push({
      house: h.house, sign: h.sign, occupants: h.occupants,
      aspecting: h.aspectedBy.map((a) => ({ id: a.id, nth: a.nth })),
      benefics, malefics,
      balance: benefics.length > malefics.length ? "mostly benefic" : malefics.length > benefics.length ? "mostly malefic" : "evenly mixed",
    });
  }

  const jaimini: JaiminiRow[] = [];
  for (let sign = 0; sign < 12; sign++) {
    const planets = f.chart.grahas.filter((g) => g.sign === sign).map((g) => g.id);
    if (!planets.length) continue;
    const aspects: JaiminiRow["aspects"] = [];
    for (let to = 0; to < 12; to++) {
      if (rashiDrishti(sign, to)) aspects.push({ sign: to, planets: f.chart.grahas.filter((g) => g.sign === to).map((g) => g.id) });
    }
    jaimini.push({ sign, house: ((sign - f.lagna.sign + 12) % 12) + 1, planets, aspects });
  }

  const nodeNote = f.nodeAspects === "none" ? "Rahu and Ketu cast no aspects (setting in the Transit tab)."
    : `Rahu and Ketu aspect the ${f.nodeAspects === "7" ? "7th" : "5th, 7th and 9th"} (setting in the Transit tab; traditions differ).`;
  return {
    matrix, mutual, influences, jaimini,
    notes: [
      "Parashari aspects are counted by sign, as in the rest of this tool: every planet aspects the 7th; Mars also the 4th and 8th, Jupiter the 5th and 9th, Saturn the 3rd and 10th (BPHS, graha drishti).",
      nodeNote,
      "The number beside an aspect is its degree-based strength in virupas (0 to 60), the same value Drik Bala uses. A sign aspect can be weak by degree.",
      "Planets in the same sign are conjunct, not in aspect; they are covered under Conjunctions.",
    ],
  };
}

/** "Jupiter's 9th aspect on Mars (42 virupas)" */
export function linkText(l: AspectLink): string {
  return `${l.from}'s ${ordinal(l.nth)} aspect on ${l.to}${l.value !== null ? ` (${l.value.toFixed(0)} virupas)` : ""}`;
}

// ---- F. Conjunctions ----

const sideText = (s: WarSide) =>
  s.latitude === null ? s.id
    : `${s.id} latitude ${s.latitude >= 0 ? "+" : "−"}${Math.abs(s.latitude).toFixed(2)}°, magnitude ${s.magnitude!.toFixed(2)}`;

export interface PairFacts {
  a: GrahaId;
  b: GrahaId;
  gap: number;
  close: boolean;
  /** How a regards b and b regards a (compound relationship); null with a node. */
  ab: Dignity | null;
  ba: Dignity | null;
}

export interface ConjunctionGroup {
  sign: number;
  house: number;
  members: GrahaId[];
  pairs: PairFacts[];
  combust: Array<{ id: GrahaId; gap: number; orb: number }>;
  /** Planetary wars in this sign (two of Mars to Saturn within 1°), with the winner by the chosen rule. */
  war: PlanetaryWar[];
  synthesis: Rich[];
}

export function conjunctionReport(f: ChartFacts): ConjunctionGroup[] {
  const groups: ConjunctionGroup[] = [];
  for (let sign = 0; sign < 12; sign++) {
    const members = f.chart.grahas.filter((g) => g.sign === sign).sort((x, y) => x.deg - y.deg).map((g) => g.id);
    if (members.length < 2) continue;
    const house = ((sign - f.lagna.sign + 12) % 12) + 1;
    const pairs: PairFacts[] = [];
    for (let i = 0; i < members.length; i++) {
      for (let j = i + 1; j < members.length; j++) {
        const a = f.planets[members[i]];
        const c = a.conjunctions.find((x) => x.with === members[j])!;
        const back = f.planets[members[j]].conjunctions.find((x) => x.with === members[i])!;
        pairs.push({ a: a.id, b: members[j], gap: c.gap, close: c.gap <= f.conjunctionOrb, ab: c.relation, ba: back.relation });
      }
    }
    pairs.sort((x, y) => x.gap - y.gap);
    const combust = members
      .map((id) => f.planets[id])
      .filter((p) => p.condition.combust)
      .map((p) => ({ id: p.id, gap: p.sunGap!, orb: p.combustOrb! }));
    const war = f.wars.filter((w) => members.includes(w.a.id) && members.includes(w.b.id));

    const synthesis: Rich[] = [];
    const lords = members.filter((id) => !isNode(id)).map((id) => `${id} (lord of the ${listOrdinals(f.planets[id].rules)})`);
    synthesis.push([
      b(listWords(members)), ` combine in the ${ordinal(house)} house (${SIGNS[sign]}; ${HOUSE_SHORT[house]}). `,
      lords.length > 1 ? `This brings together ${listWords(lords)}${members.some(isNode) ? `, with ${listWords(members.filter(isNode))}` : ""}. `
        : lords.length === 1 ? `${lords[0]} is joined by ${listWords(members.filter(isNode))}. ` : "",
      `By nature: ${members.map((id) => `${id} ${natureOf(f.planets[id])}`).join("; ")}.`,
    ]);
    const tight = pairs[0];
    synthesis.push([
      "The closest pair is ", b(`${tight.a}–${tight.b}`), `, ${deg(tight.gap)} apart${tight.close ? `, within the ${f.conjunctionOrb}° orb` : ""}. `,
      "The closer the degrees, the more the two planets blend their results (commonly taught).",
      ...pairs.filter((p) => p.close && p.ab && p.ba).map((p) => ` ${p.a} sees ${p.b} as ${RELATION_WORD[p.ab!]}; ${p.b} sees ${p.a} as ${RELATION_WORD[p.ba!]}.`),
    ]);
    if (combust.length) {
      synthesis.push([`${listWords(combust.map((c) => `${c.id} (${deg(c.gap)} from the Sun, orb ${c.orb}°)`))} ${combust.length > 1 ? "are" : "is"} combust, which weakens ${combust.length > 1 ? "them" : "it"} (BPHS and Phaladeepika).`]);
    }
    for (const w of war) {
      const loser = w.winner === w.a.id ? w.b.id : w.a.id;
      synthesis.push([
        `${w.a.id} and ${w.b.id} are ${deg(w.gap)} apart: a planetary war (graha yuddha), by the usual 1° definition. `,
        w.winner
          ? [`Rule chosen: ${WAR_RULES[w.rule].toLowerCase()}. So `, b(`${w.winner} wins`), ` and ${loser} is defeated (${sideText(w.a)}; ${sideText(w.b)}). `,
             "The winner gains strength and the defeated planet loses it (commonly taught); the texts differ on who wins, so the rule is a setting."].flat()
          : [w.undecided ?? ""],
      ].flat());
    }
    const lights = members.filter((id) => id === "Sun" || id === "Moon");
    const nodes = members.filter(isNode);
    if (lights.length && nodes.length) synthesis.push(["A luminary with a node: see Grahan Dosha under Doshas."]);
    groups.push({ sign, house, members, pairs, combust, war, synthesis });
  }
  return groups;
}
