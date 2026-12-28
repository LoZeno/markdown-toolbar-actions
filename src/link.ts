import type { SyntaxNode } from '@lezer/common';
import { withWholeCharacters } from './characters.js';
import { contentTree } from './contentTree.js';
import { endOfWordsAbove, startOfLine, wordsFinder } from './lines.js';
import { pressedWherePossible } from './linesPressed.js';
import { marksOf, type NamedRange, type Range } from './markdownTree.js';
import { contains, firstFrom, overlaps } from './ranges.js';
import type { TextSelection } from './textSelection.js';

/** What stands for the words or the address of a link until the writer types them. */
const wordsToType = 'text';
const addressToType = 'url';

/** How many characters a press may read, all reads of the text together, to find the links that have to stay. */
const mostCharacters = 10_000_000;

/** A mail address or a site without its protocol, which a link would take for a page of the site it is on. */
const unfinishedAddresses = [
  { address: /^[^\s@/?#:]+@[^\s@/?#]+\.[a-z]{2,}$/i, before: 'mailto:' },
  { address: /^www\.\S+$/i, before: 'https://' },
];

const addresses = [
  ...unfinishedAddresses.map(({ address }) => address),
  /^[a-z][a-z\d+.-]*:\/\/\S+$/i,
  /^(?:mailto|tel):\S+$/i,
  // A page or a part of one on the same site.
  /^(?:\.{0,2}\/|#)\S+$/,
  // A site or a file without the rest of its address, as in `example.com/a` or `readme.md`.
  /^[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)*\.[a-z]{2,}(?::\d+)?(?:[/?#]\S*)?$/iu,
];

/** Blocks and markers that are no longer the same with a link right before or after them. */
const brokenAtEnds = /^(?:ListMark|HeaderMark|HorizontalRule|LinkReference|FencedCode)$/;

/** What an address can hold as text, such as the marks in `https://x.invalid/*a*`, unlike a block it would start. */
const inline =
  /^(?:Emphasis|StrongEmphasis|EmphasisMark|Escape|Entity|InlineCode|CodeMark|Autolink|Link|LinkMark|LinkLabel|LinkTitle|Image|URL|HTMLTag|Comment|ProcessingInstruction|HardBreak)$/;

interface Link extends Range {
  /** What stays of it when it goes: its words, or its address when the words are still to be typed. */
  readonly kept: Range;
  readonly keeps: 'words' | 'address' | 'nothing';
}

/** A part of a text and what takes its place. */
interface Edit extends Range {
  readonly written: string;
}

/**
 * Makes a link of the selected address or words, or puts one at the caret, and selects what the writer still has to
 * type. When the selection touches links, or the caret is in one, takes those away instead.
 */
export function toggleLink(pressed: TextSelection): TextSelection {
  const selection = withWholeCharacters(pressed);
  const { text, start, end } = selection;
  const links = linksIn(selection).filter((link) =>
    start === end ? link.start < start && start < link.end : overlaps(link, selection),
  );
  if (links.length === 0) {
    return withLink(selection) ?? pressed;
  }
  const removed = pressedWherePossible(
    { textLength: text.length, mostCharacters },
    links,
    (some) => withoutLinks(selection, some),
    (some) => linksToKeep(text, some),
  );
  return removed?.selection ?? pressed;
}

/** The links of a text, except those in the description of a picture, which nobody sees as links. */
function linksIn(selection: TextSelection): readonly Link[] {
  const links: Link[] = [];
  const { tree, misread } = contentTree(selection.text);
  tree.iterate({
    enter: ({ name, from, node }) => {
      const link = name === 'Link' && !misread.has(from) ? linkOf(selection, node) : null;
      if (link !== null) {
        links.push(link);
      }
      return name !== 'Image';
    },
  });
  return links;
}

function linkOf({ text, end }: TextSelection, node: SyntaxNode): Link | null {
  const [open, close] = node.getChildren('LinkMark');
  if (open === undefined || close === undefined) {
    return null;
  }
  const whole = { start: node.from, end: node.to };
  const words = { start: open.to, end: close.from };
  const target = node.getChild('URL');
  const written = text.slice(words.start, words.end);
  if (target === null || (/[^ \t\r\n]/.test(written) && written !== wordsToType)) {
    return { ...whole, kept: words, keeps: 'words' };
  }
  const isInBrackets = text[target.from] === '<';
  const kept = {
    start: target.from + (isInBrackets ? 1 : 0),
    end: target.to - (isInBrackets ? 1 : 0),
  };
  if (text.slice(kept.start, kept.end) !== addressToType) {
    return { ...whole, kept, keeps: 'address' };
  }
  // The press selects the address when the words were there before it, also when they are the same as the ones to type.
  return end > words.end
    ? { ...whole, kept: words, keeps: 'words' }
    : { ...whole, kept: { start: node.from, end: node.from }, keeps: 'nothing' };
}

function withLink(selection: TextSelection): TextSelection | null {
  const { text, start, end, isAutolink } = withoutAngleBrackets({
    ...selection,
    ...wordsSelected(selection),
  });
  const selected = text.slice(start, end);
  const isAddress =
    isAutolink || (!selected.includes('`') && addresses.some((address) => address.test(selected)));
  const plain = isAddress ? finished(selected, isAutolink) : selected;
  const target = isAddress ? addressAsWritten(plain) : addressToType;
  if (target === null || holdsLink(text, { start, end })) {
    return null;
  }
  const hasWords = !isAddress && selected !== '';
  const words = hasWords ? selected : wordsToType;
  const written = `[${words}](${target})`;
  const linkEnd = start + written.length;
  const typed = hasWords
    ? { start: linkEnd - 1 - target.length, end: linkEnd - 1 }
    : { start: start + 1, end: start + 1 + words.length };
  const result = { text: text.slice(0, start) + written + text.slice(end), ...typed };
  const link = linksIn(result).find((one) => one.start === start && one.end === linkEnd);
  return link !== undefined &&
    changesOnlyLinks(result.text, [link], text.slice(0, start) + plain + text.slice(end)) &&
    (start < end || breaksNothingAt(start, text, link, result.text))
    ? result
    : null;
}

/** Whether all that Markdown finds around a caret, such as a picture, is still around the link that is there now. */
function breaksNothingAt(caret: number, text: string, link: Range, linked: string): boolean {
  const around = new Set(
    nodesOf(linked)
      .filter((node) => contains(node, link))
      .map(({ name }) => name),
  );
  return nodesOf(text)
    .filter(
      ({ name, start, end }) =>
        (start < caret && caret < end) ||
        (brokenAtEnds.test(name) && (start === caret || caret === end)),
    )
    .every(({ name }) => around.has(name));
}

/** Whether words hold a link, also in the description of a picture, which no other link can go around. */
function holdsLink(text: string, words: Range): boolean {
  return nodesOf(text).some(
    (node) => (node.name === 'Link' || node.name === 'Autolink') && contains(words, node),
  );
}

/** An address between `<` and `>` is a link already, so it leaves those when it gets words. */
function withoutAngleBrackets(
  selection: TextSelection,
): TextSelection & { readonly isAutolink: boolean } {
  const { text } = selection;
  const link = marksOf(text).others.find(
    (one) =>
      one.name === 'Autolink' &&
      contains(one, selection) &&
      contains(selection, { start: one.start + 1, end: one.end - 1 }),
  );
  return link === undefined
    ? { ...selection, isAutolink: false }
    : {
        isAutolink: true,
        text:
          text.slice(0, link.start) +
          text.slice(link.start + 1, link.end - 1) +
          text.slice(link.end),
        start: link.start,
        end: link.end - 2,
      };
}

/** The selection without the spaces and line markers at its ends and the closing markers of a heading. */
function wordsSelected({ text, start, end }: TextSelection): Range {
  const startOfWords = wordsFinder(text);
  const from = start + (/^[ \t\r\n]*/.exec(text.slice(start, end))?.[0].length ?? 0);
  const afterMarkers = Math.max(from, startOfWords(startOfLine(text, from)));
  // Spaces such as the no-break one are words, and a carriage return belongs to the end of its line.
  const notBlank = text.slice(from, afterMarkers).search(/[^\S \t\n]/);
  const wordsStart = notBlank < 0 ? afterMarkers : from + notBlank;
  const lastWord = endOfWordsAbove(text, end);
  const closing = marksOf(text).others.find(
    (one) => one.name === 'HeaderMark' && one.start < lastWord && lastWord <= one.end,
  );
  let wordsEnd = endOfWordsAbove(text, closing?.start ?? lastWord);
  let lastLine = startOfLine(text, wordsEnd);
  while (lastLine > wordsStart && startOfWords(lastLine) >= wordsEnd) {
    wordsEnd = endOfWordsAbove(text, lastLine);
    lastLine = startOfLine(text, wordsEnd);
  }
  return { start: wordsStart, end: Math.max(wordsStart, wordsEnd) };
}

/** The address with the protocol it needs; one between angle brackets without any is a mail address. */
function finished(address: string, isAutolink: boolean): string {
  if (isAutolink) {
    return /^[a-z][a-z\d+.-]+:/i.test(address) ? address : `mailto:${address}`;
  }
  const before = unfinishedAddresses.find((one) => one.address.test(address))?.before ?? '';
  return `${before}${address}`;
}

/** The address as a link can hold it, in angle brackets when its own brackets would end the link, or null. */
function addressAsWritten(selected: string): string | null {
  if (hasPairedBrackets(selected)) {
    return selected;
  }
  return /[<>]/.test(selected) ? null : `<${selected}>`;
}

function hasPairedBrackets(selected: string): boolean {
  let open = 0;
  for (const character of selected) {
    open += character === '(' ? 1 : 0;
    open -= character === ')' ? 1 : 0;
    if (open < 0) {
      return false;
    }
  }
  return open === 0;
}

function withoutLinks(selection: TextSelection, links: readonly Link[]): TextSelection | null {
  const { text } = selection;
  const edits = links.flatMap((link) => editsOf(link));
  const written = edited(text, edits);
  if (!changesOnlyLinks(text, links, written)) {
    return null;
  }
  const moved = moverOver(edits);
  if (selection.start === selection.end) {
    const caret = moved(selection.start);
    return { text: written, start: caret, end: caret };
  }
  const first = links.find((link) => link.start <= selection.start && selection.start < link.end);
  const last = links.find((link) => link.start < selection.end && selection.end <= link.end);
  return {
    text: written,
    start: moved(first?.start ?? selection.start),
    end: moved(last?.end ?? selection.end),
  };
}

/** The links beside what would read differently if all of some links went at once, to be left out together. */
function linksToKeep(text: string, links: readonly Link[]): readonly Link[] {
  const { before, after, typed, moved } = readingsOf(
    text,
    links,
    edited(text, links.flatMap(editsOf)),
  );
  const starts = links.map(({ start }) => moved(start));
  const kept = new Set(lastUsesOfAddresses(text, links));
  for (const { start } of innermost(differencesOf(before, after))) {
    const next = firstFrom(starts, start + 1);
    const line = startOfLine(typed, start);
    const beside = [next - 1, next].find(
      (index) => startOfLine(typed, starts[index] ?? typed.length + 1) === line,
    );
    const link = beside === undefined ? undefined : links[beside];
    if (link !== undefined) {
      kept.add(link);
    }
  }
  return [...kept];
}

/** For each line with an address that only some links use, the last of those, as the line is text without them. */
function lastUsesOfAddresses(text: string, links: readonly Link[]): readonly Link[] {
  const byStart = new Map(links.map((link) => [link.start, link]));
  return contentTree(text).addresses.flatMap(({ uses }) => {
    const users = uses.map(({ from }) => byStart.get(from));
    const last = users.at(-1);
    return last === undefined || users.includes(undefined) ? [] : [last];
  });
}

/** What only one of two readings has, in the order of the text; a node that only ends elsewhere is in both. */
function differencesOf(
  before: readonly NamedRange[],
  after: readonly NamedRange[],
): readonly NamedRange[] {
  const placesOf = (nodes: readonly NamedRange[]) =>
    new Set(nodes.map(({ name, start }) => `${name} ${start}`));
  const placesBefore = placesOf(before);
  const placesAfter = placesOf(after);
  return [
    ...before.filter(({ name, start }) => !placesAfter.has(`${name} ${start}`)),
    ...after.filter(({ name, start }) => !placesBefore.has(`${name} ${start}`)),
  ].sort((one, other) => one.start - other.start || other.end - one.end);
}

/** The nodes without those right around another one, which start where nothing may have changed. */
function innermost(nodes: readonly NamedRange[]): readonly NamedRange[] {
  return nodes.filter((node, index) => {
    const next = nodes[index + 1];
    return next === undefined || !contains(node, next);
  });
}

/** What goes with a link, before and after what stays of it. */
function editsOf({ start, end, kept }: Link): readonly Edit[] {
  return [
    { start, end: kept.start, written: '' },
    { start: kept.end, end, written: '' },
  ];
}

function edited(text: string, edits: readonly Edit[]): string {
  let result = '';
  let position = 0;
  for (const { start, end, written } of edits) {
    result += text.slice(position, start) + written;
    position = end;
  }
  return result + text.slice(position);
}

/** Tells where a position of a text goes with the edits; one inside an edit goes to its end. */
function moverOver(edits: readonly Edit[]): (position: number) => number {
  const starts = edits.map(({ start }) => start);
  let shift = 0;
  const shifts = edits.map(({ start, end, written }) => {
    shift += written.length - (end - start);
    return shift;
  });
  return (position) => {
    const count = firstFrom(starts, position);
    const last = edits[count - 1];
    return last === undefined ? position : Math.max(position, last.end) + (shifts[count - 1] ?? 0);
  };
}

/** Whether Markdown finds the same in a text with links as in the text without them, apart from the links. */
function changesOnlyLinks(linked: string, links: readonly Link[], plain: string): boolean {
  const { before, after } = readingsOf(linked, links, plain);
  return JSON.stringify(before) === JSON.stringify(after);
}

/** What Markdown finds in a text with links and in the one without them, apart from the links. */
interface Readings {
  /** The nodes of the text with links, at the places where they are without them. */
  readonly before: readonly NamedRange[];
  readonly after: readonly NamedRange[];
  /** The text without the links; where nothing stays of one, a letter stands for what the writer types there. */
  readonly typed: string;
  readonly moved: (position: number) => number;
}

function readingsOf(linked: string, links: readonly Link[], plain: string): Readings {
  const edits = links.flatMap((link): readonly Edit[] =>
    link.keeps === 'nothing' ? [{ start: link.start, end: link.end, written: 'x' }] : editsOf(link),
  );
  const typed = links.some(({ keeps }) => keeps === 'nothing') ? edited(linked, edits) : plain;
  const moved = moverOver(edits);
  const isLink = finderOfHolders(links.map(({ start, end }) => ({ start, end })));
  const isInEdit = finderOfHolders(edits);
  const withoutWords = links.filter(({ keeps }) => keeps !== 'words');
  const isAddress = finderOfHolders(withoutWords);
  const isAddressAfter = finderOfHolders(
    withoutWords.map(({ start, end }) => ({ start: moved(start), end: moved(end) })),
  );
  const before = nodesOf(linked)
    .filter(
      (node) =>
        (node.name === 'Paragraph' || !isInEdit(node)) && !(isInline(node) && isAddress(node)),
    )
    .filter((node) => node.name !== 'Link' || !isLink(node, true))
    .map(({ name, start, end }) => ({ name, start: moved(start), end: moved(end) }));
  const after = nodesOf(typed).filter((node) => !isInline(node) || !isAddressAfter(node));
  return { before, after, typed, moved };
}

function isInline({ name }: NamedRange): boolean {
  return inline.test(name);
}

function nodesOf(text: string): readonly NamedRange[] {
  const nodes: NamedRange[] = [];
  contentTree(text).tree.iterate({
    enter: ({ name, from, to }) => {
      if (name !== 'Document') {
        nodes.push({ name, start: from, end: to });
      }
    },
  });
  return nodes;
}

/** Finds whether one of some ranges, in order and apart from each other, holds another one, or is the same. */
function finderOfHolders(ranges: readonly Range[]): (range: Range, isSame?: boolean) => boolean {
  const ends = ranges.map(({ end }) => end);
  return (range, isSame = false) => {
    const holder = ranges[firstFrom(ends, range.end)];
    return (
      holder !== undefined &&
      contains(holder, range) &&
      (!isSame || (holder.start === range.start && holder.end === range.end))
    );
  };
}
