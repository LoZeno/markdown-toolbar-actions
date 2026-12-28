import type { SyntaxNode } from '@lezer/common';
import { contentTree } from './contentTree.js';
import { lengthOfLineMarkers, startOfLine, wordLines } from './lines.js';
import { pressedWherePossible } from './linesPressed.js';
import { marksOf, type NamedRange, type Range } from './markdownTree.js';
import { contains, cut, isFilled, overlapFinder, overlapOf, overlaps } from './ranges.js';
import type { TextSelection } from './textSelection.js';

/** Code in a line, from its first backtick to its last, and the words between, without the spaces Markdown leaves out. */
interface Code extends Range {
  readonly words: Range;
  readonly fence: number;
}

/** A link or a phrase in bold or italics, and the words between its ends. */
interface Container extends Range {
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
}

/** A text with the selected words as code. */
interface Written {
  readonly text: string;
  /** Where each piece of selected code stands in it, and where its words stood before. */
  readonly codes: readonly Code[];
  readonly sources: readonly Range[];
}

const containerNames = new Set(['Emphasis', 'StrongEmphasis', 'Link']);
const atomNames = new Set(['Autolink', 'Entity', 'Escape']);
const gapNames = new Set(['Image', 'HardBreak', 'HeaderMark', 'ListMark']);
const blockNames = /^(?:Paragraph|ATXHeading\d|SetextHeading\d)$/;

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
        pieces,
        (some) => withCode(reading, some),
        (some) => failingPieces(reading, some),
      );
  // Lines that cannot become code do not count, so a second press takes the backticks from the others.
  if (added !== null && !added.lines.every(isCoded)) {
    return added.selection;
  }
  const coded = pieces.filter(isCoded);
  return coded.length === 0 ? selection : withoutCode(reading, codesIn(reading, coded));
}

/** Where the caret goes, or the text with a pair of backticks more or less, or null when nothing can change. */
function toggleAtCaret(text: string, position: number): TextSelection | null {
  const empty = emptyCodeAround(text, position);
  if (empty !== null) {
    return caretAt(empty.start, text.slice(0, empty.start) + text.slice(empty.end));
  }
  const reading = readingOf(text);
  const { untouchable, addresses } = marksOf(text);
  if ([...untouchable, ...addresses].some((block) => isAt(block, position))) {
    return null;
  }
  const caret = caretInWords(reading, position);
  const code = reading.codes.find((one) => isAt(one, caret));
  return code === undefined ? withEmptyCode(text, caret) : pressedInCode(reading, code, caret);
}

/** At an end of the code the caret goes past it or comes back inside; elsewhere the code loses its backticks. */
function pressedInCode(reading: Reading, code: Code, caret: number): TextSelection {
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
  return caretAt(start + caret - words.start, withoutCode(reading, [code]).text);
}

/** Empty code is no code to Markdown, so the text is read with a letter in it. */
function withEmptyCode(text: string, caret: number): TextSelection | null {
  const typed = readingOf(`${text.slice(0, caret)}x${text.slice(caret)}`);
  const letter = { start: caret, end: caret + 1 };
  const isLetter = selectedPieces(typed, letter).some(
    ({ start, end }) => start === letter.start && end === letter.end,
  );
  const result = isLetter ? withCode(typed, [letter]) : null;
  // A letter on a blank line can join the paragraphs around it, and so make code of the words in them.
  return result === null || result.end - result.start !== 1
    ? null
    : caretAt(result.start, result.text.slice(0, result.start) + result.text.slice(result.end));
}

function caretAt(caret: number, text: string): TextSelection {
  return { text, start: caret, end: caret };
}

function isAt({ start, end }: Range, position: number): boolean {
  return start <= position && position <= end;
}

/** The caret moved out of an address or a picture, and past the markers of its line, which backticks would break. */
function caretInWords({ text, codes }: Reading, position: number): number {
  if (codes.some((code) => isAt(code, position))) {
    return position;
  }
  const atom = marksOf(text).atoms.find(({ start, end }) => start < position && position < end);
  const lineStart = startOfLine(text, position);
  const markers = lengthOfLineMarkers(text.slice(lineStart).split('\n', 1)[0] ?? '');
  const caret = Math.max(atom?.end ?? position, lineStart + markers);
  return isInsideCharacter(text, caret) ? caret + 1 : caret;
}

/** Whether a position stands between the two halves of a character such as an emoji. */
function isInsideCharacter(text: string, position: number): boolean {
  return (text.codePointAt(position - 1) ?? 0) > 0xffff;
}

/** The backticks on both sides of a caret when they make code of a letter typed there. */
function emptyCodeAround(text: string, caret: number): Range | null {
  if (text[caret - 1] !== '`' || text[caret] !== '`') {
    return null;
  }
  const { codes } = readingOf(`${text.slice(0, caret)}x${text.slice(caret)}`);
  const code = codes.find(({ words }) => words.start === caret && words.end === caret + 1);
  return code === undefined ? null : { start: code.start, end: code.end - 1 };
}

function readingOf(text: string): Reading {
  const codes: Code[] = [];
  const containers: Container[] = [];
  const atoms: Range[] = [];
  const gaps: NamedRange[] = [];
  const blocks: Range[] = [];
  const nodes: NamedRange[] = [];
  contentTree(text).tree.iterate({
    enter: ({ name, from, to, node }) => {
      const range = { name, start: from, end: to };
      nodes.push(range);
      if (name === 'InlineCode') {
        codes.push(codeOf(text, node));
      } else if (containerNames.has(name)) {
        const [open, close] = node.getChildren(name === 'Link' ? 'LinkMark' : 'EmphasisMark');
        containers.push({ ...range, words: { start: open?.to ?? from, end: close?.from ?? to } });
      } else if (atomNames.has(name)) {
        atoms.push(range);
      } else if (gapNames.has(name)) {
        gaps.push(range);
      } else if (blockNames.test(name)) {
        blocks.push(range);
      }
    },
  });
  return { text, codes, containers, atoms, gaps, blocks, nodes };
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
  const atomsIn = overlapFinder(atoms);
  const containersIn = overlapFinder(containers);
  const gapsIn = overlapFinder(gaps);
  return (line) => {
    const touched = [line, ...atomsIn(line)];
    const whole = {
      start: Math.min(...touched.map(({ start }) => start)),
      end: Math.max(...touched.map(({ end }) => end)),
    };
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

/** Tells whether all words of a piece are code, whatever the marks around that code. */
function codedIn({ text, codes, containers }: Reading): (piece: Range) => boolean {
  const isWord = new Uint8Array(text.length).fill(1);
  containers.forEach(({ start, end, words }) => {
    isWord.fill(0, start, words.start).fill(0, words.end, end);
  });
  codes.forEach(({ start, end }) => isWord.fill(0, start, end));
  return ({ start, end }) => {
    for (let position = start; position < end; position += 1) {
      if (isWord[position] === 1 && /\S/.test(text.charAt(position))) {
        return false;
      }
    }
    return true;
  };
}

function codesIn({ codes }: Reading, pieces: readonly Range[]): readonly Code[] {
  return [...new Set(pieces.flatMap(overlapFinder(codes)))];
}

function withoutCode({ text }: Reading, codes: readonly Code[]): TextSelection {
  const start = codes[0]?.start ?? 0;
  const end = codes.at(-1)?.end ?? start;
  const words = wordsIn(text, { start, end }, codes);
  return {
    text: text.slice(0, start) + words + text.slice(end),
    start,
    end: start + words.length,
  };
}

/** The text with the pieces as code, or null when Markdown does not read exactly that. */
function withCode(reading: Reading, pieces: readonly Range[]): TextSelection | null {
  const written = writtenWith(reading, pieces);
  const { nodes, codes } = readingOf(written.text);
  const [first] = written.codes;
  const last = written.codes.at(-1);
  const isRight =
    first !== undefined &&
    last !== undefined &&
    written.codes.every(codeChecker(codes)) &&
    outside(written.codes, nodes).map(shown).join() ===
      outside(written.codes, movedNodes(reading, written)).map(shown).join();
  return isRight ? { text: written.text, start: first.words.start, end: last.words.end } : null;
}

/** The pieces that Markdown does not read as code, or on whose lines it reads something else than before. */
function failingPieces(reading: Reading, pieces: readonly Range[]): readonly Range[] {
  const written = writtenWith(reading, pieces);
  const { nodes, codes } = readingOf(written.text);
  const isRead = codeChecker(codes);
  const before = byLine(written.text, outside(written.codes, movedNodes(reading, written)));
  const after = byLine(written.text, outside(written.codes, nodes));
  const isWrong = written.codes.map((code) => {
    const lines = [startOfLine(written.text, code.start), startOfLine(written.text, code.end)];
    return !isRead(code) || lines.some((line) => before.get(line) !== after.get(line));
  });
  const sourcesAt = overlapFinder(written.sources.map((source, index) => ({ ...source, index })));
  return pieces.filter((piece) => sourcesAt(piece).some(({ index }) => isWrong[index]));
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

function codeChecker(codes: readonly Code[]): (code: Code) => boolean {
  const read = new Set(codes.map(({ start, end, fence }) => [start, end, fence].join()));
  return ({ start, end, fence }) => read.has([start, end, fence].join());
}

/** What Markdown reads outside some code. */
function outside(codes: readonly Range[], nodes: readonly NamedRange[]): readonly NamedRange[] {
  const codesAt = overlapFinder(codes);
  return nodes.filter((node) => !codesAt(node).some((code) => contains(code, node)));
}

/** How many of the ranges, which do not overlap, end at a position or before it. */
function countUntil(ranges: readonly Range[], position: number): number {
  let low = 0;
  let high = ranges.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((ranges[middle]?.end ?? 0) <= position) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
}

/** What Markdown read outside the code before the press, at the places where that stands after it. */
function movedNodes({ nodes }: Reading, { codes, sources }: Written): readonly NamedRange[] {
  const moved = (position: number) => {
    const before = countUntil(sources, position);
    return position + (codes[before - 1]?.end ?? 0) - (sources[before - 1]?.end ?? 0);
  };
  return outside(sources, nodes).map(({ name, start, end }) => ({
    name,
    start: moved(start),
    end: moved(end),
  }));
}

function writtenWith(reading: Reading, pieces: readonly Range[]): Written {
  const { text } = reading;
  const codesAt = overlapFinder(reading.codes);
  const blocksAt = overlapFinder(reading.blocks);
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
  return { text: result + text.slice(copied), codes, sources };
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
  const codesAt = overlapFinder(reading.codes);
  const added = pieces
    .filter((piece) => !isCoded(piece))
    .map(({ start, end }) => {
      const touched = [{ start, end }, ...codesAt({ start: start - 1, end: end + 1 })];
      return {
        start: Math.min(...touched.map((one) => one.start)),
        end: Math.max(...touched.map((one) => one.end)),
        isCode: false,
      };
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
  const codesAt = overlapFinder(codes);
  return [...text.matchAll(/\\[^]|`+/g)]
    .filter(([run]) => run.startsWith('`'))
    .map(({ index, 0: run }) => ({ start: index, end: index + run.length }))
    .filter((run) => codesAt(run).length === 0);
}
