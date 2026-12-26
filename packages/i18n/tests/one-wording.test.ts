// G-539: a key that is both text in the code (`t`) and data text (`tr`) has one Russian wording, so the same thing reads
// the same in every place. The keys below are the English words that name two different things.
import { expect, it } from 'vitest';
import { ru, ruData } from '../src/ru';

/** Two meanings on purpose: a verb and an adjective, a side and a board, a rod and an apron, and so on. */
const TWO_MEANINGS = [
  'Back',
  'Back panel',
  'Blind corner',
  'Bottom',
  'Desk',
  'Equal',
  'H',
  'Open',
  'Panel',
  'Rail height',
  'Top',
  'Wall',
  'back',
  'worktop',
];

it('a key in both tables has one Russian wording, except the listed words with two meanings', () => {
  const both = Object.entries(ru as Record<string, string>).filter(
    ([k, v]) => Object.hasOwn(ruData, k) && ruData[k] !== v,
  );
  expect(both.map(([k]) => k).sort()).toEqual([...TWO_MEANINGS].sort());
});
