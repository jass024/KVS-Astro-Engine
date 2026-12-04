// "Paste details": read birth details out of free text (an email, a message, another
// program's output). Pure functions, no DOM. Whatever cannot be read is left empty and the
// user fills it in; nothing is guessed beyond the rules written here.

import { parseUtcOffset } from "../astro/time";

export interface PastedDetails {
  name?: string;
  /** YYYY-MM-DD */
  date?: string;
  /** HH:MM or HH:MM:SS, 24-hour */
  time?: string;
  /** A city from the built-in list, when one is named in the text. */
  city?: string;
  /** A place named after "Place:" / "POB:" that is not in the city list. */
  placeText?: string;
  latitude?: number;
  longitude?: number;
  /** "+05:30" */
  offset?: string;
  /** Plain notes on how things were read (shown to the user). */
  notes: string[];
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};
const MONTH_WORD = "(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\\.?";
const p2 = (n: number) => String(n).padStart(2, "0");

function validDate(y: number, m: number, d: number): string | null {
  if (y < 1800 || y > 2100 || m < 1 || m > 12 || d < 1) return null;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return d <= last ? `${y}-${p2(m)}-${p2(d)}` : null;
}

/** Find the date; returns it with the matched text so that it can be removed before reading the time. */
function readDate(text: string, notes: string[]): { date: string; match: string } | null {
  let m = /\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/.exec(text);
  if (m) {
    const date = validDate(+m[1], +m[2], +m[3]);
    if (date) return { date, match: m[0] };
  }
  m = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s\\-./,]+${MONTH_WORD}[\\s\\-./,]+(\\d{4})\\b`, "i").exec(text);
  if (m) {
    const date = validDate(+m[3], MONTHS[m[2].toLowerCase().slice(0, 3)], +m[1]);
    if (date) return { date, match: m[0] };
  }
  m = new RegExp(`\\b${MONTH_WORD}[\\s.]+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, "i").exec(text);
  if (m) {
    const date = validDate(+m[3], MONTHS[m[1].toLowerCase().slice(0, 3)], +m[2]);
    if (date) return { date, match: m[0] };
  }
  m = /\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\b/.exec(text);
  if (m) {
    const a = +m[1];
    const b = +m[2];
    if (b > 12 && a <= 12) {
      const date = validDate(+m[3], a, b);
      if (date) {
        notes.push(`The date ${m[0]} was read as month/day/year, because ${b} cannot be a month.`);
        return { date, match: m[0] };
      }
    }
    const date = validDate(+m[3], b, a);
    if (date) {
      if (a <= 12 && b <= 12 && a !== b) notes.push(`The date ${m[0]} was read as day/month/year (Indian style). Check it.`);
      return { date, match: m[0] };
    }
  }
  return null;
}

function readTime(text: string): string | null {
  const ampm = (h: number, suffix: string | undefined) => {
    if (!suffix) return h;
    const pm = /^p/i.test(suffix);
    if (h < 1 || h > 12) return -1;
    return pm ? (h % 12) + 12 : h % 12;
  };
  const build = (h: number, min: number, s: string | undefined) =>
    h >= 0 && h < 24 && min < 60 && (!s || +s < 60) ? `${p2(h)}:${p2(min)}${s ? `:${p2(+s)}` : ""}` : null;

  // Colon times anywhere: 22:06, 10:06 pm, 22:06:30.
  const colon = /\b(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?/gi;
  for (const m of text.matchAll(colon)) {
    const t = build(ampm(+m[1], m[4]), +m[2], m[3]);
    if (t) return t;
  }
  // Dot or "h" times only with am/pm or after the word "time": 10.06 pm, Time: 22.06, 22h06.
  const dotted = /(\btime\b[^0-9\n]{0,12})?\b(\d{1,2})[.h](\d{2})\s*(a\.?\s?m\.?|p\.?\s?m\.?)?/gi;
  for (const m of text.matchAll(dotted)) {
    if (!m[1] && !m[4]) continue;
    const t = build(ampm(+m[2], m[4]), +m[3], undefined);
    if (t) return t;
  }
  return null;
}

function readOffset(text: string): string | null {
  const m = /\b(?:UTC|GMT)\s*([+\-−]\s*\d{1,2}(?:[:.]?\d{1,2})?)/i.exec(text);
  if (m) {
    const minutes = parseUtcOffset(m[1].replace(/\s/g, "").replace(".", m[1].includes(":") ? ":" : "."));
    if (minutes !== null) return formatOffset(minutes);
  }
  if (/\bIST\b/.test(text)) return "+05:30";
  const z = /(?:zone|offset|tz)\s*[:=]?\s*([+\-−]\d{1,2}(?::?\d{2})?)/i.exec(text);
  if (z) {
    const minutes = parseUtcOffset(z[1]);
    if (minutes !== null) return formatOffset(minutes);
  }
  return null;
}

function formatOffset(minutes: number): string {
  const a = Math.abs(minutes);
  return `${minutes < 0 ? "-" : "+"}${p2(Math.floor(a / 60))}:${p2(a % 60)}`;
}

function readCoordinates(text: string): { latitude?: number; longitude?: number } {
  const out: { latitude?: number; longitude?: number } = {};
  const put = (value: number, hemisphere: string) => {
    const h = hemisphere.toUpperCase();
    if (h === "N" || h === "S") {
      if (out.latitude === undefined && value <= 90) out.latitude = h === "S" ? -value : value;
    } else if (out.longitude === undefined && value <= 180) {
      out.longitude = h === "W" ? -value : value;
    }
  };
  // 28°01'N, 73°22'30"E, 28 01 N
  for (const m of text.matchAll(/(\d{1,3})\s*[°º]\s*(\d{1,2}(?:\.\d+)?)?\s*['′]?\s*(\d{1,2}(?:\.\d+)?)?\s*["″]?\s*([NSEW])\b/gi)) {
    put(+m[1] + (m[2] ? +m[2] / 60 : 0) + (m[3] ? +m[3] / 3600 : 0), m[4]);
  }
  // 28N01, 73E22 (atlas style)
  for (const m of text.matchAll(/\b(\d{1,3})\s*([NSEW])\s*(\d{1,2})\b/gi)) put(+m[1] + +m[3] / 60, m[2]);
  // 28.0167 N, 73.375 E
  for (const m of text.matchAll(/\b(\d{1,3}\.\d+)\s*°?\s*([NSEW])\b/gi)) put(+m[1], m[2]);
  // Latitude: 28.0167, Longitude: 73.375
  const lat = /\blat(?:itude)?\.?\s*[:=]?\s*(-?\d{1,2}(?:\.\d+)?)(?!\s*°?\s*[NS]\b)/i.exec(text);
  if (lat && out.latitude === undefined) out.latitude = +lat[1];
  const lon = /\b(?:lon|long|longitude)\.?\s*[:=]?\s*(-?\d{1,3}(?:\.\d+)?)(?!\s*°?\s*[EW]\b)/i.exec(text);
  if (lon && out.longitude === undefined) out.longitude = +lon[1];
  return out;
}

/** Read birth details from free text. `cityNames` is the built-in city list. */
export function parseBirthDetails(text: string, cityNames: readonly string[]): PastedDetails {
  const notes: string[] = [];
  const clean = text.replace(/[‐-―]/g, "-").replace(/\r/g, "");
  const out: PastedDetails = { notes };

  const name = /\bname\s*[:\-]\s*([^\n,;]+)/i.exec(clean);
  if (name) out.name = name[1].trim().slice(0, 60);

  const date = readDate(clean, notes);
  let rest = clean;
  if (date) {
    out.date = date.date;
    rest = rest.replace(date.match, " ");
  }

  const offset = readOffset(rest);
  if (offset) out.offset = offset;
  // Remove "UTC+05:30" style text so that its digits are not read as a time.
  rest = rest.replace(/\b(?:UTC|GMT)\s*[+\-−]\s*\d{1,2}(?:[:.]?\d{1,2})?/gi, " ");

  const coordinates = readCoordinates(rest);
  Object.assign(out, coordinates);
  // Remove coordinates before reading the time, for the same reason.
  rest = rest
    .replace(/(\d{1,3})\s*[°º][^NSEWnsew\n]{0,14}[NSEW]\b/gi, " ")
    .replace(/\b(?:lat|lon|long|latitude|longitude)\.?\s*[:=]?\s*-?\d+(?:\.\d+)?/gi, " ");

  const time = readTime(rest);
  if (time) out.time = time;

  // Place: the longest city name from the list that appears in the place phrase ("Place: …",
  // "born in …") if there is one, otherwise anywhere in the text. With thousands of towns in the
  // list, names shorter than four letters are only accepted inside a place phrase. Commas are
  // ignored, so "Mau Uttar Pradesh" finds "Mau, Uttar Pradesh".
  const placePhrase = /\b(?:place(?: of birth)?|birth ?place|pob|born (?:in|at))\s*[:\-]?\s*([^\n;]+)/i.exec(clean);
  const flat = (s: string) => s.toLowerCase().replace(/\s*,\s*/g, " ").replace(/\s+/g, " ");
  const findIn = (text: string, minLength: number) => {
    const lower = flat(text);
    return cityNames
      .filter((c) => c.length >= minLength && lower.includes(flat(c)))
      .filter((c) => new RegExp(`(^|[^a-z])${flat(c).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`).test(lower))
      .sort((a, b) => b.length - a.length)[0];
  };
  const found = (placePhrase && findIn(placePhrase[1], 1)) || findIn(clean, 4);
  if (found) out.city = found;
  else if (placePhrase) out.placeText = placePhrase[1].split(",")[0].trim().slice(0, 60);

  if (out.city && out.latitude !== undefined && out.longitude !== undefined) {
    notes.push("Both a city and coordinates were found; the coordinates in the text are used.");
  }
  return out;
}
