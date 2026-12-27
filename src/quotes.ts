import { contentTree } from './contentTree.js';
import { startOfLine } from './lines.js';
import type { Range } from './markdownTree.js';
import { widthOf } from './markedLine.js';
import type { TextSelection } from './textSelection.js';

const spacesBefore = /^[^\S\r\n]*/;

/** Markdown counts more spaces than these after a list marker as part of the item's words. */
const widestGap = 4;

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
  readonly quoteMarks: readonly number[];
}

/** A line after a press, with how much of it stands before its words, and stood there before the press. */
interface WrittenLine {
  readonly written: string;
  readonly head: number;
  readonly oldHead: number;
}

/**
 * Quotes the selected lines, or takes them out of the innermost quote that holds all of them. Markdown keeps a paragraph
 * in its quote also where a line lacks the marker, so a quote takes in the whole of each paragraph and code block, each
 * list item with all it holds, and each numbered list. Inside a list item the marker goes where the item's words start.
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
  return changedText(selection, selected, range, change);
}

function isPartOfContainer(name: string): boolean {
  return containers.has(name) || markers.has(name);
}

function blocksOf(text: string): Blocks {
  const quotes: Range[] = [];
  const items: ListItem[] = [];
  const numberedLists: Range[] = [];
  const leaves: Range[] = [];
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
      }
    },
  });
  return { quotes, items, numberedLists, leaves, quoteMarks };
}

/** The lines of all blocks that the selected lines touch, inside the quote they leave if there is one. */
function wholeBlocks(text: string, blocks: Blocks, selected: Range, quote?: Range): Range {
  const isInside = (block: Range) => quote === undefined || contains(quote, block);
  const leaves = blocks.leaves.filter(isInside);
  const items = blocks.items.filter(isInside);
  const numberedLists = blocks.numberedLists.filter(isInside);
  const touchedBy = (lines: Range) => {
    const startingItems = items.filter((item) => startsIn(text, item, lines));
    return [
      ...leaves.filter((leaf) => touches(leaf, lines)),
      ...startingItems,
      ...numberedLists.filter((list) => startingItems.some((item) => contains(list, item))),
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

type LineChange = (line: Range) => WrittenLine;

function quotedLine(text: string, blocks: Blocks, range: Range, isCaret: boolean): LineChange {
  const isAround = (item: ListItem) => item.start < range.start && range.end <= item.end;
  const holder = blocks.items.filter(isAround).at(-1);
  const column = holder === undefined ? 0 : wordsColumn(text, blocks, holder);
  const siblings = blocks.quotes.filter((quote) => holderOf(blocks, quote) === holder);
  return (line) => {
    const words = text.slice(line.start, line.end);
    if (siblings.some((quote) => touches(quote, line))) {
      return { written: words, head: 0, oldHead: 0 };
    }
    const indent = spacesIn(words);
    const rest = words.slice(indent.length);
    const spaces = ' '.repeat(Math.max(0, widthOf(indent) - column));
    const isBlank = rest.trim() === '' && spaces === '' && !isCaret;
    const head = `${' '.repeat(column)}>${isBlank ? '' : ' '}${spaces}`;
    return { written: head + rest, head: head.length, oldHead: indent.length };
  };
}

function unquotedLine(text: string, blocks: Blocks, quote: Range): LineChange {
  const depth = blocks.quotes.filter((one) => contains(one, quote)).length;
  const holder = holderOf(blocks, quote);
  const outer = blocks.quotes.filter((one) => one !== quote && contains(one, quote)).at(-1);
  const isInOuter = holder !== undefined && (outer === undefined || contains(outer, holder));
  const column = isInOuter ? wordsColumn(text, blocks, holder) : 0;
  return (line) => {
    const words = text.slice(line.start, line.end);
    const marks = marksIn(blocks, line);
    const mark = marks[depth - 1];
    if (mark === undefined) {
      return { written: words, head: 0, oldHead: 0 };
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
    const isBlank = rest.trim() === '' && indent === '';
    const head = isBlank ? before.trimEnd() : before + spaces;
    return { written: head + rest, head: head.length, oldHead: words.length - rest.length };
  };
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

function changedText(
  { text, start, end }: TextSelection,
  selected: Range,
  range: Range,
  change: LineChange,
): TextSelection {
  const first = Math.min(selected.start, range.start);
  const last = Math.max(selected.end, range.end);
  let result = text.slice(0, first);
  let newStart = start;
  let newEnd = end;
  for (let lineStart = first; lineStart <= last;) {
    const line = { start: lineStart, end: endOfLine(text, lineStart) };
    const isChanged = range.start <= line.start && line.end <= range.end;
    const words = text.slice(line.start, line.end);
    const { written, head, oldHead } = isChanged
      ? change(line)
      : { written: words, head: 0, oldHead: 0 };
    if (start === end && line.start <= start && start <= line.end) {
      const position = start - line.start;
      const isInWords = position >= oldHead;
      const inHead = head > oldHead ? head : Math.min(position, head);
      newStart = result.length + (isInWords ? position - oldHead + head : inHead);
      newEnd = newStart;
    } else if (start !== end) {
      newStart = line.start === selected.start ? result.length : newStart;
      newEnd = line.end === selected.end ? result.length + written.length : newEnd;
    }
    result += written + text.slice(line.end, line.end + 1);
    lineStart = line.end + 1;
  }
  return { text: result + text.slice(last + 1), start: newStart, end: newEnd };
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
