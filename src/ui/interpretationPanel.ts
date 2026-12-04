// The Interpretation page: the chart summary (a short report) and the current Vimshottari
// dasha as stacked cards, Mahadasha down to Prana. All text comes from the interpretation engine.

import type { Chart } from "../astro/chart";
import type { DashaPeriod } from "../astro/dasha";
import type { DetectedYogas } from "../astro/doshas";
import { chartSummary, ordinal, readRunningDasha, type Rich } from "../astro/interpretation";
import type { ShadbalaResult } from "../astro/shadbala";
import { formatLocal } from "../astro/time";
import { escapeHtml } from "./panels";

const LEVELS = ["Mahādaśā", "Antardaśā", "Pratyantardaśā", "Sūkṣma daśā", "Prāṇa daśā"];

export function rich(parts: Rich): string {
  return parts.map((p) => (typeof p === "string" ? escapeHtml(p) : `<b>${escapeHtml(p.b)}</b>`)).join("");
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function renderSummary(chart: Chart, shadbala: ShadbalaResult | null, yogas: DetectedYogas, doshaCount: number): string {
  const s = chartSummary(chart, shadbala);
  const c = yogas.counts;
  const breakdown = [
    c.rashi ? `${c.rashi} in D1` : "", c.navamsha ? `${c.navamsha} in D9` : "", c.jaimini ? `${c.jaimini} Jaimini` : "",
  ].filter(Boolean).join(", ");
  return (
    `<p>${rich(s.ascendant)}</p>` +
    `<p>${rich(s.lagnaLord)}</p>` +
    `<p>${rich(s.moon)}</p>` +
    `<p>${rich(s.strength)}</p>` +
    `<p><button type="button" class="count-link" data-goto="yogas">${plural(c.total, "yoga")}</button>` +
    (breakdown ? ` <span class="muted">(${breakdown})</span>` : "") +
    ` and <button type="button" class="count-link" data-goto="doshas">${plural(doshaCount, "dosha")}</button> detected — details below.</p>` +
    `<details class="report-notes"><summary>How this summary is worked out</summary><ul class="factor-list">` +
    `<li>Sign nature (movable, fixed, dual; element) and the Kalapurusha body areas: Brihat Parashara Hora Shastra.</li>` +
    `<li>Temperament keywords, house meanings and nakshatra keywords: general descriptions as commonly taught. Nakshatra deities and symbols are traditional.</li>` +
    `<li>Conditions (dignity, vargottama, combust, retrograde) and Shadbala come from this chart's calculations. "Friend's" or "enemy's" sign uses natural plus temporal friendship.</li>` +
    `<li>Strongest and weakest planets: Shadbala total ÷ required minimum. Without a birth place, Vimshopaka Bala (16 charts, out of 20) is used and the text says so.</li>` +
    `<li>Yogas counted: those formed in D1 and D9, plus Jaimini Raja Yogas. Kemadruma, Guru-Chandala and Kala Sarpa are counted as doshas.</li>` +
    `</ul></details>`
  );
}

export function renderDashaCards(
  running: DashaPeriod[], chart: Chart, shadbala: ShadbalaResult | null, offsetMinutes: number,
): string {
  if (running.length === 0) {
    return `<p class="legend">No Vimshottari period runs on the selected date for this chart.</p>`;
  }
  const readings = readRunningDasha(running, chart, shadbala);
  return readings
    .map((r, i) => {
      const badge = r.badge.toLowerCase();
      const areas = r.activates.map((a) => `${escapeHtml(a.area)} (${ordinal(a.house)})`).join(" · ");
      return (
        `<article class="dcard" style="--level:${i}">` +
        `<div class="dcard-top">` +
        `<span class="dc-level">${LEVELS[i] ?? `Level ${i + 1}`}</span>` +
        `<span class="dc-planet">${r.planet}</span>` +
        `<span class="dc-badge dc-${badge}" title="This tool's summary of the lord's functional nature, dignity and combustion">${r.badge}</span>` +
        `<span class="dc-dates">${formatLocal(r.period.start, offsetMinutes, false)} → ${formatLocal(r.period.end, offsetMinutes, false)}</span>` +
        `</div>` +
        `<p class="dc-text">${rich(r.text)}</p>` +
        `<p class="dc-areas">Activates: ${areas}</p>` +
        `</article>`
      );
    })
    .join("") +
    `<details class="report-notes"><summary>How the badges are decided</summary><ul class="factor-list">` +
    `<li>The badge is <b>this tool's own summary</b>, not a classical term. Points: yogakaraka +2, functional benefic +1, neutral or mixed 0, functional malefic −1; ` +
    `exalted, moolatrikona or own sign +1; debilitated −1; combust −1. 1 or more is Supportive, −1 or less is Challenging, 0 is Neutral (Mixed when the lord is a trikona lord that also rules a difficult house).</li>` +
    `<li>Functional nature by lordship for this Lagna (BPHS, as commonly summarised): the Lagna lord is always benefic; a lord of both a kendra and a trikona is a yogakaraka; ` +
    `a trikona lord is benefic, or mixed if it also rules the 3rd, 6th, 8th or 11th; a lord of the 3rd, 6th, 8th or 11th is malefic; a lord of only kendras, or only the 2nd or 12th, is neutral. ` +
    `The Sun and Moon carry no blemish from ruling the 8th. Rahu and Ketu take the nature of the lord of the sign they occupy.</li>` +
    `<li>"Activates" lists the houses the lord rules and the house it occupies, with their usual meanings.</li>` +
    `</ul></details>`;
}

/** Pages listed in the navigation that are not built yet: said plainly, with what they need. */
export function renderPlaceholder(kind: "varshaphala" | "prashna"): string {
  // A sun disc with a year ring (Varshaphala) or a question in a star (Prashna).
  const icon = kind === "varshaphala"
    ? `<svg viewBox="0 0 96 96" class="empty-icon" aria-hidden="true"><circle cx="48" cy="48" r="40" class="ei-ring"/><circle cx="48" cy="48" r="32" class="ei-dash"/>` +
      `<circle cx="48" cy="48" r="13" class="ei-sun"/>` +
      Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6;
        return `<line x1="${(48 + 18 * Math.sin(a)).toFixed(1)}" y1="${(48 - 18 * Math.cos(a)).toFixed(1)}" x2="${(48 + 25 * Math.sin(a)).toFixed(1)}" y2="${(48 - 25 * Math.cos(a)).toFixed(1)}" class="ei-ray"/>`;
      }).join("") +
      `<circle cx="48" cy="8" r="4" class="ei-sun"/></svg>`
    : `<svg viewBox="0 0 96 96" class="empty-icon" aria-hidden="true"><circle cx="48" cy="48" r="40" class="ei-ring"/>` +
      `<path d="M48 14 L56 40 L82 48 L56 56 L48 82 L40 56 L14 48 L40 40 Z" class="ei-star"/>` +
      `<text x="48" y="55" class="ei-q">?</text></svg>`;
  if (kind === "varshaphala") {
    return (
      `<div class="empty-state">${icon}` +
      `<span class="empty-eyebrow">Tajika · annual chart</span>` +
      `<h3 class="empty-title">Varshaphala is not built yet</h3>` +
      `<p class="empty-lead">Nothing on this page is calculated.</p>` +
      `<div class="empty-card"><p>The annual chart (Tajika) would need: the exact moment of each solar return (the Sun back at its natal sidereal degree), ` +
      `the Muntha, the year lord (Varsheshwara), Tajika aspects and yogas, and the Mudda dasha. ` +
      `The Sun's position needed for the solar return is already calculated by this tool; the Tajika rules are not.</p></div>` +
      `<p class="legend">Tell me when you want it built, and which Tajika text or software you follow, so its results can be checked.</p></div>`
    );
  }
  return (
    `<div class="empty-state">${icon}` +
    `<span class="empty-eyebrow">Horary · the question's moment</span>` +
    `<h3 class="empty-title">Prashna rules are not built yet</h3>` +
    `<p class="empty-lead">The horary judgement (Prashna Marga, Tajika or KP methods) is not calculated.</p>` +
    `<div class="empty-card"><p>What you can already do: cast a chart for the moment the question is asked, using the place in the birth details. ` +
    `The new chart then shows in every section of the tool (charts, yogas, strengths, transits).</p>` +
    `<button type="button" data-action="prashna-now">Cast a chart for this moment</button></div>` +
    `<p class="legend">Tell me which Prashna method you use, and its rules can be added here.</p></div>`
  );
}
