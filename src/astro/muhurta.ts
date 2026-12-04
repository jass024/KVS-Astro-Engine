// Muhurta finder for general auspicious work, judged against a birth chart.
//
// A moment is REJECTED when any blocking rule applies, and the remaining windows are
// listed with the points in their favour. Nothing is hidden: every rule is in the tables
// below and every window says why it passed.
//
// Sources: the panchang rules are the standard ones of muhurta practice (Muhurta Chintamani
// and general panchang usage, as commonly taught). They are for general auspicious work;
// marriage, travel, house-entry and other purposes have extra rules that are NOT applied here.
// STATUS: not compared with any published panchang or muhurta software.

import { MakeTime } from "astronomy-engine";
import { norm360, signIndex } from "./angles";
import { ascendantSidereal } from "./ascendant";
import { computeTransit, type Chart, type ChartSettings } from "./chart";
import { GRAHAS, gocharaGoodHouses, SIGNS, TARA_NAMES, type GrahaId, type NodeGocharaOption } from "./constants";
import type { DashaPeriod } from "./dasha";
import { gochara, taraBala } from "./gochara";
import { dayFrame, panchangAt, WEEKDAYS, type DayFrame, type Panchang } from "./panchang";

const MINUTE = 60000;
const DAY_MS = 86400000;

// ---- Rule tables ----

/** Rikta tithis (4th, 9th, 14th of either fortnight) and Amavasya are avoided. */
export const BLOCKED_TITHIS = [4, 9, 14, 19, 24, 29, 30];
/** Purna tithis (5th, 10th, 15th) are counted in favour. */
export const PURNA_TITHIS = [5, 10, 15, 20, 25];
/** The nine yogas avoided for auspicious work. */
export const BLOCKED_YOGAS = ["Vishkambha", "Atiganda", "Shula", "Ganda", "Vyaghata", "Vajra", "Vyatipata", "Parigha", "Vaidhriti"];
/** Vishti (Bhadra) karana is avoided. */
export const BLOCKED_KARANAS = ["Vishti"];

/** Nature of each nakshatra (index 0 = Ashwini). Fierce and sharp stars are avoided. */
export const NAKSHATRA_NATURE: readonly string[] = [
  "light", "fierce", "mixed", "fixed", "soft", "sharp", "movable", "light", "sharp",
  "fierce", "fierce", "fixed", "light", "soft", "movable", "mixed", "soft", "sharp",
  "sharp", "fierce", "fixed", "movable", "movable", "movable", "fierce", "fixed", "soft",
];
export const BLOCKED_NATURES = ["fierce", "sharp"];

/** Tara Bala counted from the birth star: these are avoided ... */
export const BLOCKED_TARAS = [3, 5, 7]; // Vipat, Pratyak, Naidhana
/** ... and these are counted in favour (Janma, the 1st, is neither). */
export const GOOD_TARAS = [2, 4, 6, 8, 9];
/** Chandra Bala: the transit Moon's sign counted from the natal Moon's sign. */
export const BLOCKED_MOON_HOUSES = [4, 8, 12];
export const GOOD_MOON_HOUSES = [1, 3, 6, 7, 10, 11];
/** Weekdays of the natural benefics (Monday, Wednesday, Thursday, Friday). */
export const GOOD_WEEKDAYS = [1, 3, 4, 5];

const NATURAL_MALEFICS: GrahaId[] = ["Sun", "Mars", "Saturn", "Rahu", "Ketu"];
const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

export interface MuhurtaContext {
  natal: Chart;
  settings: ChartSettings;
  latitude: number;
  longitude: number;
  /** Rahu and Ketu's good transit houses (setting); default "samhita". */
  nodeGochara?: NodeGocharaOption;
}

export interface Judgement {
  panchang: Panchang;
  lagnaSign: number;
  weekday: number;
  /** Reasons the moment is rejected (empty = it passes). */
  blocks: string[];
  /** Points in its favour. */
  pluses: string[];
}

/** Positions of the slow planets for a day (they barely move within it), plus the dasha note. */
interface DayData {
  frame: DayFrame;
  signs: Record<GrahaId, number>;
  dashaPlus: string | null;
  dashaNote: string;
}

function dayData(ctx: MuhurtaContext, frame: DayFrame, running: DashaPeriod[]): DayData {
  const noon = (frame.sunrise + frame.sunset) / 2;
  const transit = computeTransit(new Date(noon), ctx.natal.ascendant.lon, ctx.settings);
  const signs = {} as Record<GrahaId, number>;
  for (const g of transit.grahas) signs[g.id] = g.sign;

  // Dasha: how the Antardasha lord (or the Mahadasha lord) is transiting from the natal Moon.
  let dashaPlus: string | null = null;
  let dashaNote = "";
  const lord = running[1]?.lord ?? running[0]?.lord;
  if (lord) {
    const moonSign = ctx.natal.grahas.find((g) => g.id === "Moon")!.sign;
    const fromMoon = {} as Record<GrahaId, number>;
    for (const id of GRAHAS) fromMoon[id] = ((signs[id] - moonSign + 12) % 12) + 1;
    const result = gochara(lord, fromMoon, ctx.nodeGochara);
    const level = running[1] ? "Antardasha" : "Mahadasha";
    const good = result.good && result.blockedBy.length === 0;
    dashaNote = `${level} lord ${lord} transits the ${ordinal(fromMoon[lord])} from the natal Moon` +
      (gocharaGoodHouses(lord, ctx.nodeGochara).includes(fromMoon[lord]) ? (good ? " (a good house)" : " (a good house, but blocked by vedha)") : " (not a good house)");
    if (good) dashaPlus = dashaNote;
  }
  return { frame, signs, dashaPlus, dashaNote };
}

/** Judge one instant of a day. */
function judge(ctx: MuhurtaContext, day: DayData, ms: number): Judgement {
  const { natal } = ctx;
  const p = panchangAt(ms, ctx.settings);
  const blocks: string[] = [];
  const pluses: string[] = [];
  const natalMoon = natal.grahas.find((g) => g.id === "Moon")!;
  const { frame } = day;

  // -- Panchang --
  if (BLOCKED_TITHIS.includes(p.tithi)) blocks.push(`Tithi ${p.paksha} ${p.tithiName} is ${p.tithi === 30 ? "Amavasya" : "a Rikta tithi"}`);
  else if (PURNA_TITHIS.includes(p.tithi)) pluses.push(`${p.paksha} ${p.tithiName} is a Purna tithi`);
  if (BLOCKED_YOGAS.includes(p.yogaName)) blocks.push(`Yoga ${p.yogaName} is avoided`);
  if (BLOCKED_KARANAS.includes(p.karanaName)) blocks.push(`Karana Vishti (Bhadra) is avoided`);
  const nature = NAKSHATRA_NATURE[p.nakshatra];
  if (BLOCKED_NATURES.includes(nature)) blocks.push(`${p.nakshatraName} is a ${nature} nakshatra`);
  else if (nature !== "mixed") pluses.push(`${p.nakshatraName} is a ${nature} nakshatra`);
  if (GOOD_WEEKDAYS.includes(frame.weekday)) pluses.push(`${WEEKDAYS[frame.weekday]} is a benefic's weekday`);
  if (p.waxing) pluses.push("The Moon is waxing");

  // -- Parts of the day --
  const within = ([from, to]: [number, number]) => ms >= from && ms < to;
  if (within(frame.rahuKala)) blocks.push("Rahu Kala");
  if (within(frame.yamaganda)) blocks.push("Yamaganda");
  if (within(frame.abhijit) && frame.weekday !== 3) pluses.push("Abhijit muhurta (around midday)");

  // -- Against the birth chart --
  const tara = taraBala(natalMoon.nakshatra.index, p.nakshatra);
  if (BLOCKED_TARAS.includes(tara.tara)) blocks.push(`Tara Bala: ${tara.name} (${ordinal(tara.count)} from the birth star)`);
  else if (GOOD_TARAS.includes(tara.tara)) pluses.push(`Tara Bala: ${TARA_NAMES[tara.tara - 1]} from the birth star`);
  const moonHouse = ((p.moonSign - natalMoon.sign + 12) % 12) + 1;
  if (BLOCKED_MOON_HOUSES.includes(moonHouse)) blocks.push(`Chandra Bala: the Moon is in the ${ordinal(moonHouse)} from the natal Moon`);
  else if (GOOD_MOON_HOUSES.includes(moonHouse)) pluses.push(`Chandra Bala: the Moon is in the ${ordinal(moonHouse)} from the natal Moon`);

  // -- The rising sign of the moment --
  const lagnaSign = signIndex(ascendantSidereal(MakeTime(new Date(ms)), ctx.latitude, ctx.longitude, ctx.settings.ayanamsaCorrectionArcsec));
  const houseOf = (sign: number) => ((sign - lagnaSign + 12) % 12) + 1;
  const signs = { ...day.signs, Sun: signIndex(p.sunLon), Moon: p.moonSign };
  const isBenefic = (id: GrahaId) => id === "Jupiter" || id === "Venus" || id === "Mercury" || (id === "Moon" && p.waxing);
  for (const id of GRAHAS) {
    const h = houseOf(signs[id]);
    if (h === 8) blocks.push(`${id} is in the 8th from the rising sign`);
    else if (h === 1 && NATURAL_MALEFICS.includes(id)) blocks.push(`${id}, a malefic, is in the rising sign`);
    else if (isBenefic(id) && [1, 4, 5, 7, 9, 10].includes(h)) pluses.push(`${id} is in the ${ordinal(h)} from the rising sign (kendra or trikona)`);
    else if (NATURAL_MALEFICS.includes(id) && [3, 6, 11].includes(h)) pluses.push(`${id} is in the ${ordinal(h)} from the rising sign (an upachaya)`);
  }
  if (lagnaSign === (natal.ascendant.sign + 7) % 12) blocks.push(`${SIGNS[lagnaSign]} rising is the 8th sign from the natal Lagna`);
  if (lagnaSign === (natalMoon.sign + 7) % 12) blocks.push(`${SIGNS[lagnaSign]} rising is the 8th sign from the natal Moon`);

  // -- Dasha --
  if (day.dashaPlus) pluses.push(day.dashaPlus);

  return { panchang: p, lagnaSign, weekday: frame.weekday, blocks, pluses };
}

/** Local clock noon of the day that contains an instant, as a UTC instant. */
function localNoon(utcMs: number, utcOffsetMinutes: number): number {
  const local = utcMs + utcOffsetMinutes * MINUTE;
  return Math.floor(local / DAY_MS) * DAY_MS + DAY_MS / 2 - utcOffsetMinutes * MINUTE;
}

export interface MomentReport extends Judgement {
  frame: DayFrame | null;
  dashaNote: string;
  /** False when the instant is at night: the rules here are applied to daytime only. */
  daytime: boolean;
}

/** Full report for one instant (used for "the selected moment"). */
export function judgeMoment(
  ctx: MuhurtaContext, utcMs: number, utcOffsetMinutes: number, running: DashaPeriod[],
): MomentReport | null {
  let frame = dayFrame(localNoon(utcMs, utcOffsetMinutes), ctx.latitude, ctx.longitude);
  if (!frame) return null;
  // Before sunrise the Vedic day is still the previous one.
  if (utcMs < frame.sunrise) frame = dayFrame(localNoon(utcMs, utcOffsetMinutes) - DAY_MS, ctx.latitude, ctx.longitude) ?? frame;
  const day = dayData(ctx, frame, running);
  return { ...judge(ctx, day, utcMs), frame, dashaNote: day.dashaNote, daytime: utcMs >= frame.sunrise && utcMs < frame.sunset };
}

export interface MuhurtaWindow {
  start: number;
  end: number;
  weekday: number;
  /** Rising signs during the window. */
  lagnaSigns: number[];
  panchang: Panchang;
  pluses: string[];
}

export interface MuhurtaRequest extends MuhurtaContext {
  startMs: number;
  days: number;
  utcOffsetMinutes: number;
  /** Dasha periods running at a given instant (Mahadasha first), or none. */
  runningAt: (utcMs: number) => DashaPeriod[];
  /** Step between the instants tested, in minutes. */
  stepMinutes?: number;
  /** Windows shorter than this are dropped. */
  minMinutes?: number;
}

/** Search the daytime of the coming days for windows in which no blocking rule applies. */
export function findMuhurtas(req: MuhurtaRequest): MuhurtaWindow[] {
  const step = (req.stepMinutes ?? 10) * MINUTE;
  const min = (req.minMinutes ?? 30) * MINUTE;
  const windows: MuhurtaWindow[] = [];
  const firstNoon = localNoon(req.startMs, req.utcOffsetMinutes);

  for (let d = 0; d < req.days; d++) {
    const frame = dayFrame(firstNoon + d * DAY_MS, req.latitude, req.longitude);
    if (!frame) continue;
    const day = dayData(req, frame, req.runningAt((frame.sunrise + frame.sunset) / 2));
    let open: { start: number; last: number; first: Judgement; lagnas: Set<number>; pluses: Set<string> } | null = null;
    /** Does this instant pass every blocking rule, with the given rising sign? */
    const passes = (ms: number, lagna: number) => {
      const j = judge(req, day, ms);
      return j.blocks.length === 0 && j.lagnaSign === lagna;
    };
    /** Narrow an edge to the minute: `good` passes, `bad` does not. Returns the last passing minute edge. */
    const edge = (good: number, bad: number, lagna: number) => {
      while (Math.abs(bad - good) > MINUTE) {
        const mid = (good + bad) / 2;
        if (passes(mid, lagna)) good = mid;
        else bad = mid;
      }
      return good;
    };
    const close = () => {
      if (open) {
        const lagna = [...open.lagnas][0];
        const earliest = Math.max(frame.sunrise, req.startMs, open.start - step);
        const start = earliest < open.start && !passes(earliest, lagna) ? Math.ceil(edge(open.start, earliest, lagna) / MINUTE) * MINUTE : Math.min(open.start, Math.max(earliest, open.start - step));
        const latest = Math.min(frame.sunset, open.last + step);
        const end = passes(latest - 1000, lagna) ? latest : Math.floor(edge(open.last, latest, lagna) / MINUTE) * MINUTE;
        if (end - start >= min) {
          windows.push({
            start, end, weekday: frame.weekday,
            lagnaSigns: [lagna], panchang: open.first.panchang, pluses: [...open.pluses],
          });
        }
      }
      open = null;
    };
    for (let ms = Math.ceil(frame.sunrise / step) * step; ms < frame.sunset; ms += step) {
      if (ms < req.startMs) continue;
      const j = judge(req, day, ms);
      if (j.blocks.length) {
        close();
        continue;
      }
      // A window keeps one rising sign, so its points in favour stay the same throughout.
      if (open && !open.lagnas.has(j.lagnaSign)) close();
      if (!open) open = { start: ms, last: ms, first: j, lagnas: new Set([j.lagnaSign]), pluses: new Set(j.pluses) };
      else {
        open.last = ms;
        // Keep only the points that hold for the whole window.
        for (const plus of [...open.pluses]) if (!j.pluses.includes(plus)) open.pluses.delete(plus);
      }
    }
    close();
  }
  return windows;
}

/** Moon's distance from the Sun at an instant, 0-360 (used in tests). */
export function elongationAt(utcMs: number, settings: ChartSettings): number {
  const p = panchangAt(utcMs, settings);
  return norm360(p.moonLon - p.sunLon);
}
