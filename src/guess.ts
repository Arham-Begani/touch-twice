import { GAP_SECONDS, MOLIS_2006 } from './data';
import { NERVE_TAU, crosses, levelAt, plantTau, remembered, shareShut } from './model';
import { spell } from './trace';

export type Answer = 'left' | 'faded' | 'one';
export interface Card { creature: 'plant' | 'nerve'; celsius: number; gap: number | null; story: string; rain?: boolean }

export const tauOf = (c: Pick<Card, 'creature' | 'celsius'>) => (c.creature === 'plant' ? plantTau(c.celsius) : NERVE_TAU);

/** The model decides what is right, so no answer key can drift away from it. */
export function answerTo(card: Card): Answer {
  if (card.gap === null) return 'one';
  return crosses(levelAt([0, card.gap], card.gap, tauOf(card))) ? 'left' : 'faded';
}

const pick = (rnd: () => number, a: number, b: number, step = 1) => a + Math.floor((rnd() * (b - a)) / step + 0.5) * step;

/** Six fresh cards. The numbers change every round, so the round can be played again. */
export function deal(rnd: () => number = Math.random): Card[] {
  const s = spell;
  const near = pick(rnd, 10, 22), warm = pick(rnd, 21, 26), quick = pick(rnd, 6, 18) / 1000, slow = pick(rnd, 120, 420, 10) / 1000, away = pick(rnd, 4, 7) * 60;
  const plant = (celsius: number, gap: number | null, story: string): Card => ({ creature: 'plant', celsius, gap, story });
  const nerve = (gap: number, story: string): Card => ({ creature: 'nerve', celsius: 37, gap, story });
  const cards: Card[] = [
    rnd() < 0.5 ? { ...plant(warm, null, 'A raindrop hits one hair. Nothing else touches the trap.'), rain: true } : plant(warm, near, `A fly brushes a hair. Then it brushes another, ${s(near)} later.`),
    plant(15, GAP_SECONDS, 'A cool morning. A fly brushes a hair, then another one 60 seconds later.'),
    plant(35, GAP_SECONDS, 'A hot afternoon. The same fly, and the same 60 seconds between touches.'),
    nerve(slow, `A nerve cell gets one signal, then another ${s(slow)} later. That is about one blink.`),
    rnd() < 0.5 ? nerve(quick, `A nerve cell gets one signal, then another ${s(quick)} later.`) : plant(warm, slow, `Back to the flytrap. Two touches, ${s(slow)} apart.`),
    rnd() < 0.5 ? plant(warm, away, `A fly brushes a hair, wanders off, and is back ${s(away)} later.`) : plant(warm, null, 'A fly bumps one hair, takes fright and never comes back.'),
  ];
  return cards;
}

export function explain(card: Card): string {
  const right = answerTo(card), tau = tauOf(card), does = card.creature === 'plant' ? 'shuts' : 'fires';
  if (card.gap === null) return 'One touch adds one, and one is not enough. That is how the plant avoids snapping at rain.';
  const left = Math.round(100 * remembered(card.gap, tau));
  const amount = left < 1 ? 'less than 1%' : `${left}%`;
  const measured = card.creature === 'plant' && card.gap === GAP_SECONDS ? MOLIS_2006.find((o) => o.celsius === card.celsius) : undefined;
  const lab = measured ? ` In the real experiment, ${Math.round(100 * measured.shut)} in 100 traps shut. Our model says ${Math.round(100 * shareShut(card.gap, card.celsius))}.` : '';
  return `${right === 'left' ? `${amount} of the first ${card.creature === 'plant' ? 'touch' : 'signal'} is still there, so the second one takes it over the line and it ${does}.` : `Only ${amount} of the first ${card.creature === 'plant' ? 'touch' : 'signal'} is left, so the second one counts as a new first.`}${lab}`;
}

export interface Played { card: Card; said: Answer; right: Answer }

/** Names the idea behind the wrong answers, not just the score. */
export function diagnose(played: Played[]): { text: string; practise?: Card } {
  const wrong = played.filter((p) => p.said !== p.right);
  if (!wrong.length) return { text: 'You are tracking what is left of the first touch, not just counting touches. That is the whole idea.' };
  const is = (f: (p: Played) => boolean) => wrong.filter(f);
  const counting = is((p) => p.said === 'left'), hot = counting.filter((p) => p.card.creature === 'plant' && p.card.celsius >= 30), nerve = is((p) => p.card.creature === 'nerve'), short = is((p) => p.right === 'left');
  const single = is((p) => p.right === 'one');
  const [group, text] = (
    [
      [nerve, 'The clock is what caught you out. A nerve cell forgets in milliseconds, so a gap that feels instant to you is ages to it.'],
      [hot, 'You are counting touches and forgetting the heat. A warm trap forgets faster, so the same gap can be too long.'],
      [counting, 'You are counting touches. Two is not enough by itself: the first one has to still be there.'],
      [single, 'One touch always fails for a different reason than a slow second touch. There is nothing for it to add to.'],
      [short, 'You are expecting it to forget too soon. The first touch fades slowly at first, so there is more left than you would think.'],
    ] as [Played[], string][]
  ).reduce((best, g) => (g[0].length > best[0].length ? g : best));
  return { text, practise: group[0]?.card };
}
