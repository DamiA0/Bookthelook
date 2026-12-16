import { describe, expect, it } from 'vitest';
import { FAQ, matchFaq } from '../shared/faq';

const id = (q: string) => matchFaq(q)?.id ?? null;

describe('matchFaq', () => {
  it('answers common questions phrased different ways', () => {
    expect(id('Do I need to pay a deposit?')).toBe('payment');
    expect(id('can i pay by card')).toBe('payment');
    expect(id('How do I cancel my appointment?')).toBe('cancel');
    expect(id("what are your opening hours")).toBe('hours');
    expect(id('Are you open on Sunday?')).toBe('hours');
    expect(id("I'm running late!")).toBe('late');
    expect(id('Is there parking nearby?')).toBe('location');
    expect(id('do you do kids hair')).toBe('kids');
    expect(id('Can I bring my own braiding hair?')).toBe('hair');
    expect(id('what does priced at appointment mean')).toBe('addons');
  });

  it('leaves specific or unrelated questions to the AI', () => {
    expect(id('Which style lasts longest for swimming?')).toBeNull();
    expect(id('hello')).toBeNull();
    expect(id('book')).toBeNull(); // one vague word isn't enough
  });

  it('matches every suggested question to its own answer', () => {
    for (const f of FAQ) expect(id(f.q), f.q).toBe(f.id);
  });
});
