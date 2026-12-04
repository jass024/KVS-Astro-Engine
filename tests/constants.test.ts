import { describe, expect, it } from "vitest";
import { NAKSHATRAS, NAKSHATRA_LORD_CYCLE, SIGNS, SIGN_ABBR } from "../src/astro/constants";

describe("constants", () => {
  it("has 12 signs, 27 nakshatras and 9 lords", () => {
    expect(SIGNS).toHaveLength(12);
    expect(SIGN_ABBR).toHaveLength(12);
    expect(NAKSHATRAS).toHaveLength(27);
    expect(NAKSHATRA_LORD_CYCLE).toHaveLength(9);
  });
});
