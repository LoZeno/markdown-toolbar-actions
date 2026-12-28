import type { SyntaxNode, Tree } from '@lezer/common';
import { contentParser } from './contentParser.js';

/** A part of a text, as the parser gives it. */
interface Part {
  readonly from: number;
  readonly to: number;
}

/** A text as Markdown reads it. */
export interface ContentTree {
  readonly tree: Tree;
  /** The lines such as `[label]: address` that a link or a picture uses, which a reader does not see. */
  readonly addresses: readonly Address[];
  /** Where brackets start that the tree still has as a link without an address, as they nest too deep to read. */
  readonly misread: ReadonlySet<number>;
}

export interface Address extends Part {
  readonly label: string;
  /** The pictures and links that keep the line hidden. */
  readonly uses: readonly Part[];
}

/** Keeps a text made to need a pass for every line from costing the square of its length. */
const mostPasses = 10;

/** The last two texts read: a press often compares a text with the one it makes of it. */
let recent: readonly { readonly text: string; readonly read: ContentTree }[] = [];

/**
 * Reads a text. The parser takes any `[words]` for a link, and a line such as `[Kira]: Yes.` for a hidden address. Here
 * brackets are a link or a picture only when they have an address, and such a line is words unless a picture or a
 * `[text][label]` link uses it. Other brackets are read as commas, so that nothing else in the text moves. That can
 * make a link or an address of what is around or below them, so this repeats until only real ones are left.
 */
export function contentTree(text: string): ContentTree {
  const known = recent.find((one) => one.text === text);
  const latest = known ?? { text, read: readWithEmptyTildes(text) };
  recent = [latest, ...recent.filter((one) => one !== known).slice(0, 1)];
  return latest.read;
}

/** Reads a text just as Markdown does, where four tildes alone on a line start a code block also when nothing ends it. */
export function contentTreeAsShown(text: string): ContentTree {
  return readTree(text, contentParser.parse(text), text);
}

/** What follows the tildes around the selection of a press on their line, or nothing without such tildes. */
let wordsAfterTildes = '';

/**
 * Prepares for a press. Empty tildes right before a word look like the start of a code block in a language; only a caret
 * between them, or something selected there that the press takes away, tells that they are not. The press can move them,
 * so they are known by the words after them.
 */
export function noticeTildesAround(text: string, start: number, end: number): void {
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  const lineEnd = text.indexOf('\n', end);
  const [, ...after] = text.slice(end, lineEnd < 0 ? text.length : lineEnd).split('~~');
  const isAround = text.slice(lineStart, start).includes('~~');
  wordsAfterTildes = isAround ? after.join('~~').trim() : '';
}

/** Forgets the trees read during a press, which would otherwise stay in memory. */
export function forgetTrees(): void {
  recent = [];
  wordsAfterTildes = '';
}

/**
 * Reads the empty marks that Strikethrough leaves around a caret on an empty line as words. To Markdown they start a code
 * block that holds all the text below until something is typed in them, and no button would work there.
 */
function readWithEmptyTildes(text: string): ContentTree {
  let shown = text;
  let tree = contentParser.parse(shown);
  for (let pass = 1; pass < mostPasses; pass += 1) {
    const tildes = emptyTildesIn(tree, text);
    if (tildes === null) {
      break;
    }
    shown = `${shown.slice(0, tildes.from)},,,,${shown.slice(tildes.to)}`;
    tree = contentParser.parse(shown);
  }
  return readTree(text, tree, shown);
}

/** The four tildes that start a code block without an end, with no language or with the words after the caret's tildes. */
function emptyTildesIn(tree: Tree, text: string): Part | null {
  let found: Part | null = null;
  tree.iterate({
    enter: ({ name, node }) => {
      const [open, close] = name === 'FencedCode' ? node.getChildren('CodeMark') : [];
      const language = name === 'FencedCode' ? node.getChild('CodeInfo') : null;
      const isNamed =
        language !== null && text.slice(language.from, language.to) !== wordsAfterTildes;
      if (
        open !== undefined &&
        close === undefined &&
        !isNamed &&
        text.slice(open.from, open.to) === '~~~~'
      ) {
        found ??= { from: open.from, to: open.to };
      }
      return found === null;
    },
  });
  return found;
}

function readTree(text: string, firstTree: Tree, firstShown: string): ContentTree {
  let shown = firstShown;
  let tree = firstTree;
  let brackets = bracketsIn(tree, text);
  let used: ReadonlyMap<string, Part> = new Map();
  for (let pass = 1; pass <= mostPasses; pass += 1) {
    let words = linksWithoutAddress(brackets, used);
    // Brackets that nest too deep to read all of them still leave the lines that nothing uses to be words.
    if (words.length === 0 || pass === mostPasses) {
      used = withUsed(used, brackets);
      const unused = brackets.definitions.filter(
        ({ label, part }) => used.get(label)?.from !== part.from,
      );
      words = [...words, ...unused];
    }
    if (words.length === 0) {
      break;
    }
    shown = withCommas(shown, words);
    tree = contentParser.parse(shown);
    brackets = bracketsIn(tree, text);
  }
  used = withUsed(used, brackets);
  const uses = usesByLabel(brackets.links);
  const misread = brackets.links.filter(({ label }) => !used.has(label));
  return {
    tree,
    addresses: [...used].map(([label, part]) => ({ ...part, label, uses: uses.get(label) ?? [] })),
    misread: new Set(misread.map(({ part }) => part.from)),
  };
}

/**
 * The brackets that are words because no line has their address. Which lines are used shows only when these are gone: in
 * `[1][Kira][r]` the parser pairs `[1]` with `[Kira]`, so that `[r]` seems to stand alone until `[1]` is words.
 */
function linksWithoutAddress(
  { definitions, links }: Brackets,
  used: ReadonlyMap<string, Part>,
): readonly Bracketed[] {
  const labels = new Set([...used.keys(), ...definitions.map(({ label }) => label)]);
  const words = links.filter(({ label }) => !labels.has(label));
  const settled = words.filter(isSettled(links, labels));
  return settled.length > 0 ? settled : words;
}

/** Adds the lines with an address that a picture or a `[text][label]` link uses; the first with a label counts. */
function withUsed(
  used: ReadonlyMap<string, Part>,
  { definitions, links }: Brackets,
): ReadonlyMap<string, Part> {
  const uses = usesByLabel(links);
  const all = new Map(used);
  for (const { label, part } of definitions) {
    if (uses.has(label) && !all.has(label)) {
      all.set(label, part);
    }
  }
  return all;
}

/** Tells whether brackets stay words when those right before them do, and do not become the label of those. */
function isSettled(
  links: readonly BracketedLink[],
  labels: ReadonlySet<string>,
): (words: BracketedLink) => boolean {
  const hasAddressByEnd = new Map(links.map(({ label, part }) => [part.to, labels.has(label)]));
  return ({ part, wordsLabel }) => {
    const isAfterLink = hasAddressByEnd.get(part.from);
    return isAfterLink === undefined || (!isAfterLink && !labels.has(wordsLabel));
  };
}

/** Something in brackets, with the label it has or takes its address from. */
interface Bracketed {
  readonly part: Part;
  readonly open: number;
  readonly close: number;
  readonly label: string;
}

interface BracketedLink extends Bracketed {
  /** The label that the brackets around the words are when a link before them takes them for its own. */
  readonly wordsLabel: string;
  /** A link of only `[label]` does not make the server hide the line with its address. */
  readonly isShortcut: boolean;
}

interface Brackets {
  readonly definitions: readonly Bracketed[];
  /** The links and pictures without an address of their own. */
  readonly links: readonly BracketedLink[];
}

function bracketsIn(tree: Tree, text: string): Brackets {
  const definitions: Bracketed[] = [];
  const links: BracketedLink[] = [];
  tree.iterate({
    enter: ({ name, node }) => {
      if (name === 'LinkReference') {
        const { from, to } = node.getChild('LinkLabel') ?? node;
        const part = { from: node.from, to: node.to };
        definitions.push({ part, open: from, close: to - 1, label: labelIn(text, from, to) });
        return false;
      }
      const link = name === 'Link' || name === 'Image' ? linkWithoutAddress(node, text) : null;
      if (link !== null) {
        links.push(link);
      }
      return undefined;
    },
  });
  return { definitions, links };
}

function linkWithoutAddress(node: SyntaxNode, text: string): BracketedLink | null {
  const marks = node.getChildren('LinkMark');
  const [opening, closing] = marks;
  if (opening === undefined || closing === undefined) {
    return null;
  }
  const open = opening.to - 1;
  const close = closing.from;
  const part = { from: node.from, to: node.to };
  const wordsLabel = labelIn(text, open, close + 1);
  // An address in brackets has marks of its own, also when it is empty.
  if (marks.length > 2) {
    return hasRightAddress(node, text)
      ? null
      : { part, open, close, label: '', wordsLabel, isShortcut: true };
  }
  const own = node.getChild('LinkLabel');
  const isNamed = own !== null && own.to - own.from > 2;
  return {
    part,
    open,
    close,
    label: isNamed ? labelIn(text, own.from, own.to) : wordsLabel,
    wordsLabel,
    isShortcut: own === null && node.name === 'Link',
  };
}

/** The parser also takes an address with loose parentheses when a title follows, as in `[a](b(c "d")`. */
function hasRightAddress(node: SyntaxNode, text: string): boolean {
  const url = node.getChild('URL');
  return (
    url === null || text[url.from] === '<' || hasPairedParentheses(text.slice(url.from, url.to))
  );
}

/** Whether the parentheses of an address, without those after a backslash, are pairs. */
export function hasPairedParentheses(address: string): boolean {
  let open = 0;
  for (const [character] of address.matchAll(/\\.|[()]/gsu)) {
    open += character === '(' ? 1 : 0;
    open -= character === ')' ? 1 : 0;
    if (open < 0) {
      return false;
    }
  }
  return open === 0;
}

function usesByLabel(links: readonly BracketedLink[]): ReadonlyMap<string, readonly Part[]> {
  const uses = new Map<string, Part[]>();
  for (const { label, part, isShortcut } of links) {
    if (!isShortcut) {
      const others = uses.get(label) ?? [];
      others.push(part);
      uses.set(label, others);
    }
  }
  return uses;
}

/** With parentheses instead, `[1][2][3]` would read as `[2](3)`, a link that the text does not have. */
function withCommas(text: string, words: readonly Bracketed[]): string {
  const characters = text.split('');
  for (const { open, close } of words) {
    characters[open] = ',';
    characters[close] = ',';
  }
  return characters.join('');
}

/** The label between two brackets; labels are the same when they differ only in capitals and in how many spaces. */
function labelIn(text: string, from: number, to: number): string {
  return text
    .slice(from + 1, to - 1)
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}
