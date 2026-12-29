import { describe, expect, it, vi } from 'vitest';
import { contentParser } from '../src/contentParser.js';
import { press } from '../src/index.js';

const hundredTimes = (lines: readonly string[]) =>
  Array.from({ length: 100 }, () => lines)
    .flat()
    .join('\n\n');

describe('italic on hundreds of lines', () => {
  it('marks every line but those that cannot be marked, and takes the marks away again', () => {
    // Marks around the words with `2*50` would pair with its asterisk.
    const text = hundredTimes([
      'Zed pays now.',
      'The **dock** opens at 9.',
      'See [the map](https://x.invalid/a).',
      'Pay 2*50 credits.',
    ]);

    const once = press('italic', { text, start: 0, end: text.length });

    expect(once.text).toBe(
      hundredTimes([
        '*Zed pays now.*',
        '*The **dock** opens at 9.*',
        '*See [the map](https://x.invalid/a).*',
        'Pay 2*50 credits.',
      ]),
    );
    expect(press('italic', once).text).toBe(text);
  });
});

describe('bold on a long paragraph with thousands of escaped backticks', () => {
  it.each(['a \\``b ', 'a \\```b` '])(
    'takes about as long for each as on a short text: %s',
    (words) => {
      // Copying or searching the whole paragraph for each takes seconds here, against well under one.
      const text = words.repeat(16_000);
      const started = Date.now();

      press('bold', { text, start: 0, end: 1 });

      expect(Date.now() - started).toBeLessThan(5000);
    },
  );
});

describe('bold in empty tildes above a hundred thousand empty lines', () => {
  it('does not search the lines after each of them for the end of a code block', () => {
    const text = `~~~~${'\n'.repeat(100_000)}Zed`;
    const started = Date.now();

    press('bold', { text, start: 2, end: 2 });

    expect(Date.now() - started).toBeLessThan(5000);
  });
});

describe('inline code on hundreds of lines', () => {
  const text = hundredTimes(['npm ci', 'npm **test**', 'Read [docs][d].']);
  const all = { text: `${text}\n\n[d]: https://x.invalid`, start: 0, end: text.length };

  it('marks every line but the last link, without which the line with the address is text', () => {
    const marked = hundredTimes(['`npm ci`', '`npm **test**`', '`Read [docs][d].`']);

    expect(press('inlineCode', all).text).toBe(
      `${marked.slice(0, -'`Read [docs][d].`'.length)}Read [docs][d].\n\n[d]: https://x.invalid`,
    );
  });

  it('gives the text back on the second press', () => {
    expect(press('inlineCode', press('inlineCode', all)).text).toBe(all.text);
  });

  it('reads the text only a few times', () => {
    const parse = vi.spyOn(contentParser, 'parse');
    parse.mockClear();

    press('inlineCode', all);

    expect(parse.mock.calls.length).toBeLessThan(40);
  });
});

describe('inline code on hundreds of lines that change together', { timeout: 30_000 }, () => {
  const lines = (line: (index: number) => string) =>
    Array.from({ length: 400 }, (_, index) => line(index)).join('\n');
  const links = lines((index) => `See [docs][d${index}] now.`);
  const addresses = lines((index) => `[d${index}]: https://x.invalid/${index}`);

  it.each([
    ['code that would become one list', lines(() => '`- a`'), ''],
    ['code that would become one quote', lines(() => '`> a`'), ''],
    ['code that would become code blocks', lines(() => '`` ```x ``'), ''],
  ])('reads the text only a few times: %s', (_, selected, rest) => {
    const parse = vi.spyOn(contentParser, 'parse');
    parse.mockClear();

    press('inlineCode', { text: selected + rest, start: 0, end: selected.length });

    expect(parse.mock.calls.length).toBeLessThan(600);
  });

  it('reads the text at most 20 times for links that each have an address', () => {
    const parse = vi.spyOn(contentParser, 'parse');
    parse.mockClear();

    press('inlineCode', { text: `${links}\n\n${addresses}`, start: 0, end: links.length });

    expect(parse.mock.calls.length).toBeLessThan(21);
  });

  it('marks every ordinary line between links that each have an address', () => {
    const mixed = lines((index) => (index % 3 === 0 ? `See [docs][d${index}] now.` : 'npm ci'));

    const { text } = press('inlineCode', {
      text: `${mixed}\n\n${addresses}`,
      start: 0,
      end: mixed.length,
    });

    expect(text.split('`npm ci`')).toHaveLength(267);
  });

  it('takes the backticks from every ordinary line between links that would hide an address', () => {
    const mixed = lines((index) => (index % 3 === 0 ? `\`[docs][d${index}]\`` : '`npm`'));

    const { text } = press('inlineCode', {
      text: `${mixed}\n\n${addresses}`,
      start: 0,
      end: mixed.length,
    });

    expect(text).not.toContain('`npm`');
  });

  it.each([
    ['headings', '`# `'],
    ['rules', '`---`'],
  ])('finds the code that would become %s among other code at once', (_, wrong) => {
    const paragraphs = Array.from({ length: 400 }, (_line, index) =>
      index % 20 === 0 ? wrong : '`npm`',
    ).join('\n\n');
    const parse = vi.spyOn(contentParser, 'parse');
    parse.mockClear();

    press('inlineCode', { text: paragraphs, start: 0, end: paragraphs.length });

    expect(parse.mock.calls.length).toBeLessThan(21);
  });

  it('takes the backticks from every list marker that starts no list', () => {
    const paragraphs = Array.from({ length: 60 }, (_, index) =>
      index % 2 === 0 ? '`- a`' : '`npm`',
    );
    const text = [...paragraphs, '`# `'].join('\n\n');

    const pressed = press('inlineCode', { text, start: 0, end: text.length });

    expect(pressed.text.match(/^- a$/gm)).toHaveLength(30);
  });

  it('reads the text only a few times when thousands of lines fail one after the other', () => {
    const selected = Array.from({ length: 1500 }, () => '`[x`').join('\n');
    const parse = vi.spyOn(contentParser, 'parse');
    parse.mockClear();

    press('inlineCode', {
      text: `${selected}](https://x.invalid)`,
      start: 0,
      end: selected.length,
    });

    expect(parse.mock.calls.length).toBeLessThan(400);
  });

  it('takes the backticks from the lines beside those that would become a list', () => {
    const text = `${lines(() => '`npm`')}\n${lines(() => '`- a`')}`;

    expect(press('inlineCode', { text, start: 0, end: text.length }).text).toBe(
      `${lines(() => 'npm')}\n${lines(() => '`- a`')}`,
    );
  });
});

describe('bold on 500 lines with some loose marks', { timeout: 30_000 }, () => {
  it('marks more than 200 of the 450 ordinary lines', () => {
    const loose = (index: number) => (index % 20 === 0 ? '**c ``' : '2*3 [x');
    const text = Array.from({ length: 500 }, (_, index) =>
      index % 10 === 0 ? loose(index) : 'Some ordinary words',
    ).join('\n');

    const { text: marked } = press('bold', { text, start: 0, end: text.length });

    expect(marked.split('**Some ordinary words').length - 1).toBeGreaterThan(200);
  });
});

describe('a few failing lines above a long text', () => {
  const below = `\n\n${'Words of a paragraph that is not selected.\n\n'.repeat(2500)}`;

  it.each([
    ['inlineCode', '`[x`\n'.repeat(150), '](https://x.invalid)'],
    ['bold', '2*3\n**c ``\n'.repeat(75), ''],
  ] as const)(
    'reads the text only a few times: %s',
    { timeout: 30_000 },
    (button, selected, end) => {
      const parse = vi.spyOn(contentParser, 'parse');
      parse.mockClear();

      press(button, { text: selected.trimEnd() + end + below, start: 0, end: selected.length - 1 });

      expect(parse.mock.calls.length).toBeLessThan(250);
    },
  );
});

describe('inline code on a line with more escaped characters than a function takes arguments', () => {
  it('makes the line code', { timeout: 20_000 }, () => {
    const text = '\\*'.repeat(130_000);

    expect(press('inlineCode', { text, start: 0, end: text.length }).text).toBe(`\`${text}\``);
  });
});

describe('bold on a short text where many lines cannot be marked', () => {
  it('still marks the last line', () => {
    const text = `${'2*3\n**c ``\n'.repeat(22)}Read this`;

    expect(press('bold', { text, start: 0, end: text.length }).text).toMatch(
      /\n\*\*Read this\*\*$/,
    );
  });
});

describe('bold on a long list that ends in an item with no words', () => {
  const list = (item: string) => Array.from({ length: 500 }, () => item).join('\n');
  const text = `${list('- Kira Nerys, first officer')}\n-`;

  it('marks the other items', () => {
    const { text: marked } = press('bold', { text, start: 0, end: text.length });

    expect(marked).toBe(`${list('- **Kira Nerys, first officer**')}\n-`);
  });

  it('reads the text only a few times', () => {
    const parse = vi.spyOn(contentParser, 'parse');

    press('bold', { text, start: 0, end: text.length });

    expect(parse.mock.calls.length).toBeLessThan(12);
  });
});

describe('bold at a caret after bold italic words', () => {
  it('reads the whole of a long text only a few times', () => {
    const text = `${hundredTimes(['Zed pays **Vex** now.'])}\n\n***Zed*** ***pays***`;
    const parse = vi.spyOn(contentParser, 'parse');
    parse.mockClear();

    press('bold', { text, start: text.length, end: text.length });

    const long = parse.mock.calls.filter(([read]) => String(read).length >= text.length);
    expect(long.length).toBeLessThan(4);
  });

  it('reads each text only once', () => {
    const text = '***Zed*** ***pays***';
    const parse = vi.spyOn(contentParser, 'parse');
    parse.mockClear();

    press('bold', { text, start: text.length, end: text.length });

    const texts = parse.mock.calls.map(([read]) => read);
    expect(texts).toHaveLength(new Set(texts).size);
  });
});

describe('quote on thousands of quoted lines', () => {
  it('takes about as long for each line as on a short text', () => {
    // Searching all markers for each line takes over ten seconds here, against well under one.
    const text = '> words here\n>\n'.repeat(8000);
    const started = Date.now();

    press('blockquote', { text, start: 0, end: text.length });

    expect(Date.now() - started).toBeLessThan(5000);
  });
});

describe('divider on a text with thousands of dividers', () => {
  it('takes them all away', { timeout: 30_000 }, () => {
    const text = 'Zed\n\n---\n\n'.repeat(10_000);

    const result = press('divider', { text, start: 0, end: text.length });

    expect(result.text).toBe('Zed\n\n'.repeat(10_000));
  });
});

// A list item is two nodes deep, a list and its item, so half as many are as deep as the quotes.
const nested = [
  { marker: '>', depth: 15_000 },
  { marker: '- ', depth: 7500 },
];

describe('divider in thousands of quotes or list items inside each other', () => {
  it.each(nested)('goes below them: $marker', { timeout: 30_000 }, ({ marker, depth }) => {
    const text = `${marker.repeat(depth)}Zed`;

    const result = press('divider', { text, start: text.length, end: text.length });

    expect(result.text).toBe(`${text}\n\n---\n`);
  });
});

describe('divider on a long text where one of many dividers has to stay', () => {
  it('takes the others away', { timeout: 30_000 }, () => {
    const others = 'Zed\n\n---\n\n'.repeat(2000);
    const text = `${others}- Zed\n\n---\n\n    npm\n\n${others}`;

    const result = press('divider', { text, start: 0, end: text.length });

    expect(result.text.match(/^---$/gm)).toHaveLength(1);
  });
});

describe('quote on more blocks than a function takes arguments', () => {
  it('quotes them all', { timeout: 20_000 }, () => {
    const text = '- a\n'.repeat(65_000);

    const result = press('blockquote', { text, start: 0, end: text.length });

    expect(result.text).toBe('> - a\n'.repeat(65_000));
  });
});

describe('link on a text with thousands of links', () => {
  it('takes them all away', { timeout: 30_000 }, () => {
    const text = '[Zed](a.md)\n\n'.repeat(10_000);

    const result = press('link', { text, start: 0, end: text.length });

    expect(result.text).toBe('Zed\n\n'.repeat(10_000));
  });

  it('takes the others away when one has to stay', { timeout: 30_000 }, () => {
    const others = '[Zed](a.md)\n\n'.repeat(2000);
    const text = `${others}[- Vex](b.md)\n\n${others}`;

    const result = press('link', { text, start: 0, end: text.length });

    expect(result.text.match(/\]\(/g)).toHaveLength(1);
  });
});

describe('link in thousands of quotes or list items inside each other', () => {
  it.each(nested)('goes after their markers: $marker', { timeout: 30_000 }, ({ marker, depth }) => {
    const text = marker.repeat(depth);

    const result = press('link', { text: `${text}Zed`, start: text.length, end: text.length + 3 });

    expect(result.text).toBe(`${text}[Zed](url)`);
  });
});

describe('link on a text with thousands of links that have to stay', () => {
  it('leaves them soon', () => {
    // Trying them apart from each other takes over twenty seconds here, against well under one.
    const text = Array.from({ length: 10_000 }, (_, n) => `[${n + 1}. Zed](#c)`).join('\n');
    const started = Date.now();

    press('link', { text, start: 0, end: text.length });

    expect(Date.now() - started).toBeLessThan(5000);
  });

  it('still takes the ones between them away', { timeout: 30_000 }, () => {
    const text = '[- Zed](a.md)\n\n[Vex](b.md) pays\n\n'.repeat(1000);

    const result = press('link', { text, start: 0, end: text.length });

    expect(result.text).toBe('[- Zed](a.md)\n\nVex pays\n\n'.repeat(1000));
  });

  it('keeps the last use of each address', { timeout: 30_000 }, () => {
    const uses = Array.from({ length: 1000 }, (_, n) => `[Zed][${n}] [Vex][${n}]\n\n`).join('');
    const lines = Array.from({ length: 1000 }, (_, n) => `[${n}]: a.md\n`).join('');

    const result = press('link', { text: uses + lines, start: 0, end: uses.length });

    expect(result.text).toBe(uses.replaceAll(/\[Zed\]\[\d+\]/g, 'Zed') + lines);
  });
});

describe('image on a text with thousands of pictures', () => {
  it('takes them all away', { timeout: 30_000 }, () => {
    const text = '![Zed](a.png)\n\n'.repeat(10_000);

    const result = press('image', { text, start: 0, end: text.length });

    expect(result.text).toBe('Zed\n\n'.repeat(10_000));
  });

  it('still takes the ones between those that have to stay away', { timeout: 30_000 }, () => {
    const text = '![- Zed](a.png)\n\n![Vex](b.png) pays\n\n'.repeat(1000);

    const result = press('image', { text, start: 0, end: text.length });

    expect(result.text).toBe('![- Zed](a.png)\n\nVex pays\n\n'.repeat(1000));
  });
});

describe('strikethrough on a text with thousands of struck words', () => {
  it('strikes the words beside them too', { timeout: 30_000 }, () => {
    const text = '~~Zed~~ pays\n\n'.repeat(5000);

    const result = press('strikethrough', { text, start: 0, end: text.length });

    expect(result.text).toBe('~~Zed pays~~\n\n'.repeat(5000));
  });
});

describe('image in thousands of quotes or list items inside each other', () => {
  it.each(nested)('goes after their markers: $marker', { timeout: 30_000 }, ({ marker, depth }) => {
    const text = marker.repeat(depth);

    const result = press('image', { text: `${text}Zed`, start: text.length, end: text.length + 3 });

    expect(result.text).toBe(`${text}![Zed](url)`);
  });
});

describe('code block on thousands of blocks with fences', () => {
  it('takes all their fences away', { timeout: 30_000 }, () => {
    const text = '```\nnpm ci\n```\n\n'.repeat(5000);

    const result = press('codeBlock', { text, start: 0, end: text.length });

    expect(result.text).toBe('npm ci\n\n'.repeat(5000));
  });

  it('takes the others away when one has to stay', { timeout: 30_000 }, () => {
    const others = '```\nnpm ci\n```\n\n'.repeat(1000);
    const text = `${others}\`\`\`\n~~~\n\`\`\`\n\n${others}Zed`;

    const result = press('codeBlock', { text, start: 0, end: text.length - 4 });

    expect(result.text.match(/^```$/gm)).toHaveLength(2);
  });
});

describe('code block in thousands of quotes or list items inside each other', () => {
  it.each(nested)('comes back out: $marker', { timeout: 30_000 }, ({ marker, depth }) => {
    const text = `${marker.repeat(depth)}Zed`;
    const once = press('codeBlock', { text, start: text.length, end: text.length });

    expect(press('codeBlock', once).text).toBe(text);
  });
});

describe('code block in a long paragraph with bold words over each line break', () => {
  it('takes in the whole paragraph soon', () => {
    // Searching all of the phrases for each line takes over ten seconds here, against well under one.
    const text = '**a\nb** c '.repeat(8000).trimEnd();
    const started = Date.now();

    press('codeBlock', { text, start: 40_000, end: 40_000 });

    expect(Date.now() - started).toBeLessThan(5000);
  });
});
