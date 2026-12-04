// The Events tab: date range, checkboxes, background scan, sortable list, jump to event.
// Spec: CLAUDE.md section 6.

import type { Chart, ChartSettings } from "../astro/chart";
import { GRAHAS, type GrahaId } from "../astro/constants";
import {
  DEFAULT_PAIRS, EVENT_TYPES, pairLabel, scanEvents, type AstroEvent, type EventType, type Pair, type ScanRequest,
} from "../astro/events";
import { DAY } from "../astro/search";
import { formatLocal, MAX_TIME, MIN_TIME } from "../astro/time";
import { escapeHtml } from "./panels";
import type { ScanMessage } from "./scan.worker";
import ScanWorker from "./scan.worker?worker&inline";

export interface EventsContext {
  natal: Chart;
  settings: ChartSettings;
  offsetMinutes: number;
  transitUtc: Date;
}

interface Deps {
  context: () => EventsContext | null;
  jumpTo: (utcMs: number) => void;
}

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const input = (id: string) => el<HTMLInputElement>(id);
const TYPE_KEYS = Object.keys(EVENT_TYPES) as EventType[];

let events: AstroEvent[] = [];
let sortKey: "time" | "type" = "time";
let sortAscending = true;
let scannedOffset = 0;
let cancelScan: (() => void) | null = null;

/** Run the scan in a Web Worker; if workers are not available, run it in small slices on the page. */
function runScan(
  request: ScanRequest, onProgress: (fraction: number) => void,
): { result: Promise<AstroEvent[]>; cancel: () => void } {
  let cancelled = false;
  let worker: Worker | null = null;
  let cancel = () => { cancelled = true; };

  const onPage = async (): Promise<AstroEvent[]> => {
    const scan = scanEvents(request);
    let step = scan.next();
    let sliceStart = performance.now();
    while (!step.done) {
      if (cancelled) throw new Error("cancelled");
      if (performance.now() - sliceStart > 30) {
        onProgress(step.value);
        await new Promise((resolve) => setTimeout(resolve, 0));
        sliceStart = performance.now();
      }
      step = scan.next();
    }
    return step.value;
  };

  const result = new Promise<AstroEvent[]>((resolve, reject) => {
    const fallBack = () => {
      worker?.terminate();
      worker = null;
      onPage().then(resolve, reject);
    };
    try {
      worker = new ScanWorker();
    } catch {
      fallBack();
      return;
    }
    cancel = () => {
      cancelled = true;
      worker?.terminate();
      reject(new Error("cancelled"));
    };
    worker.onmessage = (message: MessageEvent<ScanMessage>) => {
      const data = message.data;
      if ("progress" in data) onProgress(data.progress);
      else if ("done" in data) { worker?.terminate(); resolve(data.done); }
      else reject(new Error(data.error));
    };
    worker.onerror = fallBack; // e.g. the browser refused to start the worker
    worker.postMessage(request);
  });

  return { result, cancel: () => cancel() };
}

function renderResults(deps: Deps): void {
  const box = el("ev-results");
  if (events.length === 0) {
    box.innerHTML = "";
    return;
  }
  const sorted = [...events].sort((a, b) => {
    const byType = sortKey === "type" ? EVENT_TYPES[a.type].localeCompare(EVENT_TYPES[b.type]) : 0;
    return (byType || a.time - b.time) * (sortAscending ? 1 : -1);
  });
  const arrow = (key: string) => (sortKey === key ? (sortAscending ? " ▲" : " ▼") : "");
  let rows = "";
  for (const e of sorted) {
    rows +=
      `<tr tabindex="0" data-time="${e.time}"${e.hit ? ' class="hit"' : ""}>` +
      `<td class="ev-date">${formatLocal(e.time, scannedOffset)}</td>` +
      `<td class="small">${EVENT_TYPES[e.type]}</td>` +
      `<td><b>${escapeHtml(e.title)}</b>${e.lines.map((line) => `<br><span class="ev-line">${escapeHtml(line)}</span>`).join("")}</td>` +
      `</tr>`;
  }
  box.innerHTML =
    `<div class="table-wrap"><table class="data-table events-table"><thead><tr>` +
    `<th><button type="button" class="sort" data-sort="time">Date${arrow("time")}</button></th>` +
    `<th><button type="button" class="sort" data-sort="type">Type${arrow("type")}</button></th>` +
    `<th>Event</th></tr></thead><tbody>${rows}</tbody></table></div>`;

  box.querySelectorAll<HTMLButtonElement>("button.sort").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.dataset.sort as "time" | "type";
      if (sortKey === key) sortAscending = !sortAscending;
      else { sortKey = key; sortAscending = true; }
      renderResults(deps);
    });
  });
  box.querySelectorAll<HTMLTableRowElement>("tbody tr").forEach((row) => {
    const jump = () => {
      box.querySelector("tr.current")?.classList.remove("current");
      row.classList.add("current");
      deps.jumpTo(Number(row.dataset.time));
    };
    row.addEventListener("click", jump);
    row.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); jump(); }
    });
  });
}

function setRangeAround(utc: Date, offsetMinutes: number): void {
  const iso = (ms: number) =>
    new Date(Math.min(MAX_TIME, Math.max(MIN_TIME, ms)) + offsetMinutes * 60000).toISOString().slice(0, 10);
  input("ev-from").value = iso(utc.getTime() - 730 * DAY);
  input("ev-to").value = iso(utc.getTime() + 730 * DAY);
}

function busy(isBusy: boolean): void {
  el("ev-scan").hidden = isBusy;
  el("ev-cancel").hidden = !isBusy;
  el("ev-progress").hidden = !isBusy;
}

function startScan(deps: Deps): void {
  const context = deps.context();
  const status = el("ev-status");
  if (!context) return;

  const offsetMs = context.offsetMinutes * 60000;
  const start = Date.parse(`${input("ev-from").value}T00:00:00Z`) - offsetMs;
  const end = Date.parse(`${input("ev-to").value}T23:59:00Z`) - offsetMs;
  const orb = Number(input("ev-orb").value);
  const closeOrb = Number(input("ev-close").value);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return void (status.textContent = "Please enter both dates.");
  if (end <= start) return void (status.textContent = "The end date must be after the start date.");
  if (start < MIN_TIME - DAY || end > MAX_TIME + DAY) return void (status.textContent = "Please keep the range between 1800 and 2100.");
  if (!(orb > 0 && orb <= 30)) return void (status.textContent = "The conjunction orb should be between 0 and 30 degrees.");
  if (!(closeOrb > 0 && closeOrb <= 13)) return void (status.textContent = "The closeness orb should be between 0 and 13 degrees.");

  const types = TYPE_KEYS.filter((type) => input(`ev-type-${type}`).checked);
  if (types.length === 0) return void (status.textContent = "Please tick at least one kind of event.");

  const pairs: Pair[] = DEFAULT_PAIRS.filter((_, i) => input(`ev-pair-${i}`).checked);
  const a = el<HTMLSelectElement>("ev-pair-a").value as GrahaId | "";
  const b = el<HTMLSelectElement>("ev-pair-b").value as GrahaId | "";
  if (a && b && a !== b && !(a === "Rahu" && b === "Ketu") && !(a === "Ketu" && b === "Rahu")) pairs.push([a, b]);

  const request: ScanRequest = {
    start, end, types, pairs,
    includeMoon: input("ev-moon").checked,
    conjunctionOrb: orb,
    closeOrb,
    natal: context.natal,
    settings: context.settings,
    utcOffsetMinutes: context.offsetMinutes,
  };

  busy(true);
  status.textContent = "Scanning…";
  const progress = el<HTMLProgressElement>("ev-progress");
  progress.value = 0;
  const started = performance.now();
  const scan = runScan(request, (fraction) => { progress.value = fraction; });
  cancelScan = scan.cancel;
  scan.result.then(
    (found) => {
      events = found;
      scannedOffset = context.offsetMinutes;
      busy(false);
      const seconds = ((performance.now() - started) / 1000).toFixed(1);
      status.textContent =
        `${found.length} events found in ${seconds} s. Click a row to jump to that date. ` +
        `Highlighted rows touch a natal point.`;
      renderResults(deps);
    },
    (error: Error) => {
      busy(false);
      status.textContent = error.message === "cancelled" ? "Scan cancelled." : `The scan failed: ${error.message}`;
    },
  );
}

/** Build the controls once and wire them up. */
export function initEventsPanel(deps: Deps): void {
  el("ev-types").innerHTML = TYPE_KEYS.map(
    (type) => `<label class="check"><input type="checkbox" id="ev-type-${type}" checked /> ${EVENT_TYPES[type]}</label>`,
  ).join("");
  el("ev-pairs").innerHTML = DEFAULT_PAIRS.map(
    (pair, i) => `<label class="check" title="${pair[0]}–${pair[1]}"><input type="checkbox" id="ev-pair-${i}" checked /> ${pairLabel(pair)}</label>`,
  ).join("");
  const options = `<option value="">—</option>` + GRAHAS.map((id) => `<option value="${id}">${id}</option>`).join("");
  el("ev-pair-a").innerHTML = options;
  el("ev-pair-b").innerHTML = options;

  const context = deps.context();
  setRangeAround(context?.transitUtc ?? new Date(), context?.offsetMinutes ?? 0);

  el("ev-reset").addEventListener("click", () => {
    const now = deps.context();
    if (now) setRangeAround(now.transitUtc, now.offsetMinutes);
  });
  el("ev-scan").addEventListener("click", () => startScan(deps));
  el("ev-cancel").addEventListener("click", () => cancelScan?.());
}

/** Forget old results (called when a different birth chart is loaded). */
export function clearEvents(): void {
  cancelScan?.();
  events = [];
  el("ev-results").innerHTML = "";
  el("ev-status").textContent = "";
}
