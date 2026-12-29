import type { Range } from './markdownTree.js';
import { firstFrom } from './ranges.js';

/** Part of a text that a press replaces. */
export interface Edit extends Range {
  readonly text: string;
  /** Whether a position right at it stays before the new text. */
  readonly isBehind?: boolean;
}

export type Move = (position: number) => number;

export function edited(text: string, edits: readonly Edit[]): string {
  let result = '';
  let position = 0;
  for (const edit of edits) {
    result += text.slice(position, edit.start) + edit.text;
    position = edit.end;
  }
  return result + text.slice(position);
}

/**
 * Tells where a position goes when the edits take the marks of links away. One inside an edit goes to its end, and one
 * right at the start of an edit stays before it, as a caret beside a link does.
 */
export function moverOver(edits: readonly Edit[]): Move {
  const starts = edits.map(({ start }) => start);
  let shift = 0;
  const shifts = edits.map(({ start, end, text }) => {
    shift += text.length - (end - start);
    return shift;
  });
  return (position) => {
    const count = firstFrom(starts, position);
    const last = edits[count - 1];
    return last === undefined ? position : Math.max(position, last.end) + (shifts[count - 1] ?? 0);
  };
}

/**
 * Tells where a position goes when the edits put lines or indent in. One right at the start of an edit goes behind the new
 * text, to the words that the text stands before, unless the edit says otherwise. That is where it differs from
 * `moverOver`. It does not go through all edits for each position.
 */
export function moverAfter(edits: readonly Edit[]): Move {
  const starts = edits.map(({ start }) => start);
  let shift = 0;
  const shifts = edits.map(({ start, end, text }) => {
    const before = shift;
    shift += text.length - (end - start);
    return { before, after: shift };
  });
  return (position) => {
    let index = firstFrom(starts, position + 1) - 1;
    while (edits[index]?.start === position && edits[index]?.isBehind === true) {
      index -= 1;
    }
    const edit = edits[index];
    const { before, after } = shifts[index] ?? { before: 0, after: 0 };
    return edit !== undefined && position < edit.end
      ? edit.start + before + (edit.isBehind === true ? 0 : edit.text.length)
      : position + after;
  };
}
