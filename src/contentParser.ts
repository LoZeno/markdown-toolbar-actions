import { parser as markdownParser, type Line, type MarkdownParser } from '@lezer/markdown';

const lessThan = '<'.charCodeAt(0);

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

type ContinuesBlock = (block: object, context: object, line: Line) => boolean;

/** The parser's rules for lines that go on with a quote or a list, by the number of the block's type. */
interface BlockContinuations {
  readonly skipContextMarkup: Readonly<Record<number, ContinuesBlock>>;
}

/** Markdown counts more spaces than these before a marker as code, or as words of the paragraph above. */
const widestIndent = 3;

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

/** Makes a `>` with too many spaces before it text, which `configure` cannot do; the parser takes it as a marker. */
function withoutIndentedQuoteMarks(parser: MarkdownParser): MarkdownParser {
  const { skipContextMarkup } = parser as unknown as BlockContinuations;
  const quote = parser.nodeSet.types.find(({ name }) => name === 'Blockquote')?.id ?? -1;
  const continuesQuote: ContinuesBlock = (block, context, line) =>
    line.indent <= line.baseIndent + widestIndent &&
    skipContextMarkup[quote]?.(block, context, line) === true;
  return Object.assign(parser, {
    skipContextMarkup: { ...skipContextMarkup, [quote]: continuesQuote },
  });
}

/**
 * The Markdown parser with HTML turned off, so that tags are text, as they are for a renderer that allows no HTML. The
 * rule for tags also finds addresses in angle brackets, so one that finds only those takes its place.
 */
export const contentParser = withoutIndentedQuoteMarks(
  withParagraphEnds(
    markdownParser.configure({
      remove: ['HTMLBlock'],
      parseBlock: [
        {
          // A number other than 1, or a marker without words, cannot end a paragraph beside it. It does start a list below
          // the paragraph of a quote or of a list item that the line is not in, which the parser misses.
          name: 'ItemBelowContainer',
          endLeaf: (context, line) =>
            itemMarker.test(line.text.slice(line.pos)) && (line as HeldLine).depth < context.depth,
        },
      ],
      parseInline: [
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
