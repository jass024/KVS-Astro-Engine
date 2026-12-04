// One life area read as a whole, the way a practitioner would discuss it in a consultation:
// strengths, opportunities, challenges, conflicting indications, what softens the
// difficulties, what needs attention, and an overall conclusion. It draws on the life-area
// report (houses, lords, significators, divisional chart, yogas, doshas, periods), but writes
// about them in everyday language; the technical factors go into the evidence list.

import { signCount } from "../astro/aspects";
import { SIGNS, type GrahaId, type LifeAreaDef } from "../astro/constants";
import type { ChartFacts, PlanetFacts } from "../astro/facts";
import type { Rich } from "../astro/interpretation";
import { planetCapacity } from "../interpret/common";
import type { LifeAreaReport } from "../interpret/lifeAreas";
import type { ReportContext } from "../interpret/planets";
import { AREA_KARAKA_ROLE, AREA_OUTCOMES, HOUSE_WORDS, PLANET_WORDS, YOGA_GLOSS } from "./lexicon";
import type { Evidence, Tone } from "./planetReading";
import { toneOf } from "./planetReading";
import { andList, cap, ord, plainYoga } from "./prose";

export interface AreaPart {
  title: string;
  text: string;
}

export interface AreaReading {
  id: string;
  label: string;
  tone: Tone;
  intro: string;
  parts: AreaPart[];
  evidence: Evidence[];
}

const richText = (r: Rich) => r.map((x) => (typeof x === "string" ? x : x.b)).join("");
const CONNECT = ["", "Beyond that, ", "It also helps that ", "In addition, ", "And "];
const CONNECT_HARD = ["", "On top of that, ", "It does not help that ", "Another factor is that ", "Also, "];

/** Sentences from clauses, each joined with the next connective in turn (never the same twice running). */
function flow(clauses: string[], connect: string[]): string {
  return clauses.map((c, i) => {
    const lead = i === 0 ? "" : connect[((i - 1) % (connect.length - 1)) + 1];
    return `${lead ? lead + c : cap(c)}.`;
  }).join(" ");
}

function strainReasons(p: PlanetFacts): string {
  const why: string[] = [];
  if (p.standing === "debilitated") why.push("in its weakest sign");
  else if (p.standing === "enemy" || p.standing === "greatEnemy") why.push("in an uncongenial sign");
  if (p.condition.combust) why.push("overshadowed by the Sun");
  if ([6, 8, 12].includes(p.g.house)) why.push(`placed in a difficult house (the ${ord(p.g.house)})`);
  if (p.shadbala && p.shadbala.ratio < 1) why.push("short of inner strength");
  return why.length ? ` (${andList(why.slice(0, 2))})` : "";
}

export function areaReading(f: ChartFacts, r: LifeAreaReport, ctx: ReportContext): AreaReading {
  const def: LifeAreaDef = r.def;
  const strengths: string[] = [];
  const challenges: string[] = [];
  const opportunities: string[] = [];
  const mitigations: string[] = [];
  const conflicts: string[] = [];
  const label = cap(def.label.toLowerCase());
  const named = new Set<number>();
  const houseName = (h: number) => {
    if (named.has(h)) return `the ${ord(h)} house`;
    named.add(h);
    return `the ${ord(h)} house (${HOUSE_WORDS[h].short})`;
  };

  // ---- The main houses ----
  for (const h of r.houses.filter((x) => x.role === "primary")) {
    const hf = f.houses[h.house - 1];
    const L = f.planets[h.lord];
    const lc = planetCapacity(L, f).label;
    const from = signCount(hf.sign, L.g.sign);
    const name = houseName(h.house);
    const again = () => houseName(h.house);
    if (lc === "well supported") strengths.push(`${L.id}, which rules ${name}, is in good condition`);
    else if (lc === "under pressure") challenges.push(`${L.id}, which rules ${name}, is under strain${strainReasons(L)}`);
    if (from === 1) strengths.push(`${L.id} sits in ${again()} itself and guards it`);
    else if ([4, 5, 7, 9, 10].includes(from)) strengths.push(`${L.id} is well positioned from ${again()} (the ${ord(from)} from it), so the house is backed by its own ruler`);
    else if ([6, 8, 12].includes(from)) {
      challenges.push(`${L.id}, the ruler of ${again()}, sits in a hidden position from it (the ${ord(from)} from it), so this area tends to develop through detours, unexpected turns or extra effort`);
    }
    for (const id of hf.occupants.filter((x) => x !== h.lord)) {
      const o = f.planets[id];
      if (o.natural === "benefic") strengths.push(`${id} sits in ${again()} and ${PLANET_WORDS[id].influence}`);
      else if ([3, 6, 10, 11].includes(h.house)) strengths.push(`${id} sits in ${again()}, where its forceful energy is an asset`);
      else challenges.push(`${id} sits in ${again()} and ${PLANET_WORDS[id].influence}`);
    }
    const good = hf.aspectedBy.filter((a) => f.planets[a.id].natural === "benefic").map((a) => a.id);
    const hard = hf.aspectedBy.filter((a) => f.planets[a.id].natural === "malefic").map((a) => a.id);
    if (good.length) strengths.push(`${andList(good)} ${good.length > 1 ? "aspect" : "aspects"} ${again()}, which protects it`);
    if (hard.length) challenges.push(`${andList(hard)} ${hard.length > 1 ? "aspect" : "aspects"} ${again()}, adding pressure`);
    if (hf.sav >= 30) strengths.push(`${again()} has strong collective support (an Ashtakavarga score of ${hf.sav})`);
    else if (hf.sav < 25) challenges.push(`${again()} has weak collective support (an Ashtakavarga score of ${hf.sav})`);
    if (good.length && (hard.length || hf.occupants.some((id) => f.planets[id].natural === "malefic" && ![3, 6, 10, 11].includes(h.house)))) {
      mitigations.push(`the ${good.length > 1 ? "aspects" : "aspect"} of ${andList(good)} on ${again()} ${good.length > 1 ? "soften" : "softens"} the pressure on it`);
    }
    if (L.standing === "debilitated" && L.yogas.some((y) => y.id === "neecha-bhanga" && !y.name.endsWith("(D9)"))) {
      mitigations.push(`the weakness of ${L.id} is technically cancelled (Neecha Bhanga), so a slow start can turn into later achievement`);
    }
    if (L.condition.vargottama) mitigations.push(`${L.id} is in the same sign in the Navamsha, which steadies it`);
  }

  // ---- Supporting houses ----
  for (const h of r.houses.filter((x) => x.role === "supporting")) {
    const name = `the supporting ${ord(h.house)} house (${HOUSE_WORDS[h.house].short})`;
    if (h.capacity.label === "well supported") strengths.push(`${name} is in good shape`);
    else if (h.capacity.label === "under pressure") challenges.push(`${name} is under strain`);
  }

  // ---- Significators ----
  for (const k of r.karakas) {
    const role = AREA_KARAKA_ROLE[def.id] ?? "a significator here";
    if (k.capacity.label === "well supported") strengths.push(`${k.id}, ${role}, is strong in your chart`);
    else if (k.capacity.label === "under pressure") challenges.push(`${k.id}, ${role}, is under strain${strainReasons(f.planets[k.id])}`);
  }

  // ---- Divisional charts ----
  for (const v of r.vargas) {
    if (!v.support) continue;
    const vname = `the D${v.n} chart, which is read for ${v.purpose.split(",")[0]}`;
    if (v.support.label === "supports") strengths.push(`${vname}, supports this area`);
    else if (v.support.label === "does not support") challenges.push(`${vname}, does not support this area`);
    const line = v.synthesis.map(richText).find((t) => t.startsWith("Read with D1"));
    if (line && /softens|strengthens a mixed/.test(line)) mitigations.push(`the D${v.n} chart is more encouraging than the birth chart, which tempers the difficulties`);
    if (line && /qualifies|adds weight/.test(line)) conflicts.push(`the birth chart and the D${v.n} chart do not fully agree, so results may come later or with more effort than the birth chart alone suggests`);
  }

  // ---- Yogas and doshas ----
  for (const y of r.yogas) {
    const gloss = YOGA_GLOSS[y.yoga.id];
    if (y.kind === "dosha") {
      if (y.yoga.cancelled?.length) mitigations.push(`${plainYoga(y.yoga.name)} is formed but cancelled, so it carries little weight`);
      else challenges.push(`${plainYoga(y.yoga.name)} is present, which is traditionally read as a strain on this area`);
      continue;
    }
    const yn = plainYoga(y.yoga.name) + (y.chartName === "D9" ? " in the Navamsha" : "");
    if (y.potential === "strong") opportunities.push(`${yn} is formed and well supported${gloss ? ` — ${gloss}` : ""}`);
    else if (y.potential === "moderate") opportunities.push(`${yn} is formed${gloss ? ` (${gloss})` : ""}, though only partly able to deliver`);
    else if (y.potential === "weak") conflicts.push(`${yn} is technically formed, but the planets behind it are too weak for it to help much`);
  }

  // ---- Timing ----
  const running = r.periods.filter((p) => p.running);
  for (const p of running) {
    const t = toneOf(planetCapacity(f.planets[p.lord], f).label);
    const role = p.roles.join(", ");
    if (t === "strained") challenges.push(`the current ${p.lord} period (${role}) activates this area, but through a planet under strain`);
    else opportunities.push(`the current ${p.lord} period (${role}) activates this area now`);
  }
  if (r.next?.maha) {
    const t = toneOf(planetCapacity(f.planets[r.next.lord], f).label);
    opportunities.push(`the next major window is the main period of ${r.next.lord}, from ${ctx.date(r.next.maha.start)}${t === "strained" ? ", although that planet is under strain, so it may bring this area forward with mixed results" : ""}`);
  }

  // ---- Conflicts and attention ----
  if (strengths.length && challenges.length) conflicts.unshift(`${strengths[0]}, yet ${challenges[0]}`);
  const tone = toneOf(r.label);
  const attention = challenges.length
    ? `The point to watch is that ${challenges[0]}.${running.some((p) => toneOf(planetCapacity(f.planets[p.lord], f).label) === "strained") ? " This is active in the current period, so it deserves care now." : ""}`
    : "Nothing in the chart calls for special caution here.";

  // ---- Overall ----
  const outcome = AREA_OUTCOMES[def.id];
  const phrase = tone === "supportive" ? outcome.strong : tone === "strained" ? outcome.weak : outcome.mixed;
  const overall = [
    `On balance, the chart describes ${phrase}.`,
    conflicts.length ? "Because the indications point in more than one direction, much depends on timing and on how consciously the weaker factors are handled." : "",
    def.id === "health" ? "These are astrological indications only, never a medical opinion." : "Astrology shows tendencies, not certainties.",
  ].filter(Boolean).join(" ");

  const parts: AreaPart[] = [
    { title: "What works in your favour", text: strengths.length ? flow(strengths.slice(0, 5), CONNECT) : "Little in the chart supports this area directly; it relies on effort and timing." },
    { title: "Opportunities", text: opportunities.length ? flow(opportunities.slice(0, 4), CONNECT) : "No particular combination or period stands out for this area." },
    { title: "Challenges", text: challenges.length ? flow(challenges.slice(0, 5), CONNECT_HARD) : "No significant obstacle shows in the factors read for this area." },
    ...(conflicts.length ? [{ title: "Where the chart pulls both ways", text: flow(conflicts.slice(0, 3), ["", "Also, ", "Similarly, ", "And "]) }] : []),
    ...(mitigations.length ? [{ title: "What softens the difficulties", text: flow(mitigations.slice(0, 3), CONNECT) }] : []),
    { title: "What needs attention", text: attention },
    { title: "Overall", text: overall },
  ];

  const houseNames = r.houses.filter((h) => h.role === "primary").map((h) => `the ${ord(h.house)} house (${HOUSE_WORDS[h.house].domain})`);
  const intro = `For ${def.label.toLowerCase()}, the main ${houseNames.length > 1 ? "houses are" : "house is"} ${andList(houseNames)}, with ${andList(r.karakas.map((k) => k.id))} as ${r.karakas.length > 1 ? "its natural significators" : "its natural significator"}${r.vargas.length ? ` and the ${r.vargas.map((v) => `D${v.n}`).join(" and ")} as the divisional chart${r.vargas.length > 1 ? "s" : ""}` : ""}.`;

  const evidence: Evidence[] = [
    ...r.rows.map((row) => ({ label: row.label, value: richText(row.value) })),
    ...r.jaimini.map((row) => ({ label: `Jaimini: ${row.label}`, value: richText(row.value) })),
    { label: "Weighing (tool synthesis)", value: `${r.label} (${r.score > 0 ? "+" : ""}${r.score}): ${r.points.map((p) => `${p.points > 0 ? "+" : ""}${p.points} ${p.text}`).join("; ")}` },
  ];
  return { id: def.id, label: def.label, tone, intro, parts, evidence };
}

/** Life areas whose main houses or significators involve a planet (for cross-references). */
export function areasOfPlanet(r: LifeAreaReport[], id: GrahaId): string[] {
  return r.filter((a) => a.periods.some((p) => p.lord === id)).map((a) => a.def.label);
}

export const signName = (s: number) => SIGNS[s];
