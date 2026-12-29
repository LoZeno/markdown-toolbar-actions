import {
  parser as markdownParser,
  type BlockContext,
  type DelimiterType,
  type Element,
  type InlineContext,
  type LeafBlock,
  type LeafBlockParser,
  type Line,
  type MarkdownParser,
} from '@lezer/markdown';
import { isBelowHeader } from './tableRows.js';

// `package.json` pins the exact version of `@lezer/markdown`: the interfaces below name fields that its types leave out,
// which any release may change without an error. An update must first pass the shared cases here.

const lessThan = '<'.charCodeAt(0);
const backtick = '`'.charCodeAt(0);
const backslash = '\\'.charCodeAt(0);
const tilde = '~'.charCodeAt(0);
const greaterThan = '>'.charCodeAt(0);

const strikethrough: DelimiterType = { resolve: 'Strikethrough', mark: 'StrikethroughMark' };

const noLists = { stack: [] };

/** A web or mail address between `<` and `>`, as CommonMark defines it. */
const addressInBrackets = /^<(?:[a-z][a-z\d+.-]{1,31}:[^\s<>]*|[\w.!#$%&'*+/=?^`{|}~-]+@[\w.-]+)>/i;

/** How many quotes and list items around a line hold it, which the parser's types leave out. */
interface HeldLine extends Line {
  readonly depth: number;
}

/** Other spaces, such as the full-width one, are words to Markdown. */
const itemMarker = /^(?:\d{1,9}[.)]|[-*+])(?:[ \t\r]|$)/;

type EndsParagraph = (context: object, line: object) => boolean;

/** The parser's rules for lines that end the paragraph above them, which its types leave out. */
interface ParagraphEnds {
  readonly endLeafBlock: readonly EndsParagraph[];
}

/** A quote or a list item that the parser is reading. */
interface OpenBlock {
  readonly from: number;
  /** Whether an item has no words yet, so that a blank line ends it. */
  blank: boolean;
  isContinued?: boolean;
}

interface ReadingContext {
  readonly lineStart: number;
  readonly input: { read(from: number, to: number): string };
}

type ContinuesBlock = (block: OpenBlock, context: ReadingContext, line: Line) => boolean;

/** The parser's rules for lines that go on with a quote or a list, by the number of the block's type. */
interface BlockContinuations {
  readonly skipContextMarkup: Readonly<Record<number, ContinuesBlock>>;
}

/** Markdown counts more spaces than these before a marker as code, or as words of the paragraph above. */
const widestIndent = 3;

const box = /^\[[ xX]\](?=[ \t\r]|$)/;

const markerBeforeWords = /(?:^|[ \t>])(?:\d{1,9}[.)]|[-*+])$/;

const underlineOfHeading = /^(?:=+|-+)[ \t\r]*$/;

const emptyItem = /^[ \t]*(?:\d{1,9}[.)]|[-*+])[ \t\r]*\n$/;

function endsAt(text: string, endsParagraph: EndsParagraph): boolean {
  const line = { next: text.charCodeAt(0), text, pos: 0, skipSpace: (from: number) => from };
  return endsParagraph(noLists, line);
}

/**
 * Changes the rules for the lines that end the paragraph above them, which `configure` cannot do. A tag no longer ends
 * one. Inside a list, the parser lets every marker of that kind end one; CommonMark asks for words and the number 1 there
 * too, except for the next item of the list, which `ItemBelowContainer` finds.
 */
function withParagraphEnds(parser: MarkdownParser): MarkdownParser {
  const { endLeafBlock } = parser as unknown as ParagraphEnds;
  const isForLists = (rule: EndsParagraph) => endsAt('- a', rule) || endsAt('1. a', rule);
  return Object.assign(parser, {
    endLeafBlock: endLeafBlock
      .filter((rule) => !endsAt('<div>', rule))
      .map((rule): EndsParagraph => (isForLists(rule) ? (_, line) => rule(noLists, line) : rule)),
  });
}

/**
 * Moves a line to its words in a quote, from the `>` at a column. One column of a tab right after it belongs to the marker,
 * and the others are indent of the words, where the parser takes either the whole tab or nothing of it.
 */
function moveIntoQuote(line: Line, marker: number, column: number): void {
  const hasSpace = ' \t'.includes(line.text.charAt(marker + 1)) && marker + 1 < line.text.length;
  line.moveBase(marker + (hasSpace ? 2 : 1));
  line.baseIndent = column + (hasSpace ? 2 : 1);
}

/**
 * Corrects three rules for lines that go on with a block, which `configure` cannot do. The parser takes a `>` as a quote
 * marker also with too many spaces before it, all of a tab after it as part of the marker, and an item as filled when
 * only spaces or a `\r` follow its marker.
 */
function withBlockContinuations(parser: MarkdownParser): MarkdownParser {
  const { skipContextMarkup } = parser as unknown as BlockContinuations;
  const typeOf = (block: string) =>
    parser.nodeSet.types.find(({ name }) => name === block)?.id ?? -1;
  const quote = typeOf('Blockquote');
  const item = typeOf('ListItem');
  const continuesQuote: ContinuesBlock = (block, context, line) => {
    const { pos, indent } = line;
    const goesOn =
      indent <= line.baseIndent + widestIndent &&
      skipContextMarkup[quote]?.(block, context, line) === true;
    if (goesOn) {
      moveIntoQuote(line, pos, indent);
    }
    return goesOn;
  };
  const continuesItem: ContinuesBlock = (block, context, line) => {
    if (block.isContinued !== true) {
      block.isContinued = true;
      block.blank ||= emptyItem.test(context.input.read(block.from, context.lineStart));
    }
    return skipContextMarkup[item]?.(block, context, line) === true;
  };
  return Object.assign(parser, {
    skipContextMarkup: { ...skipContextMarkup, [quote]: continuesQuote, [item]: continuesItem },
  });
}

function boxAndWords(context: BlockContext, { start, content }: LeafBlock): Element[] {
  const wordsStart = '[ ]'.length;
  return [
    context.elt('TaskMarker', start, start + wordsStart),
    ...context.parser.parseInline(content.slice(wordsStart), start + wordsStart),
  ];
}

/**
 * Reads the words of a task, whose box is no words and no link. GitHub shows the box as text when the words are an
 * underlined heading, but there too marks around it would keep it from being one once the underline is gone.
 */
const taskParser: LeafBlockParser = {
  nextLine(context, line, leaf) {
    const underline = underlineOfHeading.exec(line.text.slice(line.pos))?.[0];
    const isInItem = (line as HeldLine).depth >= context.depth;
    if (underline === undefined || !isInItem || line.indent > line.baseIndent + widestIndent) {
      return false;
    }
    const start = context.lineStart + line.pos;
    const end = start + underline.length;
    const heading = underline.startsWith('=') ? 'SetextHeading1' : 'SetextHeading2';
    // The quote markers before the underline, which the parser clears when it goes on to the next line.
    const markers = [...line.markers];
    context.nextLine();
    context.addLeafElement(
      leaf,
      context.elt(heading, leaf.start, end, [
        ...boxAndWords(context, leaf),
        ...markers,
        context.elt('HeaderMark', start, end),
      ]),
    );
    return true;
  },
  finish(context, leaf) {
    const { start, content } = leaf;
    context.addLeafElement(
      leaf,
      context.elt('Paragraph', start, start + content.length, boxAndWords(context, leaf)),
    );
    return true;
  },
};

const divider = /^-{3,}[ \t\r]*$/;

/**
 * Ends a paragraph below the rows of a table in it. The parser has no tables, and lets lines go on with a paragraph that
 * no words can be in once the paragraph is a table: any list item, code, a divider, and lines outside its quote or item.
 */
class TableEnd implements LeafBlockParser {
  private above: string;
  private hasTable = false;

  constructor(firstLine: string) {
    this.above = firstLine;
  }

  nextLine(context: BlockContext, line: Line, leaf: LeafBlock): boolean {
    const words = line.text.slice(line.pos);
    const canBeRow =
      (line as HeldLine).depth >= context.depth && line.indent <= line.baseIndent + widestIndent;
    if (!this.hasTable) {
      this.hasTable = canBeRow && isBelowHeader(words, this.above);
      this.above = words;
      return false;
    }
    if (canBeRow && !itemMarker.test(words) && !divider.test(words)) {
      return false;
    }
    const { start, content } = leaf;
    const children = context.parser.parseInline(content, start);
    context.addLeafElement(leaf, context.elt('Paragraph', start, start + content.length, children));
    return true;
  }

  finish(): boolean {
    return false;
  }
}

function isAfterEscapedBacktick(context: InlineContext, position: number): boolean {
  if (context.char(position - 1) !== backtick) {
    return false;
  }
  let start = position - 1;
  while (start > context.offset && context.char(start - 1) === backslash) {
    start -= 1;
  }
  return (position - 1 - start) % 2 === 1;
}

function countOf(character: number, context: InlineContext, position: number): number {
  let end = position;
  while (context.char(end) === character) {
    end += 1;
  }
  return end - position;
}

/** For each paragraph that is read, how many backticks have no others that close them in the rest of it. */
const unclosedIn = new WeakMap<InlineContext, Set<number>>();

/** Where the next backticks of a number start, or -1; each number that has none is looked for only once. */
function closingBackticks(context: InlineContext, from: number, fence: number): number {
  const unclosed = unclosedIn.get(context) ?? new Set();
  unclosedIn.set(context, unclosed);
  if (unclosed.has(fence)) {
    return -1;
  }
  let position = from;
  while (position < context.end) {
    const count = countOf(backtick, context, position);
    if (count === fence) {
      return position;
    }
    position += Math.max(count, 1);
  }
  unclosed.add(fence);
  return -1;
}

/** Whether marks can open and close a phrase, by the rule that Markdown has for asterisks. */
function sidesOf(context: InlineContext, start: number, end: number) {
  const before = context.slice(start - 1, start);
  const after = context.slice(end, end + 1);
  const isSpace = (character: string) => /^\s?$/.test(character);
  const isPunctuation = (character: string) => /[\p{P}\p{S}]/u.test(character);
  return {
    canOpen: !isSpace(after) && (!isPunctuation(after) || isSpace(before) || isPunctuation(before)),
    canClose:
      !isSpace(before) && (!isPunctuation(before) || isSpace(after) || isPunctuation(after)),
  };
}

/**
 * The Markdown parser with HTML turned off, so that tags are text, as they are for a renderer that allows no HTML. The
 * rule for tags also finds addresses in angle brackets, so one that finds only those takes its place.
 */
export const contentParser = withBlockContinuations(
  withParagraphEnds(
    markdownParser.configure({
      remove: ['HTMLBlock'],
      defineNodes: ['Strikethrough', 'StrikethroughMark', 'TaskMarker'],
      parseBlock: [
        {
          name: 'TableEnd',
          before: 'SetextHeading',
          leaf: (_, { content }) => (box.test(content) ? null : new TableEnd(content)),
        },
        {
          // The parser's own rule leaves a tab right after the marker to the words, with the wrong indent.
          name: 'Blockquote',
          parse(context, line) {
            if (line.next !== greaterThan) {
              return false;
            }
            const { pos, indent } = line;
            const start = context.lineStart + pos;
            context.startComposite('Blockquote', pos);
            context.addElement(context.elt('QuoteMark', start, start + 1));
            moveIntoQuote(line, pos, indent);
            return null;
          },
        },
        {
          // The parser counts a `\r` after a marker and four spaces as one more space, and so starts a code block there.
          name: 'BlankAfterMarker',
          before: 'IndentedCode',
          parse(context, line) {
            if (line.pos < line.text.length) {
              return false;
            }
            context.nextLine();
            return true;
          },
        },
        {
          // A number other than 1, or a marker without words, cannot end a paragraph beside it. It does start a list below
          // the paragraph of a quote or of a list item that the line is not in, which the parser misses.
          name: 'ItemBelowContainer',
          endLeaf: (context, line) =>
            itemMarker.test(line.text.slice(line.pos)) && (line as HeldLine).depth < context.depth,
        },
        {
          // The parser's own extension also finds a box in the later paragraphs of an item, which GitHub reads as text.
          name: 'Task',
          before: 'SetextHeading',
          leaf(context, leaf) {
            const { input, lineStart } = context as unknown as ReadingContext;
            const isTask =
              box.test(leaf.content) &&
              context.parentType().name === 'ListItem' &&
              markerBeforeWords.test(input.read(lineStart, leaf.start).trimEnd());
            return isTask ? taskParser : null;
          },
        },
      ],
      parseInline: [
        {
          // The parser's own extension also finds marks in a row of three tildes, which GitHub reads as text. GitHub
          // also takes a single tilde as a mark, but people write it for "about", as in `~5`.
          name: 'Strikethrough',
          after: 'Emphasis',
          parse(context, next, position) {
            if (next !== tilde) {
              return -1;
            }
            const end = position + countOf(tilde, context, position);
            if (end - position !== 2) {
              return end;
            }
            const { canOpen, canClose } = sidesOf(context, position, end);
            return context.addDelimiter(strikethrough, position, end, canOpen, canClose);
          },
        },
        {
          // The parser takes no backticks right after another one as the start of code, also when a backslash makes that
          // one text.
          name: 'CodeAfterEscapedBacktick',
          before: 'InlineCode',
          parse(context, next, position) {
            if (next !== backtick || !isAfterEscapedBacktick(context, position)) {
              return -1;
            }
            const fence = countOf(backtick, context, position);
            const closeStart = closingBackticks(context, position + fence, fence);
            if (closeStart < 0) {
              return -1;
            }
            const end = closeStart + fence;
            return context.addElement(
              context.elt('InlineCode', position, end, [
                context.elt('CodeMark', position, position + fence),
                context.elt('CodeMark', closeStart, end),
              ]),
            );
          },
        },
        {
          name: 'HTMLTag',
          parse(context, next, position) {
            const address =
              next === lessThan
                ? addressInBrackets.exec(context.slice(position, context.end))?.[0]
                : undefined;
            if (address === undefined) {
              return -1;
            }
            const end = position + address.length;
            return context.addElement(
              context.elt('Autolink', position, end, [
                context.elt('LinkMark', position, position + 1),
                context.elt('URL', position + 1, end - 1),
                context.elt('LinkMark', end - 1, end),
              ]),
            );
          },
        },
      ],
    }),
  ),
);
