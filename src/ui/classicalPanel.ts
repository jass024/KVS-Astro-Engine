// Classical references on the page: the entries that apply to this chart (Interpretation),
// the references for one yoga (yoga cards) and the whole library (Library page).

import type { ChartFacts } from "../astro/facts";
import {
  citation, classicalFor, ENTRIES, TEXTS, type ClassicalEntry, type ClassicalMatch, type TextId, type ToolStatus,
} from "../knowledge/library";
import { escapeHtml } from "./panels";

export const STATUS_LABEL: Record<ToolStatus, string> = {
  matches: "tool agrees", differs: "tool differs", related: "background",
};

const link = (e: ClassicalEntry) => `<a class="small" href="${escapeHtml(e.url)}" target="_blank" rel="noopener noreferrer">source page</a>`;

/** One reference as a list item. */
export function entryItem(e: ClassicalEntry, why?: string): string {
  return `<li class="cl-item"><span class="tier tier-classical">Classical</span> <b>${escapeHtml(citation(e))}</b> · ${escapeHtml(e.topic)} ` +
    `<span class="cmp cmp-${e.tool}">${STATUS_LABEL[e.tool]}</span>` +
    `<span class="cl-text">${escapeHtml(e.paraphrase)}</span>` +
    (why ? `<span class="small cl-why">In this chart: ${escapeHtml(why)}</span>` : "") +
    (e.toolNote ? `<span class="small cl-why">${e.tool === "differs" ? "How the tool differs: " : "Note: "}${escapeHtml(e.toolNote)}</span>` : "") +
    ` ${link(e)}</li>`;
}

const GROUPS: Array<[string, (e: ClassicalEntry) => boolean]> = [
  ["Yogas and doshas", (e) => ["yoga", "debilitated", "conjunction"].includes(e.applies.kind)],
  ["Planets, dignity, aspects and avasthas", (e) => e.applies.kind === "planet" || e.applies.kind === "mercury-with-malefic" ||
    (e.applies.kind === "always" && ["dignity", "aspects", "planets", "functional", "avasthas"].includes(e.applies.topic))],
  ["Houses and marriage", (e) => e.applies.kind === "lord-in-dusthana" || (e.applies.kind === "always" && ["houses", "marriage"].includes(e.applies.topic))],
  ["Dasha and transits", (e) => e.applies.kind === "always" && ["dasha", "transits"].includes(e.applies.topic)],
];

function textsBlock(): string {
  return `<ul class="factor-list">${(Object.keys(TEXTS) as TextId[]).map((id) => {
    const t = TEXTS[id];
    return `<li><b>${escapeHtml(t.title)}</b>, tr. ${escapeHtml(t.translator)}; ${escapeHtml(t.edition)}. ${escapeHtml(t.caution)} ` +
      `<a class="small" href="${escapeHtml(t.url)}" target="_blank" rel="noopener noreferrer">open</a></li>`;
  }).join("")}<li><b>Saravali</b> and <b>Jataka Parijata</b>: not included; no freely readable English text was found online (Saravali only as a Sanskrit scan). Entries can be added from your own copies.</li></ul>`;
}

/** The Classical references section for one chart: what applies, differences first. */
export function classicalSection(f: ChartFacts): { sub: string; body: string } {
  const matches = classicalFor(f);
  const differs = matches.filter((m) => m.entry.tool === "differs");
  const list = (items: ClassicalMatch[]) => `<ul class="cl-list">${items.map((m) => entryItem(m.entry, m.why)).join("")}</ul>`;
  const body =
    `<p class="legend">Each reference was read in the copy named below; chapter and verse numbers are as printed there. ` +
    `The wording is this tool's paraphrase, not the translation. Where a text says something the tool does not do, it is listed first, so you can decide whether the tool should follow it.</p>` +
    (differs.length ? `<h4>Where the texts differ from the tool (${differs.length})</h4>${list(differs)}` : "") +
    GROUPS.map(([title, test]) => {
      const items = matches.filter((m) => test(m.entry) && m.entry.tool !== "differs");
      return items.length ? `<h4>${title} (${items.length})</h4>${list(items)}` : "";
    }).join("") +
    `<h4>Texts read</h4>${textsBlock()}`;
  return { sub: `${matches.length} references apply · ${differs.length} where a text differs from the tool`, body };
}

/** The whole library, for the Library page. */
export function renderClassicalLibrary(): string {
  const rows = ENTRIES.map((e) =>
    `<tr><th scope="row">${escapeHtml(citation(e))}</th><td>${escapeHtml(e.topic)}</td><td>${escapeHtml(e.paraphrase)}` +
    (e.toolNote ? `<br><span class="small">${escapeHtml(e.toolNote)}</span>` : "") +
    `</td><td><span class="cmp cmp-${e.tool}">${STATUS_LABEL[e.tool]}</span><br>${link(e)}</td></tr>`).join("");
  return `<h3>Classical references <span class="hint">(${ENTRIES.length} entries, verse by verse)</span></h3>${textsBlock()}` +
    `<div class="table-wrap"><table class="data-table lib-table"><thead><tr><th>Reference</th><th>Topic</th><th>Paraphrase</th><th>Tool</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
