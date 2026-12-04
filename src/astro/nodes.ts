// Mean and true Rahu/Ketu. Spec: CLAUDE.md section 4.4.

import { type AstroTime, GeoMoonState, RotateState, Rotation_EQJ_ECT } from "astronomy-engine";
import { DEG, norm360 } from "./angles";
import { lahiriAyanamsa } from "./ayanamsa";
import { centuriesTT } from "./positions";

export type NodeType = "mean" | "true";

/** Mean ascending node of the Moon (Meeus), tropical, mean equinox of date. T = centuries TT from J2000. */
export function meanNodeTropical(T: number): number {
  return norm360(
    125.0445479 - 1934.1362891 * T + 0.0020754 * T ** 2 + T ** 3 / 467441 - T ** 4 / 60616000,
  );
}

/**
 * True (osculating) ascending node, tropical, ecliptic of date.
 * Computed directly from the Moon's position and velocity (the node of its
 * instantaneous orbit plane on the ecliptic of date), so no series coefficients are needed.
 */
export function trueNodeTropical(time: AstroTime): number {
  const s = RotateState(Rotation_EQJ_ECT(time), GeoMoonState(time));
  // Angular momentum h = r x v; the ascending node points along z x h = (-hy, hx, 0).
  const hx = s.y * s.vz - s.z * s.vy;
  const hy = s.z * s.vx - s.x * s.vz;
  return norm360(Math.atan2(hx, -hy) / DEG);
}

/** Sidereal (Lahiri) longitude of Rahu. Ketu = Rahu + 180°. */
export function rahuSidereal(time: AstroTime, type: NodeType, ayanamsaCorrectionArcsec = 0): number {
  const T = centuriesTT(time);
  const tropical = type === "true" ? trueNodeTropical(time) : meanNodeTropical(T);
  return norm360(tropical - lahiriAyanamsa(T, ayanamsaCorrectionArcsec));
}
