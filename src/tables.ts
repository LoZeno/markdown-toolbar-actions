import { endOfLine, startOfLine } from './lines.js';
import type { Range } from './markdownTree.js';
import { isBelowHeader } from './tableRows.js';

const markersBefore = /^[ \t>]*/;

/**
 * The table in a paragraph, which is what the parser takes a table for: from a row right above one such as `| --- |` with
 * as many cells, to the end of the paragraph, since the lines above it stay words and all those below it are rows.
 */
export function tableIn(text: string, paragraph: Range): Range | null {
  let start = paragraph.start;
  let above = text.slice(start, endOfLine(text, start));
  while (endOfLine(text, start) < paragraph.end) {
    const next = endOfLine(text, start) + 1;
    const row = text.slice(next, endOfLine(text, next)).replace(markersBefore, '');
    if (isBelowHeader(row, above)) {
      return { start: startOfLine(text, start), end: paragraph.end };
    }
    start = next;
    above = row;
  }
  return null;
}
