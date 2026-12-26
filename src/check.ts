import { GAP_SECONDS, MOLIS_2006 } from './data';
import { FITTED, averageMiss, fitMemory, predictHidden, shareShut } from './model';

const W = 380, H = 268, L = 34, B = 30;
const x = (c: number) => L + ((c - 13) / 29) * (W - L - 6);
const y = (s: number) => 8 + (1 - s) * (H - B - 8);

/** The screen where anyone can try to break the model. */
export function checkPanel(root: HTMLElement) {
  let q10 = FITTED.q10, hidden: number | null = null;
  const all = MOLIS_2006.map((_, i) => predictHidden(i));
  const mean = all.reduce((s, p) => s + p.missPoints, 0) / all.length, worst = Math.max(...all.map((p) => p.missPoints));
  root.innerHTML = `
    <h2>Try to break it</h2>
    <p>In 2006, three botanists in Cologne touched real flytraps twice, ${GAP_SECONDS} seconds apart, at six temperatures. The dots are what they saw. The line is our model.</p>
    <svg id="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Share of traps that shut at each temperature, measured and modelled"></svg>
    <p id="talk" aria-live="polite"></p>
    <div class="read"><label for="feel">How much heat speeds up forgetting</label><b id="q"></b></div>
    <input id="feel" class="wide" type="range" min="1" max="3" step="0.01">
    <div class="read"><span>Average miss</span><b id="miss"></b></div>
    <button class="plain" id="back" style="margin-left:0">Put it back</button>
    <h3>Why hide a dot?</h3>
    <p>A model with three numbers in it can be bent to fit six dots. Hiding one is a fairer test. We hid each in turn: the model was off by ${mean.toFixed(1)} points on average, and ${worst.toFixed(1)} at worst.</p>
    <p>The data is sure that heat matters, but loose about how much. Drag the slider: anything from ×1.2 to ×1.8 still misses by under 2.5 points on average.</p>
    <p>It is still six temperatures, one species and one lab. It shows the rule is plausible, not proven.</p>`;
  const svg = root.querySelector<SVGSVGElement>('#chart')!, slider = root.querySelector<HTMLInputElement>('#feel')!;
  const draw = () => {
    const moved = Math.abs(q10 - FITTED.q10) > 0.006;
    const fit = hidden !== null ? all[hidden].fit : moved ? fitMemory(MOLIS_2006, q10) : FITTED;
    const line = Array.from({ length: 60 }, (_, i) => { const c = 13 + (i / 59) * 29; return `${i ? 'L' : 'M'}${x(c).toFixed(1)} ${y(shareShut(GAP_SECONDS, c, fit)).toFixed(1)}`; }).join('');
    const h = hidden === null ? null : all[hidden];
    svg.innerHTML =
      [0, 0.5, 1].map((s) => `<line class="grid" x1="${L}" x2="${W}" y1="${y(s)}" y2="${y(s)}"/><text x="${L - 7}" y="${y(s) + 4}" text-anchor="end">${s * 100}</text>`).join('') +
      MOLIS_2006.map((o) => `<text x="${x(o.celsius)}" y="${H - 6}" text-anchor="middle">${o.celsius}°</text>`).join('') +
      `<text x="${W}" y="${y(1) - -16}" text-anchor="end">traps that shut, out of 100</text><path class="fit" d="${line}"/>` +
      (h ? `<line class="miss" x1="${x(h.celsius)}" x2="${x(h.celsius)}" y1="${y(h.measured)}" y2="${y(h.predicted)}"/><circle class="guess" cx="${x(h.celsius)}" cy="${y(h.predicted)}" r="12"/>` : '') +
      MOLIS_2006.map((o, i) => `<circle class="dot${hidden === i ? ' hid' : ''}" cx="${x(o.celsius)}" cy="${y(o.shut)}" r="6.5"/><circle class="hit" data-i="${i}" tabindex="0" role="button" aria-label="Hide ${o.celsius} degrees" cx="${x(o.celsius)}" cy="${y(o.shut)}" r="20"/>`).join('');
    root.querySelector('#talk')!.innerHTML = h
      ? `<strong>${h.celsius} °C is hidden.</strong> From the other five, the model expects ${Math.round(100 * h.predicted)} in 100 traps to shut. The experiment got ${Math.round(100 * h.measured)}.`
      : moved && q10 < 1.03 ? 'If heat did not matter, the line would be flat. The plants say otherwise.' : 'Click any dot to hide it. The model refits on the rest, then predicts the one it cannot see.';
    root.querySelector('#q')!.textContent = `×${fit.q10.toFixed(2)} per 10 °C`;
    root.querySelector('#miss')!.textContent = `${averageMiss(fit).toFixed(1)} points`;
    slider.value = String(fit.q10);
  };
  const hide = (e: Event) => { const i = (e.target as Element).getAttribute('data-i'); if (i === null) return; hidden = hidden === +i ? null : +i; q10 = FITTED.q10; draw(); };
  svg.addEventListener('click', hide);
  svg.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hide(e); } });
  slider.addEventListener('input', () => { hidden = null; q10 = +slider.value; draw(); });
  root.querySelector('#back')!.addEventListener('click', () => { hidden = null; q10 = FITTED.q10; draw(); });
  draw();
}
