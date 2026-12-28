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

const next = repeatableNumbers(5);
const oneOf = (choices: readonly string[]) => choices[Math.floor(next() * choices.length)] ?? '';
const pieces = [
  'Zed',
  'Kira pays',
  'https://x.invalid/a_b',
  'notes.md',
  '**Vex**',
  '_Zed_',
  'kira@x.invalid',
  '**',
  '*',
  '`npm`',
  '[1]',
  '[Lind][r]',
  '\n\n[r]: b.md\n\n',
  '[Lind](b.md)',
  '[text](url)',
  '[text](#)',
  '![Kira](kira.png)',
  '![alt text](url)',
  '(',
  ')',
  '[',
  ']',
  ' ',
  ' ',
  '\n',
  '\n\n',
  '\n- ',
  '\n> ',
  '\n## ',
  '\n---',
  '\n    npm',
];

function selections(): readonly TextSelection[] {
  return Array.from({ length: 6000 }, () => {
    const text = Array.from({ length: 1 + Math.floor(next() * 7) }, () => oneOf(pieces)).join('');
    const start = Math.floor(next() * (text.length + 1));
    const isCaret = next() < 0.4;
    return {
      text,
      start,
      end: isCaret ? start : start + Math.floor(next() * (text.length - start + 1)),
    };
  });
}

function namesIn(text: string): readonly string[] {
  const names: string[] = [];
  contentTree(text).tree.iterate({ enter: ({ name }) => void names.push(name) });
  return names;
}

const fixed = /^(?:HorizontalRule|CodeBlock|HeaderMark|ListMark|QuoteMark)$/;

const kinds = [
  { button: 'link', name: 'Link', opening: '[', wordsToType: 'text' },
  { button: 'image', name: 'Image', opening: '![', wordsToType: 'alt text' },
] as const;

describe.each(kinds)('$button on generated texts', ({ button, name, opening, wordsToType }) => {
  const stillToType = `${opening}${wordsToType}](url)`;

  const countIn = (text: string) => namesIn(text).filter((one) => one === name).length;

  const othersIn = (text: string) =>
    namesIn(text).filter(
      (one) => one !== name && !/^(?:LinkMark|LinkLabel|URL|Paragraph)$/.test(one),
    );

  const pressed = selections().map((before) => ({ before, after: press(button, before) }));

  const added = pressed.filter(({ before, after }) => countIn(after.text) > countIn(before.text));

  const removed = pressed.filter(({ before, after }) => countIn(after.text) < countIn(before.text));

  /** Whether the press found no words to use, as with a caret or only spaces selected. */
  const isWithoutWords = ({ after: { text, start } }: { readonly after: TextSelection }) =>
    text.startsWith(stillToType, start - opening.length);

  it('is one more', () => {
    const wrong = added.filter(
      ({ before, after }) => countIn(after.text) !== countIn(before.text) + 1,
    );

    expect(wrong).toEqual([]);
  });

  it('goes away on the second press, which leaves the start of a mail address', () => {
    const wrong = added.filter(
      ({ before, after }) => press(button, after).text.replace('mailto:', '') !== before.text,
    );

    expect(wrong).toEqual([]);
  });

  it('selects what the writer has to type', () => {
    const wrong = added.filter(
      ({ after }) => ![wordsToType, 'url'].includes(after.text.slice(after.start, after.end)),
    );

    expect(wrong).toEqual([]);
  });

  it('leaves everything else as it was', () => {
    // Where nothing stays of one still to be typed, the marks beside it can meet, as in `*[text](url)*`.
    const typed = removed.filter(({ before }) => !before.text.includes(stillToType));
    // Marks in a selected address, as in `a.md/**b**`, become a part of it.
    const shown = added.filter(
      (one) =>
        !isWithoutWords(one) && !/\]\([^)\n]*[*_`]/.test(one.after.text.slice(one.after.end)),
    );
    const wrong = [...shown, ...typed].filter(
      ({ before, after }) =>
        JSON.stringify(othersIn(after.text)) !== JSON.stringify(othersIn(before.text)),
    );

    expect(wrong).toEqual([]);
  });

  it('changes no block around one still to be typed that goes', () => {
    // Four asterisks on their line are a divider until something stands between them.
    const wrong = removed
      .filter(
        ({ before, after }) =>
          before.text.includes(stillToType) && !/^[ >#-]*\*{4,}/m.test(after.text),
      )
      .filter(
        ({ before, after }) =>
          JSON.stringify(namesIn(after.text).filter((name) => fixed.test(name))) !==
          JSON.stringify(namesIn(before.text).filter((name) => fixed.test(name))),
      );

    expect(wrong).toEqual([]);
  });

  it('changes at a caret only what a comma there would change', () => {
    const wrong = added.filter(isWithoutWords).filter(({ before: { text }, after }) => {
      const caret = after.start - opening.length;
      const typed = `${text.slice(0, caret)},${text.slice(caret)}`;
      return JSON.stringify(othersIn(after.text)) !== JSON.stringify(othersIn(typed));
    });

    expect(wrong).toEqual([]);
  });

  it('keeps every divider, code block and marker', () => {
    // Four asterisks on their line are a divider until something stands between them.
    const wrong = added
      .filter(({ before }) => !/^[ >#-]*\*{4,}/m.test(before.text))
      .filter(
        ({ before, after }) =>
          JSON.stringify(namesIn(after.text).filter((name) => fixed.test(name))) !==
          JSON.stringify(namesIn(before.text).filter((name) => fixed.test(name))),
      );

    expect(wrong).toEqual([]);
  });

  it('changes nothing when none comes or goes', () => {
    const wrong = pressed
      .filter(({ before, after }) => countIn(after.text) === countIn(before.text))
      .filter(({ before, after }) => after.text !== before.text);

    expect(wrong).toEqual([]);
  });

  it('takes nothing away from a text that has no address in brackets', () => {
    const wrong = pressed.filter(
      ({ before, after }) =>
        !/\](?:\(|: )/.test(before.text) && after.text.length < before.text.length,
    );

    expect(wrong).toEqual([]);
  });

  it('is put in thousands of texts', () => {
    expect(added.length).toBeGreaterThan(2000);
  });

  it('is taken away from hundreds of texts', () => {
    expect(removed.length).toBeGreaterThan(300);
  });
});
