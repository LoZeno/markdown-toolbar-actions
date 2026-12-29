import { marksOf, type Range } from './markdownTree.js';
import type { TextSelection } from './textSelection.js';

const markerNames = /^(?:ListMark|QuoteMark|HeaderMark|TaskMarker)$/;

/**
 * Finds where the words of a line start, after its list, quote and heading markers, the box of a task and the spaces
 * around them.
 */
export function wordsFinder(text: string): (lineStart: number) => number {
  const ends = new Map(
    marksOf(text)
      .others.filter(({ name }) => markerNames.test(name))
      .map(({ start, end }) => [start, end]),
  );
  return (lineStart) => {
    let position = afterSpaces(text, lineStart);
    for (let end = ends.get(position); end !== undefined; end = ends.get(position)) {
      position = afterSpaces(text, end);
    }
    return position;
  };
}

/** The first position in a line, from one on, that is no space. */
function afterSpaces(text: string, from: number): number {
  let position = from;
  while (/[^\S\n]/.test(text.charAt(position))) {
    position += 1;
  }
  return position;
}

export function startOfLine(text: string, position: number): number {
  return position === 0 ? 0 : text.lastIndexOf('\n', position - 1) + 1;
}

export function endOfLine(text: string, position: number): number {
  const end = text.indexOf('\n', position);
  return end < 0 ? text.length : end;
}

/** Where the words before a position end; other spaces, such as the full-width one, are words to Markdown. */
export function endOfWordsAbove(text: string, position: number): number {
  let end = position;
  while (end > 0 && ' \t\r\n'.includes(text.charAt(end - 1))) {
    end -= 1;
  }
  return end;
}

/** The lines without their markers, leaving out dividers, code blocks and the underlines of headings. */
export function wordLines(text: string): readonly Range[] {
  const { untouchable } = marksOf(text);
  const startOfWords = wordsFinder(text);
  const lines: Range[] = [];
  let lineStart = 0;
  for (const line of text.split('\n')) {
    const wordsStart = startOfWords(lineStart);
    if (!untouchable.some((block) => block.start <= wordsStart && wordsStart < block.end)) {
      lines.push({ start: wordsStart, end: lineStart + line.length });
    }
    lineStart += line.length + 1;
  }
  return lines;
}

export function lineBreakOf(text: string): string {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

/** The end of a line without the `\r` of a Windows line break. */
export function endOfWords(text: string, position: number): number {
  const end = endOfLine(text, position);
  return text[end - 1] === '\r' ? end - 1 : end;
}

/** Where the selection ends; one that ends right after a line break does not hold the line below it. */
export function lastPosition({ text, start, end }: TextSelection): number {
  return end > start && text[end - 1] === '\n' ? end - 1 : end;
}
