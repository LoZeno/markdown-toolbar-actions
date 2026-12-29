import type { SyntaxNode } from '@lezer/common';
import { contentTree } from './contentTree.js';
import { endOfLine, endOfWordsAbove, startOfLine } from './lines.js';
import { pressedWherePossible } from './linesPressed.js';
import type { Range } from './markdownTree.js';
import { contains } from './ranges.js';
import type { TextSelection } from './textSelection.js';

const blank = /^[ \t\r]*$/;
const blankOrQuoted = /^[ \t\r>]*$/;
const lists = new Set(['Document', 'BulletList', 'OrderedList']);
const markers = new Set(['ListMark', 'QuoteMark']);

/** Markdown counts more spaces than these after a list marker as part of the item's words. */
const widestGap = 4;

/** How many characters a press may read, all reads of the text together, to find the fences that have to stay. */
const mostCharacters = 10_000_000;

/** A quote or a list item. */
interface Container extends Range {
  readonly name: string;
  /** What a list item starts with; a quote has its marker on each line instead. */
  readonly item: ItemStart | null;
}

interface ItemStart {
  readonly lineStart: number;
  /** Where its words start on its first line, and the spaces before them that a tab leaves over. */
  readonly words: number;
  readonly spare: number;
  /** The column of that position, so that no line is counted again for each of its items. */
  readonly column: number;
  /** How many columns the item's other lines are indented, counted from the words of what holds it. */
  readonly width: number;
}

/** A paragraph, heading, code block, divider or line with an address. */
interface Leaf extends Range {
  readonly name: string;
  readonly holders: readonly Container[];
  readonly node: SyntaxNode;
}

interface Blocks {
  readonly containers: readonly Container[];
  readonly leaves: readonly Leaf[];
  /** Links, styled phrases and the like that go on over more than one line. */
  readonly phrases: readonly Range[];
}

/** Part of a text that a press replaces. */
interface Edit extends Range {
  readonly text: string;
  /** Whether a position right at it stays before the new text. */
  readonly isBehind?: boolean;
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
  let holders: readonly Container[] = [];
  contentTree(text).tree.iterate({
    enter: ({ name, from, to, node }) => {
      if (lists.has(name) || markers.has(name)) {
        return;
      }
      if (name === 'ListItem' || name === 'Blockquote') {
        const container = {
          name: `${node.parent?.name} ${name}`,
          start: from,
          end: Math.max(from, endOfWordsAbove(text, to)),
          item: name === 'ListItem' ? itemStart(text, node, holders) : null,
        };
        containers.push(container);
        holders = [...holders, container];
      } else if (isBlock(node)) {
        // The parser counts the `\r` of a Windows line break as part of a fence.
        const end = text[to - 1] === '\r' ? to - 1 : to;
        leaves.push({ name, start: from, end, holders, node });
      } else if (name !== 'HardBreak' && endOfLine(text, from) < to) {
        phrases.push({ start: from, end: to });
      }
    },
    leave: ({ name }) => {
      if (name === 'ListItem' || name === 'Blockquote') {
        holders = holders.slice(0, -1);
      }
    },
  });
  return { containers, leaves, phrases };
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
    return { lineStart, words, spare: 0, column: wordsColumn, width: wordsColumn - outerColumn };
  }
  const first = Math.min(words, markerEnd + 1);
  const column = columnAt(text, first, marker);
  const spare = Math.max(0, column - markerColumn - 1);
  return { lineStart, words: first, spare, column, width: markerColumn + 1 - outerColumn };
}

/** The column of a position, counted on from an earlier one on its line. */
function columnAt(
  text: string,
  position: number,
  from: { readonly position: number; readonly column: number },
): number {
  let { column } = from;
  for (let at = from.position; at < position; at += 1) {
    column += text[at] === '\t' ? 4 - (column % 4) : 1;
  }
  return column;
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
      while (step());
      if (text[position] !== '>') {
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
function linesWithWords({ text, start, end }: TextSelection): Range {
  // A selection that ends right after a line break does not hold the line below it.
  const last = end > start && text[end - 1] === '\n' ? end - 1 : end;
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
 * The lines with the whole of what fences would cut in two: headings, code, phrases over more than one line, and the
 * quotes and list items that hold only some of the lines. A paragraph can go on beside the code.
 */
function wholeBlocks(
  text: string,
  { containers, leaves, phrases }: Blocks,
  lines: Range,
  withParagraphs: boolean,
): Range {
  const whole = [
    ...leaves.filter(({ name }) => withParagraphs || name !== 'Paragraph'),
    ...phrases,
  ];
  let range = lines;
  for (;;) {
    const current = range;
    const touched = [
      ...whole.filter((one) => touches(one, current)),
      ...containers.filter((one) => touches(one, current) && !holdsLines(text, one, current)),
    ];
    const start = touched.reduce((least, one) => Math.min(least, one.start), current.start);
    const end = touched.reduce((most, one) => Math.max(most, one.end), current.end);
    range = { start: startOfLine(text, start), end: endOfWords(text, end) };
    if (range.start === current.start && range.end === current.end) {
      return range;
    }
  }
}

function holdsLines(text: string, container: Range, lines: Range): boolean {
  return (
    startOfLine(text, container.start) <= lines.start && lines.end <= endOfLine(text, container.end)
  );
}

function withFences(selection: TextSelection, blocks: Blocks, lines: Range): TextSelection | null {
  const { text } = selection;
  if (hidesUsedAddress(text, lines)) {
    return null;
  }
  const isEmpty = blankOrQuoted.test(text.slice(lines.start, lines.end));
  const holders = isEmpty
    ? holdersOfEmptyLine(text, lines)
    : blocks.containers.filter((one) => holdsLines(text, one, lines));
  const prefix = prefixOf(holders);
  const lineBreak = lineBreakOf(text);
  const fence = fenceFor(text.slice(lines.start, lines.end));
  const edits: Edit[] = [];
  let codeStart = lines.start;
  for (let start = lines.start; start <= lines.end; start = endOfLine(text, start) + 1) {
    const { position, spare, depth } = lineStartIn(text, start, holders);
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
      edits.push({ start, end: position, text: prefix + ' '.repeat(spare) });
    }
  }
  const closing = `${lineBreak}${prefix}${fence}`;
  edits.push({ start: lines.end, end: lines.end, text: closing, isBehind: true });
  const result = edited(text, edits);
  const after = blocksOf(result);
  const expected = blocks.leaves.flatMap((leaf) => partsBeside(text, leaf, lines));
  const isRight =
    after.leaves.length === expected.length + 1 &&
    changedLeaves(expected, after, edits, false).length === 0 &&
    after.leaves.some(
      (leaf) =>
        leaf.name === 'FencedCode' &&
        leaf.end === moved(lines.end, edits) + closing.length &&
        hasSameHolders(leaf.holders, holders),
    );
  if (!isRight) {
    return null;
  }
  const inLines = (position: number) =>
    moved(Math.min(Math.max(position, codeStart), lines.end), edits);
  return { text: result, start: inLines(selection.start), end: inLines(selection.end) };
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
  return holders.filter(({ end }, index) => index < depth || end > line.end + 1);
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
    parts.push({ ...leaf, end: endOfWordsAbove(text, lines.start) });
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
  after: Blocks,
  edits: readonly Edit[],
  mayGrow: boolean,
): readonly Leaf[] {
  let next = 0;
  return leaves.filter((leaf) => {
    const start = moved(leaf.start, edits);
    const end = moved(leaf.end, edits);
    while ((after.leaves[next]?.end ?? Infinity) < start) {
      next += 1;
    }
    const found = after.leaves[next];
    const isInPlace =
      found !== undefined &&
      (mayGrow && leaf.name === 'Paragraph'
        ? contains(found, { start, end })
        : found.start === start && found.end === end);
    return !isInPlace || found.name !== leaf.name || !hasSameHolders(found.holders, leaf.holders);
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
  for (;;) {
    const edits = unfenced.flatMap((one) => editsWithoutFences(text, one));
    const result = edited(text, edits);
    const changed = changedLeaves(others, blocksOf(result), edits, true);
    if (changed.length === 0) {
      return { text: result, ...selectionOfCode(selection, codes, edits) };
    }
    if (!keepApart(text, unfenced, changed)) {
      return null;
    }
  }
}

/** Asks for a blank line between the code and each changed block right beside it, and tells whether that is new. */
function keepApart(text: string, unfenced: readonly Unfenced[], changed: readonly Leaf[]): boolean {
  const starts = new Set(changed.map(({ start }) => startOfLine(text, start)));
  const ends = new Set(changed.map(({ end }) => endOfLine(text, end)));
  let isNew = false;
  for (const one of unfenced) {
    if (!one.isApartAbove && ends.has(startOfLine(text, one.code.start) - 1)) {
      one.isApartAbove = true;
      isNew = true;
    }
    if (!one.isApartBelow && starts.has(endOfLine(text, one.code.end) + 1)) {
      one.isApartBelow = true;
      isNew = true;
    }
  }
  return isNew;
}

function isNextLine(text: string, end: number, start: number): boolean {
  return endOfLine(text, end) + 1 === startOfLine(text, start);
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
  if (lines === null) {
    return [{ start, end: codeEnd, text: below, isBehind: true }];
  }
  const openLine = startOfLine(text, start);
  const { position, spare } = lineStartIn(text, lines.start, holders);
  const opening = holders.some(({ item }) => item?.lineStart === openLine)
    ? { start, end: position, text: ' '.repeat(spare) }
    : { start: openLine, end: lines.start, text: isApartAbove ? separator + lineBreak : '' };
  return [opening, { start: lines.end, end: codeEnd, text: below, isBehind: true }];
}

/** The selection after the fences are gone, with all lines of the code, so that a second press brings those back. */
function selectionOfCode(
  { text, start, end }: TextSelection,
  codes: readonly Leaf[],
  edits: readonly Edit[],
): Range {
  const lines = codes.map(
    (code) => codeLines(text, code) ?? { start: code.start, end: code.start },
  );
  const first = lines[0]?.start ?? start;
  const last = lines.at(-1)?.end ?? end;
  const isOnAll = start <= endOfLine(text, first) && startOfLine(text, last) <= end;
  const from = isOnAll ? Math.min(Math.max(start, first), last) : first;
  const to = isOnAll ? Math.min(Math.max(end, first), last) : last;
  return { start: moved(from, edits), end: moved(to, edits) };
}

function edited(text: string, edits: readonly Edit[]): string {
  let result = '';
  let position = 0;
  for (const edit of edits) {
    result += text.slice(position, edit.start) + edit.text;
    position = edit.end;
  }
  return result + text.slice(position);
}

/** Where a position of the text is after the edits. */
function moved(position: number, edits: readonly Edit[]): number {
  let shift = 0;
  for (const { start, end, text, isBehind } of edits) {
    if (position < start || (position === start && isBehind === true)) {
      break;
    }
    if (position < end) {
      return start + shift + (isBehind === true ? 0 : text.length);
    }
    shift += text.length - (end - start);
  }
  return position + shift;
}

function touches(block: Range, lines: Range): boolean {
  return block.start <= lines.end && lines.start <= block.end;
}

function lineBreakOf(text: string): string {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

/** The end of a line without the `\r` of a Windows line break. */
function endOfWords(text: string, position: number): number {
  const end = endOfLine(text, position);
  return text[end - 1] === '\r' ? end - 1 : end;
}
