import { contentTree } from './contentTree.js';
import { startOfLine } from './lines.js';
import type { Range } from './markdownTree.js';
import { widthOf } from './markedLine.js';
import type { TextSelection } from './textSelection.js';

const spacesBefore = /^[^\S\r\n]*/;

/** Markdown counts more spaces than these after a list marker as part of the item's words. */
const widestGap = 4;

/** Markdown reads a marker after more spaces than this as words of the line above. */
const widestIndent = 3;

const itemMarker = /^(?:\d{1,9}[.)]|[-*+])(?:\s|$)/;

const containers = new Set(['Document', 'BulletList', 'OrderedList', 'ListItem', 'Blockquote']);
const markers = new Set(['ListMark', 'QuoteMark']);

interface ListItem extends Range {
  readonly markerEnd: number;
}

/** The blocks of a text that decide which lines a quote takes in; of each kind, the outer ones come first. */
interface Blocks {
  readonly quotes: readonly Range[];
  readonly items: readonly ListItem[];
  readonly numberedLists: readonly Range[];
  /** Paragraphs, headings, code blocks and dividers. */
  readonly leaves: readonly Range[];
  /** The leaves whose lines Markdown joins, which can also take in the line below them. */
  readonly paragraphs: readonly Range[];
  readonly quoteMarks: readonly number[];
}

/** A line after a press, with how much of it stands before its words, and stood there before the press. */
interface WrittenLine {
  readonly written: string;
  readonly head: number;
  readonly oldHead: number;
  readonly startsItem?: boolean;
}

interface LineChange {
  readonly change: (line: Range) => WrittenLine;
  /** What a blank line holds that keeps a line apart from the one above it, both of them in the press or not. */
  readonly separator: (line: Range, areBothChanged: boolean) => string;
}

/**
 * Quotes the selected lines, or takes them out of the innermost quote that holds all of them. Markdown keeps a paragraph
 * in its quote also where a line lacks the marker, so a quote takes in the whole of each paragraph and code block, each
 * list item with all it holds, and each numbered list. A line that leaves a quote takes every item around it along. Inside
 * a list item the marker goes where the item's words start.
 */
export function toggleQuote(selection: TextSelection): TextSelection {
  const { text, start, end } = selection;
  const blocks = blocksOf(text);
  const endsAfterLine = end > start && text[end - 1] === '\n';
  const selected = wholeLines(text, { start, end: endsAfterLine ? end - 1 : end });
  const leaves = blocks.leaves.filter((leaf) => touches(leaf, selected));
  const isLeft = (one: Range) =>
    leaves.length === 0 ? touches(one, selected) : leaves.every((leaf) => contains(one, leaf));
  const quote = blocks.quotes.filter(isLeft).at(-1);
  const range = wholeBlocks(text, blocks, selected, quote);
  const change =
    quote === undefined
      ? quotedLine(text, blocks, range, start === end && leaves.length === 0)
      : unquotedLine(text, blocks, quote);
  return changedText(selection, blocks, selected, range, change);
}

function isPartOfContainer(name: string): boolean {
  return containers.has(name) || markers.has(name);
}

function blocksOf(text: string): Blocks {
  const quotes: Range[] = [];
  const items: ListItem[] = [];
  const numberedLists: Range[] = [];
  const leaves: Range[] = [];
  const paragraphs: Range[] = [];
  const quoteMarks: number[] = [];
  contentTree(text).tree.iterate({
    enter: ({ name, from, to, node }) => {
      const range = { start: from, end: to };
      if (name === 'Blockquote') {
        quotes.push(range);
      } else if (name === 'ListItem') {
        items.push({ ...range, markerEnd: node.getChild('ListMark')?.to ?? from });
      } else if (name === 'OrderedList') {
        numberedLists.push(range);
      } else if (name === 'QuoteMark') {
        quoteMarks.push(from);
      } else if (!isPartOfContainer(name) && containers.has(node.parent?.name ?? '')) {
        leaves.push(range);
        if (name === 'Paragraph' || name.startsWith('SetextHeading')) {
          paragraphs.push(range);
        }
      }
    },
  });
  return { quotes, items, numberedLists, leaves, paragraphs, quoteMarks };
}

/** The lines of all blocks that the selected lines touch, inside the quote they leave if there is one. */
function wholeBlocks(text: string, blocks: Blocks, selected: Range, quote?: Range): Range {
  const isInside = (block: Range) => quote === undefined || contains(quote, block);
  const leaves = blocks.leaves.filter(isInside);
  const items = blocks.items.filter(isInside);
  const numberedLists = blocks.numberedLists.filter(isInside);
  const touchedBy = (lines: Range) => {
    // Without the item that holds it, a line that leaves the quote would be code or words of the line above.
    const wholeItems = items.filter((item) =>
      quote === undefined ? startsIn(text, item, lines) : touches(item, lines),
    );
    return [
      ...leaves.filter((leaf) => touches(leaf, lines)),
      ...wholeItems,
      ...numberedLists.filter((list) => wholeItems.some((item) => contains(list, item))),
    ];
  };
  let range = selected;
  let touched = touchedBy(range);
  while (touched.length > 0) {
    const wider = wholeLines(text, {
      start: Math.min(...touched.map(({ start }) => start)),
      end: Math.max(...touched.map(({ end }) => end)),
    });
    if (wider.start === range.start && wider.end === range.end) {
      break;
    }
    range = wider;
    touched = touchedBy(range);
  }
  return range;
}

function quotedLine(text: string, blocks: Blocks, range: Range, isCaret: boolean): LineChange {
  const isAround = (item: ListItem) => item.start < range.start && range.end <= item.end;
  const holder = blocks.items.filter(isAround).at(-1);
  const column = holder === undefined ? 0 : wordsColumn(text, blocks, holder);
  const siblings = blocks.quotes.filter((quote) => holderOf(blocks, quote) === holder);
  const pad = ' '.repeat(column);
  const change = (line: Range) => {
    const words = text.slice(line.start, line.end);
    if (siblings.some((quote) => touches(quote, line))) {
      return { written: words, head: 0, oldHead: 0 };
    }
    const indent = spacesIn(words);
    const rest = words.slice(indent.length);
    const spaces = ' '.repeat(Math.max(0, widthOf(indent) - column));
    const isBlank = rest.trim() === '' && spaces === '' && !isCaret;
    const head = `${pad}>${isBlank ? '' : ' '}${spaces}`;
    return { written: head + rest, head: head.length, oldHead: indent.length };
  };
  return { change, separator: (_, areBothChanged) => (areBothChanged ? `${pad}>` : '') };
}

function unquotedLine(text: string, blocks: Blocks, quote: Range): LineChange {
  const depth = blocks.quotes.filter((one) => contains(one, quote)).length;
  const holder = holderOf(blocks, quote);
  const outer = blocks.quotes.filter((one) => one !== quote && contains(one, quote)).at(-1);
  const isInOuter = holder !== undefined && (outer === undefined || contains(outer, holder));
  const column = isInOuter ? wordsColumn(text, blocks, holder) : 0;
  const itemStarts = itemsBelowQuotedWords(text, blocks, quote, depth);
  const change = (line: Range) => {
    const words = text.slice(line.start, line.end);
    const marks = marksIn(blocks, line);
    const mark = marks[depth - 1];
    if (mark === undefined) {
      return { written: words, head: 0, oldHead: 0, startsItem: itemStarts.has(line.start) };
    }
    const outerEnd = afterMark(text, line.start, marks[depth - 2]);
    const between = text.slice(outerEnd, mark);
    const before =
      text.slice(line.start, outerEnd) + (between.trim() === '' ? ' '.repeat(column) : between);
    const after = text.slice(mark + 1, line.end);
    const indent = spacesIn(after);
    const rest = after.slice(indent.length);
    const markColumn = widthOf(text.slice(line.start, mark + 1));
    const spaces = ' '.repeat(Math.max(0, widthOf(indent, markColumn) - 1));
    const isEmpty = rest.trim() === '';
    const kept = isEmpty && (indent === '' || before.trim() === '') ? before.trimEnd() : before;
    const head = kept + spaces;
    return { written: head + rest, head: head.length, oldHead: words.length - rest.length };
  };
  const separator = (line: Range) =>
    text.slice(line.start, afterMark(text, line.start, marksIn(blocks, line)[depth - 2])).trimEnd();
  return { change, separator };
}

/**
 * Where a line without the marker of the quote starts a list item. The parser reads such a line as words of the quoted
 * paragraph above it when its number is not 1, but CommonMark starts a list there.
 */
function itemsBelowQuotedWords(
  text: string,
  blocks: Blocks,
  quote: Range,
  depth: number,
): ReadonlySet<number> {
  const lines = linesOf(text).filter((line) => touches(quote, line));
  const startsItem = (line: Range) => {
    const marks = marksIn(blocks, line);
    const words = text.slice(afterMark(text, line.start, marks[depth - 2]), line.end);
    const isInOuterQuote = marks.length === depth - 1;
    const indent = spacesIn(words);
    return (
      isInOuterQuote &&
      widthOf(indent) <= widestIndent &&
      itemMarker.test(words.slice(indent.length))
    );
  };
  return new Set(
    blocks.paragraphs
      .filter((paragraph) => contains(quote, paragraph))
      .map((paragraph) => lines.find((line) => touches(paragraph, line) && startsItem(line)))
      .flatMap((line) => (line === undefined ? [] : [line.start])),
  );
}

/** Where the words of a list item start, counted from the end of the markers of the quotes around the item. */
function wordsColumn(text: string, blocks: Blocks, item: ListItem): number {
  const lineStart = startOfLine(text, item.start);
  const depth = blocks.quotes.filter((quote) => contains(quote, item)).length;
  const line = { start: lineStart, end: endOfLine(text, item.start) };
  const outerEnd = afterMark(text, lineStart, marksIn(blocks, line)[depth - 1]);
  const markerColumn = widthOf(text.slice(lineStart, item.markerEnd));
  const words = text.slice(item.markerEnd, line.end);
  const gap = widthOf(spacesIn(words), markerColumn);
  const isOneSpace = words.trim() === '' || gap > widestGap;
  return markerColumn + (isOneSpace ? 1 : gap) - widthOf(text.slice(lineStart, outerEnd));
}

/** The position after a quote marker and the space that belongs to it, or the start of the line without one. */
function afterMark(text: string, lineStart: number, mark: number | undefined): number {
  if (mark === undefined) {
    return lineStart;
  }
  return text[mark + 1] === ' ' ? mark + 2 : mark + 1;
}

interface ChangedLine extends WrittenLine {
  readonly line: Range;
  readonly isChanged: boolean;
}

function changedText(
  selection: TextSelection,
  blocks: Blocks,
  selected: Range,
  range: Range,
  { change, separator }: LineChange,
): TextSelection {
  const { text } = selection;
  const lines = linesOf(text).map((line): ChangedLine => {
    const isChanged = range.start <= line.start && line.end <= range.end;
    const unchanged = { written: text.slice(line.start, line.end), head: 0, oldHead: 0 };
    return { line, isChanged, ...(isChanged ? change(line) : unchanged) };
  });
  const joined = newlyJoined(text, blocks, lines);
  let result = '';
  let { start, end } = selection;
  lines.forEach((changed, index) => {
    const { line, written, isChanged, startsItem = false } = changed;
    const above = lines[index - 1];
    if (above !== undefined) {
      const lineBreak = above.written.endsWith('\r') ? '\r\n' : '\n';
      const areBothChanged = isChanged && above.isChanged;
      const separating = isChanged ? line : above.line;
      result +=
        joined.has(index) || startsItem
          ? `\n${separator(separating, areBothChanged)}${lineBreak}`
          : '\n';
    }
    if (selection.start !== selection.end) {
      start = line.start === selected.start ? result.length : start;
      end = line.end === selected.end ? result.length + written.length : end;
    } else if (line.start <= selection.start && selection.start <= line.end) {
      start = result.length + caretIn(changed, selection.start - line.start);
      end = start;
    }
    result += written;
  });
  return { text: result, start, end };
}

/** The lines, by their number, that the change would make part of the paragraph above them. */
function newlyJoined(
  text: string,
  { leaves }: Blocks,
  lines: readonly ChangedLine[],
): ReadonlySet<number> {
  const result = lines.map(({ written }) => written).join('\n');
  const before = joinedLines(text, leaves);
  const after = joinedLines(result, blocksOf(result).paragraphs);
  return new Set([...after].filter((line) => !before.has(line)));
}

/** The lines, by their number, that are in the same block as the line above them. */
function joinedLines(text: string, blocks: readonly Range[]): ReadonlySet<number> {
  const joined = new Set<number>();
  let block = 0;
  linesOf(text).forEach((line, index) => {
    while ((blocks[block]?.end ?? Infinity) < line.start) {
      block += 1;
    }
    if ((blocks[block]?.start ?? Infinity) < line.start) {
      joined.add(index);
    }
  });
  return joined;
}

function caretIn({ head, oldHead }: ChangedLine, position: number): number {
  if (position >= oldHead) {
    return position - oldHead + head;
  }
  return head > oldHead ? head : Math.min(position, head);
}

function linesOf(text: string): readonly Range[] {
  let start = 0;
  return text.split('\n').map((words) => {
    const line = { start, end: start + words.length };
    start = line.end + 1;
    return line;
  });
}

function holderOf({ items }: Blocks, block: Range): ListItem | undefined {
  return items.filter((item) => contains(item, block)).at(-1);
}

function marksIn({ quoteMarks }: Blocks, line: Range): readonly number[] {
  return quoteMarks.filter((mark) => line.start <= mark && mark < line.end);
}

function spacesIn(line: string): string {
  return spacesBefore.exec(line)?.[0] ?? '';
}

function wholeLines(text: string, { start, end }: Range): Range {
  return { start: startOfLine(text, start), end: endOfLine(text, end) };
}

function startsIn(text: string, block: Range, lines: Range): boolean {
  const lineStart = startOfLine(text, block.start);
  return lines.start <= lineStart && lineStart <= lines.end;
}

function touches(block: Range, lines: Range): boolean {
  return block.start <= lines.end && lines.start <= block.end;
}

function contains(outer: Range, inner: Range): boolean {
  return outer.start <= inner.start && inner.end <= outer.end;
}

function endOfLine(text: string, position: number): number {
  const end = text.indexOf('\n', position);
  return end < 0 ? text.length : end;
}
