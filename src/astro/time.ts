// Local time + UTC offset -> UTC -> Julian Day. Spec: CLAUDE.md section 4.1.
// The UTC offset is always entered by the user; daylight saving is never guessed.

export interface LocalDateTime {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second?: number;
  /** Minutes east of UTC, e.g. +05:30 -> 330. */
  utcOffsetMinutes: number;
}

/** Convert local civil time and UTC offset to a UTC instant. */
export function localToUtc(t: LocalDateTime): Date {
  const d = new Date(0);
  d.setUTCFullYear(t.year, t.month - 1, t.day);
  d.setUTCHours(t.hour, t.minute, t.second ?? 0, 0);
  return new Date(d.getTime() - t.utcOffsetMinutes * 60000);
}

/** Julian Day (UT) of a UTC instant. */
export function julianDay(utc: Date): number {
  return utc.getTime() / 86400000 + 2440587.5;
}

/** Parse "+05:30", "-8", "5.5", "+0530" to minutes east of UTC. Returns null if not valid. */
export function parseUtcOffset(text: string): number | null {
  const s = text.trim().replace("−", "-");
  let m = /^([+-]?)(\d{1,2}):?(\d{2})$/.exec(s);
  let minutes: number;
  if (m) {
    if (Number(m[3]) >= 60) return null;
    minutes = Number(m[2]) * 60 + Number(m[3]);
  } else {
    m = /^([+-]?)(\d{1,2}(?:\.\d+)?)$/.exec(s);
    if (!m) return null;
    minutes = Math.round(Number(m[2]) * 60);
  }
  if (minutes > 14 * 60) return null;
  return m[1] === "-" ? -minutes : minutes;
}

export function formatUtcOffset(minutes: number): string {
  const a = Math.abs(minutes);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${minutes < 0 ? "-" : "+"}${p(Math.floor(a / 60))}:${p(a % 60)}`;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "29 Mar 2025 21:40" in the given UTC offset. */
export function formatLocal(utcMs: number, utcOffsetMinutes: number, withTime = true): string {
  const d = new Date(utcMs + utcOffsetMinutes * 60000);
  const p = (n: number) => String(n).padStart(2, "0");
  const date = `${d.getUTCDate()} ${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  return withTime ? `${date} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}` : date;
}

export type StepUnit ="hour" | "day" | "week" | "month" | "year";

export const MIN_TIME = Date.UTC(1800, 0, 1);
export const MAX_TIME = Date.UTC(2100, 11, 31, 23, 59);

/** Keep an instant inside the supported range (1800-2100). */
export function clampTime(utc: Date): Date {
  return new Date(Math.min(MAX_TIME, Math.max(MIN_TIME, utc.getTime())));
}

/**
 * Move an instant by a number of hours, days, weeks, calendar months or calendar years.
 * Months and years keep the same local day and clock time (31 Jan + 1 month = last day of Feb).
 */
export function stepTime(utc: Date, unit: StepUnit, count: number, utcOffsetMinutes: number): Date {
  const HOUR = 3600000;
  if (unit === "hour") return clampTime(new Date(utc.getTime() + count * HOUR));
  if (unit === "day") return clampTime(new Date(utc.getTime() + count * 24 * HOUR));
  if (unit === "week") return clampTime(new Date(utc.getTime() + count * 7 * 24 * HOUR));

  const local = new Date(utc.getTime() + utcOffsetMinutes * 60000);
  const months = local.getUTCFullYear() * 12 + local.getUTCMonth() + count * (unit === "year" ? 12 : 1);
  const year = Math.floor(months / 12);
  const month = months - year * 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const moved = Date.UTC(
    year, month, Math.min(local.getUTCDate(), lastDay),
    local.getUTCHours(), local.getUTCMinutes(), local.getUTCSeconds(),
  );
  return clampTime(new Date(moved - utcOffsetMinutes * 60000));
}

/**
 * Warning text for historical Indian offsets (rough India bounding box).
 * Returns null when no warning applies.
 */
export function historicalOffsetWarning(t: LocalDateTime, latitude: number, longitude: number): string | null {
  const inIndia = latitude >= 6 && latitude <= 37.5 && longitude >= 68 && longitude <= 97.5;
  if (!inIndia) return null;
  const ymd = t.year * 10000 + t.month * 100 + t.day;
  if (ymd >= 19420901 && ymd <= 19451015) {
    return "War-time India (1942–1945) used +06:30. Please check the UTC offset for this birth.";
  }
  if (t.year < 1947) {
    return "Before 1947, Indian cities used different local offsets (for example Bombay, Calcutta and Madras time). Please check the UTC offset.";
  }
  return null;
}
