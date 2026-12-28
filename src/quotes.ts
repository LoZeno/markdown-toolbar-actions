import type { SyntaxNode } from '@lezer/common';
import { contentTree } from './contentTree.js';
import { startOfLine } from './lines.js';
import type { NamedRange, Range } from './markdownTree.js';
import { widthOf } from './markedLine.js';
import type { TextSelection } from './textSelection.js';

const beforeWords = /^(?:[ \t>]|(?:[-*+]|\d{1,9}[.)])(?=[ \t]))*/;
/** Only spaces and tabs are indent to Markdown; others, such as the full-width space, belong to the words. */
const spacesBefore = /^[ \t]*/;
const blank = /^[ \t\r]*$/;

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
  readonly codeBlocks: readonly Range[];
  /** The lines that give the address of a link or picture. */
  readonly addresses: readonly Range[];
  /** The leaves whose lines Markdown joins, which can also take in the line below them. */
  readonly paragraphs: readonly Range[];
  /** The quote markers of each line that has some, by where the line starts. */
  readonly quoteMarks: ReadonlyMap<number, readonly number[]>;
}

/** A line after a press, with how much of it stands before its words, and stood there before the press. */
interface WrittenLine {
  readonly written: string;
  readonly head: number;
  readonly oldHead: number;
}

/**
 * A text with the tabs before the words of each line as the spaces they stand for: a line that moves would otherwise
 * give them another width, and the parser misreads one right after a quote marker. Tabs that belong to code stay.
 */
interface SpacedText {
  readonly text: string;
  readonly blocks: Blocks;
  /** Each line with how much of it was rewritten, and how much of the original line that was. */
  readonly lines: readonly WrittenLine[];
}

interface WrittenChange extends WrittenLine {
  /** The line as the parser should read it, when that is not as it is written. */
  readonly read?: string;
}

interface LineChange {
  /** The line after the press, or nothing when the press leaves it as it is. */
  readonly change: (line: Range) => WrittenChange | undefined;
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
  const { start, end } = selection;
  const spaced = spacedText(selection.text);
  const { text, blocks } = spaced;
  const endsAfterLine = end > start && selection.text[end - 1] === '\n';
  const selected = wholeLines(text, {
    start: spacedPosition(selection.text, spaced, start),
    end: spacedPosition(selection.text, spaced, endsAfterLine ? end - 1 : end),
  });
  const leaves = blocks.leaves.filter((leaf) => touches(leaf, selected));
  const innermostAround = (lines: Range) =>
    blocks.quotes
      .filter((quote) =>
        leaves.length === 0
          ? quote.start <= endOfLine(text, lines.start) && startOfLine(text, lines.end) <= quote.end
          : leaves.every((leaf) => contains(quote, leaf)),
      )
      .at(-1);
  const quote = innermostAround(withoutBlankEnds(text, selected));
  if (quote !== undefined) {
    return unquotedText(selection, spaced, selected, quote);
  }
  const quoted = quotedText(selection, spaced, selected, start === end && leaves.length === 0);
  if (quoted.text !== selection.text) {
    return quoted;
  }
  // Empty quotes beside the items that the press before this one quoted can keep one quote from holding every line.
  const items = blocks.items.filter((item) => touches(item, selected));
  const quoteOfItems = blocks.quotes
    .filter((one) => items.every((item) => contains(one, item)))
    .at(-1);
  return leaves.length > 0 || quoteOfItems === undefined
    ? quoted
    : unquotedText(selection, spaced, selected, quoteOfItems);
}

function quotedText(
  selection: TextSelection,
  spaced: SpacedText,
  selected: Range,
  isCaret: boolean,
): TextSelection {
  const { text, blocks } = spaced;
  const range = wholeBlocks(text, blocks, selected);
  const extended = isCaret ? { ...spaced, blocks: withLineInItem(text, blocks, range) } : spaced;
  const change = quotedLine(text, extended.blocks, range, isCaret);
  return changedText(selection, extended, selected, range, change);
}

function unquotedText(
  selection: TextSelection,
  spaced: SpacedText,
  selected: Range,
  quote: Quote,
): TextSelection {
  const { text, blocks } = spaced;
  const range = wholeBlocks(text, blocks, selected, quote);
  const first = quote.blocks.find((block) => touches(block, range));
  const unquoted = (outdented?: Range) =>
    changedText(selection, spaced, selected, range, unquotedLine(text, blocks, quote, outdented));
  if (first === undefined || first.name === 'CodeBlock') {
    return unquoted();
  }
  const outdented = { start: Math.max(first.start, range.start), end: first.end };
  if (isRightAfterMarker(text, quote, first)) {
    return unquoted(outdented);
  }
  const result = unquoted();
  const after = spacedText(result.text);
  const isInItemAbove =
    itemsFromAbove(after.text, after.blocks, range.start) >
    itemsFromAbove(text, blocks, range.start);
  return isInItemAbove ? unquoted(outdented) : result;
}

/** Whether a block starts on the line of the list marker before its quote, where its spaces would widen the item. */
function isRightAfterMarker(text: string, { holder }: Quote, block: Range): boolean {
  return holder !== undefined && startOfLine(text, holder.start) === startOfLine(text, block.start);
}

/** How many of the list items that start above a line hold the first words from there on. */
function itemsFromAbove(text: string, { items }: Blocks, lineStart: number): number {
  const words = lineStart + text.slice(lineStart).search(/[^ \t\r\n>]/);
  return items.filter(({ start, end }) => start < lineStart && words <= end).length;
}

function spacedText(original: string): SpacedText {
  const originalLines = original.split('\n');
  const plainLines = originalLines.map((line) => spacedLine(line));
  const plain = textOf(plainLines);
  const blocks = blocksOf(plain);
  if (plain === original) {
    return { text: plain, blocks, lines: plainLines };
  }
  const columns = codeColumns(plain, blocks);
  const lines = originalLines.map((line, index) => spacedLine(line, columns.get(index)));
  const text = textOf(lines);
  return { text, blocks: text === plain ? blocks : blocksOf(text), lines };
}

function textOf(lines: readonly WrittenLine[]): string {
  return lines.map(({ written }) => written).join('\n');
}

/** Writes the tabs before the words of a line, and before a column, as spaces. */
function spacedLine(line: string, column = Infinity): WrittenLine {
  const wordsStart = beforeWords.exec(line)?.[0].length ?? 0;
  let head = '';
  let oldHead = 0;
  while (oldHead < wordsStart && head.length < column) {
    const character = line.charAt(oldHead);
    head += character === '\t' ? ' '.repeat(widthOf(character, head.length)) : character;
    oldHead += 1;
  }
  return { written: head + line.slice(oldHead), head: head.length, oldHead };
}

/** Where the code starts on each line of a code block, by the number of the line. */
function codeColumns(text: string, blocks: Blocks): ReadonlyMap<number, number> {
  const lineNumbers = new Map(linesOf(text).map(({ start }, index) => [start, index]));
  const columns = new Map<number, number>();
  for (const code of blocks.codeBlocks) {
    const depth = blocks.quotes.filter((quote) => contains(quote, code)).length;
    const [firstLine, ...moreLines] = linesIn(text, code);
    if (firstLine === undefined) {
      continue;
    }
    const outerEnd = (line: Range) => afterMark(text, line.start, marksIn(blocks, line)[depth - 1]);
    const indent = code.start - outerEnd(firstLine);
    columns.set(lineNumbers.get(firstLine.start) ?? 0, code.start - firstLine.start);
    for (const line of moreLines) {
      const start = outerEnd(line);
      const spaces = spacesIn(text.slice(start, line.end)).length;
      columns.set(lineNumbers.get(line.start) ?? 0, start - line.start + Math.min(indent, spaces));
    }
  }
  return columns;
}

function spacedPosition(original: string, spaced: SpacedText, position: number): number {
  const above = original.slice(0, position).split('\n');
  const words = above.at(-1) ?? '';
  const line = linesOf(spaced.text)[above.length - 1];
  return (line?.start ?? 0) + spacedColumn(words, spaced.lines[above.length - 1]);
}

/** Where the end of the first part of a line is in the spaced line. */
function spacedColumn(part: string, line: WrittenLine | undefined): number {
  if (line === undefined || part.length < line.oldHead) {
    return widthOf(part);
  }
  return part.length - line.oldHead + line.head;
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
  const codeBlocks: Range[] = [];
  const addresses: Range[] = [];
  contentTree(text).tree.iterate({
    enter: ({ name, from, to, node }) => {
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
        if (name === 'FencedCode' || name === 'CodeBlock') {
          codeBlocks.push(range);
        } else if (name === 'LinkReference') {
          addresses.push(range);
        }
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
  return { quotes, items, numberedLists, leaves, codeBlocks, addresses, paragraphs, quoteMarks };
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
      start: touched.reduce((least, { start }) => Math.min(least, start), Infinity),
      end: touched.reduce((most, { end }) => Math.max(most, end), 0),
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
  const isEmptyLine = isCaret && blank.test(text.slice(range.start, range.end));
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
      return undefined;
    }
    const indent = spacesIn(words);
    const rest = words.slice(indent.length);
    const spaces = indent.slice(column);
    const isBlank = blank.test(rest) && spaces === '' && !isCaret;
    const head = `${pad}>${isBlank ? '' : ' '}${spaces}`;
    // Once the writer types here, the words can join the lines around them.
    const read = isEmptyLine ? `${head}words` : head + rest;
    return { written: head + rest, read, head: head.length, oldHead: indent.length };
  };
  return {
    change,
    separator: (_, areBothChanged) => (areBothChanged ? `${pad}>` : ''),
    separatesQuotes: true,
  };
}

/**
 * Takes the marker of a quote away, and from the lines of the outdented block also the spaces that its first line has. In
 * a list, that is the first line of each item.
 */
function unquotedLine(text: string, blocks: Blocks, quote: Quote, outdented?: Range): LineChange {
  const depth = blocks.quotes.filter((one) => contains(one, quote)).length;
  const { holder } = quote;
  const outer = blocks.quotes.filter((one) => one !== quote && contains(one, quote)).at(-1);
  const isInOuter = holder !== undefined && (outer === undefined || contains(outer, holder));
  const column = isInOuter ? wordsColumn(text, blocks, holder) : 0;
  const spacesAfter = (mark: number, line: Range) =>
    spacesIn(text.slice(mark + 1, line.end)).slice(1);
  const extraSpaces = new Map<number, number>();
  const outdent = (block: Range) => {
    const lines = linesIn(text, block);
    const [firstLine] = lines;
    const mark = firstLine === undefined ? undefined : marksIn(blocks, firstLine)[depth - 1];
    if (firstLine !== undefined && mark !== undefined) {
      const spaces = spacesAfter(mark, firstLine).length;
      lines.forEach(({ start }) => extraSpaces.set(start, spaces));
    }
  };
  if (outdented !== undefined) {
    outdent(outdented);
    const isInside = (item: Range) => contains(quote, item) && touches(item, outdented);
    outermost(blocks.items.filter(isInside)).forEach(outdent);
  }
  const change = (line: Range) => {
    const words = text.slice(line.start, line.end);
    const marks = marksIn(blocks, line);
    const mark = marks[depth - 1];
    if (mark === undefined) {
      return undefined;
    }
    const outerMark = marks[depth - 2];
    const outerEnd = afterMark(text, line.start, outerMark);
    const between = text.slice(outerEnd, mark);
    const after = text.slice(mark + 1, line.end);
    const indent = spacesIn(after);
    const rest = after.slice(indent.length);
    const spaces = spacesAfter(mark, line).slice(extraSpaces.get(line.start) ?? 0);
    const isEmpty = blank.test(rest);
    // The space in `>> a` leaves with the inner marker, and the outer one would then take a space of the indent.
    const lacksSpace = outerMark !== undefined && text[outerMark + 1] !== ' ' && !isEmpty;
    const before =
      text.slice(line.start, outerEnd) +
      (lacksSpace ? ' ' : '') +
      (between.trim() === '' ? ' '.repeat(column) : between);
    const kept = isEmpty && (indent === '' || before.trim() === '') ? before.trimEnd() : before;
    const head = kept + spaces;
    return { written: head + rest, head: head.length, oldHead: words.length - rest.length };
  };
  // A list marker on the line would start another item.
  const separator = (line: Range) =>
    text
      .slice(line.start, afterMark(text, line.start, marksIn(blocks, line)[depth - 2]))
      .replaceAll(/[^>]/g, ' ')
      .trimEnd();
  return { change, separator, separatesQuotes: false };
}

/** Of blocks in the order of the text, those that no other one holds. */
function outermost(blocks: readonly Range[]): readonly Range[] {
  let end = -1;
  return blocks.filter((block) => {
    const isOutermost = block.start > end;
    end = Math.max(end, block.end);
    return isOutermost;
  });
}

/** Where the words of a list item start, counted from the end of the markers of the quotes around the item. */
function wordsColumn(text: string, blocks: Blocks, item: ListItem): number {
  const lineStart = startOfLine(text, item.start);
  const depth = blocks.quotes.filter((quote) => contains(quote, item)).length;
  const line = { start: lineStart, end: endOfLine(text, item.start) };
  const outerEnd = afterMark(text, lineStart, marksIn(blocks, line)[depth - 1]);
  const markerColumn = item.markerEnd - lineStart;
  const words = text.slice(item.markerEnd, line.end);
  const gap = spacesIn(words).length;
  const isOneSpace = blank.test(words) || gap > widestGap;
  return markerColumn + (isOneSpace ? 1 : gap) - (outerEnd - lineStart);
}

/** The position after a quote marker and the space that belongs to it, or the start of the line without one. */
function afterMark(text: string, lineStart: number, mark: number | undefined): number {
  if (mark === undefined) {
    return lineStart;
  }
  return text[mark + 1] === ' ' ? mark + 2 : mark + 1;
}

const unmoved = { head: 0, oldHead: 0 };

interface ChangedLine extends WrittenLine {
  readonly line: Range;
  readonly isChanged: boolean;
  /** The line as the parser should read it, where one that stays as it is can still have tabs. */
  readonly read: string;
}

function changedText(
  selection: TextSelection,
  spaced: SpacedText,
  selected: Range,
  range: Range,
  lineChange: LineChange,
): TextSelection {
  const originalLines = linesOf(selection.text);
  const lines = linesOf(spaced.text).map((line, index): ChangedLine => {
    const isChanged = range.start <= line.start && line.end <= range.end;
    const change = isChanged ? lineChange.change(line) : undefined;
    if (change !== undefined) {
      return { line, isChanged, read: change.written, ...change };
    }
    const original = originalLines[index] ?? line;
    return {
      line,
      isChanged,
      read: spaced.text.slice(line.start, line.end),
      written: selection.text.slice(original.start, original.end),
      ...unmoved,
    };
  });
  // An empty quote must stay apart from the lines around it both before and after the writer types in it.
  const asWritten = lines.map((line) => (line.head > 0 ? { ...line, read: line.written } : line));
  const typedApart = linesToSeparate(spaced, lines, lineChange);
  const apart = lines.some(({ read }, index) => read !== asWritten[index]?.read)
    ? linesToSeparate(spaced, asWritten, lineChange, typedApart)
    : typedApart;
  const { text: result, starts } = joinedText(lines, apart, lineChange, 'written');
  let { start, end } = selection;
  lines.forEach((changed, index) => {
    const { line, written } = changed;
    const original = originalLines[index] ?? line;
    const newStart = starts[index] ?? 0;
    if (selection.start !== selection.end) {
      start = line.start === selected.start ? newStart : start;
      end = line.end === selected.end ? newStart + written.length : end;
    } else if (original.start <= selection.start && selection.start <= original.end) {
      const part = selection.text.slice(original.start, selection.start);
      const isMoved = changed.head !== 0 || changed.oldHead !== 0;
      const position = isMoved ? spacedColumn(part, spaced.lines[index]) : part.length;
      start = newStart + caretIn(changed, position);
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
 * The changed lines that need a blank line above them, since Markdown would otherwise join them to the one above. A
 * blank line can change how the lines below it are read, so this repeats until no line joins another.
 */
function linesToSeparate(
  { blocks }: SpacedText,
  lines: readonly ChangedLine[],
  lineChange: LineChange,
  alreadyApart: ReadonlySet<number> = new Set(),
): ReadonlySet<number> {
  const oldStarts = lines.map(({ line }) => line.start);
  const blocksBefore = blocksAcross(oldStarts, blocks.leaves);
  const heldBefore = heldAcross(oldStarts, blocks);
  const quotedTogether = blocksAcross(oldStarts, blocks.quotes);
  const apart = new Set(alreadyApart);
  for (let pass = 1; ; pass += 1) {
    const result = joinedText(lines, apart, lineChange, 'read');
    const newBlocks = blocksOf(result.text);
    const blocksAfter = blocksAcross(result.starts, newBlocks.paragraphs);
    const heldAfter = heldAcross(result.starts, newBlocks);
    const isMore = (after: readonly number[], before: readonly number[], index: number) =>
      (after[index] ?? 0) > (before[index] ?? 0);
    const notApart = [...lines.keys()].filter((index) => !apart.has(index));
    const takenIn = notApart.filter(
      (index) =>
        lineChange.separatesQuotes &&
        quotedTogether[index] === 0 &&
        lines[index]?.isChanged !== lines[index - 1]?.isChanged &&
        (heldAfter.some((after, kind) => isMore(after, heldBefore[kind] ?? [], index)) ||
          (lines[index - 1]?.isChanged === true &&
            goesOnFromAddress(result.text, newBlocks, result.starts[index] ?? 0))),
    );
    const joinsItemOfAddress = (index: number) => {
      const above = lines[index - 1];
      return (
        !lineChange.separatesQuotes &&
        lines[index]?.isChanged === true &&
        above?.isChanged === false &&
        blocks.items.some((item) => touches(item, above.line)) &&
        goesOnFromAddress(result.text, newBlocks, result.starts[index] ?? 0)
      );
    };
    const joined = notApart.filter(
      (index) => isMore(blocksAfter, blocksBefore, index) || joinsItemOfAddress(index),
    );
    if (takenIn.length === 0 && joined.length === 0) {
      return apart;
    }
    // Other lines often only join because the first in their paragraph does, or because the quote took one in.
    const firstJoined =
      pass > mostPasses ? joined : firstInEach(newBlocks.paragraphs, joined, result.starts);
    const added = takenIn.length > 0 ? takenIn : firstJoined;
    added.forEach((index) => apart.add(index));
  }
}

/**
 * Whether a line has words right below an address: they stay in its quote or list item, though the parser puts them
 * outside. A line that starts an item or a quote of its own does not.
 */
function goesOnFromAddress(text: string, blocks: Blocks, lineStart: number): boolean {
  const line = wholeLines(text, { start: lineStart, end: lineStart });
  const above = wholeLines(text, { start: lineStart - 1, end: lineStart - 1 });
  return (
    blocks.addresses.some((address) => touches(address, above)) &&
    blocks.paragraphs.some((paragraph) => touches(paragraph, line)) &&
    ![...blocks.items, ...blocks.quotes].some(({ start }) => contains(line, { start, end: start }))
  );
}

/** Of the lines given by their numbers, the first in each paragraph and those in none. */
function firstInEach(
  paragraphs: readonly Range[],
  lineNumbers: readonly number[],
  lineStarts: readonly number[],
): readonly number[] {
  let next = 0;
  let last: Range | undefined;
  return lineNumbers.filter((lineNumber) => {
    const lineStart = lineStarts[lineNumber] ?? 0;
    while ((paragraphs[next]?.end ?? Infinity) < lineStart) {
      next += 1;
    }
    const paragraph = paragraphs[next];
    const holder = paragraph !== undefined && paragraph.start < lineStart ? paragraph : undefined;
    const isFirst = holder === undefined || holder !== last;
    last = holder;
    return isFirst;
  });
}

function joinedText(
  lines: readonly ChangedLine[],
  apart: ReadonlySet<number>,
  { separator }: LineChange,
  version: 'read' | 'written',
): JoinedText {
  const starts: number[] = [];
  let text = '';
  lines.forEach((changed, index) => {
    const { line, isChanged } = changed;
    const above = lines[index - 1];
    if (above !== undefined) {
      text += '\n';
    }
    if (above !== undefined && apart.has(index)) {
      const lineBreak = above.written.endsWith('\r') ? '\r\n' : '\n';
      text += separator(isChanged ? line : above.line, isChanged && above.isChanged) + lineBreak;
    }
    starts.push(text.length);
    text += changed[version];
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

/**
 * The blocks with an empty line as part of the innermost item above it whose words it is indented as far as, with only
 * blank lines between them: what the writer types there is part of that item.
 */
function withLineInItem(text: string, blocks: Blocks, line: Range): Blocks {
  const words = text.slice(line.start, line.end);
  const indent = spacesIn(words).length;
  const wordsEnd = endOfWordsAbove(text, line.start);
  const isRightBelow = text.slice(wordsEnd, line.start).split('\n').length === 2;
  const reaches = (item: ListItem) =>
    wordsEnd <= item.end &&
    item.end < line.start &&
    (isRightBelow || item.end > item.markerEnd) &&
    !blocks.quotes.some((quote) => contains(quote, item)) &&
    wordsColumn(text, blocks, item) <= indent;
  const holder = blank.test(words) ? blocks.items.filter(reaches).at(-1) : undefined;
  if (holder === undefined) {
    return blocks;
  }
  const extended = <Block extends Range>(block: Block): Block =>
    contains(block, holder) ? { ...block, end: Math.max(block.end, line.end) } : block;
  return {
    ...blocks,
    items: blocks.items.map(extended),
    numberedLists: blocks.numberedLists.map(extended),
  };
}

/** The lines without the blank ones at their start and end, which a quote leaves out; all of them when all are blank. */
function withoutBlankEnds(text: string, lines: Range): Range {
  const end = Math.max(endOfWordsAbove(text, lines.end), lines.start);
  const blankStart = /^[ \t\r\n]*/.exec(text.slice(lines.start, end))?.[0].length ?? 0;
  return end === lines.start ? lines : wholeLines(text, { start: lines.start + blankStart, end });
}

function endOfWordsAbove(text: string, position: number): number {
  let end = position;
  while (end > 0 && ' \t\r\n'.includes(text.charAt(end - 1))) {
    end -= 1;
  }
  return end;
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
