// The Muhurat tab: the panchang of the selected moment judged against the birth chart,
// and a search of the coming days for windows that pass every blocking rule.

import type { Chart, ChartSettings } from "../astro/chart";
import { NAKSHATRA_LORD_CYCLE, SIGNS, SIGNS_SANSKRIT } from "../astro/constants";
import type { DashaPeriod } from "../astro/dasha";
import { findMuhurtas, judgeMoment, NAKSHATRA_NATURE, type MuhurtaWindow } from "../astro/muhurta";
import { VARA_LORDS, VARA_NAMES, WEEKDAYS } from "../astro/panchang";
import { formatLocal, formatUtcOffset } from "../astro/time";
import { escapeHtml } from "./panels";

export interface MuhurtaDeps {
  /** Everything the search needs, or null when no chart is loaded. */
  context: () => {
    natal: Chart;
    settings: ChartSettings;
    latitude: number;
    longitude: number;
    offsetMinutes: number;
    placeLabel: string;
    selectedMs: number;
    runningAt: (utcMs: number) => DashaPeriod[];
  } | null;
  jumpTo: (utcMs: number) => void;
}

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const clock = (ms: number, offset: number) => formatLocal(ms, offset).slice(-5);
let windows: MuhurtaWindow[] = [];
let searchedOffset = 0;

/**
 * The Moon's phase drawn from its distance from the Sun (0-360°): the lit limb is on the right
 * while waxing and on the left while waning, as seen from the northern hemisphere.
 */
function moonPhaseSvg(elongation: number, waxing: boolean): string {
  const r = 38;
  const cx = 60;
  const cy = 60;
  const cos = Math.cos((elongation * Math.PI) / 180);
  const rx = (r * Math.abs(cos)).toFixed(2);
  const limbSweep = waxing ? 1 : 0;
  const termSweep = waxing ? (cos > 0 ? 0 : 1) : (cos > 0 ? 1 : 0);
  const lit = `M${cx} ${cy - r} A${r} ${r} 0 0 ${limbSweep} ${cx} ${cy + r} A${rx} ${r} 0 0 ${termSweep} ${cx} ${cy - r}Z`;
  const percent = Math.round(((1 - cos) / 2) * 100);
  // Twelve short rays, one for each 30° of the Moon's distance from the Sun.
  let rays = "";
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    const long = i % 2 === 0;
    const r1 = 47;
    const r2 = long ? 55 : 51;
    rays += `<line x1="${(cx + r1 * Math.sin(a)).toFixed(1)}" y1="${(cy - r1 * Math.cos(a)).toFixed(1)}" x2="${(cx + r2 * Math.sin(a)).toFixed(1)}" y2="${(cy - r2 * Math.cos(a)).toFixed(1)}"/>`;
  }
  return (
    `<svg class="pj-moon-svg" viewBox="0 0 120 120" role="img" aria-label="Moon ${percent}% lit, ${waxing ? "waxing" : "waning"}">` +
    `<g class="pj-moon-rays">${rays}</g>` +
    `<circle class="pj-moon-ring" cx="${cx}" cy="${cy}" r="43"/>` +
    `<circle class="pj-moon-dark" cx="${cx}" cy="${cy}" r="${r}"/>` +
    `<path class="pj-moon-lit" d="${lit}"/>` +
    `<circle class="pj-moon-edge" cx="${cx}" cy="${cy}" r="${r}"/>` +
    `</svg>`
  );
}

/** A thin "how far through" bar for a limb of the panchang. */
const elapsed = (fraction: number, label: string) => {
  const pct = Math.max(0, Math.min(100, Math.round(fraction * 100)));
  return `<div class="pj-elapsed" title="${pct}% of this ${label} has passed"><span style="width:${pct}%"></span></div>` +
    `<span class="pj-elapsed-label">${pct}% of the ${label} passed</span>`;
};

/** The panchang of the selected moment and how it stands against the birth chart. */
export function renderMuhurtaNow(deps: MuhurtaDeps): string {
  const c = deps.context();
  if (!c) return "";
  const report = judgeMoment(c, c.selectedMs, c.offsetMinutes, c.runningAt(c.selectedMs));
  const place = `<p class="pj-place">Place: <b>${escapeHtml(c.placeLabel)}</b>, UTC${formatUtcOffset(c.offsetMinutes)} <span class="pj-place-note">· taken from the birth form; change it there to look for a muhurat elsewhere</span></p>`;
  if (!report || !report.frame) return place + `<p class="legend">Sunrise could not be found for this date and place.</p>`;
  const p = report.panchang;
  const f = report.frame;
  const off = c.offsetMinutes;
  const span = (range: [number, number]) => `${clock(range[0], off)} – ${clock(range[1], off)}`;
  const list = (items: string[], empty: string) =>
    items.length ? `<ul class="factor-list">${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>` : `<p class="legend">${empty}</p>`;

  // How far the Moon has moved through each limb.
  const elongation = (((p.moonLon - p.sunLon) % 360) + 360) % 360;
  const nakArc = 40 / 3;
  const tithiDone = (elongation % 12) / 12;
  const karanaDone = (elongation % 6) / 6;
  const nakDone = (p.moonLon % nakArc) / nakArc;
  const yogaDone = ((((p.sunLon + p.moonLon) % 360) + 360) % 360 % nakArc) / nakArc;
  const pada = Math.floor((p.moonLon % nakArc) / (nakArc / 4)) + 1;
  const tithiInPaksha = ((p.tithi - 1) % 15) + 1;
  const lit = Math.round(((1 - Math.cos((elongation * Math.PI) / 180)) / 2) * 100);

  // Verdict seal.
  const blocked = report.blocks.length > 0;
  const verdict = blocked
    ? `<div class="pj-seal pj-seal-bad"><span class="pj-seal-big">${report.blocks.length}</span><span>blocking rule${report.blocks.length === 1 ? "" : "s"}</span></div>`
    : report.daytime
      ? `<div class="pj-seal pj-seal-good"><span class="pj-seal-big">✓</span><span>no blocking rule</span></div>`
      : `<div class="pj-seal pj-seal-night"><span class="pj-seal-big">☾</span><span>night: rules are for daytime</span></div>`;

  // The five limbs.
  const limb = (deva: string, name: string, value: string, details: string, extra = "") =>
    `<article class="pj-limb">` +
    `<span class="pj-deva" aria-hidden="true">${deva}</span>` +
    `<h4 class="pj-limb-name">${name}</h4>` +
    `<p class="pj-limb-value">${value}</p>` +
    `<p class="pj-limb-detail">${details}</p>${extra}</article>`;
  const limbs =
    limb("तिथि", "Tithi", p.tithiName, `${p.paksha} paksha · ${tithiInPaksha} of 15 · ${p.waxing ? "waxing" : "waning"} Moon`, elapsed(tithiDone, "tithi")) +
    limb("वार", "Vara", WEEKDAYS[report.weekday], `${VARA_NAMES[report.weekday]} · lord ${VARA_LORDS[report.weekday]}<br><span class="pj-soft">the day runs from sunrise to sunrise</span>`) +
    limb("नक्षत्र", "Nakshatra", p.nakshatraName, `pada ${pada} · lord ${NAKSHATRA_LORD_CYCLE[p.nakshatra % 9]} · ${NAKSHATRA_NATURE[p.nakshatra]}`, elapsed(nakDone, "nakshatra")) +
    limb("योग", "Yoga", p.yogaName, `${p.yoga + 1} of 27`, elapsed(yogaDone, "yoga")) +
    limb("करण", "Karana", p.karanaName, `${p.karana % 2 === 1 ? "first" : "second"} half of the tithi`, elapsed(karanaDone, "karana"));

  // Sunrise-to-sunset strip with the fixed parts of the day.
  const dayLen = f.sunset - f.sunrise;
  const pos = (ms: number) => ((ms - f.sunrise) / dayLen) * 100;
  const seg = (cls: string, range: [number, number], label: string) =>
    `<span class="pj-seg ${cls}" style="left:${pos(range[0]).toFixed(2)}%;width:${(pos(range[1]) - pos(range[0])).toFixed(2)}%" title="${label}: ${span(range)}"></span>`;
  const inRange = (range: [number, number]) => c.selectedMs >= range[0] && c.selectedMs < range[1];
  const marker = report.daytime
    ? `<span class="pj-now" style="left:${pos(c.selectedMs).toFixed(2)}%" title="Selected moment ${clock(c.selectedMs, off)}"><span>${clock(c.selectedMs, off)}</span></span>`
    : "";
  const kala = (cls: string, name: string, range: [number, number], note: string) =>
    `<div class="pj-kala ${cls}${inRange(range) ? " pj-kala-on" : ""}">` +
    `<span class="pj-kala-dot" aria-hidden="true"></span>` +
    `<span class="pj-kala-name">${name}${inRange(range) ? ' <span class="pj-kala-tag">now</span>' : ""}</span>` +
    `<span class="pj-kala-time">${span(range)}</span>` +
    `<span class="pj-kala-note">${note}</span></div>`;
  const day =
    `<div class="pj-day">` +
    `<div class="pj-day-head"><h4>The day, sunrise to sunset</h4>` +
    `<span class="pj-sun"><span aria-hidden="true">☀</span> rises <b>${clock(f.sunrise, off)}</b> · sets <b>${clock(f.sunset, off)}</b></span></div>` +
    `<div class="pj-strip" role="img" aria-label="Day from sunrise ${clock(f.sunrise, off)} to sunset ${clock(f.sunset, off)}">` +
    seg("pj-c-rahu", f.rahuKala, "Rahu Kala") + seg("pj-c-yama", f.yamaganda, "Yamaganda") +
    seg("pj-c-gulika", f.gulika, "Gulika") + seg("pj-c-abhijit", f.abhijit, "Abhijit") + marker +
    `</div>` +
    `<div class="pj-strip-scale"><span>${clock(f.sunrise, off)}</span><span>midday ${clock((f.sunrise + f.sunset) / 2, off)}</span><span>${clock(f.sunset, off)}</span></div>` +
    `<div class="pj-kalas">` +
    kala("pj-c-rahu", "Rahu Kala", f.rahuKala, "avoided") +
    kala("pj-c-yama", "Yamaganda", f.yamaganda, "avoided") +
    kala("pj-c-gulika", "Gulika", f.gulika, "shown for reference; not used as a block") +
    kala("pj-c-abhijit", "Abhijit", f.abhijit, report.weekday === 3 ? "not counted on Wednesday" : "counted in favour") +
    `</div></div>`;

  const sky =
    `<div class="pj-facts">` +
    `<div class="pj-fact"><span class="pj-fact-label">Rising sign</span><span class="pj-fact-value">${SIGNS[report.lagnaSign]}</span><span class="pj-soft">${SIGNS_SANSKRIT[report.lagnaSign]}</span></div>` +
    `<div class="pj-fact"><span class="pj-fact-label">Moon sign</span><span class="pj-fact-value">${SIGNS[p.moonSign]}</span><span class="pj-soft">${SIGNS_SANSKRIT[p.moonSign]}</span></div>` +
    `<div class="pj-fact"><span class="pj-fact-label">Moon lit</span><span class="pj-fact-value">${lit}%</span><span class="pj-soft">${p.waxing ? "waxing" : "waning"}</span></div>` +
    (report.dashaNote ? `<div class="pj-fact pj-fact-wide"><span class="pj-fact-label">Dasha</span><span class="pj-fact-text">${escapeHtml(report.dashaNote)}</span></div>` : "") +
    `</div>`;

  return (
    `<div class="pj">` +
    `<header class="pj-hero">` +
    `<div class="pj-moon">${moonPhaseSvg(elongation, p.waxing)}</div>` +
    `<div class="pj-hero-text">` +
    `<span class="pj-eyebrow"><span aria-hidden="true">॥</span> Pañcāṅga of the selected moment <span aria-hidden="true">॥</span></span>` +
    `<h3 class="pj-title">${formatLocal(c.selectedMs, off)}</h3>` +
    `<p class="pj-subtitle">${p.paksha} ${p.tithiName} · ${p.nakshatraName} · ${p.yogaName} yoga · ${p.karanaName} karana</p>` +
    place +
    `</div>${verdict}</header>` +
    `<div class="pj-rule" aria-hidden="true"><span>✦ ❀ ✦</span></div>` +
    `<div class="pj-limbs">${limbs}</div>` +
    sky +
    day +
    `<div class="reading-cols pj-judge">` +
    `<div class="reading-col reading-for"><h3>In favour (${report.pluses.length})</h3>${list(report.pluses, "Nothing counted in favour.")}</div>` +
    `<div class="reading-col reading-against"><h3>Blocks (${report.blocks.length})</h3>${list(report.blocks, "No blocking rule applies at this moment.")}` +
    (report.daytime ? "" : `<p class="legend">This moment is at night. The search below looks at daytime only.</p>`) +
    `</div></div></div>`
  );
}

function renderResults(deps: MuhurtaDeps): void {
  const box = el("mu-results");
  if (windows.length === 0) {
    box.innerHTML = "";
    return;
  }
  let rows = "";
  for (const w of windows) {
    const p = w.panchang;
    const minutes = Math.round((w.end - w.start) / 60000);
    rows +=
      `<tr tabindex="0" data-time="${w.start}">` +
      `<td class="ev-date">${formatLocal(w.start, searchedOffset, false)}<br><span class="small">${WEEKDAYS[w.weekday]}</span></td>` +
      `<td class="ev-date"><b>${clock(w.start, searchedOffset)} to ${clock(w.end, searchedOffset)}</b><br><span class="small">${minutes} min · ${SIGNS[w.lagnaSigns[0]]} rising</span></td>` +
      `<td>${p.paksha} ${p.tithiName}<br><span class="small">${p.nakshatraName} · ${p.yogaName} · ${p.karanaName}</span></td>` +
      `<td class="num score-cell">${w.pluses.length}</td>` +
      `<td><ul class="factor-list">${w.pluses.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul></td>` +
      `</tr>`;
  }
  box.innerHTML =
    `<div class="table-wrap"><table class="data-table events-table"><thead><tr>` +
    `<th>Date</th><th>Window</th><th>Panchang at the start</th><th class="num">Points</th><th>In its favour for the whole window</th>` +
    `</tr></thead><tbody>${rows}</tbody></table></div>`;
  box.querySelectorAll<HTMLTableRowElement>("tbody tr").forEach((row) => {
    const jump = () => deps.jumpTo(Number(row.dataset.time));
    row.addEventListener("click", jump);
    row.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); jump(); }
    });
  });
}

export function initMuhurtaPanel(deps: MuhurtaDeps): void {
  el("mu-find").addEventListener("click", () => {
    const c = deps.context();
    const status = el("mu-status");
    if (!c) return;
    const days = Number(el<HTMLSelectElement>("mu-days").value);
    status.textContent = "Searching…";
    // Let the "Searching" text paint before the work starts.
    setTimeout(() => {
      const started = performance.now();
      windows = findMuhurtas({ ...c, startMs: c.selectedMs, days, utcOffsetMinutes: c.offsetMinutes });
      searchedOffset = c.offsetMinutes;
      const seconds = ((performance.now() - started) / 1000).toFixed(1);
      status.textContent = windows.length
        ? `${windows.length} windows found in the next ${days} days (${seconds} s). Click a row to jump to it.`
        : `No window passes every rule in the next ${days} days. Try a longer period.`;
      renderResults(deps);
    }, 20);
  });
}

/** Forget old results (a different chart or place was loaded). */
export function clearMuhurtas(): void {
  windows = [];
  el("mu-results").innerHTML = "";
  el("mu-status").textContent = "";
}
