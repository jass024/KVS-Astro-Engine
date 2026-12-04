// Section K: ten integrated life-area reports. Each one gathers, for its houses (LIFE_AREAS in
// constants.ts): the houses' own weighing (section C), the house lords, the occupants and
// aspects, the natural significators, the yogas and doshas that involve the lords of its main
// houses (section H), its divisional chart read against D1 (section I), a Jaimini view kept
// apart, and the dashas that activate it. Nothing is recalculated here; the closing weighing
// is the tool's own and is labelled so.

import { signCount } from "../astro/aspects";
import { LIFE_AREAS, SIGN_LORD, SIGNS, type GrahaId, type LifeAreaDef } from "../astro/constants";
import type { DashaPeriod } from "../astro/dasha";
import { STANDING_LABEL, type ChartFacts } from "../astro/facts";
import { HOUSE_MEANING, SIGN_BODY, listOrdinals, ordinal, type Rich } from "../astro/interpretation";
import {
  houseCapacity, listWords, natureOf, placeText, planetCapacity, scoreText, SOURCES, topPoints,
  type Capacity, type CapacityLabel, type Row,
} from "./common";
import type { ReportContext } from "./planets";
import type { VargaReading } from "./vargaReading";
import type { YogaDepth } from "./yogaDepth";

const b = (text: string) => ({ b: text });
const text = (r: Rich) => r.map((p) => (typeof p === "string" ? p : p.b)).join("");

export interface AreaHouse {
  house: number;
  role: "primary" | "supporting";
  sign: number;
  lord: GrahaId;
  capacity: Capacity;
}

export interface AreaPeriod {
  lord: GrahaId;
  roles: string[];
  maha: DashaPeriod | null;
  running: boolean;
}

export interface LifeAreaReport {
  def: LifeAreaDef;
  houses: AreaHouse[];
  karakas: Array<{ id: GrahaId; capacity: Capacity }>;
  yogas: YogaDepth[];
  vargas: VargaReading[];
  jaimini: Row[];
  periods: AreaPeriod[];
  /** The next Mahadasha (after the running one) of a planet that matters here. */
  next: AreaPeriod | null;
  score: number;
  label: CapacityLabel;
  points: Array<{ text: string; points: number; source: string }>;
  rows: Row[];
  synthesis: Rich[];
}

/** 3 or more: well supported; -2 or less: under pressure; otherwise mixed (areas add more factors than a single house). */
export function areaLabel(score: number): CapacityLabel {
  return score >= 3 ? "well supported" : score <= -2 ? "under pressure" : "mixed";
}

const tone = (c: CapacityLabel) => (c === "well supported" ? 1 : c === "under pressure" ? -1 : 0);

export function lifeAreaReports(f: ChartFacts, ctx: ReportContext, vargas: VargaReading[], yogas: YogaDepth[]): LifeAreaReport[] {
  return LIFE_AREAS.map((def) => lifeAreaReport(f, ctx, vargas, yogas, def));
}

export function lifeAreaReport(
  f: ChartFacts, ctx: ReportContext, vargas: VargaReading[], yogas: YogaDepth[], def: LifeAreaDef,
): LifeAreaReport {
  const houses: AreaHouse[] = [
    ...def.primary.map((h) => ({ h, role: "primary" as const })),
    ...def.supporting.map((h) => ({ h, role: "supporting" as const })),
  ].map(({ h, role }) => {
    const hf = f.houses[h - 1];
    return { house: h, role, sign: hf.sign, lord: hf.lord, capacity: houseCapacity(hf, f) };
  });
  const primary = houses.filter((h) => h.role === "primary");
  const karakas = def.karakas.map((id) => ({ id, capacity: planetCapacity(f.planets[id], f) }));
  const areaVargas = vargas.filter((v) => def.vargas.includes(v.n));

  // Yogas and doshas: those formed by a lord of a primary house (or, for doshas, naming one).
  const primaryLords = [...new Set(primary.map((h) => h.lord))];
  const ordinals = def.primary.map((h) => new RegExp(`\\b${ordinal(h)}\\b`));
  const areaYogas = yogas.filter((d) => d.kind !== "jaimini" && (
    d.participants.some((p) => primaryLords.includes(p.id)) ||
    (d.kind === "dosha" && def.id === "marriage" && d.yoga.id === "mangal") ||
    (d.kind === "yoga" && d.yoga.evidence.some((e) => ordinals.some((r) => r.test(e)) && /house|from the Lagna/.test(e)))));

  // Planets whose periods activate the area.
  const roles = new Map<GrahaId, string[]>();
  const role = (id: GrahaId, r: string) => roles.set(id, [...(roles.get(id) ?? []), r]);
  for (const h of primary) role(h.lord, `lord of the ${ordinal(h.house)}`);
  for (const h of primary) for (const id of f.houses[h.house - 1].occupants) role(id, `in the ${ordinal(h.house)}`);
  for (const k of def.karakas) role(k, "significator");
  const chara = def.charaKaraka ? Object.values(f.planets).find((p) => p.karaka === def.charaKaraka) ?? null : null;
  if (chara) role(chara.id, def.charaKaraka!);
  const jaiminiYogas = chara ? yogas.filter((d) => d.kind === "jaimini" && !d.highlight && d.participants.some((p) => p.id === chara.id)) : [];
  const periods: AreaPeriod[] = [...roles.entries()]
    .map(([lord, rs]) => ({ lord, roles: rs, maha: f.planets[lord].maha, running: ctx.running.includes(lord) }))
    .sort((x, y) => (x.maha?.start ?? Infinity) - (y.maha?.start ?? Infinity));
  let next: AreaPeriod | null = null;
  if (f.mahas && ctx.running.length) {
    const now = f.mahas.findIndex((m) => m.lord === ctx.running[0]);
    const after = now >= 0 ? f.mahas.slice(now + 1).find((m) => roles.has(m.lord)) : undefined;
    if (after) next = { lord: after.lord, roles: roles.get(after.lord)!, maha: after, running: false };
  }

  // ---- Jaimini (separate system) ----
  const jaimini: Row[] = [];
  if (def.charaKaraka) {
    if (chara) {
      const d9 = chara.vargas.find((v) => v.n === 9)!;
      jaimini.push({ label: `${def.charaKaraka} (chara karaka)`, value: [b(chara.id), ` ${placeText(chara)} · D9 ${SIGNS[d9.sign]}${d9.standing ? `, ${STANDING_LABEL[d9.standing]}` : ""}`] });
      if (jaiminiYogas.length) jaimini.push({ label: "Jaimini yogas with it", value: [jaiminiYogas.map((y) => `${y.yoga.name} (${y.potential} potential)`).join("; ")] });
    } else {
      jaimini.push({ label: `${def.charaKaraka} (chara karaka)`, value: ["Not used in the karaka scheme chosen"] });
    }
  }
  if (def.arudha === 10) {
    const a10 = f.arudhas[9];
    const there = f.chart.grahas.filter((g) => g.sign === a10).map((g) => g.id);
    jaimini.push({ label: "Rajya Pada (A10)", value: [b(SIGNS[a10]), `, the ${ordinal(signCount(f.lagna.sign, a10))} from the Lagna · planets in it: ${there.join(", ") || "none"}`] });
  }
  if (def.arudha === 12) {
    const ul = f.arudhas[11];
    const second = (ul + 1) % 12;
    const there = f.chart.grahas.filter((g) => g.sign === second).map((g) => `${g.id} (natural ${f.planets[g.id].natural})`);
    jaimini.push({ label: "Upapada (UL)", value: [b(SIGNS[ul]), `, lord ${SIGN_LORD[ul]} ${placeText(f.planets[SIGN_LORD[ul]])}`] });
    jaimini.push({ label: "2nd from the Upapada", value: [`${SIGNS[second]}: ${there.join(", ") || "no planet"} (BPHS, Upapada: shows the stability of the marriage)`] });
  }
  if (def.id === "spirituality") {
    const ak = Object.values(f.planets).find((p) => p.karaka === "AK");
    if (ak) {
      const kk = ak.vargas.find((v) => v.n === 9)!.sign;
      const twelfth = (kk + 11) % 12;
      const inTwelfth = Object.values(f.planets).filter((p) => p.vargas.find((v) => v.n === 9)!.sign === twelfth).map((p) => p.id);
      jaimini.push({ label: "12th from the Karakamsa", value: [`Karakamsa ${SIGNS[kk]}; the 12th from it is ${SIGNS[twelfth]} with ${inTwelfth.join(", ") || "no planet"} in D9 (Jaimini: the 12th from the Karakamsa is read for liberation)`] });
    }
  }

  // ---- Weighing (tool synthesis) ----
  const points: LifeAreaReport["points"] = [];
  const add = (t: string, n: number, source: string) => { if (n) points.push({ text: t, points: n, source }); };
  for (const h of houses) add(`The ${ordinal(h.house)} (${h.role}) is ${h.capacity.label}`, tone(h.capacity.label) * (h.role === "primary" ? 2 : 1), SOURCES.tool);
  for (const k of karakas) add(`Significator ${k.id} is ${k.capacity.label}`, tone(k.capacity.label), SOURCES.tool);
  for (const v of areaVargas) if (v.support) add(`D${v.n} ${v.support.label}`, v.support.label === "supports" ? 1 : v.support.label === "does not support" ? -1 : 0, SOURCES.navamsha);
  const strongYogas = areaYogas.filter((y) => y.kind === "yoga" && y.potential === "strong").map((y) => y.yoga.name);
  const doshas = areaYogas.filter((y) => y.kind === "dosha" && !y.yoga.cancelled?.length).map((y) => y.yoga.name);
  add(`Strong-potential yoga${strongYogas.length > 1 ? "s" : ""}: ${listWords(strongYogas)}`, strongYogas.length ? 1 : 0, SOURCES.tool);
  add(`${listWords(doshas)} present`, doshas.length ? -1 : 0, SOURCES.tool);
  const score = points.reduce((s, p) => s + p.points, 0);
  const label = areaLabel(score);

  // ---- Facts table ----
  const rows: Row[] = [];
  rows.push({ label: "Houses read", value: [b(listOrdinals([...def.primary])), " (main)", def.supporting.length ? `; ${listOrdinals([...def.supporting])} (supporting)` : ""] });
  for (const h of houses) {
    const lord = f.planets[h.lord];
    rows.push({ label: `${ordinal(h.house)} house (${h.role})`, value: [
      b(`${SIGNS[h.sign]} · ${h.capacity.label} ${scoreText(h.capacity.score)}`), ` · lord ${h.lord} ${placeText(lord)}`,
      f.houses[h.house - 1].occupants.length ? ` · holds ${f.houses[h.house - 1].occupants.join(", ")}` : "",
      f.houses[h.house - 1].aspectedBy.length ? ` · aspected by ${f.houses[h.house - 1].aspectedBy.map((a) => a.id).join(", ")}` : "",
    ] });
  }
  for (const k of karakas) rows.push({ label: `Significator ${k.id}`, value: [b(k.capacity.label), ` · ${placeText(f.planets[k.id])}`] });
  for (const v of areaVargas) rows.push({ label: `D${v.n} ${v.name}`, value: v.support ? [b(v.support.label), ` · Lagna ${SIGNS[v.lagna]}`] : [`Lagna ${SIGNS[v.lagna]} (read in general)`] });
  rows.push({ label: "Yogas and doshas", value: areaYogas.length
    ? [areaYogas.map((y) => `${y.yoga.name} (${y.kind === "dosha" ? "dosha" : `${y.potential} potential`})`).join("; ")]
    : ["None in the library involves the lords of the main houses"] });
  if (def.id === "health") {
    const sixth = f.houses[5];
    rows.push({ label: "Body areas (Kalapurusha)", value: [`Lagna ${SIGNS[f.lagna.sign]}: ${SIGN_BODY[f.lagna.sign]} · 6th ${SIGNS[sixth.sign]}: ${SIGN_BODY[sixth.sign]}`] });
    const in68 = [...f.houses[5].occupants.map((id) => `${id} in the 6th`), ...f.houses[7].occupants.map((id) => `${id} in the 8th`)];
    rows.push({ label: "Planets in the 6th and 8th", value: [in68.join("; ") || "None"] });
  }
  rows.push({ label: "Periods that activate it", value: f.mahas
    ? [periods.map((p) => `${p.lord} (${p.roles.join(", ")})${p.maha ? ` ${ctx.date(p.maha.start)} → ${ctx.date(p.maha.end)}` : ""}${p.running ? " ← a running Mahadasha or Antardasha lord now" : ""}`).join("; ")]
    : ["Needs a birth time"] });

  // ---- Synthesis (tool wording; every sentence restates facts above) ----
  const synthesis: Rich[] = [];
  const charaWord = chara ? `, and in Jaimini the ${def.charaKaraka} ${chara.id}` : "";
  synthesis.push([
    b(def.label), ` is read from the ${listOrdinals([...def.primary])} house${def.primary.length > 1 ? "s" : ""}`,
    def.supporting.length ? ` with the ${listOrdinals([...def.supporting])} in support` : "",
    `, the significator${def.karakas.length > 1 ? "s" : ""} ${listWords([...def.karakas])}`,
    areaVargas.length ? `, the ${areaVargas.map((v) => `D${v.n}`).join(" and ")}` : "", charaWord, ". ",
    `${def.note} (commonly taught)`,
  ]);
  for (const h of primary) {
    const hf = f.houses[h.house - 1];
    const lord = f.planets[h.lord];
    synthesis.push([
      `The ${ordinal(h.house)} house (${HOUSE_MEANING[h.house]}) is ${SIGNS[h.sign]} and is `, b(`${h.capacity.label} (${scoreText(h.capacity.score)})`),
      `. Its lord ${h.lord} (${natureOf(lord)}) is ${placeText(lord)}, the ${ordinal(signCount(h.sign, lord.g.sign))} from the house`,
      hf.occupants.length ? `; it holds ${listWords(hf.occupants.map((id) => `${id} (natural ${f.planets[id].natural})`))}` : "",
      hf.aspectedBy.length ? `; it is aspected by ${listWords(hf.aspectedBy.map((a) => `${a.id} (natural ${f.planets[a.id].natural})`))}` : "",
      ".",
    ]);
  }
  const supporting = houses.filter((h) => h.role === "supporting");
  if (supporting.length) synthesis.push([`Supporting houses: ${supporting.map((h) => `the ${ordinal(h.house)} is ${h.capacity.label} (${scoreText(h.capacity.score)})`).join(", ")}.`]);
  synthesis.push([karakas.map((k) => `${k.id} is ${k.capacity.label}, ${placeText(f.planets[k.id])}`).join("; "), "."].map((x, i) => (i === 0 ? `Significators: ${x}` : x)));
  if (areaYogas.length) {
    const good = areaYogas.filter((y) => y.kind !== "dosha");
    const bad = areaYogas.filter((y) => y.kind === "dosha");
    synthesis.push([
      good.length ? `Yogas that involve this area: ${listWords(good.map((y) => `${y.yoga.name} (${y.potential} potential)`))}. ` : "",
      bad.length ? `Doshas: ${listWords(bad.map((y) => y.yoga.name))}; cancellations are not evaluated unless the library states them.` : "",
    ]);
  }
  for (const v of areaVargas) {
    const line = v.synthesis.find((r) => text(r).startsWith("Read with D1"));
    synthesis.push(line ?? [`D${v.n} (${v.name}) is read in general for this area: its Lagna is ${SIGNS[v.lagna]}.`]);
  }
  if (jaimini.length) synthesis.push(["Jaimini view (a separate system): ", jaimini.map((r) => `${r.label}: ${text(r.value)}`).join("; "), "."]);
  if (f.mahas) {
    const running = periods.filter((p) => p.running).map((p) => p.lord);
    synthesis.push([
      running.length ? [`On the selected date the running ${listWords(running)} period${running.length > 1 ? "s" : ""} activate${running.length > 1 ? "" : "s"} this area. `] : ["None of its planets runs a Mahadasha or Antardasha on the selected date. "],
      next?.maha ? [`The next Mahadasha that activates it is `, b(`${next.lord}`), ` from ${ctx.date(next.maha.start)} (${next.roles.join(", ")}).`] : [],
      " Results come mainly in the periods of the lords, occupants and significators of these houses (BPHS, as commonly taught).",
    ].flat());
  }
  const { plus, minus } = topPoints({ score, label, points });
  synthesis.push([
    "Weighing (tool synthesis): ", b(`${label} (${scoreText(score)})`), ".",
    plus.length ? ` For: ${plus.join("; ")}.` : "", minus.length ? ` Against: ${minus.join("; ")}.` : "",
    def.id === "health" ? " These are astrological indications only, never a medical opinion." : " Astrology shows tendencies, not certainties.",
  ]);

  return { def, houses, karakas, yogas: areaYogas, vargas: areaVargas, jaimini, periods, next, score, label, points, rows, synthesis };
}
