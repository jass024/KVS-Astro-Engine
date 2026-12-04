// The Dasha tab: system and year choice, running periods, a timeline bar with life
// events, and a drill-down list. Spec: CLAUDE.md section 4.10.

import { DASHA_LEVELS, DASHA_YEAR_LENGTHS, GRAHA_ABBR, type GrahaId } from "../astro/constants";
import { DASHA_SYSTEMS, dashaLabel, runningDasha, subPeriods, type DashaPeriod, type DashaSystem } from "../astro/dasha";
import { formatLocal } from "../astro/time";
import { lifeEventTime, type LifeEvent } from "./lifeEvents";
import { escapeHtml } from "./panels";

const DAY_MS = 86400000;

// One steady colour per lord, for the timeline bar.
const LORD_COLOUR: Record<GrahaId, string> = {
  Ketu: "#8d6e63", Venus: "#c2185b", Sun: "#e08a00", Moon: "#5c8fd6", Mars: "#c62828",
  Rahu: "#546e7a", Jupiter: "#c9a400", Saturn: "#3949ab", Mercury: "#2e8b57",
};

export interface DashaView {
  system: DashaSystem;
  mahas: DashaPeriod[];
  running: DashaPeriod[];
  /** Indexes of the open rows, one per level (Mahadasha, Antardasha, Pratyantardasha). */
  openPath: number[];
  following: boolean;
  birthMs: number;
  selectedMs: number;
  offsetMinutes: number;
  yearDays: number;
  lifeEvents: LifeEvent[];
}

function duration(p: DashaPeriod, yearDays: number): string {
  const days = (p.end - p.start) / DAY_MS;
  if (days >= yearDays) return `${(days / yearDays).toFixed(2)} years`;
  if (days >= 30) return `${Math.round(days)} days`;
  if (days >= 2) return `${days.toFixed(1)} days`;
  return `${(days * 24).toFixed(1)} hours`;
}

/** "Ketu › Mercury › Saturn › Jupiter" for the periods running at the selected moment. */
export function runningLine(running: DashaPeriod[], system: DashaSystem): string {
  if (running.length === 0) return "none (outside the periods listed for this chart)";
  return running.map((p, i) => (i === 0 ? `<b>${dashaLabel(system, p.lord)}</b>` : dashaLabel(system, p.lord))).join(" › ");
}

function runningTable(view: DashaView): string {
  if (view.running.length === 0) {
    const early = view.selectedMs < view.mahas[0].start;
    return `<p class="legend">No dasha is running on the selected date: it is ${early ? "before the first Mahadasha" : "after the last Mahadasha listed"}.</p>`;
  }
  const cards = view.running.map((p, i) => {
    const done = Math.max(0, Math.min(100, ((view.selectedMs - p.start) / (p.end - p.start)) * 100));
    return (
      `<article class="run-card${i === 0 ? " run-main" : ""}" style="--lord:${LORD_COLOUR[p.lord]}">` +
      `<span class="run-level">${DASHA_LEVELS[i]}</span>` +
      `<span class="run-lord"><span class="run-dot" aria-hidden="true">${GRAHA_ABBR[p.lord]}</span>${dashaLabel(view.system, p.lord)}</span>` +
      `<span class="run-dates">${formatLocal(p.start, view.offsetMinutes)} → ${formatLocal(p.end, view.offsetMinutes)}</span>` +
      `<div class="run-bar" title="${done.toFixed(0)}% of this period has passed"><span style="width:${done.toFixed(1)}%"></span></div>` +
      `<span class="run-meta"><span>${duration(p, view.yearDays)}</span><span>${done.toFixed(0)}% passed</span></span>` +
      `</article>`
    );
  }).join("");
  return `<div class="run-cards">${cards}</div>`;
}

function timelineBar(view: DashaView): string {
  const from = view.mahas[0].start;
  const to = view.mahas[view.mahas.length - 1].end;
  const pct = (ms: number) => (((ms - from) / (to - from)) * 100).toFixed(3);
  const segments = view.mahas
    .map((p, i) => {
      const width = ((p.end - p.start) / (to - from)) * 100;
      return (
        `<button type="button" class="dasha-seg" data-dasha-path="${i}" style="width:${width.toFixed(3)}%;background:${LORD_COLOUR[p.lord]}" ` +
        `title="${dashaLabel(view.system, p.lord)}: ${formatLocal(p.start, view.offsetMinutes, false)} to ${formatLocal(p.end, view.offsetMinutes, false)}">${GRAHA_ABBR[p.lord]}</button>`
      );
    })
    .join("");
  const marker = (ms: number, cls: string, label: string) =>
    ms >= from && ms <= to ? `<span class="dasha-mark ${cls}" style="left:${pct(ms)}%" title="${escapeHtml(label)}"></span>` : "";
  const life = view.lifeEvents
    .map((e) => marker(lifeEventTime(e, view.offsetMinutes), "life", `${e.label} (${e.date})`))
    .join("");
  return (
    `<div class="dasha-bar">${segments}` +
    marker(view.birthMs, "birth", "Birth") + life +
    marker(view.selectedMs, "selected", "Selected date") +
    `</div>` +
    `<p class="legend">Dark line = birth · <span class="transit-ink">blue line = selected date</span> · <span class="life-ink">dots = your life events</span>. Click a block to open it below.</p>`
  );
}

function lifeEventsTable(view: DashaView): string {
  if (view.lifeEvents.length === 0) {
    return `<p class="legend">No life events yet. Add a date and a short label above to see which periods were running.</p>`;
  }
  let rows = "";
  view.lifeEvents.forEach((e, i) => {
    const at = lifeEventTime(e, view.offsetMinutes);
    const running = runningDasha(view.mahas, at, 3, view.system);
    const lords = running.length
      ? running.map((p, k) => (k === 0 ? `<b>${dashaLabel(view.system, p.lord)}</b>` : dashaLabel(view.system, p.lord))).join(" › ")
      : `<span class="muted">outside the listed periods</span>`;
    rows +=
      `<tr><th scope="row">${escapeHtml(e.label)}</th>` +
      `<td class="num"><button type="button" class="dasha-jump" data-jump="${at}" title="Jump the time machine to this date">${formatLocal(at, view.offsetMinutes, false)}</button></td>` +
      `<td>${lords}</td>` +
      `<td><button type="button" class="life-del" data-life-del="${i}" title="Remove this event">Remove</button></td></tr>`;
  });
  return (
    `<div class="table-wrap"><table class="data-table"><thead><tr>` +
    `<th>Life event</th><th class="num">Date</th><th>Maha › Antar › Pratyantar running then</th><th></th>` +
    `</tr></thead><tbody>${rows}</tbody></table></div>`
  );
}

function periodRows(periods: DashaPeriod[], view: DashaView, prefix: number[]): string {
  let rows = "";
  const level = prefix.length + 1;
  periods.forEach((p, i) => {
    const path = [...prefix, i];
    const isOpen = level < 4 && view.openPath[level - 1] === i && prefix.every((v, k) => view.openPath[k] === v);
    const isRunning = view.selectedMs >= p.start && view.selectedMs < p.end && view.running[level - 1]?.start === p.start;
    const name = dashaLabel(view.system, p.lord);
    const toggle =
      level < 4
        ? `<button type="button" class="dasha-toggle" data-dasha-path="${(isOpen ? prefix : path).join(",")}" aria-expanded="${isOpen}">${isOpen ? "▾" : "▸"} ${name}</button>`
        : `<span class="dasha-leaf">${name}</span>`;
    const here = view.lifeEvents.filter((e) => {
      const at = lifeEventTime(e, view.offsetMinutes);
      return at >= p.start && at < p.end;
    });
    const tags = here.map((e) => ` <span class="life-tag" title="${e.date}">● ${escapeHtml(e.label)}</span>`).join("");
    rows +=
      `<tr class="dasha-l${level}${isRunning ? " running" : ""}">` +
      `<td style="padding-left:${10 + (level - 1) * 18}px">${toggle}${isRunning ? ' <span class="now-tag">running</span>' : ""}${tags}</td>` +
      `<td class="num"><button type="button" class="dasha-jump" data-jump="${Math.ceil(p.start / 60000) * 60000}" title="Jump the time machine to this start">${formatLocal(p.start, view.offsetMinutes)}</button></td>` +
      `<td class="num">${formatLocal(p.end, view.offsetMinutes)}</td>` +
      `<td class="num">${duration(p, view.yearDays)}</td></tr>`;
    if (isOpen) rows += periodRows(subPeriods(p, view.system), view, path);
  });
  return rows;
}

export function renderDasha(view: DashaView): string {
  const years = DASHA_YEAR_LENGTHS.map(
    (y) => `<option value="${y.days}"${y.days === view.yearDays ? " selected" : ""}>${y.label}</option>`,
  ).join("");
  const systems = Object.values(DASHA_SYSTEMS)
    .map((s) => `<option value="${s.id}"${s.id === view.system.id ? " selected" : ""}>${s.name}</option>`)
    .join("");
  const unverified = view.system.id === "vimshottari"
    ? ""
    : `<p class="message av-note"><b>${view.system.name.split(" (")[0]} is not yet checked against other software.</b> ${escapeHtml(view.system.note)}</p>`;
  return (
    `<div class="ev-row">` +
    `<span><label for="dasha-system">Dasha system</label> <select id="dasha-system">${systems}</select></span>` +
    `<span><label for="year-length">Dasha year</label> <select id="year-length">${years}</select></span></div>` +
    unverified +
    `<h3>Running on ${formatLocal(view.selectedMs, view.offsetMinutes)}</h3>` +
    runningTable(view) +
    `<h3>Timeline</h3>` +
    timelineBar(view) +
    `<h3>Life events</h3>` +
    lifeEventsTable(view) +
    `<h3>All periods</h3>` +
    `<div class="ev-row"><button type="button" class="secondary" id="dasha-follow"${view.following ? " disabled" : ""}>` +
    `${view.following ? "Following the selected date" : "Follow the selected date again"}</button></div>` +
    `<div class="table-wrap"><table class="data-table dasha-table"><thead><tr>` +
    `<th>Period</th><th class="num">Starts</th><th class="num">Ends</th><th class="num">Length</th>` +
    `</tr></thead><tbody>${periodRows(view.mahas, view, [])}</tbody></table></div>` +
    `<p class="legend">Click a lord to open its sub-periods (Antardasha, Pratyantardasha, Sookshma). Click a start date to jump the time machine there. ● marks a life event inside that period.</p>`
  );
}
