import { describe, expect, it, vi } from 'vitest';
import { contentParser } from '../src/contentParser.js';
import { contentTree } from '../src/contentTree.js';
import { buttons, press, readEmphasis, type Button } from '../src/index.js';

describe('press', () => {
  it('keeps a selection past the end inside the text', () => {
    expect(press('bold', { text: 'Vex', start: 0, end: 99 })).toEqual({
      text: '**Vex**',
      start: 2,
      end: 5,
    });
  });

  it('keeps a selection before the start inside the text', () => {
    expect(press('italic', { text: 'Vex', start: -4, end: 3 }).text).toBe('*Vex*');
  });

  it('refuses a button it does not know', () => {
    expect(() => press('underline' as Button, { text: 'Vex', start: 0, end: 3 })).toThrow(
      RangeError,
    );
  });

  it('adds and removes both styles one by one on an empty line', () => {
    const empty = { text: '', start: 0, end: 0 };
    const bold = press('bold', empty);
    const both = press('italic', bold);
    const italic = press('bold', both);

    expect([bold, both, italic, press('italic', italic)]).toEqual([
      { text: '****', start: 2, end: 2 },
      { text: '******', start: 3, end: 3 },
      { text: '**', start: 1, end: 1 },
      empty,
    ]);
  });

  it('adds bold and strikethrough on an empty line and removes them, the inner one first', () => {
    const empty = { text: '', start: 0, end: 0 };
    const bold = press('bold', empty);
    const both = press('strikethrough', bold);

    expect([both, press('strikethrough', both), press('bold', bold)]).toEqual([
      { text: '**~~~~**', start: 4, end: 4 },
      bold,
      empty,
    ]);
  });

  it('lists the toolbar buttons', () => {
    expect(buttons).toEqual([
      'bold',
      'italic',
      'heading',
      'heading1',
      'heading2',
      'heading3',
      'heading4',
      'heading5',
      'heading6',
      'bulletedList',
      'numberedList',
      'blockquote',
      'inlineCode',
      'divider',
      'link',
      'image',
      'strikethrough',
      'taskList',
      'codeBlock',
    ]);
  });
});

describe('readEmphasis', () => {
  it('reads each phrase, outer ones first, with the letters a reader sees in it', () => {
    expect(readEmphasis('***me*** and *[Zed](https://x.invalid)* `**no**`')).toEqual([
      { bold: false, letters: 'me' },
      { bold: true, letters: 'me' },
      { bold: false, letters: 'Zed' },
    ]);
  });
});

describe('readEmphasis below empty tildes', () => {
  it('finds no phrases, as Markdown shows a code block there', () => {
    expect(readEmphasis('~~~~\n\n**Zed**')).toEqual([]);
  });
});

describe('readEmphasis on struck words', () => {
  it('reads the bold in them and leaves the strikethrough out', () => {
    expect(readEmphasis('~~Zed **pays**~~')).toEqual([{ bold: true, letters: 'pays' }]);
  });
});

describe('the trees of the texts read', () => {
  it('are forgotten when a press ends', () => {
    const read = contentTree('Zed');
    press('link', { text: 'Zed', start: 0, end: 3 });

    expect(contentTree('Zed')).not.toBe(read);
  });

  it('are not kept when the emphasis is read', () => {
    readEmphasis('Vex pays');
    const parse = vi.spyOn(contentParser, 'parse');
    parse.mockClear();
    contentTree('Vex pays');

    expect(parse).toHaveBeenCalled();
  });
});
