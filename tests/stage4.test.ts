import { describe, expect, it } from "vitest";
import { chartFromLongitudes, DEFAULT_SETTINGS } from "../src/astro/chart";
import { DEFAULT_PAIRS, scanEvents, type AstroEvent, type EventType, type ScanRequest } from "../src/astro/events";
import { DAY, findStateChanges, runToEnd, truePeriods } from "../src/astro/search";
import { FIXTURE_A, FIXTURE_A_ASC } from "./fixtures/fixtureA";

const natal = chartFromLongitudes(FIXTURE_A_ASC, FIXTURE_A);
const IST = 330;

function scan(from: string, to: string, types: EventType[], extra: Partial<ScanRequest> = {}): AstroEvent[] {
  return runToEnd(
    scanEvents({
      start: Date.parse(`${from}T00:00:00Z`),
      end: Date.parse(`${to}T00:00:00Z`),
      types,
      includeMoon: false,
      pairs: [...DEFAULT_PAIRS],
      conjunctionOrb: 5,
      natal,
      settings: DEFAULT_SETTINGS,
      utcOffsetMinutes: IST,
      ...extra,
    }),
  );
}

/** Calendar date in India (IST), as YYYY-MM-DD. */
const istDate = (ms: number) => new Date(ms + IST * 60000).toISOString().slice(0, 10);

/** Difference in days between an event and a published date (both as IST calendar dates). */
function daysOff(ms: number, published: string): number {
  return Math.round((Date.parse(istDate(ms)) - Date.parse(published)) / DAY);
}

function expectOn(events: AstroEvent[], title: string, published: string, toleranceDays = 1): AstroEvent {
  const matches = events.filter((e) => e.title === title);
  const best = matches.sort((a, b) => Math.abs(daysOff(a.time, published)) - Math.abs(daysOff(b.time, published)))[0];
  expect(best, `no "${title}" event found`).toBeDefined();
  const off = daysOff(best.time, published);
  expect(Math.abs(off), `"${title}": got ${istDate(best.time)}, published ${published} (${off} days off)`).toBeLessThanOrEqual(toleranceDays);
  return best;
}

describe("search", () => {
  it("finds a change to the minute", () => {
    const target = Date.UTC(2026, 0, 10, 13, 37);
    const changes = runToEnd(findStateChanges((ms) => ms >= target, Date.UTC(2026, 0, 1), Date.UTC(2026, 1, 1), 3 * DAY));
    expect(changes).toEqual([{ time: target, from: false, to: true }]);
  });

  it("finds two changes inside one sampling step", () => {
    const a = Date.UTC(2026, 0, 10, 6);
    const b = Date.UTC(2026, 0, 10, 18);
    // Sampling every 5 days from 1 Jan lands on 6 Jan and 11 Jan: both changes are in one step,
    // but the state differs at the two ends only if we look inside; here it is the same at both ends.
    const missed = runToEnd(findStateChanges((ms) => ms >= a && ms < b, Date.UTC(2026, 0, 1), Date.UTC(2026, 1, 1), 5 * DAY));
    expect(missed).toEqual([]); // documented limit: the step must be shorter than the event
    const found = runToEnd(findStateChanges((ms) => ms >= a && ms < b, Date.UTC(2026, 0, 1), Date.UTC(2026, 1, 1), DAY / 4));
    expect(truePeriods(found)).toEqual([{ start: a, end: b }]);
  });
});

describe("Fixture B - published transit dates (Lahiri, mean node, ±1 day)", () => {
  const ingress = scan("2025-01-01", "2029-01-15", ["ingress"]);
  const retro = scan("2026-01-01", "2028-06-01", ["retrograde"]);

  it("Saturn enters Pisces 2025-03-29", () => {
    expectOn(ingress, "Saturn enters Pisces", "2025-03-29");
  });

  it("Saturn retrograde in Pisces: 2026-07-27 to 2026-12-11", () => {
    const period = expectOn(retro, "Saturn retrograde", "2026-07-27");
    expect(Math.abs(daysOff(period.end!, "2026-12-11"))).toBeLessThanOrEqual(1);
    expect(period.lines.join(" ")).toMatch(/Signs: Pisces/);
  });

  it("Jupiter: Leo 2026-10-31, retrograde 2026-12-13, Cancer 2027-01-25, Leo 2027-06-26", () => {
    expectOn(ingress, "Jupiter enters Leo", "2026-10-31");
    expectOn(retro, "Jupiter retrograde", "2026-12-13");
    const back = expectOn(ingress, "Jupiter enters Cancer", "2027-01-25");
    expect(back.lines[0]).toMatch(/retrograde entry/);
    expectOn(ingress, "Jupiter enters Leo", "2027-06-26");
  });

  it("Rahu enters Capricorn / Ketu enters Cancer 2026-12-05", () => {
    expectOn(ingress, "Rahu enters Capricorn", "2026-12-05");
    expectOn(ingress, "Ketu enters Cancer", "2026-12-05");
  });

  it("Saturn: Aries 2027-06-03, Pisces 2027-10-20, Aries 2028-02-23; retrograde 2027-08-09 to 2027-12-24", () => {
    expectOn(ingress, "Saturn enters Aries", "2027-06-03");
    expectOn(ingress, "Saturn enters Pisces", "2027-10-20");
    expectOn(ingress, "Saturn enters Aries", "2028-02-23");
    const period = expectOn(retro, "Saturn retrograde", "2027-08-09");
    expect(Math.abs(daysOff(period.end!, "2027-12-24"))).toBeLessThanOrEqual(1);
  });

  it("Jupiter in 2028: Leo 2028-02-28, Virgo 2028-07-24, Libra 2028-12-26", () => {
    expectOn(ingress, "Jupiter enters Leo", "2028-02-28");
    expectOn(ingress, "Jupiter enters Virgo", "2028-07-24");
    expectOn(ingress, "Jupiter enters Libra", "2028-12-26");
  });

  it("Rahu/Ketu next shift (Sagittarius/Gemini) 2028-06-24", () => {
    expectOn(ingress, "Rahu enters Sagittarius", "2028-06-24");
    expectOn(ingress, "Ketu enters Gemini", "2028-06-24");
  });

  it("solar eclipse on 2025-03-29 falls in mid-Pisces", () => {
    const eclipses = scan("2025-03-01", "2025-04-30", ["eclipse"]);
    const solar = expectOn(eclipses, "Solar eclipse (partial)", "2025-03-29", 0);
    expect(solar.lines[0]).toMatch(/^Sun at 1[2-7]°\d\d′ Pisces/);
    // 14-15° Pisces is within 3° of natal Saturn (13°23′54″ Pisces): a hit on the 10th and 11th lord.
    expect(solar.hit).toBe(true);
    expect(solar.lines.join(" ")).toMatch(/Saturn, lord of the 10th and 11th/);
  });
});

describe("other event types (sample chart, 2025-2027)", () => {
  it("conjunction: Saturn-Rahu... none in range, Mars-Saturn has one with its periods", () => {
    const events = scan("2026-01-01", "2026-12-31", ["conjunction"], { pairs: [["Mars", "Saturn"]] });
    expect(events.length).toBeGreaterThanOrEqual(1);
    for (const e of events) {
      expect(e.title).toBe("Mars–Saturn conjunction (exact)");
      expect(e.lines[0]).toMatch(/^At \d\d°\d\d′ Pisces/); // Saturn is in Pisces all of 2026
      expect(e.lines[1]).toMatch(/^Within 5°: \d/);
      expect(e.lines[2]).toMatch(/^In the same sign: \d/);
    }
  });

  it("returns: Saturn crosses its natal degree once (it turns direct at about 14° Pisces, above 13°24′)", () => {
    const events = scan("2025-01-01", "2028-01-01", ["return"]);
    const exact = events.filter((e) => e.title === "Saturn return (exact)");
    expect(exact.map((e) => e.lines[1])).toEqual(["Direct pass · pass 1 of 1"]);
    expect(istDate(exact[0].time).slice(0, 4)).toBe("2026");
    expect(events.some((e) => e.title === "Saturn return begins")).toBe(true);
    expect(events.some((e) => e.title === "Jupiter return begins")).toBe(true);
  });

  it("natal hits: three passes when the degree lies inside the retrograde arc", () => {
    // Saturn's 2026 retrograde runs from about 20° back to about 14° Pisces; put natal Mars at 17° Pisces.
    const withMars = chartFromLongitudes(FIXTURE_A_ASC, { ...FIXTURE_A, Mars: { lon: 11 * 30 + 17, retrograde: false } });
    const events = scan("2026-01-01", "2027-12-31", ["natalHit"], { natal: withMars });
    const passes = events.filter((e) => e.title === "Saturn crosses natal Mars");
    expect(passes.map((e) => e.lines[1])).toEqual([
      "Direct pass · pass 1 of 3", "Retrograde pass · pass 2 of 3", "Direct pass · pass 3 of 3",
    ]);
  });

  it("natal hits: slow planets only, never a planet on itself (that is a return)", () => {
    const events = scan("2026-01-01", "2027-01-01", ["natalHit"]);
    expect(events.length).toBeGreaterThan(0);
    for (const e of events) {
      expect(e.title).toMatch(/^(Jupiter|Saturn|Rahu|Ketu) crosses natal /);
      expect(e.title).not.toMatch(/^(Jupiter crosses natal Jupiter|Saturn crosses natal Saturn|Rahu crosses natal Rahu)$/);
    }
  });

  it("combustion and nakshatra ingress produce sensible events", () => {
    const events = scan("2026-01-01", "2027-01-01", ["combustion", "nakshatra"]);
    const combust = events.filter((e) => e.type === "combustion");
    expect(combust.filter((e) => e.title === "Mercury combust").length).toBeGreaterThanOrEqual(4);
    for (const e of combust) expect(e.end!).toBeGreaterThan(e.time);
    const sunStars = events.filter((e) => e.type === "nakshatra" && e.title.startsWith("Sun enters"));
    expect(sunStars.length).toBeGreaterThanOrEqual(26);
    expect(sunStars.length).toBeLessThanOrEqual(28);
    // Swati is the birth star: entering it is flagged as Janma.
    const janma = events.find((e) => e.title.startsWith("Sun enters Swati"))!;
    expect(janma.hit).toBe(true);
    expect(janma.lines.join(" ")).toMatch(/Janma/);
    // Combustion rows give the degree and nakshatra at both ends, and the length.
    const mercury = combust.find((e) => e.title === "Mercury combust")!;
    expect(mercury.lines[0]).toMatch(/^Becomes combust: \d+ \w+ \d{4} \d\d:\d\d at \d\d°\d\d′ \w+, [A-Z]/);
    expect(mercury.lines[1]).toMatch(/^Combustion ends: .* at \d\d°\d\d′ \w+, [A-Z]/);
    expect(mercury.lines[2]).toMatch(/^Combust for [\d.]+ (days|hours)$/);
  });

  it("sign ingress: entry degree, nakshatra at entry and length of stay", () => {
    const events = scan("2025-03-01", "2025-04-30", ["ingress"]);
    const saturn = events.find((e) => e.title === "Saturn enters Pisces")!;
    expect(saturn.lines[0]).toBe("Leaves Aquarius and enters Pisces at 00°00′ Pisces · direct entry");
    expect(saturn.lines[1]).toBe("Nakshatra at entry: Purva Bhadrapada pada 4 (lord Jupiter)");
    // Saturn stays in Pisces until it enters Aries on 3 June 2027 (Fixture B): about 796 days.
    expect(saturn.lines[3]).toBe("Ashtakavarga of Pisces: SAV 29; Saturn has 2 in its own BAV");
    expect(saturn.lines[4]).toMatch(/^Stays in Pisces until 3 Jun 2027 \d\d:\d\d \(79\d days\), then enters Aries$/);
    expect(istDate(saturn.end!)).toBe("2027-06-03");
  });

  it("a retrograde entry is at the end of the sign", () => {
    const events = scan("2027-01-01", "2027-02-28", ["ingress"]);
    const jupiter = events.find((e) => e.title === "Jupiter enters Cancer")!;
    expect(jupiter.lines[0]).toBe("Leaves Leo and enters Cancer at 29°59′ Cancer · retrograde entry");
    expect(jupiter.lines[1]).toMatch(/^Nakshatra at entry: Ashlesha pada 4/);
    expect(jupiter.lines[4]).toMatch(/^Stays in Cancer until 2\d Jun 2027 .* then enters Leo$/);
  });

  it("nakshatra ingress: entry degree and stay; a natal planet in the star is highlighted with its closeness", () => {
    // Natal Saturn is at 13°23′54″ Pisces, in Uttara Bhadrapada (3°20′ to 16°40′ Pisces).
    const events = scan("2025-01-01", "2027-12-31", ["nakshatra"]);
    const entries = events.filter((e) => e.title.startsWith("Saturn enters Uttara Bhadrapada"));
    expect(entries.length).toBeGreaterThanOrEqual(1);
    const first = entries[0];
    expect(first.title).toBe("Saturn enters Uttara Bhadrapada (natal Saturn here)");
    expect(first.hit).toBe(true);
    expect(first.lines[0]).toMatch(/^Enters at 03°20′ Pisces · pada 1 · nakshatra lord Saturn$/);
    expect(first.lines[1]).toMatch(/^Stays in Uttara Bhadrapada until .* \(\d+ days\), then enters /);
    expect(first.lines).toContain("Natal Saturn is in this nakshatra at 13°23′ Pisces");
    const all = entries.flatMap((e) => e.lines).join("\n");
    expect(all).toMatch(/Within 1° of natal Saturn: \d+ \w+ 2026 \d\d:\d\d to \d+ \w+ 202\d \d\d:\d\d \(\d+ days\)/);
    expect(all).toMatch(/Exactly on natal Saturn's degree: \d+ \w+ 2026 \d\d:\d\d/);
    // A star with no natal planet in it is not highlighted for that reason.
    const plain = events.find((e) => e.title === "Saturn enters Revati");
    if (plain) expect(plain.lines.join(" ")).not.toMatch(/Natal /);
  });

  it("the closeness orb can be changed", () => {
    const wide = scan("2025-01-01", "2027-12-31", ["nakshatra"], { closeOrb: 3 });
    const lines = wide.filter((e) => e.title.startsWith("Saturn enters Uttara Bhadrapada")).flatMap((e) => e.lines);
    expect(lines.join("\n")).toMatch(/Within 3° of natal Saturn/);
  });

  it("retrograde rows give both station degrees with nakshatra, the length, and the direct phase after", () => {
    const events = scan("2026-06-01", "2026-12-31", ["retrograde"]);
    const saturn = events.find((e) => e.title === "Saturn retrograde")!;
    expect(saturn.lines[0]).toMatch(/^Turns retrograde: 2\d Jul 2026 \d\d:\d\d at \d\d°\d\d′ Pisces, Revati$/);
    expect(saturn.lines[1]).toMatch(/^Turns direct: 1\d Dec 2026 \d\d:\d\d at 1\d°\d\d′ Pisces, Uttara Bhadrapada$/);
    expect(saturn.lines[2]).toMatch(/^Retrograde for 13\d days, moving back 0\d°\d\d′$/);
    expect(saturn.lines.join("\n")).toMatch(/Then direct for 2\d\d days, until it turns retrograde again on \d+ Aug 2027 .* at \d\d°\d\d′ Aries, /);
  });

  it("events come back sorted by date, and the Moon is left out unless asked", () => {
    const events = scan("2026-11-01", "2026-12-01", ["ingress"]);
    expect(events.some((e) => e.title.startsWith("Moon"))).toBe(false);
    const withMoon = scan("2026-11-01", "2026-12-01", ["ingress"], { includeMoon: true });
    expect(withMoon.filter((e) => e.title.startsWith("Moon")).length).toBeGreaterThanOrEqual(12);
    const times = withMoon.map((e) => e.time);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it("reports progress from 0 to 1", () => {
    const gen = scanEvents({
      start: Date.UTC(2026, 0, 1), end: Date.UTC(2026, 6, 1), types: ["ingress", "eclipse"], includeMoon: false,
      pairs: [], conjunctionOrb: 5, natal, settings: DEFAULT_SETTINGS, utcOffsetMinutes: IST,
    });
    const seen: number[] = [];
    let step = gen.next();
    while (!step.done) {
      seen.push(step.value);
      step = gen.next();
    }
    expect(seen[seen.length - 1]).toBe(1);
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(0);
  });
});
