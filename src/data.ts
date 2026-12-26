/**
 * Published measurements the model is checked against.
 *
 * Two touches, 60 seconds apart: the share of Venus flytraps that shut.
 * Experiment: Molis, Patten & Weidner (2006), Carnivorous Plant Newsletter 35(4):108-118, Fig. 3.
 * The values were read off that figure by Rahman (2026), a preprint (preprints.org 202610.1154).
 * Three of them also appear in the text of the 2006 paper: 84% at 20 °C, 50% at 25 °C, 21% at 30 °C.
 */
export interface Observation { celsius: number; shut: number }

export const GAP_SECONDS = 60;

export const MOLIS_2006: Observation[] = [
  { celsius: 15, shut: 0.95 },
  { celsius: 20, shut: 0.835 },
  { celsius: 25, shut: 0.495 },
  { celsius: 30, shut: 0.215 },
  { celsius: 35, shut: 0.12 },
  { celsius: 40, shut: 0.05 },
];
