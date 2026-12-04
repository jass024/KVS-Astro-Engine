// Section I: the divisional charts, each read for its purpose (VARGA_PURPOSES in constants.ts)
// and always against D1. D1 is the promise; a divisional chart confirms or qualifies it and
// never replaces it. Every reading also says how far the birth time can move before that
// chart's Lagna changes, because the higher charts depend on an accurate birth time.

import { MakeTime } from "astronomy-engine";
import { diff180 } from "../astro/angles";
import { ascendantSidereal } from "../astro/ascendant";
import { PLANETS_7 } from "../astro/strength";
import { SIGN_LORD, SIGNS, VARGAS, VARGA_PURPOSES, type GrahaId } from "../astro/constants";
import { STANDING_LABEL, type ChartFacts, type Standing } from "../astro/facts";
import { ordinal, type Rich } from "../astro/interpretation";
import { vargaSign } from "../astro/vargas";
import { DUSTHANA, KENDRA_TRIKONA, UPACHAYA, houseCapacity, listWords, scoreText, type Capacity } from "./common";

const b = (text: string) => ({ b: text });

export interface BirthMoment {
  utc: Date;
  latitude: number;
  longitude: number;
  ayanamsaCorrectionArcsec: number;
}

/** Speed of the Lagna at the birth moment, degrees per minute of clock time. */
export function lagnaRate(m: BirthMoment): number {
  const at = (ms: number) => ascendantSidereal(MakeTime(new Date(ms)), m.latitude, m.longitude, m.ayanamsaCorrectionArcsec);
  const t = m.utc.getTime();
  return diff180(at(t + 60000), at(t - 60000)) / 2;
}

/** Degrees the Lagna can move back (dir -1) or forward (dir +1) before its D-n sign changes. */
export function degreesToChange(lon: number, n: number, dir: 1 | -1): number {
  const s = vargaSign(lon, n);
  const step = Math.min(30 / n / 8, 0.25);
  let d = 0;
  while (d < 360 && vargaSign(lon + dir * (d + step), n) === s) d += step;
  let lo = d;
  let hi = d + step;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (vargaSign(lon + dir * mid, n) === s) lo = mid;
    else hi = mid;
  }
  return hi;
}

export interface VargaHouse {
  house: number;
  sign: number;
  lord: GrahaId;
  lordHouse: number;
  lordStanding: Standing | null;
  occupants: GrahaId[];
}

export type VargaSupport = "supports" | "mixed" | "does not support";

export interface VargaReading {
  n: number;
  name: string;
  purpose: string;
  lagna: number;
  lagnaLord: GrahaId;
  lagnaLordHouse: number;
  lagnaLordStanding: Standing | null;
  houses: VargaHouse[];
  karakas: Array<{ id: GrahaId; sign: number; house: number; standing: Standing | null }>;
  exalted: GrahaId[];
  own: GrahaId[];
  debilitated: GrahaId[];
  /** Tool synthesis: how the chart treats the houses of its purpose; null when it has none. */
  support: { score: number; label: VargaSupport; points: Array<{ text: string; points: number }> } | null;
  /** D1 weighing of the same houses (section C). */
  d1: Array<{ house: number; capacity: Capacity }>;
  /** Minutes earlier / later before this chart's Lagna changes; null without a birth time and place. */
  sensitivity: { earlier: number; later: number } | null;
  synthesis: Rich[];
}

const GOOD = (s: Standing | null) => s === "exalted" || s === "own" || s === "moolatrikona";
const standingWords = (s: Standing | null) => (s ? STANDING_LABEL[s] : "a node, no dignity");
const minutes = (m: number) => (m >= 120 ? `${(m / 60).toFixed(1)} hours` : m >= 10 ? `${Math.round(m)} minutes` : `${m.toFixed(1)} minutes`);

export function vargaReadings(f: ChartFacts, moment: BirthMoment | null): VargaReading[] {
  const rate = moment ? lagnaRate(moment) : null;
  const place = (id: GrahaId, n: number) => f.planets[id].vargas.find((v) => v.n === n)!;

  return VARGAS.map((v): VargaReading => {
    const n = v.n;
    const def = VARGA_PURPOSES[n];
    const lagna = vargaSign(f.lagna.lon, n);
    const lagnaLord = SIGN_LORD[lagna];
    const ll = place(lagnaLord, n);
    const inSign = (sign: number) => Object.values(f.planets).filter((p) => place(p.id, n).sign === sign).map((p) => p.id);

    const houses: VargaHouse[] = (n === 1 ? [] : def.houses).map((h) => {
      const sign = (lagna + h - 1) % 12;
      const lord = SIGN_LORD[sign];
      const lp = place(lord, n);
      return { house: h, sign, lord, lordHouse: lp.house, lordStanding: lp.standing, occupants: inSign(sign) };
    });
    const karakas = def.karakas.map((id) => {
      const p = place(id, n);
      return { id, sign: p.sign, house: p.house, standing: p.standing };
    });
    const exalted = PLANETS_7.filter((id) => place(id, n).standing === "exalted");
    const own = PLANETS_7.filter((id) => place(id, n).standing === "own" || place(id, n).standing === "moolatrikona");
    const debilitated = PLANETS_7.filter((id) => place(id, n).standing === "debilitated");

    // Support for the purpose (tool synthesis).
    let support: VargaReading["support"] = null;
    if (houses.length) {
      const points: Array<{ text: string; points: number }> = [];
      const add = (text: string, p: number) => { if (p) points.push({ text, points: p }); };
      for (const h of houses) {
        add(`D${n} ${ordinal(h.house)} lord ${h.lord} ${standingWords(h.lordStanding)}`, GOOD(h.lordStanding) ? 1 : h.lordStanding === "debilitated" ? -1 : 0);
        add(`D${n} ${ordinal(h.house)} lord in the ${ordinal(h.lordHouse)} of D${n}`, KENDRA_TRIKONA.includes(h.lordHouse) ? 1 : DUSTHANA.includes(h.lordHouse) ? -1 : 0);
        for (const id of h.occupants) {
          const benefic = f.planets[id].natural === "benefic";
          add(`${id} (natural ${f.planets[id].natural}) in the D${n} ${ordinal(h.house)}`, benefic || UPACHAYA.includes(h.house) ? 1 : -1);
        }
      }
      for (const k of karakas) add(`Karaka ${k.id} ${standingWords(k.standing)} in D${n}`, GOOD(k.standing) ? 1 : k.standing === "debilitated" ? -1 : 0);
      const score = points.reduce((s, p) => s + p.points, 0);
      support = { score, label: score >= 2 ? "supports" : score <= -1 ? "does not support" : "mixed", points };
    }
    const d1 = (n === 1 ? [] : def.houses).map((h) => ({ house: h, capacity: houseCapacity(f.houses[h - 1], f) }));

    const sensitivity = rate && rate > 0
      ? { earlier: degreesToChange(f.lagna.lon, n, -1) / rate, later: degreesToChange(f.lagna.lon, n, 1) / rate }
      : null;

    // ---- Synthesis (tool wording) ----
    const synthesis: Rich[] = [];
    synthesis.push([
      b(`D${n} ${v.name}`), ` is read for ${def.purpose} (commonly taught). Its Lagna is `, b(SIGNS[lagna]),
      `; the Lagna lord ${lagnaLord} is in the ${ordinal(ll.house)} of D${n}, ${standingWords(ll.standing)}.`,
    ]);
    if (n === 2) {
      const sun = inSign(4);
      const moon = inSign(3);
      synthesis.push([`In the Sun's hora (Leo): ${sun.length ? listWords(sun) : "no planet"}. In the Moon's hora (Cancer): ${moon.length ? listWords(moon) : "no planet"}.`]);
    }
    for (const h of houses) {
      synthesis.push([
        `The ${ordinal(h.house)} house of D${n} is ${SIGNS[h.sign]}; its lord `, b(h.lord),
        ` is in the ${ordinal(h.lordHouse)} of D${n}, ${standingWords(h.lordStanding)}`,
        h.occupants.length ? `; ${listWords(h.occupants)} ${h.occupants.length > 1 ? "occupy" : "occupies"} it.` : "; no planet occupies it.",
      ]);
    }
    if (karakas.length) {
      synthesis.push([`Significator${karakas.length > 1 ? "s" : ""}: ${karakas.map((k) => `${k.id} in ${SIGNS[k.sign]}, the ${ordinal(k.house)} of D${n}, ${standingWords(k.standing)}`).join("; ")}.`]);
    }
    if (support && d1.length) {
      // D1's promise for these houses: good if one is well supported and none is under pressure,
      // poor if every one is under pressure, otherwise mixed.
      const labels = d1.map((x) => x.capacity.label);
      const d1Tone = labels.every((l) => l === "under pressure") ? "poor"
        : labels.includes("well supported") && !labels.includes("under pressure") ? "good" : "mixed";
      const vGood = support.label === "supports";
      const vBad = support.label === "does not support";
      synthesis.push([
        "Read with D1 (tool synthesis): in D1 the ",
        d1.map((x) => `${ordinal(x.house)} house is ${x.capacity.label} (${scoreText(x.capacity.score)})`).join(" and the "),
        `; D${n} `, b(`${support.label} (${scoreText(support.score)})`), ". ",
        !vGood && !vBad ? `D${n} neither clearly confirms nor contradicts D1.`
          : d1Tone === "good" ? (vGood ? `D${n} confirms what D1 promises.` : `D${n} qualifies the D1 promise: what D1 shows may come with delay or effort.`)
          : d1Tone === "mixed" ? (vGood ? `D${n} strengthens a mixed D1 picture.` : `D${n} adds weight to the difficulties D1 shows.`)
          : vGood ? `D${n} softens the D1 picture, but it cannot give what D1 does not promise.` : "Both charts point the same way.",
      ]);
    }
    if (exalted.length || own.length || debilitated.length) {
      synthesis.push([
        `In D${n}: `,
        [exalted.length ? `exalted ${listWords(exalted)}` : "", own.length ? `own sign ${listWords(own)}` : "", debilitated.length ? `debilitated ${listWords(debilitated)}` : ""].filter(Boolean).join("; "),
        ".",
      ]);
    }
    if (sensitivity) {
      const least = Math.min(sensitivity.earlier, sensitivity.later);
      synthesis.push([
        `The D${n} Lagna stays ${SIGNS[lagna]} if the birth time is up to about ${minutes(sensitivity.earlier)} earlier or ${minutes(sensitivity.later)} later.`,
        least < 2 ? " This chart is very sensitive to the birth time: rely on it only after the time is confirmed."
          : least < 5 ? " This chart is sensitive to the birth time; check the time before relying on it." : "",
      ]);
    } else {
      synthesis.push(["How sensitive this chart is to the birth time needs a birth time and place."]);
    }
    return {
      n, name: v.name, purpose: def.purpose, lagna, lagnaLord, lagnaLordHouse: ll.house, lagnaLordStanding: ll.standing,
      houses, karakas, exalted, own, debilitated, support, d1, sensitivity, synthesis,
    };
  });
}
