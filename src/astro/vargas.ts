// All divisional charts (D1..D60). Spec: CLAUDE.md section 4.7.
// The rules themselves are data in constants.ts (VARGAS); this file only applies them.

import { norm360 } from "./angles";
import { VARGAS, type VargaDef } from "./constants";

const EPS = 1e-9;
const BY_N = new Map<number, VargaDef>(VARGAS.map((v) => [v.n, v]));

export function vargaDef(n: number): VargaDef {
  const def = BY_N.get(n);
  if (!def) throw new Error(`Unknown divisional chart D${n}`);
  return def;
}

/** Sign (0 = Aries) of a sidereal longitude in the divisional chart D-n. */
export function vargaSign(siderealLon: number, n: number): number {
  const lon = norm360(siderealLon);
  const sign = Math.floor(lon / 30 + EPS) % 12;
  const d = Math.max(0, lon - sign * 30);
  const odd = sign % 2 === 0; // Aries, Gemini, Leo, ...
  const { rule } = vargaDef(n);

  if (rule.type === "unequal") {
    const parts = odd ? rule.odd : rule.even;
    for (const [end, result] of parts) if (d + EPS < end) return result;
    return parts[parts.length - 1][1];
  }

  const p = Math.min(n - 1, Math.floor((d * n) / 30 + EPS));
  switch (rule.type) {
    case "table":
      return (odd ? rule.odd : rule.even)[p];
    case "offset":
      return (sign + (odd ? rule.odd : rule.even) + p * (rule.step ?? 1)) % 12;
    case "parity":
      return ((odd ? rule.odd : rule.even) + p) % 12;
    case "element":
      return (rule.starts[sign % 4] + p) % 12;
    case "modality":
      return (rule.starts[sign % 3] + p) % 12;
  }
}

/** Degree to display inside the varga sign: (d × n) mod 30. Null for D30 (unequal parts). */
export function vargaDegree(siderealLon: number, n: number): number | null {
  if (vargaDef(n).rule.type === "unequal") return null;
  const d = norm360(siderealLon) % 30;
  return (d * n) % 30;
}
