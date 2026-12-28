import { describe, expect, it } from 'vitest';
import { lettersIn } from '../src/emphasisReading.js';
import { press, type TextSelection } from '../src/index.js';

const styles = ['bold', 'italic', 'strikethrough'] as const;
type Style = (typeof styles)[number];

interface StylePress extends TextSelection {
  readonly button: Style;
}

/** Numbers from 0 up to 1 that are the same in every run, so that a failure can be repeated. */
function repeatableNumbers(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 2 ** 32;
  };
}

const next = repeatableNumbers(11);
const below = (limit: number) => Math.floor(next() * limit);
const oneOf = <T>(choices: readonly T[]): T => choices[below(choices.length)] as T;

const plainWords = ['Zed', 'pays', '200', '(Vex)', 'dock,', 'well-known'];
const phrases = [
  ...plainWords,
  ...plainWords,
  '~~Zed~~',
  '~~Zed pays~~',
  '~~Zed **pays** Vex~~',
  '**Zed ~~pays~~ Vex**',
  '*~~low~~*',
  '**Zed pays**',
  '_low tide_',
  '[Vex dock](https://x.invalid)',
  '[~~Vex~~ dock](https://x.invalid)',
  '`npm run`',
  '![map](m.png)',
  '~5',
  '\u{1F680}',
];
const separators = [' ', ' ', ' ', ' ', '\n', '\n\n', '\n- ', '\n> ', '\n## '];

function generatedText(): string {
  return Array.from({ length: 1 + below(5) }, () => oneOf(phrases)).reduce(
    (text, phrase) => text + oneOf(separators) + phrase,
  );
}

/** A selection from the start of one word to the end of the same or a later one. */
function wholeWords(button: Style): StylePress {
  const text = generatedText();
  const found = [...text.matchAll(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu)];
  const first = below(found.length);
  const last = found[first + below(found.length - first)];
  const start = found[first]?.index ?? 0;
  return { button, text, start, end: last === undefined ? start : last.index + last[0].length };
}

function caretAnywhere(button: Style): StylePress {
  const text = generatedText();
  const start = below(text.length + 1);
  return { button, text, start, end: start };
}

const stylesOf = (text: string, kept: readonly Style[] = styles) =>
  JSON.stringify(lettersIn(text).map((one) => [one.letter, ...kept.map((style) => one[style])]));

const without = (style: Style) => styles.filter((one) => one !== style);

/** What no mark can stand in or, for a loose tilde, beside. */
const markless = /`npm run`|!\[map\]\(m\.png\)|https:\/\/x\.invalid|~5/g;

const isInWords = ({ text, start, end }: TextSelection) =>
  ![...text.matchAll(markless)].some(
    ({ index, 0: found }) => start < index + found.length && index < end,
  );

const shown = (selection: StylePress) => ({
  ...selection,
  result: press(selection.button, selection),
});

const typedAt = ({ text, start }: TextSelection, typed: string) =>
  text.slice(0, start) + typed + text.slice(start);

describe('strikethrough on generated texts', { timeout: 60_000 }, () => {
  const presses = Array.from({ length: 4000 }, () => wholeWords('strikethrough'));

  it('strikes the selected words, or shows them again when all are struck', () => {
    const wrong = presses.filter(isInWords).filter(({ button, ...selection }) => {
      const letters = lettersIn(selection.text);
      const isSelected = (position: number) =>
        position >= selection.start && position < selection.end;
      const removes = letters
        .filter(({ position }) => isSelected(position))
        .every((letter) => letter.strikethrough);
      const intended = letters.map((one) =>
        isSelected(one.position) ? !removes : one.strikethrough,
      );
      const given = lettersIn(press(button, selection).text).map((one) => one.strikethrough);
      return JSON.stringify(given) !== JSON.stringify(intended);
    });

    expect(wrong.map(shown)).toEqual([]);
  });

  it('keeps bold and italic as they are', () => {
    const others = without('strikethrough');
    const wrong = presses.filter(
      (one) => stylesOf(press(one.button, one).text, others) !== stylesOf(one.text, others),
    );

    expect(wrong.map(shown)).toEqual([]);
  });

  it('gives the letters their styles back when it struck words and is pressed again', () => {
    const adding = presses.filter(({ text, start, end }) =>
      lettersIn(text)
        .filter(({ position }) => position >= start && position < end)
        .every((letter) => !letter.strikethrough),
    );
    const wrong = adding.filter(
      (one) => stylesOf(press(one.button, press(one.button, one)).text) !== stylesOf(one.text),
    );

    expect(wrong.map(shown)).toEqual([]);
  });

  it('writes nothing but tildes', () => {
    const wrong = presses.filter(
      (one) => press(one.button, one).text.replaceAll('~', '') !== one.text.replaceAll('~', ''),
    );

    expect(wrong.map(shown)).toEqual([]);
  });
});

describe('bold and italic on generated texts with struck words', { timeout: 60_000 }, () => {
  it('keep what is struck', () => {
    const presses = Array.from({ length: 4000 }, () => wholeWords(oneOf(['bold', 'italic'])));
    const wrong = presses.filter(
      (one) =>
        stylesOf(press(one.button, one).text, without(one.button)) !==
        stylesOf(one.text, without(one.button)),
    );

    expect(wrong.map(shown)).toEqual([]);
  });
});

describe('strikethrough on an empty line of generated texts', { timeout: 60_000 }, () => {
  it('changes nothing, or gives the text back on the second press', () => {
    const blocks = [
      '~~~~',
      '~~~~js',
      '~~~',
      '```',
      '> ~~~~',
      '- ~~~~',
      '  ~~~~',
      '',
      '**Zed** pays',
      '~~low~~',
      '## Dock',
    ];
    const presses = Array.from({ length: 4000 }, () => {
      const lines = Array.from({ length: 1 + below(8) }, () => oneOf(blocks));
      const above = lines.slice(0, below(lines.length + 1)).map((line) => `${line}\n`);
      const start = above.join('').length;
      const text = [...above, '\n', lines.slice(above.length).join('\n')].join('');
      return { button: 'strikethrough' as const, text, start, end: start };
    });
    const wrong = presses.filter((one) => {
      const once = press(one.button, one);
      const twice = press(one.button, once);
      return once.text !== one.text && (twice.text !== one.text || twice.start !== one.start);
    });

    expect(wrong.map(shown)).toEqual([]);
  });
});

describe('each style at a caret in generated texts', { timeout: 60_000 }, () => {
  it('changes no letter but the one typed next, pressed once or twice', () => {
    const presses = Array.from({ length: 4000 }, () => caretAnywhere(oneOf(styles)));
    const isBroken = (before: string, after: TextSelection) =>
      after.text !== before &&
      ['Q', ' Q', 'Q ', ' Q '].every(
        (typed) =>
          JSON.stringify(
            lettersIn(typedAt(after, typed))
              .filter(({ letter }) => letter !== 'Q')
              .map((one) => [one.letter, ...styles.map((style) => one[style])]),
          ) !== stylesOf(before),
      );
    const wrong = presses.filter((one) => {
      const once = press(one.button, one);
      return isBroken(one.text, once) || isBroken(one.text, press(one.button, once));
    });

    expect(wrong.map(shown)).toEqual([]);
  });

  it('changes only the letter typed next after a space typed at the end of nested phrases', () => {
    const marks = ['**', '*', '~~', '__', '_'];
    const nested = marks.flatMap((outer) =>
      marks.flatMap((inner) => [
        [`${outer}Zed `, outer],
        [`${outer}Zed ${inner}pays `, `${inner} now${outer}`],
        [`${outer}Zed ${inner}pays `, inner + outer],
      ]),
    );
    const presses = nested.flatMap(([before = '', after = '']) =>
      styles.map((button) => {
        const start = before.length;
        return { button, text: before + after, start, end: start };
      }),
    );
    const othersIn = (selection: TextSelection) =>
      JSON.stringify(
        lettersIn(typedAt(selection, 'Q'))
          .filter(({ letter }) => letter !== 'Q')
          .map((one) => [one.letter, ...styles.map((style) => one[style])]),
      );
    const wrong = presses.filter((one) => othersIn(press(one.button, one)) !== othersIn(one));

    expect(wrong.map(shown)).toEqual([]);
  });

  it('starts after the punctuation that follows a phrase inside other marks, and goes away again', () => {
    const phrasesBefore = [
      ['bold', '~~Was **200**~~'],
      ['bold', '_Was **200**_'],
      ['bold', '[Was **200**](https://x.invalid)'],
      ['italic', '~~*low*~~'],
      ['strikethrough', '**Was ~~200~~**'],
    ] as const;
    const marks = { bold: '**', italic: '*', strikethrough: '~~' };
    const presses = phrasesBefore.flatMap(([button, phrase]) =>
      [':', ', ', ' - ', ' (', '. '].flatMap((punctuation) =>
        ['', ' now', '\n\nVex'].map((after) => {
          const start = phrase.length + punctuation.length;
          return { button, text: phrase + punctuation + after, start, end: start };
        }),
      ),
    );
    const wrong = presses.filter((one) => {
      const once = press(one.button, one);
      const expected = typedAt(one, marks[one.button].repeat(2));
      return once.text !== expected || press(one.button, once).text !== one.text;
    });

    expect(wrong.map(shown)).toEqual([]);
  });

  it('gives each word typed after a space the styles that are on', () => {
    const empty: TextSelection = { text: '', start: 0, end: 0 };
    const orders = styles.flatMap((one) =>
      without(one).flatMap((two) => [
        [one, two],
        [one, two, ...without(one).filter((three) => three !== two)],
      ]),
    );
    const wrong = orders.filter((order) => {
      const opened = order.reduce<TextSelection>((before, button) => press(button, before), empty);
      const letters = lettersIn(typedAt(opened, 'Zed'));
      return !letters.every((letter) =>
        styles.every((style) => letter[style] === order.includes(style)),
      );
    });

    expect(wrong).toEqual([]);
  });
});
