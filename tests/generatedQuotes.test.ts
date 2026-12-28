import { describe, expect, it } from 'vitest';
import { contentTree } from '../src/contentTree.js';
import { press, type TextSelection } from '../src/index.js';

const plainBlocks: readonly string[] = [
  'words',
  'two\nlines',
  '# Title',
  'Title\n===',
  '```\ncode\n\nmore\n```',
  '    code\n    more',
  '```\n\tcode\n-\tmore\n```',
  '- a\n\n  ```\n  \tcode\n  ```',
  '- a\n- b',
  '- a\n  - b\n    wrapped\n- c',
  '- a\n    - b\n        - c',
  '1. a\n2. b\n3. c',
  '1. a\n   1. b\n   2. c\n2. d',
  '- a\n\n  more\n\n  ```\n  code\n  ```',
];

const quotedBlocks: readonly string[] = [
  '> words\n> more',
  '> a\n>\n> b',
  '> - a\n>   - b\n> - c',
  '> 1. a\n> 2. b',
  '> - a\n>     - b',
  '> - a\n>   - b\n>     - c',
  '> 10. a\n>\n>     more',
  '> a\n>\n> > b',
  '> ```\n> code\n> ```',
  '> ```\n> \tcode\n> ```',
  '> - a\n>\t- b\n>\n>\tmore',
  '>> - a\n>>   - b',
  '>> ```\n>>   code\n>> ```',
  '> 2. a\n>    more\n> 3. b',
  '>   - a\n> - b\n>   - c',
  '1. a\n   > 2. b\n   > 3. c',
  '-   >   words',
  '> -\ta\n>   - b\n>\n>   more',
  '- > a\n  > b',
  '- a\n\n  > b\n  >\n  > c',
];

function pairs(blocks: readonly string[], between: string): readonly string[] {
  return blocks.flatMap((one) => blocks.map((other) => one + between + other));
}

const plain = pairs(plainBlocks, '\n\n').flatMap((text) => [text, text.replaceAll('\n', '\r\n')]);
/** Outside the quote, Markdown would read the code as part of the list above it. */
const codeAfterQuotedList = /(?:^|\n) *> *(?:-|\d+\.).*\n\n {4}code/s;

/** The last line is words of a paragraph in a quote or an item; right below that paragraph it would make a heading. */
const underlineOutside = /^(?:> .*|1\.\t.*more)\nTitle\n===$/s;

/** Two presses bring the tabs back as spaces, so these are left out of the tests that compare the text. */
const tabbedBlocks: readonly string[] = ['1.\ta\n\t- b\n\n\tmore', '-\t1.\ta\n\t\t- b\n-\tc'];

const quotedPairs = (between: string) =>
  pairs([...plainBlocks, ...tabbedBlocks, ...quotedBlocks], between).filter(
    (text) => !codeAfterQuotedList.test(text) && !underlineOutside.test(text),
  );

const touchingBlocks: readonly string[] = [
  'words',
  '- item',
  '1. item',
  '2. item',
  '# Title',
  '---',
  '> note',
  '>   far',
  '> - item',
  '> 1. item',
  '> > deep',
];

const touching = pairs(touchingBlocks, '\n').flatMap((two) =>
  touchingBlocks.map((third) => `${two}\n${third}`),
);

const textsWithQuotes = [
  { name: 'two blocks with a blank line between them', texts: quotedPairs('\n\n') },
  { name: 'two blocks that touch', texts: quotedPairs('\n') },
  { name: 'three blocks that touch', texts: touching },
];

/** Long enough for a slow machine that also measures coverage. */
const timeout = 20_000;

/** A caret at the end of each line that has words, and all of the text. */
function selectionsOf(text: string): readonly TextSelection[] {
  const carets = [...text.matchAll(/[^\s>](?=\r?$)/gm)].map(({ index }) => ({
    text,
    start: index + 1,
    end: index + 1,
  }));
  return [...carets, { text, start: 0, end: text.length }];
}

/** From the last word of each line to the end of each later one, which can start inside a list item and end below it. */
function rangesOf(text: string): readonly TextSelection[] {
  const ends = selectionsOf(text)
    .filter(({ start, end }) => start === end)
    .map(({ end }) => end);
  return ends.flatMap((start, index) =>
    ends.slice(index + 1).map((end) => ({ text, start: start - 1, end })),
  );
}

/** A caret on each blank line where the button starts a quote that has no words yet. */
function emptyQuotesOf(text: string): readonly { before: string; after: TextSelection }[] {
  return [...text.matchAll(/^(?=\r?$)/gm)]
    .map(({ index }) => ({ before: text, after: quote({ text, start: index, end: index }) }))
    .filter(({ after }) =>
      /^ *> $/.test(after.text.slice(0, after.start).split('\n').at(-1) ?? ''),
    );
}

function typedIn({ text, start }: TextSelection): string {
  return `${text.slice(0, start)}typed${text.slice(start)}`;
}

/** The items by their first lines, the other blocks with all their words, and code also with its tabs, in or out of quotes. */
function blocksOf(original: string): readonly string[] {
  // The parser puts words after a quote marker and a tab one column too far left.
  const text = original.replaceAll('>\t', '>   ');
  const blocks: string[] = [];
  contentTree(text).tree.iterate({
    enter: ({ name, from, to }) => {
      if (/^(?:ListItem|Paragraph|FencedCode|CodeBlock|HorizontalRule|\w+Heading\d)$/.test(name)) {
        const spaces = name.endsWith('Code') || name === 'CodeBlock' ? / +/g : /\s+/g;
        const lines = text
          .slice(from, to)
          .split('\n')
          .map((line) =>
            line
              .replaceAll('>', '')
              .replaceAll(spaces, ' ')
              .replaceAll(/^ | $|\r/g, ''),
          );
        blocks.push(`${name}: ${name === 'ListItem' ? lines[0] : lines.join('\n')}`);
      }
    },
  });
  return blocks;
}

function quotesIn(text: string): number {
  let quotes = 0;
  contentTree(text).tree.iterate({
    enter: ({ name }) => {
      quotes += name === 'Blockquote' ? 1 : 0;
    },
  });
  return quotes;
}

const quote = (selection: TextSelection) => press('blockquote', selection);

describe('the quote button on generated texts', () => {
  it('gives the text back when pressed twice', { timeout }, () => {
    const selections = plain.flatMap(selectionsOf);

    const lost = selections.filter((selection) => quote(quote(selection)).text !== selection.text);

    expect(lost).toEqual([]);
  });

  it('gives the text back when pressed twice on several lines', { timeout }, () => {
    const selections = plain.flatMap(rangesOf);

    const lost = selections.filter((selection) => quote(quote(selection)).text !== selection.text);

    expect(lost).toEqual([]);
  });

  it('changes no other block when pressed on several lines', { timeout }, () => {
    const selections = plain.flatMap(rangesOf);

    const broken = selections.filter(
      (selection) =>
        JSON.stringify(blocksOf(quote(selection).text)) !==
        JSON.stringify(blocksOf(selection.text)),
    );

    expect(broken).toEqual([]);
  });

  it.each(textsWithQuotes)(
    'keeps the caret after the same words: $name',
    { timeout },
    ({ texts }) => {
      const carets = texts.flatMap(selectionsOf).filter(({ start, end }) => start === end);

      const lost = carets.filter(({ text, start, end }) => {
        const result = quote({ text, start, end });
        return result.text[result.start - 1] !== text[start - 1];
      });

      expect(lost).toEqual([]);
    },
  );

  it.each(textsWithQuotes)(
    'keeps words typed in an empty quote apart: $name',
    { timeout },
    ({ texts }) => {
      const broken = texts.flatMap(emptyQuotesOf).filter(({ before, after }) => {
        const blocks = blocksOf(typedIn(after)).filter((block) => block !== 'Paragraph: typed');
        return JSON.stringify(blocks) !== JSON.stringify(blocksOf(before));
      });

      expect(broken).toEqual([]);
    },
  );

  it.each(textsWithQuotes)(
    'splits no quote around an empty one: $name',
    { timeout },
    ({ texts }) => {
      const split = texts
        .flatMap(emptyQuotesOf)
        .filter(({ before, after }) => quotesIn(after.text) > quotesIn(before) + 1);

      expect(split).toEqual([]);
    },
  );

  it.each(textsWithQuotes)('splits no quote beside the press: $name', { timeout }, ({ texts }) => {
    const carets = texts.flatMap(selectionsOf).filter(({ start, end }) => start === end);

    const split = carets.filter(
      (selection) => quotesIn(quote(selection).text) > quotesIn(selection.text) + 1,
    );

    expect(split).toEqual([]);
  });

  it.each(textsWithQuotes)('changes no other block: $name', { timeout }, ({ texts }) => {
    const selections = texts.flatMap(selectionsOf);

    const broken = selections
      .map((selection) => ({ selection, result: quote(selection).text }))
      .filter(
        ({ selection, result }) =>
          JSON.stringify(blocksOf(result)) !== JSON.stringify(blocksOf(selection.text)),
      );

    expect(broken).toEqual([]);
  });
});
