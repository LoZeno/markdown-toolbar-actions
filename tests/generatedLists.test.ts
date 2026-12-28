import { describe, expect, it } from 'vitest';
import { press, type TextSelection } from '../src/index.js';
import { marksOf } from '../src/markdownTree.js';

const listButtons = ['bulletedList', 'numberedList', 'taskList'] as const;

type List = (typeof listButtons)[number];

/** Every shape of a list of a few items: how deep each is, no more than one deeper than the one before it. */
function shapes(length: number): readonly (readonly number[])[] {
  if (length === 1) {
    return [[0]];
  }
  return shapes(length - 1).flatMap((shape) =>
    Array.from({ length: (shape.at(-1) ?? 0) + 2 }, (_, depth) => [...shape, depth]),
  );
}

interface Style {
  readonly list: List;
  /** What each item holds after its first line. */
  readonly more: readonly string[];
  /** What stands before every line. */
  readonly quote: string;
  readonly lineEnd: string;
}

function listOf(shape: readonly number[], { list, more, quote, lineEnd }: Style): string {
  const counts: number[] = [];
  const lines = shape.flatMap((depth, index) => {
    counts.length = Math.min(counts.length, depth + 1);
    counts[depth] = (counts[depth] ?? 0) + 1;
    const marker = list === 'numberedList' ? `${counts[depth]}. ` : '- ';
    const indent = ' '.repeat(depth * marker.length);
    const held = ' '.repeat((depth + 1) * marker.length);
    const box = list === 'taskList' ? '[ ] ' : '';
    return [
      `${indent}${marker}${box}item${index}`,
      ...more.map((line) => (line === '' ? '' : held + line)),
    ];
  });
  return lines.map((line) => quote + line).join(lineEnd);
}

const styles: readonly Style[] = listButtons.flatMap((list) =>
  [[], ['wrapped'], ['```', 'x', '```'], ['', 'more', '']].flatMap((more) =>
    ['', '> '].flatMap((quote) =>
      ['\n', '\r\n'].map((lineEnd) => ({ list, more, quote, lineEnd })),
    ),
  ),
);

const lists = styles.flatMap((style) =>
  shapes(4).map((shape) => ({ style, text: listOf(shape, style) })),
);

/** For each list item and each block of code, how many items hold it. */
function depths(text: string): string {
  const { others } = marksOf(text);
  const items = others.filter(({ name }) => name === 'ListItem');
  const found = others
    .filter(({ name }) => ['ListItem', 'FencedCode', 'CodeBlock'].includes(name))
    .map(({ name, start, end }) => {
      const depth = items.filter((item) => item.start <= start && end <= item.end).length;
      return `${name} ${depth}`;
    });
  return found.join(', ');
}

const otherLists = (list: List) => listButtons.filter((button) => button !== list);

const all = (text: string): TextSelection => ({ text, start: 0, end: text.length });

describe('list buttons on every short nested list', { timeout: 60_000 }, () => {
  it('give the list back when pressed twice', () => {
    const plain = lists.filter(({ style }) => style.more.length === 0);

    const lost = plain.filter(
      ({ style: { list }, text }) => press(list, press(list, all(text))).text !== text,
    );

    expect(lost).toEqual([]);
  });

  it('keep every item and its code in place when the whole list becomes another kind', () => {
    // A selected second line of an item becomes an item too.
    const withoutWords = lists.filter(
      ({ style }) => !style.more.includes('wrapped') && !style.more.includes('more'),
    );

    const moved = withoutWords.flatMap(({ style, text }) =>
      otherLists(style.list)
        .filter((button) => depths(press(button, all(text)).text) !== depths(text))
        .map((button) => ({ button, text })),
    );

    expect(moved).toEqual([]);
  });

  it('keep every item and its code in place when one item becomes another kind', () => {
    const changes = lists.flatMap(({ style, text }) =>
      [...text.matchAll(/item/g)].flatMap(({ index }) =>
        otherLists(style.list).map((button) => ({
          text,
          changed: press(button, { text, start: index, end: index }).text,
        })),
      ),
    );

    const moved = changes.filter(({ text, changed }) => depths(changed) !== depths(text));

    expect(moved).toEqual([]);
  });

  it.each(['  ', '   ', '    ', '\t'])(
    'keep every other item in place when one that holds none becomes a heading, nested by %j',
    (step) => {
      const presses = ['', '> '].flatMap((quote) =>
        shapes(4).flatMap((shape) => {
          const lines = shape.map((depth, index) => `${quote}${step.repeat(depth)}- item${index}`);
          const text = lines.join('\n');
          return shape.flatMap((depth, index) => {
            const start = text.indexOf(`item${index}`);
            const others = [...lines.slice(0, index), ...lines.slice(index + 1)].join('\n');
            return (shape[index + 1] ?? 0) > depth ? [] : [{ text, start, end: start, others }];
          });
        }),
      );

      const moved = presses.filter(
        ({ others, ...selection }) => depths(press('heading', selection).text) !== depths(others),
      );

      expect(moved).toEqual([]);
    },
  );

  it('keep the caret before the same words', () => {
    const buttons = [...listButtons, 'heading'] as const;
    const presses = lists.flatMap(({ text }) =>
      [...text.matchAll(/item\d/g)].flatMap(({ 0: word, index }) =>
        buttons.map((button) => ({ word, button, text, start: index, end: index })),
      ),
    );

    const lost = presses.filter(({ word, button, ...selection }) => {
      const { text, start } = press(button, selection);
      return !text.slice(start).startsWith(word);
    });

    expect(lost).toEqual([]);
  });
});
