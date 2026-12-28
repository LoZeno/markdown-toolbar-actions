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

const linksIn = (text: string) => namesIn(text).filter((name) => name === 'Link').length;

const othersIn = (text: string) =>
  namesIn(text).filter((name) => !/^(?:Link|LinkMark|LinkLabel|URL|Paragraph)$/.test(name));

const pressed = selections().map((before) => ({ before, after: press('link', before) }));

const added = pressed.filter(({ before, after }) => linksIn(after.text) > linksIn(before.text));

const removed = pressed.filter(({ before, after }) => linksIn(after.text) < linksIn(before.text));

/** Whether the press found no words to make a link of, as with a caret or only spaces selected. */
const isWithoutWords = ({ after: { text, start } }: { readonly after: TextSelection }) =>
  text.startsWith('[text](url)', start - 1);

describe('a link on generated texts', () => {
  it('is one more link', () => {
    const wrong = added.filter(
      ({ before, after }) => linksIn(after.text) !== linksIn(before.text) + 1,
    );

    expect(wrong).toEqual([]);
  });

  it('goes away on the second press, which leaves the start of a mail address', () => {
    const wrong = added.filter(
      ({ before, after }) => press('link', after).text.replace('mailto:', '') !== before.text,
    );

    expect(wrong).toEqual([]);
  });

  it('selects what the writer has to type', () => {
    const wrong = added.filter(
      ({ after }) => !['text', 'url'].includes(after.text.slice(after.start, after.end)),
    );

    expect(wrong).toEqual([]);
  });

  it('leaves everything else as it was', () => {
    // Where nothing stays of a link still to be typed, the marks beside it can meet, as in `*[text](url)*`.
    const typed = removed.filter(({ before }) => !before.text.includes('[text](url)'));
    const wrong = [...added.filter((one) => !isWithoutWords(one)), ...typed].filter(
      ({ before, after }) =>
        JSON.stringify(othersIn(after.text)) !== JSON.stringify(othersIn(before.text)),
    );

    expect(wrong).toEqual([]);
  });

  it('changes no block around a link still to be typed that goes', () => {
    // Four asterisks on their line are a divider until something stands between them.
    const wrong = removed
      .filter(
        ({ before, after }) =>
          before.text.includes('[text](url)') && !/^[ >#-]*\*{4,}/m.test(after.text),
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
      const caret = after.start - 1;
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

  it('changes nothing when no link comes or goes', () => {
    const wrong = pressed
      .filter(({ before, after }) => linksIn(after.text) === linksIn(before.text))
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
