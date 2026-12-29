import { describe, expect, it } from 'vitest';
import { contentTree, contentTreeAsShown } from '../src/contentTree.js';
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
const prefixes = ['', '', '', '- ', '2. ', '> ', '> - ', '  ', '    ', '- > ', '>\t', '>\t- '];
const lineWords = [
  'Zed ',
  'pays  ',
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

const aboveCode = [
  '',
  'Zed',
  '- a',
  '- a\n  - b',
  '1. a',
  '> a',
  '> - a',
  '    x',
  'See [Zed][g].',
];
const codes = [
  'npm',
  '  npm',
  '    npm',
  '     npm',
  'npm\n\n    ci',
  '\n  npm',
  '[g]: a.md',
  '---',
  '===',
  '~~~~',
  '~~~~\nnpm',
  '| a |\n| - |',
  '  npm\n\nci',
  '\n\nnpm',
  'npm\n',
  '',
  '\n',
  '~~~js\nnpm',
  'npm\n> ci',
];
const belowCode = [
  '',
  '- ',
  '1. ',
  '- \n- b',
  'Zed',
  '===',
  '  more',
  '    x',
  '- a',
  '> a',
  '> > a',
  'See [Zed][g].',
];

const fencedTexts = aboveCode.flatMap((above) =>
  codes.flatMap((code) =>
    belowCode.flatMap((below) =>
      ['\n', '\n\n'].map((apart) => {
        const start = `${above}${apart}\`\`\`\n`.length;
        const text = `${above}${apart}\`\`\`\n${code}\n\`\`\`${apart}${below}`;
        return { text, start, end: start + code.length };
      }),
    ),
  ),
);

/** The same code in a quote or a list item, whose marker stands before the first fence. */
const heldTexts = [
  '> ',
  '- ',
  '1. ',
  '> - ',
  '- a\n\n  ',
  '- a\n\n    ',
  '1. a\n\n    ',
  '  ',
  '- >   ',
  '-   ',
  '1.  ',
  '> -  ',
  '> - a\n>\n>\t',
  '>\t- a\n>\n>\t  ',
].flatMap((marker) =>
  codes.flatMap((code) =>
    ['', '\nZed', '\n\nZed'].map((below) => {
      const held = marker.replace(/^.*\n/s, '').replaceAll(/[^>\s]/g, ' ');
      const lines = `\`\`\`\n${code}\n\`\`\`${below}`.split('\n');
      const text = marker + lines.join(`\n${held}`);
      const start = text.indexOf('```') + 4 + held.length;
      return { text, start, end: text.lastIndexOf('```') - 1 - held.length };
    }),
  ),
);

function withWindowsLineEnds({ text, start, end }: TextSelection): TextSelection {
  const changed = (part: string) => part.replaceAll('\n', '\r\n');
  return {
    text: changed(text),
    start: changed(text.slice(0, start)).length,
    end: changed(text.slice(0, end)).length,
  };
}

/** Every selection that starts and ends in the lines of some code. */
const partlySelected = [
  { indent: '', code: 'a\nb\nc' },
  { indent: '', code: 'a\n\nb' },
  { indent: '', code: 'a\n  b\n' },
  { indent: '  ', code: 'a\n  b\n  c' },
].flatMap(({ indent, code }) => {
  const text = `Zed\n\n${indent}\`\`\`\n${indent}${code}\n${indent}\`\`\`\n\npays`;
  const first = text.indexOf(code);
  const positions = Array.from({ length: code.length + 1 }, (_, index) => first + index);
  return positions.flatMap((start) =>
    positions.filter((end) => end >= start).map((end) => ({ text, start, end })),
  );
});

const allFencedTexts = [...fencedTexts, ...heldTexts, ...partlySelected];

const unfenced = [...allFencedTexts, ...allFencedTexts.map(withWindowsLineEnds)]
  .map((before) => ({ before, after: press('codeBlock', before) }))
  .filter(({ before, after }) => after.text !== before.text);

/** The names of the quotes and list items around the first block of code with fences. */
function holdersOfCode(text: string): readonly string[] | null {
  let holders: string[] = [];
  let found: readonly string[] | null = null;
  contentTree(text).tree.iterate({
    enter: ({ name }) => {
      if (name === 'FencedCode') {
        found ??= [...holders];
      }
      holders.push(name);
    },
    leave: () => {
      holders = holders.slice(0, -1);
    },
  });
  return found;
}

/** The lines of the first block of code with fences as a reader sees them, without the blank ones at its ends. */
function shownCode(text: string): string {
  const lines = text.split(/\r?\n/);
  const isFence = (line: string) => line.includes('```');
  const first = lines.findIndex(isFence);
  const last = lines.map(isFence).lastIndexOf(true);
  const column = lines[first]?.indexOf('```') ?? 0;
  const before = new RegExp(`^[ >]{0,${column}}`);
  const shown = lines.slice(first + 1, last).map((line) => line.replace(before, '').trimEnd());
  return shown.join('\n').replaceAll(/^\n+|\n+$/g, '');
}

describe('code that loses its fences between other blocks', () => {
  it('goes back in the same place on the second press', () => {
    const wrong = unfenced.filter(
      ({ before, after }) =>
        JSON.stringify(holdersOfCode(press('codeBlock', after).text)) !==
        JSON.stringify(holdersOfCode(before.text)),
    );

    expect(wrong).toEqual([]);
  });

  it('keeps every list item around it', () => {
    const markersIn = (text: string) => {
      let count = 0;
      contentTree(text).tree.iterate({
        enter: ({ name }) => {
          count += name === 'ListMark' ? 1 : 0;
        },
      });
      return count;
    };

    const wrong = unfenced.filter(
      ({ before, after }) => markersIn(after.text) < markersIn(before.text),
    );

    expect(wrong).toEqual([]);
  });

  it('shows the same lines after the second press', () => {
    // Right after a list marker, up to four spaces are a part of that marker.
    const isWiderMarker = (text: string) => /(?:-|1\.) {2,4}npm/.test(text);
    // With more spaces than one before the fence, those of the code can come on top of them.
    const isWideAndIndented = (text: string) => /(?:-|1\.) {2,}```\r?\n[ >]+ {5}npm/.test(text);

    const wrong = unfenced.filter(
      ({ before, after }) =>
        !isWiderMarker(after.text) &&
        !isWideAndIndented(before.text) &&
        shownCode(press('codeBlock', after).text) !== shownCode(before.text),
    );

    expect(wrong).toEqual([]);
  });

  it('never takes the text below into another block of code', () => {
    const endsInCode = ({ text }: TextSelection) => {
      let end = 0;
      contentTreeAsShown(text).tree.iterate({
        enter: ({ name, to }) => {
          end = name === 'FencedCode' ? Math.max(end, to) : end;
        },
      });
      return end;
    };

    const wrong = unfenced.filter(
      ({ before, after }) =>
        before.text.trimEnd().endsWith('Zed') && endsInCode(after) >= after.text.trimEnd().length,
    );

    expect(wrong).toEqual([]);
  });

  it('never becomes the address of a link', () => {
    const wrong = unfenced.filter(({ after }) => contentTree(after.text).addresses.length > 0);

    expect(wrong).toEqual([]);
  });

  it('loses them in hundreds of texts', () => {
    expect(unfenced.length).toBeGreaterThan(1400);
  });
});

const indents = [
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((count) => ' '.repeat(count)),
  '\t',
  ' \t',
  '\t\t',
];

/** Quoted words with a `>` on the next line, which is text when more than three columns of spaces stand before it. */
const quotedLines = ['> ', '> - ', '- > ', '> > ', '1. > '].flatMap((marker) =>
  ['', '> '].flatMap((outer) =>
    indents.flatMap((indent) => {
      const text = `${marker}Zed\n${outer}${indent}> pays`;
      return [text.indexOf('Zed'), text.indexOf('pays')].map((caret) => ({
        text,
        start: caret,
        end: caret,
      }));
    }),
  ),
);

/** How many `>` a reader sees. */
function shownMarks(text: string): number {
  let count = text.split('>').length - 1;
  contentTree(text).tree.iterate({
    enter: ({ name }) => {
      count -= name === 'QuoteMark' ? 1 : 0;
    },
  });
  return count;
}

describe('a code block around quoted lines', () => {
  it('is put into every one of them', () => {
    const same = quotedLines.filter((before) => press('codeBlock', before).text === before.text);
    expect(same).toEqual([]);
  });

  it('never loses a quote marker that is text', () => {
    const wrong = [...quotedLines, ...selections].filter(
      (before) => shownMarks(press('codeBlock', before).text) < shownMarks(before.text),
    );
    expect(wrong).toEqual([]);
  });

  it('never loses one on the second press', () => {
    const wrong = quotedLines.filter((before) => {
      const { text } = press('codeBlock', press('codeBlock', before));
      return shownMarks(text) < shownMarks(before.text);
    });
    expect(wrong).toEqual([]);
  });
});

const spaces = [0, 1, 2, 3, 4, 5, 6].map((count) => ' '.repeat(count));

/** Texts with only spaces after a list or quote marker, with the caret there and in words further down. */
const emptyMarkers = ['-', '1.', '>', '- >', '> -'].flatMap((marker) =>
  spaces.flatMap((gap) =>
    ['Zed', '\nZed', '\n```\nZed\n```'].flatMap((below) => {
      const text = `- a\n${marker}${gap}\n${below}`;
      return [text.indexOf('\n', 4), text.indexOf('Zed')].map((caret) => ({
        text,
        start: caret,
        end: caret,
      }));
    }),
  ),
);

/** Code on the line of a list marker, with words right below it in the same item. */
const aboveWords = ['- ', '-   ', '1. ', '> - '].flatMap((marker) =>
  ['', '\n'].flatMap((blankLine) =>
    spaces.flatMap((codeIndent) =>
      spaces.slice(0, 4).map((indent) => {
        const held = marker.replaceAll(/[^>\s]/g, ' ');
        const code = `${blankLine === '' ? '' : `${held}\n`}${held}${codeIndent}npm`;
        const text = `${marker}\`\`\`\n${code}\n${held}\`\`\`\n${held}${indent}Zed`;
        const caret = text.indexOf('npm');
        return { text, start: caret, end: caret };
      }),
    ),
  ),
);

/** Quoted words with a line below that only its tab keeps from being a block of its own. */
const belowQuotes = ['- x', '1. x', '## x', '***', '> x', '>'].flatMap((words) =>
  ['\t', ' \t', '   \t', '\t\t'].flatMap((indent) =>
    ['> ', '> > '].map((quote) => {
      const text = `${quote}Zed\n${indent}${words}`;
      return { text, start: 0, end: text.length };
    }),
  ),
);

/** Code that starts with a line without words, right below another block. */
const belowBlocks = ['> Zed', '> > Zed', '- Zed', '- > Zed', 'Zed'].flatMap((above) =>
  ['>', '  >', '> >', '-', '1.', ''].flatMap((first) =>
    ['npm', '> npm', '## npm', '\tnpm'].map((second) => {
      const text = `${above}\n\`\`\`\n${first}\n${second}\n\`\`\``;
      const caret = text.indexOf('npm');
      return { text, start: caret, end: caret };
    }),
  ),
);

describe('a code block pressed twice beside a quote', () => {
  it('leaves lines indented with a tab in their paragraph', () => {
    const wrong = belowQuotes.filter((before) => {
      const { text } = press('codeBlock', press('codeBlock', before));
      const names: string[] = [];
      contentTree(text).tree.iterate({
        enter: ({ name }) => {
          names.push(name);
        },
      });
      return (
        names.filter((name) => !/^(Document|Blockquote|QuoteMark)$/.test(name)).join() !==
        'Paragraph'
      );
    });
    expect(wrong).toEqual([]);
  });

  it('never takes in the words above the code', () => {
    const wrong = belowBlocks.filter((before) => {
      const { text } = press('codeBlock', press('codeBlock', before));
      return text.indexOf('```') < text.indexOf('Zed');
    });
    expect(wrong).toEqual([]);
  });
});

/** Fences between quotes and list items, some of which have an empty line right beside them. */
const betweenBlocks = ['Zed', '> Zed\n>', '- Zed\n-', '> - Zed\n>', '- > Zed\n  >'].flatMap(
  (above) =>
    ['Zed', '-\n  Zed', '2.\n   Zed', '>\n> Zed', '- -\n    Zed', '> -\n>   Zed'].flatMap((below) =>
      ['npm', '> npm', '- npm'].map((code) => {
        const text = `${above}\n\`\`\`\n${code}\n\`\`\`\n${below}`;
        const caret = text.indexOf('npm');
        return { text, start: caret, end: caret };
      }),
    ),
);

describe('a code block between quotes and list items', () => {
  it('loses its fences', () => {
    const kept = betweenBlocks.filter((before) => press('codeBlock', before).text.includes('```'));
    expect(kept).toEqual([]);
  });
});

describe('a code block in list items and quotes with more spaces', () => {
  it('is the same with Windows line ends below an empty marker', () => {
    const wrong = emptyMarkers.filter((before) => {
      const after = withWindowsLineEnds(press('codeBlock', before));
      const { text, start, end } = press('codeBlock', withWindowsLineEnds(before));
      return text !== after.text || start !== after.start || end !== after.end;
    });
    expect(wrong).toEqual([]);
  });

  it('never takes in the words right below it on a second press', () => {
    const wrong = aboveWords.filter((before) => {
      const { text } = press('codeBlock', press('codeBlock', before));
      const code = fencedCode(text);
      return code === null || code.to > text.indexOf('Zed');
    });
    expect(wrong).toEqual([]);
  });
});
