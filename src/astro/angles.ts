// Small angle helpers. All angles are in degrees.

export const DEG = Math.PI / 180;

/** Normalise to [0, 360). */
export function norm360(deg: number): number {
  const r = deg % 360;
  return r < 0 ? r + 360 : r;
}

/** Signed difference a - b, wrapped to [-180, 180). */
export function diff180(a: number, b: number): number {
  return norm360(a - b + 180) - 180;
}

export function signIndex(lon: number): number {
  return Math.floor(norm360(lon) / 30) % 12;
}

export function degInSign(lon: number): number {
  return norm360(lon) % 30;
}

/** Format degrees as DD°MM′SS″ (truncated to the arcsecond, like most astrology software). */
export function formatDms(deg: number, withSeconds = true): string {
  const sign = deg < 0 ? "-" : "";
  const total = Math.floor(Math.abs(deg) * 3600 + 1e-6);
  const d = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return withSeconds ? `${sign}${p(d)}°${p(m)}′${p(s)}″` : `${sign}${p(d)}°${p(m)}′`;
}

/** Degrees, minutes, seconds -> decimal degrees. */
export function dms(d: number, m = 0, s = 0): number {
  return d + m / 60 + s / 3600;
}
