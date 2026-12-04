// App state and wiring. Spec: CLAUDE.md sections 5 and 8.

import { formatDms } from "../astro/angles";
import { arudhaPadas } from "../astro/arudha";
import {
  chartFromLongitudes, computeChart, computeTransit, DEFAULT_SETTINGS, type Chart, type ChartSettings,
} from "../astro/chart";
import {
  DASHA_YEAR_LENGTHS, DEFAULT_CONJUNCTION_ORB, NODE_ASPECT_OPTIONS, NODE_GOCHARA_OPTIONS, VARGAS,
  type GrahaId, type NodeAspectOption, type NodeGocharaOption,
} from "../astro/constants";
import { DASHA_SYSTEMS, mahadashas, runningDasha, runningPath, type DashaSystemId } from "../astro/dasha";
import { charaKarakas, karakamsaSign, type KarakaScheme } from "../astro/karakas";
import { FIXTURE_A, FIXTURE_A_ASC, FIXTURE_A_MOMENT } from "../astro/sampleChart";
import {
  clampTime, formatLocal, formatUtcOffset, historicalOffsetWarning, julianDay, localToUtc, parseUtcOffset, stepTime,
  MAX_TIME, MIN_TIME, type LocalDateTime, type StepUnit,
} from "../astro/time";
import { outerPlanets } from "../astro/outer";
import { renderPlanetCards } from "./planetCards";
import { parseBirthDetails, type PastedDetails } from "./pasteDetails";
import { chartsToPng, fileNameFor, saveBlob } from "./exportImage";
import { cityLabel, findCity, formatCoordinates, PLACE_NAMES } from "../astro/cities";
import { analyseTransit } from "../astro/transit";
import { renderNorthChart } from "./chartNorth";
import { renderSouthChart } from "./chartSouth";
import { buildChartView, buildTransitView, vargaTitle, type ChartView } from "./chartView";
import { renderAshtakavarga } from "./ashtakaPanel";
import { renderKota } from "./kotaPanel";
import { lifeEventsFor, saveLifeEvents } from "./lifeEvents";
import { renderStrength } from "./strengthPanel";
import { renderReading } from "./readingPanel";
import { renderPatterns } from "./patternsPanel";
import type { AreaId } from "../astro/explainer";
import { shadbala } from "../astro/shadbala";
import { renderDoshas, renderLibrary, renderYogas } from "./yogasPanel";
import { renderDashaCards, renderPlaceholder, renderSummary } from "./interpretationPanel";
import { renderConsultation, renderDeep, renderDeepDasha, renderDeepLife, wireDeep } from "./deepPanel";
import { activeDoshas, detectedYogas } from "../astro/doshas";
import { SIGNS, SIGNS_SANSKRIT } from "../astro/constants";
import { initSavedCharts } from "./savedCharts";
import { renderScores } from "./scorePanel";
import { nearbyEvents, stackingScores, type NearbyEvents } from "../astro/stacking";
import { renderDasha, runningLine } from "./dashaPanel";
import { clearEvents, initEventsPanel } from "./eventsPanel";
import { clearMuhurtas, initMuhurtaPanel, renderMuhurtaNow, type MuhurtaDeps } from "./muhurtaPanel";
import { formatCoordinates as placeCoordinates } from "../astro/cities";
import { escapeHtml, renderArudhaTable, renderKarakas, renderPlanetTable } from "./panels";
import { renderBadges, renderTransitTable } from "./transitPanel";

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const input = (id: string) => el<HTMLInputElement>(id);

type Tab =
  | "planets" | "patterns" | "transit" | "dasha" | "reading" | "yogas" | "doshas" | "strength" | "ashtaka" | "kota"
  | "jaimini" | "score" | "muhurta" | "events" | "varshaphala" | "prashna" | "library";

/** Ingresses, stations and eclipses near the selected date; remembered until the date or settings change. */
let nearbyCache: { key: string; value: NearbyEvents } | null = null;
const TABS: readonly Tab[] = [
  "planets", "patterns", "transit", "dasha", "reading", "yogas", "doshas", "strength", "ashtaka", "kota",
  "jaimini", "score", "muhurta", "events", "varshaphala", "prashna", "library",
];

/** The sections in the header; each opens one or more of the existing tabs. */
type GroupId =
  | "horoscope" | "interpretation" | "dasha" | "strengths" | "transits" | "varshaphala" | "panchanga" | "prashna"
  | "jaimini" | "techniques" | "library";
/** Each section is a page: `charts` shows the chart workspace on it; `title` heads its tab panel. */
const GROUPS: Record<GroupId, { label: string; tabs: Tab[]; charts?: boolean; title?: string }> = {
  horoscope: { label: "Horoscope", tabs: ["planets", "patterns"], charts: true },
  interpretation: { label: "Interpretation", tabs: ["yogas", "doshas", "reading"], title: "Yogas, doshas and life areas" },
  dasha: { label: "Dasha", tabs: ["dasha"] },
  strengths: { label: "Strengths", tabs: ["strength", "ashtaka"] },
  transits: { label: "Transits", tabs: ["transit", "events"], charts: true },
  varshaphala: { label: "Varshaphala", tabs: ["varshaphala"] },
  panchanga: { label: "Panchanga", tabs: ["muhurta"] },
  prashna: { label: "Prashna", tabs: ["prashna"] },
  jaimini: { label: "Jaimini", tabs: ["jaimini"] },
  techniques: { label: "Techniques", tabs: ["kota", "score"] },
  library: { label: "Library", tabs: ["library"], title: "Library: rules and sources" },
};
const GROUP_IDS = Object.keys(GROUPS) as GroupId[];
const groupOf = (tab: Tab): GroupId => GROUP_IDS.find((g) => GROUPS[g].tabs.includes(tab)) ?? "horoscope";
/** The tab last opened in each section, so returning to a section reopens it. */
const lastTab: Partial<Record<GroupId, Tab>> = {};

type DisplayOption = "degrees" | "karakas" | "outer";
const DISPLAY_BUTTONS: ReadonlyArray<readonly [DisplayOption, string]> = [
  ["degrees", "opt-degrees"], ["karakas", "opt-karakas"], ["outer", "opt-outer"],
];
const smooth = (): ScrollBehavior => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

const state = {
  chart: null as Chart | null,
  /** Kota Paala chosen by the astrologer in the Kota Chakra tab ("" = not set). */
  kotaPaala: "" as GrahaId | "",
  /** Birth instant; needed for the dasha. */
  /** Patterns tab: -1 shows more, 0 normal, +1 strongest only. */
  patternSensitivity: 0,
  /** Life area shown in the Reading tab. */
  area: "career" as AreaId,
  birthUtc: null as Date | null,
  /** Birth place; needed for Shadbala. Null for the sample chart. */
  birthPlace: null as { latitude: number; longitude: number } | null,
  yearDays: DASHA_YEAR_LENGTHS[0].days as number,
  /** Dasha system shown in the Dasha tab and under the charts. */
  dashaSystem: "vimshottari" as DashaSystemId,
  /** Rows opened by hand in the dasha list; null = follow the selected date. */
  dashaPath: null as number[] | null,
  name: "Birth chart",
  details: "",
  settings: DEFAULT_SETTINGS as ChartSettings,
  /** Offset used to show and step the transit time (taken from the birth form). */
  offsetMinutes: -new Date().getTimezoneOffset(),
  transitUtc: new Date(),
  unit: "day" as StepUnit,
  timer: null as number | null,
  style: "north" as "north" | "south",
  /** The three workspace charts: divisional chart, and what each shows (natal and transit are never both off). */
  charts: [
    { varga: 1, natal: true, transit: true },
    { varga: 9, natal: true, transit: false },
    { varga: 10, natal: true, transit: false },
  ],
  /** Display options of the workspace toolbar. */
  display: { degrees: true, karakas: true, outer: true } as Record<DisplayOption, boolean>,
  /** Birth date, time and place on one line, e.g. "2 Apr 1998, 22:06 · Bikaner". */
  birthLabel: "",
  /** Native bar: "02/04/1998 22:06" and "Bikaner, Rajasthan". */
  native: { when: "", place: "" },
  /** The chart shown by the phone carousel. */
  page: 0,
  scheme: 7 as KarakaScheme,
  tab: "planets" as Tab,
  orb: DEFAULT_CONJUNCTION_ORB,
  nodeAspects: "5-7-9" as NodeAspectOption,
  nodeGochara: "samhita" as NodeGocharaOption,
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const p2 = (n: number) => String(n).padStart(2, "0");

/** The transit moment as local clock time in the chart's UTC offset. */
function transitLocal(): Date {
  return new Date(state.transitUtc.getTime() + state.offsetMinutes * 60000);
}

function transitLabel(): string {
  const d = transitLocal();
  return (
    `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ` +
    `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`
  );
}

function draw(view: ChartView): string {
  return state.style === "north" ? renderNorthChart(view) : renderSouthChart(view);
}

/** The same chart without the degree lines (the "Degrees" display option). */
function withoutDegrees(view: ChartView): ChartView {
  return { ...view, bySign: view.bySign.map((items) => items.map((item) => ({ ...item, sub: null }))) };
}

function updatePager(): void {
  document.querySelectorAll<HTMLButtonElement>(".chart-pager [data-page]").forEach((button) => {
    const on = Number(button.dataset.page) === state.page;
    button.classList.toggle("active", on);
    button.setAttribute("aria-selected", String(on));
  });
}

/** What the Muhurat tab works from: the chart, the place in the birth form, and the Vimshottari dasha. */
const muhurtaDeps: MuhurtaDeps = {
  context: () => {
    const chart = state.chart;
    if (!chart) return null;
    const latitude = state.birthPlace?.latitude ?? Number(input("lat").value);
    const longitude = state.birthPlace?.longitude ?? Number(input("lon").value);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
    const moonLon = chart.grahas.find((g) => g.id === "Moon")!.lon;
    const mahas = state.birthUtc ? mahadashas(moonLon, state.birthUtc.getTime(), state.yearDays) : null;
    const typed = input("place").value.trim();
    return {
      natal: chart, settings: state.settings, latitude, longitude, offsetMinutes: state.offsetMinutes, nodeGochara: state.nodeGochara,
      placeLabel: `${typed ? typed + " · " : ""}${placeCoordinates(latitude, longitude)}`,
      selectedMs: state.transitUtc.getTime(),
      runningAt: (utcMs: number) => (mahas ? runningDasha(mahas, utcMs, 2) : []),
    };
  },
  jumpTo: (utcMs) => { stopPlaying(); setTransitTime(new Date(utcMs)); },
};

/** Redraw everything from the current state. */
function render(): void {
  const chart = state.chart;
  if (!chart) return;
  const grahaLon = (id: GrahaId) => chart.grahas.find((g) => g.id === id)!.lon;
  const grahaSign = (id: GrahaId) => chart.grahas.find((g) => g.id === id)!.sign;
  const arudhas = arudhaPadas(chart.ascendant.sign, grahaSign);
  const karakas = charaKarakas(grahaLon, state.scheme);
  const karakaOf = new Map(karakas.map((k) => [k.graha, k.karaka]));
  const transit = computeTransit(state.transitUtc, chart.ascendant.lon, state.settings);
  const selectedMs = state.transitUtc.getTime();
  const mahas = state.birthUtc ? mahadashas(grahaLon("Moon"), state.birthUtc.getTime(), state.yearDays) : null;
  const running = mahas ? runningDasha(mahas, selectedMs) : [];
  // The system chosen in the Dasha tab (the House score always uses Vimshottari).
  const system = DASHA_SYSTEMS[state.dashaSystem];
  const shownMahas = state.birthUtc
    ? mahadashas(grahaLon("Moon"), state.birthUtc.getTime(), state.yearDays, undefined, system)
    : null;
  const shownRunning = shownMahas ? runningDasha(shownMahas, selectedMs, 4, system) : [];

  // Time bar
  const local = transitLocal();
  const dateInput = input("t-date");
  if (document.activeElement !== dateInput) dateInput.value = local.toISOString().slice(0, 16);
  el("t-label").textContent = `${transitLabel()} (UTC${formatUtcOffset(state.offsetMinutes)})`;
  el("t-play").textContent = state.timer === null ? "▶ Play" : "⏸ Pause";

  // The three charts, each with its own divisional chart and its own Natal / Transit buttons.
  const when = escapeHtml(transitLabel());
  const shownKarakas = state.display.karakas ? karakaOf : new Map<GrahaId, string>();
  state.charts.forEach((c, i) => {
    let view: ChartView;
    let note: string;
    if (c.natal) {
      view = buildChartView(chart, c.varga, c.varga === 1 ? arudhas : null, shownKarakas, c.transit ? transit : null);
      note = c.transit
        ? `Dark = natal · <span class="transit-ink">blue = transit on ${when}</span>`
        : "Natal positions";
    } else {
      view = buildTransitView(chart, transit, c.varga);
      note = `<span class="transit-ink">Transit on ${when}</span>, in the natal houses`;
    }
    if (!state.display.degrees) view = withoutDegrees(view);
    el(`chart-${i + 1}`).innerHTML = draw(view);
    el(`chart-note-${i + 1}`).innerHTML = note;
    el<HTMLSelectElement>(`varga-${i + 1}`).value = String(c.varga);
    for (const part of ["natal", "transit"] as const) {
      const button = el(`c${i + 1}-${part}`);
      button.classList.toggle("active", c[part]);
      button.setAttribute("aria-pressed", String(c[part]));
    }
    const page = document.querySelector<HTMLButtonElement>(`.chart-pager [data-page="${i}"]`);
    if (page) page.textContent = `D${c.varga}`;
  });
  updatePager();

  // Planet cards (D1 positions) under the charts. Outer planets need a real birth moment and place.
  const calculated = state.birthUtc !== null && state.birthPlace !== null;
  const outer = state.display.outer && calculated
    ? outerPlanets(state.birthUtc!, chart.ascendant.sign, state.settings)
    : null;
  el("planet-cards").innerHTML = renderPlanetCards(chart, { karakaOf: shownKarakas, nodeType: state.settings.nodeType, outer });
  el("opt-outer").hidden = !calculated;
  for (const [key, id] of DISPLAY_BUTTONS) el(id).setAttribute("aria-pressed", String(state.display[key]));

  el("dasha-line").innerHTML = shownMahas
    ? `${system.name.split(" (")[0]} dasha on ${escapeHtml(transitLabel())}: ${runningLine(shownRunning, system)}`
    : "";
  // Native bar (every page)
  const asc = chart.ascendant;
  el("nb-name").textContent = state.name;
  el("nb-birth").textContent = state.native.place ? `${state.native.when} · ${state.native.place}` : state.native.when;
  el("nb-lagna").innerHTML = `<b>${SIGNS_SANSKRIT[asc.sign]}</b> (${SIGNS[asc.sign]}) ${formatDms(asc.deg)}`;
  const saveButton = el<HTMLButtonElement>("nb-save");
  saveButton.disabled = calculated === false;
  saveButton.title = calculated ? "Save this chart in this browser" : "The sample chart has no birth details to save";
  el("details").innerHTML = state.details;

  // Header navigation and the sub-tabs of the chosen section
  const group = groupOf(state.tab);
  lastTab[group] = state.tab;
  document.querySelectorAll<HTMLButtonElement>(".main-nav [data-nav]").forEach((button) => {
    const on = button.dataset.nav === group;
    button.classList.toggle("active", on);
    if (on) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  el("group-title").textContent = GROUPS[group].title ?? GROUPS[group].label;
  el("workspace").hidden = !GROUPS[group].charts;
  el("table-panel").classList.toggle("page-panchanga", group === "panchanga");

  // Interpretation page: chart summary and the running Vimshottari dasha, Mahadasha to Prana.
  const interpretation = group === "interpretation";
  el("interp-summary").hidden = !interpretation;
  el("interp-dasha").hidden = !interpretation;
  el("interp-deep").hidden = !interpretation;
  el("interp-reading").hidden = !interpretation;
  if (interpretation) {
    const strength = calculated ? shadbala({ chart, birthUtc: state.birthUtc!, ...state.birthPlace!, settings: state.settings }) : null;
    el("summary-body").innerHTML = renderSummary(chart, strength, detectedYogas(chart), activeDoshas(chart).length);
    const five = mahas ? runningDasha(mahas, selectedMs, 5) : [];
    el("dasha-when").textContent = mahas
      ? `On ${transitLabel()} (the selected date) · year of ${state.yearDays} days`
      : "Needs a birth time";
    el("dasha-cards").innerHTML = renderDashaCards(five, chart, strength, state.offsetMinutes);
    renderDeep(el("deep-body"), {
      chart, shadbala: strength, nodeAspects: state.nodeAspects, scheme: state.scheme, mahas, orb: state.orb,
      running: five.slice(0, 2).map((p) => p.lord), offsetMinutes: state.offsetMinutes, birthUtc: state.birthUtc,
      place: state.birthPlace, ayanamsaCorrectionArcsec: state.settings.ayanamsaCorrectionArcsec,
    });
    renderDeepDasha(el("deep-dasha"), {
      running: five,
      transit: analyseTransit(chart, transit, { conjunctionOrb: state.orb, nodeAspects: state.nodeAspects, nodeGochara: state.nodeGochara }),
      dateLabel: transitLabel(),
    });
    renderDeepLife(el("deep-life"));
    renderConsultation(el("reading-body"));
  }
  const single = GROUPS[group].tabs.length === 1;
  for (const tab of TABS) {
    el(`tab-${tab}`).hidden = single || !GROUPS[group].tabs.includes(tab);
    el(`tab-${tab}`).setAttribute("aria-selected", String(state.tab === tab));
    el(`tab-${tab}`).classList.toggle("active", state.tab === tab);
  }
  for (const style of ["north", "south"] as const) {
    el(`style-${style}`).classList.toggle("active", state.style === style);
    el(`style-${style}`).setAttribute("aria-pressed", String(state.style === style));
  }
  el("transit-settings").hidden = state.tab !== "transit";
  el("events-panel").hidden = state.tab !== "events";
  el("life-events").hidden = state.tab !== "dasha" || !shownMahas;
  el("panel").hidden = state.tab === "events" || state.tab === "muhurta";
  el("muhurta-panel").hidden = state.tab !== "muhurta";
  if (state.tab === "muhurta") el("mu-now").innerHTML = renderMuhurtaNow(muhurtaDeps);

  // Right-hand panel
  if (state.tab === "planets") {
    el("panel").innerHTML = renderPlanetTable(chart, state.charts[0].varga);
  } else if (state.tab === "transit") {
    const analysis = analyseTransit(chart, transit, { conjunctionOrb: state.orb, nodeAspects: state.nodeAspects, nodeGochara: state.nodeGochara });
    el("panel").innerHTML =
      `<p class="transit-when">Transits for <b>${escapeHtml(transitLabel())}</b> over the natal chart (D1).</p>` +
      renderBadges(analysis) +
      renderTransitTable(analysis, chart);
  } else if (state.tab === "dasha") {
    if (!shownMahas || !state.birthUtc) {
      el("panel").innerHTML = `<p class="legend">The dasha needs a birth date and time. Enter the birth data and press "Calculate chart".</p>`;
    } else {
      el("panel").innerHTML = renderDasha({
        system, mahas: shownMahas, running: shownRunning,
        lifeEvents: lifeEventsFor(state.name),
        openPath: state.dashaPath ?? runningPath(shownMahas, selectedMs, system).slice(0, 3),
        following: state.dashaPath === null,
        birthMs: state.birthUtc.getTime(),
        selectedMs,
        offsetMinutes: state.offsetMinutes,
        yearDays: state.yearDays,
      });
    }
  } else if (state.tab === "patterns") {
    el("panel").innerHTML = renderPatterns(chart, state.patternSensitivity);
  } else if (state.tab === "reading") {
    const strength = state.birthUtc && state.birthPlace
      ? shadbala({ chart, birthUtc: state.birthUtc, ...state.birthPlace, settings: state.settings })
      : null;
    el("panel").innerHTML = renderReading(state.area, { chart, shadbala: strength, running }, escapeHtml(transitLabel()));
  } else if (state.tab === "doshas") {
    el("panel").innerHTML = renderDoshas(chart);
  } else if (state.tab === "varshaphala" || state.tab === "prashna") {
    el("panel").innerHTML = renderPlaceholder(state.tab);
  } else if (state.tab === "library") {
    el("panel").innerHTML = renderLibrary(chart);
  } else if (state.tab === "yogas") {
    el("panel").innerHTML = renderYogas(chart);
  } else if (state.tab === "strength") {
    el("panel").innerHTML = renderStrength(
      chart,
      state.birthUtc && state.birthPlace
        ? { chart, birthUtc: state.birthUtc, ...state.birthPlace, settings: state.settings }
        : null,
    );
  } else if (state.tab === "kota") {
    el("panel").innerHTML = renderKota(chart, transit, escapeHtml(transitLabel()), state.kotaPaala);
  } else if (state.tab === "score") {
    const key = `${selectedMs}|${state.settings.nodeType}|${state.settings.ayanamsaCorrectionArcsec}`;
    if (nearbyCache?.key !== key) nearbyCache = { key, value: nearbyEvents(selectedMs, state.settings) };
    const scores = stackingScores({
      natal: chart, transit, dasha: running, nearby: nearbyCache.value, utcOffsetMinutes: state.offsetMinutes, nodeGochara: state.nodeGochara,
    });
    el("panel").innerHTML = renderScores(scores, escapeHtml(transitLabel()), mahas !== null);
  } else if (state.tab === "ashtaka") {
    el("panel").innerHTML = renderAshtakavarga(chart, transit, escapeHtml(transitLabel()));
  } else if (state.tab === "jaimini") {
    el("panel").innerHTML =
      `<div class="duo">` +
      `<div class="duo-col">${renderArudhaTable(arudhas, chart.ascendant.sign)}</div>` +
      `<div class="duo-col">${renderKarakas(karakas, karakamsaSign(grahaLon, state.scheme), state.scheme, grahaSign)}</div>` +
      `</div>`;
    el<HTMLSelectElement>("scheme").addEventListener("change", (event) => {
      state.scheme = (event.target as HTMLSelectElement).value === "8" ? 8 : 7;
      render();
    });
  }
}

// ---- Time machine ----

function stopPlaying(): void {
  if (state.timer !== null) window.clearInterval(state.timer);
  state.timer = null;
}

function setTransitTime(utc: Date): void {
  state.transitUtc = clampTime(utc);
  render();
}

function step(unit: StepUnit, count: number): void {
  const next = stepTime(state.transitUtc, unit, count, state.offsetMinutes);
  // Stop the animation at either end of the supported range.
  if (next.getTime() <= MIN_TIME || next.getTime() >= MAX_TIME) stopPlaying();
  setTransitTime(next);
}

function togglePlay(): void {
  if (state.timer !== null) {
    stopPlaying();
    render();
    return;
  }
  state.timer = window.setInterval(() => step(state.unit, 1), 400);
  render();
}

// ---- Birth form ----

function showMessage(id: "error" | "warning", text: string | null): void {
  const box = el(id);
  box.textContent = text ?? "";
  box.hidden = !text;
}

/** Calculate the chart from the birth form. Returns false (and shows why) when the form is incomplete. */
function calculate(): boolean {
  const fail = (text: string) => { showMessage("error", text); return false; };
  showMessage("error", null);
  showMessage("warning", null);

  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input("date").value);
  const time = /^(\d{2}):(\d{2})(?::(\d{2}))?/.exec(input("time").value);
  const offset = parseUtcOffset(input("offset").value);
  const latitude = Number(input("lat").value);
  const longitude = Number(input("lon").value);
  const correction = Number(input("correction").value || 0);

  if (!date) return fail("Please enter the birth date.");
  if (!time) return fail("Please enter the birth time.");
  if (offset === null) return fail("UTC offset should look like +05:30 or -08:00.");
  if (input("lat").value === "" || !(Math.abs(latitude) <= 66)) {
    return fail("Latitude should be between -66 and 66 degrees (north is +, south is −).");
  }
  if (input("lon").value === "" || !(Math.abs(longitude) <= 180)) {
    return fail("Longitude should be between -180 and 180 degrees (east is +, west is −).");
  }
  if (!Number.isFinite(correction)) return fail("Ayanamsa correction should be a number of arcseconds.");
  const year = Number(date[1]);
  if (year < 1800 || year > 2100) return fail("Please use a year between 1800 and 2100.");

  const local: LocalDateTime = {
    year, month: Number(date[2]), day: Number(date[3]),
    hour: Number(time[1]), minute: Number(time[2]), second: Number(time[3] ?? 0),
    utcOffsetMinutes: offset,
  };
  state.settings = {
    nodeType: el<HTMLSelectElement>("node").value === "true" ? "true" : "mean",
    ayanamsaCorrectionArcsec: correction,
  };
  state.offsetMinutes = offset;

  const utc = localToUtc(local);
  state.birthUtc = utc;
  state.birthPlace = { latitude, longitude };
  state.dashaPath = null;
  state.chart = computeChart(utc, latitude, longitude, state.settings);
  state.name = input("name").value.trim() || "Birth chart";
  const city = findCity(input("place").value);
  const cityMatches = city !== null && Math.abs(city.lat - latitude) < 0.01 && Math.abs(city.lon - longitude) < 0.01;
  state.details =
    `<span><b>Place ${cityMatches ? escapeHtml(city.name) + " · " : ""}${formatCoordinates(latitude, longitude)}</b></span>` +
    `<span>UTC ${escapeHtml(utc.toISOString().slice(0, 19).replace("T", " "))}</span>` +
    `<span>Offset ${formatUtcOffset(offset)}</span>` +
    `<span>Julian Day ${julianDay(utc).toFixed(5)}</span>` +
    `<span>Ayanamsa ${formatDms(state.chart.ayanamsa ?? 0)}</span>` +
    `<span>${state.settings.nodeType === "true" ? "True" : "Mean"} node</span>`;

  const placeName = cityMatches ? city.name : input("place").value.trim();
  const clock = formatLocal(utc.getTime(), offset).slice(-5) + (local.second ? `:${p2(local.second)}` : "");
  state.birthLabel =
    `${formatLocal(utc.getTime(), offset, false)}, ${clock} · ${placeName || formatCoordinates(latitude, longitude)}`;
  state.native = {
    when: `${p2(local.day)}/${p2(local.month)}/${local.year} ${p2(local.hour)}:${p2(local.minute)}${local.second ? `:${p2(local.second)}` : ""}`,
    place: cityMatches ? cityLabel(city) : placeName || formatCoordinates(latitude, longitude),
  };

  showMessage("warning", historicalOffsetWarning(local, latitude, longitude));
  clearEvents();
  clearMuhurtas();
  render();
  return true;
}

function loadSample(): void {
  showMessage("error", null);
  showMessage("warning", null);
  state.chart = chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A);
  state.settings = DEFAULT_SETTINGS;
  state.birthUtc = new Date(FIXTURE_A_MOMENT);
  state.birthPlace = null;
  state.dashaPath = null;
  state.name = "Sample chart (test fixture A)";
  state.birthLabel = "positions typed in from the reference software";
  state.native = { when: "Positions typed in from the reference software (no birth details)", place: "" };
  state.details = `<span>Positions typed in directly from the reference software. For the dasha, the birth moment is worked back from the Moon's degree.</span>`;
  clearEvents();
  clearMuhurtas();
  render();
}

function setDefaults(): void {
  // Start with a birth of "now" at New Delhi so the page shows a chart straight away.
  const now = new Date();
  input("date").value = `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}`;
  input("time").value = `${p2(now.getHours())}:${p2(now.getMinutes())}`;
  input("offset").value = formatUtcOffset(-now.getTimezoneOffset());
  input("place").value = "New Delhi";
  applyPlace();
}

/** When the place typed is in the city list, fill in its latitude, longitude and standard UTC offset. */
function applyPlace(): void {
  const typed = input("place").value.trim();
  const hint = el("place-hint");
  const city = findCity(typed);
  if (city) {
    input("lat").value = String(city.lat);
    input("lon").value = String(city.lon);
    input("offset").value = formatUtcOffset(city.offsetMinutes);
    hint.textContent =
      `${city.name}: ${formatCoordinates(city.lat, city.lon)}, UTC${formatUtcOffset(city.offsetMinutes)} filled in below.` +
      (city.offsetMinutes === 330 ? "" : " This is standard time; change the offset if daylight saving applied.");
    hint.className = "place-hint ok";
  } else if (typed) {
    hint.textContent = "This place is not in the list. Please type its latitude and longitude below.";
    hint.className = "place-hint warn";
  } else {
    hint.textContent = "Pick a city, or type the latitude and longitude below.";
    hint.className = "place-hint";
  }
}

/** Typing coordinates by hand: say plainly which place the chart will use. */
function coordinatesEdited(): void {
  const city = findCity(input("place").value);
  const lat = Number(input("lat").value);
  const lon = Number(input("lon").value);
  if (city && (Math.abs(city.lat - lat) >= 0.01 || Math.abs(city.lon - lon) >= 0.01)) {
    el("place-hint").textContent = `The latitude or longitude no longer matches ${city.name}; the numbers below will be used.`;
    el("place-hint").className = "place-hint warn";
  }
}

/** Light theme by default; the choice of dark is remembered on this computer. */
function wireTheme(): void {
  const button = el("theme");
  const apply = (dark: boolean) => {
    if (dark) document.documentElement.dataset.theme = "dark";
    else delete document.documentElement.dataset.theme;
    button.textContent = dark ? "Light theme" : "Dark theme";
    button.setAttribute("aria-pressed", String(dark));
  };
  let dark = false;
  try {
    dark = localStorage.getItem("vedic-theme") === "dark";
  } catch {
    // Storage can be blocked; the theme then simply starts light.
  }
  apply(dark);
  button.addEventListener("click", () => {
    dark = !dark;
    apply(dark);
    try {
      localStorage.setItem("vedic-theme", dark ? "dark" : "light");
    } catch {
      // Not remembered, but the theme still changes for this visit.
    }
  });
}

function wire(): void {
  wireTheme();

  // Place picker
  el("city-list").innerHTML = PLACE_NAMES.map((name) => `<option value="${escapeHtml(name)}"></option>`).join("");
  input("place").addEventListener("input", applyPlace);
  input("place").addEventListener("change", applyPlace);
  input("lat").addEventListener("input", coordinatesEdited);
  input("lon").addEventListener("input", coordinatesEdited);

  // Time machine
  input("t-date").addEventListener("change", () => {
    const ms = Date.parse(`${input("t-date").value}:00Z`);
    if (Number.isFinite(ms)) setTransitTime(new Date(ms - state.offsetMinutes * 60000));
  });
  el("t-now").addEventListener("click", () => { stopPlaying(); setTransitTime(new Date()); });
  el("t-play").addEventListener("click", togglePlay);
  document.querySelectorAll<HTMLButtonElement>("button[data-step]").forEach((button) => {
    button.addEventListener("click", () => {
      stopPlaying();
      step(button.dataset.unit as StepUnit, Number(button.dataset.step));
    });
  });
  const unitSelect = el<HTMLSelectElement>("t-unit");
  unitSelect.value = state.unit;
  unitSelect.addEventListener("change", () => { state.unit = unitSelect.value as StepUnit; });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (document.querySelector("dialog[open]")) return; // a dialog is open: leave the keys to it
    const target = event.target as HTMLElement | null;
    if (target && /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) return;
    event.preventDefault();
    stopPlaying();
    step(state.unit, event.key === "ArrowLeft" ? -1 : 1);
  });

  // Chart controls: a divisional chart and Natal / Transit buttons for each of the three charts.
  const vargaOptions = VARGAS.map((v) => `<option value="${v.n}">D${v.n} · ${v.name}</option>`).join("");
  state.charts.forEach((c, i) => {
    const select = el<HTMLSelectElement>(`varga-${i + 1}`);
    select.innerHTML = vargaOptions;
    select.value = String(c.varga);
    select.addEventListener("change", () => { c.varga = Number(select.value); render(); });
    for (const part of ["natal", "transit"] as const) {
      el(`c${i + 1}-${part}`).addEventListener("click", () => {
        const other = part === "natal" ? "transit" : "natal";
        if (c[part] && !c[other]) c[other] = true; // switching the last one off turns the other on
        c[part] = !c[part];
        render();
      });
    }
  });
  el("style-north").addEventListener("click", () => { state.style = "north"; render(); });
  el("style-south").addEventListener("click", () => { state.style = "south"; render(); });
  for (const [key, id] of DISPLAY_BUTTONS) {
    el(id).addEventListener("click", () => { state.display[key] = !state.display[key]; render(); });
  }

  // Phone carousel: the pager scrolls to a chart, and swiping updates the pager.
  const grid = el("chart-grid");
  document.querySelectorAll<HTMLButtonElement>(".chart-pager [data-page]").forEach((button) => {
    button.addEventListener("click", () => {
      state.page = Number(button.dataset.page);
      const col = el(`chart-col-${state.page}`);
      grid.scrollTo({ left: col.offsetLeft - (grid.firstElementChild as HTMLElement).offsetLeft, behavior: smooth() });
      updatePager();
    });
  });
  grid.addEventListener("scroll", () => {
    const first = grid.firstElementChild as HTMLElement;
    const step = first.offsetWidth + 12;
    const page = Math.max(0, Math.min(2, Math.round(grid.scrollLeft / step)));
    if (page !== state.page) {
      state.page = page;
      updatePager();
    }
  }, { passive: true });

  // Header sections and the sub-tabs inside them
  for (const tab of TABS) el(`tab-${tab}`).addEventListener("click", () => { state.tab = tab; render(); });
  document.querySelectorAll<HTMLButtonElement>(".main-nav [data-nav]").forEach((button) => {
    button.addEventListener("click", () => {
      const group = button.dataset.nav as GroupId;
      state.tab = lastTab[group] ?? GROUPS[group].tabs[0];
      render();
      // Each section is its own page: start at the top.
      window.scrollTo({ top: 0, behavior: "auto" });
    });
  });

  wireExport();

  // Transit settings
  const orbInput = input("orb");
  orbInput.value = String(state.orb);
  orbInput.addEventListener("change", () => {
    const orb = Number(orbInput.value);
    if (Number.isFinite(orb) && orb > 0 && orb <= 15) state.orb = orb;
    orbInput.value = String(state.orb);
    render();
  });
  const nodeSelect = el<HTMLSelectElement>("node-aspects");
  nodeSelect.innerHTML = Object.entries(NODE_ASPECT_OPTIONS)
    .map(([key, option]) => `<option value="${key}">${option.label}</option>`)
    .join("");
  nodeSelect.value = state.nodeAspects;
  nodeSelect.addEventListener("change", () => { state.nodeAspects = nodeSelect.value as NodeAspectOption; render(); });
  const gocharaSelect = el<HTMLSelectElement>("node-gochara");
  gocharaSelect.innerHTML = Object.entries(NODE_GOCHARA_OPTIONS)
    .map(([key, option]) => `<option value="${key}">${option.label}</option>`)
    .join("");
  gocharaSelect.value = state.nodeGochara;
  gocharaSelect.addEventListener("change", () => { state.nodeGochara = gocharaSelect.value as NodeGocharaOption; render(); });

  // Dasha tab (its contents are redrawn often, so listen on the container)
  el("panel").addEventListener("click", (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>("[data-dasha-path], [data-jump], [data-life-del], [data-area], [data-action], #dasha-follow");
    if (!target) return;
    if (target.dataset.action === "prashna-now") {
      castPrashna();
      return;
    }
    if (target.dataset.area !== undefined) {
      state.area = target.dataset.area as AreaId;
      render();
      return;
    }
    if (target.dataset.lifeDel !== undefined) {
      const kept = lifeEventsFor(state.name).filter((_, i) => i !== Number(target.dataset.lifeDel));
      saveLifeEvents(state.name, kept);
      render();
      return;
    }
    if (target.id === "dasha-follow") {
      state.dashaPath = null;
    } else if (target.dataset.jump !== undefined) {
      stopPlaying();
      state.transitUtc = clampTime(new Date(Number(target.dataset.jump)));
    } else {
      const path = target.dataset.dashaPath ?? "";
      state.dashaPath = path === "" ? [] : path.split(",").map(Number);
    }
    render();
  });
  el("panel").addEventListener("change", (event) => {
    const target = event.target as HTMLSelectElement;
    if (target.id === "year-length") state.yearDays = Number(target.value);
    else if (target.id === "pattern-sensitivity") state.patternSensitivity = Number(target.value);
    else if (target.id === "dasha-system") {
      state.dashaSystem = target.value as DashaSystemId;
      state.dashaPath = null;
    }
    else if (target.id === "kota-paala") state.kotaPaala = target.value as GrahaId | "";
    else return;
    render();
  });

  // Birth form (inside the drawer): close the drawer once a chart has been made.
  el<HTMLFormElement>("birth-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (calculate()) drawer().close();
  });
  el("sample").addEventListener("click", () => { loadSample(); drawer().close(); });
  wireDrawer();
  wirePaste();
}

// ---- Birth details drawer, New chart, Paste details ----

const drawer = () => el<HTMLDialogElement>("birth-drawer");

function openDrawer(note: string | null, focusId = "name"): void {
  const box = el("drawer-note");
  box.textContent = note ?? "";
  box.hidden = !note;
  if (!drawer().open) drawer().showModal();
  input(focusId).focus();
}

function wireDrawer(): void {
  el("drawer-close").addEventListener("click", () => drawer().close());
  // A click on the dimmed backdrop lands on the dialog element itself.
  drawer().addEventListener("click", (event) => { if (event.target === drawer()) drawer().close(); });
  el("nb-edit").addEventListener("click", () => openDrawer(null));
  el("new-chart").addEventListener("click", () => {
    for (const id of ["name", "date", "time", "place", "lat", "lon"]) input(id).value = "";
    input("offset").value = formatUtcOffset(-new Date().getTimezoneOffset());
    applyPlace();
    showMessage("error", null);
    showMessage("warning", null);
    openDrawer("New chart: enter the name, date, time and place, then press Calculate chart. The current chart stays until then.");
  });
}

const paste = () => el<HTMLDialogElement>("paste-dialog");
let pasted: PastedDetails | null = null;

function previewPaste(extraNote = ""): void {
  const text = el<HTMLTextAreaElement>("paste-text").value;
  pasted = text.trim() ? parseBirthDetails(text, PLACE_NAMES) : null;
  const p = pasted;
  const box = el("paste-preview");
  const notes = extraNote ? [extraNote] : [];
  if (!p) {
    box.innerHTML = notes.map((n) => `<p class="place-hint warn">${escapeHtml(n)}</p>`).join("");
    el<HTMLButtonElement>("paste-apply").disabled = true;
    return;
  }
  const dateWords = p.date ? formatLocal(Date.parse(`${p.date}T12:00:00Z`), 0, false) : undefined;
  const place = p.city ?? (p.placeText ? `${p.placeText} (not in the city list)` : undefined);
  const rows: Array<[string, string | undefined]> = [
    ["Name", p.name], ["Date", dateWords], ["Time", p.time], ["Place", place],
    ["Latitude", p.latitude?.toFixed(4)], ["Longitude", p.longitude?.toFixed(4)], ["UTC offset", p.offset],
  ];
  box.innerHTML =
    `<div class="table-wrap"><table class="data-table"><tbody>` +
    rows.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v ? escapeHtml(v) : '<span class="muted">not found</span>'}</td></tr>`).join("") +
    `</tbody></table></div>` +
    [...notes, ...p.notes].map((n) => `<p class="place-hint">${escapeHtml(n)}</p>`).join("");
  const useful = p.date || p.time || p.city || p.placeText || p.latitude !== undefined || p.longitude !== undefined;
  el<HTMLButtonElement>("paste-apply").disabled = !useful;
}

function wirePaste(): void {
  const text = el<HTMLTextAreaElement>("paste-text");
  el("paste-open").addEventListener("click", () => {
    previewPaste();
    paste().showModal();
    text.focus();
  });
  for (const id of ["paste-close", "paste-cancel"]) el(id).addEventListener("click", () => paste().close());
  text.addEventListener("input", () => previewPaste());
  el("paste-clipboard").addEventListener("click", async () => {
    try {
      text.value = await navigator.clipboard.readText();
      previewPaste();
    } catch {
      previewPaste("This browser did not allow reading the clipboard. Click in the box and press Ctrl+V instead.");
    }
  });
  el("paste-apply").addEventListener("click", () => {
    const p = pasted;
    if (!p) return;
    const filled: string[] = [];
    if (p.name) { input("name").value = p.name; filled.push("name"); }
    if (p.date) { input("date").value = p.date; filled.push("date"); }
    if (p.time) { input("time").value = p.time; filled.push("time"); }
    if (p.city || p.placeText) {
      input("place").value = p.city ?? p.placeText!;
      applyPlace();
      filled.push("place");
    }
    if (p.latitude !== undefined) input("lat").value = String(p.latitude);
    if (p.longitude !== undefined) input("lon").value = String(p.longitude);
    if (p.latitude !== undefined || p.longitude !== undefined) { coordinatesEdited(); filled.push("coordinates"); }
    if (p.offset) { input("offset").value = p.offset; filled.push("UTC offset"); }
    const missing = [
      !p.date && "date", !p.time && "time",
      !p.city && (p.latitude === undefined || p.longitude === undefined) && "place or coordinates",
    ].filter(Boolean);
    paste().close();
    openDrawer(
      `Filled from the pasted text: ${filled.join(", ")}.` +
        (missing.length ? ` Still needed: ${missing.join(", ")}.` : "") +
        " Check the details, then press Calculate chart.",
      missing.includes("date") ? "date" : missing.includes("time") ? "time" : "name",
    );
  });
}

// ---- Export the three charts as one image ----

function canShareFiles(): boolean {
  try {
    return !!navigator.canShare?.({ files: [new File(["x"], "x.png", { type: "image/png" })] });
  } catch {
    return false;
  }
}

async function chartImage(): Promise<Blob> {
  const chart = state.chart;
  const anyTransit = state.charts.some((c) => c.transit);
  return chartsToPng({
    title: state.name,
    subtitle: state.birthLabel + (chart?.ayanamsa ? ` · Lahiri ayanamsa ${formatDms(chart.ayanamsa, false)}` : ""),
    footer:
      (anyTransit ? `Transits for ${transitLabel()} (UTC${formatUtcOffset(state.offsetMinutes)}) · ` : "") +
      "Sidereal (Lahiri) · whole-sign houses · KVS Astrology Engine",
    charts: state.charts.map((c, i) => ({
      caption: `${vargaTitle(c.varga)}${c.transit ? (c.natal ? " · natal + transit" : " · transit") : ""}`,
      svg: el(`chart-${i + 1}`).querySelector("svg") as SVGSVGElement,
    })),
  });
}

/** A short message under the native bar (export, save). */
function say(text: string, warn = false): void {
  const status = el("export-status");
  status.textContent = text;
  status.className = `place-hint page-status${warn ? " warn" : " ok"}`;
  status.hidden = false;
  window.setTimeout(() => { status.hidden = true; }, 6000);
}

/** Prashna: a chart for the present moment, at the place in the birth details. */
function castPrashna(): void {
  const now = new Date();
  input("date").value = `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}`;
  input("time").value = `${p2(now.getHours())}:${p2(now.getMinutes())}`;
  input("offset").value = formatUtcOffset(-now.getTimezoneOffset());
  input("name").value = `Prashna ${p2(now.getDate())}/${p2(now.getMonth() + 1)}/${now.getFullYear()} ${p2(now.getHours())}:${p2(now.getMinutes())}`;
  if (calculate()) {
    state.tab = "planets";
    render();
    window.scrollTo({ top: 0, behavior: "auto" });
    say("Cast a chart for this moment at the place in the birth details. Use Edit to change the place.");
  } else {
    openDrawer("The Prashna chart needs a place: enter it, then press Calculate chart.", "place");
  }
}

function wireExport(): void {
  el("share-image").hidden = !canShareFiles();
  el("nb-export").addEventListener("click", () => el("export-image").click());
  el("nb-save").addEventListener("click", () => {
    el("saved-save").click();
    const message = el("saved-status").textContent ?? "";
    say(message, /would not keep|Enter the birth/.test(message));
  });
  el("export-image").addEventListener("click", async () => {
    try {
      const name = fileNameFor(state.name);
      saveBlob(await chartImage(), name);
      say(`Saved the three charts as ${name}.`);
    } catch (error) {
      say(`The image could not be made: ${(error as Error).message}`, true);
    }
  });
  el("share-image").addEventListener("click", async () => {
    try {
      const file = new File([await chartImage()], fileNameFor(state.name), { type: "image/png" });
      await navigator.share({ files: [file], title: state.name });
    } catch (error) {
      if ((error as Error).name !== "AbortError") say(`Sharing did not work: ${(error as Error).message}`, true);
    }
  });
}

wire();
wireDeep(el("interp-deep"));
wireDeep(el("interp-reading"));
el("summary-body").addEventListener("click", (event) => {
  const link = (event.target as HTMLElement).closest<HTMLElement>("[data-goto]");
  if (!link) return;
  state.tab = link.dataset.goto as Tab;
  render();
  el("table-panel").scrollIntoView({ behavior: smooth(), block: "start" });
});
initSavedCharts(() => { if (calculate()) drawer().close(); });
el("life-add").addEventListener("click", () => {
  const date = input("life-date").value;
  const label = input("life-label").value.trim();
  const status = el("life-status");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !label) {
    status.textContent = "Enter both a date and a short label.";
    return;
  }
  const kept = saveLifeEvents(state.name, [...lifeEventsFor(state.name), { date, label }]);
  status.textContent = kept
    ? `Added. Life events are kept in this browser under the chart name "${state.name}".`
    : "Added for this visit only: this browser would not keep it.";
  input("life-label").value = "";
  render();
});
el("print").addEventListener("click", () => window.print());
setDefaults();
calculate();
initMuhurtaPanel(muhurtaDeps);
initEventsPanel({
  context: () =>
    state.chart && {
      natal: state.chart, settings: state.settings, offsetMinutes: state.offsetMinutes, transitUtc: state.transitUtc,
    },
  jumpTo: (utcMs) => { stopPlaying(); setTransitTime(new Date(utcMs)); },
});
