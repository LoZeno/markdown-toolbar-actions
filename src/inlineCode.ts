import { isInsideCharacter } from './characters.js';
import type { SyntaxNode } from '@lezer/common';
import { contentTree, type Address } from './contentTree.js';
import { startOfLine, wordLines, wordsFinder } from './lines.js';
import { pressedWherePossible } from './linesPressed.js';
import { marksOf, wrappedWords, type NamedRange, type Range } from './markdownTree.js';
import {
  contains,
  cut,
  finderOfThoseOver,
  firstFrom,
  isFilled,
  overlapOf,
  overlaps,
  spanOf,
} from './ranges.js';
import type { TextSelection } from './textSelection.js';

/** Code in a line, from its first backtick to its last, and the words between, without the spaces Markdown leaves out. */
interface Code extends Range {
  readonly words: Range;
  readonly fence: number;
}

/** A link or a phrase in bold, in italics or struck through, and the words between its ends. */
interface Container extends NamedRange {
  readonly words: Range;
}

/** What Markdown reads in a text that matters to code in its lines. */
interface Reading {
  readonly text: string;
  readonly codes: readonly Code[];
  readonly containers: readonly Container[];
  /** What becomes code as a whole or not at all: addresses in angle brackets, entities and escaped characters. */
  readonly atoms: readonly Range[];
  /** What never becomes code on its own: pictures, line breaks, and the marks of headings and lists. */
  readonly gaps: readonly NamedRange[];
  /** The paragraphs and headings. */
  readonly blocks: readonly Range[];
  readonly nodes: readonly NamedRange[];
  /** The lines with the address of a link elsewhere in the text. */
  readonly addresses: readonly Address[];
}

/** A text with the selected words as code, or without the backticks of the selected code. */
interface Written {
  readonly text: string;
  /** Where each selected piece stands in it, and where it stood before. */
  readonly pieces: readonly Code[];
  readonly sources: readonly Range[];
}

/** How much text a press may read before it leaves lines out untried. */
const mostCharacters = 1_000_000;

const phraseMarks = /^(?:EmphasisMark|StrikethroughMark)$/;
const atomNames = new Set(['Autolink', 'Entity', 'Escape']);
const gapNames = new Set(['Image', 'HardBreak', 'HeaderMark', 'ListMark', 'TaskMarker']);
const blockNames = /^(?:Paragraph|ATXHeading\d|SetextHeading\d)$/;
/** Lists, quotes and the like, with their marks, but not the lines with addresses, which belong to links. */
const aroundWords =
  /^(?:Document|Paragraph|\w+Heading\d|\w+List|ListItem|ListMark|Blockquote|QuoteMark|HeaderMark)$/;
/** What selected words must not become, as nothing in them could become code again. */
const wordless = /^(?:FencedCode|CodeBlock|HorizontalRule)$/;
const lineMark = /^(?:ListMark|QuoteMark|HeaderMark)$/;

/**
 * Puts backticks around the selected words, or takes them away when all of the words are code, also when the code is
 * longer. Each line becomes code by itself, without the markers before its words. Everything selected is shown as it is
 * written, so marks among the words become text, except those of a phrase or a link that is only partly selected: the
 * words inside and outside it become code apart. With nothing but spaces selected the caret ends up between two
 * backticks, or goes past an end of the code it is at. Where Markdown cannot show the change, the text stays as it is.
 */
export function toggleInlineCode(selection: TextSelection): TextSelection {
  return selection.text.slice(selection.start, selection.end).trim() === ''
    ? (toggleAtCaret(selection.text, selection.end) ?? selection)
    : toggleWords(selection);
}

function toggleWords(selection: TextSelection): TextSelection {
  const reading = readingOf(selection.text);
  const pieces = selectedPieces(reading, selection);
  if (pieces.length === 0) {
    return selection;
  }
  const isCoded = codedIn(reading);
  const added = pieces.every(isCoded)
    ? null
    : pressedWherePossible(
        { textLength: reading.text.length, mostCharacters },
        pieces,
        (some) => selectionWhenRight(reading, writtenWith(reading, some)),
        (some) => failingIn(reading, writtenWith(reading, some), some),
      );
  // Lines that cannot become code do not count, so a second press takes the backticks from the others.
  if (added !== null && !added.lines.every(isCoded)) {
    return added.selection;
  }
  return withoutCode(reading, codesIn(reading, pieces.filter(isCoded))) ?? selection;
}

/** The text without the backticks of as much of the code as possible, or null when they all have to stay. */
function withoutCode(reading: Reading, codes: readonly Code[]): TextSelection | null {
  const pressed = pressedWherePossible(
    { textLength: reading.text.length, mostCharacters },
    codes,
    (some) => selectionWhenRight(reading, unwrapped(reading, some)),
    (some) => failingIn(reading, unwrapped(reading, some), some),
  );
  return pressed?.selection ?? null;
}

/** Where the caret goes, or the text with a pair of backticks more or less, or null when nothing can change. */
function toggleAtCaret(text: string, position: number): TextSelection | null {
  const reading = readingOf(text);
  const empty = emptyCodeAround(reading, position);
  if (empty !== null) {
    return caretAt(empty.start, text.slice(0, empty.start) + text.slice(empty.end));
  }
  const { untouchable, addresses } = marksOf(text);
  if ([...untouchable, ...addresses].some((block) => isAt(block, position))) {
    return null;
  }
  const caret = caretInWords(reading, position);
  const code = reading.codes.find((one) => isAt(one, caret));
  return code === undefined ? withEmptyCode(reading, caret) : pressedInCode(reading, code, caret);
}

/** At an end of the code the caret goes past it or comes back inside; elsewhere the code loses its backticks. */
function pressedInCode(reading: Reading, code: Code, caret: number): TextSelection | null {
  const { text } = reading;
  const { start, end, words } = code;
  if (caret === start) {
    return caretAt(words.start, text);
  }
  if (caret === end) {
    return caretAt(words.end, text);
  }
  if (caret >= words.end) {
    return caretAt(end, text);
  }
  if (caret <= words.start) {
    return caretAt(start, text);
  }
  const result = withoutCode(reading, [code]);
  return result === null ? null : caretAt(start + caret - words.start, result.text);
}

/**
 * Empty code is no code to Markdown, so the text is read with a letter in it. The letter can start a paragraph on a blank
 * line, or give the marks around it their pair, but the links, other phrases, code and markers of the text must stay as
 * they are without it.
 */
function withEmptyCode({ text, nodes }: Reading, caret: number): TextSelection | null {
  const typed = readingOf(`${text.slice(0, caret)}x${text.slice(caret)}`);
  const letter = { start: caret, end: caret + 1 };
  const isLetter = selectedPieces(typed, letter).some(
    ({ start, end }) => start === letter.start && end === letter.end,
  );
  const written = isLetter ? writtenWith(typed, [letter]) : undefined;
  const [piece] = written?.pieces ?? [];
  // A letter on a blank line can join the paragraphs around it, and so make code of the words in them.
  if (written === undefined || piece === undefined || piece.words.end - piece.words.start !== 1) {
    return null;
  }
  const read = readingOf(written.text);
  const { length } = written.text.slice(piece.start, piece.end);
  const moved = nodes.map(({ name, start, end }) => ({
    name,
    start: start >= caret ? start + length : start,
    end: end > caret ? end + length : end,
  }));
  const isMoved = (node: NamedRange) =>
    moved.some(
      ({ name, start, end }) => name === node.name && start === node.start && end === node.end,
    );
  const completed = read.containers.filter(
    (one) => one.name !== 'Link' && contains(one.words, piece) && !isMoved(one),
  );
  const isCompleted = ({ name, start, end }: NamedRange) =>
    completed.some(
      (one) =>
        (name === one.name && start === one.start && end === one.end) ||
        (phraseMarks.test(name) &&
          ((start === one.start && end === one.words.start) ||
            (start === one.words.end && end === one.end))),
    );
  const others = outside([piece], read.nodes).filter((node) => !isCompleted(node));
  const isRight =
    pieceChecker(read)(piece) &&
    isSame(blocksOf(outside([piece], read.nodes)), blocksOf(movedNodes(typed, written))) &&
    isSame(fixedOf(others), fixedOf(moved));
  const { start, end } = piece.words;
  const result = caretAt(start, written.text.slice(0, start) + written.text.slice(end));
  // Backticks further on can pair with the empty ones, and a second press would then not know them.
  return isRight && emptyCodeAround(readingOf(result.text), start) !== null ? result : null;
}

function blocksOf(nodes: readonly NamedRange[]): readonly NamedRange[] {
  return nodes.filter(({ name }) => aroundWords.test(name));
}

/** What a letter must not change: all but the lists, quotes and paragraphs that it can make longer. */
function fixedOf(nodes: readonly NamedRange[]): readonly NamedRange[] {
  return nodes.filter(({ name }) => !aroundWords.test(name) || lineMark.test(name));
}

function caretAt(caret: number, text: string): TextSelection {
  return { text, start: caret, end: caret };
}

function isAt({ start, end }: Range, position: number): boolean {
  return start <= position && position <= end;
}

/**
 * The caret moved out of an address, a picture, a mark or the spaces that break a line, and past the markers of its
 * line, which backticks would break.
 */
function caretInWords({ text, codes, blocks, gaps, nodes }: Reading, position: number): number {
  if (codes.some((code) => isAt(code, position))) {
    return position;
  }
  const marks = nodes.filter(({ name }) => phraseMarks.test(name));
  const atom = [...marksOf(text).atoms, ...marks].find(
    ({ start, end }) => start < position && position < end,
  );
  const lineStart = startOfLine(text, position);
  const wordsStart = wordsFinder(text)(lineStart);
  const block = blocks.find((one) => isAt(one, position));
  const closing = gaps.find(
    ({ name, start, end }) =>
      name === 'HeaderMark' &&
      block !== undefined &&
      text.slice(end, block.end).trim() === '' &&
      start <= position,
  );
  const beforeClosing = closing && text.slice(0, closing.start).trimEnd().length;
  const lineBreak = gaps.find(
    ({ name, start, end }) => name === 'HardBreak' && start < position && position < end,
  );
  const caret = Math.max(beforeClosing ?? lineBreak?.start ?? atom?.end ?? position, wordsStart);
  if (text.startsWith('\r\n', caret - 1)) {
    return caret - 1;
  }
  return isInsideCharacter(text, caret) ? caret + 1 : caret;
}

/** The backticks on both sides of a caret when they are no end of other code and make code of a letter typed there. */
function emptyCodeAround({ text, codes }: Reading, caret: number): Range | null {
  const isInCode = [...codes, ...marksOf(text).untouchable].some(
    ({ start, end }) => start < caret && caret < end,
  );
  if (isInCode || text[caret - 1] !== '`' || text[caret] !== '`') {
    return null;
  }
  const typed = readingOf(`${text.slice(0, caret)}x${text.slice(caret)}`);
  const code = typed.codes.find(({ words }) => words.start === caret && words.end === caret + 1);
  return code === undefined ? null : { start: code.start, end: code.end - 1 };
}

function readingOf(text: string): Reading {
  const codes: Code[] = [];
  const containers: Container[] = [];
  const atoms: Range[] = [];
  const gaps: NamedRange[] = [];
  const blocks: Range[] = [];
  const nodes: NamedRange[] = [];
  const { tree, addresses } = contentTree(text);
  tree.iterate({
    enter: ({ name, from, to, node }) => {
      const range = { name, start: from, end: to };
      nodes.push(range);
      const words = wrappedWords(node);
      if (words !== null) {
        containers.push({ ...range, words });
      } else if (name === 'InlineCode') {
        codes.push(codeOf(text, node));
      } else if (atomNames.has(name)) {
        atoms.push(range);
      } else if (gapNames.has(name)) {
        gaps.push(range);
      } else if (blockNames.test(name)) {
        blocks.push(range);
      }
    },
  });
  return { text, codes, containers, atoms, gaps, blocks, nodes, addresses };
}

function codeOf(text: string, { from, to, firstChild }: SyntaxNode): Code {
  const fence = (firstChild?.to ?? from) - from;
  const inside = text.slice(from + fence, to - fence);
  const isPadded = /^ [^]* $/.test(inside) && inside.trim() !== '';
  const padding = isPadded ? 1 : 0;
  return {
    start: from,
    end: to,
    fence,
    words: { start: from + fence + padding, end: to - fence - padding },
  };
}

/** The selected words of each line, apart where the selection crosses an end of a link or of a phrase. */
function selectedPieces(reading: Reading, selected: Range): readonly Range[] {
  const { text } = reading;
  const { addresses } = marksOf(text);
  const piecesOf = pieceFinder(reading);
  const whole = {
    start: selected.start - (isInsideCharacter(text, selected.start) ? 1 : 0),
    end: selected.end + (isInsideCharacter(text, selected.end) ? 1 : 0),
  };
  return wordLines(text)
    .map((line) => overlapOf(line, whole))
    .filter((line) => isFilled(line) && !addresses.some((address) => overlaps(address, line)))
    .flatMap(piecesOf);
}

function pieceFinder({
  text,
  atoms,
  containers,
  gaps,
}: Reading): (line: Range) => readonly Range[] {
  const atomsIn = finderOfThoseOver(atoms);
  const containersIn = finderOfThoseOver(containers);
  const gapsIn = finderOfThoseOver(gaps);
  return (line) => {
    const whole = spanOf(line, atomsIn(line));
    const crossed = containersIn(whole).filter((one) => !contains(whole, one));
    let pieces: readonly Range[] = [whole];
    for (const one of crossed) {
      pieces = pieces.flatMap((piece) => [...cut(piece, one), overlapOf(piece, one.words)]);
    }
    for (const gap of gapsIn(whole)) {
      // A picture among selected words becomes code with them.
      pieces = pieces.flatMap((piece) =>
        gap.name === 'Image' && contains(piece, gap) && !contains(gap, trimmed(text, piece))
          ? [piece]
          : cut(piece, gap),
      );
    }
    return pieces
      .map((piece) => trimmed(text, piece))
      .filter(isFilled)
      .sort((one, other) => one.start - other.start);
  };
}

function trimmed(text: string, { start, end }: Range): Range {
  const words = text.slice(start, end);
  const from = start + words.length - words.trimStart().length;
  return { start: from, end: Math.max(from, start + words.trimEnd().length) };
}

/** Tells whether a piece has code and no other words, whatever the marks around that code. */
function codedIn({ text, codes, containers }: Reading): (piece: Range) => boolean {
  const codesAt = finderOfThoseOver(codes);
  const isWord = new Uint8Array(text.length).fill(1);
  containers.forEach(({ start, end, words }) => {
    isWord.fill(0, start, words.start).fill(0, words.end, end);
  });
  codes.forEach(({ start, end }) => isWord.fill(0, start, end));
  return ({ start, end }) => {
    if (codesAt({ start, end }).length === 0) {
      return false;
    }
    for (let position = start; position < end; position += 1) {
      if (isWord[position] === 1 && /\S/.test(text.charAt(position))) {
        return false;
      }
    }
    return true;
  };
}

function codesIn({ codes }: Reading, pieces: readonly Range[]): readonly Code[] {
  return [...new Set(pieces.flatMap(finderOfThoseOver(codes)))];
}

/** The text without the backticks of some code. */
function unwrapped({ text }: Reading, sources: readonly Code[]): Written {
  const pieces: Code[] = [];
  let result = '';
  let copied = 0;
  for (const { start, end, words } of sources) {
    result += text.slice(copied, start);
    const range = { start: result.length, end: result.length + words.end - words.start };
    pieces.push({ ...range, words: range, fence: 0 });
    result += text.slice(words.start, words.end);
    copied = end;
  }
  return { text: result + text.slice(copied), pieces, sources };
}

/** The changed text with the changed words selected, or null when Markdown reads anything else in it differently. */
function selectionWhenRight(reading: Reading, written: Written): TextSelection | null {
  const { text, pieces } = written;
  const read = readingOf(text);
  const [first] = pieces;
  const last = pieces.at(-1);
  const isRight =
    first !== undefined &&
    last !== undefined &&
    pieces.every(pieceChecker(read)) &&
    isSame(outside(pieces, read.nodes), movedNodes(reading, written));
  return isRight ? { text, start: first.words.start, end: last.words.end } : null;
}

/** Which of the selected ranges Markdown does not read as planned, or on whose lines it reads something else. */
function failingIn<T extends Range>(
  reading: Reading,
  written: Written,
  selected: readonly T[],
): readonly T[] {
  const { text, pieces, sources } = written;
  const read = readingOf(text);
  const isRead = pieceChecker(read);
  const nodesBefore = movedNodes(reading, written);
  const nodesAfter = outside(pieces, read.nodes);
  const before = byLine(text, nodesBefore);
  const after = byLine(text, nodesAfter);
  const changedAt = finderOfThoseOver(changed(nodesBefore, nodesAfter));
  const marksAt = finderOfThoseOver(read.nodes.filter(({ name }) => lineMark.test(name)));
  const unhiding = finderOfThoseOver(unhidingUses(reading, read));
  const hiding = finderOfThoseOver(hidingUses(reading, read));
  // A list of several pieces starts on the line of the first, but each that starts an item makes it.
  const startsBlock = pieces.map(
    (piece) => marksAt(piece).length > 0 && changedAt(piece).length > 0,
  );
  const isWrong = startsBlock.includes(true)
    ? startsBlock
    : pieces.map((piece, index) => {
        const lines = [startOfLine(text, piece.start), startOfLine(text, piece.end)];
        return (
          !isRead(piece) ||
          unhiding(sources[index] ?? piece).length > 0 ||
          hiding(piece).length > 0 ||
          lines.some((line) => before.get(line) !== after.get(line))
        );
      });
  const sourcesAt = finderOfThoseOver(
    sources.map(({ start, end }, index) => ({ start, end, index })),
  );
  return selected.filter((one) => sourcesAt(one).some(({ index }) => isWrong[index]));
}

/** Of each address that no link uses any more, the last link that did: with that one left alone it stays hidden. */
function unhidingUses(before: Reading, after: Reading): readonly Range[] {
  return byStart(addressesOnlyIn(before, after).flatMap(({ uses }) => rangesOf(uses.slice(-1))));
}

/** The links that hide a line which was text before. */
function hidingUses(before: Reading, after: Reading): readonly Range[] {
  return byStart(addressesOnlyIn(after, before).flatMap(({ uses }) => rangesOf(uses)));
}

function addressesOnlyIn(one: Reading, other: Reading): readonly Address[] {
  const labels = new Set(other.addresses.map(({ label }) => label));
  return one.addresses.filter(({ label }) => !labels.has(label));
}

function rangesOf(parts: Address['uses']): readonly Range[] {
  return parts.map(({ from, to }) => ({ start: from, end: to }));
}

function byStart<T extends Range>(ranges: readonly T[]): readonly T[] {
  return [...ranges].sort((one, other) => one.start - other.start);
}

/** What is only in one of two readings, in the order it starts. */
function changed(one: readonly NamedRange[], other: readonly NamedRange[]): readonly NamedRange[] {
  const [inOne, inOther] = [new Set(one.map(shown)), new Set(other.map(shown))];
  return byStart([
    ...one.filter((node) => !inOther.has(shown(node))),
    ...other.filter((node) => !inOne.has(shown(node))),
  ]);
}

function isSame(one: readonly NamedRange[], other: readonly NamedRange[]): boolean {
  return one.map(shown).join() === other.map(shown).join();
}

/** For the start of each line what starts on it. */
function byLine(text: string, nodes: readonly NamedRange[]): ReadonlyMap<number, string> {
  const lines = new Map<number, string>();
  for (const node of nodes) {
    const line = startOfLine(text, node.start);
    lines.set(line, `${lines.get(line) ?? ''}${shown(node)},`);
  }
  return lines;
}

function shown({ name, start, end }: NamedRange): string {
  return [name, start, end].join(' ');
}

/** Tells whether a piece is code as planned, or for one without backticks whether it still has words. */
function pieceChecker({ text, codes, nodes }: Reading): (piece: Code) => boolean {
  const read = new Set(codes.map(({ start, end, fence }) => [start, end, fence].join()));
  const marksAt = finderOfThoseOver(
    nodes.filter(({ name }) => lineMark.test(name) || name === 'TaskMarker'),
  );
  const lengthOf = (range: Range) => text.slice(range.start, range.end).replace(/\s/g, '').length;
  return (piece) => {
    const { start, end, fence } = piece;
    if (fence > 0) {
      return read.has([start, end, fence].join());
    }
    const marks = marksAt(piece).map((mark) => overlapOf(mark, piece));
    const marked = marks.reduce((length, mark) => length + lengthOf(mark), 0);
    return lengthOf(piece) > marked;
  };
}

/** What Markdown reads outside some pieces, and the blocks in them that could not become code again. */
function outside(pieces: readonly Range[], nodes: readonly NamedRange[]): readonly NamedRange[] {
  const piecesAt = finderOfThoseOver(pieces);
  return nodes.filter(
    (node) => wordless.test(node.name) || !piecesAt(node).some((piece) => contains(piece, node)),
  );
}

/** What Markdown read outside the pieces before the press, at the places where that stands after it. */
function movedNodes({ nodes }: Reading, { text, pieces, sources }: Written): readonly NamedRange[] {
  const sourceEnds = sources.map(({ end }) => end);
  const moved = (position: number) => {
    const before = firstFrom(sourceEnds, position + 1);
    return position + (pieces[before - 1]?.end ?? 0) - (sources[before - 1]?.end ?? 0);
  };
  const unwrapped = pieces.filter(({ fence }) => fence === 0);
  const starts = new Set(unwrapped.map(({ start }) => start));
  const ends = new Set(unwrapped.map(({ end }) => end));
  // Spaces at an end of code come before the paragraph, or join the break of the line, once the backticks are gone.
  const startOf = (name: string, start: number) => {
    if (/^(?:Paragraph|SetextHeading\d)$/.test(name) && starts.has(start)) {
      return start + (/^\s*/.exec(text.slice(start))?.[0].length ?? 0);
    }
    return name === 'HardBreak' && ends.has(start) && text[start] === ' '
      ? text.slice(0, start).trimEnd().length
      : start;
  };
  return outside(sources, nodes).map(({ name, start, end }) => ({
    name,
    start: startOf(name, moved(start)),
    end: moved(end),
  }));
}

function writtenWith(reading: Reading, pieces: readonly Range[]): Written {
  const { text } = reading;
  const codesAt = finderOfThoseOver(reading.codes);
  const blocksAt = finderOfThoseOver(reading.blocks);
  const sources = sourcesOf(reading, pieces);
  const loose = looseBackticks(reading);
  const codes: Code[] = [];
  let result = '';
  let copied = 0;
  let blockStart = 0;
  let nextLoose = 0;
  let looseBefore = new Set<number>();
  const passLoose = (end: number, isCode: boolean) => {
    for (; (loose[nextLoose]?.start ?? Infinity) < end; nextLoose += 1) {
      const { start, end: looseEnd } = loose[nextLoose] ?? { start: 0, end: 0 };
      if (start >= blockStart && !isCode) {
        looseBefore.add(looseEnd - start);
      }
    }
  };
  for (const source of sources) {
    const start = blocksAt(source)[0]?.start ?? source.start;
    if (start !== blockStart) {
      blockStart = start;
      looseBefore = new Set();
    }
    passLoose(source.start, false);
    passLoose(source.end, true);
    result += text.slice(copied, source.start);
    const inside = codesAt(source);
    const { written, words, fence } = source.isCode
      ? asWritten(text, inside[0] ?? { ...source, words: source, fence: 0 })
      : fenced(wordsIn(text, source, inside), looseBefore);
    codes.push({
      start: result.length,
      end: result.length + written.length,
      words: { start: result.length + words.start, end: result.length + words.end },
      fence,
    });
    result += written;
    copied = source.end;
  }
  return { text: result + text.slice(copied), pieces: codes, sources };
}

/** One piece of code, as it is written, and where in that its words stand. */
interface Fenced {
  readonly written: string;
  readonly words: Range;
  readonly fence: number;
}

function asWritten(text: string, { start, end, words, fence }: Code): Fenced {
  return {
    written: text.slice(start, end),
    words: { start: words.start - start, end: words.end - start },
    fence,
  };
}

/** Words between the fewest backticks that neither the words nor those before them hold, which would pair with them. */
function fenced(words: string, looseBefore: ReadonlySet<number>): Fenced {
  const taken = new Set([...looseBefore, ...[...words.matchAll(/`+/g)].map(([run]) => run.length)]);
  let fence = 1;
  while (taken.has(fence)) {
    fence += 1;
  }
  const isPadded = /^`|`$|^[ \n][^]*[ \n]$/.test(words);
  const opening = '`'.repeat(fence) + (isPadded ? ' ' : '');
  const closing = (isPadded ? ' ' : '') + '`'.repeat(fence);
  return {
    written: opening + words + closing,
    words: { start: opening.length, end: opening.length + words.length },
    fence,
  };
}

/** The words of a range without the backticks of the code in it. */
function wordsIn(text: string, range: Range, codes: readonly Code[]): string {
  let words = '';
  let copied = range.start;
  for (const code of codes) {
    words += text.slice(copied, code.start) + text.slice(code.words.start, code.words.end);
    copied = code.end;
  }
  return words + text.slice(copied, range.end);
}

interface Source extends Range {
  /** Whether it is one piece of code already, which stays as it is written. */
  readonly isCode: boolean;
}

/** The pieces with all the code that they touch, those that then touch each other as one. */
function sourcesOf(reading: Reading, pieces: readonly Range[]): readonly Source[] {
  const isCoded = codedIn(reading);
  const codesAt = finderOfThoseOver(reading.codes);
  const added = pieces
    .filter((piece) => !isCoded(piece))
    .map(({ start, end }) => {
      const touched = codesAt({ start: start - 1, end: end + 1 });
      return { ...spanOf({ start, end }, touched), isCode: false };
    });
  const kept = codesIn(reading, pieces.filter(isCoded)).map(({ start, end }) => ({
    start,
    end,
    isCode: true,
  }));
  const sources: Source[] = [];
  for (const source of [...added, ...kept].sort((one, other) => one.start - other.start)) {
    const last = sources.at(-1);
    if (last !== undefined && source.start < last.end) {
      const end = Math.max(last.end, source.end);
      sources[sources.length - 1] = { start: last.start, end, isCode: false };
    } else {
      sources.push(source);
    }
  }
  return sources;
}

/** The backticks outside code, without those that a backslash makes text. */
function looseBackticks({ text, codes }: Reading): readonly Range[] {
  const codesAt = finderOfThoseOver(codes);
  return [...text.matchAll(/\\[^]|`+/g)]
    .filter(([run]) => run.startsWith('`'))
    .map(({ index, 0: run }) => ({ start: index, end: index + run.length }))
    .filter((run) => codesAt(run).length === 0);
}
