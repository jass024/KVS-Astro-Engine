// Event scanner: ingress, nakshatra change, stations, combustion, conjunctions,
// eclipses, returns and natal hits. Spec: CLAUDE.md section 6.

import {
  MakeTime, NextGlobalSolarEclipse, NextLunarEclipse, SearchGlobalSolarEclipse, SearchLunarEclipse,
} from "astronomy-engine";
import { degInSign, diff180, formatDms, norm360, signIndex } from "./angles";
import { ashtakavarga, AV_PLANETS, type AvPlanet } from "./ashtakavarga";
import { houseFrom, isCombust, type Chart, type ChartSettings } from "./chart";
import { GRAHA_ABBR, NAKSHATRAS, SIGNS, SIGN_LORD, SPECIAL_TARAS, type GrahaId } from "./constants";
import { taraBala } from "./gochara";
import { nakshatraOf } from "./nakshatra";
import { rahuSidereal } from "./nodes";
import { longitudeSpeed, siderealLongitude, type PlanetId } from "./positions";
import { DAY, HOUR, findStateChanges, truePeriods, type Change } from "./search";
import { formatLocal } from "./time";

export const EVENT_TYPES = {
  ingress: "Sign ingress",
  nakshatra: "Nakshatra ingress",
  retrograde: "Retrograde periods",
  combustion: "Combustion periods",
  conjunction: "Conjunctions",
  eclipse: "Eclipses",
  return: "Returns",
  natalHit: "Natal hits",
} as const;
export type EventType = keyof typeof EVENT_TYPES;

export interface AstroEvent {
  type: EventType;
  /** UTC milliseconds of the event (or the start of a period). */
  time: number;
  /** End of the period, for retrograde / combustion / conjunction-in-orb. */
  end?: number;
  title: string;
  /** Extra lines of detail, already formatted as plain text. */
  lines: string[];
  /** True when the event touches a natal point (shown highlighted). */
  hit?: boolean;
}

export type Pair = readonly [GrahaId, GrahaId];

export const DEFAULT_PAIRS: readonly Pair[] = [
  ["Saturn", "Rahu"], ["Saturn", "Ketu"], ["Jupiter", "Saturn"], ["Jupiter", "Rahu"],
  ["Jupiter", "Ketu"], ["Mars", "Saturn"], ["Mars", "Rahu"], ["Mars", "Ketu"],
];

export interface ScanRequest {
  start: number; // UTC ms
  end: number; // UTC ms
  types: EventType[];
  /** The Moon changes sign every 2¼ days, so it is left out unless asked for. */
  includeMoon: boolean;
  pairs: Pair[];
  /** Orb in degrees for the "within orb" period of a conjunction. */
  conjunctionOrb: number;
  /** Orb in degrees for "close to a natal planet" in the nakshatra events (default 1). */
  closeOrb?: number;
  natal: Chart;
  settings: ChartSettings;
  /** UTC offset used for the dates written inside the detail lines. */
  utcOffsetMinutes: number;
}

// Sampling step for each body (spec section 6).
const STEP: Record<GrahaId, number> = {
  Moon: 2 * HOUR,
  Sun: DAY, Mercury: DAY, Venus: DAY, Mars: DAY,
  Jupiter: 3 * DAY, Saturn: 3 * DAY, Rahu: 3 * DAY, Ketu: 3 * DAY,
};

const ECLIPSE_HIT_ORB = 3;
export const DEFAULT_CLOSE_ORB = 1;
const ordinal = (n: number) => {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const end = teen ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th";
  return `${n}${end}`;
};

type Gen<T> = Generator<void, T>;

/** Everything a scan needs, bound to one request. */
function context(req: ScanRequest) {
  const { settings, natal } = req;
  const correction = settings.ayanamsaCorrectionArcsec;
  const natalMoon = natal.grahas.find((g) => g.id === "Moon")!;
  const natalOf = (id: GrahaId) => natal.grahas.find((g) => g.id === id)!;

  const lon = (id: GrahaId, ms: number): number => {
    const time = MakeTime(new Date(ms));
    if (id === "Rahu") return rahuSidereal(time, settings.nodeType, correction);
    if (id === "Ketu") return norm360(rahuSidereal(time, settings.nodeType, correction) + 180);
    return siderealLongitude(id, time, correction);
  };
  const retro = (id: GrahaId, ms: number): boolean => {
    if (id === "Rahu" || id === "Ketu") return true;
    return longitudeSpeed(id as PlanetId, MakeTime(new Date(ms))) < 0;
  };
  const when = (ms: number) => formatLocal(ms, req.utcOffsetMinutes);
  const place = (longitude: number) => `${formatDms(degInSign(longitude), false)} ${SIGNS[signIndex(longitude)]}`;
  const placeStar = (longitude: number) => `${place(longitude)}, ${nakshatraOf(longitude).name}`;
  const houses = (sign: number) =>
    `${ordinal(houseFrom(sign, natal.ascendant.sign))} house from Lagna, ${ordinal(houseFrom(sign, natalMoon.sign))} from Moon`;
  const lordships = (id: GrahaId): number[] => {
    const out: number[] = [];
    for (let h = 1; h <= 12; h++) if (SIGN_LORD[(natal.ascendant.sign + h - 1) % 12] === id) out.push(h);
    return out;
  };
  const av = ashtakavarga((id) => natalOf(id).sign, natal.ascendant.sign);
  /** "SAV 29; Saturn's own BAV 2" for the planets given, in one sign. */
  const ashtaka = (sign: number, ids: GrahaId[]) => {
    const own = ids
      .filter((id) => (AV_PLANETS as readonly string[]).includes(id))
      .map((id) => `${id} has ${av.bav[id as AvPlanet][sign]} in its own BAV`);
    return [`SAV ${av.sav[sign]}`, ...own].join("; ");
  };
  return { req, natal, natalMoon, natalOf, lon, retro, when, place, placeStar, houses, lordships, ashtaka };
}
type Ctx = ReturnType<typeof context>;

const inRange = (req: ScanRequest, ms: number) => ms >= req.start && ms <= req.end;
const overlaps = (req: ScanRequest, a: number, b: number) => b >= req.start && a <= req.end;

// ---- Helpers shared by the ingress events ----

// Longest time (days) a body can stay in one sign; the search looks this far past the
// end of the range so that every entry can also report when the body leaves.
const MAX_STAY: Record<GrahaId, number> = {
  Moon: 4, Sun: 40, Mercury: 90, Venus: 160, Mars: 260, Jupiter: 520, Saturn: 1150, Rahu: 620, Ketu: 620,
};

/** "3.5 hours", "6.2 days" or "143 days". */
export function formatDuration(ms: number): string {
  const days = ms / DAY;
  if (days < 2) return `${(days * 24).toFixed(1)} hours`;
  if (days < 10) return `${days.toFixed(1)} days`;
  return `${Math.round(days)} days`;
}

/**
 * How close a transiting body comes to a natal degree while it stays in a nakshatra:
 * the period(s) within the closeness orb and the exact date(s).
 */
function* closeness(ctx: Ctx, id: GrahaId, natalName: string, target: number, from: number, to: number): Gen<string[]> {
  const orb = ctx.req.closeOrb ?? DEFAULT_CLOSE_ORB;
  const gap = (ms: number) => diff180(ctx.lon(id, ms), target);
  const pad = Math.min(to - from, MAX_STAY[id] * DAY);
  const near = truePeriods(yield* findStateChanges((ms) => Math.abs(gap(ms)) <= orb, from - pad, to + pad, STEP[id]))
    .filter((period) => period.end >= from && period.start <= to);
  const side = (ms: number) => {
    const d = gap(ms);
    return Math.abs(d) > 90 ? 0 : d >= 0 ? 1 : -1;
  };
  const exact = (yield* findStateChanges(side, from, to, STEP[id])).filter((c) => c.from !== 0 && c.to !== 0);

  const lines: string[] = [];
  for (const period of near) {
    lines.push(
      `Within ${orb}° of natal ${natalName}: ${ctx.when(period.start)} to ${ctx.when(period.end)} (${formatDuration(period.end - period.start)})`,
    );
  }
  for (const c of exact) lines.push(`Exactly on natal ${natalName}'s degree: ${ctx.when(c.time)}`);
  if (lines.length === 0) lines.push(`Does not come within ${orb}° of natal ${natalName} during this stay`);
  return lines;
}

// ---- Sign ingress ----

function* ingress(ctx: Ctx, id: GrahaId): Gen<AstroEvent[]> {
  const { req } = ctx;
  const changes = yield* findStateChanges(
    (ms) => signIndex(ctx.lon(id, ms)), req.start, req.end + MAX_STAY[id] * DAY, STEP[id],
  );
  const events: AstroEvent[] = [];
  changes.forEach((c, i) => {
    if (c.time > req.end) return;
    const backwards = c.to === (c.from + 11) % 12;
    const node = id === "Rahu" || id === "Ketu";
    const at = ctx.lon(id, c.time + 60000);
    const nak = nakshatraOf(at);
    const next = changes[i + 1];
    events.push({
      type: "ingress",
      time: c.time,
      end: next?.time,
      title: `${id} enters ${SIGNS[c.to]}`,
      lines: [
        `Leaves ${SIGNS[c.from]} and enters ${SIGNS[c.to]} at ${ctx.place(at)}${node ? "" : backwards ? " · retrograde entry" : " · direct entry"}`,
        `Nakshatra at entry: ${nak.name} pada ${nak.pada} (lord ${nak.lord})`,
        ctx.houses(c.to),
        `Ashtakavarga of ${SIGNS[c.to]}: ${ctx.ashtaka(c.to, [id])}`,
        next
          ? `Stays in ${SIGNS[c.to]} until ${ctx.when(next.time)} (${formatDuration(next.time - c.time)}), then enters ${SIGNS[next.to]}`
          : `Stays in ${SIGNS[c.to]} beyond the search window`,
      ],
    });
  });
  return events;
}

// ---- Nakshatra ingress ----

function* nakshatraIngress(ctx: Ctx, id: GrahaId): Gen<AstroEvent[]> {
  const { req } = ctx;
  const changes = yield* findStateChanges(
    (ms) => nakshatraOf(ctx.lon(id, ms)).index, req.start, req.end + MAX_STAY[id] * DAY, STEP[id],
  );
  const events: AstroEvent[] = [];
  for (let i = 0; i < changes.length; i++) {
    const c = changes[i];
    if (c.time > req.end) break;
    const at = ctx.lon(id, c.time + 2 * 60000);
    const nak = nakshatraOf(at);
    const next = changes[i + 1];
    const tara = taraBala(ctx.natalMoon.nakshatra.index, c.to);
    const special = SPECIAL_TARAS[tara.count];
    const lines = [
      `Enters at ${ctx.place(at)} · pada ${nak.pada} · nakshatra lord ${nak.lord}`,
      next
        ? `Stays in ${NAKSHATRAS[c.to]} until ${ctx.when(next.time)} (${formatDuration(next.time - c.time)}), then enters ${NAKSHATRAS[next.to]}`
        : `Stays in ${NAKSHATRAS[c.to]} beyond the search window`,
      `Tara Bala: ${tara.name} (${ordinal(tara.count)} from the birth star)`,
    ];
    if (special !== undefined) lines.push(`Special star: ${ordinal(tara.count)} from the birth star${special ? ` (${special})` : ""}`);

    // Natal planets sitting in this nakshatra: say where, and when the transit comes close.
    const residents = ctx.natal.grahas.filter((n) => n.nakshatra.index === c.to);
    for (const n of residents) {
      lines.push(`Natal ${n.id} is in this nakshatra at ${ctx.place(n.lon)}`);
      if (next) lines.push(...(yield* closeness(ctx, id, n.id, n.lon, c.time, next.time)));
    }
    events.push({
      type: "nakshatra",
      time: c.time,
      end: next?.time,
      title: residents.length
        ? `${id} enters ${NAKSHATRAS[c.to]} (natal ${residents.map((n) => n.id).join(", ")} here)`
        : `${id} enters ${NAKSHATRAS[c.to]}`,
      lines,
      hit: special !== undefined || residents.length > 0,
    });
  }
  return events;
}

// ---- Retrograde periods ----

function nakshatrasBetween(lowLon: number, highLon: number): string[] {
  const names: string[] = [];
  let i = nakshatraOf(lowLon).index;
  const last = nakshatraOf(highLon).index;
  for (let guard = 0; guard < 27; guard++) {
    names.push(NAKSHATRAS[i]);
    if (i === last) break;
    i = (i + 1) % 27;
  }
  return names;
}

function* retrogradePeriods(ctx: Ctx, id: GrahaId): Gen<AstroEvent[]> {
  const { req } = ctx;
  const pad = 250 * DAY; // long enough to find the other end of any retrograde period
  const ahead = 850 * DAY; // long enough to find the next retrograde station (Mars: about 26 months)
  const changes = yield* findStateChanges((ms) => ctx.retro(id, ms), req.start - pad, req.end + ahead, STEP[id]);
  const events: AstroEvent[] = [];
  for (const period of truePeriods(changes as Change<boolean>[])) {
    if (!overlaps(req, period.start, period.end)) continue;
    const high = ctx.lon(id, period.start); // station retrograde: the furthest degree
    const low = ctx.lon(id, period.end); // station direct: the earliest degree
    const signs = [...new Set([signIndex(low), signIndex(high)])].map((s) => SIGNS[s]);
    const crossed = ctx.natal.grahas
      .filter((n) => diff180(n.lon, low) >= 0 && diff180(high, n.lon) >= 0)
      .map((n) => `${n.id} (${ctx.place(n.lon)})`);
    const lines = [
      `Turns retrograde: ${ctx.when(period.start)} at ${ctx.placeStar(high)}`,
      `Turns direct: ${ctx.when(period.end)} at ${ctx.placeStar(low)}`,
      `Retrograde for ${formatDuration(period.end - period.start)}, moving back ${formatDms(Math.abs(diff180(high, low)), false)}`,
      `Signs: ${signs.join(", ")} · Nakshatras: ${nakshatrasBetween(low, high).join(", ")}`,
    ];
    const nextStation = changes.find((c) => c.to === true && c.time > period.end);
    if (nextStation) {
      lines.push(
        `Then direct for ${formatDuration(nextStation.time - period.end)}, until it turns retrograde again on ` +
          `${ctx.when(nextStation.time)} at ${ctx.placeStar(ctx.lon(id, nextStation.time))}`,
      );
    }
    if (crossed.length) lines.push(`Crosses natal: ${crossed.join(", ")}`);
    events.push({
      type: "retrograde", time: period.start, end: period.end,
      title: `${id} retrograde`, lines, hit: crossed.length > 0,
    });
  }
  return events;
}

// ---- Combustion periods ----

function* combustionPeriods(ctx: Ctx, id: GrahaId): Gen<AstroEvent[]> {
  const { req } = ctx;
  const pad = 150 * DAY;
  // Only Mercury and Venus have a different orb when retrograde.
  const needsRetro = id === "Mercury" || id === "Venus";
  const state = (ms: number) =>
    isCombust(id, ctx.lon(id, ms), ctx.lon("Sun", ms), needsRetro ? ctx.retro(id, ms) : false);
  const changes = yield* findStateChanges(state, req.start - pad, req.end + pad, Math.min(STEP[id], DAY));
  const events: AstroEvent[] = [];
  for (const period of truePeriods(changes)) {
    if (!overlaps(req, period.start, period.end)) continue;
    events.push({
      type: "combustion", time: period.start, end: period.end,
      title: `${id} combust`,
      lines: [
        `Becomes combust: ${ctx.when(period.start)} at ${ctx.placeStar(ctx.lon(id, period.start))}`,
        `Combustion ends: ${ctx.when(period.end)} at ${ctx.placeStar(ctx.lon(id, period.end))}`,
        `Combust for ${formatDuration(period.end - period.start)}`,
      ],
    });
  }
  return events;
}

// ---- Conjunctions ----

function* conjunctions(ctx: Ctx, [a, b]: Pair): Gen<AstroEvent[]> {
  const { req } = ctx;
  const pad = 400 * DAY;
  const step = Math.min(STEP[a], STEP[b]);
  const gap = (ms: number) => diff180(ctx.lon(a, ms), ctx.lon(b, ms));
  const from = req.start - pad;
  const to = req.end + pad;

  // +1 / -1 on either side of exact conjunction; 0 near opposition (ignored).
  const side = (ms: number) => {
    const d = gap(ms);
    return Math.abs(d) > 90 ? 0 : d >= 0 ? 1 : -1;
  };
  const exact = (yield* findStateChanges(side, req.start, req.end, step)).filter((c) => c.from !== 0 && c.to !== 0);
  if (exact.length === 0) return [];

  const inOrb = truePeriods(yield* findStateChanges((ms) => Math.abs(gap(ms)) <= req.conjunctionOrb, from, to, step));
  const sameSign = truePeriods(
    yield* findStateChanges((ms) => signIndex(ctx.lon(a, ms)) === signIndex(ctx.lon(b, ms)), from, to, step),
  );
  const around = (periods: Array<{ start: number; end: number }>, ms: number) =>
    periods.find((p) => p.start <= ms && ms <= p.end);
  const span = (p: { start: number; end: number } | undefined) =>
    p ? `${ctx.when(p.start)} to ${ctx.when(p.end)}` : "starts or ends outside the search window";

  return exact.map((c): AstroEvent => {
    const at = ctx.lon(a, c.time);
    const orbPeriod = around(inOrb, c.time);
    return {
      type: "conjunction",
      time: c.time,
      end: orbPeriod?.end,
      title: `${a}–${b} conjunction (exact)`,
      lines: [
        `At ${ctx.place(at)} · ${ctx.houses(signIndex(at))}`,
        `Within ${req.conjunctionOrb}°: ${span(orbPeriod)}`,
        `In the same sign: ${span(around(sameSign, c.time))}`,
        `Ashtakavarga of ${SIGNS[signIndex(at)]}: ${ctx.ashtaka(signIndex(at), [a, b])}`,
      ],
    };
  });
}

// ---- Eclipses ----

function eclipseEvent(ctx: Ctx, kind: string, solar: boolean, ms: number): AstroEvent {
  const degree = ctx.lon(solar ? "Sun" : "Moon", ms);
  const nak = nakshatraOf(degree);
  const hits: string[] = [];
  const lagnaGap = Math.abs(diff180(degree, ctx.natal.ascendant.lon));
  if (lagnaGap <= ECLIPSE_HIT_ORB) hits.push(`Lagna (${formatDms(lagnaGap, false)} away)`);
  for (const n of ctx.natal.grahas) {
    const gap = Math.abs(diff180(degree, n.lon));
    if (gap > ECLIPSE_HIT_ORB) continue;
    const lord = ctx.lordships(n.id);
    const role = lord.length ? `, lord of the ${lord.map(ordinal).join(" and ")}` : "";
    hits.push(`${n.id}${role} (${formatDms(gap, false)} away)`);
  }
  const lines = [
    `${solar ? "Sun" : "Moon"} at ${ctx.place(degree)} · ${nak.name} pada ${nak.pada}`,
    ctx.houses(signIndex(degree)),
  ];
  if (hits.length) lines.push(`Hits natal: ${hits.join("; ")}`);
  return {
    type: "eclipse",
    time: Math.round(ms / 60000) * 60000,
    title: `${solar ? "Solar" : "Lunar"} eclipse (${kind})`,
    lines,
    hit: hits.length > 0,
  };
}

function* eclipses(ctx: Ctx): Gen<AstroEvent[]> {
  const { req } = ctx;
  const events: AstroEvent[] = [];
  let solar = SearchGlobalSolarEclipse(new Date(req.start));
  while (solar.peak.date.getTime() <= req.end) {
    events.push(eclipseEvent(ctx, solar.kind, true, solar.peak.date.getTime()));
    solar = NextGlobalSolarEclipse(solar.peak);
    yield;
  }
  let lunar = SearchLunarEclipse(new Date(req.start));
  while (lunar.peak.date.getTime() <= req.end) {
    events.push(eclipseEvent(ctx, lunar.kind, false, lunar.peak.date.getTime()));
    lunar = NextLunarEclipse(lunar.peak);
    yield;
  }
  return events;
}

// ---- Exact crossings of a natal degree (returns and natal hits) ----

interface Crossing {
  time: number;
  direct: boolean;
  pass: number;
  passes: number;
}

function* degreeCrossings(ctx: Ctx, id: GrahaId, targetLon: number): Gen<Crossing[]> {
  const { req } = ctx;
  const pad = 400 * DAY; // so that all passes of a retrograde triple are counted
  const side = (ms: number) => {
    const d = diff180(ctx.lon(id, ms), targetLon);
    return Math.abs(d) > 90 ? 0 : d >= 0 ? 1 : -1;
  };
  const all = (yield* findStateChanges(side, req.start - pad, req.end + pad, STEP[id]))
    .filter((c) => c.from !== 0 && c.to !== 0)
    .map((c) => ({ time: c.time, direct: c.to === 1, pass: 1, passes: 1 }));
  // Crossings less than 400 days apart belong to one set of passes.
  let group: Crossing[] = [];
  const close = () => group.forEach((c, i) => { c.pass = i + 1; c.passes = group.length; });
  for (const c of all) {
    if (group.length && c.time - group[group.length - 1].time > 400 * DAY) {
      close();
      group = [];
    }
    group.push(c);
  }
  close();
  return all.filter((c) => inRange(req, c.time));
}

const passText = (c: Crossing, node: boolean) =>
  `${node ? "" : c.direct ? "Direct pass · " : "Retrograde pass · "}pass ${c.pass} of ${c.passes}`;

function* returns(ctx: Ctx, id: GrahaId): Gen<AstroEvent[]> {
  const { req } = ctx;
  const natal = ctx.natalOf(id);
  const node = id === "Rahu";
  const events: AstroEvent[] = [];
  const entries = yield* findStateChanges((ms) => signIndex(ctx.lon(id, ms)), req.start, req.end, STEP[id]);
  for (const c of entries) {
    if (c.to !== natal.sign) continue;
    events.push({
      type: "return", time: c.time, hit: true,
      title: `${id} return begins`,
      lines: [`${id} enters its natal sign ${SIGNS[natal.sign]}`, ctx.houses(natal.sign)],
    });
  }
  for (const c of yield* degreeCrossings(ctx, id, natal.lon)) {
    events.push({
      type: "return", time: c.time, hit: true,
      title: `${id} return (exact)`,
      lines: [`${id} crosses its natal degree ${ctx.place(natal.lon)}`, passText(c, node)],
    });
  }
  return events;
}

function* natalHits(ctx: Ctx, id: GrahaId): Gen<AstroEvent[]> {
  const node = id === "Rahu" || id === "Ketu";
  const events: AstroEvent[] = [];
  for (const natal of ctx.natal.grahas) {
    // A planet crossing its own natal degree is listed under Returns.
    if (natal.id === id && id !== "Ketu") continue;
    for (const c of yield* degreeCrossings(ctx, id, natal.lon)) {
      events.push({
        type: "natalHit", time: c.time, hit: true,
        title: `${id} crosses natal ${natal.id}`,
        lines: [`At ${ctx.place(natal.lon)} · ${ctx.houses(natal.sign)}`, passText(c, node)],
      });
    }
  }
  return events;
}

// ---- The scanner ----

const INGRESS_BODIES: GrahaId[] = ["Sun", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];
const RETRO_BODIES: GrahaId[] = ["Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
const SLOW_BODIES: GrahaId[] = ["Jupiter", "Saturn", "Rahu", "Ketu"];
const RETURN_BODIES: GrahaId[] = ["Saturn", "Jupiter", "Rahu"];

/**
 * Scan a date range for events. This is a generator: it yields progress
 * (0 to 1) as it works, and returns the events sorted by date.
 */
export function* scanEvents(req: ScanRequest): Generator<number, AstroEvent[]> {
  const ctx = context(req);
  const has = (type: EventType) => req.types.includes(type);
  const withMoon = (bodies: GrahaId[]): GrahaId[] => (req.includeMoon ? ["Moon", ...bodies] : bodies);

  const jobs: Array<() => Gen<AstroEvent[]>> = [];
  if (has("ingress")) for (const id of withMoon(INGRESS_BODIES)) jobs.push(() => ingress(ctx, id));
  if (has("nakshatra")) for (const id of withMoon(INGRESS_BODIES)) jobs.push(() => nakshatraIngress(ctx, id));
  if (has("retrograde")) for (const id of RETRO_BODIES) jobs.push(() => retrogradePeriods(ctx, id));
  if (has("combustion")) for (const id of withMoon(RETRO_BODIES)) jobs.push(() => combustionPeriods(ctx, id));
  if (has("conjunction")) for (const pair of req.pairs) jobs.push(() => conjunctions(ctx, pair));
  if (has("eclipse")) jobs.push(() => eclipses(ctx));
  if (has("return")) for (const id of RETURN_BODIES) jobs.push(() => returns(ctx, id));
  if (has("natalHit")) for (const id of SLOW_BODIES) jobs.push(() => natalHits(ctx, id));

  const events: AstroEvent[] = [];
  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i]();
    let step = job.next();
    while (!step.done) {
      yield i / jobs.length;
      step = job.next();
    }
    events.push(...step.value);
    yield (i + 1) / jobs.length;
  }
  return events.sort((a, b) => a.time - b.time);
}

/** Short label for a pair, e.g. "Sa–Ra". */
export function pairLabel([a, b]: Pair): string {
  return `${GRAHA_ABBR[a]}–${GRAHA_ABBR[b]}`;
}
