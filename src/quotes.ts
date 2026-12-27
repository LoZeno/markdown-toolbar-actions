import type { SyntaxNode } from '@lezer/common';
import { contentTree } from './contentTree.js';
import { startOfLine } from './lines.js';
import type { NamedRange, Range } from './markdownTree.js';
import { widthOf } from './markedLine.js';
import type { TextSelection } from './textSelection.js';

const spacesBefore = /^[^\S\r\n]*/;

/** Markdown counts more spaces than these after a list marker as part of the item's words. */
const widestGap = 4;

const containers = new Set(['Document', 'BulletList', 'OrderedList', 'ListItem', 'Blockquote']);
/** Keeps a text made to need a blank line on every pass from costing the square of its length. */
const mostPasses = 10;

const markers = new Set(['ListMark', 'QuoteMark']);
const listNodes = new Set(['BulletList', 'OrderedList', 'ListItem']);

interface ListItem extends Range {
  readonly markerEnd: number;
}

interface Quote extends Range {
  /** The innermost list item around it. */
  readonly holder: ListItem | undefined;
  /** The blocks right inside it, a list being one block. */
  readonly blocks: readonly NamedRange[];
}

/** The blocks of a text that decide which lines a quote takes in; of each kind, the outer ones come first. */
interface Blocks {
  readonly quotes: readonly Quote[];
  readonly items: readonly ListItem[];
  readonly numberedLists: readonly Range[];
  /** Paragraphs, headings, code blocks and dividers. */
  readonly leaves: readonly Range[];
  /** The leaves whose lines Markdown joins, which can also take in the line below them. */
  readonly paragraphs: readonly Range[];
  /** The quote markers of each line that has some, by where the line starts. */
  readonly quoteMarks: ReadonlyMap<number, readonly number[]>;
  /** Where each quote and list marker of a line ends, by where the line starts. */
  readonly markerEnds: ReadonlyMap<number, readonly number[]>;
}

/** A line after a press, with how much of it stands before its words, and stood there before the press. */
interface WrittenLine {
  readonly written: string;
  readonly head: number;
  readonly oldHead: number;
}

interface LineChange {
  readonly change: (line: Range) => WrittenLine;
  /** What a blank line holds that keeps a line apart from the one above it, both of them in the press or not. */
  readonly separator: (line: Range, areBothChanged: boolean) => string;
  /** Whether a blank line ends the quote above it, and with it every list and code block in that quote. */
  readonly separatesQuotes: boolean;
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
  if (quote === undefined) {
    const change = quotedLine(text, blocks, range, start === end && leaves.length === 0);
    return changedText(selection, blocks, selected, range, change);
  }
  const first = quote.blocks.find((block) => touches(block, range));
  const unquoted = (outdented?: Range) =>
    changedText(selection, blocks, selected, range, unquotedLine(text, blocks, quote, outdented));
  const result = unquoted();
  const isInItemAbove =
    first !== undefined &&
    first.name !== 'CodeBlock' &&
    itemsFromAbove(result.text, blocksOf(result.text), range.start) >
      itemsFromAbove(text, blocks, range.start);
  if (!isInItemAbove) {
    return result;
  }
  return unquoted({ start: Math.max(first.start, range.start), end: first.end });
}

/** How many of the list items that start above a line hold the first words from there on. */
function itemsFromAbove(text: string, { items }: Blocks, lineStart: number): number {
  const words = lineStart + text.slice(lineStart).search(/[^\s>]/);
  return items.filter(({ start, end }) => start < lineStart && words <= end).length;
}

function isPartOfContainer(name: string): boolean {
  return containers.has(name) || markers.has(name);
}

function blocksIn(node: SyntaxNode): readonly NamedRange[] {
  const blocks: NamedRange[] = [];
  for (let child = node.firstChild; child !== null; child = child.nextSibling) {
    if (!markers.has(child.name)) {
      blocks.push({ name: child.name, start: child.from, end: child.to });
    }
  }
  return blocks;
}

/** Where a list or an item ends without the markers of the blank lines below it, which the parser counts as its own. */
function endOfWords(node: SyntaxNode): number {
  let last = node.lastChild;
  while (last?.name === 'QuoteMark') {
    last = last.prevSibling;
  }
  return last !== null && listNodes.has(last.name) ? endOfWords(last) : (last?.to ?? node.to);
}

function blocksOf(text: string): Blocks {
  const quotes: Quote[] = [];
  const openItems: ListItem[] = [];
  const items: ListItem[] = [];
  const numberedLists: Range[] = [];
  const leaves: Range[] = [];
  const paragraphs: Range[] = [];
  const quoteMarks = new Map<number, number[]>();
  const markerEnds = new Map<number, number[]>();
  contentTree(text).tree.iterate({
    enter: ({ name, from, to, node }) => {
      if (markers.has(name)) {
        const lineStart = startOfLine(text, from);
        markerEnds.set(lineStart, [...(markerEnds.get(lineStart) ?? []), to]);
      }
      const range = { start: from, end: listNodes.has(name) ? endOfWords(node) : to };
      if (name === 'Blockquote') {
        quotes.push({ ...range, holder: openItems.at(-1), blocks: blocksIn(node) });
      } else if (name === 'ListItem') {
        const item = { ...range, markerEnd: node.getChild('ListMark')?.to ?? from };
        items.push(item);
        openItems.push(item);
      } else if (name === 'OrderedList') {
        numberedLists.push(range);
      } else if (name === 'QuoteMark') {
        const lineStart = startOfLine(text, from);
        quoteMarks.set(lineStart, [...(quoteMarks.get(lineStart) ?? []), from]);
      } else if (!isPartOfContainer(name) && containers.has(node.parent?.name ?? '')) {
        leaves.push(range);
        if (name === 'Paragraph' || name.startsWith('SetextHeading')) {
          paragraphs.push(range);
        }
      }
    },
    leave: ({ name }) => {
      if (name === 'ListItem') {
        openItems.pop();
      }
    },
  });
  return { quotes, items, numberedLists, leaves, paragraphs, quoteMarks, markerEnds };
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
      quote === undefined
        ? touches(item, lines) && !isAround(text, item, lines)
        : touches(item, lines),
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
  const holder = blocks.items.filter((item) => isAround(text, item, range)).at(-1);
  const column = holder === undefined ? 0 : wordsColumn(text, blocks, holder);
  const siblings = blocks.quotes.filter(
    (quote) => touches(quote, range) && quote.holder === holder,
  );
  const quotedLines = new Set(
    siblings.flatMap((quote) => linesIn(text, quote)).map(({ start }) => start),
  );
  const pad = ' '.repeat(column);
  const change = (line: Range) => {
    const words = text.slice(line.start, line.end);
    if (quotedLines.has(line.start)) {
      return { written: words, head: 0, oldHead: 0 };
    }
    const indent = spacesIn(words);
    const rest = words.slice(indent.length);
    const spaces = ' '.repeat(Math.max(0, widthOf(indent) - column));
    const isBlank = rest.trim() === '' && spaces === '' && !isCaret;
    const head = `${pad}>${isBlank ? '' : ' '}${spaces}`;
    return withHead(
      head,
      indent.length,
      withoutTabs(text, blocks, line, line.start + indent.length),
    );
  };
  return {
    change,
    separator: (_, areBothChanged) => (areBothChanged ? `${pad}>` : ''),
    separatesQuotes: true,
  };
}

/** Takes the marker of a quote away, and from the lines of the outdented block also the spaces its first line has. */
function unquotedLine(text: string, blocks: Blocks, quote: Quote, outdented?: Range): LineChange {
  const depth = blocks.quotes.filter((one) => contains(one, quote)).length;
  const { holder } = quote;
  const outer = blocks.quotes.filter((one) => one !== quote && contains(one, quote)).at(-1);
  const isInOuter = holder !== undefined && (outer === undefined || contains(outer, holder));
  const column = isInOuter ? wordsColumn(text, blocks, holder) : 0;
  const spacesAfter = (mark: number, line: Range) => {
    const markColumn = widthOf(text.slice(line.start, mark + 1));
    return Math.max(0, widthOf(spacesIn(text.slice(mark + 1, line.end)), markColumn) - 1);
  };
  const [firstLine] = outdented === undefined ? [] : linesIn(text, outdented);
  const firstMark = firstLine === undefined ? undefined : marksIn(blocks, firstLine)[depth - 1];
  const extraSpaces =
    firstLine === undefined || firstMark === undefined ? 0 : spacesAfter(firstMark, firstLine);
  const change = (line: Range) => {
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
    const isOutdented = outdented !== undefined && touches(outdented, line);
    const spaces = ' '.repeat(
      Math.max(0, spacesAfter(mark, line) - (isOutdented ? extraSpaces : 0)),
    );
    const isEmpty = rest.trim() === '';
    const kept = isEmpty && (indent === '' || before.trim() === '') ? before.trimEnd() : before;
    const head = kept + spaces;
    const oldHead = words.length - rest.length;
    return withHead(head, oldHead, withoutTabs(text, blocks, line, line.start + oldHead));
  };
  const separator = (line: Range) =>
    text.slice(line.start, afterMark(text, line.start, marksIn(blocks, line)[depth - 2])).trimEnd();
  return { change, separator, separatesQuotes: false };
}

function withHead(head: string, oldHead: number, rest: WrittenLine): WrittenLine {
  return {
    written: head + rest.written,
    head: head.length + rest.head,
    oldHead: oldHead + rest.oldHead,
  };
}

/**
 * The rest of a line, with the tabs after its markers as the spaces they stood for. In another column a tab can have
 * another width, which would move the words of an item away from the lines below that belong to it.
 */
function withoutTabs(text: string, blocks: Blocks, line: Range, start: number): WrittenLine {
  let written = '';
  let position = start;
  for (const markerEnd of blocks.markerEnds.get(line.start) ?? []) {
    const gap = spacesIn(text.slice(markerEnd, line.end));
    if (markerEnd > start && gap.includes('\t')) {
      const width = widthOf(gap, widthOf(text.slice(line.start, markerEnd)));
      written += text.slice(position, markerEnd) + ' '.repeat(width);
      position = markerEnd + gap.length;
    }
  }
  return {
    written: written + text.slice(position, line.end),
    head: written.length,
    oldHead: position - start,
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

interface ChangedLine extends WrittenLine {
  readonly line: Range;
  readonly isChanged: boolean;
}

function changedText(
  selection: TextSelection,
  blocks: Blocks,
  selected: Range,
  range: Range,
  lineChange: LineChange,
): TextSelection {
  const { text } = selection;
  const lines = linesOf(text).map((line): ChangedLine => {
    const isChanged = range.start <= line.start && line.end <= range.end;
    const unchanged = { written: text.slice(line.start, line.end), head: 0, oldHead: 0 };
    return { line, isChanged, ...(isChanged ? lineChange.change(line) : unchanged) };
  });
  const { text: result, starts } = separated(text, blocks, lines, lineChange);
  let { start, end } = selection;
  lines.forEach((changed, index) => {
    const { line, written } = changed;
    const newStart = starts[index] ?? 0;
    if (selection.start !== selection.end) {
      start = line.start === selected.start ? newStart : start;
      end = line.end === selected.end ? newStart + written.length : end;
    } else if (line.start <= selection.start && selection.start <= line.end) {
      start = newStart + caretIn(changed, selection.start - line.start);
      end = start;
    }
  });
  return { text: result, start, end };
}

interface JoinedText {
  readonly text: string;
  /** Where each of the lines starts in it. */
  readonly starts: readonly number[];
}

/**
 * The changed lines as one text, with a blank line above each that Markdown would otherwise join to the one above it. A
 * blank line can change how the lines below it are read, so this repeats until no line joins another.
 */
function separated(
  text: string,
  blocks: Blocks,
  lines: readonly ChangedLine[],
  lineChange: LineChange,
): JoinedText {
  const oldStarts = lines.map(({ line }) => line.start);
  const blocksBefore = blocksAcross(oldStarts, blocks.leaves);
  const heldBefore = heldAcross(oldStarts, blocks);
  const apart = new Set<number>();
  for (let pass = 1; ; pass += 1) {
    const result = joinedText(lines, apart, lineChange);
    const newBlocks = blocksOf(result.text);
    const blocksAfter = blocksAcross(result.starts, newBlocks.paragraphs);
    const heldAfter = heldAcross(result.starts, newBlocks);
    const isMore = (after: readonly number[], before: readonly number[], index: number) =>
      (after[index] ?? 0) > (before[index] ?? 0);
    const joined = [...lines.keys()].filter((index) => {
      const isEdge = lines[index]?.isChanged !== lines[index - 1]?.isChanged;
      const isTakenIn =
        lineChange.separatesQuotes &&
        isEdge &&
        heldAfter.some((after, kind) => isMore(after, heldBefore[kind] ?? [], index));
      return !apart.has(index) && (isTakenIn || isMore(blocksAfter, blocksBefore, index));
    });
    if (joined.length === 0) {
      return result;
    }
    // The lines below the first of a few often only join because it does.
    joined
      .filter((index) => pass > mostPasses || !joined.includes(index - 1))
      .forEach((index) => apart.add(index));
  }
}

function joinedText(
  lines: readonly ChangedLine[],
  apart: ReadonlySet<number>,
  { separator }: LineChange,
): JoinedText {
  const starts: number[] = [];
  let text = '';
  lines.forEach(({ line, written, isChanged }, index) => {
    const above = lines[index - 1];
    if (above !== undefined) {
      text += '\n';
    }
    if (above !== undefined && apart.has(index)) {
      const lineBreak = above.written.endsWith('\r') ? '\r\n' : '\n';
      text += separator(isChanged ? line : above.line, isChanged && above.isChanged) + lineBreak;
    }
    starts.push(text.length);
    text += written;
  });
  return { text, starts };
}

/** For each line, how many of the blocks hold both it and the line above it. */
function blocksAcross(lineStarts: readonly number[], blocks: readonly Range[]): readonly number[] {
  let next = 0;
  let open: readonly Range[] = [];
  return lineStarts.map((lineStart) => {
    const started: Range[] = [];
    for (let block = blocks[next]; block !== undefined && block.start < lineStart;) {
      started.push(block);
      next += 1;
      block = blocks[next];
    }
    open = [...open, ...started].filter(({ end }) => end >= lineStart);
    return open.length;
  });
}

/** The same for each kind of block that can take in a line put in the quote right beside it. */
function heldAcross(
  lineStarts: readonly number[],
  { numberedLists, items, leaves }: Blocks,
): readonly (readonly number[])[] {
  return [numberedLists, items, leaves].map((blocks) => blocksAcross(lineStarts, blocks));
}

function caretIn({ head, oldHead }: ChangedLine, position: number): number {
  if (position >= oldHead) {
    return position - oldHead + head;
  }
  return head > oldHead ? head : Math.min(position, head);
}

function linesIn(text: string, block: Range): readonly Range[] {
  const lines = wholeLines(text, block);
  return linesOf(text.slice(lines.start, lines.end)).map(({ start, end }) => ({
    start: lines.start + start,
    end: lines.start + end,
  }));
}

function linesOf(text: string): readonly Range[] {
  let start = 0;
  return text.split('\n').map((words) => {
    const line = { start, end: start + words.length };
    start = line.end + 1;
    return line;
  });
}

function marksIn({ quoteMarks }: Blocks, line: Range): readonly number[] {
  return quoteMarks.get(line.start) ?? [];
}

function spacesIn(line: string): string {
  return spacesBefore.exec(line)?.[0] ?? '';
}

function wholeLines(text: string, { start, end }: Range): Range {
  return { start: startOfLine(text, start), end: endOfLine(text, end) };
}

/** Whether a block that starts above the lines holds all of them. An empty item ends before the spaces of its line. */
function isAround(text: string, block: Range, lines: Range): boolean {
  return block.start < lines.start && lines.end <= endOfLine(text, block.end);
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
