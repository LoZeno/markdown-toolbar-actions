import type { SyntaxNode } from '@lezer/common';
import { withWholeCharacters } from './characters.js';
import { contentTree, hasPairedParentheses } from './contentTree.js';
import { endOfWordsAbove, startOfLine, wordsFinder } from './lines.js';
import { pressedWherePossible } from './linesPressed.js';
import { marksOf, type NamedRange, type Range, withoutNewBoxes } from './markdownTree.js';
import { contains, firstFrom, overlaps } from './ranges.js';
import type { TextSelection } from './textSelection.js';

/** What stands for the address of a link or a picture until the writer types it. */
const addressToType = 'url';

/** How many characters a press may read, all reads of the text together, to find the links that have to stay. */
const mostCharacters = 10_000_000;

/** A mail address or a site without its protocol, which a link would take for a page of the site it is on. */
const mailAddress = {
  address: /^[^\s@/?#:]+@[^\s@/?#]+\.(?:[\p{L}\p{M}]{2,}|xn--[a-z\d-]+)$/iu,
  before: 'mailto:',
};
const siteAddress = { address: /^www\.\S+$/i, before: 'https://' };

/** The addresses of pages and of pictures. */
const fileAddresses = [
  siteAddress.address,
  /^[a-z][a-z\d+.-]*:\/\/\S+$/i,
  // A file on the same site.
  /^\.{0,2}\/\S+$/,
  // A site or a file without the rest of its address, as in `example.com/a` or `readme.md`.
  /^[\p{L}\p{M}\p{N}_-]+(?:\.[\p{L}\p{M}\p{N}_-]+)*\.(?:[\p{L}\p{M}]{2,}|xn--[a-z\d-]+)(?::\d+)?(?:[/?#]\S*)?$/iu,
];

/** What differs between a link and a picture, which Markdown writes as a link with an exclamation mark before it. */
interface Kind {
  readonly name: 'Link' | 'Image';
  readonly opening: '[' | '![';
  /** What stands for the words until the writer types them. */
  readonly wordsToType: string;
  readonly addresses: readonly RegExp[];
  /** Whether it takes any address that Markdown reads between angle brackets. */
  readonly takesAutolinks: boolean;
}

const linkKind: Kind = {
  name: 'Link',
  opening: '[',
  wordsToType: 'text',
  addresses: [mailAddress.address, ...fileAddresses, /^(?:mailto|tel):\S+$/i, /^#\S+$/],
  takesAutolinks: true,
};

const pictureKind: Kind = {
  name: 'Image',
  opening: '![',
  wordsToType: 'alt text',
  addresses: [
    ...fileAddresses,
    /^data:image\/\S+$/i,
    // A file that is a picture, also in a folder or with other signs in its name, as in `img/kira@2x.png`.
    /^[^\s:?#*`<>[\]\\]+\.(?:apng|avif|gif|jpe?g|png|svg|webp)(?:[?#]\S*)?$/i,
  ],
  takesAutolinks: false,
};

/** What an address can hold as text, such as the marks in `https://x.invalid/*a*`, unlike a block it would start. */
const inline =
  /^(?:Emphasis|StrongEmphasis|EmphasisMark|Strikethrough|StrikethroughMark|Escape|Entity|InlineCode|CodeMark|Autolink|Link|LinkMark|LinkLabel|LinkTitle|Image|URL|HTMLTag|Comment|ProcessingInstruction|HardBreak)$/;

const canChange = /^(?:Paragraph|HardBreak)$/;
const phrases = /^(?:Emphasis|StrongEmphasis|EmphasisMark|Strikethrough|StrikethroughMark)$/;

interface Link extends Range {
  /** What stays of it when it goes: its words, or its address when the words are still to be typed. */
  readonly kept: Range;
  readonly keeps: 'words' | 'address' | 'nothing' | 'everything';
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
  return toggle(linkKind, pressed);
}

/** Does the same with a picture, whose words describe it for those who do not see it. */
export function toggleImage(pressed: TextSelection): TextSelection {
  return toggle(pictureKind, pressed);
}

function toggle(kind: Kind, pressed: TextSelection): TextSelection {
  const selection = withWholeCharacters(pressed);
  const { text, start, end } = selection;
  const links = linksIn(kind, selection).filter((link) =>
    start === end ? link.start < start && start < link.end : overlaps(link, selection),
  );
  if (links.length === 0) {
    return withLink(kind, selection) ?? pressed;
  }
  const removable = links.filter(({ keeps }) => keeps !== 'everything');
  if (removable.length === 0) {
    return pressed;
  }
  const removed = pressedWherePossible(
    { textLength: text.length, mostCharacters },
    removable,
    (some) => withoutLinks(selection, some),
    (some) => linksToKeep(text, some),
  );
  return removed?.selection ?? pressed;
}

/** The links or pictures of a text, except those in the description of a picture, which nobody sees as such. */
function linksIn(kind: Kind, selection: TextSelection): readonly Link[] {
  const links: Link[] = [];
  const { tree, misread } = contentTree(selection.text);
  tree.iterate({
    enter: ({ name, from, node }) => {
      const link = name === kind.name && !misread.has(from) ? linkOf(kind, selection, node) : null;
      if (link !== null) {
        links.push(link);
      }
      return name !== 'Image';
    },
  });
  return links;
}

function linkOf(kind: Kind, { text, end }: TextSelection, node: SyntaxNode): Link | null {
  const [open, close] = node.getChildren('LinkMark');
  if (open === undefined || close === undefined) {
    return null;
  }
  const whole = { start: node.from, end: node.to };
  const words = { start: open.to, end: close.from };
  const target = node.getChild('URL');
  const written = text.slice(words.start, words.end);
  const hasWords = /[^ \t\r\n]/.test(written) && written !== kind.wordsToType;
  if (target === null && !hasWords && /^\[[^\]]/.test(text.slice(close.to, node.to))) {
    // Its address is on another line, so nothing would be left here to tell what it was.
    return { ...whole, kept: whole, keeps: 'everything' };
  }
  if (target === null || hasWords) {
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

function withLink(kind: Kind, selection: TextSelection): TextSelection | null {
  const { text } = selection;
  const words = wordsSelected(selection);
  const autolink = autolinkAround(kind, text, words);
  const range = autolink ?? words;
  const selected =
    autolink === undefined
      ? text.slice(words.start, words.end)
      : text.slice(autolink.start + 1, autolink.end - 1);
  const isAddress =
    autolink !== undefined ||
    (kind.addresses.some((address) => address.test(selected)) &&
      !holds(text, words, /^(?:InlineCode|Image)$/));
  const target = isAddress
    ? addressAsWritten(finished(kind, selected, autolink !== undefined))
    : addressToType;
  if (target === null || (autolink === undefined && holds(text, words, /^(?:Link|Autolink)$/))) {
    return null;
  }
  const { start, end } = range;
  const hasWords = !isAddress && selected !== '';
  const shown = hasWords ? selected : kind.wordsToType;
  const written = `${kind.opening}${shown}](${target})`;
  const linkEnd = start + written.length;
  const shownStart = start + kind.opening.length;
  const typed = hasWords
    ? { start: linkEnd - 1 - target.length, end: linkEnd - 1 }
    : { start: shownStart, end: shownStart + shown.length };
  const result = { text: text.slice(0, start) + written + text.slice(end), ...typed };
  const link = linksIn(kind, result).find((one) => one.start === start && one.end === linkEnd);
  if (link === undefined) {
    return null;
  }
  const isRight = isAddress
    ? changesNothingOutside(text, range, result.text, link)
    : changesOnlyLinks(result.text, [link], text) &&
      (hasWords || changesNothingAround(start, text, link, result.text));
  return isRight ? result : null;
}

/** Whether Markdown finds the same around an address as around the link that takes its place. */
function changesNothingOutside(text: string, address: Range, linked: string, link: Range): boolean {
  const growth = link.end - address.end;
  const isAround = (range: Range, node: Range) =>
    [node.start, node.end].every((place) => place <= range.start || range.end <= place);
  const before = nodesOf(text).filter((node) => !contains(address, node));
  const after = nodesOf(linked).filter((node) => !contains(link, node));
  const placeIn = (place: number) => (place < link.end ? place : place - growth);
  return (
    before.every((node) => isAround(address, node)) &&
    after.every((node) => isAround(link, node)) &&
    JSON.stringify(before) ===
      JSON.stringify(
        after.map(({ name, start, end }) => ({ name, start: placeIn(start), end: placeIn(end) })),
      )
  );
}

/**
 * Whether Markdown still finds the same in a text around a link put at a caret. Paragraphs can grow, and empty asterisks
 * around the caret can become bold or italic.
 */
function changesNothingAround(caret: number, text: string, link: Range, linked: string): boolean {
  const length = link.end - link.start;
  const startWithout = (start: number) =>
    start <= caret ? start : Math.max(caret, start - length);
  const before = nodesOf(text)
    .filter((node) => !canChange.test(node.name) && !isEmptyPhrase(text, node, caret))
    .map(({ name, start }) => `${name} ${start}`);
  const after = nodesOf(linked)
    .filter((node) => !canChange.test(node.name) && !contains(link, node))
    .map((node) => ({
      place: `${node.name} ${startWithout(node.start)}`,
      isPhrase: phrases.test(node.name),
    }));
  const placesBefore = new Set(before);
  const placesAfter = new Set(after.map(({ place }) => place));
  return (
    before.every((place) => placesAfter.has(place)) &&
    after.every(({ place, isPhrase }) => isPhrase || placesBefore.has(place))
  );
}

/** Whether a divider is the asterisks that Bold or Italic put around a caret on an empty line. */
function isEmptyPhrase(text: string, { name, start, end }: NamedRange, caret: number): boolean {
  return (
    name === 'HorizontalRule' &&
    /^(?:\*{4}|\*{6})$/.test(text.slice(start, end)) &&
    caret - start === end - caret
  );
}

/** Whether words hold something, also in the description of a picture. */
function holds(text: string, words: Range, names: RegExp): boolean {
  return nodesOf(text).some((node) => names.test(node.name) && contains(words, node));
}

/** The address between `<` and `>` that is selected, with or without those; a link with words takes its place. */
function autolinkAround(kind: Kind, text: string, words: Range): Range | undefined {
  return marksOf(text).others.find(
    (one) =>
      one.name === 'Autolink' &&
      contains(one, words) &&
      contains(words, { start: one.start + 1, end: one.end - 1 }) &&
      (kind.takesAutolinks ||
        kind.addresses.some((address) => address.test(text.slice(one.start + 1, one.end - 1)))),
  );
}

/** The selection without the spaces and line markers at its ends and the closing markers of a heading. */
function wordsSelected({ text, start, end }: TextSelection): Range {
  const startOfWords = wordsFinder(text);
  const afterMarkers = (position: number) => {
    const from = position + (/^[ \t\r\n]*/.exec(text.slice(position, end))?.[0].length ?? 0);
    const words = Math.max(from, startOfWords(startOfLine(text, from)));
    // Spaces such as the no-break one are words, and a carriage return belongs to the end of its line.
    const notBlank = text.slice(from, words).search(/[^\S \t\n]/);
    return notBlank < 0 ? words : from + notBlank;
  };
  const firstLine = afterMarkers(start);
  let firstWord = firstLine;
  while (firstWord < end && '\r\n'.includes(text.charAt(firstWord))) {
    firstWord = afterMarkers(firstWord);
  }
  const wordsStart = firstWord < end ? firstWord : firstLine;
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
function finished(kind: Kind, address: string, isAutolink: boolean): string {
  if (isAutolink) {
    // Between angle brackets a backslash and an entity such as `&amp;` are only characters, but not in a link.
    const literal = address.replace(/\\|&(?=#?\w+;)/g, '\\$&');
    return /^[a-z][a-z\d+.-]+:/i.test(literal) ? literal : `mailto:${literal}`;
  }
  const isMail = kind.name === 'Link' && mailAddress.address.test(address);
  const unfinished = isMail ? mailAddress : siteAddress;
  return unfinished.address.test(address) ? `${unfinished.before}${address}` : address;
}

/** The address as a link can hold it, in angle brackets when its own brackets would end the link, or null. */
function addressAsWritten(selected: string): string | null {
  if (hasPairedParentheses(selected)) {
    return selected;
  }
  return /[<>]/.test(selected) ? null : `<${selected}>`;
}

function withoutLinks(selection: TextSelection, links: readonly Link[]): TextSelection | null {
  const { text } = selection;
  const edits = links.flatMap((link) => editsOf(link));
  const written = edited(text, edits);
  const { before, after } = readingsOf(text, links, written);
  const isRight = JSON.stringify(before) === JSON.stringify(withoutNewBoxes(after, before));
  if (!isRight || !isSameWithoutUntyped(text, links, written)) {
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

/**
 * Whether the words beside a link of which nothing stays read the same when they meet, unlike in `[text](url)- a`. Only
 * the last link can be one, as the selection ends in its words.
 */
function isSameWithoutUntyped(text: string, links: readonly Link[], written: string): boolean {
  const last = links.at(-1);
  if (last?.keeps !== 'nothing') {
    return true;
  }
  const others = links.slice(0, -1).flatMap(editsOf);
  const start = moverOver(others)(last.start);
  const link = { start, end: start + last.end - last.start };
  return changesNothingAround(start, written, link, edited(text, others));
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
  const last = links.at(-1);
  if (last !== undefined && !isSameWithoutUntyped(text, [last], edited(text, editsOf(last)))) {
    kept.add(last);
  }
  for (const { start } of innermost(differencesOf(before, withoutNewBoxes(after, before)))) {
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
  /** The text without the links; where nothing stays of one, a comma stands there, punctuation like its ends. */
  readonly typed: string;
  readonly moved: (position: number) => number;
}

function readingsOf(linked: string, links: readonly Link[], plain: string): Readings {
  const edits = links.flatMap((link): readonly Edit[] =>
    link.keeps === 'nothing' ? [{ start: link.start, end: link.end, written: ',' }] : editsOf(link),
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
    .filter((node) => !/^(?:Link|Image)$/.test(node.name) || !isLink(node, true))
    .map(({ name, start, end }) => ({ name, start: moved(start), end: moved(end) }));
  const after = nodesOf(typed).filter((node) => !isInline(node) || !isAddressAfter(node));
  return {
    before: before.flatMap((node) => withoutBlankEnds(typed, node)),
    after: after.flatMap((node) => withoutBlankEnds(typed, node)),
    typed,
    moved,
  };
}

/** A block without the spaces at its ends, which can be those of the words of a link, or nothing when it is empty. */
function withoutBlankEnds(text: string, node: NamedRange): readonly NamedRange[] {
  if (isInline(node)) {
    return [node];
  }
  let { start } = node;
  while (start < node.end && ' \t\r\n'.includes(text.charAt(start))) {
    start += 1;
  }
  const end = endOfWordsAbove(text, node.end);
  return start < end ? [{ name: node.name, start, end }] : [];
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
