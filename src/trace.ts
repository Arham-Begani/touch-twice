import { THRESHOLD, levelAt } from './model';

export interface TraceState { touches: number[]; now: number; tau: number; speed: number; shut: boolean; nerve: boolean; resets: number[]; /** Labels stay right of this, so they never sit on the links. */ clear: number }

/** "14 seconds", "19 milliseconds", "2 minutes". */
export function spell(seconds: number, short = false) {
  if (seconds < 1) { const ms = seconds * 1000; return `${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ${short ? 'ms' : 'milliseconds'}`; }
  if (seconds < 180) { const s = Math.round(seconds); return short ? `${s} s` : `${s} second${s === 1 ? '' : 's'}`; }
  return `${(seconds / 60).toFixed(0)} ${short ? 'min' : 'minutes'}`;
}

/** Draws the running level as a line growing out of the ground, with the line it has to cross. */
export function drawTrace(canvas: HTMLCanvasElement, s: TraceState, seconds = 11) {
  const ratio = Math.min(2, window.devicePixelRatio || 1), W = canvas.clientWidth, H = canvas.clientHeight;
  if (canvas.width !== Math.round(W * ratio)) canvas.width = Math.round(W * ratio);
  if (canvas.height !== Math.round(H * ratio)) canvas.height = Math.round(H * ratio);
  const c = canvas.getContext('2d')!;
  c.setTransform(ratio, 0, 0, ratio, 0, 0); c.clearRect(0, 0, W, H);
  const world = s.nerve ? '#1c1238' : '#0d2f33';
  const shade = c.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'transparent'); shade.addColorStop(0.45, world + 'cc'); shade.addColorStop(1, world);
  c.fillStyle = shade; c.fillRect(0, 0, W, H);

  const base = H - 40, top = 20, unit = (base - top) / 1.95, nowX = W * 0.8;
  const xOf = (t: number) => nowX - ((s.now - t) / s.speed) * (nowX / seconds);
  const yOf = (v: number) => base - Math.min(1.95, v) * unit;

  const pts: [number, number][] = [];
  const last = s.resets.at(-1) ?? -Infinity, edges = s.touches.map(xOf).filter((x) => x > -4);
  const xs: number[] = []; for (let x = -4; x <= nowX; x += 5) xs.push(x);
  for (const e of edges) xs.push(e - 0.6, e + 0.6);
  for (const r of s.resets) xs.push(xOf(r) - 0.6, xOf(r) + 0.6);
  xs.sort((a, b) => a - b);
  for (const x of xs) {
    if (x < -4 || x > nowX) continue;
    const t = s.now - ((nowX - x) / (nowX / seconds)) * s.speed;
    const since = s.resets.filter((r) => r <= t).at(-1) ?? -Infinity;
    pts.push([x, yOf(levelAt(s.touches.filter((q) => q > since || since === -Infinity), t, s.tau))]);
  }
  pts.push([nowX, yOf(levelAt(s.touches.filter((q) => q > last), s.now, s.tau))]);

  const fill = c.createLinearGradient(0, top, 0, base);
  fill.addColorStop(0, 'rgba(196,242,78,.6)'); fill.addColorStop(1, 'rgba(196,242,78,.06)');
  c.beginPath(); c.moveTo(-4, base); pts.forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(nowX, base); c.closePath(); c.fillStyle = fill; c.fill();
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.strokeStyle = '#c4f24e'; c.lineWidth = 3.5; c.lineJoin = 'round'; c.stroke();

  const lineY = yOf(THRESHOLD);
  c.setLineDash([9, 7]); c.beginPath(); c.moveTo(0, lineY); c.lineTo(W, lineY); c.strokeStyle = '#ff6d86'; c.lineWidth = 2; c.stroke(); c.setLineDash([]);
  c.font = "600 15px 'Atkinson Hyperlegible Next', sans-serif"; c.textBaseline = 'alphabetic';
  c.fillStyle = '#ffa9b7'; c.textAlign = 'right';
  c.fillText(s.nerve ? 'Fires above this line' : 'Shuts above this line', W - 18, lineY - 8);

  // Gaps between touches.
  c.textAlign = 'center'; c.fillStyle = '#e9f0db'; c.strokeStyle = '#e9f0db'; c.lineWidth = 1.5;
  const shown = s.touches.filter((t) => xOf(t) > -W * 0.4);
  shown.forEach((t, i) => {
    const x = xOf(t); c.beginPath(); c.arc(x, base, 5.5, 0, 7); c.fill();
    if (i) { const p = xOf(shown[i - 1]); if (x - p > 54) { c.beginPath(); c.moveTo(p + 9, base + 0.5); c.lineTo(x - 9, base + 0.5); c.stroke(); const text = spell(t - shown[i - 1], true) + ' apart', half = c.measureText(text).width / 2, at = Math.max(s.clear + half, half + 8, (p + x) / 2); if (at + half < x) c.fillText(text, at, base + 21); } }
  });
  const [, y] = pts.at(-1)!;
  c.beginPath(); c.arc(nowX, y, 7.5, 0, 7); c.fillStyle = '#c4f24e'; c.fill();
  c.textAlign = 'left'; c.fillStyle = '#e9f0db'; c.fillText('Now', nowX + 14, Math.min(base - 2, y + 5));
}
