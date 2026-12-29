import { noticeTildesAround } from './contentTree.js';
import { toggleCodeBlock } from './codeBlock.js';
import { toggleDivider } from './divider.js';
import { wrap } from './emphasis.js';
import { toggleInlineCode } from './inlineCode.js';
import { prefixLines } from './linePrefixes.js';
import { toggleImage, toggleLink } from './link.js';
import { forgetMarks } from './markdownTree.js';
import { taskMarkerOf } from './markedLine.js';
import { toggleQuote } from './quotes.js';
import type { TextSelection } from './textSelection.js';

/** The buttons of the formatting toolbar. */
export const buttons = [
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
] as const;

export type Button = (typeof buttons)[number];

const actions: Readonly<Record<Button, (selection: TextSelection) => TextSelection>> = {
  bold: (selection) => wrap(selection, '**'),
  italic: (selection) => wrap(selection, '*'),
  heading: headingOf(2),
  heading1: headingOf(1),
  heading2: headingOf(2),
  heading3: headingOf(3),
  heading4: headingOf(4),
  heading5: headingOf(5),
  heading6: headingOf(6),
  bulletedList: (selection) => prefixLines(selection, () => '- '),
  numberedList: (selection) => prefixLines(selection, (position) => `${position}. `),
  blockquote: toggleQuote,
  inlineCode: toggleInlineCode,
  divider: toggleDivider,
  link: toggleLink,
  image: toggleImage,
  strikethrough: (selection) => wrap(selection, '~~'),
  taskList: (selection) => prefixLines(selection, (_, markers) => taskMarkerOf(markers)),
  codeBlock: toggleCodeBlock,
};

/**
 * Presses a toolbar button on a text and its selection, and returns the new text and the selection to show. The
 * selection may be given backwards or past the end of the text; the result always has `start <= end`.
 */
export function press(button: Button, { text, start, end }: TextSelection): TextSelection {
  const action = actions[button];
  if (action === undefined) {
    throw new RangeError(`Unknown toolbar button: ${String(button)}`);
  }
  const from = clamp(Math.min(start, end), text.length);
  const to = clamp(Math.max(start, end), text.length);
  noticeTildesAround(text, from, to);
  try {
    return action({ text, start: from, end: to });
  } finally {
    forgetMarks();
  }
}

function headingOf(level: number): (selection: TextSelection) => TextSelection {
  const marker = `${'#'.repeat(level)} `;
  return (selection) => prefixLines(selection, () => marker);
}

function clamp(position: number, length: number): number {
  return Math.min(Math.max(position, 0), length);
}
