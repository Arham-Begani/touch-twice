/**
 * One rule for two creatures: a leaky counter.
 *
 * Every touch adds 1 to a running level. The level leaks away with a time constant tau.
 * When a touch lifts the level over a threshold, the trap shuts (or the nerve cell fires).
 */
import { GAP_SECONDS, MOLIS_2006, type Observation } from './data';

/** Seconds for the flytrap's calcium trace to fall to 37% at 20 °C (calcium imaging, Suda et al. 2020). */
export const PLANT_TAU_20 = 33.24;
/** Seconds for a typical nerve cell's membrane to do the same: about 20 ms, and cells vary widely. */
export const NERVE_TAU = 0.02;

export interface Fit {
  /** How many times faster the memory leaks for every 10 °C of warming. */
  q10: number;
  /** How much of the first touch must be left for half of traps to shut on the second. */
  left50: number;
  /** How much that differs from trap to trap (standard deviation). */
  spread: number;
  /** Memory time at 20 °C, in seconds. Fixed from calcium imaging, never fitted. */
  tau20?: number;
}

/** Least-squares fit to MOLIS_2006. `model.test.ts` refits it and fails if these drift. */
export const FITTED: Fit = { q10: 1.506, left50: 0.1099, spread: 0.0588 };

export const plantTau = (celsius: number, q10 = FITTED.q10, tau20 = PLANT_TAU_20) => tau20 * q10 ** (-(celsius - 20) / 10);

/** Share of a touch still remembered after `gap` seconds. */
export const remembered = (gap: number, tau: number) => Math.exp(-gap / tau);

/** Level at time `now`, from every touch so far. */
export const levelAt = (touches: number[], now: number, tau: number) =>
  touches.reduce((sum, t) => (now >= t ? sum + remembered(now - t, tau) : sum), 0);

/** The level at which a typical trap shuts. One fresh touch is worth 1, so one is never enough. */
export const THRESHOLD = 1 + FITTED.left50;

export const crosses = (level: number) => level >= THRESHOLD;

/** Longest gap, in seconds, at which a typical trap still shuts. */
export const longestGap = (tau: number, left50 = FITTED.left50) => -tau * Math.log(left50);

const erf = (x: number) => {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return x >= 0 ? y : -y;
};
const normalCdf = (z: number) => 0.5 * (1 + erf(z / Math.SQRT2));

/** Share of traps expected to shut when two touches come `gap` seconds apart. */
export const shareShut = (gap: number, celsius: number, fit: Fit = FITTED) =>
  normalCdf((remembered(gap, plantTau(celsius, fit.q10, fit.tau20)) - fit.left50) / fit.spread);

const squaredMiss = (fit: Fit, data: Observation[]) =>
  data.reduce((s, d) => s + (shareShut(GAP_SECONDS, d.celsius, fit) - d.shut) ** 2, 0);

/** Average distance from the measured points, in percentage points. */
export const averageMiss = (fit: Fit, data: Observation[] = MOLIS_2006) =>
  (100 * data.reduce((s, d) => s + Math.abs(shareShut(GAP_SECONDS, d.celsius, fit) - d.shut), 0)) / data.length;

/** Plain Nelder-Mead search over the three numbers. Small, deterministic, no dependencies. */
export function fitMemory(data: Observation[], fixedQ10?: number, tau20 = PLANT_TAU_20): Fit {
  const toFit = (p: number[]): Fit => ({ q10: fixedQ10 ?? p[2], left50: p[0], spread: p[1], tau20 });
  const cost = (p: number[]) => (p[1] <= 0.004 || p[0] <= 0 || (p[2] ?? 2) < 1 ? 1e3 : squaredMiss(toFit(p), data));
  let best: number[] = [];
  let bestCost = Infinity;
  for (const q0 of [1.2, 1.6, 2.2]) {
    const start = fixedQ10 === undefined ? [0.1, 0.06, q0] : [0.1, 0.06];
    const n = start.length;
    let s = [start, ...start.map((_, i) => start.map((v, j) => (i === j ? v * 1.25 : v)))].map((p) => ({ p, c: cost(p) }));
    for (let k = 0; k < 700; k++) {
      s.sort((a, b) => a.c - b.c);
      if (s[n].c - s[0].c < 1e-13) break;
      const mid = start.map((_, j) => s.slice(0, n).reduce((t, q) => t + q.p[j], 0) / n);
      const at = (f: number) => { const p = mid.map((m, j) => m + f * (s[n].p[j] - m)); return { p, c: cost(p) }; };
      const r = at(-1);
      if (r.c < s[0].c) { const e = at(-2); s[n] = e.c < r.c ? e : r; }
      else if (r.c < s[n - 1].c) s[n] = r;
      else {
        const c = at(r.c < s[n].c ? -0.5 : 0.5);
        if (c.c < Math.min(r.c, s[n].c)) s[n] = c;
        else s = s.map((q, i) => { if (!i) return q; const p = q.p.map((v, j) => s[0].p[j] + 0.5 * (v - s[0].p[j])); return { p, c: cost(p) }; });
      }
    }
    s.sort((a, b) => a.c - b.c);
    if (s[0].c < bestCost) { bestCost = s[0].c; best = s[0].p; }
    if (fixedQ10 !== undefined) break;
  }
  return toFit(best);
}

/** Hide one temperature, refit on the rest, and predict the hidden one. */
export function predictHidden(index: number, data: Observation[] = MOLIS_2006) {
  const fit = fitMemory(data.filter((_, i) => i !== index));
  const { celsius, shut } = data[index];
  const predicted = shareShut(GAP_SECONDS, celsius, fit);
  return { celsius, measured: shut, predicted, missPoints: 100 * Math.abs(predicted - shut), fit };
}
