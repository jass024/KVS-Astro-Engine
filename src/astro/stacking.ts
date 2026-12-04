// Event stacking score: for a selected date, count the factors that touch each
// house or its lord. Spec: CLAUDE.md section 7. A reading aid, not a prediction engine.

import {
  MakeTime, NextGlobalSolarEclipse, NextLunarEclipse, SearchGlobalSolarEclipse, SearchLunarEclipse,
} from "astronomy-engine";
import { diff180, formatDms, norm360, signIndex } from "./angles";
import { specialAspectHouses } from "./aspects";
import { houseFrom, type Chart, type ChartSettings, type GrahaPosition } from "./chart";
import { DASHA_LEVELS, gocharaGoodHouses, SIGN_LORD, SIGNS, type GrahaId, type NodeGocharaOption } from "./constants";
import type { DashaPeriod } from "./dasha";
import { rahuSidereal } from "./nodes";
import { longitudeSpeed, siderealLongitude, type PlanetId } from "./positions";
import { DAY, findStateChanges, runToEnd } from "./search";
import { formatLocal } from "./time";

/** Days either side of the selected date in which an ingress, station or eclipse counts. */
export const STACKING_WINDOW_DAYS = 45;
/** Orb in degrees for "eclipse on the house lord". */
export const STACKING_ECLIPSE_ORB = 3;

const SLOW: GrahaId[] = ["Jupiter", "Saturn", "Rahu", "Ketu"];
const MALEFICS: GrahaId[] = ["Saturn", "Mars", "Rahu", "Ketu"];
// Special aspects only (the 7th is common to all planets and is not counted here).
const SPECIAL_ASPECT_PLANETS: GrahaId[] = ["Mars", "Jupiter", "Saturn"];
// Signs a planet influences for the double transit: its own sign plus all its aspects.
const INFLUENCE: Record<"Jupiter" | "Saturn", number[]> = { Jupiter: [1, 5, 7, 9], Saturn: [1, 3, 7, 10] };

const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

export interface NearbyEvents {
  ingresses: Array<{ id: GrahaId; sign: number; time: number }>;
  stations: Array<{ id: GrahaId; sign: number; time: number; turns: "retrograde" | "direct" }>;
  eclipses: Array<{ solar: boolean; lon: number; time: number }>;
}

/** Slow-planet ingresses, Jupiter/Saturn stations and eclipses within the window around a date. */
export function nearbyEvents(atMs: number, settings: ChartSettings, windowDays = STACKING_WINDOW_DAYS): NearbyEvents {
  const from = atMs - windowDays * DAY;
  const to = atMs + windowDays * DAY;
  const correction = settings.ayanamsaCorrectionArcsec;
  const lon = (id: GrahaId, ms: number): number => {
    const time = MakeTime(new Date(ms));
    if (id === "Rahu") return rahuSidereal(time, settings.nodeType, correction);
    if (id === "Ketu") return norm360(rahuSidereal(time, settings.nodeType, correction) + 180);
    return siderealLongitude(id as PlanetId, time, correction);
  };

  const out: NearbyEvents = { ingresses: [], stations: [], eclipses: [] };
  for (const id of SLOW) {
    for (const c of runToEnd(findStateChanges((ms) => signIndex(lon(id, ms)), from, to, 3 * DAY))) {
      out.ingresses.push({ id, sign: c.to, time: c.time });
    }
  }
  for (const id of ["Jupiter", "Saturn"] as const) {
    const retro = (ms: number) => longitudeSpeed(id, MakeTime(new Date(ms))) < 0;
    for (const c of runToEnd(findStateChanges(retro, from, to, 3 * DAY))) {
      out.stations.push({ id, sign: signIndex(lon(id, c.time)), time: c.time, turns: c.to ? "retrograde" : "direct" });
    }
  }
  for (let e = SearchGlobalSolarEclipse(new Date(from)); e.peak.date.getTime() <= to; e = NextGlobalSolarEclipse(e.peak)) {
    const time = e.peak.date.getTime();
    out.eclipses.push({ solar: true, lon: lon("Sun", time), time });
  }
  for (let e = SearchLunarEclipse(new Date(from)); e.peak.date.getTime() <= to; e = NextLunarEclipse(e.peak)) {
    const time = e.peak.date.getTime();
    out.eclipses.push({ solar: false, lon: lon("Moon", time), time });
  }
  return out;
}

export interface HouseScore {
  house: number; // 1-12
  sign: number;
  lord: GrahaId;
  score: number;
  factors: string[];
}

export interface StackingInput {
  natal: Chart;
  transit: Chart;
  /** Periods running on the selected date (Mahadasha first). The first three levels are used. */
  dasha: DashaPeriod[];
  nearby: NearbyEvents;
  /** UTC offset used for the dates written in the factor text. */
  utcOffsetMinutes: number;
  /** Rahu and Ketu's good transit houses (setting); default "samhita". */
  nodeGochara?: NodeGocharaOption;
}

/** Score every house, highest score first (ties keep house order). */
export function stackingScores(input: StackingInput): HouseScore[] {
  const { natal, transit, nearby } = input;
  const natalOf = (id: GrahaId): GrahaPosition => natal.grahas.find((g) => g.id === id)!;
  const transitOf = (id: GrahaId): GrahaPosition => transit.grahas.find((g) => g.id === id)!;
  const moonSign = natalOf("Moon").sign;
  const lagna = natal.ascendant.sign;
  const aspect = (fromSign: number, toSign: number) => ((toSign - fromSign + 12) % 12) + 1;
  const when = (ms: number) => formatLocal(ms, input.utcOffsetMinutes, false);
  const dashaLords = input.dasha.slice(0, 3);

  const scores: HouseScore[] = [];
  for (let house = 1; house <= 12; house++) {
    const sign = (lagna + house - 1) % 12;
    const lord = SIGN_LORD[sign];
    const natalLord = natalOf(lord);
    const factors: string[] = [];

    // 1-2. Dasha lords ruling or occupying the house, and how that lord transits from the Moon.
    dashaLords.forEach((period, level) => {
      const d = period.lord;
      const rules = d === lord;
      const occupies = natalOf(d).sign === sign;
      if (!rules && !occupies) return;
      const how = rules && occupies ? "rules and occupies" : rules ? "rules" : "occupies";
      factors.push(`${DASHA_LEVELS[level]} lord ${d} ${how} this house`);
      const fromMoon = houseFrom(transitOf(d).sign, moonSign);
      const good = gocharaGoodHouses(d, input.nodeGochara).includes(fromMoon);
      factors.push(`${d} (dasha lord) transits the ${ordinal(fromMoon)} from the Moon: ${good ? "good" : "bad"}`);
    });

    // 3. A slow planet transiting over the house lord (same sign as the natal lord).
    for (const id of SLOW) {
      const t = transitOf(id);
      if (t.sign !== natalLord.sign) continue;
      const gap = Math.abs(diff180(t.lon, natalLord.lon));
      factors.push(`Transit ${id} is over the house lord ${lord} in ${SIGNS[t.sign]} (${formatDms(gap, false)} away)`);
    }

    // 4. Slow-planet ingress into the house, or a Jupiter/Saturn station in it, within the window.
    for (const e of nearby.ingresses) {
      if (e.sign === sign) factors.push(`${e.id} enters this house on ${when(e.time)}`);
    }
    for (const e of nearby.stations) {
      if (e.sign === sign) factors.push(`${e.id} turns ${e.turns} in this house on ${when(e.time)}`);
    }

    // 5. A special aspect of transit Mars, Jupiter or Saturn on the house lord.
    for (const id of SPECIAL_ASPECT_PLANETS) {
      const houses = specialAspectHouses(id);
      const n = aspect(transitOf(id).sign, natalLord.sign);
      if (houses.includes(n)) factors.push(`Transit ${id} aspects the house lord ${lord} by its ${ordinal(n)} aspect`);
    }

    // 6. Two or more slow malefics transiting the house together.
    const malefics = MALEFICS.filter((id) => transitOf(id).sign === sign);
    if (malefics.length >= 2) factors.push(`Malefics together in this house: ${malefics.join(" + ")}`);

    // 7. An eclipse within 3 degrees of the house lord, within the window.
    for (const e of nearby.eclipses) {
      const gap = Math.abs(diff180(e.lon, natalLord.lon));
      if (gap <= STACKING_ECLIPSE_ORB) {
        factors.push(`${e.solar ? "Solar" : "Lunar"} eclipse on ${when(e.time)} within ${formatDms(gap, false)} of the house lord ${lord}`);
      }
    }

    // 8. Transit Mars debilitated or combust in the house.
    const mars = transitOf("Mars");
    if (mars.sign === sign && (mars.dignity === "debilitated" || mars.combust)) {
      const state = [mars.dignity === "debilitated" ? "debilitated" : "", mars.combust ? "combust" : ""].filter(Boolean).join(" and ");
      factors.push(`Transit Mars is ${state} in this house`);
    }

    // 9. Double transit: Jupiter and Saturn both occupy or aspect the house (a modern rule).
    const ju = aspect(transitOf("Jupiter").sign, sign);
    const sa = aspect(transitOf("Saturn").sign, sign);
    if (INFLUENCE.Jupiter.includes(ju) && INFLUENCE.Saturn.includes(sa)) {
      const say = (n: number) => (n === 1 ? "is in it" : `aspects it (${ordinal(n)})`);
      factors.push(`Double transit (modern rule): Jupiter ${say(ju)} and Saturn ${say(sa)}`);
    }

    scores.push({ house, sign, lord, score: factors.length, factors });
  }
  return scores.sort((a, b) => b.score - a.score || a.house - b.house);
}
