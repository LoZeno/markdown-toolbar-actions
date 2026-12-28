import type { SyntaxNode } from '@lezer/common';
import { contentTree } from './contentTree.js';
import { endOfLine, startOfLine } from './lines.js';
import type { Range } from './markdownTree.js';
import type { TextSelection } from './textSelection.js';

const blank = /^[ \t\r]*$/;
const containers = new Set(['Document', 'BulletList', 'OrderedList', 'ListItem', 'Blockquote']);
const markers = new Set(['ListMark', 'QuoteMark']);

interface Divider extends Range {
  /** Whether a quote or a list item holds it. */
  readonly isHeld: boolean;
}

interface Blocks {
  /** The blocks that no other block holds, such as whole lists, without the blank lines at their end. */
  readonly outermost: readonly Range[];
  readonly dividers: readonly Divider[];
  /** The kind and the words of each paragraph, heading and code block, and of each line with an address. */
  readonly others: readonly string[];
}

/**
 * Takes away the dividers on the selected lines. Without any, puts one below the block that the selection ends in, or on
 * the blank line it ends on. The caret then goes below the new divider, where a second press takes it away again.
 */
export function toggleDivider(selection: TextSelection): TextSelection {
  const { text } = selection;
  const before = blocksOf(text);
  const pressed = dividersAt(selection, before.dividers);
  const result =
    pressed.length > 0 ? withoutDividers(selection, pressed) : withDivider(selection, before);
  // Text right beside a divider can become a heading or code with it or without it.
  return JSON.stringify(blocksOf(result.text).others) === JSON.stringify(before.others)
    ? result
    : selection;
}

function blocksOf(text: string): Blocks {
  const outermost: Range[] = [];
  const dividers: Divider[] = [];
  const others: string[] = [];
  contentTree(text).tree.iterate({
    enter: ({ name, from, to, node }) => {
      if (isOutermost(node)) {
        outermost.push({ start: from, end: from + text.slice(from, to).trimEnd().length });
      }
      if (name === 'HorizontalRule') {
        dividers.push({ start: from, end: to, isHeld: !isOutermost(node) });
      } else if (!containers.has(name) && !markers.has(name)) {
        others.push(`${name} ${text.slice(from, to).trim()}`);
      }
      return containers.has(name);
    },
  });
  return { outermost, dividers, others };
}

function isOutermost(node: SyntaxNode): boolean {
  return node.parent?.name === 'Document';
}

/** The dividers on the selected lines, or the one right above a blank line with the caret. */
function dividersAt(selection: TextSelection, dividers: readonly Divider[]): readonly Divider[] {
  const { text, start } = selection;
  const lines = { start: startOfLine(text, start), end: endOfLine(text, lastPosition(selection)) };
  const onLines = dividers.filter((one) => one.start <= lines.end && lines.start <= one.end);
  if (onLines.length > 0 || !blank.test(text.slice(lines.start, lines.end))) {
    return onLines;
  }
  return dividers.filter((one) => !one.isHeld && endOfLine(text, one.start) === lines.start - 1);
}

/** Where the selection ends; one that ends right after a line break does not hold the line below it. */
function lastPosition({ text, start, end }: TextSelection): number {
  return end > start && text[end - 1] === '\n' ? end - 1 : end;
}

function withDivider(selection: TextSelection, { outermost }: Blocks): TextSelection {
  const { text } = selection;
  const lineBreak = text.includes('\r\n') ? '\r\n' : '\n';
  const last = lastPosition(selection);
  const line = { start: startOfLine(text, last), end: endOfWords(text, last) };
  const block = outermost.find(({ start, end }) => start <= line.end && line.start <= end);
  const replaced =
    block === undefined
      ? line
      : { start: endOfWords(text, block.end), end: endOfWords(text, block.end) };
  const above = block === undefined && isBlankAbove(text, line.start) ? '' : lineBreak;
  const added = `${above}${block === undefined ? '' : lineBreak}---`;
  const below = isBlankBelow(text, replaced.end) ? '' : lineBreak;
  const written = text.slice(0, replaced.start) + added + below + text.slice(replaced.end);
  const caret = written.indexOf('\n', replaced.start + added.length) + 1;
  return { text: written, start: caret, end: caret };
}

function withoutDividers(selection: TextSelection, pressed: readonly Divider[]): TextSelection {
  const { text } = selection;
  const removed = pressed.map((divider) => removedWith(text, divider));
  let written = '';
  let position = 0;
  for (const { start, end } of removed) {
    written += text.slice(position, start);
    position = end;
  }
  written += text.slice(position);
  const moved = (from: number) =>
    removed.reduce((to, { start, end }) => to - Math.max(0, Math.min(from, end) - start), from);
  const start = moved(selection.start);
  const end = moved(selection.end);
  if (start !== end) {
    return { text: written, start, end };
  }
  const caret = onBlankLine(written, start);
  return { text: written, start: caret, end: caret };
}

/** What goes with a divider, so that one blank line stays between the blocks above and below it. */
function removedWith(text: string, { start, end, isHeld }: Divider): Range {
  const lineStart = startOfLine(text, start);
  const lineEnd = endOfLine(text, end);
  if (isHeld) {
    return { start, end: endOfWords(text, end) };
  }
  const isBetweenWords = !isBlankAbove(text, lineStart) && !isBlankBelow(text, lineEnd);
  if (isBetweenWords) {
    return { start: lineStart, end: endOfWords(text, end) };
  }
  const isBlankTwice =
    lineStart > 0 && isBlankAbove(text, lineStart) && isBlankBelow(text, lineEnd);
  return { start: lineStart, end: (isBlankTwice ? endOfLine(text, lineEnd + 1) : lineEnd) + 1 };
}

/** The caret, or the blank line above it when the words below a divider have come up to it. */
function onBlankLine(text: string, caret: number): number {
  const line = startOfLine(text, caret);
  const isOnWords = !blank.test(text.slice(line, endOfLine(text, caret)));
  return caret === line && isOnWords ? startOfLine(text, line - 1) : caret;
}

/** Whether the line above one is blank, or there is none. */
function isBlankAbove(text: string, lineStart: number): boolean {
  return lineStart === 0 || blank.test(text.slice(startOfLine(text, lineStart - 1), lineStart - 1));
}

/** Whether there is a line below one, and it is blank. */
function isBlankBelow(text: string, position: number): boolean {
  const lineEnd = endOfLine(text, position);
  return lineEnd < text.length && blank.test(text.slice(lineEnd + 1, endOfLine(text, lineEnd + 1)));
}

/** The end of a line without the `\r` of a Windows line break. */
function endOfWords(text: string, position: number): number {
  const end = endOfLine(text, position);
  return text[end - 1] === '\r' ? end - 1 : end;
}
