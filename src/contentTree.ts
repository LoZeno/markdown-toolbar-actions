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
  const latest = known ?? { text, read: readTree(text) };
  recent = [latest, ...recent.filter((one) => one !== known).slice(0, 1)];
  return latest.read;
}

/** Forgets the trees read during a press, which would otherwise stay in memory. */
export function forgetTrees(): void {
  recent = [];
}

function readTree(text: string): ContentTree {
  let shown = text;
  let tree = contentParser.parse(shown);
  const addresses = new Map<string, Part>();
  let uses: ReadonlyMap<string, readonly Part[]> = new Map();
  let isRead = false;
  for (let pass = 0; pass < mostPasses; pass += 1) {
    const { definitions, links } = bracketsIn(tree, text);
    uses = usesByLabel(links);
    addUsed(addresses, definitions, uses);
    const words = [
      ...definitions.filter(({ label, part }) => addresses.get(label)?.from !== part.from),
      ...links.filter(({ label }) => !addresses.has(label)),
    ];
    if (words.length === 0) {
      isRead = true;
      break;
    }
    shown = withCommas(shown, words);
    tree = contentParser.parse(shown);
  }
  const left = isRead
    ? []
    : bracketsIn(tree, text).links.filter(({ label }) => !addresses.has(label));
  return {
    tree,
    misread: new Set(left.map(({ part }) => part.from)),
    addresses: [...addresses].map(([label, part]) => ({
      ...part,
      label,
      uses: uses.get(label) ?? [],
    })),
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
  // An address in brackets has marks of its own, also when it is empty.
  if (marks.length > 2) {
    return hasRightAddress(node, text) ? null : { part, open, close, label: '', isShortcut: true };
  }
  const own = node.getChild('LinkLabel');
  const isNamed = own !== null && own.to - own.from > 2;
  return {
    part,
    open,
    close,
    label: isNamed ? labelIn(text, own.from, own.to) : labelIn(text, open, close + 1),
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

/** Adds the addresses that a picture or a `[text][label]` link uses; of those with the same label the first counts. */
function addUsed(
  addresses: Map<string, Part>,
  definitions: readonly Bracketed[],
  uses: ReadonlyMap<string, readonly Part[]>,
): void {
  for (const { label, part } of definitions) {
    if (uses.has(label) && !addresses.has(label)) {
      addresses.set(label, part);
    }
  }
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
