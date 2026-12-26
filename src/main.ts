import './styles.css';
import { checkPanel } from './check';
import { answerTo, deal, diagnose, explain, tauOf, type Answer, type Card, type Played } from './guess';
import { NERVE_TAU, crosses, levelAt, longestGap, plantTau, remembered } from './model';
import { NOTES } from './notes';
import { Stage, type Creature } from './scene/stage';
import { snap, sound, tick, zip } from './sound';
import { drawTrace, spell } from './trace';

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const stageEl = $<HTMLCanvasElement>('#stage'), traceEl = $<HTMLCanvasElement>('#trace'), panel = $('#panel');
const extras = $('#extras');
const stage = new Stage(stageEl);
const film = new URLSearchParams(location.search).has('film');

type Tab = 'touch' | 'guess' | 'check' | 'notes';
interface Run { touches: number[]; resets: number[]; now: number; done: boolean; firedAt: number }
const fresh = (): Run => ({ touches: [], resets: [], now: 0, done: false, firedAt: -1 });
const runs: Record<Creature, Run> = { plant: fresh(), nerve: fresh() };
let tab: Tab = 'touch', creature: Creature = 'plant', celsius = 25, realTime = false, override: number | null = null, turn = 0;
let queue: { at: number; go: () => void }[] = [], clock = 0;

const tau = () => (creature === 'plant' ? plantTau(celsius) : NERVE_TAU);
/** Creature seconds per screen second. Both are scaled so a memory fades at the same pace on screen. */
const PLANT_SPEED = 10, NERVE_SPEED = (NERVE_TAU * PLANT_SPEED) / plantTau(25);
const speed = () => override ?? (creature === 'plant' ? (realTime ? 1 : PLANT_SPEED) : NERVE_SPEED);
const run = () => runs[creature];
const live = () => { const r = run(), last = r.resets.at(-1) ?? -Infinity; return r.touches.filter((t) => t > last); };
const level = () => levelAt(live(), run().now, tau());
const later = (s: number, go: () => void) => queue.push({ at: clock + s, go });

function say(head: string, sub: string) {
  const h = $('#headline'), p = $('#subline');
  if (h.textContent !== head) h.textContent = head;
  if (p.innerHTML !== sub) p.innerHTML = sub;
}

/** Below this share, the app has already said the touch is forgotten, so the next one is simply a first touch. */
const GONE = 0.06;

function touch(where?: number) {
  const r = run();
  if (creature === 'plant' && r.done) return;
  const i = where ?? [3, 1, 4, 5, 0, 2][turn % 6]; turn++;
  const before = level(), prior = live().at(-1);
  stage.touch(creature === 'plant' ? i : i % 4); tick();
  r.touches.push(r.now); if (r.touches.length > 40) r.touches.splice(0, 20);
  const plant = creature === 'plant', first = plant ? 'touch' : 'signal';
  if (crosses(before + 1)) {
    r.done = true;
    const gap = prior === undefined ? 0 : r.now - prior;
    later(plant ? 0.16 : 0.12, () => { stage.react(); plant ? snap() : zip(); });
    const left = Math.round(before * 100);
    say(plant ? 'Snap.' : 'It fires.', live().filter((t) => remembered(r.now - t, tau()) > 0.05).length > 2 ? `Your ${first === 'touch' ? 'touches' : 'signals'} added up. There was still <b>${left}%</b> of a ${first} left when the last one landed.` : `The second ${first} came <b>${spell(gap)}</b> after the first. <b>${left}%</b> of the first was still there.`);
    if (!plant) later(1.5, () => { r.resets.push(r.now); r.done = false; });
  } else if (prior !== undefined && r.now - prior > 0 && !(tab === 'touch' && before < GONE)) {
    const gap = r.now - prior;
    say('Too late.', `You waited <b>${spell(gap)}</b>. Only <b>${Math.max(0, Math.round(before * 100))}%</b> of the first ${first} was left, so this one counts as a new first.`);
  } else say('It felt that.', '');
  controls();
}

function idle() {
  if (creature === 'plant') say('Touch a hair.', 'A Venus flytrap ignores one touch and shuts on the second. ' + (matchMedia('(hover: none)').matches ? 'Tap one of its dark hairs.' : 'Click one of its dark hairs, or press space.'));
  else say('Same rule, faster clock.', `This nerve cell adds up signals the way the trap adds up touches. Its memory lasts milliseconds, so we slowed time <b>${Math.round(1 / NERVE_SPEED)} times</b>. Send it a signal.`);
}

function narrate() {
  if (tab !== 'touch') return;
  const r = run(), t = live();
  if (r.done || !t.length) return;
  const left = remembered(r.now - t.at(-1)!, tau()), head = $('#headline').textContent;
  if (head === 'Too late.' && r.now - t.at(-1)! < 3.2 * speed()) return;
  const thing = creature === 'plant' ? 'touch' : 'signal';
  if (level() < GONE) say('Forgotten.', `That ${thing} has faded away. The next one counts as the first again.`);
  else say('It felt that.', `<b>${Math.round(left * 100)}%</b> of that ${thing} is still there. ${creature === 'plant' ? 'Touch it again' : 'Send another'} before it fades.`);
}

function controls() {
  const plant = creature === 'plant';
  $('#touch').textContent = plant ? 'Touch a hair' : 'Send a signal';
  $('#touch').hidden = plant && runs.plant.done; $('#reopen').hidden = !(plant && runs.plant.done);
  $('#speed').textContent = plant ? (realTime ? 'Real time. Speed it up 10 times' : '10 times faster than life. Use real time') : `${Math.round(1 / NERVE_SPEED)} times slower than life`;
  $<HTMLButtonElement>('#speed').disabled = !plant;
  $('#heat-value').textContent = `${celsius} °C`; $<HTMLInputElement>('#heat-input').value = String(celsius);
  $('#heat-note').textContent = `Typical trap waits up to ${spell(longestGap(plantTau(celsius)))}`;
  document.querySelectorAll<HTMLElement>('.switch button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.creature === creature)));
  document.body.dataset.creature = creature;
}

function reset(c: Creature = creature) { runs[c] = fresh(); runs[c].now = 0; stage.reset(c); queue = []; }

function setCreature(c: Creature) { if (c !== creature) { creature = c; stage.setCreature(c); reset(c); } idle(); controls(); }

/* ---------- Guess first ---------- */
let cards: Card[] = [], played: Played[] = [];
const CHOICES: Record<Answer, (c: Card) => [string, string]> = {
  left: (c) => [c.creature === 'plant' ? 'It shuts' : 'It fires', 'Enough of the first one is left'],
  faded: (c) => [c.creature === 'plant' ? 'It stays open' : 'It stays quiet', 'The first one has faded'],
  one: (c) => [c.creature === 'plant' ? 'It stays open' : 'It stays quiet', 'One is never enough'],
};
const steps = () => `<div class="steps" aria-label="Card ${Math.min(6, played.length + 1)} of 6">${cards.map((_, i) => `<i class="${played[i] ? (played[i].said === played[i].right ? 'yes' : 'no') : i === played.length ? 'now' : ''}"></i>`).join('')}</div>`;

function nextCard() {
  const card = cards[played.length];
  if (!card) return finish();
  if (creature !== card.creature) { creature = card.creature; stage.setCreature(creature); }
  celsius = card.creature === 'plant' ? card.celsius : celsius; override = null; reset(); controls();
  say(card.creature === 'plant' ? 'What will it do?' : 'And the nerve cell?', '');
  panel.innerHTML = `${steps()}<h2>${card.story}</h2>
    <div class="facts"><div>${card.creature === 'plant' ? `${card.celsius} °C` : 'Body heat'}<span>temperature</span></div><div>${card.gap === null ? 'One' : 'Two'}<span>${card.creature === 'plant' ? (card.gap === null ? 'touch' : 'touches') : card.gap === null ? 'signal' : 'signals'}</span></div>${card.gap === null ? '' : `<div>${spell(card.gap, true)}<span>apart</span></div>`}</div>
    <div class="choices">${(['left', 'faded', 'one'] as Answer[]).map((a) => { const [b, s] = CHOICES[a](card); return `<button data-a="${a}"><b>${b}</b>${s}</button>`; }).join('')}</div><div class="verdict" aria-live="polite"></div>`;
  panel.scrollTop = 0;
  panel.querySelectorAll<HTMLButtonElement>('.choices button').forEach((b) => b.addEventListener('click', () => answer(card, b.dataset.a as Answer)));
}

/** The pupil commits first. Only then does the stage run the experiment. */
function answer(card: Card, said: Answer) {
  const right = answerTo(card), onScreen = card.gap === null ? 0 : 2.1;
  panel.querySelectorAll<HTMLButtonElement>('.choices button').forEach((b) => { b.disabled = true; b.classList.toggle('picked', b.dataset.a === said); });
  override = card.gap === null ? null : card.gap / onScreen;
  say('Watch.', '');
  if (card.rain) stage.rainOn(3);
  later(0.4, () => touch(3)); 
  // The second touch lands at exactly the gap on the card, whatever the frame rate.
  if (card.gap !== null) later(0.4 + onScreen, () => { const r = run(); r.now = r.touches.at(-1)! + card.gap!; touch(1); });
  later(0.4 + onScreen + 1.0, () => {
    played.push({ card, said, right });
    if (right === 'one') say(card.creature === 'plant' ? 'Still open.' : 'Still quiet.', '');
    panel.querySelector('.steps')!.outerHTML = steps();
    panel.querySelector(`[data-a="${right}"]`)!.classList.add('right');
    panel.querySelector('.verdict')!.innerHTML = `<strong>${said === right ? 'Yes.' : 'Not this time.'}</strong><p>${explain(card)}</p><button class="do">${played.length === cards.length ? 'See how you think' : 'Next one'}</button>`;
    const next = panel.querySelector<HTMLButtonElement>('.verdict .do')!; next.addEventListener('click', nextCard); next.scrollIntoView({ block: 'nearest', behavior: film ? 'auto' : 'smooth' });
  });
}

function finish() {
  const good = played.filter((p) => p.said === p.right).length, d = diagnose(played);
  override = null; reset(); say('That is a round.', '');
  panel.innerHTML = `${steps()}<div class="score">${good}<span style="font-size:.45em;letter-spacing:-.02em;margin-left:.35em">of 6</span></div><p style="font-size:1.2rem;margin-top:1.4rem">${d.text}</p>
    <button class="do" id="again">Play again with new numbers</button>${d.practise ? '<button class="plain" id="practise">Try the one you missed</button>' : ''}`;
  $('#again').addEventListener('click', startGuess);
  document.querySelector('#practise')?.addEventListener('click', () => { const c = d.practise!; open('touch'); setCreature(c.creature); if (c.creature === 'plant') celsius = c.celsius; controls(); });
}
function startGuess() { cards = deal(); played = []; nextCard(); }

/* ---------- Moving around ---------- */
function open(to: Tab) {
  tab = to; document.body.dataset.tab = to; override = null; queue = [];
  document.querySelectorAll<HTMLElement>('nav button').forEach((b) => b.toggleAttribute('aria-current', b.dataset.open === to));
  document.querySelector('nav [aria-current]')?.setAttribute('aria-current', 'page');
  panel.hidden = to === 'touch'; panel.scrollTop = 0; layout();
  if (to === 'touch') { reset(); idle(); }
  if (to === 'guess') startGuess();
  if (to === 'check') { if (creature !== 'plant') setCreature('plant'); reset(); checkPanel(panel); }
  if (to === 'notes') panel.innerHTML = NOTES;
  controls();
}
/** 2 is full quality. Slow machines step down by themselves, so the timing stays honest. */
let quality = 2;
function layout() {
  const w = innerWidth, h = innerHeight, narrow = w <= 820;
  stage.covered = !narrow && tab !== 'touch' ? panel.offsetWidth / w : 0;
  stage.setLift(narrow ? (tab === 'touch' ? -0.02 : 0.3) : tab === 'touch' ? 0.07 : 0.05);
  stage.resize(w, h, film ? 1 : Math.min(devicePixelRatio, [0.6, 1, 2][quality]));
}

document.querySelectorAll<HTMLElement>('nav button').forEach((b) => b.addEventListener('click', () => open(b.dataset.open as Tab)));
document.querySelectorAll<HTMLElement>('.switch button').forEach((b) => b.addEventListener('click', () => setCreature(b.dataset.creature as Creature)));
$('#touch').addEventListener('click', () => touch());
$('#reopen').addEventListener('click', () => { reset(); idle(); controls(); });
$('#heat-input').addEventListener('input', (e) => { celsius = +(e.target as HTMLInputElement).value; controls(); });
$('#speed').addEventListener('click', () => { realTime = !realTime; reset(); idle(); controls(); });
$('#sound').addEventListener('click', (e) => { sound.on = !sound.on; const b = e.currentTarget as HTMLElement; b.textContent = sound.on ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', String(sound.on)); });
$('#share').addEventListener('click', async (e) => {
  const b = e.currentTarget as HTMLElement, url = `${location.origin}${location.pathname}?c=${creature}&t=${celsius}`;
  try { await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; } catch { b.textContent = url; }
  setTimeout(() => (b.textContent = 'Copy link to this setup'), 2600);
});
addEventListener('keydown', (e) => { if (e.code === 'Space' && tab === 'touch' && !(e.target as HTMLElement).closest('button, input, a')) { e.preventDefault(); runs.plant.done && creature === 'plant' ? $('#reopen').click() : touch(); } });

let drag: { x: number; y: number; moved: boolean } | null = null;
stageEl.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: false }; stageEl.setPointerCapture(e.pointerId); });
stageEl.addEventListener('pointermove', (e) => {
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (drag.moved || Math.hypot(dx, dy) > 6) { drag.moved = true; stage.yaw = Math.max(-1, Math.min(0.9, stage.yaw - dx * 0.005)); stage.pitch = Math.max(-0.4, Math.min(0.65, stage.pitch + dy * 0.004)); drag.x = e.clientX; drag.y = e.clientY; }
  } else if (tab === 'touch') stageEl.classList.toggle('over', stage.pick(e.clientX, e.clientY) !== null);
});
stageEl.addEventListener('pointerup', (e) => { if (drag && !drag.moved && tab === 'touch') { const i = stage.pick(e.clientX, e.clientY); if (i !== null) touch(i); } drag = null; });
addEventListener('resize', layout);

/* ---------- The loop ---------- */
function frame(dt: number, draw = true) {
  clock += dt;
  run().now += dt * speed();
  const due = queue.filter((q) => q.at <= clock); queue = queue.filter((q) => q.at > clock); due.forEach((q) => q.go());
  narrate();
  const r = run();
  stage.update(dt, tau() / speed(), level(), draw);
  if (!draw) return;
  drawTrace(traceEl, { touches: r.touches, resets: r.resets, now: r.now, tau: tau(), speed: speed(), shut: r.done, nerve: creature === 'nerve', clear: tab === 'touch' ? extras.offsetLeft + extras.offsetWidth + 14 : 0 });
}

const asked = new URLSearchParams(location.search);
if (asked.get('t')) celsius = Math.max(15, Math.min(40, Math.round(+asked.get('t')!) || 25));
layout(); open((['guess', 'check', 'notes'] as Tab[]).find((t) => location.hash === `#${t}`) ?? 'touch');
if (asked.get('c') === 'nerve') setCreature('nerve');
stage.sway = !matchMedia('(prefers-reduced-motion: reduce)').matches;
stage.settle();

const ready = () => { (window as never as { ready: boolean }).ready = true; };
if (film) {
  // Filming steps the clock by hand, so every frame is the real app and none are dropped.
  Object.assign(window, { app: { frame, touch, open, setCreature, stage, setHeat: (c: number) => { celsius = c; controls(); }, reset: () => { reset(); idle(); controls(); }, deal: (c: Card[]) => { cards = c; played = []; nextCard(); }, tauOf } });
  document.fonts.ready.then(() => { frame(0); ready(); });
} else {
  let last = performance.now(), slow = 0;
  let judgeFrom = last + 1500;
  const loop = (t: number) => {
    const ms = t - last; last = t;
    slow = document.hidden || t < judgeFrom || ms > 400 ? 0 : slow * 0.95 + ms * 0.05;
    // Below 45 frames a second, draw at normal sharpness. Below 21, drop the shadows too.
    if ((quality === 2 && slow > 22 && devicePixelRatio > 1) || (quality > 0 && slow > 48)) {
      quality--; slow = 0; judgeFrom = t + 1500; if (quality === 0) stage.simplify(); layout();
    }
    frame(Math.min(0.12, ms / 1000)); requestAnimationFrame(loop);
  };
  void stage.warmUp().then(() => requestAnimationFrame((t) => { last = t; judgeFrom = t + 1500; requestAnimationFrame(loop); ready(); }));
}
