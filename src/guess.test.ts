import { describe, expect, it } from 'vitest';
import { answerTo, deal, diagnose, explain } from './guess';

const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

describe('guess first', () => {
  it('always deals six cards with the same hot-and-cold pair', () => {
    for (let s = 1; s < 60; s++) {
      const cards = deal(seeded(s * 991));
      expect(cards).toHaveLength(6);
      expect(answerTo(cards[1])).toBe('left');
      expect(answerTo(cards[2])).toBe('faded');
    }
  });
  it('never deals a round where one answer is always right', () => {
    for (let s = 1; s < 60; s++) expect(new Set(deal(seeded(s * 331)).map(answerTo)).size).toBeGreaterThan(1);
  });
  it('agrees with what the story says will happen', () => {
    for (let s = 1; s < 60; s++) for (const c of deal(seeded(s * 77))) {
      const text = explain(c), a = answerTo(c);
      if (a === 'left') expect(text).toMatch(/still there/);
      if (a === 'faded') expect(text).toMatch(/is left/);
      if (a === 'one') expect(text).toMatch(/One touch/);
    }
  });
  it('quotes the measured share on the 60 second cards', () => expect(explain(deal(seeded(5))[2])).toMatch(/12 in 100/));
  it('spots a pupil who only counts touches', () => {
    const played = deal(seeded(3)).map((card) => ({ card, said: card.gap === null ? ('one' as const) : ('left' as const), right: answerTo(card) }));
    expect(diagnose(played).text).toMatch(/clock|counting/);
  });
  it('praises a clean round', () => {
    const played = deal(seeded(3)).map((card) => ({ card, said: answerTo(card), right: answerTo(card) }));
    expect(diagnose(played).practise).toBeUndefined();
  });
});
