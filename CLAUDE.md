# CLAUDE.md — Vedic Chart & Transit Time-Machine

## 1. What we are building

A Vedic (sidereal, Lahiri) astrology tool that runs fully in the browser, with no server and no paid API.

Core idea: enter a birth chart once, then **jump to any date in the past or future** and see where the planets were or will be transiting **over the natal chart**: houses, nakshatras, nakshatra entry/exit dates, retrogrades, conjunctions and eclipses.

The user is a practising Vedic astrologer, not a developer. Final output must be **one HTML file that opens by double-click** (works offline after first load, or fully offline if the library is bundled).

## 2. Tech stack (decided)

- **Language:** TypeScript (or plain modern JS), no frameworks needed. Small UI can be vanilla + SVG.
- **Astronomy engine:** `astronomy-engine` (MIT licence, by Don Cross / cosinekitty). Use it for geocentric planet positions, Sun/Moon, sidereal time, and eclipse search. Check its docs for exact function names and whether `Ecliptic()` returns J2000 or of-date coordinates; convert to **ecliptic of date** before applying ayanamsa.
- **Build:** Vite + `vite-plugin-singlefile` so `npm run build` outputs **one self-contained `dist/chart-tool.html`** with the library inlined.
- **Tests:** Vitest. Astrology maths must live in pure functions with unit tests.
- **No backend, no analytics, no external calls** except optional CDN during development. Client birth data is private and stays in the browser.

## 3. Project structure

```
/src
  /astro          pure calculation code (no DOM)
    time.ts         local time + UTC offset -> UTC -> Julian Day
    ayanamsa.ts     Lahiri ayanamsa + manual correction
    positions.ts    sidereal longitudes, speed, retrograde flag
    nodes.ts        mean and true Rahu/Ketu
    ascendant.ts    Lagna from sidereal time, latitude, obliquity
    nakshatra.ts    nakshatra, pada, lord
    vargas.ts       all divisional charts
    arudha.ts       AL, UL and all A1..A12
    karakas.ts      chara karakas (7 and 8 scheme)
    dasha.ts        Vimshottari Maha/Antar/Pratyantar/Sookshma
    transit.ts      transit-over-natal analysis
    search.ts       generic root-finding / event scanners
    events.ts       ingress, nakshatra change, stations, combustion, conjunctions, eclipses
    gochara.ts      Brihat Samhita good houses + vedha
    constants.ts    signs, nakshatras, lords, dignities, tables
  /ui             rendering + controls
    chartNorth.ts   North Indian SVG
    chartSouth.ts   South Indian SVG
    panels.ts       tables, timeline, event list
    app.ts          state, wiring
  index.html
/tests            Vitest unit tests + fixtures
```

Keep all astrology rules in **data tables** in `constants.ts`, so the astrologer can correct a rule without touching logic.

## 4. Core calculation rules

### 4.1 Time
- Input: date, local time, UTC offset (manual field, e.g. +05:30), latitude, longitude.
- Work internally in **UTC and Julian Day (TT where the library needs it)**.
- Show a warning for India pre-1947 and **war-time 1942–1945 (+06:30)**, since historical offsets differ. Never auto-guess DST; the user enters the offset.
- Optional: small offline city list (name, lat, lon, default offset) for Indian and major world cities.

### 4.2 Ayanamsa (Lahiri / Chitrapaksha)
- Default definition: **23°15′00.658″ on 1956-03-21 00:00 TT (JD 2435553.5)**, advanced by general precession in longitude (IAU 2006 p_A polynomial, arcseconds, T = Julian centuries from J2000):
  p_A = 5028.796195·T + 1.1054348·T² + 0.00007964·T³ − 0.000023857·T⁴ − 0.0000000383·T⁵
  ayanamsa(t) = 23.250183° + [p_A(t) − p_A(t0)] / 3600
- Sanity check: about **23°51′** at J2000.
- Provide a **manual correction field** (± arcseconds) so the user can match Jagannatha Hora exactly.
- Sidereal longitude = tropical longitude (ecliptic of date) − ayanamsa, normalised to [0, 360).

### 4.3 Planets
- Bodies: Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn (+ optional Uranus, Neptune, Pluto, shown greyed).
- Speed: finite difference (±0.5 day, ±1 hour for Moon), wrap-safe. **Retrograde = speed < 0.**
- Combustion orbs from the Sun (classical, editable): Moon 12°, Mars 17°, Mercury 14° (12° if retrograde), Jupiter 11°, Venus 10° (8° if retrograde), Saturn 15°.

### 4.4 Rahu / Ketu
- Setting: **Mean node (default) or True node.**
- Mean node (Meeus): Ω = 125.0445479 − 1934.1362891·T + 0.0020754·T² + T³/467441 − T⁴/60616000 (degrees, tropical; then subtract ayanamsa).
- True node: add Meeus periodic corrections (verify the coefficients against the source before use).
- Ketu = Rahu + 180°. Nodes are shown as always retrograde (mean).

### 4.5 Ascendant (Lagna)
- RAMC = local apparent sidereal time × 15°.
- Asc (tropical) = atan2( cos(RAMC), −( sin(RAMC)·cos ε + tan φ·sin ε ) ), where ε = true obliquity and φ = latitude; normalise 0–360, then subtract ayanamsa.
- Unit-test against known charts. Houses = **whole-sign** from the Lagna sign (default).

### 4.6 Nakshatras
- 27 nakshatras of 13°20′; pada = 3°20′.
- Lord cycle starting with Ashwini: Ketu, Venus, Sun, Moon, Mars, Rahu, Jupiter, Saturn, Mercury (repeat).
- Show the nakshatra name, pada, lord, and **date entered / date it will leave** for every transiting body.

### 4.7 Divisional charts (Parashari rules)
Sign index 0 = Aries. "Odd" = Aries, Gemini, Leo, Libra, Sagittarius, Aquarius. Movable = Ar, Cn, Li, Cp; Fixed = Ta, Le, Sc, Aq; Dual = Ge, Vi, Sg, Pi. `d` = degree within sign, `p` = part index.

| Chart | Part size | Rule |
|---|---|---|
| D1 | 30° | sign itself |
| D2 Hora | 15° | odd: 1st half Leo, 2nd Cancer; even: 1st Cancer, 2nd Leo |
| D3 Drekkana | 10° | same sign, 5th, 9th |
| D4 Chaturthamsha | 7°30′ | same sign, 4th, 7th, 10th |
| D7 Saptamsha | 30/7° | odd: start same sign; even: start 7th from sign |
| D9 Navamsha | 3°20′ | fire start Ar, earth start Cp, air start Li, water start Cn |
| D10 Dashamsha | 3° | odd: start same sign; even: start 9th from sign |
| D12 Dwadashamsha | 2°30′ | start same sign |
| D16 Shodashamsha | 1°52′30″ | movable start Ar, fixed start Le, dual start Sg |
| D20 Vimshamsha | 1°30′ | movable start Ar, fixed start Sg, dual start Le |
| D24 Chaturvimshamsha | 1°15′ | odd start Le, even start Cn |
| D27 Bhamsha | 1°06′40″ | fire start Ar, earth start Cn, air start Li, water start Cp |
| D30 Trimshamsha | unequal | odd: 0–5 Ar, 5–10 Aq, 10–18 Sg, 18–25 Ge, 25–30 Li; even: 0–5 Ta, 5–12 Vi, 12–20 Pi, 20–25 Cp, 25–30 Sc |
| D40 Khavedamsha | 0°45′ | odd start Ar, even start Li |
| D45 Akshavedamsha | 0°40′ | movable start Ar, fixed start Le, dual start Sg |
| D60 Shashtiamsha | 0°30′ | (sign + floor(d·2)) mod 12 |

- Varga sign = (start + p) mod 12.
- Varga degree to display = (d × N) mod 30 (show "—" for D30).
- Lagna gets vargas too. A dropdown selects any varga; it renders in the same chart style.

### 4.8 Arudha padas (Jaimini)
- For each house H (1..12): find its lord L (Scorpio → Mars, Aquarius → Saturn by default; setting for Ketu/Rahu co-lords "stronger of two" can come later). Count n = signs from H to L's sign (inclusive). Arudha = n signs counted from L's sign.
- **Exceptions:** if the result = H itself → take the 10th from H; if the result = the 7th from H → take the 10th from that (i.e. 4th from H).
- **AL = A1, UL (Upapada) = A12.** Show AL and UL in the chart (badge in that sign) and list A1–A12 in a table.

### 4.9 Chara karakas
- Rank by degree within sign (highest first). 7-scheme: Sun..Saturn → AK, AmK, BK, MK, PK, GK, DK.
- 8-scheme (setting): include Rahu using (30° − Rahu's degree in sign) → AK, AmK, BK, MK, PiK, PK, GK, DK.
- Karakamsa = AK's D9 sign.

### 4.10 Vimshottari dasha
- Years: Ketu 7, Venus 20, Sun 6, Moon 10, Mars 7, Rahu 18, Jupiter 16, Saturn 19, Mercury 17 (total 120).
- Balance at birth = (remaining arc of the Moon's nakshatra / 13°20′) × years of the nakshatra lord.
- **Year length setting:** default **365.25636 days (sidereal year)**, which matches the user's software (see fixtures). Options: 365.25, 365.2425, 360.
- Levels: Maha → Antar → Pratyantar → Sookshma. Show a timeline plus "running now / on selected date".

## 5. The time machine (most important feature)

### 5.1 Controls
- Date-time picker (any date from 1800 to 2100).
- **Step buttons:** −1 year, −1 month, −1 week, −1 day, −1 hour, Now, +1 hour … +1 year. Keyboard ← / → steps by the chosen unit.
- A play button that animates with an adjustable step.
- "Jump to event" from the event list (clicking an eclipse or ingress sets that date).

### 5.2 What updates on each date change
1. **Natal chart with a transit overlay**: natal planets in one colour, transit planets in a second colour inside the same houses. Toggle to a separate side-by-side transit chart.
2. **Transit table**, per body: sidereal degree, sign, nakshatra + pada + lord, retrograde/combust flags, **house from Lagna, house from natal Moon**, gochara result (good/bad, see 5.3), vedha flag, **Tara Bala** (count from birth star ÷ 9 → Janma, Sampat, Vipat, Kshema, Pratyak, Sadhana, Naidhana, Mitra, Param Mitra), natal planets conjunct within orb (default 3°, editable), natal planets aspected.
3. **Aspects (graha drishti)** by sign, from transit to natal: all planets 7th; Mars also 4th and 8th; Jupiter 5th and 9th; Saturn 3rd and 10th; Rahu/Ketu 5th, 7th, 9th (setting, since traditions vary). Highlight a transit that **repeats a natal aspect** (e.g. natal Saturn aspects Mars by 10th; transit Saturn from the same sign repeats it).
4. **Status badges:** Sade Sati phase (Saturn 12th/1st/2nd from Moon), Ashtama Shani (8th), Kantaka Shani (4th, 7th, 10th), Saturn return, Jupiter return.
5. **Running dasha** on the selected date (all four levels).
6. **Divisional transit**: the selected varga can show transit positions in that varga too.

### 5.3 Gochara (Brihat Samhita) data table
Good houses from natal Moon: Sun 3,6,10,11 | Moon 1,3,6,7,10,11 | Mars 3,6,11 | Mercury 2,4,6,8,10,11 | Jupiter 2,5,7,9,11 | Venus 1,2,3,4,5,8,9,11,12 | Saturn 3,6,11 | Rahu/Ketu 3,6,11.

Vedha (good house–blocking house): Sun 3-9, 6-12, 10-4, 11-5 | Moon 1-5, 3-9, 6-12, 7-2, 10-4, 11-8 | Mars & Saturn 3-12, 6-9, 11-5 | Mercury 2-5, 4-3, 6-9, 8-1, 10-8, 11-12 | Jupiter 2-12, 5-4, 7-3, 9-10, 11-8 | Venus 1-8, 2-7, 3-1, 4-10, 5-9, 8-5, 9-11, 11-3, 12-6 | Rahu/Ketu follow Saturn. No vedha between Sun–Saturn or Moon–Mercury.

Store this as editable data; the astrologer will verify it.

## 6. Event scanner (past and future)

A panel with a date range (default: selected date ± 2 years; any range allowed) and checkboxes. All results go in one sortable list, and each row can be clicked to jump there.

**Method:** sample the function at a step suited to the body (Moon 2 h, Sun/Mercury/Venus/Mars 1 day, Jupiter/Saturn/nodes 3 days), detect a change, then **bisect to 1-minute precision**. Run long scans in a Web Worker so the UI never freezes.

| Event | Details to show |
|---|---|
| **Sign ingress** | body, from → to sign, date-time, direct/retrograde entry, natal house entered (from Lagna and from Moon) |
| **Nakshatra ingress** | body, nakshatra + pada, date-time, nakshatra lord, Tara Bala from birth star; flag the 22nd (Vainashika) and other special stars (1, 10, 16, 18, 22, 25) |
| **Retrograde periods** | station retrograde date + degree, station direct date + degree, **duration in days**, signs/nakshatras covered, natal planets crossed |
| **Combustion periods** | start, end, duration |
| **Conjunctions** | pairs (default: Saturn–Rahu, Saturn–Ketu, Jupiter–Saturn, Jupiter–Rahu, Jupiter–Ketu, Mars–Saturn, Mars–Rahu, Mars–Ketu; any pair selectable); **exact date**, period when within orb (default 5°, editable), period when in the same sign, the sign/house where it happens |
| **Eclipses** | solar/lunar, type (total/annular/partial/penumbral), peak date-time, **sidereal degree, nakshatra, natal house**, and natal points within 3° (planets, Lagna, house lords) highlighted as **"hits"** |
| **Returns** | Saturn return, Jupiter return, Rahu return (natal sign and exact degree) |
| **Natal hits** | any slow planet (Jupiter, Saturn, Rahu, Ketu) crossing a natal planet's exact degree, including the 3 passes during retrogrades |
| Optional | Amavasya/Purnima, graha yuddha (two planets within 1°) |

## 7. Event stacking score (later stage)

For any selected date, compute a simple **score per house (1–12)** by counting the factors that hit that house or its lord:
dasha lords ruling or occupying it; dasha lord's transit from Moon (good/bad); slow planet over the house lord; ingress/station within ±45 days; special aspect on the lord; slow malefic conjunction in the house; eclipse within 3° of the lord; Mars debilitated/combust in the house; Jupiter+Saturn both influencing it (double transit, labelled modern).

Show the top houses with the list of factors. This is a reading aid, not a prediction engine.

## 8. UI layout

- **Left:** birth data form, saved-charts list (localStorage, wrapped in try/catch) plus Export/Import JSON.
- **Centre:** chart (North Indian default, South Indian toggle), varga dropdown, transit overlay toggle, AL/UL badges, degrees shown under planet abbreviations.
- **Right:** tabs for Planets | Transit | Dasha | Arudhas & Karakas | Events.
- **Top bar:** the time-machine controls and the selected date, always visible.
- Planet abbreviations: Su Mo Ma Me Ju Ve Sa Ra Ke As. Flags: (R) retrograde, (C) combust, ↑ exalted, ↓ debilitated.
- Mobile-friendly; large readable fonts. Footer note: "Astrology shows tendencies, not certainties."

## 9. Test fixtures (must pass)

### Fixture A — degree-based (client chart, anonymised, from Jagannatha Hora-style output)

D1 sidereal input:
Asc 09°23′21″ Aries · Sun 15°56′46″ Libra · Moon 19°25′10″ Libra · Mars 14°16′22″ Sagittarius · Mercury 14°01′18″ Libra (R) · Jupiter 08°43′04″ Leo · Venus 29°32′26″ Leo · Saturn 13°23′54″ Pisces (R) · Rahu 03°43′54″ Aries · Ketu 03°43′54″ Libra

Expected varga **signs**:

| | As | Su | Mo | Ma | Me | Ju | Ve | Sa | Ra | Ke |
|---|---|---|---|---|---|---|---|---|---|---|
| D2 | Le | Cn | Cn | Le | Le | Le | Cn | Cn | Le | Le |
| D9 | Ge | Aq | Pi | Le | Aq | Ge | Sg | Sc | Ta | Sc |
| D10 | Cn | Pi | Ar | Ar | Aq | Li | Ta | Pi | Ta | Sc |

Expected Jaimini: **AL = Leo, A2 = Leo, A7 = Gemini, A10 = Taurus, A11 = Aries, UL (A12) = Capricorn**.
Chara karakas (7-scheme): AK Venus, AmK Moon, BK Sun, MK Mars, PK Mercury, GK Saturn, DK Jupiter. Karakamsa = Sagittarius.
Moon nakshatra: Swati pada 4 (lord Rahu).

Dasha check: the user's software shows Ketu Mahadasha 2020-08-15 06:51 → 2027-08-16 01:55 and Ketu–Mercury Antardasha 2026-08-18 20:49 → 2027-08-16 01:55. These lengths (7 years ≈ 2556.79 days; 0.99167 years ≈ 362.2 days) match a **365.25636-day year**. Test the period-length maths with this.

### Fixture B — transit dates (Lahiri, published panchang values; tolerance ±1 day, nodes = mean)
- Saturn enters Pisces: 2025-03-29
- Saturn retrograde in Pisces: about 2026-07-27 → 2026-12-11
- Jupiter enters Leo: 2026-10-31; Jupiter turns retrograde: 2026-12-13; Jupiter back to Cancer: 2027-01-25; Jupiter re-enters Leo: 2027-06-26
- Rahu enters Capricorn / Ketu enters Cancer: 2026-12-05
- Saturn enters Aries: 2027-06-03; back to Pisces: 2027-10-20; re-enters Aries: 2028-02-23; Saturn retrograde about 2027-08-09 → 2027-12-24
- Jupiter in 2028: enters Leo 2028-02-28, Virgo 2028-07-24, Libra 2028-12-26
- Rahu/Ketu next shift (Sagittarius/Gemini): 2028-06-24
- Solar eclipse on 2025-03-29 (same day as Saturn's Pisces ingress); its sidereal degree should fall in Pisces (about mid-Pisces)

### Accuracy targets
- Planet longitudes within ~1′ of Jagannatha Hora for the same inputs (after the ayanamsa correction field is set).
- Lagna within ~1′ for the same time and place.
- Ingress and station times within ~1–2 hours of Jagannatha Hora.
- If a test fails, report the difference; **do not silently change the astrology rules**.

## 10. Build stages (each must be usable before moving on)

1. **Stage 1:** time + ayanamsa + planets + nodes + Lagna; D1 North Indian chart; planet table with degrees, nakshatra, pada; Fixture A positions render correctly.
2. **Stage 2:** all vargas + varga dropdown + AL/UL/A1–A12 + chara karakas; Fixture A varga and arudha tests pass. South Indian toggle.
3. **Stage 3:** time machine: date controls, transit overlay, transit table (houses from Lagna and Moon, gochara, vedha, Tara Bala, aspects, Sade Sati badges).
4. **Stage 4:** event scanner (ingress, nakshatra ingress, retrograde periods, combustion, conjunctions, eclipses, returns, natal hits) in a Web Worker; Fixture B passes.
5. **Stage 5:** Vimshottari dasha (4 levels, year-length setting), dasha shown for any selected date.
6. **Stage 6:** Ashtakavarga (BAV/SAV) using BPHS contribution tables. The user will supply Jagannatha Hora output to verify; do not ship until it matches.
7. **Stage 7:** event stacking score, saved charts, export/import, PDF/print view, polish.

After every stage: run tests, run `npm run build`, confirm `dist/chart-tool.html` opens by double-click with no console errors, and write a short note for the user in plain English on what works and how to test it.

## 11. Rules for Claude Code

- The user is not a developer: explain in simple English, give exact commands, and keep the final deliverable a single HTML file.
- **Never invent astrology rules.** If a rule is unclear or traditions differ, make it a setting, choose the common default, and add it to a "Settings & assumptions" panel.
- All angles in degrees normalised to [0, 360); all internal times UTC/JD; sidereal positions everywhere in the UI.
- Keep calculation code pure and unit-tested; no DOM inside `/src/astro`.
- Performance: a single date change must render in under 100 ms; long scans in a Web Worker with a progress bar.
- Privacy: no network calls in the built file; no telemetry.
- Licence: only use permissively licensed libraries (MIT/BSD/Apache). **Do not use Swiss Ephemeris** (AGPL/commercial licence). It was tried on 16 Nov 2026 and removed the same day at the owner's request; astronomy-engine is the only engine.