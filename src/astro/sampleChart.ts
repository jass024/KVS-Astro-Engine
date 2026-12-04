// Fixture A from CLAUDE.md section 9: sidereal D1 positions (anonymised chart).
// Used by the unit tests and by the "Load sample chart" button.

import { dms } from "./angles";
import type { RawPosition } from "./chart";
import type { GrahaId } from "./constants";

const sign = (index: number, d: number, m: number, s: number) => index * 30 + dms(d, m, s);

/**
 * The moment (UTC) at which the engine's Moon equals the fixture's Moon. The fixture
 * has no birth data; this is worked back from the Moon's degree and is used only so
 * the dasha can be shown for the sample chart.
 */
export const FIXTURE_A_MOMENT = Date.UTC(1967, 10, 2, 11, 39, 41);

export const FIXTURE_A_ASC = sign(0, 9, 23, 21); // Aries

export const FIXTURE_A: Record<GrahaId, RawPosition> = {
  Sun: { lon: sign(6, 15, 56, 46), retrograde: false }, // Libra
  Moon: { lon: sign(6, 19, 25, 10), retrograde: false }, // Libra
  Mars: { lon: sign(8, 14, 16, 22), retrograde: false }, // Sagittarius
  Mercury: { lon: sign(6, 14, 1, 18), retrograde: true }, // Libra (R)
  Jupiter: { lon: sign(4, 8, 43, 4), retrograde: false }, // Leo
  Venus: { lon: sign(4, 29, 32, 26), retrograde: false }, // Leo
  Saturn: { lon: sign(11, 13, 23, 54), retrograde: true }, // Pisces (R)
  Rahu: { lon: sign(0, 3, 43, 54), retrograde: true }, // Aries
  Ketu: { lon: sign(6, 3, 43, 54), retrograde: true }, // Libra
};
