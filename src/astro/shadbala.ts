// Shadbala (six-fold strength) of the seven planets, with Ishta and Kashta Phala.
// Source: Brihat Parashara Hora Shastra, Graha Bala (Shadbala) chapter, following the
// worked method in B.V. Raman, "Graha and Bhava Balas". Units are virupas (60 = 1 rupa).
//
// STATUS: NOT yet compared with Jagannatha Hora. Known gaps, shown as 0 in the table:
//   - Abda Bala (year lord, 15) and Masa Bala (month lord, 30) are not computed.
//   - Yuddha Bala (planetary war) is not computed.
// Choices where authorities differ are listed in SHADBALA_NOTES.

import { Body, HourAngle, MakeTime, Observer, SearchRiseSet } from "astronomy-engine";
import { diff180, norm360 } from "./angles";
import { midheavenSidereal } from "./ascendant";
import type { Chart, ChartSettings } from "./chart";
import type { GrahaId } from "./constants";
import { compoundRelation, PLANETS_7, type Planet7 } from "./strength";
import { SIGN_LORD } from "./constants";
import { vargaSign } from "./vargas";

const DEG = Math.PI / 180;
const DAY_MS = 86400000;

// ---- Data tables ----

/** Exaltation point of each planet (sidereal longitude); the debilitation point is opposite. */
export const EXALTATION_POINT: Record<Planet7, number> = {
  Sun: 10, Moon: 33, Mars: 298, Mercury: 165, Jupiter: 95, Venus: 357, Saturn: 200,
};

/** Moolatrikona: [sign, from degree, to degree]. */
export const MOOLATRIKONA: Record<Planet7, readonly [number, number, number]> = {
  Sun: [4, 0, 20], Moon: [1, 3, 30], Mars: [0, 0, 12], Mercury: [5, 15, 20],
  Jupiter: [8, 0, 10], Venus: [6, 0, 15], Saturn: [10, 0, 20],
};

/** Saptavargaja points by standing in a divisional chart. */
export const SAPTAVARGAJA_POINTS = {
  moolatrikona: 45, own: 30, greatFriend: 22.5, friend: 15, neutral: 7.5, enemy: 3.75, greatEnemy: 1.875,
} as const;
const SAPTA_VARGAS = [1, 2, 3, 7, 9, 12, 30];

export const NAISARGIKA: Record<Planet7, number> = {
  Sun: 60, Moon: 51.43, Venus: 42.86, Jupiter: 34.29, Mercury: 25.71, Mars: 17.14, Saturn: 8.57,
};

/** Minimum Shadbala each planet needs, in virupas. */
export const REQUIRED: Record<Planet7, number> = {
  Sun: 390, Moon: 360, Mars: 300, Mercury: 420, Jupiter: 390, Venus: 330, Saturn: 300,
};

// The point where each planet has NO directional strength (full strength is opposite).
const DIG_ZERO: Record<Planet7, "asc" | "ic" | "desc" | "mc"> = {
  Sun: "ic", Mars: "ic", Jupiter: "desc", Mercury: "desc", Moon: "mc", Venus: "mc", Saturn: "asc",
};

const WEEKDAY_LORD: Planet7[] = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"];
// Hora lords follow the order of decreasing speed, starting from the lord of the weekday.
const HORA_ORDER: Planet7[] = ["Sun", "Venus", "Mercury", "Moon", "Saturn", "Jupiter", "Mars"];

// Mean longitudes, tropical, mean equinox of date (Meeus): [degrees at J2000, degrees per century].
const MEAN_LONGITUDE: Record<"Sun" | "Mercury" | "Venus" | "Mars" | "Jupiter" | "Saturn", readonly [number, number]> = {
  Sun: [280.46646, 36000.76983],
  Mercury: [252.250906, 149474.0722491],
  Venus: [181.979801, 58519.2130302],
  Mars: [355.433, 19141.6964471],
  Jupiter: [34.351519, 3036.3027748],
  Saturn: [50.077444, 1223.5110686],
};

export const SHADBALA_NOTES: readonly string[] = [
  "Abda Bala (year lord), Masa Bala (month lord) and Yuddha Bala (planetary war) are not computed and count as 0.",
  "Houses for Kendradi Bala are whole-sign; Dig Bala uses the degree of the Lagna and of the Midheaven.",
  "Moolatrikona (45 points) is applied in the D1 chart only, by its degree range.",
  "Paksha Bala treats the Moon, Mercury, Jupiter and Venus as benefics and the Sun, Mars and Saturn as malefics; the Moon's is doubled.",
  "Drik Bala treats Jupiter, Venus, Mercury and the waxing Moon as benefics; it is one quarter of (benefic aspects minus malefic aspects). The extra full aspect of Mercury and Jupiter used by some authorities is not added.",
  "Hora lords are counted in 24 equal parts from sunrise to the next sunrise.",
  "Ayana Bala uses the declination of the planet's ecliptic degree with an obliquity of 23°27′.",
  "Cheshta Bala uses mean longitudes from modern elements; the Sun's Cheshta is its Ayana Bala and the Moon's is its Paksha Bala.",
];

// ---- Small helpers ----

/** Sputa drishti (aspect strength, 0-60) for an angle measured from the aspecting planet to the aspected one. */
export function drishtiValue(angle: number, aspecting?: GrahaId): number {
  const a = norm360(angle);
  let value: number;
  if (a < 30) value = 0;
  else if (a < 60) value = (a - 30) / 2;
  else if (a < 90) value = a - 60 + 15;
  else if (a < 120) value = (120 - a) / 2 + 30;
  else if (a < 150) value = 150 - a;
  else if (a < 180) value = (a - 150) * 2;
  else if (a < 300) value = (300 - a) / 2;
  else value = 0;
  // Special aspects: Mars 4th and 8th, Jupiter 5th and 9th, Saturn 3rd and 10th.
  if (aspecting === "Mars" && ((a >= 90 && a < 120) || (a >= 210 && a < 240))) value += 15;
  if (aspecting === "Jupiter" && ((a >= 120 && a < 150) || (a >= 240 && a < 270))) value += 30;
  if (aspecting === "Saturn" && ((a >= 60 && a < 90) || (a >= 270 && a < 300))) value += 45;
  return Math.min(60, value);
}

export interface ShadbalaInput {
  chart: Chart;
  birthUtc: Date;
  latitude: number;
  longitude: number;
  settings: ChartSettings;
}

export interface PlanetShadbala {
  planet: Planet7;
  /** Every component in virupas, by its key in SHADBALA_ROWS. */
  parts: Record<string, number>;
  sthana: number;
  dig: number;
  kala: number;
  cheshta: number;
  naisargika: number;
  drik: number;
  total: number;
  rupas: number;
  required: number;
  /** total / required: 1 or more means the planet meets its minimum. */
  ratio: number;
  ishta: number;
  kashta: number;
}

export interface ShadbalaResult {
  planets: PlanetShadbala[];
  /** Facts about the birth moment used for the time strengths. */
  facts: { dayBirth: boolean; third: number; weekdayLord: Planet7; horaLord: Planet7; moonPhaseAngle: number };
}

/** Rows of the breakdown table: [key, label, group]. */
export const SHADBALA_ROWS: ReadonlyArray<readonly [string, string, string]> = [
  ["uchcha", "Uchcha (exaltation)", "Sthana Bala"],
  ["saptavargaja", "Saptavargaja (seven charts)", "Sthana Bala"],
  ["ojayugma", "Ojayugma (odd / even)", "Sthana Bala"],
  ["kendradi", "Kendradi (angle)", "Sthana Bala"],
  ["drekkana", "Drekkana (decanate)", "Sthana Bala"],
  ["dig", "Dig Bala (direction)", "Dig Bala"],
  ["natonnata", "Natonnata (day / night)", "Kala Bala"],
  ["paksha", "Paksha (Moon phase)", "Kala Bala"],
  ["tribhaga", "Tribhaga (third of day or night)", "Kala Bala"],
  ["abda", "Abda (year lord): not computed", "Kala Bala"],
  ["masa", "Masa (month lord): not computed", "Kala Bala"],
  ["vara", "Vara (weekday lord)", "Kala Bala"],
  ["hora", "Hora (hour lord)", "Kala Bala"],
  ["ayana", "Ayana (declination)", "Kala Bala"],
  ["cheshta", "Cheshta Bala (motion)", "Cheshta Bala"],
  ["naisargika", "Naisargika Bala (natural)", "Naisargika Bala"],
  ["drik", "Drik Bala (aspects)", "Drik Bala"],
];

/** Sunrises and sunsets around an instant: the last one before it and the first one after. */
function sunEvents(utc: Date, latitude: number, longitude: number) {
  const observer = new Observer(latitude, longitude, 0);
  const at = utc.getTime();
  const find = (direction: number) => {
    const times: number[] = [];
    let start = MakeTime(new Date(at - 1.6 * DAY_MS));
    for (let i = 0; i < 5; i++) {
      const found = SearchRiseSet(Body.Sun, observer, direction, start, 2);
      if (!found) break;
      times.push(found.date.getTime());
      start = found.AddDays(0.01);
    }
    const before = times.filter((t) => t <= at).pop();
    const after = times.find((t) => t > at);
    return { before, after };
  };
  return { rise: find(+1), set: find(-1), observer };
}

/** Compute the Shadbala of the seven planets. */
export function shadbala(input: ShadbalaInput): ShadbalaResult {
  const { chart, birthUtc, latitude, longitude } = input;
  const time = MakeTime(birthUtc);
  const graha = (id: GrahaId) => chart.grahas.find((g) => g.id === id)!;
  const lon = (id: GrahaId) => graha(id).lon;
  const d1Sign = (id: GrahaId) => graha(id).sign;
  const ayanamsa = chart.ayanamsa ?? 0;
  const lagnaSign = chart.ascendant.sign;

  // Angles for Dig Bala.
  const asc = chart.ascendant.lon;
  const mc = midheavenSidereal(time, longitude, input.settings.ayanamsaCorrectionArcsec);
  const angle = { asc, desc: norm360(asc + 180), mc, ic: norm360(mc + 180) };

  // Day or night, and which third of it.
  const sun = sunEvents(birthUtc, latitude, longitude);
  const at = birthUtc.getTime();
  const lastRise = sun.rise.before ?? at - 0.25 * DAY_MS;
  const nextRise = sun.rise.after ?? lastRise + DAY_MS;
  const lastSet = sun.set.before ?? at - 0.75 * DAY_MS;
  const nextSet = sun.set.after ?? lastSet + DAY_MS;
  const dayBirth = lastRise > lastSet;
  const spanStart = dayBirth ? lastRise : lastSet;
  const spanEnd = dayBirth ? nextSet : nextRise;
  const third = Math.min(2, Math.floor(((at - spanStart) / (spanEnd - spanStart)) * 3));
  const tribhagaLord: Planet7 = dayBirth ? (["Mercury", "Sun", "Saturn"] as const)[third] : (["Moon", "Venus", "Mars"] as const)[third];

  // Weekday (counted from sunrise) and hora lord.
  const weekday = new Date(lastRise + longitude * 240000).getUTCDay(); // local mean date of that sunrise
  const weekdayLord = WEEKDAY_LORD[weekday];
  const horaIndex = Math.min(23, Math.floor(((at - lastRise) / (nextRise - lastRise)) * 24));
  const horaLord = HORA_ORDER[(HORA_ORDER.indexOf(weekdayLord) + horaIndex) % 7];

  // Sun's distance from the meridian, in hours (0 at noon, 12 at midnight).
  const hourAngle = HourAngle(Body.Sun, time, sun.observer);
  const nata = Math.min(hourAngle, 24 - hourAngle);

  // Moon phase angle (0-180).
  const elongation = norm360(lon("Moon") - lon("Sun"));
  const moonPhaseAngle = elongation > 180 ? 360 - elongation : elongation;
  const waxing = elongation < 180;

  const T = time.tt / 36525;
  const meanTropical = (name: keyof typeof MEAN_LONGITUDE) => norm360(MEAN_LONGITUDE[name][0] + MEAN_LONGITUDE[name][1] * T);
  const tropical = (id: GrahaId) => norm360(lon(id) + ayanamsa);

  const drikBenefic = (id: Planet7) => id === "Jupiter" || id === "Venus" || id === "Mercury" || (id === "Moon" && waxing);

  // First pass: everything except Cheshta for Sun and Moon, which borrow other parts.
  const planets = PLANETS_7.map((planet): PlanetShadbala => {
    const parts: Record<string, number> = {};
    const l = lon(planet);
    const sign = d1Sign(planet);
    const deg = l % 30;

    // -- Sthana Bala --
    parts.uchcha = Math.abs(diff180(l, EXALTATION_POINT[planet] + 180)) / 3;

    let sapta = 0;
    for (const n of SAPTA_VARGAS) {
      const vs = vargaSign(l, n);
      const [mtSign, mtFrom, mtTo] = MOOLATRIKONA[planet];
      if (n === 1 && vs === mtSign && deg >= mtFrom && deg < mtTo) sapta += SAPTAVARGAJA_POINTS.moolatrikona;
      else if (SIGN_LORD[vs] === planet) sapta += SAPTAVARGAJA_POINTS.own;
      else sapta += SAPTAVARGAJA_POINTS[compoundRelation(planet, SIGN_LORD[vs] as Planet7, d1Sign) as keyof typeof SAPTAVARGAJA_POINTS];
    }
    parts.saptavargaja = sapta;

    const wantsEven = planet === "Moon" || planet === "Venus";
    const isEven = (s: number) => s % 2 === 1; // Taurus, Cancer, ... are even signs
    parts.ojayugma = (isEven(sign) === wantsEven ? 15 : 0) + (isEven(vargaSign(l, 9)) === wantsEven ? 15 : 0);

    const house = ((sign - lagnaSign + 12) % 12) + 1;
    parts.kendradi = [1, 4, 7, 10].includes(house) ? 60 : [2, 5, 8, 11].includes(house) ? 30 : 15;

    const decanate = Math.min(2, Math.floor(deg / 10));
    const gender = planet === "Sun" || planet === "Mars" || planet === "Jupiter" ? 0 : planet === "Mercury" || planet === "Saturn" ? 1 : 2;
    parts.drekkana = decanate === gender ? 15 : 0;

    // -- Dig Bala --
    parts.dig = Math.abs(diff180(l, angle[DIG_ZERO[planet]])) / 3;

    // -- Kala Bala --
    const nocturnal = planet === "Moon" || planet === "Mars" || planet === "Saturn";
    parts.natonnata = planet === "Mercury" ? 60 : nocturnal ? (nata / 12) * 60 : (1 - nata / 12) * 60;

    const benefic = planet === "Moon" || planet === "Mercury" || planet === "Jupiter" || planet === "Venus";
    const pakshaBase = benefic ? moonPhaseAngle / 3 : 60 - moonPhaseAngle / 3;
    parts.paksha = planet === "Moon" ? pakshaBase * 2 : pakshaBase;

    parts.tribhaga = planet === "Jupiter" || planet === tribhagaLord ? 60 : 0;
    parts.abda = 0;
    parts.masa = 0;
    parts.vara = planet === weekdayLord ? 45 : 0;
    parts.hora = planet === horaLord ? 60 : 0;

    // Declination of the planet's ecliptic degree (north positive).
    const OBLIQUITY = 23.45;
    const declination = Math.asin(Math.sin(OBLIQUITY * DEG) * Math.sin(tropical(planet) * DEG)) / DEG;
    const signed = planet === "Mercury" ? Math.abs(declination) : planet === "Moon" || planet === "Saturn" ? -declination : declination;
    const ayanaBase = ((OBLIQUITY + signed) / (2 * OBLIQUITY)) * 60;
    parts.ayana = planet === "Sun" ? ayanaBase * 2 : ayanaBase;

    // -- Cheshta Bala --
    if (planet === "Sun") parts.cheshta = ayanaBase;
    else if (planet === "Moon") parts.cheshta = pakshaBase;
    else {
      const inner = planet === "Mercury" || planet === "Venus";
      const seeghrocha = inner ? meanTropical(planet) : meanTropical("Sun");
      const mean = inner ? meanTropical("Sun") : meanTropical(planet as "Mars" | "Jupiter" | "Saturn");
      const average = norm360(mean + diff180(tropical(planet), mean) / 2);
      parts.cheshta = Math.abs(diff180(seeghrocha, average)) / 3;
    }

    // -- Naisargika Bala --
    parts.naisargika = NAISARGIKA[planet];

    // -- Drik Bala --
    let good = 0;
    let bad = 0;
    for (const other of PLANETS_7) {
      if (other === planet) continue;
      const value = drishtiValue(l - lon(other), other);
      if (drikBenefic(other)) good += value;
      else bad += value;
    }
    parts.drik = (good - bad) / 4;

    const sthana = parts.uchcha + parts.saptavargaja + parts.ojayugma + parts.kendradi + parts.drekkana;
    const kala = parts.natonnata + parts.paksha + parts.tribhaga + parts.abda + parts.masa + parts.vara + parts.hora + parts.ayana;
    const total = sthana + parts.dig + kala + parts.cheshta + parts.naisargika + parts.drik;
    return {
      planet, parts, sthana, dig: parts.dig, kala, cheshta: parts.cheshta, naisargika: parts.naisargika, drik: parts.drik,
      total, rupas: total / 60, required: REQUIRED[planet], ratio: total / REQUIRED[planet],
      ishta: Math.sqrt(parts.uchcha * parts.cheshta),
      kashta: Math.sqrt((60 - parts.uchcha) * (60 - parts.cheshta)),
    };
  });

  return { planets, facts: { dayBirth, third: third + 1, weekdayLord, horaLord, moonPhaseAngle } };
}
