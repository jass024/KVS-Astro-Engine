# KVS Astrology Engine

**A Vedic chart and transit time machine that runs entirely in your browser.**

Enter a birth chart once, then move to any date from 1800 to 2100. The engine shows where every planet was, or will be, transiting over the natal chart: houses, nakshatras, retrogrades, conjunctions, eclipses and the running dasha. It works on the sidereal zodiac with Lahiri (Chitrapaksha) ayanamsa.

The tool is a single HTML file. You can double-click it and use it offline. It has no server, no account, no tracking and makes no network calls, so a client's birth details never leave the computer.

> Astrology shows tendencies, not certainties.

---

## Features

### Charts
- **North Indian and South Indian** chart styles, with light and dark themes.
- **Divisional charts:** D1, D2, D3, D4, D7, D9, D10, D12, D16, D20, D24, D27, D30, D40, D45 and D60, all following Parashari rules. Transits can be shown inside any varga.
- **Planet table:** sidereal degree, sign, nakshatra, pada, nakshatra lord, retrograde and combust flags, and dignity.
- **Rahu and Ketu:** mean node (default) or true node.
- **Lagna:** whole-sign houses counted from the Lagna.

### The time machine
- Step through time by hour, day, week, month or year, use the arrow keys, or press **Play** to animate.
- A **transit overlay** places natal and transiting planets in the same chart.
- **Transit table**, per planet:
  - house from Lagna and house from the natal Moon;
  - Gochara result (Brihat Samhita) and vedha;
  - Tara Bala;
  - conjunctions with and aspects to natal planets.
- **Status badges:** Sade Sati phase, Ashtama Shani, Kantaka Shani, and Saturn and Jupiter returns.

### Event scanner (past and future)
Searches any date range and lists every event in one sortable table. Click a row to jump to that moment. Event types:
- sign and nakshatra ingresses;
- retrograde periods with station dates and degrees;
- combustion periods;
- conjunctions;
- solar and lunar eclipses, with natal "hits";
- Saturn, Jupiter and Rahu returns;
- slow-planet crossings of natal degrees.

Long scans run in the background, so the page never freezes.

### Dasha
- **Vimshottari** dasha in four levels: Maha, Antar, Pratyantar and Sookshma.
- Shows which periods are running on any selected date, with progress bars and a full timeline.
- Life events can be pinned to the timeline.
- The year length is a setting. The default is the 365.25636-day sidereal year; 365.25, 365.2425 and 360 days are also available.

### Jaimini
- Arudha padas A1–A12, with AL and UL badges shown on the chart.
- Chara karakas in the 7- or 8-planet scheme.
- Karakamsa.

### Strengths
- Shadbala.
- Vimshopaka Bala, with each planet's standing in all sixteen divisional charts.
- Ashtakavarga (BAV and SAV) as heat-map tables.

### Panchanga and Muhurta
- The five limbs: tithi, vara, nakshatra, yoga and karana.
- Moon phase, the day's timings, and Rahu Kala, Yamaganda and Gulika.

### Interpretation and techniques
- A plain-language chart summary.
- Readings of the running dasha.
- Yogas and doshas.
- Kota Chakra.
- An event-stacking score per house, as a reading aid.

### Practical
- **Saved charts** are kept in your browser.
- **Import and export** to JSON.
- **Print / PDF** view, and an image export of the chart.
- **Offline place search:** every Indian district headquarters and town of 5,000+ people, plus major world cities.
- **Historical time warning** for India before 1947, including the 1942–1945 war-time offset.

---

## How to use it

1. Open **`chart-tool.html`** by double-clicking it. Any modern browser will do: Chrome, Edge, Firefox or Safari.
2. Enter the birth date, the local time, the UTC offset (for example `+05:30`) and the place.
3. Press **Calculate chart**.
4. Use the time-machine bar at the top to move through dates, and the tabs to switch between sections.

There is also a "Sample chart" for trying the tool without real birth data.

**Matching other software:** in Settings you can add a manual ayanamsa correction in arcseconds, so positions line up exactly with the program you compare against.

---

## Building from source

You need [Node.js](https://nodejs.org) version 20 or later.

```bash
npm install        # install the tools (one time)
npm run dev        # live development server
npm test           # run the unit tests
npm run build      # produce dist/chart-tool.html
```

`npm run build` writes one self-contained file, **`dist/chart-tool.html`**, with everything inlined. That file is the whole application, and you can copy it anywhere.

---

## Project structure

```
src/
  astro/      calculations only, with no page code: time, ayanamsa, planets, nodes,
              Lagna, nakshatras, vargas, arudhas, karakas, dasha, transits,
              events, gochara, strengths, panchanga and the interpretation rules
  ui/         chart drawing (North / South Indian SVG), tables, panels, app wiring,
              and the background event scanner (Web Worker)
  index.html  page layout and styles
tests/        unit tests and reference fixtures
scripts/      build helpers
tools/        script that builds the offline Indian place list
docs/         design notes
```

Astrology rules are kept in data tables, mainly in `src/astro/constants.ts`. A rule can be corrected there without touching the calculation logic.

---

## Accuracy and method

- **Astronomy:** planet, Sun and Moon positions and eclipse searches come from [astronomy-engine](https://github.com/cosinekitty/astronomy).
- **Ayanamsa:** Lahiri, fixed at 23°15′00.658″ on 21 March 1956 and advanced by IAU 2006 general precession. It comes to about 23°51′ at J2000.
- **Lagna:** calculated from local apparent sidereal time, latitude and true obliquity.
- **Tests:** reference charts and published panchang transit dates are checked in the unit tests. Accuracy targets are positions within about 1′ and ingress times within 1–2 hours.
- **Traditions that differ are settings, not hidden choices.** Examples:
  - mean or true node;
  - the dasha year length;
  - Rahu and Ketu aspects;
  - the 7- or 8-karaka scheme.

  Each setting is listed in the in-app "Settings & assumptions" panel.
- Sections that have not yet been checked against established software are labelled in the app.

---

## Privacy

- Everything is calculated on your own computer.
- The built file makes no network requests and contains no analytics.
- Saved charts are stored only in your browser's local storage. You can move them between computers with Export and Import.

---

## Credits

**Author and contributor:** Jaswinder Singh

Third-party data and libraries:
- [astronomy-engine](https://github.com/cosinekitty/astronomy) by Don Cross. MIT licence.
- Place data from [GeoNames](https://www.geonames.org), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Classical sources for the rules include Brihat Parashara Hora Shastra and Brihat Samhita. Jaimini techniques follow the Jaimini Sutras as commonly taught. The source for each rule is named next to it in the app.
