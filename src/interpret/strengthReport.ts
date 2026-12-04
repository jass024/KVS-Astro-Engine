// Section G: strength and dignity side by side for the seven planets, with what each measure
// means and where it comes from. Every number is read from the engine (Shadbala, Ishta /
// Kashta, Vimshopaka, Ashtakavarga, dignity in D1 and D9); nothing is recalculated here.

import { SIGNS, type GrahaId } from "../astro/constants";
import { STANDING_LABEL, type ChartFacts } from "../astro/facts";
import type { Rich } from "../astro/interpretation";
import { PLANETS_7 } from "../astro/strength";
import { planetCapacity, SOURCES, type Capacity } from "./common";
import { WAR_RULES } from "../astro/yuddha";

const b = (text: string) => ({ b: text });

export interface StrengthRow {
  id: GrahaId;
  d1: string;
  d9: string;
  vargottama: boolean;
  retrograde: boolean;
  combust: boolean;
  shadbala: { rupas: number; ratio: number; rank: number } | null;
  ishta: number | null;
  kashta: number | null;
  vimshopaka: number;
  bav: number;
  baladi: string;
  jagradadi: string;
  /** "won against Mars", "defeated by Saturn", "undecided" or "". */
  war: string;
  capacity: Capacity;
  line: Rich;
}

export interface StrengthReport {
  rows: StrengthRow[];
  measures: Array<{ name: string; text: string; source: string }>;
}

function vimshopakaBand(v: number): string {
  return v >= 15 ? "full results" : v >= 10 ? "medium results" : v >= 5 ? "small results" : "very small results";
}

export function strengthReport(f: ChartFacts): StrengthReport {
  const ranked = PLANETS_7
    .map((id) => f.planets[id].shadbala)
    .filter((s): s is NonNullable<typeof s> => s !== null)
    .sort((a, c) => c.ratio - a.ratio)
    .map((s) => s.planet as GrahaId);

  const rows: StrengthRow[] = PLANETS_7.map((id) => {
    const p = f.planets[id];
    const d9 = p.vargas.find((v) => v.n === 9)!;
    const s = p.shadbala;
    const v = p.vimshopaka!.score.Shodashavarga;
    const cap = planetCapacity(p, f);
    const line: Rich = [b(id), ` is ${STANDING_LABEL[p.standing!]} in ${SIGNS[p.g.sign]}`];
    if (s) {
      line.push(s.ratio >= 1 ? `, meets its Shadbala minimum (${s.ratio.toFixed(2)}×)` : `, falls short of its Shadbala minimum (${s.ratio.toFixed(2)}×)`);
      line.push(`; Ishta ${s.ishta.toFixed(1)} against Kashta ${s.kashta.toFixed(1)}`,
        s.ishta > s.kashta ? ", so its results lean auspicious" : s.ishta < s.kashta ? ", so its results lean difficult" : "");
    }
    line.push(`; Vimshopaka ${v.toFixed(1)} of 20 (${vimshopakaBand(v)}); overall `, b(cap.label), ".");
    return {
      id,
      d1: STANDING_LABEL[p.standing!],
      d9: `${SIGNS[d9.sign]}${d9.standing ? `, ${STANDING_LABEL[d9.standing]}` : ""}`,
      vargottama: p.condition.vargottama,
      retrograde: p.g.retrograde,
      combust: p.condition.combust,
      shadbala: s ? { rupas: s.rupas, ratio: s.ratio, rank: ranked.indexOf(id) + 1 } : null,
      ishta: s ? s.ishta : null,
      kashta: s ? s.kashta : null,
      vimshopaka: v,
      bav: p.bavBindus!,
      baladi: p.avasthas!.baladi,
      jagradadi: p.avasthas!.jagradadi,
      war: !p.war ? "" : !p.war.winner ? "undecided"
        : p.war.winner === id ? `won against ${p.war.a.id === id ? p.war.b.id : p.war.a.id}` : `defeated by ${p.war.winner}`,
      capacity: cap,
      line,
    };
  });

  const measures = [
    { name: "Shadbala", text: "Six sources of strength added together: position (Sthana), direction (Dig), time (Kala), motion (Cheshta), natural (Naisargika) and aspects (Drik). Shown in rupas and as a ratio of each planet's required minimum; 1.00× or more meets the minimum. The full breakdown is on the Strengths page.", source: SOURCES.shadbala },
    { name: "Ishta and Kashta Phala", text: "Worked from the exaltation (Uchcha) and motional (Cheshta) strengths, each out of 60. A higher Ishta leans towards auspicious results in the planet's periods, a higher Kashta towards difficult ones.", source: SOURCES.ishta },
    { name: "Exaltation and debilitation", text: "Judged by sign. A debilitated planet whose debilitation is cancelled (Neecha Bhanga, in the yoga library) is noted.", source: SOURCES.dignity },
    { name: "Own, friendly and enemy signs", text: "Compound relationship: natural friendship plus temporal friendship (planets 2nd, 3rd, 4th, 10th, 11th and 12th from each other are temporal friends). Moolatrikona uses its degree range in D1.", source: SOURCES.dignity },
    { name: "Vargottama", text: "The same sign in D1 and D9.", source: SOURCES.vargottama },
    { name: "Retrogression", text: "Shown, and counted in Cheshta Bala, but not scored as good or bad elsewhere: the texts differ on what it changes.", source: "BPHS, Cheshta Bala; interpretations differ" },
    { name: "Combustion", text: "Within the classical orb from the Sun: Moon 12°, Mars 17°, Mercury 14° (12° retrograde), Jupiter 11°, Venus 10° (8° retrograde), Saturn 15°.", source: SOURCES.combust },
    { name: "Vimshopaka Bala", text: "Dignity across the 16 divisional charts, out of 20.", source: SOURCES.vimshopaka },
    { name: "Ashtakavarga", text: "Bindus (out of 8) in the planet's own Bhinnashtakavarga, in the sign it occupies; 4 or more is the usual mark of a helpful sign.", source: "BPHS, Ashtakavarga" },
    { name: "Avasthas", text: "Baladi (age, by 6° parts; reversed in even signs): Bala gives about a quarter of the results, Kumara half, Yuva full, Vriddha negligible, Mrita none. Jagradadi: Jagrat (own or exaltation sign) full, Swapna (friend's or neutral sign) medium, Sushupti (enemy's sign or debilitation) none (BPHS 45.3–6). Shown, not scored. Deeptadi, Lajjitadi and Shayanadi are not calculated: their definitions differ between texts, so they wait for the text you follow.", source: SOURCES.avastha },
    { name: "Planetary war", text: `Two of Mars, Mercury, Jupiter, Venus and Saturn within 1°. Winner rule in use: ${WAR_RULES[f.warRule].toLowerCase()} (a setting in the Conjunctions section). The winner scores +1 and the defeated planet −1 in the weighing. Shadbala's Yuddha Bala is still not computed.`, source: SOURCES.yuddha },
  ];
  return { rows, measures };
}
