// Panchang: the five limbs of a moment (tithi, vara, nakshatra, yoga, karana), plus the
// day's sunrise, sunset and its inauspicious and auspicious parts.

import { Body, MakeTime, Observer, SearchRiseSet } from "astronomy-engine";
import { norm360, signIndex } from "./angles";
import type { ChartSettings } from "./chart";
import { NAKSHATRAS } from "./constants";
import { siderealLongitude } from "./positions";

const DAY_MS = 86400000;

export const TITHI_NAMES = [
  "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami", "Shashthi", "Saptami", "Ashtami",
  "Navami", "Dashami", "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi",
] as const;

export const YOGA_NAMES = [
  "Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana", "Atiganda", "Sukarma", "Dhriti", "Shula",
  "Ganda", "Vriddhi", "Dhruva", "Vyaghata", "Harshana", "Vajra", "Siddhi", "Vyatipata", "Variyan",
  "Parigha", "Shiva", "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma", "Indra", "Vaidhriti",
] as const;

const MOVABLE_KARANAS = ["Bava", "Balava", "Kaulava", "Taitila", "Gara", "Vanija", "Vishti"] as const;

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
/** Sanskrit names of the weekdays (vāra), Sunday first. */
export const VARA_NAMES = ["Ravivāra", "Somavāra", "Maṅgalavāra", "Budhavāra", "Guruvāra", "Śukravāra", "Śanivāra"] as const;
/** Lord of each weekday, Sunday first. */
export const VARA_LORDS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"] as const;

// Which eighth of the day (1-8, from sunrise) each period falls in, by weekday (Sunday first).
export const RAHU_KALA_PART = [8, 2, 7, 5, 6, 4, 3];
export const YAMAGANDA_PART = [5, 4, 3, 2, 1, 7, 6];
export const GULIKA_PART = [7, 6, 5, 4, 3, 2, 1];

export interface Panchang {
  sunLon: number;
  moonLon: number;
  /** 1-30: 1-15 Shukla (15 = Purnima), 16-30 Krishna (30 = Amavasya). */
  tithi: number;
  tithiName: string;
  paksha: "Shukla" | "Krishna";
  nakshatra: number; // 0 = Ashwini
  nakshatraName: string;
  yoga: number; // 0 = Vishkambha
  yogaName: string;
  /** 1-60. */
  karana: number;
  karanaName: string;
  moonSign: number;
  /** True while the Moon is waxing. */
  waxing: boolean;
}

/** Name of a tithi number 1-30. */
export function tithiName(tithi: number): string {
  if (tithi === 15) return "Purnima";
  if (tithi === 30) return "Amavasya";
  return TITHI_NAMES[(tithi - 1) % 15];
}

/** Name of a karana number 1-60 (half-tithis from the start of Shukla Pratipada). */
export function karanaName(karana: number): string {
  if (karana === 1) return "Kimstughna";
  if (karana >= 58) return ["Shakuni", "Chatushpada", "Naga"][karana - 58];
  return MOVABLE_KARANAS[(karana - 2) % 7];
}

/** The lunar limbs at an instant (vara is given by the day, see dayFrame). */
export function panchangAt(utcMs: number, settings: ChartSettings): Panchang {
  const time = MakeTime(new Date(utcMs));
  const sunLon = siderealLongitude("Sun", time, settings.ayanamsaCorrectionArcsec);
  const moonLon = siderealLongitude("Moon", time, settings.ayanamsaCorrectionArcsec);
  const elongation = norm360(moonLon - sunLon);
  const tithi = Math.min(30, Math.floor(elongation / 12) + 1);
  const nakshatra = Math.floor((moonLon * 3) / 40 + 1e-9) % 27;
  const yoga = Math.floor((norm360(sunLon + moonLon) * 3) / 40 + 1e-9) % 27;
  const karana = Math.min(60, Math.floor(elongation / 6) + 1);
  return {
    sunLon, moonLon, tithi, tithiName: tithiName(tithi), paksha: tithi <= 15 ? "Shukla" : "Krishna",
    nakshatra, nakshatraName: NAKSHATRAS[nakshatra], yoga, yogaName: YOGA_NAMES[yoga],
    karana, karanaName: karanaName(karana), moonSign: signIndex(moonLon), waxing: elongation < 180,
  };
}

export interface DayFrame {
  sunrise: number;
  sunset: number;
  /** 0 = Sunday; the Vedic day runs from sunrise to the next sunrise. */
  weekday: number;
  rahuKala: [number, number];
  yamaganda: [number, number];
  gulika: [number, number];
  /** The eighth of the fifteen daytime muhurtas, around local noon. */
  abhijit: [number, number];
}

/**
 * Sunrise, sunset and the fixed parts of one day.
 * @param localNoonUtc the UTC instant of clock noon on the wanted date, in the place's time zone
 */
export function dayFrame(localNoonUtc: number, latitude: number, longitude: number): DayFrame | null {
  const observer = new Observer(latitude, longitude, 0);
  const rise = SearchRiseSet(Body.Sun, observer, +1, MakeTime(new Date(localNoonUtc - 0.75 * DAY_MS)), 1);
  if (!rise) return null;
  const set = SearchRiseSet(Body.Sun, observer, -1, rise, 1);
  if (!set) return null;
  const sunrise = rise.date.getTime();
  const sunset = set.date.getTime();
  const weekday = new Date(sunrise + longitude * 240000).getUTCDay(); // local mean date of the sunrise
  const eighth = (sunset - sunrise) / 8;
  const part = (n: number): [number, number] => [sunrise + (n - 1) * eighth, sunrise + n * eighth];
  const fifteenth = (sunset - sunrise) / 15;
  return {
    sunrise, sunset, weekday,
    rahuKala: part(RAHU_KALA_PART[weekday]),
    yamaganda: part(YAMAGANDA_PART[weekday]),
    gulika: part(GULIKA_PART[weekday]),
    abhijit: [sunrise + 7 * fifteenth, sunrise + 8 * fifteenth],
  };
}
