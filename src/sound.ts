/** Three tiny sounds, made on the spot. Off until the visitor turns them on. */
let ctx: AudioContext | null = null;
export const sound = { on: false };
function blip(from: number, to: number, long: number, loud: number, type: OscillatorType) {
  if (!sound.on) return;
  ctx ??= new AudioContext(); void ctx.resume();
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + long);
  g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + long);
}
export const tick = () => blip(720, 480, 0.09, 0.12, 'triangle');
export const snap = () => { blip(190, 48, 0.22, 0.35, 'sine'); blip(900, 120, 0.05, 0.12, 'square'); };
export const zip = () => blip(300, 1500, 0.3, 0.09, 'sawtooth');
