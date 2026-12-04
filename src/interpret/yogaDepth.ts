// Section H: every formed yoga and dosha in depth. It separates two questions:
//   1. Is it FORMED? Yes: the library's rule is met (rule, source and evidence shown).
//   2. Can it GIVE RESULTS? This tool's weighing of the planets that form it: their own
//      condition (the planet capacity of the profiles), confirmation in D9, and, for Raja
//      and Dhana yogas, whether a participant also rules a dusthana.
// Cancellations are shown only where the library's rule states them (Shakata, Neecha
// Bhanga, Kemadruma's note); nothing is invented. Doshas get the same participant facts
// and the cancellation status, but no "potential" verdict.

import { GRAHAS, type GrahaId } from "../astro/constants";
import type { ChartFacts } from "../astro/facts";
import { listOrdinals, ordinal, type Rich } from "../astro/interpretation";
import type { YogaResult } from "../astro/yogas";
import { DUSTHANA, isNode, listWords, planetCapacity, scoreText, type CapacityLabel } from "./common";
import type { ReportContext } from "./planets";

const b = (text: string) => ({ b: text });

export type YogaKind = "yoga" | "jaimini" | "dosha";
export type Potential = "strong" | "moderate" | "weak";

export interface Participant {
  id: GrahaId;
  rules: number[];
  house: number;
  label: CapacityLabel;
  score: number;
  combust: boolean;
  /** Rules the 6th, 8th or 12th. */
  dusthanaLord: boolean;
}

export interface YogaDepth {
  yoga: YogaResult;
  kind: YogaKind;
  /** A Jaimini highlight (planets in the Karakamsa or around the Arudha Lagna), not a yoga. */
  highlight: boolean;
  chartName: "D1" | "D9";
  participants: Participant[];
  /** The same yoga is also formed in the other chart (D1 and D9). */
  alsoIn: "D1" | "D9" | null;
  potential: Potential | null;
  potentialPoints: Array<{ text: string; points: number }>;
  cancellation: string;
  timing: Rich;
  synthesis: Rich[];
}

const RAJA_DHANA = /^(raja|dhana)$/;

/** What the library says about cancellation, without adding rules of its own. */
function cancellationText(y: YogaResult): string {
  if (y.id === "neecha-bhanga") return "This yoga is itself the cancellation of a debilitation (the rule is given above).";
  if (y.id === "shakata") return "The library's rule includes its cancellation (the Moon in a kendra from the Lagna); it is formed, so the cancellation does not apply.";
  if (y.id === "kemadruma") {
    return y.cancelled?.length
      ? `Cancelled: ${y.cancelled.join("; ")}.`
      : "Checked and not cancelled: no planet other than the Sun joins the Moon or is in a kendra from it, and the Moon is not in a kendra from the Lagna (BPHS 37.11–13; Brihat Jataka 13.3).";
  }
  if (y.id === "mangal") return "Cancellations of Mangal Dosha differ widely between traditions and are not evaluated. The Moon and Venus positions are listed for reference.";
  if (y.id === "grahan" || y.id === "kala-sarpa") return "A modern dosha with no classical cancellation rule; none is evaluated.";
  if (/cancel/i.test(y.rule)) return "The rule above states the cancellations the library checks; others are not evaluated.";
  return "The library has no cancellation rule for this yoga, so none is evaluated.";
}

export function yogaDepth(f: ChartFacts, ctx: ReportContext): YogaDepth[] {
  return f.yogas.map((y): YogaDepth => {
    const kind: YogaKind = y.group === "Dosha" ? "dosha" : y.group.startsWith("Jaimini") ? "jaimini" : "yoga";
    const chartName: "D1" | "D9" = y.name.endsWith("(D9)") || y.group.endsWith("D9") ? "D9" : "D1";
    const highlight = kind === "jaimini" && !y.id.startsWith("jaimini-");
    const ids = GRAHAS.filter((id) => y.evidence.some((e) => new RegExp(`\\b${id}\\b`).test(e)));

    const participants: Participant[] = ids.map((id) => {
      const p = f.planets[id];
      const cap = planetCapacity(p, f);
      return {
        id, rules: p.rules, house: p.g.house, label: cap.label, score: cap.score, combust: p.condition.combust,
        dusthanaLord: p.rules.some((h) => DUSTHANA.includes(h)),
      };
    });

    const alsoIn = kind === "yoga"
      ? (f.yogas.some((o) => o !== y && o.id === y.id && (chartName === "D1" ? o.name.endsWith("(D9)") : !o.name.endsWith("(D9)")))
          ? (chartName === "D1" ? "D9" : "D1") : null)
      : null;

    // Potential (tool synthesis): only for yogas, not doshas.
    let potential: Potential | null = null;
    const potentialPoints: Array<{ text: string; points: number }> = [];
    if (kind !== "dosha" && !highlight && participants.length) {
      for (const p of participants) {
        const n = p.label === "well supported" ? 1 : p.label === "under pressure" ? -1 : 0;
        potentialPoints.push({ text: `${p.id} is ${p.label} (${scoreText(p.score)})`, points: n });
      }
      if (alsoIn) potentialPoints.push({ text: `Also formed in ${alsoIn}`, points: 1 });
      if (RAJA_DHANA.test(y.id)) {
        for (const p of participants.filter((x) => x.dusthanaLord && !x.rules.includes(1))) {
          potentialPoints.push({ text: `${p.id} also rules the ${listOrdinals(p.rules.filter((h) => DUSTHANA.includes(h)))}, a dusthana`, points: -1 });
        }
      }
      const score = potentialPoints.reduce((s, x) => s + x.points, 0);
      const anyWeak = participants.some((p) => p.label === "under pressure");
      potential = score >= 2 && !anyWeak ? "strong" : score <= -1 ? "weak" : "moderate";
    }

    // Timing: the Mahadashas of the planets that form it.
    const timing: Rich = [];
    if (!f.mahas) timing.push("Dasha timing needs a birth time.");
    else if (participants.length) {
      timing.push("Mahadashas of the planets involved: ");
      participants.forEach((p, i) => {
        const m = f.planets[p.id].maha;
        timing.push(...(i ? ["; "] : []), m ? `${p.id} ${ctx.date(m.start)} → ${ctx.date(m.end)}` : `${p.id} (outside the cycle shown)`);
        if (ctx.running.includes(p.id)) timing.push(" ", b("(a running Mahadasha or Antardasha lord now)"));
      });
      timing.push(". A yoga shows its results mainly in the periods of the planets that form it (BPHS, as commonly taught).");
    }

    // Synthesis (tool wording)
    const synthesis: Rich[] = [];
    const who = participants.map((p) => `${p.id} (${isNode(p.id) ? "a node" : `lord of the ${listOrdinals(p.rules)}`}, in the ${ordinal(p.house)})`);
    synthesis.push([
      b(y.name), y.cancelled?.length ? " is formed but cancelled" : kind === "dosha" || highlight ? " is present" : " is formed", ` in ${chartName === "D9" ? "the Navamsha" : "the Rashi chart"}`,
      who.length ? `${kind === "dosha" || highlight ? ", involving" : " by"} ${listWords(who)}.` : ".",
      alsoIn ? ` It is also formed in ${alsoIn}, which confirms it.` : "",
    ]);
    if (kind !== "dosha" && potential) {
      const weak = participants.filter((p) => p.label === "under pressure").map((p) => p.id);
      const strong = participants.filter((p) => p.label === "well supported").map((p) => p.id);
      synthesis.push([
        "Able to give results (tool synthesis): ", b(potential), ". ",
        strong.length ? `${listWords(strong)} ${strong.length > 1 ? "are" : "is"} well supported. ` : "",
        weak.length ? `${listWords(weak)} ${weak.length > 1 ? "are" : "is"} under pressure, which limits what the yoga can deliver. ` : "",
        potential === "weak" ? "Technically formed, but the planets forming it are too weak for it to give much on its own."
          : potential === "strong" ? "The planets forming it are able to deliver it."
          : "It can give results, but not fully.",
      ]);
    } else if (kind === "dosha") {
      const weak = participants.filter((p) => p.label === "under pressure").map((p) => p.id);
      const strong = participants.filter((p) => p.label === "well supported").map((p) => p.id);
      synthesis.push([
        "Planets involved: ",
        participants.map((p) => `${p.id} (${p.label})`).join("; ") || "none named",
        ". ",
        strong.length || weak.length ? "Their condition is shown for your judgement; this tool does not treat a strong or weak planet as reducing a dosha, because the texts differ." : "",
      ]);
    }
    return { yoga: y, kind, highlight, chartName, participants, alsoIn, potential, potentialPoints, cancellation: cancellationText(y), timing, synthesis };
  });
}
