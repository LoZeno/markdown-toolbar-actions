import { contentTreeAsShown } from './contentTree.js';

/** A letter or digit a reader sees, and whether it is shown bold, italic and struck through. */
export interface StyledLetter {
  readonly letter: string;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly strikethrough: boolean;
}

type Style = Exclude<keyof StyledLetter, 'letter'>;

/** A bold or italic phrase and the letters and digits a reader sees in it. */
export interface EmphasisReading {
  readonly bold: boolean;
  readonly letters: string;
}

const hiddenNodes = new Set([
  'URL',
  'FencedCode',
  'CodeBlock',
  'LinkLabel',
  'HTMLBlock',
  'ListMark',
  'TaskMarker',
]);
const letterOrDigit = /[\p{L}\p{N}]/u;
const stylesByName: Readonly<Record<string, Style>> = {
  StrongEmphasis: 'bold',
  Emphasis: 'italic',
  Strikethrough: 'strikethrough',
};

interface StyledPhrase {
  readonly style: Style;
  readonly from: number;
  readonly to: number;
}

interface Reading {
  readonly hidden: ReadonlySet<number>;
  readonly phrases: readonly StyledPhrase[];
}

function read(text: string): Reading {
  const hidden = new Set<number>();
  const phrases: StyledPhrase[] = [];
  const hide = ({ from, to }: { readonly from: number; readonly to: number }) => {
    for (let position = from; position < to; position += 1) {
      hidden.add(position);
    }
  };
  const { tree, addresses } = contentTreeAsShown(text);
  addresses.forEach(hide);
  tree.iterate({
    enter: (node) => {
      const style = stylesByName[node.name];
      if (style !== undefined) {
        phrases.push({ style, from: node.from, to: node.to });
      } else if (hiddenNodes.has(node.name)) {
        hide(node);
      }
    },
  });
  return { hidden, phrases };
}

function isShownLetter(text: string, position: number, { hidden }: Reading): boolean {
  return letterOrDigit.test(text.charAt(position)) && !hidden.has(position);
}

/**
 * Every bold or italic phrase of a Markdown text, outer ones first, with the letters and digits a reader sees in it, as
 * the toolbar's parser reads them. Hosts compare it with what their own Markdown renderer shows.
 */
export function readEmphasis(text: string): readonly EmphasisReading[] {
  const reading = read(text);
  const emphasised = reading.phrases.filter(({ style }) => style !== 'strikethrough');
  return emphasised.map(({ style, from, to }) => {
    let letters = '';
    for (let position = from; position < to; position += 1) {
      letters += isShownLetter(text, position, reading) ? text.charAt(position) : '';
    }
    return { bold: style === 'bold', letters };
  });
}

/** The letters and digits a reader sees, outside code blocks, addresses, list numbers and boxes of tasks, with their styles. */
export function lettersIn(text: string): readonly (StyledLetter & { readonly position: number })[] {
  const reading = read(text);
  const letters: (StyledLetter & { readonly position: number })[] = [];
  for (let position = 0; position < text.length; position += 1) {
    if (isShownLetter(text, position, reading)) {
      const within = reading.phrases.filter(({ from, to }) => position >= from && position < to);
      letters.push({
        letter: text.charAt(position),
        bold: within.some(({ style }) => style === 'bold'),
        italic: within.some(({ style }) => style === 'italic'),
        strikethrough: within.some(({ style }) => style === 'strikethrough'),
        position,
      });
    }
  }
  return letters;
}
