import { describe, expect, it } from 'vitest';
import { buttons, press } from '../src/index.js';

/** Longer than the usual five seconds, for slow computers. */
const timeout = 30_000;

const starts = ['', '> ', '> - ', '>\t', '>\t- ', '>\t1. ', '>\t> ', '>\t  ', '>\t\t'];
const words = ['', '**Zed** pays', '# h', '[a](`b`)'];
const lines = starts.flatMap((start) => words.map((word) => start + word));

/** Each two lines that have a tab, as tabs and spaces are the same to Markdown there. */
const texts = lines.flatMap((above) =>
  lines.map((below) => `${above}\n${below}`).filter((text) => text.includes('>\t')),
);

/** The text with the spaces that each tab right after a quote marker, and one right after that, stands for. */
function withSpaces(text: string): string {
  return text.replaceAll('>\t', '>   ').replaceAll('\t', '    ');
}

/** A press can write other spaces, and lists that start at another column can have other numbers. */
function withoutSpacesAndNumbers(text: string): string {
  return text.replaceAll(/[ \t]/g, '').replaceAll(/\d+\./g, '1.');
}

describe('tabs right after a quote marker', () => {
  it.each(buttons)('give %s the same result as spaces', { timeout }, (button) => {
    const wrong = texts.filter((text) => {
      const spaced = withSpaces(text);
      const onTabs = press(button, { text, start: text.length, end: text.length });
      const onSpaces = press(button, { text: spaced, start: spaced.length, end: spaced.length });
      return withoutSpacesAndNumbers(onTabs.text) !== withoutSpacesAndNumbers(onSpaces.text);
    });

    expect(wrong).toEqual([]);
  });
});
