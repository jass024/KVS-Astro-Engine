// "Detailed analysis" on the Interpretation page: collapsible sections for the Lagna, planet
// profiles, the twelve houses, graha drishti, conjunctions and strength. All text comes from
// src/interpret (pure functions over the chart facts); this file only lays it out.
//
// The sections describe the natal chart, so they are redrawn only when the chart, a setting
// they use or the running dasha lords change. That keeps open sections and the chosen planet
// or house in place while the time machine moves the date.

import type { Chart } from "../astro/chart";
import { GRAHAS, GRAHA_ABBR, SIGN_ABBR, SIGNS, type GrahaId, type NodeAspectOption } from "../astro/constants";
import type { DashaPeriod } from "../astro/dasha";
import { chartFacts, STANDING_LABEL, type ChartFacts } from "../astro/facts";
import { HOUSE_SHORT, ordinal } from "../astro/interpretation";
import type { KarakaScheme } from "../astro/karakas";
import type { ShadbalaResult } from "../astro/shadbala";
import { formatLocal } from "../astro/time";
import { RELATION_WORD, SOURCES, TIER_LABEL, scoreText, type Capacity, type Row, type Tier } from "../interpret/common";
import { houseReport } from "../interpret/houses";
import { lagnaReport } from "../interpret/lagna";
import { planetProfile, type ReportContext } from "../interpret/planets";
import { aspectReport, conjunctionReport } from "../interpret/relations";
import { strengthReport } from "../interpret/strengthReport";
import { nakshatraReport } from "../interpret/nakshatras";
import { WAR_RULES, type WarRule } from "../astro/yuddha";
import type { TransitAnalysis } from "../astro/transit";
import { yogaDepth, type YogaDepth } from "../interpret/yogaDepth";
import { vargaReadings, type BirthMoment } from "../interpret/vargaReading";
import { dashaDepth } from "../interpret/dashaDepth";
import { lifeAreaReports } from "../interpret/lifeAreas";
import { consultation } from "../reading/consultation";
import type { Evidence, Tone } from "../reading/planetReading";
import type { VargaReading } from "../interpret/vargaReading";
import { rich } from "./interpretationPanel";
import { classicalSection, entryItem } from "./classicalPanel";
import { classicalForYoga } from "../knowledge/library";
import { escapeHtml } from "./panels";

export interface DeepInput {
  chart: Chart;
  shadbala: ShadbalaResult | null;
  nodeAspects: NodeAspectOption;
  scheme: KarakaScheme;
  mahas: DashaPeriod[] | null;
  orb: number;
  /** Mahadasha and Antardasha lords on the selected date. */
  running: GrahaId[];
  offsetMinutes: number;
  /** Birth moment, for the planetary-war winner; null for typed-in positions. */
  birthUtc: Date | null;
  /** Birth place, for how sensitive each divisional chart is to the birth time. */
  place: { latitude: number; longitude: number } | null;
  ayanamsaCorrectionArcsec: number;
}

// ---- What survives a redraw ----
const view = {
  key: "",
  open: new Set<string>(),
  planet: "Sun" as GrahaId,
  house: 1,
  star: "Lagna" as string,
  warRule: "latitude" as WarRule,
  varga: 9,
  level: 0,
  last: null as null | { target: HTMLElement; input: DeepInput },
  /** Facts and context of the last full draw, reused by the dasha section. */
  facts: null as ChartFacts | null,
  ctx: null as ReportContext | null,
  vargas: null as VargaReading[] | null,
  yogas: null as YogaDepth[] | null,
  area: "career",
  rarea: "career",
};
const chartIds = new WeakMap<Chart, number>();
let nextChartId = 1;

const tier = (t: Tier) => `<span class="tier tier-${t}">${TIER_LABEL[t]}</span>`;
const capClass = (c: Capacity) => (c.label === "well supported" ? "supportive" : c.label === "under pressure" ? "challenging" : "mixed");
const capBadge = (c: Capacity) => `<span class="dc-badge dc-${capClass(c)}" title="This tool's weighing">${c.label} ${scoreText(c.score)}</span>`;

function rowsTable(rows: Row[]): string {
  return `<table class="facts-table"><tbody>${rows
    .map((r) => `<tr><th scope="row">${escapeHtml(r.label)}</th><td>${rich(r.value)}</td></tr>`)
    .join("")}</tbody></table>`;
}

function paragraphs(list: ReturnType<typeof lagnaReport>["synthesis"]): string {
  return list.map((p) => `<p>${rich(p)}</p>`).join("");
}

/** The points behind a capacity, each with its source and label. */
function weighing(c: Capacity, title: string): string {
  const items = c.points.map((p) => {
    const t: Tier = p.source === SOURCES.tool ? "tool" : "taught";
    return `<li><b class="pts ${p.points > 0 ? "plus" : "minus"}">${scoreText(p.points)}</b> ${escapeHtml(p.text)} ` +
      `<span class="src">${tier(t)} ${escapeHtml(p.source)}</span></li>`;
  });
  return `<details class="weigh"><summary>${escapeHtml(title)}: ${c.label} (${scoreText(c.score)})</summary>` +
    `<p class="small">Tool synthesis. 3 or more points: well supported; −1 or less: under pressure; otherwise mixed. ` +
    `The full scoring rule is listed under Library → Settings &amp; assumptions.</p>` +
    `<ul class="weigh-list">${items.join("") || "<li>No factor scored.</li>"}</ul></details>`;
}

function section(id: string, title: string, sub: string, body: string): string {
  return `<details class="deep-sec" data-sec="${id}"${view.open.has(id) ? " open" : ""}>` +
    `<summary><span class="ds-title">${escapeHtml(title)}</span><span class="ds-sub">${sub}</span></summary>` +
    `<div class="ds-body">${body}</div></details>`;
}

// ---- A. Lagna ----
function lagnaSection(f: ChartFacts): string {
  const r = lagnaReport(f);
  const body =
    `<div class="reading">${tier("tool")}${paragraphs(r.synthesis)}</div>` +
    `<h4>Facts</h4>${rowsTable(r.rows)}` +
    `<h4>Jaimini view <span class="hint">a separate system, not mixed with the Parashari facts above</span></h4>${rowsTable(r.jaimini)}` +
    weighing(r.lordCapacity, "How the Lagna lord was weighed") + weighing(r.capacity, "How the Lagna was weighed");
  const sub = `${SIGNS[f.lagna.sign]} ${Math.floor(f.lagna.deg)}° · lord ${f.lagna.lord} ${capBadge(r.lordCapacity)}`;
  return section("lagna", "Lagna analysis", sub, body);
}

// ---- B. Planet profiles ----
function vargaGrid(f: ChartFacts, id: GrahaId): string {
  return `<div class="varga-grid">${f.planets[id].vargas.map((v) => {
    const tone = v.standing === "exalted" || v.standing === "own" || v.standing === "moolatrikona" ? " vg-good" : v.standing === "debilitated" ? " vg-bad" : "";
    return `<div class="vg${tone}"><b>D${v.n}</b> ${SIGN_ABBR[v.sign]} · ${ordinal(v.house)}<span>${v.standing ? escapeHtml(STANDING_LABEL[v.standing].replace(/^in (a |an |its )?/, "")) : "—"}</span></div>`;
  }).join("")}</div>`;
}

function planetsSection(f: ChartFacts, ctx: ReportContext): string {
  const profiles = GRAHAS.map((id) => planetProfile(f, id, ctx));
  const chips = profiles.map((p) =>
    `<button type="button" class="pick dc-${capClass(p.capacity)}" data-pick-planet="${p.id}" aria-pressed="${p.id === view.planet}">${GRAHA_ABBR[p.id]}<span>${p.id}</span></button>`).join("");
  const panels = profiles.map((p) =>
    `<article class="profile" data-planet-panel="${p.id}"${p.id === view.planet ? "" : " hidden"}>` +
    `<h4 class="profile-head">${p.id} ${capBadge(p.capacity)}</h4>` +
    `<div class="reading">${tier("tool")}${paragraphs(p.synthesis)}</div>` +
    `<h4>The facts, point by point</h4>${rowsTable(p.rows)}` +
    `<h4>Divisional charts <span class="hint">sign · house from that chart's Lagna · standing</span></h4>${vargaGrid(f, p.id)}` +
    weighing(p.capacity, `How ${p.id} was weighed`) +
    `</article>`).join("");
  const note = `<p class="legend">Avasthas shown: Baladi and Jagradadi. Deeptadi, Lajjitadi and Shayanadi are not calculated: their definitions differ between texts, so they wait for the text you follow.</p>`;
  return section("planets", "Planet profiles", "every planet, factor by factor", `<div class="picks" role="group" aria-label="Choose a planet">${chips}</div>${panels}${note}`);
}

// ---- C. Houses ----
function housesSection(f: ChartFacts, ctx: ReportContext): string {
  const reports = f.houses.map((h) => houseReport(f, h.house, ctx));
  const overview = `<div class="table-wrap"><table class="data-table house-table"><thead><tr><th>House</th><th>Sign</th><th>Lord → house</th><th>Occupants</th><th>Aspected by</th><th>SAV</th><th>Weighing</th></tr></thead><tbody>${reports.map((r) => {
    const h = f.houses[r.house - 1];
    return `<tr data-pick-house="${r.house}" class="${r.house === view.house ? "picked" : ""}">` +
      `<th scope="row"><button type="button" class="link-btn" data-pick-house="${r.house}">${ordinal(r.house)}</button> <span class="small">${escapeHtml(HOUSE_SHORT[r.house])}</span></th>` +
      `<td>${SIGNS[r.sign]}</td><td>${r.lord} → ${ordinal(f.planets[r.lord].g.house)}</td>` +
      `<td>${h.occupants.join(", ") || "—"}</td><td>${h.aspectedBy.map((a) => a.id).join(", ") || "—"}</td>` +
      `<td>${h.sav}</td><td>${capBadge(r.capacity)}</td></tr>`;
  }).join("")}</tbody></table></div>`;
  const panels = reports.map((r) =>
    `<article class="profile" data-house-panel="${r.house}"${r.house === view.house ? "" : " hidden"}>` +
    `<h4 class="profile-head">${ordinal(r.house)} house · ${SIGNS[r.sign]} ${capBadge(r.capacity)}</h4>` +
    `<div class="reading">${tier("tool")}${paragraphs(r.synthesis)}</div>` +
    `<h4>Facts</h4>${rowsTable(r.rows)}` + weighing(r.capacity, `How the ${ordinal(r.house)} house was weighed`) +
    `</article>`).join("");
  return section("houses", "The twelve houses", "click a house in the table for its full analysis", overview + panels);
}

// ---- D. Graha drishti ----
function aspectsSection(f: ChartFacts): string {
  const a = aspectReport(f);
  const head = `<tr><th>From ↓ / on →</th>${GRAHAS.map((id) => `<th>${GRAHA_ABBR[id]}</th>`).join("")}</tr>`;
  const body = a.matrix.map((r) => `<tr><th scope="row">${r.from}</th>${r.cells.map((c) => {
    if (c.kind === "self") return `<td class="mx-self">—</td>`;
    if (c.kind === "same sign") return `<td class="mx-conj" title="Same sign: a conjunction">☌</td>`;
    if (c.kind === "none") return `<td></td>`;
    const l = c.link!;
    return `<td class="mx-asp${l.special ? " mx-special" : ""}${l.mutual ? " mx-mutual" : ""}" title="${escapeHtml(`${l.from}'s ${ordinal(l.nth)} aspect on ${l.to}${l.mutual ? " (mutual)" : ""}`)}">` +
      `${ordinal(l.nth)}${l.value !== null ? `<span>${l.value.toFixed(0)}</span>` : ""}</td>`;
  }).join("")}</tr>`).join("");
  const matrix = `<div class="table-wrap"><table class="data-table aspect-matrix"><thead>${head}</thead><tbody>${body}</tbody></table></div>` +
    `<p class="legend">Rows aspect columns. The small number is the degree-based strength in virupas (0–60). Gold cells are special aspects; outlined cells are mutual; ☌ = same sign.</p>`;
  const mutual = a.mutual.length
    ? `<ul class="factor-list">${a.mutual.map((m) => `<li>${m.a} and ${m.b} aspect each other (${ordinal(m.nthA)} and ${ordinal(m.nthB)})</li>`).join("")}</ul>`
    : `<p class="legend">No mutual aspects.</p>`;
  const influences = a.influences.length
    ? `<ul class="factor-list">${a.influences.map((i) => {
        const who = [...i.occupants.map((id) => `${id} (in it)`), ...i.aspecting.map((x) => `${x.id} (${ordinal(x.nth)})`)];
        const fn = [...i.occupants, ...i.aspecting.map((x) => x.id)].map((id) => `${id} ${f.planets[id].functional.cls}`);
        return `<li><b>${ordinal(i.house)} house (${SIGNS[i.sign]})</b>: ${escapeHtml(who.join(", "))}. Natural benefics ${i.benefics.length}, natural malefics ${i.malefics.length}: <b>${i.balance}</b>. Functionally: ${escapeHtml(fn.join(", "))}.</li>`;
      }).join("")}</ul>`
    : `<p class="legend">No house has two or more planets occupying or aspecting it.</p>`;
  const jaimini = `<div class="table-wrap"><table class="data-table"><thead><tr><th>Sign (house)</th><th>Planets</th><th>Aspects these signs (planets in them)</th></tr></thead><tbody>${a.jaimini.map((r) =>
    `<tr><th scope="row">${SIGNS[r.sign]} (${ordinal(r.house)})</th><td>${r.planets.join(", ")}</td>` +
    `<td>${r.aspects.map((x) => `${SIGNS[x.sign]}${x.planets.length ? ` (${x.planets.join(", ")})` : ""}`).join(" · ")}</td></tr>`).join("")}</tbody></table></div>`;
  const body2 =
    `<ul class="factor-list notes">${a.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}</ul>` +
    `<h4>Parashari aspects between planets ${tier("taught")}</h4>${matrix}` +
    `<h4>Mutual aspects</h4>${mutual}` +
    `<h4>Houses under several influences ${tier("tool")}</h4>${influences}` +
    `<h4>Jaimini rashi drishti ${tier("taught")} <span class="hint">sign aspects: a separate system</span></h4>${jaimini}`;
  return section("aspects", "Graha drishti (aspects)", `${f.aspects.length} planet-to-planet aspects · ${a.mutual.length} mutual`, body2);
}

// ---- E. Nakshatras ----
function nakshatraSection(f: ChartFacts, ctx: ReportContext): string {
  const r = nakshatraReport(f, ctx);
  const table = `<div class="table-wrap"><table class="data-table"><thead><tr><th></th><th>Nakshatra</th><th>Lord</th><th>Deity</th><th>Gana</th><th>Yoni</th><th>Nadi</th><th>Nature</th><th>Tara from birth star</th><th>Pada navamsha</th></tr></thead><tbody>${r.table.map((t) =>
    `<tr><th scope="row"><button type="button" class="link-btn" data-pick-star="${t.who}">${t.who}</button></th><td>${escapeHtml(`${t.name} ${t.pada}`)}</td><td>${t.lord}</td><td>${escapeHtml(t.deity)}</td>` +
    `<td>${t.gana}</td><td>${t.yoni}</td><td>${escapeHtml(t.nadi)}</td><td>${t.nature}</td><td>${escapeHtml(t.tara)}</td><td>${SIGNS[t.padaNavamsa]}</td></tr>`).join("")}</tbody></table></div>`;
  const chips = r.profiles.map((p) =>
    `<button type="button" class="pick" data-pick-star="${p.who}" aria-pressed="${p.who === view.star}">${p.who === "Lagna" ? "As" : GRAHA_ABBR[p.who]}<span>${p.who}</span></button>`).join("");
  const panels = r.profiles.map((p) =>
    `<article class="profile" data-star-panel="${p.who}"${p.who === view.star ? "" : " hidden"}>` +
    `<h4 class="profile-head">${p.who === "Lagna" ? "Lagna" : p.who} · ${escapeHtml(r.table.find((t) => t.who === p.who)!.name)}</h4>` +
    `<div class="reading">${tier("tool")}${paragraphs(p.synthesis)}</div>` +
    `<h4>Facts</h4>${rowsTable(p.rows)}</article>`).join("");
  const specials = r.specialities.length
    ? `<ul class="factor-list">${r.specialities.map((s) => `<li><b>${escapeHtml(s.name)}</b>: ${escapeHtml(s.evidence.join("; "))} <span class="src">${escapeHtml(s.source)}</span></li>`).join("")}</ul>`
    : `<p class="legend">Nothing stands out by nakshatra.</p>`;
  const body =
    `<div class="reading">${tier("taught")}${paragraphs(r.janma)}</div>` +
    `<h4>Every placement by nakshatra</h4>${table}` +
    `<h4>One placement in depth</h4><div class="picks" role="group" aria-label="Choose a placement">${chips}</div>${panels}` +
    `<h4>Nakshatra specialities ${tier("taught")}</h4>${specials}` +
    `<p class="legend">Deity, symbol, Gana, Yoni, Nadi and nature are traditional tables (Yoni by animal only). Keywords are general descriptions. Nothing here is taken from Nakshatra Chintamani.</p>`;
  const moon = f.planets.Moon.g.nakshatra;
  return section("nakshatras", "Nakshatra analysis", `birth star ${escapeHtml(moon.name)} pada ${moon.pada} · Lagna and every planet`, body);
}

// ---- F. Conjunctions ----
function conjunctionsSection(f: ChartFacts): string {
  const groups = conjunctionReport(f);
  const body = groups.length
    ? groups.map((g) =>
        `<article class="profile"><h4 class="profile-head">${g.members.join(" · ")} <span class="small">${ordinal(g.house)} house, ${SIGNS[g.sign]}</span></h4>` +
        `<div class="reading">${tier("tool")}${paragraphs(g.synthesis)}</div>` +
        `<div class="table-wrap"><table class="data-table"><thead><tr><th>Pair</th><th>Apart</th><th>How each sees the other</th></tr></thead><tbody>` +
        g.pairs.map((p) => `<tr><th scope="row">${p.a}–${p.b}</th><td>${escapeHtml(formatGap(p.gap))}${p.close ? " · close" : ""}</td>` +
          `<td>${p.ab && p.ba ? `${p.a} sees ${p.b} as ${RELATION_WORD[p.ab]}; ${p.b} sees ${p.a} as ${RELATION_WORD[p.ba]}` : "A node is involved: no friendship is assigned"}</td></tr>`).join("") +
        `</tbody></table></div></article>`).join("")
    : `<p class="legend">No two planets share a sign.</p>`;
  const rule = `<label class="war-rule small">Planetary war winner <select data-war-rule>${(Object.keys(WAR_RULES) as WarRule[])
    .map((r) => `<option value="${r}"${r === f.warRule ? " selected" : ""}>${escapeHtml(WAR_RULES[r])}</option>`).join("")}</select></label>`;
  return section("conjunctions", "Conjunctions", groups.length ? `${groups.length} sign${groups.length > 1 ? "s" : ""} with two or more planets${f.wars.length ? ` · ${f.wars.length} planetary war${f.wars.length > 1 ? "s" : ""}` : ""}` : "none", (f.wars.length ? rule : "") + body);
}

const formatGap = (gap: number) => `${Math.floor(gap)}°${String(Math.round((gap % 1) * 60)).padStart(2, "0")}′`;

// ---- G. Strength and dignity ----
function strengthSection(f: ChartFacts): string {
  const s = strengthReport(f);
  const yes = (v: boolean) => (v ? "✓" : "");
  const table = `<div class="table-wrap"><table class="data-table strength-table"><thead><tr><th>Planet</th><th>D1</th><th>D9</th><th>Vargottama</th><th>R</th><th>C</th><th>Shadbala</th><th>Ishta</th><th>Kashta</th><th>Vimshopaka</th><th>BAV</th><th>Baladi</th><th>Jagradadi</th><th>War</th><th>Weighing</th></tr></thead><tbody>${s.rows.map((r) =>
    `<tr><th scope="row">${r.id}</th><td>${escapeHtml(r.d1)}</td><td>${escapeHtml(r.d9)}</td><td>${yes(r.vargottama)}</td><td>${yes(r.retrograde)}</td><td>${yes(r.combust)}</td>` +
    `<td>${r.shadbala ? `${r.shadbala.rupas.toFixed(2)} (${r.shadbala.ratio.toFixed(2)}×, #${r.shadbala.rank})` : "—"}</td>` +
    `<td>${r.ishta?.toFixed(1) ?? "—"}</td><td>${r.kashta?.toFixed(1) ?? "—"}</td><td>${r.vimshopaka.toFixed(1)}</td><td>${r.bav}</td><td>${r.baladi}</td><td>${r.jagradadi}</td><td>${escapeHtml(r.war) || "—"}</td><td>${capBadge(r.capacity)}</td></tr>`).join("")}</tbody></table></div>`;
  const lines = `<ul class="factor-list">${s.rows.map((r) => `<li>${rich(r.line)}</li>`).join("")}</ul>`;
  const measures = `<dl class="measures">${s.measures.map((m) => `<dt>${escapeHtml(m.name)}</dt><dd>${escapeHtml(m.text)} <span class="src">${escapeHtml(m.source)}</span></dd>`).join("")}</dl>`;
  const missing = f.strengthSource === "vimshopaka" ? `<p class="message av-note">Shadbala needs the birth place, so it is not shown for this chart; Vimshopaka is used in the weighing instead.</p>` : "";
  return section("strength", "Strength and dignity", "Shadbala, Ishta/Kashta, Vimshopaka, dignity", missing + table + `<h4>In words ${tier("tool")}</h4>${lines}<h4>What each measure means</h4>${measures}`);
}

// ---- H. Yogas and doshas in depth ----
const POTENTIAL_CLASS = { strong: "supportive", moderate: "mixed", weak: "challenging" } as const;

function yogaCard(d: YogaDepth): string {
  const id = `yoga-${d.chartName}-${d.yoga.id}`;
  const badge = d.potential
    ? `<span class="dc-badge dc-${POTENTIAL_CLASS[d.potential]}" title="Tool synthesis: can it give results?">${d.potential} potential</span>`
    : "";
  const people = d.participants.length
    ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Planet</th><th>Lord of</th><th>House</th><th>Weighing</th><th>Combust</th></tr></thead><tbody>${d.participants.map((p) =>
        `<tr><th scope="row">${p.id}</th><td>${p.rules.length ? p.rules.map(ordinal).join(", ") : "—"}</td><td>${ordinal(p.house)}</td>` +
        `<td>${escapeHtml(p.label)} ${scoreText(p.score)}</td><td>${p.combust ? "✓" : ""}</td></tr>`).join("")}</tbody></table></div>`
    : `<p class="legend">No planet is named in the evidence.</p>`;
  const points = d.potentialPoints.length
    ? `<ul class="weigh-list">${d.potentialPoints.map((p) => `<li><b class="pts ${p.points > 0 ? "plus" : p.points < 0 ? "minus" : ""}">${scoreText(p.points)}</b> ${escapeHtml(p.text)}</li>`).join("")}</ul>` +
      `<p class="small">Tool synthesis: +1 for each planet that is well supported, −1 for each under pressure, +1 if also formed in the other chart, −1 for a Raja or Dhana yoga planet that also rules a dusthana. 2 or more with no planet under pressure: strong; −1 or less: weak; otherwise moderate.</p>`
    : "";
  return `<details class="yd" data-sec="${id}"${view.open.has(id) ? " open" : ""}>` +
    `<summary><span class="yd-name">${escapeHtml(d.yoga.name)}</span> <span class="small">${escapeHtml(d.yoga.group)}</span> ` +
    `<span class="dc-badge dc-neutral">${d.kind === "dosha" ? "present" : d.highlight ? "highlight" : "formed"}</span>${badge}</summary><div class="yd-body">` +
    `<div class="reading">${tier("tool")}${paragraphs(d.synthesis)}</div>` +
    `<p><b>Rule</b> ${tier("taught")} ${escapeHtml(d.yoga.rule)}</p><p class="src">Source: ${escapeHtml(d.yoga.source)}</p>` +
    `<p><b>Formed because</b></p><ul class="factor-list">${d.yoga.evidence.map((e) => `<li>${escapeHtml(e)}</li>`).join("")}</ul>` +
    `<h5>Planets involved</h5>${people}` +
    (points ? `<h5>Able to give results?</h5>${points}` : "") +
    `<p><b>Cancellation:</b> ${escapeHtml(d.cancellation)}</p>` +
    (() => {
      const refs = classicalForYoga(d.yoga.id);
      return refs.length
        ? `<h5>Classical references</h5><ul class="cl-list">${refs.map((e) => entryItem(e)).join("")}</ul>`
        : `<p class="small">No verse reference is entered for this ${d.kind === "dosha" ? "dosha" : "yoga"} yet.</p>`;
    })() +
    `<p><b>Timing:</b> ${rich(d.timing)}</p></div></details>`;
}

function yogaSection(all: YogaDepth[]): string {
  const groups: Array<[string, string, (d: YogaDepth) => boolean]> = [
    ["Rashi chart (D1)", "", (d) => d.kind === "yoga" && d.chartName === "D1"],
    ["Navamsha (D9)", "houses counted from the D9 Lagna", (d) => d.kind === "yoga" && d.chartName === "D9"],
    ["Jaimini", "a separate system: chara karakas, rashi drishti, arudha", (d) => d.kind === "jaimini"],
    ["Doshas", "planets and cancellation status; no potential verdict", (d) => d.kind === "dosha"],
  ];
  const body = groups.map(([title, hint, test]) => {
    const list = all.filter(test);
    return `<h4>${title} (${list.length})${hint ? ` <span class="hint">${hint}</span>` : ""}</h4>` +
      (list.length ? list.map(yogaCard).join("") : `<p class="legend">None formed.</p>`);
  }).join("");
  const formed = all.filter((d) => d.kind !== "dosha" && !d.highlight);
  const strong = formed.filter((d) => d.potential === "strong").length;
  const weak = formed.filter((d) => d.potential === "weak").length;
  const intro = `<p class="legend">Every yoga here is <b>formed</b> (its rule is met). Whether it can <b>give results</b> is a separate, tool-made judgement from the condition of the planets that form it. Only cancellations stated in the library's rules are checked.</p>`;
  const doshas = all.filter((d) => d.kind === "dosha" && !d.yoga.cancelled?.length).length;
  return section("yogas", "Yogas and doshas in depth", `${formed.length} formed · ${strong} strong, ${weak} weak potential · ${doshas} dosha${doshas === 1 ? "" : "s"}`, intro + body);
}

// ---- I. Divisional charts ----
const SUPPORT_CLASS = { supports: "supportive", mixed: "mixed", "does not support": "challenging" } as const;
const mins = (m: number) => (m >= 120 ? `${(m / 60).toFixed(1)} h` : m >= 10 ? `${Math.round(m)} min` : `${m.toFixed(1)} min`);

function vargaSection(rs: VargaReading[]): string {
  const table = `<div class="table-wrap"><table class="data-table varga-table"><thead><tr><th>Chart</th><th>Read for</th><th>Lagna</th><th>Support</th><th>Lagna holds if the time is</th></tr></thead><tbody>${rs.map((r) => {
    const least = r.sensitivity ? Math.min(r.sensitivity.earlier, r.sensitivity.later) : null;
    const sens = r.sensitivity ? `<span class="${least! < 2 ? "sens-bad" : least! < 5 ? "sens-warn" : ""}">${mins(r.sensitivity.earlier)} earlier · ${mins(r.sensitivity.later)} later</span>` : "needs birth time and place";
    return `<tr><th scope="row"><button type="button" class="link-btn" data-pick-varga="${r.n}">D${r.n}</button> <span class="small">${escapeHtml(r.name)}</span></th>` +
      `<td class="wrap">${escapeHtml(r.purpose)}</td><td>${SIGNS[r.lagna]}</td>` +
      `<td>${r.support ? `<span class="dc-badge dc-${SUPPORT_CLASS[r.support.label]}">${r.support.label} ${scoreText(r.support.score)}</span>` : "—"}</td><td>${sens}</td></tr>`;
  }).join("")}</tbody></table></div>`;
  const chips = rs.map((r) => `<button type="button" class="pick" data-pick-varga="${r.n}" aria-pressed="${r.n === view.varga}">D${r.n}</button>`).join("");
  const panels = rs.map((r) => {
    const houses = r.houses.length
      ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>House in D${r.n}</th><th>Sign</th><th>Lord</th><th>Lord in</th><th>Occupants</th></tr></thead><tbody>${r.houses.map((h) =>
          `<tr><th scope="row">${ordinal(h.house)}</th><td>${SIGNS[h.sign]}</td><td>${h.lord}</td><td>${ordinal(h.lordHouse)}${h.lordStanding ? `, ${escapeHtml(STANDING_LABEL[h.lordStanding])}` : ""}</td><td>${h.occupants.join(", ") || "—"}</td></tr>`).join("")}</tbody></table></div>`
      : "";
    const points = r.support
      ? `<details class="weigh"><summary>How D${r.n} was weighed: ${r.support.label} (${scoreText(r.support.score)})</summary><p class="small">Tool synthesis. +1 / −1 for the house lord's dignity and its house in D${r.n}, for each occupant, and for each significator's dignity. 2 or more: supports; −1 or less: does not support.</p>` +
        `<ul class="weigh-list">${r.support.points.map((p) => `<li><b class="pts ${p.points > 0 ? "plus" : "minus"}">${scoreText(p.points)}</b> ${escapeHtml(p.text)}</li>`).join("") || "<li>No factor scored.</li>"}</ul></details>`
      : "";
    return `<article class="profile" data-varga-panel="${r.n}"${r.n === view.varga ? "" : " hidden"}>` +
      `<h4 class="profile-head">D${r.n} ${escapeHtml(r.name)} ${r.support ? `<span class="dc-badge dc-${SUPPORT_CLASS[r.support.label]}">${r.support.label}</span>` : ""}</h4>` +
      `<div class="reading">${tier("tool")}${paragraphs(r.synthesis)}</div>${houses}${points}</article>`;
  }).join("");
  const note = `<p class="legend">D1 is the promise; each divisional chart confirms or qualifies it and never replaces it. What each chart is read for, and which houses and significators are checked, are in <code>VARGA_PURPOSES</code> (constants.ts), as commonly taught from BPHS. The minutes come from the speed of the Lagna at birth and are approximate.</p>`;
  const sensitive = rs.filter((r) => r.sensitivity && Math.min(r.sensitivity.earlier, r.sensitivity.later) < 5).map((r) => `D${r.n}`);
  return section("vargas", "Divisional charts", sensitive.length ? `read against D1 · time-sensitive: ${sensitive.join(", ")}` : "read against D1, by purpose", table + `<div class="picks" role="group" aria-label="Choose a divisional chart">${chips}</div>${panels}${note}`);
}

// ---- J. Dasha in depth (redrawn on every date change, in its own container) ----
export interface DashaDepthInput {
  running: DashaPeriod[];
  transit: TransitAnalysis | null;
  dateLabel: string;
}

// ---- The chart reading (plain language first; evidence folded away) ----
let readingKey = "";
const TONE_BADGE = { supportive: ["supportive", "supportive"], mixed: ["mixed", "mixed"], strained: ["challenging", "under strain"] } as const;
const toneBadge = (t: Tone) => `<span class="dc-badge dc-${TONE_BADGE[t][0]}">${TONE_BADGE[t][1]}</span>`;

function evidenceBlock(items: Evidence[], note = ""): string {
  return `<details class="weigh"><summary>Astrological factors considered</summary>` +
    `<table class="facts-table"><tbody>${items.map((e) => `<tr><th scope="row">${escapeHtml(e.label)}</th><td>${escapeHtml(e.value)}</td></tr>`).join("")}</tbody></table>` +
    (note ? `<p class="small">${note}</p>` : "") + `</details>`;
}

export function renderConsultation(target: HTMLElement): void {
  if (!view.facts || !view.ctx || !view.vargas || !view.yogas) { target.innerHTML = ""; return; }
  if (readingKey === view.key && target.childElementCount) return;
  readingKey = view.key;
  const k = consultation(view.facts, view.ctx, view.vargas, view.yogas);
  const ps = (list: string[]) => list.map((p) => `<p>${escapeHtml(p)}</p>`).join("");
  if (!k.areas.some((a) => a.id === view.rarea)) view.rarea = k.areas[0].id;
  const chips = k.areas.map((a) =>
    `<button type="button" class="pick dc-${TONE_BADGE[a.tone][0]}" data-pick-rarea="${a.id}" aria-pressed="${a.id === view.rarea}">${escapeHtml(a.label.split(" ")[0])}</button>`).join("");
  const areas = k.areas.map((a) =>
    `<article class="profile reading-area" data-rarea-panel="${a.id}"${a.id === view.rarea ? "" : " hidden"}>` +
    `<h4 class="profile-head">${escapeHtml(a.label)} ${toneBadge(a.tone)}</h4><p class="reading-lead">${escapeHtml(a.intro)}</p>` +
    `<div class="area-parts">${a.parts.map((p) => `<section class="area-part"><h5>${escapeHtml(p.title)}</h5><p>${escapeHtml(p.text)}</p></section>`).join("")}</div>` +
    evidenceBlock(a.evidence, "The full technical breakdown is under Detailed analysis → Life areas.") + `</article>`).join("");
  const planets = k.planets.map((p) => {
    const id = `read-${p.id}`;
    return `<details class="yd" data-sec="${id}"${view.open.has(id) ? " open" : ""}><summary><span class="yd-name">${escapeHtml(p.headline)}</span> ${toneBadge(p.tone)}</summary>` +
      `<div class="yd-body reading-prose">${ps(p.paragraphs)}${evidenceBlock(p.evidence, "The full profile is under Detailed analysis → Planet profiles.")}</div></details>`;
  }).join("");
  target.innerHTML =
    `<div class="read-duo">` +
    `<div class="read-col"><h3>The chart at a glance</h3><div class="reading-prose">${ps(k.overview)}</div></div>` +
    `<div class="read-col read-now"><h3>Where you stand now</h3><div class="reading-prose">${ps(k.now)}</div></div>` +
    `</div>` +
    `<h3>Your life, area by area</h3><div class="picks" role="group" aria-label="Choose a life area">${chips}</div>${areas}` +
    `<h3>The planets, one by one</h3><p class="small">Ordered by importance for you: the ruler of your Ascendant, the Moon, the planets running your current periods, then the rest from strongest to weakest.</p><div class="planet-reads">${planets}</div>` +
    `<h3>Points that need attention</h3><ul class="factor-list attention-list">${k.attention.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>` +
    `<p class="legend">How this reading is made: every sentence is built from this chart's own calculations, reasoned planet by planet and area by area, and written in plain language by this tool (no AI model is used and nothing leaves your computer). ` +
    `The judgements of strength are the tool's own weighing, listed under each "Astrological factors considered"; classical verses are under Classical references. Astrology shows tendencies, not certainties.</p>`;
}

// ---- K. Life areas (redrawn only when the static sections are) ----
let lifeKey = "";

export function renderDeepLife(target: HTMLElement): void {
  if (!view.facts || !view.ctx || !view.vargas || !view.yogas) { target.innerHTML = ""; return; }
  if (lifeKey === view.key && target.childElementCount) return;
  lifeKey = view.key;
  const f = view.facts;
  const reports = lifeAreaReports(f, view.ctx, view.vargas, view.yogas);
  const badge = (label: Capacity["label"], score: number) =>
    `<span class="dc-badge dc-${label === "well supported" ? "supportive" : label === "under pressure" ? "challenging" : "mixed"}" title="Tool synthesis">${label} ${scoreText(score)}</span>`;
  const table = `<div class="table-wrap"><table class="data-table life-table"><thead><tr><th>Area</th><th>Main houses</th><th>Weighing</th><th>Divisional</th><th>Active now</th><th>Next period</th></tr></thead><tbody>${reports.map((r) =>
    `<tr><th scope="row"><button type="button" class="link-btn" data-pick-area="${r.def.id}">${escapeHtml(r.def.label)}</button></th>` +
    `<td>${r.def.primary.map(ordinal).join(", ")}</td><td>${badge(r.label, r.score)}</td>` +
    `<td>${r.vargas.map((v) => `D${v.n} ${v.support ? v.support.label : "general"}`).join("; ") || "—"}</td>` +
    `<td>${r.periods.filter((p) => p.running).map((p) => p.lord).join(", ") || "—"}</td>` +
    `<td>${r.next?.maha ? `${r.next.lord} ${escapeHtml(view.ctx!.date(r.next.maha.start))}` : "—"}</td></tr>`).join("")}</tbody></table></div>`;
  const chips = reports.map((r) => `<button type="button" class="pick" data-pick-area="${r.def.id}" aria-pressed="${r.def.id === view.area}">${escapeHtml(r.def.label.split(" ")[0])}</button>`).join("");
  const panels = reports.map((r) =>
    `<article class="profile" data-area-panel="${r.def.id}"${r.def.id === view.area ? "" : " hidden"}>` +
    `<h4 class="profile-head">${escapeHtml(r.def.label)} ${badge(r.label, r.score)}</h4>` +
    `<div class="reading">${tier("tool")}${paragraphs(r.synthesis)}</div>` +
    `<h4>Facts</h4>${rowsTable(r.rows)}` +
    (r.jaimini.length ? `<h4>Jaimini view <span class="hint">a separate system</span></h4>${rowsTable(r.jaimini)}` : "") +
    `<details class="weigh"><summary>How ${escapeHtml(r.def.label.toLowerCase())} was weighed: ${r.label} (${scoreText(r.score)})</summary>` +
    `<p class="small">Tool synthesis. Main houses count ±2 and supporting houses ±1 by their own weighing; each significator ±1; each divisional chart ±1 (supports / does not support); each yoga with strong potential +1; each dosha −1. 3 or more: well supported; −2 or less: under pressure; otherwise mixed.</p>` +
    `<ul class="weigh-list">${r.points.map((p) => `<li><b class="pts ${p.points > 0 ? "plus" : "minus"}">${scoreText(p.points)}</b> ${escapeHtml(p.text)} <span class="src">${escapeHtml(p.source)}</span></li>`).join("") || "<li>No factor scored.</li>"}</ul></details>` +
    `</article>`).join("");
  const note = `<p class="legend">Which houses, significators, divisional charts and Jaimini points each area uses is in <code>LIFE_AREAS</code> (constants.ts), as commonly taught; edit it to follow your own practice. Health shows astrological indications only, never a medical opinion.</p>`;
  const strong = reports.filter((r) => r.label === "well supported").map((r) => r.def.label.split(" ")[0]);
  const classical = classicalSection(f);
  target.innerHTML = section("life", "Life areas", strong.length ? `ten reports · well supported: ${escapeHtml(strong.join(", "))}` : "ten reports", table +
    `<div class="picks" role="group" aria-label="Choose a life area">${chips}</div>${panels}${note}`) +
    section("classical", "Classical references", classical.sub, classical.body);
}

export function renderDeepDasha(target: HTMLElement, input: DashaDepthInput): void {
  if (!view.facts || !view.ctx) { target.innerHTML = ""; return; }
  if (!input.running.length) {
    target.innerHTML = section("dasha", "Daśā in depth", "needs a birth time", `<p class="legend">The Vimshottari periods need a birth time.</p>`);
    return;
  }
  const d = dashaDepth(view.facts, input.running, input.transit, view.ctx);
  const level = Math.min(view.level, d.levels.length - 1);
  const links = `<ul class="factor-list">${d.links.map((l) => `<li class="link-${l.tone}">${rich(l.text)}</li>`).join("")}</ul>`;
  const chips = d.levels.map((l, i) => `<button type="button" class="pick" data-pick-level="${i}" aria-pressed="${i === level}">${GRAHA_ABBR[l.lord]}<span>${l.level}</span></button>`).join("");
  const panels = d.levels.map((l, i) =>
    `<article class="profile" data-level-panel="${i}"${i === level ? "" : " hidden"}>` +
    `<h4 class="profile-head">${l.level}: ${l.lord} ${capBadge(l.capacity)}</h4>` +
    `<div class="reading">${tier("tool")}${paragraphs(l.synthesis)}</div>${rowsTable(l.rows)}</article>`).join("");
  const sub = `on ${escapeHtml(input.dateLabel)}: ${d.levels.map((l) => l.lord).join(" / ")}`;
  target.innerHTML = section("dasha", "Daśā in depth", sub,
    `<div class="reading">${tier("tool")}${paragraphs(d.synthesis)}</div>` +
    `<h4>How each period lord sits from the one above it ${tier("taught")}</h4>${links}` +
    `<h4>Each period lord</h4><div class="picks" role="group" aria-label="Choose a period">${chips}</div>${panels}` +
    `<p class="legend">Follows the transit date in the time bar. Transits use the Rahu/Ketu aspect setting and the conjunction orb of the Transit tab.</p>`);
}

/** Draw the detailed analysis, unless nothing it depends on has changed. */
export function renderDeep(target: HTMLElement, input: DeepInput): void {
  if (!chartIds.has(input.chart)) chartIds.set(input.chart, nextChartId++);
  const key = [
    chartIds.get(input.chart), input.shadbala ? "sb" : "-", input.nodeAspects, input.scheme, input.orb,
    input.mahas ? `${input.mahas[0].start}:${input.mahas[input.mahas.length - 1].end}` : "-", input.running.join(","), input.offsetMinutes,
    input.birthUtc?.getTime() ?? "-", view.warRule,
    input.place ? `${input.place.latitude},${input.place.longitude}` : "-", input.ayanamsaCorrectionArcsec,
  ].join("|");
  view.last = { target, input };
  if (key === view.key && target.childElementCount) return;
  view.key = key;

  const f = chartFacts({
    chart: input.chart, shadbala: input.shadbala, nodeAspects: input.nodeAspects, karakaScheme: input.scheme,
    mahas: input.mahas, conjunctionOrb: input.orb, birthUtc: input.birthUtc, warRule: view.warRule,
  });
  const ctx: ReportContext = { date: (ms) => formatLocal(ms, input.offsetMinutes, false), running: input.running };
  view.facts = f;
  view.ctx = ctx;
  const moment: BirthMoment | null = input.birthUtc && input.place
    ? { utc: input.birthUtc, ...input.place, ayanamsaCorrectionArcsec: input.ayanamsaCorrectionArcsec }
    : null;
  view.yogas = yogaDepth(f, ctx);
  view.vargas = vargaReadings(f, moment);
  target.innerHTML =
    lagnaSection(f) + planetsSection(f, ctx) + housesSection(f, ctx) + aspectsSection(f) + nakshatraSection(f, ctx) +
    conjunctionsSection(f) + strengthSection(f) + yogaSection(view.yogas) + vargaSection(view.vargas);
}

/** Wire the planet and house pickers and remember which sections are open. Call once. */
export function wireDeep(target: HTMLElement): void {
  target.addEventListener("change", (event) => {
    const select = (event.target as HTMLElement).closest<HTMLSelectElement>("[data-war-rule]");
    if (!select || !view.last) return;
    view.warRule = select.value as WarRule;
    renderDeep(view.last.target, view.last.input);
  });
  target.addEventListener("toggle", (event) => {
    const sec = event.target as HTMLElement;
    if (!(sec instanceof HTMLDetailsElement) || !sec.dataset.sec) return;
    if (sec.open) view.open.add(sec.dataset.sec);
    else view.open.delete(sec.dataset.sec);
  }, true);
  target.addEventListener("click", (event) => {
    const el = event.target as HTMLElement;
    const planet = el.closest<HTMLElement>("[data-pick-planet]")?.dataset.pickPlanet as GrahaId | undefined;
    if (planet) {
      view.planet = planet;
      target.querySelectorAll<HTMLElement>("[data-planet-panel]").forEach((p) => { p.hidden = p.dataset.planetPanel !== planet; });
      target.querySelectorAll<HTMLElement>("[data-pick-planet]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pickPlanet === planet)));
      return;
    }
    const star = el.closest<HTMLElement>("[data-pick-star]")?.dataset.pickStar;
    if (star) {
      view.star = star;
      target.querySelectorAll<HTMLElement>("[data-star-panel]").forEach((p) => { p.hidden = p.dataset.starPanel !== star; });
      target.querySelectorAll<HTMLElement>("[data-pick-star]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pickStar === star)));
      return;
    }
    const varga = el.closest<HTMLElement>("[data-pick-varga]")?.dataset.pickVarga;
    if (varga) {
      view.varga = Number(varga);
      target.querySelectorAll<HTMLElement>("[data-varga-panel]").forEach((p) => { p.hidden = p.dataset.vargaPanel !== varga; });
      target.querySelectorAll<HTMLElement>("button.pick[data-pick-varga]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pickVarga === varga)));
      target.querySelector<HTMLElement>(`[data-varga-panel="${varga}"]`)?.scrollIntoView({ block: "nearest" });
      return;
    }
    const rarea = el.closest<HTMLElement>("[data-pick-rarea]")?.dataset.pickRarea;
    if (rarea) {
      view.rarea = rarea;
      target.querySelectorAll<HTMLElement>("[data-rarea-panel]").forEach((p) => { p.hidden = p.dataset.rareaPanel !== rarea; });
      target.querySelectorAll<HTMLElement>("[data-pick-rarea]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pickRarea === rarea)));
      return;
    }
    const area = el.closest<HTMLElement>("[data-pick-area]")?.dataset.pickArea;
    if (area) {
      view.area = area;
      target.querySelectorAll<HTMLElement>("[data-area-panel]").forEach((p) => { p.hidden = p.dataset.areaPanel !== area; });
      target.querySelectorAll<HTMLElement>("button.pick[data-pick-area]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pickArea === area)));
      target.querySelector<HTMLElement>(`[data-area-panel="${area}"]`)?.scrollIntoView({ block: "nearest" });
      return;
    }
    const level = el.closest<HTMLElement>("[data-pick-level]")?.dataset.pickLevel;
    if (level) {
      view.level = Number(level);
      target.querySelectorAll<HTMLElement>("[data-level-panel]").forEach((p) => { p.hidden = p.dataset.levelPanel !== level; });
      target.querySelectorAll<HTMLElement>("[data-pick-level]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pickLevel === level)));
      return;
    }
    const house = el.closest<HTMLElement>("[data-pick-house]")?.dataset.pickHouse;
    if (house) {
      view.house = Number(house);
      target.querySelectorAll<HTMLElement>("[data-house-panel]").forEach((p) => { p.hidden = p.dataset.housePanel !== house; });
      target.querySelectorAll<HTMLElement>("tr[data-pick-house]").forEach((r) => r.classList.toggle("picked", r.dataset.pickHouse === house));
      target.querySelector<HTMLElement>(`[data-house-panel="${house}"]`)?.scrollIntoView({ block: "nearest" });
    }
  });
}
