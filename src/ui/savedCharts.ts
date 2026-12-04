// Saved charts: kept in this browser only (localStorage), with Export / Import as a JSON file.
// Spec: CLAUDE.md section 8. Birth data never leaves the computer unless the user exports it.

const STORAGE_KEY = "vedic-saved-charts";
// The birth-form fields that make up one saved chart.
const FIELDS = ["name", "date", "time", "place", "lat", "lon", "offset", "node", "correction"] as const;

export type SavedChart = Record<(typeof FIELDS)[number], string>;

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const field = (id: string) => el<HTMLInputElement | HTMLSelectElement>(id);

function readStore(): SavedChart[] {
  try {
    return sanitise(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]"));
  } catch {
    return []; // storage blocked or unreadable: start with an empty list
  }
}

function writeStore(list: SavedChart[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** Keep only well-formed entries (used for both storage and imported files). */
export function sanitise(data: unknown): SavedChart[] {
  if (!Array.isArray(data)) return [];
  const out: SavedChart[] = [];
  for (const item of data) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    if (typeof record.name !== "string" || !record.name.trim() || typeof record.date !== "string") continue;
    const chart = {} as SavedChart;
    for (const key of FIELDS) chart[key] = typeof record[key] === "string" ? (record[key] as string).slice(0, 200) : "";
    out.push(chart);
  }
  return out;
}

/** Add or replace by name; returns the new list sorted by name. */
export function upsert(list: SavedChart[], chart: SavedChart): SavedChart[] {
  const rest = list.filter((c) => c.name.toLowerCase() !== chart.name.toLowerCase());
  return [...rest, chart].sort((a, b) => a.name.localeCompare(b.name));
}

/** Wire up the saved-charts controls. `calculate` redraws the chart from the form. */
export function initSavedCharts(calculate: () => void): void {
  let charts = readStore();
  const select = el<HTMLSelectElement>("saved-list");
  const status = el("saved-status");
  const say = (text: string) => { status.textContent = text; };

  const refresh = (selected = "") => {
    select.innerHTML =
      `<option value="">${charts.length ? `Saved charts (${charts.length})` : "No saved charts yet"}</option>` +
      charts.map((c, i) => `<option value="${i}">${c.name.replace(/[&<>"]/g, "")} · ${c.date}</option>`).join("");
    const index = charts.findIndex((c) => c.name === selected);
    select.value = index >= 0 ? String(index) : "";
  };
  const store = (message: string, selected = "") => {
    const kept = writeStore(charts);
    refresh(selected);
    say(kept ? message : `${message} (This browser would not keep it; use Export to save a file.)`);
  };

  el("saved-save").addEventListener("click", () => {
    const chart = {} as SavedChart;
    for (const key of FIELDS) chart[key] = field(key).value;
    chart.name = chart.name.trim() || `Chart ${chart.date} ${chart.time}`;
    if (!chart.date || !chart.time) return say("Enter the birth date and time before saving.");
    field("name").value = chart.name;
    charts = upsert(charts, chart);
    store(`Saved "${chart.name}".`, chart.name);
  });

  el("saved-load").addEventListener("click", () => {
    const chart = charts[Number(select.value)];
    if (select.value === "" || !chart) return say("Pick a saved chart from the list first.");
    for (const key of FIELDS) field(key).value = chart[key];
    el("place-hint").textContent = "";
    calculate();
    say(`Loaded "${chart.name}".`);
  });

  el("saved-delete").addEventListener("click", () => {
    const chart = charts[Number(select.value)];
    if (select.value === "" || !chart) return say("Pick a saved chart from the list first.");
    if (!window.confirm(`Delete the saved chart "${chart.name}"? This cannot be undone.`)) return;
    charts = charts.filter((c) => c !== chart);
    store(`Deleted "${chart.name}".`);
  });

  el("saved-export").addEventListener("click", () => {
    if (charts.length === 0) return say("There are no saved charts to export.");
    const blob = new Blob([JSON.stringify(charts, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "vedic-charts.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    say(`Exported ${charts.length} chart${charts.length === 1 ? "" : "s"} to vedic-charts.json.`);
  });

  const picker = el<HTMLInputElement>("saved-file");
  el("saved-import").addEventListener("click", () => picker.click());
  picker.addEventListener("change", () => {
    const file = picker.files?.[0];
    picker.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => say("That file could not be read.");
    reader.onload = () => {
      let incoming: SavedChart[] = [];
      try {
        incoming = sanitise(JSON.parse(String(reader.result)));
      } catch {
        incoming = [];
      }
      if (incoming.length === 0) return say("No charts were found in that file.");
      for (const chart of incoming) charts = upsert(charts, chart);
      store(`Imported ${incoming.length} chart${incoming.length === 1 ? "" : "s"}. Charts with the same name were replaced.`);
    };
    reader.readAsText(file);
  });

  refresh();
}
