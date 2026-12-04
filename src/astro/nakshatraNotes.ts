// Nakshatra-based specialities of a chart. Only what is present is returned.
//
// IMPORTANT: these are general, widely taught nakshatra principles. They are NOT taken from
// the book "Nakshatra Chintamani": that text is not part of the project's reference material,
// and its rules must not be reconstructed from memory. Rules from the book can be added to
// this file once the astrologer supplies them.

import type { Chart } from "./chart";
import { SIGNS, TARA_NAMES, type GrahaId } from "./constants";
import { taraBala } from "./gochara";
import { vargaSign } from "./vargas";
import type { YogaResult } from "./yogas";

const GENERAL = "General nakshatra principles (not from Nakshatra Chintamani)";

/** Gana of each nakshatra (index 0 = Ashwini). */
export const NAKSHATRA_GANA: readonly string[] = [
  "Deva", "Manushya", "Rakshasa", "Manushya", "Deva", "Manushya", "Deva", "Deva", "Rakshasa",
  "Rakshasa", "Manushya", "Manushya", "Deva", "Rakshasa", "Deva", "Rakshasa", "Deva", "Rakshasa",
  "Rakshasa", "Manushya", "Manushya", "Deva", "Rakshasa", "Rakshasa", "Manushya", "Manushya", "Deva",
];

// Pushkara navamsha: the two navamshas (0-based) of each element that are counted as auspicious.
const PUSHKARA_NAVAMSHA: Record<number, number[]> = { 0: [6, 8], 1: [2, 4], 2: [5, 7], 3: [0, 2] }; // fire, earth, air, water

const item = (id: string, name: string, rule: string, evidence: string[], source = GENERAL): YogaResult => ({
  id, name, group: "Nakshatra", source, rule, present: true, evidence,
});

export function nakshatraHighlights(chart: Chart): YogaResult[] {
  const out: YogaResult[] = [];
  const moon = chart.grahas.find((g) => g.id === "Moon")!;
  const points: Array<{ name: string; lon: number; nakshatra: typeof moon.nakshatra; sign: number; deg: number }> = [
    { name: "Lagna", ...chart.ascendant },
    ...chart.grahas.map((g) => ({ name: g.id as string, lon: g.lon, nakshatra: g.nakshatra, sign: g.sign, deg: g.deg })),
  ];
  const where = (p: (typeof points)[number]) => `${p.name} in ${p.nakshatra.name} pada ${p.nakshatra.pada}`;

  // Birth star.
  out.push(item("janma", "Birth star (Janma nakshatra)",
    "The Moon's nakshatra is the birth star; its lord starts the Vimshottari dasha.",
    [`${moon.nakshatra.name} pada ${moon.nakshatra.pada}, lord ${moon.nakshatra.lord}, ${NAKSHATRA_GANA[moon.nakshatra.index]} gana`]));

  // Planets in their own nakshatra.
  const own = chart.grahas.filter((g) => g.nakshatra.lord === g.id);
  if (own.length) {
    out.push(item("own-star", "Planet in its own nakshatra",
      "A planet placed in a nakshatra that it rules itself.", own.map((g) => `${g.id} is in ${g.nakshatra.name}, its own nakshatra`)));
  }

  // Exchange of nakshatra lords.
  const exchange: string[] = [];
  for (let i = 0; i < chart.grahas.length; i++) {
    for (let j = i + 1; j < chart.grahas.length; j++) {
      const a = chart.grahas[i];
      const b = chart.grahas[j];
      if (a.nakshatra.lord === b.id && b.nakshatra.lord === a.id) {
        exchange.push(`${a.id} is in ${a.nakshatra.name} (lord ${b.id}) and ${b.id} is in ${b.nakshatra.name} (lord ${a.id})`);
      }
    }
  }
  if (exchange.length) {
    out.push(item("star-exchange", "Nakshatra exchange (Sookshma Parivartana)",
      "Two planets each placed in a nakshatra ruled by the other.", exchange));
  }

  // Planets (and the Lagna) sharing one nakshatra.
  const byStar = new Map<number, string[]>();
  for (const p of points) byStar.set(p.nakshatra.index, [...(byStar.get(p.nakshatra.index) ?? []), p.name]);
  const shared = [...byStar.entries()].filter(([, names]) => names.length >= 2);
  if (shared.length) {
    out.push(item("same-star", "Together in one nakshatra",
      "Two or more chart points placed in the same nakshatra.",
      shared.map(([index, names]) => `${names.join(", ")} are together in ${points.find((p) => p.nakshatra.index === index)!.nakshatra.name}`)));
  }

  // Several planets under one nakshatra lord.
  const byLord = new Map<string, string[]>();
  for (const g of chart.grahas) byLord.set(g.nakshatra.lord, [...(byLord.get(g.nakshatra.lord) ?? []), g.id]);
  const ruled = [...byLord.entries()].filter(([, names]) => names.length >= 3);
  if (ruled.length) {
    out.push(item("star-lord", "One planet rules the stars of several planets",
      "Three or more planets placed in nakshatras ruled by the same planet.",
      ruled.map(([lord, names]) => `${lord} rules the nakshatras of ${names.join(", ")}`)));
  }

  // Vargottama (same sign in D1 and D9).
  const vargottama = points.filter((p) => vargaSign(p.lon, 9) === p.sign);
  if (vargottama.length) {
    out.push(item("vargottama", "Vargottama pada",
      "A point whose nakshatra pada gives the same sign in the Navamsha as in the Rashi chart.",
      vargottama.map((p) => `${where(p)}: ${SIGNS[p.sign]} in both D1 and D9`), "Brihat Parashara Hora Shastra; Phaladeepika"));
  }

  // Pushkara navamsha.
  const pushkara = points.filter((p) => PUSHKARA_NAVAMSHA[p.sign % 4].includes(Math.min(8, Math.floor((p.deg * 3) / 10 + 1e-9))));
  if (pushkara.length) {
    out.push(item("pushkara", "Pushkara navamsha",
      "A point in one of the two auspicious navamshas of its sign (fire signs 7th and 9th, earth 3rd and 5th, air 6th and 8th, water 1st and 3rd).",
      pushkara.map((p) => `${where(p)} at ${Math.floor(p.deg)}° ${SIGNS[p.sign]}`), "Traditional (Pushkara navamsha lists, as commonly taught)"));
  }

  // Gandanta: the junction of a water sign and a fire sign.
  const gandanta = points.filter((p) => (p.sign % 4 === 3 && p.deg >= 30 - 10 / 3) || (p.sign % 4 === 0 && p.deg < 10 / 3));
  if (gandanta.length) {
    out.push(item("gandanta", "Gandanta",
      "A point in the last pada of Ashlesha, Jyeshtha or Revati, or the first pada of Magha, Mula or Ashwini (the water-fire junctions).",
      gandanta.map((p) => `${where(p)} (${SIGNS[p.sign]})`), "Traditional; widely cited in muhurta and jataka works"));
  }

  // Tara of each planet from the birth star.
  const taras = chart.grahas
    .filter((g) => g.id !== "Moon")
    .map((g) => ({ g, tara: taraBala(moon.nakshatra.index, g.nakshatra.index) }));
  const difficult = taras.filter((t) => [3, 5, 7].includes(t.tara.tara));
  const helpful = taras.filter((t) => [2, 4, 6, 8, 9].includes(t.tara.tara));
  const line = (t: (typeof taras)[number]) => `${t.g.id as GrahaId} in ${t.g.nakshatra.name}: ${t.tara.name} (${t.tara.count} from the birth star)`;
  if (helpful.length) {
    out.push(item("tara-good", "Natal planets in favourable taras",
      `Counted from the birth star: ${[2, 4, 6, 8, 9].map((n) => TARA_NAMES[n - 1]).join(", ")}.`, helpful.map(line), "Tara Bala (navatara), traditional"));
  }
  if (difficult.length) {
    out.push(item("tara-hard", "Natal planets in difficult taras",
      `Counted from the birth star: ${[3, 5, 7].map((n) => TARA_NAMES[n - 1]).join(", ")}.`, difficult.map(line), "Tara Bala (navatara), traditional"));
  }
  return out;
}
