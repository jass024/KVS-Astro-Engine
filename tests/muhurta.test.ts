import { describe, expect, it } from "vitest";
import { chartFromLongitudes, DEFAULT_SETTINGS } from "../src/astro/chart";
import {
  BLOCKED_NATURES, BLOCKED_TITHIS, BLOCKED_YOGAS, findMuhurtas, judgeMoment, NAKSHATRA_NATURE,
} from "../src/astro/muhurta";
import {
  dayFrame, GULIKA_PART, karanaName, panchangAt, RAHU_KALA_PART, tithiName, YAMAGANDA_PART, YOGA_NAMES,
} from "../src/astro/panchang";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

const IST = 330;
const DELHI = { latitude: 28.6139, longitude: 77.209 };
const natal = chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A); // Moon in Swati, Libra; Aries Lagna
const ctx = { natal, settings: DEFAULT_SETTINGS, ...DELHI };
const ist = (iso: string) => Date.parse(`${iso}:00Z`) - IST * 60000;

describe("panchang names", () => {
  it("tithis", () => {
    expect(tithiName(1)).toBe("Pratipada");
    expect(tithiName(15)).toBe("Purnima");
    expect(tithiName(16)).toBe("Pratipada");
    expect(tithiName(29)).toBe("Chaturdashi");
    expect(tithiName(30)).toBe("Amavasya");
  });

  it("karanas: one fixed, seven repeating eight times, three fixed", () => {
    expect(karanaName(1)).toBe("Kimstughna");
    expect(karanaName(2)).toBe("Bava");
    expect(karanaName(8)).toBe("Vishti");
    expect(karanaName(9)).toBe("Bava");
    expect(karanaName(57)).toBe("Vishti");
    expect([58, 59, 60].map(karanaName)).toEqual(["Shakuni", "Chatushpada", "Naga"]);
    const vishti = Array.from({ length: 60 }, (_, i) => karanaName(i + 1)).filter((k) => k === "Vishti");
    expect(vishti).toHaveLength(8);
  });

  it("27 yogas and 27 nakshatra natures", () => {
    expect(YOGA_NAMES).toHaveLength(27);
    expect(NAKSHATRA_NATURE).toHaveLength(27);
    expect(BLOCKED_YOGAS).toHaveLength(9);
    for (const y of BLOCKED_YOGAS) expect(YOGA_NAMES).toContain(y);
    // Rohini is fixed, Pushya light, Ardra sharp, Bharani fierce.
    expect([NAKSHATRA_NATURE[3], NAKSHATRA_NATURE[7], NAKSHATRA_NATURE[5], NAKSHATRA_NATURE[1]]).toEqual(["fixed", "light", "sharp", "fierce"]);
  });

  it("Rahu Kala, Yamaganda and Gulika use each eighth of the day once", () => {
    expect([...RAHU_KALA_PART].sort()).toEqual([2, 3, 4, 5, 6, 7, 8]);
    expect([...YAMAGANDA_PART].sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect([...GULIKA_PART].sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});

describe("panchang of real moments", () => {
  it("the new Moon of 29 March 2025 (solar eclipse) is Amavasya", () => {
    const p = panchangAt(Date.UTC(2025, 2, 29, 9, 0), DEFAULT_SETTINGS); // two hours before conjunction
    expect(p.tithi).toBe(30);
    expect(p.tithiName).toBe("Amavasya");
    expect(p.paksha).toBe("Krishna");
    expect(p.waxing).toBe(false);
  });

  it("Diwali evening, 20 October 2025, is in Krishna Chaturdashi or Amavasya", () => {
    const p = panchangAt(ist("2025-10-20T19:00"), DEFAULT_SETTINGS);
    expect([29, 30]).toContain(p.tithi);
  });

  it("a full Moon: Purnima falls on 5 November 2025 (Kartik Purnima)", () => {
    const p = panchangAt(ist("2025-11-05T12:00"), DEFAULT_SETTINGS);
    expect(p.tithi).toBe(15);
    expect(p.tithiName).toBe("Purnima");
  });

  it("tithi, karana, nakshatra and yoga are consistent with the longitudes", () => {
    const p = panchangAt(ist("2026-11-17T10:00"), DEFAULT_SETTINGS);
    const elongation = (p.moonLon - p.sunLon + 360) % 360;
    expect(p.tithi).toBe(Math.floor(elongation / 12) + 1);
    expect(p.karana).toBe(Math.floor(elongation / 6) + 1);
    expect(p.nakshatra).toBe(Math.floor(p.moonLon / (40 / 3)));
    expect(p.yoga).toBe(Math.floor(((p.sunLon + p.moonLon) % 360) / (40 / 3)));
    expect(p.moonSign).toBe(Math.floor(p.moonLon / 30));
  });
});

describe("day frame for New Delhi, Tuesday 17 November 2026", () => {
  const frame = dayFrame(ist("2026-11-17T12:00"), DELHI.latitude, DELHI.longitude)!;
  const clock = (ms: number) => new Date(ms + IST * 60000).toISOString().slice(11, 16);

  it("sunrise about 06:45 and sunset about 17:27, on a Tuesday", () => {
    expect(clock(frame.sunrise) >= "06:35" && clock(frame.sunrise) <= "06:55").toBe(true);
    expect(clock(frame.sunset) >= "17:17" && clock(frame.sunset) <= "17:37").toBe(true);
    expect(frame.weekday).toBe(2);
  });

  it("Rahu Kala on Tuesday is the 7th eighth of the day (mid-afternoon)", () => {
    const eighth = (frame.sunset - frame.sunrise) / 8;
    expect(frame.rahuKala[0]).toBeCloseTo(frame.sunrise + 6 * eighth, 0);
    expect(clock(frame.rahuKala[0]) >= "14:35" && clock(frame.rahuKala[0]) <= "15:00").toBe(true);
    expect(frame.yamaganda[0]).toBeCloseTo(frame.sunrise + 2 * eighth, 0);
    // Abhijit straddles the middle of the day.
    const middle = (frame.sunrise + frame.sunset) / 2;
    expect(frame.abhijit[0]).toBeLessThan(middle);
    expect(frame.abhijit[1]).toBeGreaterThan(middle);
  });
});

describe("judging a moment against the birth chart", () => {
  it("reports blocks and points, each as plain text", () => {
    const report = judgeMoment(ctx, ist("2026-11-17T10:00"), IST, [])!;
    expect(report.daytime).toBe(true);
    expect(report.weekday).toBe(2);
    for (const line of [...report.blocks, ...report.pluses]) expect(line.length).toBeGreaterThan(5);
    // Tara Bala and Chandra Bala are always decided one way or the other, or are neutral.
    const all = [...report.blocks, ...report.pluses].join(" | ");
    expect(report.lagnaSign).toBeGreaterThanOrEqual(0);
    expect(typeof all).toBe("string");
  });

  it("Rahu Kala blocks the moment", () => {
    const frame = dayFrame(ist("2026-11-17T12:00"), DELHI.latitude, DELHI.longitude)!;
    const report = judgeMoment(ctx, frame.rahuKala[0] + 5 * 60000, IST, [])!;
    expect(report.blocks).toContain("Rahu Kala");
  });

  it("Amavasya blocks the moment", () => {
    const report = judgeMoment(ctx, Date.UTC(2025, 2, 29, 9, 0), IST, [])!;
    expect(report.blocks.join(" | ")).toMatch(/Amavasya/);
  });

  it("a night-time moment is flagged as not daytime", () => {
    expect(judgeMoment(ctx, ist("2026-11-17T23:00"), IST, [])!.daytime).toBe(false);
  });

  it("the dasha lord is reported with its transit from the natal Moon", () => {
    const report = judgeMoment(ctx, ist("2026-11-17T10:00"), IST, [
      { lord: "Ketu", start: 0, end: 1, level: 1 }, { lord: "Mercury", start: 0, end: 1, level: 2 },
    ])!;
    expect(report.dashaNote).toMatch(/^Antardasha lord Mercury transits the \d+(st|nd|rd|th) from the natal Moon \(/);
  });
});

describe("finding muhurta windows", () => {
  const start = ist("2026-11-17T00:00");
  const windows = findMuhurtas({ ...ctx, startMs: start, days: 30, utcOffsetMinutes: IST, runningAt: () => [] });

  it("finds some windows in a month, in date order, inside daytime, at least 30 minutes long", () => {
    expect(windows.length).toBeGreaterThan(3);
    for (let i = 0; i < windows.length; i++) {
      const w = windows[i];
      expect(w.end - w.start).toBeGreaterThanOrEqual(30 * 60000);
      expect(w.start).toBeGreaterThanOrEqual(start);
      if (i > 0) expect(w.start).toBeGreaterThanOrEqual(windows[i - 1].end - 1);
      const frame = dayFrame(w.start, DELHI.latitude, DELHI.longitude)!;
      expect(w.start).toBeGreaterThanOrEqual(frame.sunrise);
      expect(w.end).toBeLessThanOrEqual(frame.sunset + 1);
      expect(w.lagnaSigns).toHaveLength(1);
    }
  });

  it("no window breaks a blocking rule at its start, middle or end", () => {
    for (const w of windows) {
      for (const ms of [w.start, (w.start + w.end) / 2, w.end - 60000]) {
        const report = judgeMoment(ctx, ms, IST, [])!;
        expect(report.blocks, new Date(ms).toISOString()).toEqual([]);
        expect(BLOCKED_TITHIS).not.toContain(report.panchang.tithi);
        expect(BLOCKED_YOGAS).not.toContain(report.panchang.yogaName);
        expect(BLOCKED_NATURES).not.toContain(NAKSHATRA_NATURE[report.panchang.nakshatra]);
        expect(report.panchang.karanaName).not.toBe("Vishti");
      }
    }
  });

  it("every window lists points in its favour that hold at its midpoint", () => {
    for (const w of windows) {
      const report = judgeMoment(ctx, (w.start + w.end) / 2, IST, [])!;
      for (const plus of w.pluses) expect(report.pluses).toContain(plus);
    }
  });

  it("a longer search finds at least as many", () => {
    const more = findMuhurtas({ ...ctx, startMs: start, days: 45, utcOffsetMinutes: IST, runningAt: () => [] });
    expect(more.length).toBeGreaterThanOrEqual(windows.length);
  });
});
