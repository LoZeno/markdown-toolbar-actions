import { describe, expect, it } from 'vitest';
import { contentTree } from '../src/contentTree.js';
import { press, type TextSelection } from '../src/index.js';

/** Numbers from 0 up to 1 that are the same in every run, so that a failure can be repeated. */
function repeatableNumbers(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
}

const next = repeatableNumbers(9);
const oneOf = (choices: readonly string[]) => choices[Math.floor(next() * choices.length)] ?? '';
const prefixes = ['', '', '', '- ', '2. ', '> ', '> - ', '  ', '    ', '- > '];
const lineWords = [
  'Zed',
  '**Vex** pays',
  '',
  '',
  '---',
  '===',
  '## Kira',
  '1. a',
  '`a',
  '**b',
  'c**',
];

const selections: readonly TextSelection[] = Array.from({ length: 6000 }, () => {
  const lines = Array.from(
    { length: 1 + Math.floor(next() * 6) },
    () => oneOf(prefixes) + oneOf(lineWords),
  );
  const text = lines.join(next() < 0.8 ? '\n' : '\r\n');
  const position = (from: number) => {
    const at = from + Math.floor(next() * (text.length - from + 1));
    return text[at - 1] === '\r' ? at - 1 : at;
  };
  const start = position(0);
  return { text, start, end: next() < 0.5 ? start : Math.max(start, position(start)) };
});

/** Where the only block of code with fences in a text starts and ends. */
function fencedCode(text: string): { readonly from: number; readonly to: number } | null {
  const found: { readonly from: number; readonly to: number }[] = [];
  contentTree(text).tree.iterate({
    enter: ({ name, from, to }) => {
      if (name === 'FencedCode') {
        found.push({ from, to });
      }
    },
  });
  return found.length === 1 ? (found[0] ?? null) : null;
}

const presses = selections.map((before) => ({ before, after: press('codeBlock', before) }));
const pressedTexts = presses.filter(({ before, after }) => after.text !== before.text);

/** The words without line breaks, spaces and the markers of quotes, which a line without them gains. */
const wordsIn = (text: string) => text.replaceAll(/[\s>]/g, '');

describe('a code block on generated texts', () => {
  it('is put into nearly every one of them', () => {
    expect(pressedTexts.length).toBeGreaterThan(5990);
  });

  it('holds the selection', () => {
    const wrong = pressedTexts.filter(({ after }) => {
      const code = fencedCode(after.text);
      return code === null || after.start <= code.from || code.to <= after.end;
    });

    expect(wrong).toEqual([]);
  });

  it('adds nothing but its fences', () => {
    const wrong = pressedTexts.filter(
      ({ before, after }) => wordsIn(after.text).replaceAll('```', '') !== wordsIn(before.text),
    );

    expect(wrong).toEqual([]);
  });

  it('goes away on the second press, which leaves the words', () => {
    const wrong = pressedTexts.filter(
      ({ before, after }) => wordsIn(press('codeBlock', after).text) !== wordsIn(before.text),
    );

    expect(wrong).toEqual([]);
  });
});
