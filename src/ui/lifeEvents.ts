// Life events marked on the dasha timeline. Kept in this browser only, per chart name.

const STORAGE_KEY = "vedic-life-events";

export interface LifeEvent {
  /** Calendar date, YYYY-MM-DD. */
  date: string;
  label: string;
}

type Store = Record<string, LifeEvent[]>;
// Events added in this visit are also kept in memory, so they work even when storage is blocked.
const memory: Store = {};

function readStore(): Store {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    return data && typeof data === "object" && !Array.isArray(data) ? (data as Store) : {};
  } catch {
    return {};
  }
}

function clean(list: unknown): LifeEvent[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((e): e is LifeEvent => !!e && typeof e.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && typeof e.label === "string")
    .map((e) => ({ date: e.date, label: e.label.slice(0, 80) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Life events saved for a chart (by the chart's name). */
export function lifeEventsFor(chartName: string): LifeEvent[] {
  if (!(chartName in memory)) memory[chartName] = clean(readStore()[chartName]);
  return memory[chartName];
}

/** Replace the life events of a chart. Returns false when the browser would not keep them. */
export function saveLifeEvents(chartName: string, events: LifeEvent[]): boolean {
  memory[chartName] = clean(events);
  try {
    const store = readStore();
    store[chartName] = memory[chartName];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

/** The moment used for an event: noon on that date in the chart's UTC offset. */
export function lifeEventTime(event: LifeEvent, utcOffsetMinutes: number): number {
  return Date.parse(`${event.date}T12:00:00Z`) - utcOffsetMinutes * 60000;
}
