import type { SyntaxNode } from '@lezer/common';
import { contentTree, forgetTrees } from './contentTree.js';

export interface Range {
  readonly start: number;
  readonly end: number;
}

/** What a button writes on both sides of words: `*` for italic, `**` for bold and `~~` for strikethrough. */
export type Marker = '*' | '**' | '~~';

/** The character that marks are made of. Marks of one character can run into each other, so they are read together. */
export type MarkCharacter = '*' | '~';

export function characterOf(marker: Marker): MarkCharacter {
  return marker === '~~' ? '~' : '*';
}

/** A phrase with the marks that open and close it. */
export interface MarkedPhrase {
  readonly marker: Marker;
  readonly open: Range;
  readonly close: Range;
}

/** What the Markdown parser finds in a text that the toolbar must know about. */
export interface MarkdownMarks {
  /** The phrases with marks of the character asked for; the others are among the wrappers. */
  readonly phrases: readonly MarkedPhrase[];
  /** Code blocks, dividers and the underlines of headings, whose lines the toolbar leaves alone. */
  readonly untouchable: readonly Range[];
  /** The lines with the address of a link or a picture elsewhere in the text, which a style would break. */
  readonly addresses: readonly Range[];
  /**
   * What a mark would break if it stood inside: pictures, inline code, escaped characters, entities, and the ends of
   * links and of phrases with other marks, such as underscores.
   */
  readonly atoms: readonly Atom[];
  /** The words between the ends of each link and of each phrase with other marks. */
  readonly wrappers: readonly Range[];
  /** Everything else it finds, such as links and phrases with other marks, which a press must leave as they are. */
  readonly others: readonly NamedRange[];
}

export interface NamedRange extends Range {
  readonly name: string;
}

export interface Atom extends Range {
  readonly kind: 'word' | 'picture' | 'filler' | 'wrapper';
}

const untouchableBlocks = new Set(['FencedCode', 'CodeBlock', 'HorizontalRule']);
const atomKinds: Readonly<Record<string, Atom['kind']>> = {
  Image: 'picture',
  InlineCode: 'word',
  Entity: 'word',
  Autolink: 'word',
  Escape: 'filler',
};
const markersByName: Readonly<Record<string, Marker>> = {
  Emphasis: '*',
  StrongEmphasis: '**',
  Strikethrough: '~~',
};
const markNames: Readonly<Record<string, string>> = {
  Link: 'LinkMark',
  Emphasis: 'EmphasisMark',
  StrongEmphasis: 'EmphasisMark',
  Strikethrough: 'StrikethroughMark',
};

const marksByText = {
  '*': new Map<string, MarkdownMarks>(),
  '~': new Map<string, MarkdownMarks>(),
};

/** The marks of a text, read with `@lezer/markdown`; a button press asks for those of the same texts many times. */
export function marksOf(text: string, character: MarkCharacter = '*'): MarkdownMarks {
  const known = marksByText[character].get(text);
  if (known !== undefined) {
    return known;
  }
  const marks = readMarks(text, character);
  marksByText[character].set(text, marks);
  return marks;
}

/** Forgets the texts read during a press, which would otherwise stay in memory. */
export function forgetMarks(): void {
  marksByText['*'].clear();
  marksByText['~'].clear();
  forgetTrees();
}

function readMarks(text: string, character: MarkCharacter): MarkdownMarks {
  const phrases: MarkedPhrase[] = [];
  const untouchable: Range[] = [];
  const atoms: Atom[] = [];
  const wrappers: Range[] = [];
  const others: NamedRange[] = [];
  const { tree, addresses } = contentTree(text);
  tree.iterate({
    enter: (node) => {
      const range = { start: node.from, end: node.to };
      const marker = markersByName[node.name];
      const atomKind = atomKinds[node.name];
      const phrase = marker === undefined ? null : markedPhrase(text, node.node, marker, character);
      if (phrase !== null) {
        phrases.push(phrase);
        return undefined;
      }
      if (node.name !== 'EmphasisMark' && node.name !== 'StrikethroughMark') {
        others.push({ ...range, name: node.name });
      }
      if (untouchableBlocks.has(node.name) || isHeadingUnderline(node.node)) {
        untouchable.push(range);
        return false;
      }
      if (atomKind !== undefined) {
        atoms.push({ ...range, kind: atomKind });
        return false;
      }
      const words = wrappedWords(node.node);
      if (words !== null) {
        wrappers.push(words);
        atoms.push(
          { start: node.from, end: words.start, kind: 'wrapper' },
          { start: words.end, end: node.to, kind: 'wrapper' },
        );
      }
      return undefined;
    },
  });
  atoms.sort((one, other) => one.start - other.start);
  return {
    phrases,
    untouchable,
    addresses: addresses.map(({ from, to }) => ({ start: from, end: to })),
    atoms,
    wrappers,
    others,
  };
}

/** The phrase of a node, or null when its marks are of another character, such as underscores. */
function markedPhrase(
  text: string,
  node: SyntaxNode,
  marker: Marker,
  character: MarkCharacter,
): MarkedPhrase | null {
  const open = node.firstChild;
  const close = node.lastChild;
  if (open === null || close === null || open === close || text[open.from] !== character) {
    return null;
  }
  return {
    marker,
    open: { start: open.from, end: open.to },
    close: { start: close.from, end: close.to },
  };
}

/** The words between the ends of a link, whose last end holds the address, or of a phrase; null for anything else. */
export function wrappedWords(node: SyntaxNode): Range | null {
  const markName = markNames[node.name];
  if (markName === undefined) {
    return null;
  }
  const [open, close] = node.getChildren(markName);
  return open === undefined || close === undefined ? null : { start: open.to, end: close.from };
}

function isHeadingUnderline(node: SyntaxNode): boolean {
  return node.name === 'HeaderMark' && node.parent?.name.startsWith('SetextHeading') === true;
}

/**
 * What Markdown finds after a press, without the boxes that were words before it. Taking away the marks or the link
 * around a box right after a list marker makes a task of the item, as it was before they were put there.
 */
export function withoutNewBoxes(
  after: readonly NamedRange[],
  before: readonly NamedRange[],
): readonly NamedRange[] {
  const isBox = ({ name }: NamedRange) => name === 'TaskMarker';
  const boxes = new Set(before.filter(isBox).map(({ start }) => start));
  return after.filter((one) => !isBox(one) || boxes.has(one.start));
}
