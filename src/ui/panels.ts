// Tables and text panels. Spec: CLAUDE.md section 8.

import { formatDms } from "../astro/angles";
import { dignityOf, type Chart, type PointPosition } from "../astro/chart";
import { COMBUSTION_ORBS, KARAKA_FULL_NAME, SIGNS, type GrahaId } from "../astro/constants";
import type { Karaka } from "../astro/karakas";
import { vargaDegree, vargaSign } from "../astro/vargas";
import { flagText } from "./chartView";

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function positionCells(p: PointPosition): string {
  return (
    `<td>${SIGNS[p.sign]}</td>` +
    `<td class="num">${formatDms(p.deg)}</td>` +
    `<td>${p.nakshatra.name}</td>` +
    `<td class="num">${p.nakshatra.pada}</td>` +
    `<td>${p.nakshatra.lord}</td>`
  );
}

function vargaCells(lon: number, n: number): string {
  if (n === 1) return "";
  const d = vargaDegree(lon, n);
  return `<td class="varga-col">${SIGNS[vargaSign(lon, n)]}</td><td class="num varga-col">${d === null ? "—" : formatDms(d)}</td>`;
}

/**
 * Planet table: sign, degree, nakshatra, pada, nakshatra lord, house and flags (all D1).
 * When a divisional chart is selected, two more columns show its sign and degree.
 */
export function renderPlanetTable(chart: Chart, varga: number): string {
  let rows =
    `<tr class="lagna-row"><th scope="row">Lagna</th>${positionCells(chart.ascendant)}` +
    `<td class="num">1</td><td></td>${vargaCells(chart.ascendant.lon, varga)}</tr>`;
  for (const g of chart.grahas) {
    rows +=
      `<tr><th scope="row">${g.id}</th>${positionCells(g)}` +
      `<td class="num">${g.house}</td><td>${flagText(g.retrograde, g.combust, dignityOf(g.id, g.sign))}</td>` +
      `${vargaCells(g.lon, varga)}</tr>`;
  }
  const vargaHead =
    varga === 1 ? "" : `<th class="varga-col">D${varga} sign</th><th class="num varga-col">D${varga} degree</th>`;
  return (
    `<div class="table-wrap"><table class="data-table"><thead><tr>` +
    `<th>Body</th><th>Sign</th><th class="num">Degree</th><th>Nakshatra</th>` +
    `<th class="num">Pada</th><th>Lord</th><th class="num">House</th><th>Flags</th>${vargaHead}` +
    `</tr></thead><tbody>${rows}</tbody></table></div>` +
    `<p class="legend">(R) retrograde · (C) combust · ↑ exalted · ↓ debilitated. Houses are whole-sign from the Lagna.</p>`
  );
}

/** Arudha padas A1..A12 (D1), with AL and UL named. */
export function renderArudhaTable(arudhas: number[], lagnaSign: number): string {
  let rows = "";
  arudhas.forEach((sign, i) => {
    const label = i === 0 ? "A1 · AL" : i === 11 ? "A12 · UL" : `A${i + 1}`;
    const house = ((sign - lagnaSign + 12) % 12) + 1;
    rows +=
      `<tr${i === 0 || i === 11 ? ' class="key-row"' : ""}><th scope="row">${label}</th>` +
      `<td>${SIGNS[sign]}</td><td class="num">${house}</td></tr>`;
  });
  return (
    `<h3>Arudha padas <span class="hint">(from the D1 chart)</span></h3>` +
    `<div class="table-wrap"><table class="data-table"><thead><tr>` +
    `<th>Pada</th><th>Sign</th><th class="num">House from Lagna</th>` +
    `</tr></thead><tbody>${rows}</tbody></table></div>` +
    `<p class="legend">AL = Arudha Lagna (A1). UL = Upapada (A12).</p>`
  );
}

/** Chara karakas with the scheme selector, plus Karakamsa. */
export function renderKarakas(karakas: Karaka[], karakamsa: number, scheme: number, signOf: (id: GrahaId) => number): string {
  let rows = "";
  for (const k of karakas) {
    rows +=
      `<tr${k.karaka === "AK" ? ' class="key-row"' : ""}><th scope="row">${k.karaka}</th>` +
      `<td>${KARAKA_FULL_NAME[k.karaka]} karaka</td><td>${k.graha}</td>` +
      `<td>${SIGNS[signOf(k.graha)]}</td><td class="num">${formatDms(k.rankDegree)}</td></tr>`;
  }
  return (
    `<h3>Chara karakas</h3>` +
    `<label class="inline-label" for="scheme">Scheme</label> ` +
    `<select id="scheme" class="inline-select">` +
    `<option value="7"${scheme === 7 ? " selected" : ""}>7 karakas (Sun to Saturn)</option>` +
    `<option value="8"${scheme === 8 ? " selected" : ""}>8 karakas (with Rahu)</option>` +
    `</select>` +
    `<div class="table-wrap"><table class="data-table"><thead><tr>` +
    `<th>Karaka</th><th>Meaning</th><th>Graha</th><th>Sign</th><th class="num">Degree used</th>` +
    `</tr></thead><tbody>${rows}</tbody></table></div>` +
    `<p class="legend">Ranked by degree within the sign, highest first${scheme === 8 ? "; Rahu counts as 30° minus its degree" : ""}.</p>` +
    `<p class="karakamsa"><span class="karakamsa-label">Karakamsa</span> <span class="karakamsa-sign">${SIGNS[karakamsa]}</span> <span class="small">the Atmakaraka's D9 sign</span></p>`
  );
}

/** "Settings & assumptions" panel: every choice the tool makes, in plain words. */
export function renderAssumptions(): string {
  const orbs = Object.entries(COMBUSTION_ORBS)
    .map(([id, o]) => `${id} ${o.direct}°${o.retro !== o.direct ? ` (${o.retro}° if retrograde)` : ""}`)
    .join(", ");
  return (
    `<ul>` +
    `<li><b>Calculation engine:</b> Astronomy Engine (MIT licence).</li>` +
    `<li><b>Zodiac:</b> sidereal, Lahiri (Chitrapaksha) ayanamsa: 23°15′00.658″ on 21 March 1956, moved by precession. The correction field adds or subtracts arcseconds.</li>` +
    `<li><b>Positions:</b> geocentric, apparent, on the ecliptic of date.</li>` +
    `<li><b>Rahu/Ketu:</b> mean node by default; true node is the Moon's actual (osculating) node. Ketu is exactly opposite Rahu. Both are shown as retrograde.</li>` +
    `<li><b>Houses:</b> whole-sign from the Lagna sign.</li>` +
    `<li><b>Lagna and other software:</b> the Lagna comes from local apparent sidereal time (clock time and the place's longitude, the standard method). For the Bikaner test chart our local sidereal time is 10:12:46.6 and AstroSage prints 10.12.47. One widely used web tool showed the Lagna about 10′ further on in two charts compared on 28 Nov 2026, while its planets agreed with ours to 9″, because its sidereal time ran about 48 seconds fast (the size of applying the sidereal-time rate to the longitude, 9.86 seconds per hour of east longitude). Expect that gap when comparing with it; it can move the Lagna of fine divisional charts (D24, D27, D40, D60). Separately, programs define Lahiri a few seconds of arc apart (that tool 9″ above ours, AstroSage 19″ below); the ayanamsa correction field matches any of them.</li>` +
    `<li><b>Retrograde:</b> speed in longitude below zero.</li>` +
    `<li><b>Combustion orbs from the Sun:</b> ${orbs}.</li>` +
    `<li><b>Exalted / debilitated:</b> by sign only, also inside divisional charts; Rahu and Ketu are not marked because traditions differ.</li>` +
    `<li><b>Divisional charts:</b> Parashari rules. The degree shown in a divisional chart is (degree × division) mod 30; D30 has no degree.</li>` +
    `<li><b>Arudha padas:</b> worked from the D1 chart. Scorpio is ruled by Mars and Aquarius by Saturn (no Ketu/Rahu co-lords yet). The AL and UL badges appear on the D1 chart only.</li>` +
    `<li><b>Chara karakas:</b> 7-karaka scheme by default; the 8-karaka scheme adds Rahu. Each planet's karaka is written beside it in every chart.</li>` +
    `<li><b>Transits:</b> shown in the natal houses (whole-sign from the natal Lagna). The transit date uses the birth chart's UTC offset.</li>` +
    `<li><b>Gochara:</b> Brihat Samhita good houses from the natal Moon. Rahu and Ketu's good houses are a setting in the Transit tab: 3, 6, 11 (Brihat Samhita, the default) or 3, 6, 10, 11 like the Sun (Phaladeepika 26.2, with the Sun's vedha pairs). Vedha: a good transit is blocked when any other transiting graha (Rahu and Ketu included) is in the blocking house; no vedha between Sun–Saturn or Moon–Mercury, and Rahu and Ketu do not block each other. Rahu and Ketu use Saturn's houses.</li>` +
    `<li><b>Tara Bala:</b> counted from the natal Moon's nakshatra to the transit planet's nakshatra.</li>` +
    `<li><b>Aspects:</b> by sign. All planets 7th; Mars 4th and 8th; Jupiter 5th and 9th; Saturn 3rd and 10th; Rahu/Ketu as chosen in the Transit tab. "Repeats a natal aspect" means the same planet also aspects that natal planet in the birth chart.</li>` +
    `<li><b>Saturn badges:</b> Sade Sati (12th, 1st, 2nd), Ashtama (8th) and Kantaka (4th, 7th, 10th) are counted from the natal Moon. A return means the planet is in its natal sign.</li>` +
    `<li><b>Ashtakavarga:</b> BPHS contribution tables, worked from the D1 signs, with the Lagna as the eighth contributor. No reductions (shodhana) are applied. Not yet verified against Jagannatha Hora.</li>` +
    `<li><b>Kota Chakra:</b> 28 nakshatras with Abhijit (6°40′ to 10°53′20″ Capricorn), counted from the natal Moon's star, East at the top. The Kota Swami is the lord of the natal Moon's sign. The Kota Paala is chosen by you in that tab, since no table for it is built in. Sun, Mars, Saturn, Rahu and Ketu are treated as natural malefics. Not yet verified against other software.</li>` +
    `<li><b>Reading:</b> for career (10th house), marriage (7th) and health (Lagna) it lists the house, its lord, the natural significators, the area's divisional chart and the Jaimini karaka, with the rule and source behind every line. Lines are sorted into supporting, opposing and context but are never weighed or summed into a verdict. Natural benefics and malefics are used; functional nature by lordship is not. Thresholds used: Shadbala ratio 1, Vimshopaka 15 and 10, Sarvashtakavarga 28 and 25.</li>` +
    `<li><b>Planet cards and outer planets:</b> the cards under the charts show D1 positions. Uranus, Neptune and Pluto are shown on the cards only, greyed, computed with the same engine and ayanamsa; no rule in this tool uses them. They are shown only for charts calculated from a birth time and place.</li>` +
    `<li><b>Muhurat:</b> standard panchang rules for general auspicious work (tithi, vara, nakshatra, yoga, karana, Rahu Kala, Yamaganda, Abhijit), with Tara Bala and Chandra Bala from the birth chart, the rising sign of the moment, and the transit of the Vimshottari Antardasha lord. The full list is in the Muhurat tab under "The rules used". The place is the one in the birth form. Not verified against a published panchang.</li>` +
    `<li><b>Patterns:</b> the tool's own feature, not a classical technique. It reports what repeats across the 16 divisional charts (same sign, same house, same dignity, two planets together, exchanges, and yogas formed in both D1 and D9) when it happens more often than chance. The thresholds are shown beside each group.</li>` +
    `<li><b>Navamsha and Jaimini yogas:</b> the same yoga rules are also run on the D9 chart with houses from the D9 Lagna. Jaimini Raja Yogas use the 7-karaka scheme and rashi drishti. The nakshatra section uses general principles and is not taken from Nakshatra Chintamani.</li>` +
    `<li><b>Yogas:</b> a rules library evaluated from the D1 chart with whole-sign houses. Each yoga shows its source, its rule and the placements that triggered it. Cancellations that are not evaluated are stated in the rule. Sources are named by text and chapter as commonly cited, without verse numbers.</li>` +
    `<li><b>Interpretation page:</b> the chart summary uses sign natures and Kalapurusha body areas (BPHS) and general, commonly taught keywords for signs, houses and nakshatras. Strongest and weakest planets come from Shadbala (Vimshopaka when there is no birth place). The daśā badges (Supportive, Neutral, Mixed, Challenging) are this tool's own summary of functional nature by lordship, dignity and combustion; the exact points are shown under the daśā cards.</li>` +
    `<li><b>Detailed analysis (Interpretation page):</b> built only from this tool's own calculations, gathered once per chart. Aspects are Parashari by sign (one shared table; Rahu/Ketu as set in the Transit tab), with the degree-based value in virupas beside them; Jaimini rashi drishti is shown separately. Conjunction means the same sign; "close" uses the conjunction orb from the Transit tab. Natural benefics: Jupiter, Venus, the waxing Moon, and Mercury unless it is joined by a malefic (Phaladeepika 2.27, Brihat Jataka 2.5; adopted 22 Nov 2026). Shadbala's Drik Bala keeps its own convention. Rahu and Ketu take their dispositor's functional nature. Divisional charts read per house: D9 marriage and dharma, D10 career, D7 children, D12 parents, plus the D9 of every house lord.</li>` +
    `<li><b>Weighing (tool synthesis, not a classical rule):</b> a planet scores +2 for exaltation, moolatrikona or own sign, +1 friend's sign, −1 enemy's sign, −2 debilitation (+1 back if Neecha Bhanga cancels it); +1 a kendra or trikona, −1 a dusthana (a natural malefic gets +1 in an upachaya instead); +1 vargottama, or ±1 for exaltation/own sign or debilitation in D9; −1 combust; ±1 for meeting Shadbala (Vimshopaka 15+ / below 10 without Shadbala); +1 if joined or aspected by natural benefics, −1 by natural malefics. Rahu and Ketu take ±1 from their dispositor. A house scores ±1 for its lord's weighing, ±1 for its lord in a kendra/trikona or the 6th/8th/12th from it, ±1 per occupant (malefics +1 in upachayas), ±1 for benefic or malefic aspects, ±1 for SAV 28+ or below 25. 3 or more is "well supported", −1 or less "under pressure", otherwise "mixed". Retrograde motion is not scored. Two of Mars, Mercury, Jupiter, Venus and Saturn within 1° are flagged as a planetary war; the winner is not decided yet.</li>` +
    `<li><b>Phase 2 tables (approved 22 Nov 2026):</b> Yoni (animal only) and Nadi of each nakshatra, standard Ashtakoota tables; natural significations (karakatva) of the planets, a short summary of BPHS and Phaladeepika, editable in constants.ts. Avasthas: Baladi (6° parts, reversed in even signs) and Jagradadi (natural friendship), shown but not scored; Deeptadi, Lajjitadi and Shayanadi are not calculated because the texts differ. Planetary war: two of Mars, Mercury, Jupiter, Venus and Saturn within 1°; the winner by northern ecliptic latitude (default), by brightness, or undecided (setting in the Conjunctions section); latitude and magnitude are from Astronomy Engine at the birth moment, so typed-in positions get no winner; the winner +1 and the defeated −1 in the weighing. Yuddha Bala in Shadbala is still not computed.</li>` +
    `<li><b>Phase 3 (yogas in depth, divisional charts, dasha in depth):</b> a yoga is "formed" when the library's rule is met; its "potential" is this tool's weighing: +1 per participant well supported, −1 per participant under pressure, +1 if also formed in the other chart (D1/D9), −1 for a Raja or Dhana yoga participant that also rules a dusthana (except the Lagna lord); 2 or more with no participant under pressure is strong, −1 or less weak. Doshas get no potential verdict; only cancellations stated in the library's rules are checked. Divisional charts are read for the purposes in VARGA_PURPOSES (BPHS, as commonly taught): D9 7th and 9th with Venus and Jupiter, D10 10th with Sun, Mercury, Jupiter and Saturn, D7 5th with Jupiter, D12 4th and 9th with Moon and Sun, D3 3rd with Mars, D4 4th, D16 4th with Venus, D24 4th and 5th with Mercury and Jupiter; the others are read in general. Support is +1/−1 for the house lord's dignity and its house in that chart, for each occupant and for each significator's dignity. The minutes a varga Lagna holds come from the Lagna's speed at birth (approximate). The dasha in depth places each period lord from the one above it: kendra or trikona favourable, 6th/8th/12th difficult (BPHS, as commonly taught); transits use gochara from the Moon with vedha.</li>` +
    `<li><b>Life areas (Phase 4):</b> ten reports read from the houses, significators, divisional charts and Jaimini points in LIFE_AREAS (constants.ts, as commonly taught): career 10th (2nd, 6th), D10, AmK, A10; marriage 7th (2nd, 8th), Venus and Jupiter, D9, DK, Upapada; finance 2nd and 11th (5th, 9th), Jupiter, D2; education 4th and 5th (2nd, 9th), Mercury and Jupiter, D24; family and parents 4th and 9th (2nd), Moon and Sun, D12, MK; children 5th (9th), Jupiter, D7, PK; health 1st and 6th (8th, 12th), Sun and Moon; spirituality 9th and 12th (5th), Jupiter and Ketu, D20, the 12th from the Karakamsa; foreign travel 12th (9th, 3rd), Rahu; property 4th (2nd, 11th), Mars and Venus, D4 and D16. Weighing (tool synthesis): main houses ±2, supporting ±1, significators ±1, divisional charts ±1, strong-potential yogas +1, doshas −1; 3 or more well supported, −2 or less under pressure. Yogas count for an area when a lord of its main houses forms them or their evidence places a planet in a main house; Mangal Dosha counts for marriage.</li>` +
    `<li><b>Classical references (Phase 5, 22 Nov 2026):</b> Phaladeepika (V. Subrahmanya Sastri, 2nd ed. 1950) and Brihat Jataka (Michael D. Neely) read on wisdomlib.org, and Brihat Parashara Hora Shastra (archive.org text with R. Santhanam's notes; edition not stated). Verse numbers are as printed in those copies; the OCR copies are not proofread. Paraphrases are this tool's own. Each entry says whether the tool's rule agrees, differs or is background; differences are shown, never silently applied. Saravali and Jataka Parijata are not included (no free English text found).</li>` +
    `<li><b>Rules changed after the classical check (22 Nov 2026, at the astrologer's request):</b> Mercury joined by a malefic counts as a malefic (Phaladeepika 2.27); Kemadruma is shown as cancelled when a planet other than the Sun joins the Moon or is in a kendra from it, or the Moon is in a kendra from the Lagna (BPHS 37.11–13, Brihat Jataka 13.3); Adhi yoga is also counted from the Lagna (Phaladeepika 6.42); Pancha Mahapurusha yogas are also counted from the Moon (Phaladeepika 6.4); Vesi, Vasi and Ubhayachari are labelled Shubha or Papa (Phaladeepika 6.8); Neecha Bhanga adds Phaladeepika 7.27 and 7.28; a sub-period lord outside the 6th, 8th and 12th from the main lord is favourable (Phaladeepika 20.29). Harsha, Sarala and Vimala were kept as before (lord's placement only).</li>` +
    `<li><b>Doshas:</b> only those present are listed. Mangal Dosha is Mars in the 1st, 2nd, 4th, 7th, 8th or 12th from the Lagna (from the Moon and Venus is shown for reference); Grahan Dosha is the Sun or Moon in the same sign as Rahu or Ketu. Kemadruma, Guru-Chandala and Kala Sarpa use the yoga library's rules. Cancellations are not evaluated.</li>` +
    `<li><b>Varshaphala and Prashna:</b> listed in the menu but not built yet; their pages say so and calculate nothing.</li>` +
    `<li><b>Shadbala and Ishta / Kashta Phala:</b> BPHS method as worked in B.V. Raman's "Graha and Bhava Balas". The year-lord (Abda), month-lord (Masa) and planetary-war (Yuddha) strengths are not computed. The Strength tab lists every other choice made. Not yet verified against Jagannatha Hora.</li>` +
    `<li><b>Vimshopaka Bala:</b> BPHS weights and points (own 20, great friend 18, friend 15, neutral 10, enemy 7, great enemy 5). Exaltation and moolatrikona get no extra points. Not yet verified against Jagannatha Hora.</li>` +
    `<li><b>Yogini and Ashtottari dashas:</b> commonly taught rules, not yet verified. Ashtottari is shown for every chart; its classical conditions of use are not checked. Kalachakra dasha is not included.</li>` +
    `<li><b>Ashtakavarga in transits:</b> 4 or more bindus in the planet's own BAV counts as favourable. Kakshya lords run Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon, Lagna.</li>` +
    `<li><b>House score:</b> a simple count of factors touching each house or its lord on the selected date; the House score tab lists exactly what is counted. "Over the house lord" means in the same sign as the natal lord. Ingresses, stations and eclipses count within 45 days either side. It is a reading aid, not a prediction.</li>` +
    `<li><b>Saved charts:</b> stored only in this browser on this computer. Export writes a file you can keep or move to another computer; nothing is sent anywhere.</li>` +
    `<li><b>Vimshottari dasha:</b> balance at birth from the remaining part of the Moon's nakshatra; years Ketu 7, Venus 20, Sun 6, Moon 10, Mars 7, Rahu 18, Jupiter 16, Saturn 19, Mercury 17. The dasha year is 365.25636 days by default (changeable in the Dasha tab). Sub-periods start from the parent lord. One arcsecond of Moon longitude can move a Mahadasha date by a few hours.</li>` +
    `<li><b>Event scanner:</b> the sky is sampled every 2 hours for the Moon, every day for Sun, Mercury, Venus and Mars, and every 3 days for Jupiter, Saturn and the nodes; each change is then narrowed to the minute. Dates are shown in the birth chart's UTC offset. Eclipses are global (visible somewhere on Earth); a hit is a natal planet or the Lagna within 3° of the eclipse degree.</li>` +
    `<li><b>Event details:</b> every sign and nakshatra entry shows the degree and nakshatra at entry and how long the planet stays. When a planet enters a nakshatra that holds a natal planet, the row is highlighted and shows when it comes within the closeness orb (1° unless changed) and the exact date. Retrograde rows also give the direct phase that follows.</li>` +
    `<li><b>Special stars:</b> the 1st, 10th, 16th, 18th, 22nd and 25th nakshatra from the birth star are flagged; only Janma (1st) and Vainashika (22nd) are named.</li>` +
    `<li><b>Place list:</b> about 100 hand-checked places (the Indian ones matched to AstroSage's atlas) plus every Indian district headquarters and every town of 5,000+ people from GeoNames (geonames.org, CC BY 4.0), checked one by one against Wikipedia's list of district headquarters. Where GeoNames put a headquarters in the wrong place or under the wrong state, the coordinates in its Wikipedia article are used. Four headquarters have no published coordinates and are not listed: Napangphung, Sankardev Nagar (use Hojai) and the Delhi offices at Vasant Vihar and Rajouri Garden (use New Delhi or Delhi). GeoNames gives town-centre points, which can differ from another atlas by a kilometre or so (a few seconds of arc on the Lagna). Names shared by several towns carry their state, and their district when two share a state; old names and other spellings (Bombay, Gurgaon, Belgaum, Kulu, Keylong) also work, with or without accents.</li>` +
    `<li><b>Place:</b> the Lagna and the divisional charts depend on the latitude and longitude. The built-in city list fills them in; for any other place type them yourself. The place used is shown above the chart.</li>` +
    `<li><b>Time:</b> the UTC offset you type is used as it is. Daylight saving is never guessed.</li>` +
    `</ul>`
  );
}
