import type { SyntaxNode } from '@lezer/common';
import { contentTree, contentTreeAsShown } from './contentTree.js';
import { type Edit, edited, type Move, moverAfter } from './edits.js';
import {
  endOfLine,
  endOfWords,
  endOfWordsAbove,
  lastPosition,
  lineBreakOf,
  startOfLine,
} from './lines.js';
import { pressedWherePossible } from './linesPressed.js';
import type { Range } from './markdownTree.js';
import { widthOf } from './markedLine.js';
import { contains, firstFrom, touches } from './ranges.js';
import { tableIn } from './tables.js';
import type { TextSelection } from './textSelection.js';

const blank = /^[ \t\r]*$/;
const blankOrQuoted = /^[ \t\r>]*$/;
const lists = new Set(['Document', 'BulletList', 'OrderedList']);
const markers = new Set(['ListMark', 'QuoteMark']);

/** The name of a quote or list item without any words among the other blocks. */
const emptyContainer = 'Empty';

/** Markdown counts more spaces than these after a list marker as part of the item's words. */
const widestGap = 4;

/** Markdown takes no quote marker behind more spaces than these. */
const widestIndent = 3;

/** How many characters a press may read, all reads of the text together, to find the fences that have to stay. */
const mostCharacters = 10_000_000;

/** A quote or a list item. */
interface Container extends Range {
  readonly name: string;
  /** What a list item starts with; a quote has its marker on each line instead. */
  readonly item: ItemStart | null;
}

/** A container whose end is not known yet. */
type OpenContainer = Container & {
  end: number;
  /** How many blocks came before it, which tells whether it has any itself. */
  readonly leavesBefore: number;
};

interface ItemStart {
  readonly lineStart: number;
  /** Where its words start on its first line, and the spaces before them that a tab leaves over. */
  readonly words: number;
  readonly spare: number;
  /** The column of that position, so that no line is counted again for each of its items. */
  readonly column: number;
  /** How many columns the item's other lines are indented, counted from the words of what holds it. */
  readonly width: number;
  /** How many of those stand between the marker and the words. */
  readonly gap: number;
}

/** A paragraph, heading, code block, divider or line with an address, or a quote or list item with none of these. */
interface Leaf extends Range {
  readonly name: string;
  readonly holders: readonly Container[];
  readonly node: SyntaxNode;
}

interface Blocks {
  readonly text: string;
  readonly containers: readonly Container[];
  readonly leaves: readonly Leaf[];
  /** Links, styled phrases and the like that go on over more than one line. */
  readonly phrases: readonly Range[];
}

/** Where the words of a line start inside the containers around it. */
interface LineStart {
  readonly position: number;
  readonly column: number;
  /** Spaces that belong to the words, though a tab before the position stands for them. */
  readonly spare: number;
  /** How many of the containers the line has the markers or the indent of. */
  readonly depth: number;
}

/** A block of code that loses its fences, with whether a blank line has to keep it apart from the text beside it. */
interface Unfenced {
  readonly code: Leaf;
  isApartAbove: boolean;
  isApartBelow: boolean;
}

/**
 * Puts a line of backticks above and below the selected lines, inside the innermost quote or list item that holds them
 * all, or takes those lines away when only blocks with such fences are selected.
 */
export function toggleCodeBlock(selection: TextSelection): TextSelection {
  const { text } = selection;
  const blocks = blocksOf(text);
  const lines = linesWithWords(selection);
  const touched = blocks.leaves.filter((leaf) => touches(leaf, lines));
  if (touched.length > 0 && touched.every(({ name }) => name === 'FencedCode')) {
    const pressed = pressedWherePossible(
      { textLength: text.length, mostCharacters },
      touched,
      (some) => withoutFences(selection, blocks, some),
      () => [],
    );
    return pressed?.selection ?? selection;
  }
  return (
    withFences(selection, blocks, wholeBlocks(text, blocks, lines, false)) ??
    withFences(selection, blocks, wholeBlocks(text, blocks, lines, true)) ??
    selection
  );
}

function blocksOf(text: string): Blocks {
  const containers: Container[] = [];
  const leaves: Leaf[] = [];
  const phrases: Range[] = [];
  let holders: readonly OpenContainer[] = [];
  let quotes: readonly OpenContainer[] = [];
  let wordsEnd = 0;
  const quoteOf = quoteOfMarkers(text);
  contentTree(text).tree.iterate({
    enter: ({ name, from, to, node }) => {
      if (name === 'ListMark') {
        wordsEnd = to;
      } else if (name === 'QuoteMark') {
        const quote = quotes[quoteOf(from, to)];
        if (quote !== undefined) {
          quote.end = to;
        }
      }
      if (lists.has(name) || markers.has(name)) {
        return;
      }
      if (name === 'ListItem' || name === 'Blockquote') {
        const container = {
          name: `${node.parent?.name} ${name}`,
          start: from,
          end: from,
          item: name === 'ListItem' ? itemStart(text, node, holders) : null,
          leavesBefore: leaves.length,
        };
        containers.push(container);
        holders = [...holders, container];
        quotes = name === 'Blockquote' ? [...quotes, container] : quotes;
      } else if (isBlock(node)) {
        const end = withoutReturn(text, to);
        leaves.push({ name, start: from, end, holders, node });
        wordsEnd = end;
      } else if (name !== 'HardBreak' && endOfLine(text, from) < to) {
        phrases.push({ start: from, end: to });
      }
    },
    leave: ({ name, node }) => {
      if (name === 'ListItem' || name === 'Blockquote') {
        const [closed] = holders.slice(-1);
        if (closed !== undefined) {
          closed.end = Math.max(closed.end, wordsEnd);
        }
        holders = holders.slice(0, -1);
        quotes = name === 'Blockquote' ? quotes.slice(0, -1) : quotes;
        if (closed?.leavesBefore === leaves.length) {
          leaves.push({
            name: emptyContainer,
            start: closed.start,
            end: closed.end,
            holders,
            node,
          });
        }
        const around = holders.at(-1);
        if (closed !== undefined && around !== undefined) {
          around.end = Math.max(around.end, closed.end);
        }
      }
    },
  });
  return { text, containers, leaves, phrases };
}

/**
 * Tells, asked about every quote marker in the order of the text, which of the quotes around it the marker is of. The
 * parser puts the marker of an outer quote, on a blank line below a list item or an inner quote, in that one.
 */
function quoteOfMarkers(text: string): (from: number, to: number) => number {
  let last = 0;
  let index = 0;
  return (from, to) => {
    index = last === 0 || text.slice(last, from).includes('\n') ? 0 : index + 1;
    last = to;
    return index;
  };
}

/** The end of a node without the `\r` of a Windows line break, which the parser counts as part of a fence or an address. */
function withoutReturn(text: string, end: number): number {
  return text[end - 1] === '\r' ? end - 1 : end;
}

function isBlock({ parent }: SyntaxNode): boolean {
  return (
    parent !== null &&
    (lists.has(parent.name) || parent.name === 'ListItem' || parent.name === 'Blockquote')
  );
}

function itemStart(text: string, node: SyntaxNode, holders: readonly Container[]): ItemStart {
  const lineStart = startOfLine(text, node.from);
  const markerEnd = node.getChild('ListMark')?.to ?? node.from;
  const outer = lineStartIn(text, lineStart, holders);
  const outerColumn = outer.column - outer.spare;
  const markerColumn = columnAt(text, markerEnd, outer);
  let words = markerEnd;
  while (words < text.length && ' \t'.includes(text.charAt(words))) {
    words += 1;
  }
  const marker = { position: markerEnd, column: markerColumn };
  const wordsColumn = columnAt(text, words, marker);
  const gap = wordsColumn - markerColumn;
  const isEmpty = words === endOfWords(text, words);
  if (gap > 0 && gap <= widestGap && !isEmpty) {
    return {
      lineStart,
      words,
      spare: 0,
      column: wordsColumn,
      width: wordsColumn - outerColumn,
      gap,
    };
  }
  const first = Math.min(words, markerEnd + 1);
  const column = columnAt(text, first, marker);
  const spare = Math.max(0, column - markerColumn - 1);
  return { lineStart, words: first, spare, column, width: markerColumn + 1 - outerColumn, gap: 1 };
}

/** The column of a position, counted on from an earlier one on its line. */
function columnAt(
  text: string,
  position: number,
  from: { readonly position: number; readonly column: number },
): number {
  return from.column + widthOf(text.slice(from.position, position), from.column);
}

/** Follows the markers and the indent of the containers on a line, as far as it has them. */
function lineStartIn(text: string, lineStart: number, holders: readonly Container[]): LineStart {
  let position = lineStart;
  let column = 0;
  let spare = 0;
  const step = () => {
    if (spare > 0) {
      spare -= 1;
      return true;
    }
    const character = text.charAt(position);
    if (character !== ' ' && character !== '\t') {
      return false;
    }
    const width = character === '\t' ? 4 - (column % 4) : 1;
    position += 1;
    column += width;
    spare = width - 1;
    return true;
  };
  const started = lastStartedOn(lineStart, holders);
  const startedItem = holders[started]?.item ?? null;
  if (startedItem !== null) {
    ({ words: position, spare, column } = startedItem);
  }
  for (let depth = started + 1; depth < holders.length; depth += 1) {
    const before = { position, column, spare, depth };
    const item = holders[depth]?.item ?? null;
    if (item !== null) {
      for (let count = 0; count < item.width; count += 1) {
        if (!step()) {
          return before;
        }
      }
    } else {
      // Behind more spaces, Markdown reads a `>` as words of the paragraph above.
      for (let count = 0; count < widestIndent && step(); count += 1);
      if (spare > 0 || text[position] !== '>') {
        return before;
      }
      position += 1;
      column += 1;
      step();
    }
  }
  return { position, column, spare, depth: holders.length };
}

/** The index of the innermost list item that starts on a line, or -1; following each one takes minutes with thousands. */
function lastStartedOn(lineStart: number, holders: readonly Container[]): number {
  let index = holders.length - 1;
  while (index >= 0 && holders[index]?.item?.lineStart !== lineStart) {
    index -= 1;
  }
  return index;
}

/** What a new line needs before its words to be inside the containers. */
function prefixOf(holders: readonly Container[]): string {
  return holders.map(({ item }) => (item === null ? '> ' : ' '.repeat(item.width))).join('');
}

/** The selected lines without the blank ones at their ends, or the last of them when all are blank. */
function linesWithWords(selection: TextSelection): Range {
  const { text, start } = selection;
  const last = lastPosition(selection);
  const lines = { start: startOfLine(text, start), end: endOfWords(text, last) };
  const wordsEnd = endOfWordsAbove(text, lines.end);
  if (wordsEnd <= lines.start) {
    return { start: startOfLine(text, last), end: lines.end };
  }
  const blankStart = /^[ \t\r\n]*/.exec(text.slice(lines.start, wordsEnd))?.[0].length ?? 0;
  return {
    start: startOfLine(text, lines.start + blankStart),
    end: endOfWords(text, wordsEnd),
  };
}

/**
 * The lines with the whole of what fences would cut in two: headings, code, tables, phrases over more than one line, and the
 * quotes and list items that hold only some of the lines. A paragraph can go on beside the code.
 */
function wholeBlocks(
  text: string,
  { containers, leaves, phrases }: Blocks,
  lines: Range,
  withParagraphs: boolean,
): Range {
  const partial = new Set<Range>(containers);
  const whole = [
    ...leaves.filter(
      ({ name }) => name !== emptyContainer && (withParagraphs || name !== 'Paragraph'),
    ),
    ...phrases,
    ...leaves.flatMap((leaf) => (leaf.name === 'Paragraph' ? (tableIn(text, leaf) ?? []) : [])),
  ];
  // Growing by one block at a time would search all of them for each line of a long paragraph.
  const byStart = [...whole, ...containers].sort((one, other) => one.start - other.start);
  const byEnd = [...byStart].sort((one, other) => other.end - one.end);
  const heldEnd = endOfHeldLines(text, containers, lines);
  const grownOver = (range: Range, blocks: readonly Range[]) => {
    let { start, end } = range;
    for (const one of blocks) {
      const current = { start, end };
      const held = { start, end: end === lines.end ? heldEnd : end };
      if (touches(one, current) && !(partial.has(one) && holdsLines(text, one, held))) {
        start = Math.min(start, startOfLine(text, one.start));
        end = Math.max(end, endOfWords(text, one.end));
      }
    }
    return { start, end };
  };
  let range = lines;
  for (;;) {
    const next = grownOver(grownOver(range, byStart), byEnd);
    if (next.start === range.start && next.end === range.end) {
      return range;
    }
    range = next;
  }
}

function holdsLines(text: string, container: Range, lines: Range): boolean {
  return (
    startOfLine(text, container.start) <= lines.start && lines.end <= endOfLine(text, container.end)
  );
}

/**
 * Where the lines end for the list items that could hold them. An item in a quote stops at its last words, though blank
 * lines of the quote below them can go on in the item.
 */
function endOfHeldLines(text: string, containers: readonly Container[], lines: Range): number {
  let { end } = lines;
  while (end > lines.start && blankOrQuoted.test(text.slice(startOfLine(text, end), end))) {
    end = Math.max(lines.start, startOfLine(text, end) - 1);
  }
  const held = { start: lines.start, end };
  // A quote that ends or starts in the blank lines is a block of its own, which the item does not hold.
  const cutsQuote = containers.some(
    (one) =>
      one.item === null &&
      ((holdsLines(text, one, held) && !holdsLines(text, one, lines)) ||
        (one.start > end && one.start <= lines.end)),
  );
  return cutsQuote ? lines.end : end;
}

function withFences(selection: TextSelection, blocks: Blocks, lines: Range): TextSelection | null {
  const { text } = selection;
  if (hidesUsedAddress(text, lines)) {
    return null;
  }
  // A `>` far enough in is text of the paragraph above, though the line looks like an empty quoted one.
  const isEmpty =
    blankOrQuoted.test(text.slice(lines.start, lines.end)) &&
    !blocks.leaves.some((leaf) => leaf.name !== emptyContainer && touches(leaf, lines));
  const held = { start: lines.start, end: endOfHeldLines(text, blocks.containers, lines) };
  const holders = isEmpty
    ? holdersOfEmptyLine(text, lines)
    : blocks.containers.filter((one) => holdsLines(text, one, held));
  const prefix = prefixOf(holders);
  const lineBreak = lineBreakOf(text);
  const fence = fenceFor(text.slice(lines.start, lines.end));
  const edits: Edit[] = [];
  let codeStart = lines.start;
  for (let start = lines.start; start <= lines.end; start = endOfLine(text, start) + 1) {
    const lineStart = lineStartIn(text, start, holders);
    const { position, spare, depth } = lineStart;
    const isFirst = start === lines.start;
    if (isFirst && holders.some(({ item }) => item?.lineStart === start)) {
      // A tab after the marker would put the fence further in than the lines below it.
      const from = spare > 0 ? position - 1 : position;
      const space = ' \t'.includes(text.charAt(from - 1)) ? '' : ' ';
      const added = `${space}${fence}${lineBreak}${prefix}${' '.repeat(spare)}`;
      edits.push({ start: from, end: position, text: added });
      codeStart = position;
      continue;
    }
    if (isFirst) {
      edits.push({ start, end: start, text: `${prefix}${fence}${lineBreak}` });
    }
    const isBlank = blank.test(text.slice(position, endOfLine(text, position)));
    if (depth < holders.length && (isEmpty || !isBlank)) {
      const words = wordsAfterIndent(text, lineStart);
      edits.push({ start, end: words.start, text: prefix + words.spaces });
    }
  }
  const closing = `${lineBreak}${prefix}${fence}`;
  edits.push({ start: lines.end, end: lines.end, text: closing, isBehind: true });
  const result = edited(text, edits);
  const move = moverAfter(edits);
  const after = blocksOf(result);
  const filled = new Set(holders.map(({ start }) => start));
  const expected = blocks.leaves
    .filter(({ name, start }) => name !== emptyContainer || !filled.has(start))
    .flatMap((leaf) => partsBeside(text, leaf, lines));
  const isRight =
    after.leaves.length === expected.length + 1 &&
    changedLeaves(expected, blocks, after, move, false).length === 0 &&
    after.leaves.some(
      (leaf) =>
        leaf.name === 'FencedCode' &&
        leaf.end === move(lines.end) + closing.length &&
        hasSameHolders(leaf.holders, holders),
    );
  if (!isRight) {
    return null;
  }
  const inLines = (position: number) => move(Math.min(Math.max(position, codeStart), lines.end));
  return { text: result, start: inLines(selection.start), end: inLines(selection.end) };
}

/** Where the words of a line start, with its indent as spaces: a tab would get another width behind a new marker. */
function wordsAfterIndent(
  text: string,
  { position, column, spare }: LineStart,
): { readonly start: number; readonly spaces: string } {
  let start = position;
  while (start < text.length && ' \t'.includes(text.charAt(start))) {
    start += 1;
  }
  const width = columnAt(text, start, { position, column }) - column + spare;
  return { start, spaces: ' '.repeat(width) };
}

/** Whether the lines hold the address of a link or picture outside them, which would lose it. */
function hidesUsedAddress(text: string, lines: Range): boolean {
  return contentTree(text).addresses.some(
    ({ from, to, uses }) =>
      touches({ start: from, end: to }, lines) &&
      uses.some((use) => !contains(lines, { start: use.from, end: use.to })),
  );
}

/**
 * The containers that words typed on an empty line would be in. Markdown also takes words without any indent into the
 * item above, where only a line with its indent, or with more of the item below it, belongs.
 */
function holdersOfEmptyLine(text: string, line: Range): readonly Container[] {
  const typed = `${text.slice(0, line.end)}x${text.slice(line.end)}`;
  const holders = blocksOf(typed).containers.filter((one) => touches(one, line));
  const { depth } = lineStartIn(typed, line.start, holders);
  // With the letter, words right below the line would be in the item too, so the text itself tells what goes on there.
  const around = blocksOf(text).containers.filter(
    ({ start, end }) => start < line.start && end > line.end,
  );
  const goingOn = new Set(around.map(({ start }) => start));
  const found = holders.filter(({ start }, index) => index < depth || goingOn.has(start));
  // Below a heading, code or another blank line, the letter would be outside an item that goes on further down.
  return around.length > found.length ? around : found;
}

/** The fence for some code: longer than any row of backticks in it. */
function fenceFor(code: string): string {
  const longest = (code.match(/`+/g) ?? []).reduce((most, { length }) => Math.max(most, length), 2);
  return '`'.repeat(longest + 1);
}

/** What stays of a block above and below the lines that become code. */
function partsBeside(text: string, leaf: Leaf, lines: Range): readonly Leaf[] {
  if (!touches(leaf, lines)) {
    return [leaf];
  }
  const parts: Leaf[] = [];
  if (leaf.start < lines.start) {
    // The parser counts the spaces at the end of the line above as part of the paragraph.
    parts.push({ ...leaf, end: endOfWords(text, startOfLine(text, lines.start - 1)) });
  }
  if (leaf.end > lines.end) {
    const below = endOfLine(text, lines.end) + 1;
    let { position } = lineStartIn(text, below, leaf.holders);
    while (' \t'.includes(text.charAt(position)) && position < leaf.end) {
      position += 1;
    }
    parts.push({ ...leaf, start: position });
  }
  return parts;
}

/** The blocks that a press changed; where they may grow, a paragraph can have taken in words beside it. */
function changedLeaves(
  leaves: readonly Leaf[],
  before: Blocks,
  after: Blocks,
  move: Move,
  mayGrow: boolean,
): readonly Leaf[] {
  let next = 0;
  return leaves.filter((leaf) => {
    const start = move(leaf.start);
    const end = move(leaf.end);
    while ((after.leaves[next]?.end ?? Infinity) < start) {
      next += 1;
    }
    const found = after.leaves[next];
    const isInPlace =
      found !== undefined &&
      (mayGrow && leaf.name === 'Paragraph'
        ? contains(found, { start, end }) &&
          hasSameTable(before.text, leaf, after.text, found, move) &&
          (found.start === start || canStartParagraph(after.text, start, found.holders))
        : found.start === start && found.end === end);
    return (
      !isInPlace ||
      found.name !== leaf.name ||
      !hasSameHolders(found.holders, leaf.holders) ||
      (mayGrow && !hasSameItems(found.holders, leaf.holders, move))
    );
  });
}

/**
 * Whether words that went into the paragraph above them would still be a paragraph in the same containers without it. In a
 * list item that got wider they would not, and the next press would take them into the code.
 */
function canStartParagraph(text: string, start: number, holders: readonly Container[]): boolean {
  const line = lineStartIn(text, startOfLine(text, start), holders);
  const indent = columnAt(text, start, line) - line.column + line.spare;
  return line.depth === holders.length && indent < 4;
}

/** Whether the words of a paragraph that may have grown are in no table, or in the one they were in before. */
function hasSameTable(
  textBefore: string,
  before: Range,
  textAfter: string,
  after: Range,
  move: Move,
): boolean {
  const words = { start: move(before.start), end: move(before.end) };
  if (words.start === after.start && words.end === after.end) {
    return true;
  }
  const table = tableIn(textAfter, after);
  const own = tableIn(textBefore, before);
  if (table === null || own === null) {
    return own === null && (table === null || !touches(table, words));
  }
  return table.start === startOfLine(textAfter, move(own.start)) && table.end === move(own.end);
}

/** Whether each list item is the one from before, and not one that a line of the code started. */
function hasSameItems(
  after: readonly Container[],
  before: readonly Container[],
  move: Move,
): boolean {
  return after.every(({ item, start }, index) => {
    const own = before[index];
    return item === null || (own !== undefined && start === move(own.start));
  });
}

function hasSameHolders(some: readonly Container[], others: readonly Container[]): boolean {
  return (
    some.length === others.length && some.every(({ name }, index) => name === others[index]?.name)
  );
}

function withoutFences(
  selection: TextSelection,
  blocks: Blocks,
  codes: readonly Leaf[],
): TextSelection | null {
  const { text } = selection;
  const unfenced = codes.map((code, index): Unfenced => {
    const next = codes[index + 1];
    const isRightAbove = next !== undefined && isNextLine(text, code.end, next.start);
    return { code, isApartAbove: false, isApartBelow: isRightAbove };
  });
  const pressed = new Set(codes);
  const others = blocks.leaves.filter((leaf) => !pressed.has(leaf));
  // The outermost of the quotes that start or end on a line comes last here, so that it stays.
  const quoteStarts = new Map(
    quotesOf(blocks)
      .map(({ start }): [number, number] => [startOfLine(text, start), start])
      .reverse(),
  );
  const quotesAbove = new Map(
    quotesOf(blocks)
      .map(({ start, end }): [number, number] => [endOfLine(text, end), start])
      .reverse(),
  );
  for (;;) {
    const edits = unfenced.flatMap((one) => [
      ...blankLineAboveItem(text, one),
      ...editsWithoutFences(text, one),
    ]);
    const result = edited(text, edits);
    const move = moverAfter(edits);
    const after = blocksOf(result);
    const changed = changedLeaves(others, blocks, after, move, true);
    const quotesAfter = new Map(
      quotesOf(after).map(({ start, end }): [number, number] => [start, end]),
    );
    const misplaced = [
      ...misplacedIn(text, unfenced, after, move),
      // An empty quoted line of the code can go in the quote above, and is no block of its own there.
      ...unfenced.filter(({ code }) => {
        const above = quotesAbove.get(startOfLine(text, code.start) - 1);
        const end = above === undefined ? undefined : quotesAfter.get(move(above));
        return end !== undefined && end >= movedLines(text, code, move).start;
      }),
    ];
    const joined = unfenced.filter(({ code }) => {
      const below = quoteStarts.get(endOfLine(text, code.end) + 1);
      return below !== undefined && !quotesAfter.has(move(below));
    });
    if (changed.length === 0 && misplaced.length === 0 && joined.length === 0) {
      const lines = codes.map((code) => movedLines(text, code, move));
      return givesAddress(result, lines) ||
        startsLongerCode(result, after, lines) ||
        isOnlyOpenCode(after, lines)
        ? null
        : { text: result, ...selectionOfCode(selection, codes, result, move) };
    }
    if (!keepApart(text, unfenced, changed, misplaced, joined)) {
      return null;
    }
  }
}

function quotesOf({ containers }: Blocks): readonly Container[] {
  return containers.filter(({ item }) => item === null);
}

/** Where the lines of a block are once its fences are gone. */
function movedLines(text: string, code: Leaf, move: Move): Range {
  const lines = codeLines(text, code) ?? { start: code.start, end: code.start };
  return { start: move(lines.start), end: move(lines.end) };
}

/**
 * The code whose words went into a quote or list item above it, as indented words below a list do, or out of the one it
 * is in, as they can where the spaces before the first of them widen the indent of the item.
 */
function misplacedIn(
  text: string,
  unfenced: readonly Unfenced[],
  { leaves }: Blocks,
  move: Move,
): readonly Unfenced[] {
  let next = 0;
  return unfenced.filter(({ code }) => {
    const lines = movedLines(text, code, move);
    const inside = lineStartIn(text, codeLines(text, code)?.start ?? code.start, code.holders);
    const wordsStart = codeLines(text, code) === null ? lines.start : move(inside.position);
    while ((leaves[next]?.end ?? Infinity) < lines.start) {
      next += 1;
    }
    for (let index = next; (leaves[index]?.start ?? Infinity) <= lines.end; index += 1) {
      const leaf = leaves[index];
      const holders =
        leaf?.name === emptyContainer ? [...leaf.holders, leaf] : (leaf?.holders ?? []);
      const around = holders.filter(({ start }) => start < wordsStart);
      if (around.length !== code.holders.length) {
        return true;
      }
    }
    return false;
  });
}

/** Whether lines that were code now hold the address of a link or picture elsewhere, and so are hidden. */
function givesAddress(text: string, codes: readonly Range[]): boolean {
  const isInCode = (range: Range) => codes.some((code) => contains(code, range));
  return contentTree(text).addresses.some(
    ({ from, to, uses }) =>
      isInCode({ start: from, end: withoutReturn(text, to) }) &&
      uses.some((use) => !isInCode({ start: use.from, end: use.to })),
  );
}

/**
 * Whether a line that was code now starts a code block with the text below its own block in it. `contentTree` reads four
 * tildes alone on a line as words, so those are looked for in the text as Markdown shows it.
 */
function startsLongerCode(text: string, { leaves }: Blocks, codes: readonly Range[]): boolean {
  const found: Range[] = leaves.filter(({ name }) => name === 'FencedCode');
  if (codes.some(({ start, end }) => text.slice(start, end).includes('~~~~'))) {
    contentTreeAsShown(text).tree.iterate({
      enter: ({ name, from, to }) => {
        if (name === 'FencedCode') {
          found.push({ start: from, end: to });
        }
      },
    });
  }
  const starts = codes.map(({ start }) => start);
  return found.some((block) => {
    const code = codes[firstFrom(starts, block.start + 1) - 1];
    return (
      code !== undefined && block.start <= code.end && code.end < endOfWordsAbove(text, block.end)
    );
  });
}

/**
 * Whether lines that were code are now only blocks of code, one of them without a closing fence. A second press would
 * take away the line that starts it instead of bringing the fences back.
 */
function isOnlyOpenCode({ leaves }: Blocks, codes: readonly Range[]): boolean {
  const all = { start: codes[0]?.start ?? 0, end: codes.at(-1)?.end ?? 0 };
  const inside = leaves.filter((leaf) => touches(leaf, all));
  return (
    inside.every(({ name }) => name === 'FencedCode') &&
    inside.some((leaf) => !hasClosingFence(leaf))
  );
}

/**
 * Asks for a blank line between the code and each changed block right beside it, or a quote below that quoted lines of the
 * code would join, and tells whether that is new.
 */
function keepApart(
  text: string,
  unfenced: readonly Unfenced[],
  changed: readonly Leaf[],
  misplaced: readonly Unfenced[],
  joined: readonly Unfenced[],
): boolean {
  // The first or last line of a quote or list item can be empty, with the changed block further from the code.
  const around = [...changed, ...new Set(changed.flatMap(({ holders }) => holders))];
  const starts = new Set(around.map(({ start }) => startOfLine(text, start)));
  const ends = new Set(around.map(({ end }) => endOfLine(text, end)));
  let isNew = false;
  for (const one of unfenced) {
    const above = startOfLine(text, one.code.start) - 1;
    const wordsAbove = lineStartIn(text, startOfLine(text, above), one.code.holders).position;
    const isBelowWords = above >= 0 && !blank.test(text.slice(wordsAbove, above));
    if (!one.isApartAbove && (ends.has(above) || (misplaced.includes(one) && isBelowWords))) {
      // That can be enough for the text below too, which a second blank line could take out of an empty list item.
      one.isApartAbove = true;
      isNew = true;
      continue;
    }
    const isBesideChange = starts.has(endOfLine(text, one.code.end) + 1) || joined.includes(one);
    if (!one.isApartBelow && isBesideChange) {
      one.isApartBelow = true;
      isNew = true;
    }
  }
  return isNew;
}

function isNextLine(text: string, end: number, start: number): boolean {
  return endOfLine(text, end) + 1 === startOfLine(text, start);
}

function hasClosingFence({ node }: Leaf): boolean {
  return node.getChildren('CodeMark').length > 1;
}

/** Whether a list item holds a block whose lines have no words, so that only their indent keeps them in the item. */
function isEmptyInItem(text: string, { holders }: Leaf, lines: Range): boolean {
  if (holders.every(({ item }) => item === null)) {
    return false;
  }
  for (let line = lines.start; line <= lines.end; line = endOfLine(text, line) + 1) {
    const { position } = lineStartIn(text, line, holders);
    if (!blank.test(text.slice(position, endOfLine(text, line)))) {
      return false;
    }
  }
  return true;
}

/** The lines of a block between its fences, or nothing when there are none. */
function codeLines(text: string, { node, start, end }: Leaf): Range | null {
  const [, close] = node.getChildren('CodeMark');
  const first = endOfLine(text, start) + 1;
  const last = close === undefined ? endOfWords(text, end) : startOfLine(text, close.from) - 1;
  if (first > last) {
    return null;
  }
  return {
    start: first,
    end: close === undefined ? last : endOfWords(text, startOfLine(text, last)),
  };
}

/**
 * The blank line that keeps code on the line of a list marker apart from the text above. An item without words on that line
 * cannot start right below a paragraph.
 */
function blankLineAboveItem(text: string, { code, isApartAbove }: Unfenced): readonly Edit[] {
  const openLine = startOfLine(text, code.start);
  const first = code.holders.findIndex(({ item }) => item?.lineStart === openLine);
  if (!isApartAbove || first < 0) {
    return [];
  }
  const separator = prefixOf(code.holders.slice(0, first)).trimEnd();
  return [{ start: openLine, end: openLine, text: separator + lineBreakOf(text) }];
}

function editsWithoutFences(
  text: string,
  { code, isApartAbove, isApartBelow }: Unfenced,
): readonly Edit[] {
  const { holders, start, end } = code;
  const lines = codeLines(text, code);
  const lineBreak = lineBreakOf(text);
  const separator = prefixOf(holders).trimEnd();
  const below = isApartBelow ? lineBreak + separator : '';
  const codeEnd = endOfWords(text, end);
  const openLine = startOfLine(text, start);
  const outer = lineStartIn(text, openLine, holders);
  const indent = columnAt(text, start, outer) - outer.column + outer.spare;
  const isOnItemLine = holders.some(({ item }) => item?.lineStart === openLine);
  if (lines === null && isOnItemLine) {
    return [{ start: outer.position, end: codeEnd, text: below, isBehind: true }];
  }
  if (lines === null) {
    const outdented = editsWithoutIndent(text, openLine, holders, indent);
    return [...outdented, { start, end: codeEnd, text: below, isBehind: true }];
  }
  const first = outdentedStart(text, lines.start, holders, indent);
  const narrowed = narrowedByBlankLine(text, holders, openLine, first.end);
  if (narrowed !== null) {
    const markerEnd = endOfWordsAbove(text, outer.position);
    const moved: Edit[] = [{ start: markerEnd, end: first.end, text: ' ' }];
    for (
      let line = endOfLine(text, lines.start) + 1;
      line <= lines.end;
      line = endOfLine(text, line) + 1
    ) {
      const { end: wordsStart, spaces, isWhole } = outdentedStart(text, line, holders, indent);
      if (isWhole) {
        moved.push({ start: line, end: wordsStart, text: prefixOf(narrowed) + spaces });
      }
    }
    return [...moved, { start: lines.end, end: codeEnd, text: below, isBehind: true }];
  }
  const opening = isOnItemLine
    ? { start: outer.position, end: first.end, text: first.spaces }
    : { start: openLine, end: lines.start, text: isApartAbove ? separator + lineBreak : '' };
  const outdented: Edit[] = [];
  if (indent > 0) {
    const from = isOnItemLine ? endOfLine(text, lines.start) + 1 : lines.start;
    for (let line = from; line <= lines.end; line = endOfLine(text, line) + 1) {
      outdented.push(...editsWithoutIndent(text, line, holders, indent));
    }
  }
  const closing = { start: lines.end, end: codeEnd, text: below, isBehind: true };
  if (isEmptyInItem(text, code, lines)) {
    const line = isOnItemLine ? '' : prefixOf(holders);
    const above = isApartAbove && !isOnItemLine ? separator + lineBreak : '';
    const from = isOnItemLine ? outer.position : openLine;
    return [{ start: from, end: lines.end, text: above + line }, closing];
  }
  return [opening, ...outdented, closing];
}

/**
 * The containers of a block on the line of its list item, when a blank first line makes the item less wide: without words
 * beside the marker, Markdown counts only one of the spaces after it.
 */
function narrowedByBlankLine(
  text: string,
  holders: readonly Container[],
  openLine: number,
  firstWords: number,
): readonly Container[] | null {
  const last = holders.at(-1);
  const isBlank = blank.test(text.slice(firstWords, endOfLine(text, firstWords)));
  if (last === undefined || last.item?.lineStart !== openLine || last.item.gap <= 1 || !isBlank) {
    return null;
  }
  const { item } = last;
  return [
    ...holders.slice(0, -1),
    { ...last, item: { ...item, width: item.width - item.gap + 1 } },
  ];
}

/** Takes the indent that a fence has inside its containers off a line, as Markdown does when it shows the code. */
function editsWithoutIndent(
  text: string,
  lineStart: number,
  holders: readonly Container[],
  indent: number,
): readonly Edit[] {
  const { start, end, spaces, isWhole } = outdentedStart(text, lineStart, holders, indent);
  if (indent === 0 || !isWhole) {
    return [];
  }
  if (text.slice(lineStart, end).includes('\t')) {
    return [{ start: lineStart, end, text: prefixOf(holders) + spaces }];
  }
  return end > start ? [{ start, end, text: spaces }] : [];
}

/** Where a line goes on after its containers and an indent, with the spaces that a tab there leaves over. */
function outdentedStart(
  text: string,
  lineStart: number,
  holders: readonly Container[],
  indent: number,
): Range & { readonly spaces: string; readonly isWhole: boolean } {
  const { position, spare, column, depth } = lineStartIn(text, lineStart, holders);
  const isWhole = depth === holders.length;
  const removed = isWhole ? indent : 0;
  let end = position;
  let width = spare;
  while (width < removed && end < text.length && ' \t'.includes(text.charAt(end))) {
    end += 1;
    width = columnAt(text, end, { position, column }) - column + spare;
  }
  const spaces = ' '.repeat(Math.max(0, width - removed));
  return { start: position, end, spaces, isWhole };
}

/** The selection after the fences are gone, with all lines of the code, so that a second press brings those back. */
function selectionOfCode(
  { text, start, end }: TextSelection,
  codes: readonly Leaf[],
  result: string,
  move: Move,
): Range {
  const lines = codes.map(
    (code) => codeLines(text, code) ?? { start: code.start, end: code.start },
  );
  const first = lines[0]?.start ?? start;
  const last = lines.at(-1)?.end ?? end;
  const lastSelected = lastPosition({ text, start, end });
  const isOnAll = start <= endOfLine(text, first) && startOfLine(text, last) <= lastSelected;
  const from = isOnAll ? Math.min(Math.max(start, first), last) : first;
  const to = isOnAll ? Math.min(Math.max(end, first), last) : last;
  const moved = { start: move(from), end: move(to) };
  // Without the indent of the fences, an end in front of the last line's words can be at the start of that line.
  const losesLine = lastPosition({ text: result, ...moved }) < moved.end;
  return losesLine ? { start: move(first), end: move(last) } : moved;
}
