import { endOfLine, startOfLine } from './lines.js';
import type { Range } from './markdownTree.js';

const markersBefore = /^[ \t>]*/;
const delimiter = /^:?-+:?$/;

/**
 * The table in a paragraph, which is what the parser takes a table for: from a row right above one such as `| --- |` with
 * as many cells, to the end of the paragraph, since the lines above it stay words and all those below it are rows.
 */
export function tableIn(text: string, paragraph: Range): Range | null {
  let start = paragraph.start;
  let above = cellsIn(text.slice(start, endOfLine(text, start)));
  while (endOfLine(text, start) < paragraph.end) {
    const next = endOfLine(text, start) + 1;
    const cells = cellsIn(text.slice(next, endOfLine(text, next)).replace(markersBefore, ''));
    if (cells.length === above.length && cells.every((cell) => delimiter.test(cell))) {
      return { start: startOfLine(text, start), end: paragraph.end };
    }
    start = next;
    above = cells;
  }
  return null;
}

/** The words between the pipes of a row, without the empty ends outside its first and last pipe. */
function cellsIn(row: string): readonly string[] {
  const cells = row
    .replaceAll(/\\./g, '..')
    .split('|')
    .map((cell) => cell.trim());
  const from = cells.length > 1 && cells[0] === '' ? 1 : 0;
  const to = cells.length > 1 && cells.at(-1) === '' ? -1 : cells.length;
  return cells.slice(from, to);
}
