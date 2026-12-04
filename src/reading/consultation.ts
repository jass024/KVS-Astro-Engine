// The whole consultation: an opening overview of the person, where they stand now in their
// periods, the ten life areas, the planets one by one, and the points that need attention.
// Everything is assembled from the chart facts and the analysis modules; this file decides
// what to say first and keeps the same point from being explained twice.

import { signCount } from "../astro/aspects";
import { GRAHAS, SIGNS, SIGNS_SANSKRIT, type GrahaId } from "../astro/constants";
import type { ChartFacts } from "../astro/facts";
import { NAKSHATRA_INFO, SIGN_TEMPERAMENT } from "../astro/interpretation";
import { planetCapacity } from "../interpret/common";
import { lifeAreaReports } from "../interpret/lifeAreas";
import type { ReportContext } from "../interpret/planets";
import type { VargaReading } from "../interpret/vargaReading";
import type { YogaDepth } from "../interpret/yogaDepth";
import { areaReading, type AreaReading } from "./areaReading";
import { HOUSE_WORDS, PLANET_WORDS, YOGA_GLOSS } from "./lexicon";
import { planetReading, toneOf, type PlanetReading } from "./planetReading";
import { andList, cap, flatList, ord, para, plainYoga } from "./prose";

export interface Consultation {
  overview: string[];
  now: string[];
  areas: AreaReading[];
  planets: PlanetReading[];
  attention: string[];
}

const MODALITY = ["movable", "fixed", "dual"] as const;
const ELEMENT = ["fire", "earth", "air", "water"] as const;
const gists = (houses: number[]) => flatList(houses.map((h) => HOUSE_WORDS[h].gist));

export function consultation(f: ChartFacts, ctx: ReportContext, vargas: VargaReading[], yogas: YogaDepth[]): Consultation {
  const lagna = f.lagna;
  const L = f.planets[lagna.lord];
  const moon = f.planets.Moon;
  const cap1 = (id: GrahaId) => planetCapacity(f.planets[id], f);
  const tone = (id: GrahaId) => toneOf(cap1(id).label);
  const lifeReports = lifeAreaReports(f, ctx, vargas, yogas);

  // ---- Overview ----
  const overview: string[] = [];
  const asc = f.chart.ascendant;
  overview.push(para(
    `You have ${SIGNS[lagna.sign]} rising (${SIGNS_SANSKRIT[lagna.sign]}), a ${MODALITY[lagna.sign % 3]}, ${ELEMENT[lagna.sign % 4]} sign: ${SIGN_TEMPERAMENT[lagna.sign]}.`,
    `The rising degree falls in ${asc.nakshatra.name}, which adds a ${NAKSHATRA_INFO[asc.nakshatra.index].keywords} streak.`,
    lagna.deg < 1 || lagna.deg > 29 ? "The rising degree is right at the edge of the sign, so the birth time matters a great deal; a few minutes' error could change this picture." : "",
    `The ruler of your Ascendant, ${L.id}, sits in the ${ord(L.g.house)} house, so much of your energy goes into ${HOUSE_WORDS[L.g.house].domain}.`,
    tone(L.id) === "supportive" ? `${L.id} is in good condition, which usually shows as resilience and a clear sense of direction.`
      : tone(L.id) === "strained" ? `${L.id} is under strain, so self-confidence and direction may take longer to settle and benefit from conscious effort.`
      : `${L.id} is in mixed condition: there is drive and capacity, but also some friction to work through.`,
  ));
  const waxing = f.waxingMoon;
  overview.push(para(
    `Your Moon — the mind and emotional nature — is in ${SIGNS[moon.g.sign]}, in ${moon.g.nakshatra.name} (${NAKSHATRA_INFO[moon.g.nakshatra.index].keywords}), and ${waxing ? "waxing, which adds natural buoyancy" : "waning, which turns the feelings more inward"}.`,
    `It sits in the ${ord(moon.g.house)} house, so your emotional life is closely tied to ${HOUSE_WORDS[moon.g.house].gist}.`,
    tone("Moon") === "supportive" ? "It is well supported, which gives emotional steadiness and an easy rapport with people."
      : tone("Moon") === "strained" ? "It is under strain, so feelings run deep and need a steady, healthy outlet."
      : "Its condition is mixed: sensitive and responsive, with phases of strength and phases of vulnerability.",
  ));
  const ranked = [...GRAHAS].sort((a, b) => cap1(b).score - cap1(a).score);
  const best = ranked.filter((id) => tone(id) === "supportive").slice(0, 3);
  const worst = ranked.filter((id) => tone(id) === "strained").slice(-2).reverse();
  const strongYogas = yogas.filter((y) => y.kind === "yoga" && y.potential === "strong" && y.chartName === "D1");
  overview.push(para(
    best.length ? `The most reliable forces in your chart are ${andList(best.map((id) => `${id} (${f.planets[id].rules.length ? gists(f.planets[id].rules) : HOUSE_WORDS[f.planets[id].g.house].gist})`))}: these are the areas where things tend to work.` : "No single planet stands out as clearly strong, so results come from steady effort across several areas rather than one dominant gift.",
    worst.length ? `The more demanding planets are ${andList(worst.map((id) => `${id} (${f.planets[id].rules.length ? gists(f.planets[id].rules) : HOUSE_WORDS[f.planets[id].g.house].gist})`))}, so those themes ask for more patience.` : "",
    strongYogas.length ? `Among the classical combinations, ${andList(strongYogas.map((y) => `${plainYoga(y.yoga.name)}${YOGA_GLOSS[y.yoga.id] ? ` (${YOGA_GLOSS[y.yoga.id]})` : ""}`))} ${strongYogas.length > 1 ? "are" : "is"} formed with planets strong enough to deliver.` : "",
  ));

  // ---- Where you stand now ----
  const now: string[] = [];
  if (f.mahas && ctx.running.length) {
    const [mId, aId] = ctx.running;
    const m = f.planets[mId];
    const maha = f.mahas.find((x) => x.lord === mId)!;
    const acts = (id: GrahaId) => [...new Set([...f.planets[id].rules, f.planets[id].g.house])].sort((x, y) => x - y);
    // Areas where the planet rules or occupies a main house (not merely a significator).
    const areasOf = (id: GrahaId) => lifeReports
      .filter((r) => r.periods.some((p) => p.lord === id && p.roles.some((x) => x.startsWith("lord of") || x.startsWith("in the"))))
      .map((r) => r.def.label.toLowerCase());
    now.push(para(
      `You are in the main period of ${mId}, which runs until ${ctx.date(maha.end)}.`,
      `${mId} brings ${gists(acts(mId))} to the front`,
      tone(mId) === "supportive" ? `— and since it is well placed in your chart, this is a period that can build something lasting.`
        : tone(mId) === "strained" ? `— but it is under strain in your chart, so the period asks for patience and careful choices.`
        : `— with mixed support in your chart, so expect both progress and friction.`,
      areasOf(mId).length ? `It touches ${andList(areasOf(mId))} most directly.` : "",
    ).replace(" to the front —", " to the front —"));
    if (aId && aId !== mId) {
      const a = f.planets[aId];
      const nth = signCount(m.g.sign, a.g.sign);
      const fit = [6, 8, 12].includes(nth)
        ? `${aId} sits in a difficult position from ${mId} (the ${ord(nth)}), which classically makes such a sub-period less comfortable (Phaladeepika 20.29).`
        : `${aId} sits well with ${mId} (the ${ord(nth)} from it), which classically favours the sub-period (Phaladeepika 20.29).`;
      now.push(para(
        `Within it, the sub-period of ${aId} highlights ${gists(acts(aId))}.`,
        fit,
        tone(aId) === "strained" ? `${aId} itself is under strain, so this phase may feel uneven.` : tone(aId) === "supportive" ? `${aId} is well placed, which helps.` : "",
      ));
    }
    const idx = f.mahas.findIndex((x) => x.lord === mId);
    const next = f.mahas[idx + 1];
    if (next) {
      now.push(para(
        `The next major change comes on ${ctx.date(next.start)}, when ${possessiveName(next.lord)} main period begins, bringing ${gists(acts(next.lord))} forward`,
        tone(next.lord) === "supportive" ? "— a planet in good condition in your chart." : tone(next.lord) === "strained" ? "— a planet under strain in your chart, so preparation helps." : "— a planet of mixed strength in your chart.",
      ).replace(" forward —", " forward —"));
    }
    now.push("Day-to-day transits that time these periods are shown under Daśā in depth, further down.");
  } else {
    now.push("The timing of periods needs a birth time, so this part of the reading is not available for this chart.");
  }

  // ---- Life areas and planets ----
  const areas = lifeReports.map((r) => areaReading(f, r, ctx));
  const order: GrahaId[] = [];
  const add = (id: GrahaId | undefined) => { if (id && !order.includes(id)) order.push(id); };
  add(lagna.lord); add("Moon"); add(ctx.running[0]); add(ctx.running[1]);
  for (const id of ranked) add(id);
  const planets = order.map((id) => planetReading(f, id, ctx));

  // ---- Points that need attention ----
  const attention: string[] = [];
  for (const id of ranked.slice().reverse()) {
    if (attention.length >= 2) break;
    if (tone(id) !== "strained") continue;
    const p = f.planets[id];
    const what = p.rules.length ? `it rules ${gists(p.rules)}` : `it works through ${HOUSE_WORDS[p.g.house].gist}`;
    attention.push(attention.length === 0
      ? `${id} is the planet most under strain, and ${what}; ${PLANET_WORDS[id].strain} are the patterns to watch for.`
      : `${id} is also under strain, and ${what}; watch for ${PLANET_WORDS[id].strain}.`);
  }
  for (const a of areas.filter((x) => x.tone === "strained")) {
    attention.push(`${a.label} is the life area under most pressure; see its reading below.`);
  }
  for (const y of yogas.filter((d) => d.kind === "dosha" && !d.yoga.cancelled?.length)) {
    attention.push(`${y.yoga.name} is present; how much it matters depends on the planets involved (see the Yogas and doshas section).`);
  }
  const d1 = vargas.find((v) => v.n === 1);
  if (d1?.sensitivity && Math.min(d1.sensitivity.earlier, d1.sensitivity.later) < 10) {
    attention.push(`The rising sign changes if the birth time is off by about ${Math.round(Math.min(d1.sensitivity.earlier, d1.sensitivity.later))} minutes, so confirming the birth time would make this whole reading more reliable.`);
  }
  if (!attention.length) attention.push("No single factor in the chart stands out as a warning sign.");

  return { overview, now, areas, planets, attention };
}

const possessiveName = (n: string) => (n.endsWith("s") ? `${n}'` : `${n}'s`);
export { cap };
