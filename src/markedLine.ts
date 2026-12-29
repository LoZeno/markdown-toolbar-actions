import type { Range } from './markdownTree.js';

const quoteMarker = /^[^\S\r\n]*> ?/;
const spacesBefore = /^[^\S\r\n]*/;

/** The list and heading markers at the start of a line; a number after another marker is text. */
const markersOfLine = /^(?:(?:[-*+]|#{1,6}|\d{1,9}[.)]) (?:(?:[-*+]|#{1,6}) )*)?/;

const endsInListMarker = /[-*+.)] $/;

/**
 * The box of a task, which counts as a part of the list marker before it. So do all the spaces behind it: without the box
 * they could make code of the words.
 */
const boxAfterMarker = /^ {0,3}\[[ xX]\](?:[ \t]+|(?=\r?$))/;

/** A list marker with the box of a task after it. */
const taskMarker = /^([^\s#]+ {1,4})\[[ xX]\](?:[ \t]+|$)/;

const markersAfterMarker = /^(?: {0,3}(?:[-*+]|\d{1,9}[.)]) )*(?: {0,3}#{1,6} )?/;

/** Markdown counts more spaces than these after a list marker as part of the item's words. */
const widestGap = 4;

/** A line of a text as its quote markers, the spaces after them, its list and heading markers and its words. */
export interface MarkedLine extends Range {
  readonly quotes: readonly string[];
  readonly indent: string;
  readonly markers: string;
  readonly words: string;
}

export function markedLine(text: string, { start, end }: Range): MarkedLine {
  const quotes: string[] = [];
  let rest = text.slice(start, end);
  for (let quote = quoteMarker.exec(rest); quote !== null; quote = quoteMarker.exec(rest)) {
    quotes.push(quote[0]);
    rest = rest.slice(quote[0].length);
  }
  const indent = spacesBefore.exec(rest)?.[0] ?? '';
  const marked = rest.slice(indent.length);
  const listed = markersOfLine.exec(marked)?.[0] ?? '';
  const box = endsInListMarker.test(listed)
    ? boxAfterMarker.exec(marked.slice(listed.length))
    : null;
  const markers = listed + (box?.[0] ?? '');
  return { start, end, quotes, indent, markers, words: marked.slice(markers.length) };
}

/**
 * The line with everything among its markers that a box before its words would turn into text: a number after another
 * marker, as in `- 1. Zed`, and a box that starts the words, as in `[x] Zed`.
 */
export function withAllMarkers(line: MarkedLine): MarkedLine {
  const isInItem = endsInListMarker.test(line.markers);
  const more = isInItem ? (markersAfterMarker.exec(line.words)?.[0] ?? '') : '';
  const box = boxAfterMarker.exec(line.words.slice(more.length))?.[0] ?? '';
  const added = more + box;
  return { ...line, markers: line.markers + added, words: line.words.slice(added.length) };
}

/** Whether a list item starts with a quote, as in `- > Zed`, which a box before it would turn into text. */
export function startsWithQuote({ markers, words }: MarkedLine): boolean {
  return endsInListMarker.test(markers) && quoteMarker.test(words);
}

/** The marker of a task, with the box as it is in the markers of a line that is a task already. */
export function taskMarkerOf(markers: string): string {
  return `- [${/\[([xX])\]/.exec(markers)?.[1] ?? ' '}] `;
}

/**
 * The same text for every bullet and for every number, so `* ` counts as the `- ` of the bulleted list button, and for
 * every task.
 */
export function markerKind(markers: string): string {
  if (taskMarker.test(markers)) {
    return taskMarkerOf('');
  }
  return firstMarker(markers)
    .replace(/^\d+[.)]/, '1.')
    .replace(/^[*+]/, '-');
}

export function firstMarker(markers: string): string {
  return taskMarker.exec(markers)?.[0] ?? markers.slice(0, markers.indexOf(' ') + 1);
}

/**
 * The width of a list marker with the spaces after it, which is how far the lines it holds are indented. The box of a
 * task counts as words.
 */
export function markerWidth(marker: string, words: string): number {
  const beforeBox = taskMarker.exec(marker)?.[1];
  if (beforeBox !== undefined) {
    return beforeBox.length;
  }
  const more = words.length - words.replace(/^ +/, '').length;
  return marker.length + (more < widestGap ? more : 0);
}

/** For each list marker at the start of a line, how far the lines that its item holds are indented. */
export function listMarkerWidths({ markers, words }: MarkedLine): readonly number[] {
  const listed = /^[^#[]*/.exec(markers)?.[0] ?? '';
  const ends = [...listed.matchAll(/ (?! )/g)].map(({ index }) => index + 1);
  return listed === markers && ends.length > 0
    ? [...ends.slice(0, -1), markerWidth(listed, words)]
    : ends;
}

/** How far a line is indented inside a number of its quotes. */
export function columnIn(line: MarkedLine, depth: number): number {
  const before = widthOf(line.quotes.slice(0, depth).join(''));
  return widthOf(spacesIn(line, depth), before);
}

/** The line's quote markers and indent, with the spaces inside a number of its quotes as wide as asked. */
export function indentedTo(line: MarkedLine, depth: number, column: number): MarkedLine {
  const spaces = spacesIn(line, depth);
  if (columnIn(line, depth) === column) {
    return line;
  }
  const widened = ' '.repeat(column);
  const quote = line.quotes[depth];
  if (quote === undefined) {
    return { ...line, indent: widened };
  }
  const quotes = [...line.quotes];
  quotes[depth] = widened + quote.slice(spaces.length);
  return { ...line, quotes };
}

function spacesIn({ quotes, indent }: MarkedLine, depth: number): string {
  return spacesBefore.exec(quotes[depth] ?? indent)?.[0] ?? '';
}

/** How wide a part of a line is; Markdown reads a tab as the spaces up to the next multiple of four in the line. */
export function widthOf(part: string, before = 0): number {
  let column = before;
  for (const character of part) {
    column += character === '\t' ? 4 - (column % 4) : 1;
  }
  return column - before;
}
