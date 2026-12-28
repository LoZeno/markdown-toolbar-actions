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

const next = repeatableNumbers(4);
const oneOf = (choices: readonly string[]) => choices[Math.floor(next() * choices.length)] ?? '';
const prefixes = ['', '', '', '- ', '2. ', '> ', '> - ', '  ', '    '];
const lineWords = [
  'Zed',
  '**Vex** pays',
  '',
  '',
  '',
  '***',
  '---',
  '--',
  '===',
  '## Kira',
  '1986. a',
];

function selections(): readonly TextSelection[] {
  return Array.from({ length: 6000 }, () => {
    const lines = Array.from({ length: 1 + Math.floor(next() * 6) }, () =>
      (oneOf(prefixes) + oneOf(lineWords)).trimEnd(),
    );
    const text = lines.join(next() < 0.8 ? '\n' : '\r\n');
    const caret = Math.floor(next() * (text.length + 1));
    const start = text[caret - 1] === '\r' ? caret - 1 : caret;
    const isCaret = next() < 0.6;
    return {
      text,
      start,
      end: isCaret ? start : start + Math.floor(next() * (text.length - start + 1)),
    };
  });
}

/** The kinds of the outermost blocks of a text, and the words of each. */
function outermostBlocks(text: string): readonly string[] {
  const blocks: string[] = [];
  contentTree(text).tree.iterate({
    enter: ({ name, from, to }) => {
      if (name !== 'Document') {
        blocks.push(name === 'HorizontalRule' ? name : `${name} ${text.slice(from, to).trim()}`);
      }
      return name === 'Document';
    },
  });
  return blocks;
}

const withoutBlankLines = (text: string) =>
  text.split(/\s*\n/).filter((line) => line.trim() !== '');

const withPlainDividers = (text: string) =>
  withoutBlankLines(text)
    .map((line) => line.replace(/^\s*([-*_])(?:\s*\1){2,}\s*$/, '---'))
    .join('\n');

const dividersIn = (text: string) =>
  outermostBlocks(text).filter((block) => block === 'HorizontalRule').length;

const pressedTexts = selections().map((before) => ({ before, after: press('divider', before) }));

/** Without those where the blocks beside the divider, such as two lists, became one. */
const removed = pressedTexts.filter(
  ({ before, after }) =>
    before.start === before.end &&
    dividersIn(after.text) < dividersIn(before.text) &&
    outermostBlocks(after.text).length === outermostBlocks(before.text).length - 1,
);

const added = pressedTexts.filter(
  ({ before, after }) => dividersIn(after.text) > dividersIn(before.text),
);

describe('a divider on generated texts', () => {
  it('is one more block between the others', () => {
    const wrong = added.filter(({ before, after }) => {
      const blocks = outermostBlocks(before.text);
      const above = outermostBlocks(after.text.slice(0, after.start)).length - 1;
      const expected = [...blocks.slice(0, above), 'HorizontalRule', ...blocks.slice(above)];
      return JSON.stringify(outermostBlocks(after.text)) !== JSON.stringify(expected);
    });

    expect(wrong).toEqual([]);
  });

  it('goes away on the second press, which only changes blank lines', () => {
    const wrong = added.filter(
      ({ before, after }) =>
        withoutBlankLines(press('divider', after).text).join('\n') !==
        withoutBlankLines(before.text).join('\n'),
    );

    expect(wrong).toEqual([]);
  });

  it('comes back in its place when a press at a caret took it away', () => {
    const wrong = removed.filter(
      ({ before, after }) =>
        withPlainDividers(press('divider', after).text) !== withPlainDividers(before.text),
    );

    expect(wrong).toEqual([]);
  });

  it('is the only one that the press after a removal changes', () => {
    const wrong = pressedTexts
      .filter(({ before, after }) => dividersIn(after.text) < dividersIn(before.text))
      .filter(({ after }) => dividersIn(press('divider', after).text) < dividersIn(after.text));

    expect(wrong).toEqual([]);
  });

  it('is taken away from hundreds of texts', () => {
    expect(removed.length).toBeGreaterThan(300);
  });

  it('is tried on thousands of texts', () => {
    expect(added.length).toBeGreaterThan(3000);
  });
});
