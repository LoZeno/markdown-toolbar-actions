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

const next = repeatableNumbers(23);
const below = (limit: number) => Math.floor(next() * limit);
const oneOf = <T>(choices: readonly T[]): T => choices[below(choices.length)] as T;

const words = [
  'npm',
  'ci',
  '**run it**',
  '*now*',
  '_low_',
  '[the docs](https://x.invalid)',
  '<https://x.invalid>',
  '&amp;',
  '\\*',
  '2*3',
  '\u{1F680}',
  '(ok).',
];
const wordsWithBackticks = [...words, '\\\\``a`', '\\\\`', '`', '``', '`a`', '`` b`c ``', '\\`'];
const lineStarts = ['', '', '- ', '> ', '1. ', '## ', '> - ', '-\t', '-\t> ', '>\t'];
const lineBreaks = ['  \n', '\n', '\n\n', '\r\n', '\n\n\t'];

function generatedText(choices: readonly string[]): string {
  const line = () =>
    oneOf(lineStarts) + Array.from({ length: 1 + below(4) }, () => oneOf(choices)).join(' ');
  return Array.from({ length: below(3) }, line).reduce(
    (text, one) => text + oneOf(lineBreaks) + one,
    line(),
  );
}

function selectionIn(text: string): TextSelection {
  const start = below(text.length);
  return { text, start, end: start + 1 + below(text.length - start) };
}

function caretIn(text: string): TextSelection {
  const caret = below(text.length + 1);
  return { text, start: caret, end: caret };
}

const twice = (selection: TextSelection) =>
  press('inlineCode', press('inlineCode', selection)).text;

/** What the parser finds around the lines of a text, without what is inside them. */
function blocksOf(text: string): string {
  const names: string[] = [];
  contentTree(text).tree.iterate({
    enter: ({ name }) => {
      names.push(name);
      return !/^(?:Paragraph|ATXHeading|SetextHeading)/.test(name);
    },
  });
  return names.join(' ');
}

/** Whether a caret stands between two of the backticks that open or close code. */
function isInFence({ text, start }: TextSelection): boolean {
  let isInMark = false;
  contentTree(text).tree.iterate({
    enter: ({ name, from, to }) => {
      isInMark ||= name === 'CodeMark' && from < start && start < to;
    },
  });
  return isInMark;
}

/** The links, phrases and line markers of a text, in order. */
function fixedPartsOf(text: string): string {
  const names: string[] = [];
  contentTree(text).tree.iterate({
    enter: ({ name }) => {
      if (/^(?:Link|Autolink|Emphasis|StrongEmphasis|HeaderMark|ListMark|QuoteMark)$/.test(name)) {
        names.push(name);
      }
    },
  });
  return names.join(' ');
}

/** For each character of a text, whether it is in a node with one of some names. */
function isInside(text: string, names: RegExp): readonly boolean[] {
  const inside = Array.from({ length: text.length }, () => false);
  contentTree(text).tree.iterate({
    enter: ({ name, from, to }) => {
      if (names.test(name)) {
        inside.fill(true, from, to);
      }
    },
  });
  return inside;
}

/** The letters of a text in order, which a press never changes, each with what is known about its place. */
function letters<T>(text: string, places: readonly T[]): readonly T[] {
  return places.filter((_, position) => /[a-z]/i.test(text.charAt(position)));
}

/** Whether after a press just the selected letters are code, apart from those in addresses, entities and code blocks. */
function isCodeWhereSelected(selection: TextSelection): boolean {
  const { text, start, end } = selection;
  const others = isInside(text, /^(?:URL|Entity|CodeBlock)$/);
  const planned = letters(
    text,
    others.map((isOther, position) => (isOther ? null : start <= position && position < end)),
  );
  const result = press('inlineCode', selection).text;
  const coded = letters(result, isInside(result, /^InlineCode$/));
  return (
    coded.length === planned.length &&
    planned.every((isPlanned, index) => isPlanned === null || isPlanned === coded[index])
  );
}

const shown = (selection: TextSelection) => ({
  ...selection,
  result: press('inlineCode', selection).text,
});

describe('inline code on generated texts', { timeout: 60_000 }, () => {
  it('makes the selected letters code and no others', () => {
    // Beside an asterisk that is text, words can be left out.
    const withoutLooseMarks = words.filter((word) => word !== '2*3');
    const selections = Array.from({ length: 2000 }, () =>
      selectionIn(generatedText(withoutLooseMarks)),
    );

    expect(selections.filter((one) => !isCodeWhereSelected(one)).map(shown)).toEqual([]);
  });

  it('gives the text back on the second press when it held no code', () => {
    const selections = Array.from({ length: 2000 }, () => selectionIn(generatedText(words)));

    expect(selections.filter((one) => twice(one) !== one.text).map(shown)).toEqual([]);
  });

  it('gives the text back on the second press at a caret when it held no code', () => {
    const carets = Array.from({ length: 2000 }, () => caretIn(generatedText(words)));

    expect(carets.filter((one) => twice(one) !== one.text).map(shown)).toEqual([]);
  });

  it('keeps each link, phrase and line marker when a letter is typed at the caret it gives', () => {
    const withLabel = [...words, '[docs][]', '##', '\n-', '\n>'];
    const carets = Array.from({ length: 2000 }, () => {
      const lines = generatedText(withLabel);
      return { ...caretIn(lines), text: `${lines}\n\n[docs]: https://x.invalid` };
    });
    const typed = ({ text, end }: TextSelection) => `${text.slice(0, end)}x${text.slice(end)}`;

    expect(
      carets
        .map((before) => ({ before, after: press('inlineCode', before) }))
        .filter(({ before, after }) => after.text !== before.text)
        .filter(({ before, after }) => fixedPartsOf(typed(after)) !== fixedPartsOf(before.text))
        .map(({ before }) => shown(before)),
    ).toEqual([]);
  });

  it('leaves the text alone at a caret between the backticks at an end of code', () => {
    const carets = Array.from({ length: 5000 }, () =>
      caretIn(generatedText([...wordsWithBackticks, '``` `` ```'])),
    ).filter(isInFence);

    expect(carets.filter((one) => press('inlineCode', one).text !== one.text).map(shown)).toEqual(
      [],
    );
  });

  it('never puts anything inside a Windows line break', () => {
    const carets = Array.from({ length: 2000 }, () =>
      caretIn(oneOf(['', '\r\n']) + generatedText([...words, '\r\n', '\r\n- \r\n'])),
    );
    const breaks = (text: string) => text.split('\r\n').length;

    expect(
      carets.filter((one) => breaks(press('inlineCode', one).text) !== breaks(one.text)).map(shown),
    ).toEqual([]);
  });

  it('changes nothing but backticks and the spaces beside them', () => {
    const selections = Array.from({ length: 2000 }, () =>
      selectionIn(generatedText(wordsWithBackticks)),
    );
    const others = (text: string) => text.replaceAll(/[` ]/g, '');

    expect(
      selections
        .filter((one) => others(press('inlineCode', one).text) !== others(one.text))
        .map(shown),
    ).toEqual([]);
  });

  it('keeps each list, quote, heading and paragraph', () => {
    const selections = Array.from({ length: 2000 }, () => selectionIn(generatedText(words)));

    expect(
      selections
        .filter(({ text, start, end }) => text.slice(start, end).trim() !== '')
        .filter((one) => blocksOf(press('inlineCode', one).text) !== blocksOf(one.text))
        .map(shown),
    ).toEqual([]);
  });
});
