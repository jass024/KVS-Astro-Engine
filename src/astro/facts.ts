// Chart facts: everything the Interpretation page says about a planet or a house, gathered
// ONCE per chart from results the engine already calculates. Nothing here is a new
// astrological rule. It reads positions, lordships, functional nature, dignity, aspects
// (shared table in aspects.ts), Jaimini rashi drishti, Shadbala, Vimshopaka, Ashtakavarga,
// the 16 divisional charts, chara karakas, arudhas, formed yogas and doshas, and the
// Vimshottari Mahadashas, and puts them side by side.
//
// Conventions (also listed in Settings & assumptions):
//   - Natural benefics: Jupiter, Venus, the waxing Moon, and Mercury unless it is joined by a
//     malefic (Phaladeepika 2.27, Brihat Jataka 2.5; astro/nature.ts). The Life areas tab uses
//     the same rule; Shadbala's Drik Bala keeps its own documented convention.
//   - Conjunction = same sign (whole-sign); the degree gap is shown alongside.
//   - Rahu and Ketu take the functional nature of their dispositor, as on the daśā cards.

import { diff180 } from "./angles";
import { arudhaPadas } from "./arudha";
import { aspectHouses, signCount } from "./aspects";
import { ashtakavarga } from "./ashtakavarga";
import { avasthasOf, type Avasthas } from "./avasthas";
import { dignityOf, type Chart, type GrahaPosition } from "./chart";
import { COMBUSTION_ORBS, GRAHAS, NAKSHATRAS, NAKSHATRA_LORD_CYCLE, SIGN_LORD, VARGAS, type GrahaId, type NodeAspectOption } from "./constants";
import type { DashaPeriod } from "./dasha";
import { detectedYogas, findDoshas } from "./doshas";
import { condition, functionalNature, housesRuled, type Condition, type FunctionalNature } from "./interpretation";
import { rashiDrishti } from "./jaimini";
import { charaKarakas, type KarakaScheme } from "./karakas";
import { drishtiValue, MOOLATRIKONA, type PlanetShadbala, type ShadbalaResult } from "./shadbala";
import { compoundRelation, vimshopakaBala, type Dignity, type Planet7, type VimshopakaResult } from "./strength";
import { vargaSign } from "./vargas";
import { naturalNature } from "./nature";
import type { YogaResult } from "./yogas";
import { planetaryWars, type PlanetaryWar, type WarRule } from "./yuddha";

export type NaturalNature = "benefic" | "malefic";

/**
 * Standing of a planet in a sign: by sign only for exaltation, debilitation and own sign;
 * moolatrikona by its degree range (D1 only); otherwise the compound (natural + temporal)
 * relationship with the sign's lord.
 */
export type Standing = "exalted" | "debilitated" | "moolatrikona" | "own" | Exclude<Dignity, "own">;

export const STANDING_LABEL: Record<Standing, string> = {
  exalted: "exalted", debilitated: "debilitated", moolatrikona: "in its moolatrikona", own: "in its own sign",
  greatFriend: "in a great friend's sign", friend: "in a friend's sign", neutral: "in a neutral sign",
  enemy: "in an enemy's sign", greatEnemy: "in a great enemy's sign",
};

/** Exalted, moolatrikona, own and friendly signs count as good; debilitated and enemy signs as weak. */
export function standingTone(s: Standing | null): 1 | 0 | -1 {
  if (!s || s === "neutral") return 0;
  return s === "exalted" || s === "moolatrikona" || s === "own" || s === "greatFriend" || s === "friend" ? 1 : -1;
}

export interface VargaPlace {
  n: number;
  name: string;
  sign: number;
  /** House counted from the Lagna of the same divisional chart. */
  house: number;
  /** null for Rahu and Ketu (no dignity is assigned to the nodes). */
  standing: Standing | null;
}

export interface AspectLink {
  from: GrahaId;
  to: GrahaId;
  /** 3, 4, 5, 7, 8, 9 or 10: the aspect counted by sign from the aspecting planet. */
  nth: number;
  special: boolean;
  /** Degree-based strength, 0-60 virupas (sputa drishti, as in Drik Bala); null for Rahu and Ketu. */
  value: number | null;
  /** The other planet aspects back. */
  mutual: boolean;
}

export interface Conjunct {
  with: GrahaId;
  /** Degrees between the two (0-30, same sign). */
  gap: number;
  /** How this planet regards the other (compound relationship); null when a node is involved. */
  relation: Dignity | null;
}

export interface AspectCast {
  nth: number;
  house: number;
  sign: number;
  special: boolean;
  planets: GrahaId[];
}

export interface PlanetFacts {
  id: GrahaId;
  g: GrahaPosition;
  natural: NaturalNature;
  functional: FunctionalNature;
  /** Houses ruled (none for the nodes). */
  rules: number[];
  /** Lord of the sign it occupies. */
  dispositor: GrahaId;
  /** Planet → its dispositor → … ending at a planet in its own sign, or where the chain repeats. */
  dispositorChain: GrahaId[];
  dispositorChainEnd: "own sign" | "loop";
  nakshatraLord: GrahaId;
  /** Planet → its nakshatra lord → that planet's nakshatra lord … until a repeat. */
  nakshatraChain: GrahaId[];
  /** Planets placed in nakshatras ruled by this planet. */
  inItsNakshatras: GrahaId[];
  condition: Condition;
  standing: Standing | null;
  conjunctions: Conjunct[];
  aspectsCast: AspectCast[];
  aspectsReceived: AspectLink[];
  /** Planets aspecting its sign by Jaimini rashi drishti (kept apart from the Parashari aspects). */
  jaiminiFrom: GrahaId[];
  /** Degrees from the Sun (null for the Sun). */
  sunGap: number | null;
  /** Combustion orb that applies (null for the Sun, Rahu and Ketu). */
  combustOrb: number | null;
  shadbala: PlanetShadbala | null;
  vimshopaka: VimshopakaResult | null;
  /** Bindus in the planet's own Bhinnashtakavarga, in the sign it occupies (null for the nodes). */
  bavBindus: number | null;
  /** Sarvashtakavarga of the sign it occupies. */
  savBindus: number;
  vargas: VargaPlace[];
  karaka: string | null;
  /** Formed yogas and doshas whose evidence names this planet. */
  yogas: YogaResult[];
  maha: DashaPeriod | null;
  /** Baladi and Jagradadi avasthas; null for Rahu and Ketu. */
  avasthas: Avasthas | null;
  /** The planetary war it takes part in, if any. */
  war: PlanetaryWar | null;
}

export interface HouseFacts {
  house: number;
  sign: number;
  lord: GrahaId;
  occupants: GrahaId[];
  aspectedBy: Array<{ id: GrahaId; nth: number; special: boolean }>;
  jaiminiFrom: GrahaId[];
  sav: number;
  /** Nakshatras that fall inside the sign, with the degrees they cover in it. */
  nakshatras: Array<{ index: number; name: string; lord: GrahaId; from: number; to: number }>;
}

export interface ChartFacts {
  chart: Chart;
  lagna: { sign: number; deg: number; lon: number; lord: GrahaId; nakshatraLord: GrahaId; d9: number; d10: number };
  planets: Record<GrahaId, PlanetFacts>;
  /** Index 0 is the 1st house. */
  houses: HouseFacts[];
  aspects: AspectLink[];
  /** A1 … A12 (index 0 = Arudha Lagna, 11 = Upapada). */
  arudhas: number[];
  waxingMoon: boolean;
  nodeAspects: NodeAspectOption;
  conjunctionOrb: number;
  /** Shadbala needs the birth place; without it, strength falls back to Vimshopaka Bala. */
  strengthSource: "shadbala" | "vimshopaka";
  /** Every formed yoga (D1, D9, Jaimini) and dosha, in that order. */
  yogas: YogaResult[];
  mahas: DashaPeriod[] | null;
  /** Planetary wars (two of Mars to Saturn within 1°) with the winner by the chosen rule. */
  wars: PlanetaryWar[];
  warRule: WarRule;
}

export interface FactsInput {
  chart: Chart;
  shadbala: ShadbalaResult | null;
  nodeAspects: NodeAspectOption;
  karakaScheme: KarakaScheme;
  mahas: DashaPeriod[] | null;
  /** Orb in degrees for calling a same-sign pair "close". */
  conjunctionOrb: number;
  /** Birth moment (for planetary-war latitude and brightness); null for typed-in positions. */
  birthUtc?: Date | null;
  /** Who wins a planetary war (setting); default: northern latitude. */
  warRule?: WarRule;
}

const isNode = (id: GrahaId) => id === "Rahu" || id === "Ketu";

/** Standing of one of the seven planets in a sign (degree needed for moolatrikona; D1 only). */
export function standingIn(id: GrahaId, sign: number, deg: number | null, d1SignOf: (id: GrahaId) => number): Standing | null {
  if (isNode(id)) return null;
  const d = dignityOf(id, sign);
  if (d) return d;
  const mt = MOOLATRIKONA[id as Planet7];
  if (deg !== null && sign === mt[0] && deg >= mt[1] && deg < mt[2]) return "moolatrikona";
  if (SIGN_LORD[sign] === id) return "own";
  return compoundRelation(id as Planet7, SIGN_LORD[sign] as Planet7, d1SignOf) as Standing;
}

export function chartFacts(input: FactsInput): ChartFacts {
  const { chart, shadbala, nodeAspects, karakaScheme, mahas, conjunctionOrb } = input;
  const lagna = chart.ascendant.sign;
  const g = (id: GrahaId) => chart.grahas.find((x) => x.id === id)!;
  const signOf = (id: GrahaId) => g(id).sign;
  const lonOf = (id: GrahaId) => g(id).lon;
  const waxingMoon = (g("Moon").lon - g("Sun").lon + 360) % 360 < 180;
  // Phaladeepika 2.27 / Brihat Jataka 2.5: Mercury joined with a malefic is a malefic (astro/nature.ts).
  const natural = (id: GrahaId): NaturalNature => naturalNature(id, chart);

  const av = ashtakavarga(signOf, lagna);
  const vimshopaka = vimshopakaBala(lonOf);
  const karakas = charaKarakas(lonOf, karakaScheme);
  const detected = detectedYogas(chart);
  const tagged = (list: YogaResult[], chartName: string) => list.map((y) => ({ ...y, name: `${y.name}${chartName}` }));
  const yogas: YogaResult[] = [
    ...detected.rashi,
    ...tagged(detected.navamsha, " (D9)"),
    ...detected.jaimini.map((y) => (y.group.endsWith("D9") && !y.name.includes("D9") ? { ...y, name: `${y.name} (D9)` } : y)),
    ...findDoshas(chart),
  ];
  const lagnaD = { d9: vargaSign(chart.ascendant.lon, 9), d10: vargaSign(chart.ascendant.lon, 10) };
  const warRule = input.warRule ?? "latitude";
  const wars = planetaryWars(chart, input.birthUtc ?? null, warRule);

  // ---- Aspects by sign (Parashari), with the degree-based value for the seven planets ----
  const aspects: AspectLink[] = [];
  for (const a of chart.grahas) {
    for (const b of chart.grahas) {
      if (a.id === b.id) continue;
      const nth = signCount(a.sign, b.sign);
      if (!aspectHouses(a.id, nodeAspects).includes(nth)) continue;
      aspects.push({
        from: a.id, to: b.id, nth, special: nth !== 7,
        value: isNode(a.id) || isNode(b.id) ? null : drishtiValue(b.lon - a.lon, a.id),
        mutual: aspectHouses(b.id, nodeAspects).includes(signCount(b.sign, a.sign)),
      });
    }
  }

  const planets = {} as Record<GrahaId, PlanetFacts>;
  for (const id of GRAHAS) {
    const p = g(id);
    const dispositor = SIGN_LORD[p.sign];

    // Dispositor chain: follow sign lords until a planet sits in its own sign or a planet repeats.
    const dispositorChain: GrahaId[] = [id];
    let end: PlanetFacts["dispositorChainEnd"] = "loop";
    for (;;) {
      const current = dispositorChain[dispositorChain.length - 1];
      const next = SIGN_LORD[signOf(current)];
      if (next === current) { end = "own sign"; break; }
      if (dispositorChain.includes(next)) { dispositorChain.push(next); break; }
      dispositorChain.push(next);
    }
    const nakshatraChain: GrahaId[] = [id];
    for (;;) {
      const next = g(nakshatraChain[nakshatraChain.length - 1]).nakshatra.lord as GrahaId;
      nakshatraChain.push(next);
      if (nakshatraChain.indexOf(next) !== nakshatraChain.length - 1) break;
    }

    const functional: FunctionalNature = isNode(id)
      ? (() => {
          const base = functionalNature(dispositor as Planet7, lagna);
          return { cls: base.cls, houses: [], reason: `acts for its dispositor ${dispositor}: ${base.reason}` };
        })()
      : functionalNature(id as Planet7, lagna);

    const conjunctions: Conjunct[] = chart.grahas
      .filter((o) => o.id !== id && o.sign === p.sign)
      .map((o) => ({
        with: o.id,
        gap: Math.abs(diff180(o.lon, p.lon)),
        relation: isNode(id) || isNode(o.id) ? null : compoundRelation(id as Planet7, o.id as Planet7, signOf),
      }))
      .sort((a, b) => a.gap - b.gap);

    const aspectsCast: AspectCast[] = aspectHouses(id, nodeAspects).map((nth) => {
      const sign = (p.sign + nth - 1) % 12;
      return {
        nth, sign, house: signCount(lagna, sign), special: nth !== 7,
        planets: chart.grahas.filter((o) => o.sign === sign && o.id !== id).map((o) => o.id),
      };
    });

    const vargas: VargaPlace[] = VARGAS.map((v) => {
      const sign = vargaSign(p.lon, v.n);
      return {
        n: v.n, name: v.name, sign,
        house: signCount(vargaSign(chart.ascendant.lon, v.n), sign),
        standing: standingIn(id, sign, v.n === 1 ? p.deg : null, signOf),
      };
    });

    const name = new RegExp(`\\b${id}\\b`);
    const orb = COMBUSTION_ORBS[id];
    planets[id] = {
      id, g: p,
      natural: natural(id),
      functional,
      rules: isNode(id) ? [] : housesRuled(id, lagna),
      dispositor,
      dispositorChain,
      dispositorChainEnd: end,
      nakshatraLord: p.nakshatra.lord as GrahaId,
      nakshatraChain,
      inItsNakshatras: chart.grahas.filter((o) => o.nakshatra.lord === id).map((o) => o.id),
      condition: condition(p, chart, shadbala),
      standing: standingIn(id, p.sign, p.deg, signOf),
      conjunctions,
      aspectsCast,
      aspectsReceived: aspects.filter((a) => a.to === id),
      jaiminiFrom: chart.grahas.filter((o) => o.id !== id && rashiDrishti(o.sign, p.sign)).map((o) => o.id),
      sunGap: id === "Sun" ? null : Math.abs(diff180(p.lon, g("Sun").lon)),
      combustOrb: orb ? (p.retrograde ? orb.retro : orb.direct) : null,
      shadbala: shadbala?.planets.find((s) => s.planet === id) ?? null,
      vimshopaka: vimshopaka.find((v) => v.planet === id) ?? null,
      bavBindus: isNode(id) ? null : av.bav[id as Planet7][p.sign],
      savBindus: av.sav[p.sign],
      vargas,
      karaka: karakas.find((k) => k.graha === id)?.karaka ?? null,
      yogas: yogas.filter((y) => y.evidence.some((e) => name.test(e))),
      maha: mahas?.find((m) => m.lord === id) ?? null,
      avasthas: avasthasOf(id, p.sign, p.deg),
      war: wars.find((w) => w.a.id === id || w.b.id === id) ?? null,
    };
  }

  const houses: HouseFacts[] = [];
  for (let h = 1; h <= 12; h++) {
    const sign = (lagna + h - 1) % 12;
    const nakshatras: HouseFacts["nakshatras"] = [];
    for (let i = 0; i < 27; i++) {
      const start = (i * 40) / 3;
      const from = Math.max(start, sign * 30);
      const to = Math.min(start + 40 / 3, sign * 30 + 30);
      if (to - from > 1e-9) {
        nakshatras.push({ index: i, name: NAKSHATRAS[i], lord: NAKSHATRA_LORD_CYCLE[i % 9] as GrahaId, from: from - sign * 30, to: to - sign * 30 });
      }
    }
    houses.push({
      house: h, sign, lord: SIGN_LORD[sign],
      occupants: chart.grahas.filter((o) => o.sign === sign).map((o) => o.id),
      aspectedBy: chart.grahas
        .filter((o) => o.sign !== sign && aspectHouses(o.id, nodeAspects).includes(signCount(o.sign, sign)))
        .map((o) => ({ id: o.id, nth: signCount(o.sign, sign), special: signCount(o.sign, sign) !== 7 })),
      jaiminiFrom: chart.grahas.filter((o) => rashiDrishti(o.sign, sign)).map((o) => o.id),
      sav: av.sav[sign],
      nakshatras,
    });
  }

  return {
    chart,
    lagna: {
      sign: lagna, deg: chart.ascendant.deg, lon: chart.ascendant.lon, lord: SIGN_LORD[lagna],
      nakshatraLord: chart.ascendant.nakshatra.lord as GrahaId, ...lagnaD,
    },
    planets, houses, aspects,
    arudhas: arudhaPadas(lagna, signOf),
    waxingMoon, nodeAspects, conjunctionOrb,
    strengthSource: shadbala ? "shadbala" : "vimshopaka",
    yogas, mahas, wars, warRule,
  };
}
