// Generic event search: sample a function, detect a change, bisect to the minute.
// Spec: CLAUDE.md section 6.

export const MINUTE = 60000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export interface Change<T> {
  /** UTC milliseconds, rounded to the minute. */
  time: number;
  from: T;
  to: T;
}

/**
 * Find every moment where `state` changes value between `start` and `end`.
 *
 * The function is sampled every `stepMs`; when two samples differ, the moment
 * of change is narrowed down by bisection to well under one minute.
 *
 * This is a generator that yields now and then (returning nothing useful) so a
 * long scan can report progress and be interrupted; the result is its return value.
 */
export function* findStateChanges<T>(
  state: (ms: number) => T, start: number, end: number, stepMs: number,
): Generator<void, Change<T>[]> {
  const out: Change<T>[] = [];
  let t0 = start;
  let s0 = state(t0);
  let samples = 0;
  while (t0 < end) {
    const t1 = Math.min(end, t0 + stepMs);
    const s1 = state(t1);
    if (s1 !== s0) {
      // Bisect for the FIRST change after t0 (there may be more than one in this step).
      let lo = t0;
      let hi = t1;
      while (hi - lo > MINUTE / 4) {
        const mid = (lo + hi) / 2;
        if (state(mid) !== s0) hi = mid;
        else lo = mid;
      }
      const after = state(hi);
      out.push({ time: Math.round(hi / MINUTE) * MINUTE, from: s0, to: after });
      t0 = hi;
      s0 = after;
    } else {
      t0 = t1;
    }
    if (++samples % 400 === 0) yield;
  }
  return out;
}

/** Run a search generator to the end and return its result (for tests and small scans). */
export function runToEnd<T>(generator: Generator<unknown, T>): T {
  let step = generator.next();
  while (!step.done) step = generator.next();
  return step.value;
}

/** Turn a list of true/false changes into [start, end] periods where the state is true. */
export function truePeriods(changes: Change<boolean>[]): Array<{ start: number; end: number }> {
  const periods: Array<{ start: number; end: number }> = [];
  let open: number | null = null;
  for (const c of changes) {
    if (c.to) open = c.time;
    else if (open !== null) {
      periods.push({ start: open, end: c.time });
      open = null;
    }
  }
  return periods;
}
