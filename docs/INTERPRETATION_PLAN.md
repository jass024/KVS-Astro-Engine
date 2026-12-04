# Interpretation workspace — inspection report and build plan

Date: 21 Nov 2026. Status: **Phase 1 built (22 Nov 2026)**: `src/astro/aspects.ts` (the one shared aspect table), `src/astro/facts.ts`, `src/interpret/` (common, lagna, planets, houses, relations, strengthReport), `src/ui/deepPanel.ts`, tests in `tests/deep.test.ts`. **Phase 2 built (22 Nov 2026)**: `src/astro/avasthas.ts` (Baladi, Jagradadi), `src/astro/yuddha.ts` (planetary war, winner rule as a setting), Yoni / Nadi / karakatva tables in `constants.ts`, `src/interpret/nakshatras.ts` (section E), tests in `tests/phase2.test.ts`. **Phase 3 built (22 Nov 2026)**: `src/interpret/yogaDepth.ts` (H), `src/interpret/vargaReading.ts` (I, with birth-time sensitivity; purposes in `VARGA_PURPOSES`), `src/interpret/dashaDepth.ts` (J), tests in `tests/phase3.test.ts`. **Phase 4 built (22 Nov 2026)**: `src/interpret/lifeAreas.ts` (K, ten areas; houses, karakas, vargas and Jaimini points in `LIFE_AREAS`), tests in `tests/phase4.test.ts`. **Phase 5 started (22 Nov 2026)**: `src/knowledge/library.ts` (41 verse references from Phaladeepika tr. V. Subrahmanya Sastri 1950, Brihat Jataka tr. M. D. Neely, BPHS archive.org copy with Santhanam's notes; matcher `classicalFor`), shown in yoga cards, a Classical references section and the Library page; tests in `tests/phase5.test.ts`. Saravali and Jataka Parijata: no free English text found. Deeptadi, Lajjitadi and Shayanadi wait for the text you follow; edition details (section 7, item 2) are still needed for Phase 5.

## 1. What the engine already calculates (and the new modules will reuse)

| Need in your spec | Already in the engine | File |
|---|---|---|
| Planet longitude, sign, degree, house, speed, retrograde, combust | `Chart.grahas[]` (`lon, sign, deg, house, speed, retrograde, combust, dignity`) | `astro/chart.ts` |
| Lagna sign and degree | `Chart.ascendant` | `astro/chart.ts` |
| Nakshatra, pada, nakshatra lord | `nakshatraOf()` on every planet and the Lagna | `astro/nakshatra.ts` |
| House lords | `SIGN_LORD`, `housesRuled()` | `astro/constants.ts`, `astro/interpretation.ts` |
| Functional benefic / malefic / yogakaraka | `functionalNature()` | `astro/interpretation.ts` |
| Exalted / debilitated / moolatrikona / own / friend / enemy | `dignityOf()`, `condition()`, `compoundRelation()` (natural + temporal) | `chart.ts`, `interpretation.ts`, `strength.ts` |
| Vargottama | `condition()` | `astro/interpretation.ts` |
| All 16 divisional charts (D1 … D60) | `vargaSign()`, `vargaChart()` | `astro/vargas.ts`, `vargaChart.ts` |
| Shadbala (6 parts + sub-parts), Ishta / Kashta Phala | `shadbala()` → `parts, sthana, dig, kala, cheshta, naisargika, drik, ratio, ishta, kashta` | `astro/shadbala.ts` |
| Degree-based aspect strength (drishti value) | `drishtiValue()` (used in Drik Bala) | `astro/shadbala.ts` |
| Vimshopaka Bala (16 charts) | `vimshopakaBala()` | `astro/strength.ts` |
| Ashtakavarga BAV / SAV, Kakshya | `ashtakavarga()` | `astro/ashtakavarga.ts` |
| Sign aspects table (Parashari) | `GRAHA_ASPECTS`, `NODE_ASPECT_OPTIONS` (Rahu/Ketu setting) | `astro/constants.ts` |
| Jaimini rashi drishti, chara karakas, karakamsa, arudhas | `rashiDrishti()`, `charaKarakas()`, `karakamsaSign()`, `arudhaPadas()` | `jaimini.ts`, `karakas.ts`, `arudha.ts` |
| Yogas (Pancha Mahapurusha, Moon and Sun yogas, Raja, Dhana, Parivartana, Neecha Bhanga, Kala Sarpa …) with rule, source and evidence | `findYogas()`, `detectedYogas()` (D1, D9, Jaimini) | `astro/yogas.ts`, `doshas.ts`, `jaimini.ts` |
| Doshas (Mangal, Grahan, Kemadruma, Guru-Chandala, Kala Sarpa) | `findDoshas()` | `astro/doshas.ts` |
| Nakshatra specialities, Gana | `nakshatraHighlights()`, `NAKSHATRA_GANA` | `astro/nakshatraNotes.ts` |
| Nakshatra deity, symbol, keywords | `NAKSHATRA_INFO` | `astro/interpretation.ts` |
| Vimshottari to 5 levels, Yogini, Ashtottari | `mahadashas()`, `subPeriods()`, `runningDasha()` | `astro/dasha.ts` |
| Transits over natal (houses from Lagna and Moon, gochara, vedha, Tara Bala, aspects, Sade Sati) | `analyseTransit()` | `astro/transit.ts` |
| Repeating patterns across the 16 charts | `findPatterns()` | `astro/patterns.ts` |
| Life areas with supporting / opposing factors (career, marriage, health only) | `explain()` | `astro/explainer.ts` |

**Conclusion:** sections A, B, C, D, F, G, I, J can be built **only by reading these outputs**. No existing calculation needs to change.

## 2. What is missing (needs your decision before it is added)

| Missing | Needed by | Why it is a decision |
|---|---|---|
| **Avasthas** (Baladi, Jagradadi, Deeptadi; optionally Lajjitadi, Shayanadi) | B, G | New calculation. Deeptadi and Shayanadi differ between texts, so each would be a setting with your chosen default. |
| **Yoni and Nadi** of each nakshatra | E | New data tables (standard Ashtakoota tables). You should check them once. |
| **Graha yuddha** (planetary war: two of Mars, Mercury, Jupiter, Venus and Saturn within 1°) | F, G | New calculation. The winner rule differs between texts (northern latitude or brightness), so it would be a setting. |
| **Natural significations (karakatva)** of each planet | B, C, K | New data table. Without your source it can only be "as commonly taught". |
| **Natal aspect list** (planet to planet, planet to house) | B, C, D | Not a new rule: built from the existing `GRAHA_ASPECTS` table. `explainer.ts` and `stacking.ts` each keep their own copy of that table; the plan makes them use the one shared table, with the same results. |
| **Yoga cancellation and "can it give results" checks** | H | Partly present (Neecha Bhanga, Shakata). Others need rules from your texts; anything not sourced will say "not evaluated". |
| **Verse-level references** (edition, translator, chapter, verse) | all | The current rules cite text and chapter only. **I will not invent chapter or verse numbers.** These need your source documents (section 4). |
| **Bhava Bala** | C | Not computed. Houses will use their lord's Shadbala, occupants, aspects and SAV bindus instead, and say so. |
| Life areas beyond career, marriage, health | K | The structure exists; 7 more areas need their house, karaka and varga definitions (standard BPHS bhava karakas). |

## 3. Architecture

```
existing engine outputs (unchanged)
        │
        ▼
src/astro/facts.ts      one "chart facts" object per chart, computed once per render:
                         per planet: houses ruled, house, sign, dispositor, nakshatra lord,
                         nakshatra-lord chain, conjunctions (with degree gaps), aspects cast
                         and received (Parashari by sign, with drishti value), Jaimini rashi
                         drishti (kept separate), dignity, vargottama, Shadbala, Ishta/Kashta,
                         Vimshopaka, 16 varga signs and dignities, dasha periods it rules,
                         yogas and doshas it takes part in
        │
        ▼
src/interpret/*.ts      one pure module per section (A … K). Each returns structured
                         findings, never free text alone:
                           { statement, weight: supporting | opposing | context,
                             tier: classical | commentary | tool, refs[], basis[] }
        │                 "basis" lists the exact chart facts used, so every line is traceable.
        ▼
src/knowledge/*.ts      the Jyotish knowledge library (section 4) + the matcher that
                         finds rules whose conditions match the chart facts
        │
        ▼
src/ui/interpretation/*.ts   collapsible sections on the existing Interpretation page
```

Three labels on every statement, shown in the UI:

- **Classical**: a rule from a named text, with edition, translator, chapter and verse, entered from your source documents.
- **Commonly taught**: a standard rule whose verse is not yet entered (today's rules, for example "BPHS, Pancha Mahapurusha chapter").
- **Tool synthesis**: how this tool weighs and combines the factors. Never presented as a classical rule.

There is **no AI model inside the built file**. Synthesis is rule-based and deterministic, so the same chart always gives the same text. That keeps it offline and private, and lets you trace every sentence back to its facts.

## 4. Classical knowledge library

Each entry is a data record. You can correct an entry without touching any logic.

```ts
{
  id: "bphs-lord10-in-7",
  text: "Brihat Parashara Hora Shastra",
  edition: "…", translator: "…",          // from your copy; left empty until you supply them
  chapter: "…", verse: "…",               // never guessed
  rule: "10th lord in the 7th house",
  paraphrase: "…",                        // short, in our words
  match: { lordOf: 10, inHouse: 7 },      // condition in the facts vocabulary
  tier: "classical",
}
```

- **Retrieval:** the matcher compares each entry's `match` against the chart facts (lord of H in house K, planet in sign or house or nakshatra, conjunction, aspect, yoga formed, dasha lord) and returns the matching entries with *why* each matched.
- **Text stored:** the verse reference, the rule and a short paraphrase. Long passages from modern translations are copyrighted, so they are not copied in; the Sanskrit original can be added if you want it.
- **Filling it:** send me pages or notes from your editions (BPHS, Phaladeepika, Saravali, Brihat Jataka, Jataka Parijata, nakshatra texts) and I encode them as entries, with tests that each one fires on a chart where it should.
- **Until then:** each section shows the facts and the tool synthesis, plus "No classical rule entered yet for this placement" where none is entered.

## 5. Sections: what each one reads

| Section | Reads from the engine | New pieces |
|---|---|---|
| **A. Lagna analysis** | ascendant, lagna lord facts, occupants and aspects on house 1, D9 and D10 Lagna and lagna lord, karakamsa (Jaimini, kept separate) | text templates |
| **B. Planet profiles** (one collapsible card per planet, the 16 points of your method) | facts per planet, Shadbala, Ishta/Kashta, Vimshopaka, 16 vargas, yogas, dasha periods | avasthas (decision), significations table (decision) |
| **C. 12 houses** (one card per house) | house sign, lord facts, occupants, aspects to the sign, SAV bindus, yogas involving the house, nakshatras of occupants, varga for that house, dasha periods of lord and occupants | none |
| **D. Graha drishti** | Parashari aspect matrix (planet × planet, planet × house), special aspects, mutual aspects, drishti values; a separate Jaimini rashi drishti table | none |
| **E. Nakshatra analysis** | nakshatra, pada, lord, deity, symbol, Gana, pada navamsha (D9 sign), lord's placement, dispositor chain, relationship to the lord, Vimshottari periods | Yoni and Nadi tables (decision) |
| **F. Conjunctions** | same-sign groups, degree gaps, compound relationship, combustion | graha yuddha (decision) |
| **G. Strength and dignity** | Shadbala breakdown, Ishta/Kashta, dignity, vargottama, Vimshopaka, retrograde, combust | avasthas (decision) |
| **H. Yogas and doshas** | yoga and dosha evidence, participants' lordship and condition | "formed" vs "able to give results" check: participants' dignity, Shadbala, combustion and dusthana lordship (tool synthesis, labelled), plus cancellations only where a source is entered |
| **I. Divisional charts** | D1 first, then D9, D10, D7, D12, D2, D3, D4, D16, D20, D24, D27, D30, D40, D45, D60 by purpose; the house lord and karaka in each | **birth-time sensitivity**: how many minutes the Lagna can move before each varga Lagna changes (high charts like D60 flagged as unreliable when that is small) |
| **J. Dasha (expanded)** | 5 running levels with each lord's facts, plus the transits of the dasha lords on the selected date (`analyseTransit`) | a synthesis of how the running lords relate (friendship, houses from each other, shared houses) |
| **K. Life areas** (10 reports) | extends `explain()` from 3 to 10 areas: career, marriage, finance, education, family and parents, children, health, spirituality, foreign travel, property | the area definitions (houses, karakas, varga, chara karaka) |

**UI:** each section is a collapsible panel, closed by default, in the existing burgundy, ivory and gold style. Planet and house cards are chosen from a row of chips. A section is calculated only when you open it, so changing the date stays fast.

**Missing data:** when there is no birth place there is no Shadbala, so Vimshopaka is used and the text says so. With no birth time (the typed-in sample chart), dashas are skipped and this is stated.

## 6. Build order (each phase usable and tested before the next)

1. **Phase 1, no new rules:** `facts.ts` + sections **A, B (without avasthas), C, D, F (without yuddha), G (without avasthas)**. Tests check every fact against Fixture A and the Bikaner chart.
2. **Phase 2, after your OK:** avasthas, Yoni and Nadi, graha yuddha, significations; then section **E** and those items added to B, F and G.
3. **Phase 3:** **H** (formed vs able to give results), **I** (with time sensitivity), **J** (expanded dasha with transits).
4. **Phase 4:** **K**, the 10 life areas.
5. **Phase 5:** the knowledge library and matcher. It is filled from your source documents as you send them; each entry gets a test.

## 7. What I need from you

1. **Approval to add the new calculations and tables** listed in section 2 (avasthas, Yoni and Nadi, graha yuddha, significations), and which avastha systems you use.
2. **Which editions you own**, with translator, for BPHS, Phaladeepika, Saravali, Brihat Jataka and Jataka Parijata, so that references point to your books.
3. **The go-ahead for Phase 1**, which needs neither of the above.

## 8. Decisions after the classical check (22 Nov 2026)

The astrologer went through every place where a verse differed from the tool:

| # | Topic | Decision | Verse |
|---|---|---|---|
| 1 | Mercury's nature | Malefic when joined by a malefic (`src/astro/nature.ts`, used everywhere except Drik Bala) | Phaladeepika 2.27, Brihat Jataka 2.5 |
| 2 | Kemadruma | Formed as before, marked cancelled when a planet other than the Sun joins the Moon or is in a kendra from it, or the Moon is in a kendra from the Lagna; a cancelled one is not counted as a dosha | BPHS 37.11–13, Brihat Jataka 13.3 |
| 3 | Adhi yoga | Also from the Lagna (still Mercury, Jupiter and Venus) | Phaladeepika 6.42 |
| 4 | Pancha Mahapurusha | Also from the Moon, labelled "(from the Moon)" | Phaladeepika 6.4 |
| 5 | Vesi, Vasi, Ubhayachari | Labelled Shubha, Papa or mixed | Phaladeepika 6.8 |
| 6 | Harsha, Sarala, Vimala | Kept as before (lord's placement only) | Phaladeepika 6.57 |
| 7 | Neecha Bhanga | Adds mutual kendras of the debilitation and exaltation lords, and the debilitation lord's aspect | Phaladeepika 7.27, 7.28 |
| 8 | Sub-period lords | Favourable everywhere outside the 6th, 8th and 12th | Phaladeepika 20.29 |
| 9 | Rahu/Ketu transit houses | Setting in the Transit tab; default 3, 6, 11 (spec) | Phaladeepika 26.2 |

Kemadruma and Adhi had no stated preference; the recommended option was used and can be reversed.

## 9. The chart reading (22 Nov 2026)

A plain-language consultation now opens the Interpretation page (src/reading/): an overview of the person, where they stand now in their periods, ten life areas (what works in their favour, opportunities, challenges, where the chart pulls both ways, what softens the difficulties, what needs attention, overall), the nine planets reasoned in eight steps, and the points that need attention. Every sentence is built from the chart's own facts by explicit rules and a plain-English vocabulary (src/reading/lexicon.ts, editable); no AI model is used and nothing leaves the computer. The technical factors behind each part are folded under "Astrological factors considered". Tests: tests/reading.test.ts.

