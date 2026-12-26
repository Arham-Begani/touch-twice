import { describe, expect, it } from 'vitest';
import { MOLIS_2006 } from './data';
import { FITTED, NERVE_TAU, averageMiss, crosses, fitMemory, levelAt, longestGap, plantTau, predictHidden, remembered, shareShut } from './model';

describe('the leaky counter', () => {
  it('ignores a single touch', () => expect(crosses(levelAt([0], 0, plantTau(20)))).toBe(false));
  it('shuts on a second touch 20 seconds later', () => expect(crosses(levelAt([0, 20], 20, plantTau(20)))).toBe(true));
  it('forgets a first touch that is five minutes old', () => expect(crosses(levelAt([0, 300], 300, plantTau(20)))).toBe(false));
  it('has no use for touches in the future', () => expect(levelAt([5], 0, 10)).toBe(0));
  it('keeps 37% after one time constant', () => expect(remembered(33.24, 33.24)).toBeCloseTo(0.368, 3));
  it('gives the same answer for plant and nerve once time is measured in time constants', () => {
    for (const x of [0.2, 0.8, 1.5, 2.1, 2.3, 3, 5]) {
      const [p, n] = [plantTau(25), NERVE_TAU].map((tau) => levelAt([0, x * tau], x * tau, tau));
      expect(p).toBeCloseTo(n, 10);
    }
  });
  it('remembers for less time when it is hot', () => {
    const gaps = [15, 20, 25, 30, 35, 40].map((c) => longestGap(plantTau(c)));
    expect(gaps).toEqual([...gaps].sort((a, b) => b - a));
  });
});

describe('against Molis et al. 2006', () => {
  it('refits to the constants the app ships with', () => {
    const fit = fitMemory(MOLIS_2006);
    expect(fit.q10).toBeCloseTo(FITTED.q10, 2);
    expect(fit.left50).toBeCloseTo(FITTED.left50, 3);
    expect(fit.spread).toBeCloseTo(FITTED.spread, 3);
  });
  it('sits within 2 points of the data on average', () => expect(averageMiss(FITTED)).toBeLessThan(2));
  it('predicts each hidden temperature within 6 points, and 3 on average', () => {
    const misses = MOLIS_2006.map((_, i) => predictHidden(i).missPoints);
    expect(Math.max(...misses)).toBeLessThan(6);
    expect(misses.reduce((a, b) => a + b) / misses.length).toBeLessThan(3);
  });
  it('fails badly when the memory is not allowed to feel temperature', () =>
    expect(averageMiss(fitMemory(MOLIS_2006, 1))).toBeGreaterThan(25));
  it("fits as well with another lab's memory time (39.71 s, Burri et al. 2020)", () => {
    const other = fitMemory(MOLIS_2006, undefined, 39.71);
    expect(averageMiss(other)).toBeLessThan(2);
    expect(other.q10).toBeGreaterThan(1.3);
    expect(other.q10).toBeLessThan(1.7);
  });
  it('is only loosely sure how strong the heat effect is, and we say so', () => {
    for (const q10 of [1.2, 1.5, 1.8]) expect(averageMiss(fitMemory(MOLIS_2006, q10))).toBeLessThan(2.5);
  });
  it('stays between 0 and 1', () => {
    for (let c = 5; c <= 45; c += 5) for (const g of [1, 30, 60, 300]) {
      expect(shareShut(g, c)).toBeGreaterThanOrEqual(0);
      expect(shareShut(g, c)).toBeLessThanOrEqual(1);
    }
  });
});
