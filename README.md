# markdown-toolbar-actions

The actions of a Markdown formatting toolbar: Bold, Italic, Heading (levels 1 to 6), Bulleted list, Numbered list,
Quote, Inline code, Divider, Link, Image, Strikethrough, Task list and Code block. Give it a text, its selection and a
button; it gives back the new text and the selection to show. It knows nothing about browsers, React or any other user
interface, so any text box can use it.

It finds the marks already in the text with the [`@lezer/markdown`](https://github.com/lezer-parser/markdown) parser
instead of guessing with regular expressions. It started in
[SciFiLarpNetwork](https://github.com/LoZeno/SciFiLarpNetwork), whose web client uses the package and whose .NET
application runs the bundled file with [Jint](https://github.com/sebastienros/jint).

## Install

```sh
npm install markdown-toolbar-actions
```

## Use

```ts
import { press } from 'markdown-toolbar-actions';

press('bold', { text: 'Owes me 200', start: 5, end: 7 });
// { text: 'Owes **me** 200', start: 7, end: 9 }
```

`buttons` lists the button names: `bold`, `italic`, `heading`, `heading1` to `heading6`, `bulletedList`, `numberedList`,
`blockquote`, `inlineCode`, `divider`, `link`, `image`, `strikethrough`, `taskList` and `codeBlock`. `heading` does the
same as `heading2`. A selection may be given backwards or past the end of the text.

`readEmphasis(text)` lists the bold and italic phrases the parser reads, with the letters in each, but not the phrases
that are struck through. A host can compare it with what its own Markdown renderer shows.

### Bundled file

`markdown-toolbar-actions/bundle` is the library in one script with no imports, for hosts without Node, such as a .NET
application with a JavaScript interpreter. It defines the global `MarkdownActions`, with the same `press`, `buttons` and
`readEmphasis`. It ends with the library's own MIT licence, then the licences of the packages it includes.

### Shared cases

`markdown-toolbar-actions/cases.json` holds every toolbar case: a text, a selection, a button, how many presses, and the
expected text and selection. Cases marked `wellFormed` are also read back with the parser: the selected letters must gain
the button's style and no other letter may change. A host can run the same file against the bundled file to prove its
wiring.

## Rules

- Every button toggles: pressed again on the selection it returns, it takes its own marks away. Pressing the other list
  button, another heading level, or Heading on a list, replaces the marker.
- A list marker goes after the spaces before a line, so a nested item stays nested, and each nested list has its own
  numbers. When a marker becomes wider or narrower, as from `- ` to `1. `, the lines that its item holds move with it,
  also those that are not selected. A Heading marker goes before spaces that would make its line code.
- `blockquote` takes in the whole of each paragraph and code block it touches, each list item with all it holds, and the
  whole of a numbered list, since Markdown would otherwise keep the other lines in the quote or lose the numbers. Inside
  a list item the quote stays in that item, unless the selection goes on below the item. When one quote holds everything
  selected, the press takes away the innermost such quote, and every list item in it that holds a selected line leaves
  with it; otherwise it marks the lines that have no quote yet. Where the press would make two paragraphs one, as with
  `Zed writes:` right above `> hello`, it puts a blank line between them. It does the same where a new quote would join
  the one right beside it and so change a list or a code block, as with two numbered lists.
- `inlineCode` shows the selected words as they are written: marks, links and backslashes among them become text. Where
  the selection crosses an end of a link or of a bold, italic or struck phrase, the words inside and outside it become
  code apart. A picture becomes code only with words beside it; selected by itself or in part it stays as it is. Code
  that the selected words hold or touch joins them. When all the words are code, the press takes away the whole of that
  code, also when only a part of it is selected, and selects its words. The backticks stay where the text outside the
  code would change without them, or where the words would become a divider, a code block or only markers of a line.
- Code gets as many backticks as it needs: two around ``a`b``, or after a single backtick that is text, with a space
  beside a backtick at an end of the words.
- With only a caret, Inline code puts it between two backticks, before the closing `##` of a heading. At an end of code
  it goes past that end, or back inside; elsewhere in code it takes the backticks away.
- `divider` puts `---` below the whole paragraph, heading, list, quote or code block that the selection ends in, or on
  the blank line it ends on, always outside lists and quotes. A blank line between the items of a list or inside a code
  block belongs to that block. The press keeps a blank line above and below the divider, since `---` right below words
  makes a heading of them. The caret goes to the blank line below. Where the divider would be code, as below a code
  block without its closing fence, the text stays as it is.
- When there are dividers on the selected lines, of any kind that Markdown knows, or right above the blank line that is
  selected or holds the caret, Divider takes those away instead. One in a list item or a quote goes only when it is on
  the selected lines, and leaves its line there; from the blank line right below it, a new divider goes below the list
  or the quote. A divider stays where without it other blocks would change, or go in or out of a list. One example is
  `- ***` right below words, as the `-` that is left would make a heading of them; another is a divider between a list
  and words indented as far as those of its items. The other selected dividers still go.
- `link` makes `[text](address)` of a selected address, and selects `text` for the writer to type over. An address is
  one word: it starts with a protocol such as `https://`, `mailto:`, `tel:`, `www.`, `/`, `./`, `../` or `#`, or it is a
  mail address, or a name with a dot and letters after it, as in `example.com/a` or `notes.md`. So a word such as
  `Node.js` counts as one too. A mail address gets `mailto:` before it and a `www.` one `https://`, since a link would
  take them for pages of its own site. Angle brackets around the address go, and come back only where its own brackets
  need them.
- Other selected words become `[words](url)`, with `url` selected. With only a caret, Link puts `[text](url)` there,
  with `text` selected. A link goes after the markers of its line and before the closing `##` of a heading.
- When the selection touches links, or the caret is inside one, Link takes those away instead and leaves their words, or
  the address when the words are empty or still `text`. A link stays where what it leaves would be read in another way,
  as in `[- a](b)` or `[text](#)`, and so does the last `[text][label]` link that uses an address, as the line with that
  address would become text. The other selected links still go, but with more than eight selected, one can stay because
  of another beside it that has to. A `[text][label]` link stays too when its words are empty or still `text`, as its
  address is on another line.
- Link does nothing where Markdown would not read a link or would read the words around it in another way: in code,
  right before the fence of a code block, in a picture, right after `!` or a backslash, beside a divider, a list or
  heading marker without a space after it, or the underline of a heading, after the closing `##` of one, in a line such
  as `[label]: address`, on a blank line where words would change a divider, an indented code block or such a line right
  below, on words with a loose bracket, in brackets that are no links and nest more than ten deep, with another link in
  them, across an end of a bold, italic or struck phrase, or in more than one paragraph.
- `image` works as `link` does, with `![alt text](address)`: a selected address becomes the address of a picture, with
  `alt text` selected, other selected words become its description, with `url` selected, and a caret gets
  `![alt text](url)`. The description is what a reader hears or sees when the picture is not shown. An address that
  starts with `data:image/` counts too, and so does the name of a picture file, also in a folder, as in
  `img/kira@2x.png`; but a mail address and one that starts with `mailto:`, `tel:` or `#` do not, as no picture is
  there: they become a description, or stay as they are between angle brackets.
- When the selection touches pictures, or the caret is inside one, Image takes those away and leaves their descriptions,
  or the address when the description is empty or still `alt text`. A picture stays where a link would, so also an
  `![alt text][label]` one without a description. Image also does nothing where Link does, except that it works right
  after `!` and in the words of a link, so that the picture opens the page of that link. It never takes a link away, and
  leaves words that hold one alone.
- `strikethrough` puts `~~` on both sides of the words, by the same rules as Bold. Only two tildes are a mark: one, or
  three and more, are text. GitHub also takes one tilde on each side, as in `~words~`, which the library leaves alone.
  The host's own Markdown renderer has to know strikethrough, which is no part of CommonMark.
- `taskList` makes a task with an empty box, `- [ ] `, of each selected line, also of one with another list marker or a
  heading marker. The box counts as a part of the list marker: when every selected line is a task, the press takes the
  marker away with its box, done or not, and Bulleted list, Numbered list and Heading replace both. When only some of
  the lines are tasks, those keep their boxes, done ones too. A box is `[ ]`, `[x]` or `[X]` right after a list marker,
  with a space or the end of the line behind it. One that starts the words of a line becomes the box of the new task, so
  `[x] Zed` gives `- [x] Zed`. An item that starts with a quote, as in `- > Zed`, stays as it is, since a box would make
  text of the `>`. All list markers of a line go, so `- 1. Zed` gives `- [ ] Zed`. The other buttons mark the words
  after the box, and at a caret in the box they go after it; one without a space behind it they leave alone. The host's
  own Markdown renderer has to know task lists, which are no part of CommonMark.
- `codeBlock` puts a line of three backticks above and below the selected lines, or around the caret on an empty line.
  The lines show as they are written, with their markers, and the fences get more backticks when the lines hold three or
  more in a row. The block goes inside the innermost quote or list item that holds all the selected lines, so `- npm ci`
  stays a list item with code in it, while two selected items become code with their markers. Of a task only the list
  marker stays outside: its box shows as text in the code.
- The press takes in the whole of what fences would cut in two: a heading, indented code, a table, a link or a styled
  phrase over more than one line, and list items and quotes selected in part. One line of a paragraph can become code by
  itself, unless the lines left of the paragraph would then be something else. The text stays as it is where a link or a
  picture elsewhere would lose its address, or a line with an address its last use, and where another block would
  change, as with indented code below an empty list item.
- When all the selected lines are in blocks with fences, of backticks or tildes, Code block takes those fences away. At
  a caret, or with only some of the lines selected, it selects all lines of the code. The words are then read as
  Markdown again. A blank line keeps them apart where they would change the kind of a block right beside them, also in a
  quote or list item whose first or last line is empty, or join a quote below. The fences stay where that is not enough, as around a line that starts another code block when the text
  below would go in it or the code holds nothing else, around indented lines that the list above would take in or that
  would leave their own list item, around indented lines right after a list marker when words below them in the item
  would no longer have its indent, and around the address of a link elsewhere, which a reader would no longer see. They
  also stay around a link or picture that would be the first to use an address elsewhere.
- For Bold, Italic, Strikethrough, Heading and the list buttons, each line or paragraph is marked by itself. Pictures
  alone on their line, dividers and code blocks are left alone.
- When no marks can show what a press asks for, the text stays as it is: Italic on `2*50 credits`, Strikethrough on the
  `5` of `~5`, or Bold on part of a link's address. The same goes for Inline code right after a backslash, unless a
  caret there can move past the character after it, and at a caret where a letter would change what other words are, as
  between two loose backticks, or before backticks that an empty pair would join. With several lines selected, only the
  lines where that happens stay as they are; in a long text where many lines affect each other, some beside them can
  stay too. That starts once a press has read ten million characters, or one million for Inline code, counting each time
  it reads the text. A press on 100,000 characters of ordinary text takes no more than a few seconds; one on very many
  loose or crossing marks can take over ten.
- Inline code also leaves words alone that stand right beside a loose backtick, as `npm` does in ``run `npm now``, since
  new backticks would join that one. Select the backtick with the words to make code of both. A backtick after a
  backslash does not count.
- An asterisk that is text at an end of the selection stays outside the new marks, with the punctuation outside it: Bold
  on `200 credits*.` gives `**200 credits***.`. Strikethrough leaves a loose tilde out when a space stands between it
  and the words, as in `200 credits ~`. Without the space three tildes would stand in a row, so words selected with a
  tilde right before them, as in `~5 credits`, stay as they are unless it is written `\~`.
- Marks go around a link or a phrase with underscores, or inside it, never across one of its ends. Bold from a word
  before a link into the link's text marks the word and the part of the text apart. In the same way, `~~` goes around or
  inside a bold or italic phrase, and asterisks go around or inside a struck one.
- With only a caret inside a marked phrase, Bold, Italic or Strikethrough ends the phrase at the caret and starts it
  again after it, and a second press joins it again.
- Pressed twice, every button gives the original text back, except that:
  - marks of the same kind inside the selected words go: Italic twice on `Zed *pays*` gives `Zed pays`;
  - a list line can come back with fewer spaces before it;
  - Task list twice on tasks brings every box back empty, so it no longer tells which ones were done, and twice on words
    that start with a box, as in `[x] Zed`, takes that box away;
  - Bulleted list, Numbered list and Heading twice on a task leave only its words, as they take the place of its marker
    and its box: Numbered list twice on `- [x] Zed` gives `Zed`. The same goes for a
    list button or Heading that takes the place of any other marker, as in `- Zed` or `# Zed`;
  - marks around a box right after a list marker come back behind the box: Bold twice on `- **[ ] Zed**` gives
    `- [ ] **Zed**`, and the same goes for Italic, Strikethrough, Inline code, Link and Image. Around a box without words,
    as in `- **[ ]**`, they do not come back;
  - Divider twice can leave a blank line more or less between two blocks, takes the spaces out of a blank line it was
    on, and does not bring the selection back. When the first press takes dividers away, the second writes one `---` on
    the blank line of the caret, or below the block that the selection then ends in. So another style, more than one
    divider, or a place in a list or a quote does not come back. When a selected divider had to stay, a second press on
    the same selection changes nothing, and those that went do not come back;
  - Link twice on links that were there before writes one new link: their addresses and titles do not come back, nor do
    words that were `text` or look like an address themselves. A `mailto:` or `https://` that the first press put before
    an address stays. It makes one link of several where it can, and none where their words are in more than one
    paragraph. When a selected link had to stay, a second press changes nothing, and those that went do not come back.
    Angle brackets around an address do not come back either, and the spaces and line markers at the ends of the
    selection are left out of it;
  - Image twice on pictures that were there before does the same as Link twice on links;
  - Inline code twice makes one piece of code of several, or of code and the words beside it, does not put the backticks
    back that it took away around a caret, and leaves the spaces at the ends of code out. It makes code of several lines
    one piece on each line;
  - Code block twice on code that had fences before writes fences of backticks without a language or an indent of their
    own, and one block instead of several. Blank lines at the start or the end of the code come back outside the fences,
    and code of only blank lines can come back with one of them. Code that is one list item or quote comes back inside
    that item or quote, without its marker in the code. When the first line of code right after a list marker starts
    with spaces, those count for the marker once the fences are gone, so the indent of the lines can come back
    different. On other words it can select more lines than before, writes a tab that stands before words as spaces,
    gives lines inside a list item or a quote that lack its indent or its marker the whole of it, before any spaces they
    have, and leaves a blank line it put in. A line of `=` that gains it, as in `> a` with `===` right below, then makes
    a heading of the words above it, and rows such as `| a |` above `| - |` make a table. So can an indented line below
    a list item in a quote become a block of its own when more than that item is selected, as in `> Zed`, `> - a` and
    `    - b`. Where the lines hold fences themselves, the second press can take those away too;
  - Quote twice also takes away quotes that were there before, gives every line of a quoted paragraph its marker, brings
    tabs before words or after a marker back as spaces, but not those inside code, gives the unindented lines inside a
    list item the indent of that item, leaves no spaces on an empty line, writes each marker as `> ` with no spaces
    before it, leaves the blank lines it put in, on a blank line in a quote splits that quote and does not join it again,
    and in a list can put the quote back around other items: `- > a` gives `- a`, then `> - a`.

### What the parser finds

`@lezer/markdown` finds the bold and italic phrases written with asterisks and, by a rule of the library's own, the
struck ones; code blocks, dividers and the underlines of headings; the closing `##` of a heading such as `## Title ##`;
pictures; inline code, characters after a backslash and entities such as `&amp;`, which the toolbar never splits; and
everything else, such as links and phrases with underscores.

The parser has no tables. A rule of the library's own finds where one ends, as GitHub does: at a blank line, a list item,
indented code or a divider, or at a line outside the quote or list item that the table is in.

A line such as `2. b` right below a quoted paragraph starts a list, as CommonMark says. Some renderers, such as Markdig,
read it as words of the quote instead.

HTML is turned off in the parser, so Bold and Italic work beside a tag; web and mail addresses in angle brackets stay
links. A line such as `[Kira]: Yes.` is text unless a picture or a `[text][Kira]` link uses its label. Brackets without
an address, as in `[OOC: late]`, are text too.

For Bold, Italic and Strikethrough the library works out which words each phrase should hold and writes the marks from
that. It then reads the new text with the parser again. If the parser does not find exactly those phrases, or anything
else in the text changed, the press leaves the text, or the lines where that happens, as it was.

With only a caret, empty asterisks or tildes count as marks only once something is typed between them. So the library
puts a letter or a space at the caret, reads and checks the text with it, and takes it out again. When typing there
would move a style from one word to another, nobody can tell which reading is meant, and the text stays as it is.

Regular expressions still read what the parser does not tell in full: the heading, list and quote markers when a button
changes them, and the asterisks, tildes and spaces right beside a caret. A case where they disagree with the parser is a
bug, fixed with a new case.

## Known limits

### Lines that a list item held, when it loses its marker

Taking away the marker of an item, or making the item a heading, leaves the lines it held without an item. Those that
start with four or more spaces are then read as code, although the writer pressed a button on another line:

| Text, with the caret in `a`          | Button        | Result                                 |
| ------------------------------------ | ------------- | -------------------------------------- |
| `- a`, then `    - b`                | Heading       | `## a`, and `    - b` is shown as code |
| `- a`, a blank line, then `    more` | Bulleted list | `a`, and `    more` is shown as code   |

A fix could give such lines at most three spaces, as the library already does for the selected lines that lose their
marker, and leave out lines that were code before the press. A line with fewer spaces no longer tells how many it had,
so a second press may not give the original text back.

### The others

- Lines below a list that are indented as far as its words belong to the list, also after a blank line. When Quote takes
  the quote away from a list, such a paragraph, item or code block below it joins the list, and a second press quotes it
  too: `more` in `> - a`, a blank line, then `  more`. The same goes for code below a list when only the code leaves its
  quote. When one press quotes both a list and such lines that a quote kept out of it, they join the list too, as in
  `- a`, then `>   more`. Other indented words that leave a quote below a list lose their extra spaces, so that they
  stay out of it. So do those in a quote right after a list marker, since the item would otherwise become code. Code
  there keeps its spaces, and gains those that stand between the marker and the quote after the first:
  `-  >     code` gives `-      code`.
- A line of `=`, or of dashes too few for a divider such as `--`, is words of the quote right after a quoted paragraph.
  When Quote takes the quote away, it makes a heading of the lines above it. Quote on a paragraph in a list item does
  the same with an unindented line of that kind right below the paragraph. In the same way, a code block without its
  closing fence takes in the text below the quote,
  also when one press quotes that text together with the quoted code block.
- A list item that starts with an empty line ends at a blank line right below. When Quote takes away an empty quote at the
  start of an item, as in `- > `, a blank line, then `  more`, the rest of the item leaves the list, and words with four
  or more spaces before them become code. The other way round, a quote started on an indented line right below an empty
  item gives the item words, so that indented text below a blank line joins it.
- A divider quoted right after a bullet, as in `- > ---`, makes the whole line a divider when Quote takes the quote away, so
  the list goes. This only happens when the divider has the character of the bullet.
- Without the divider between them, two lists of the same kind become one, and the later items of a numbered list get
  new numbers. A second press then puts the divider below that list.
- Two numbered lists next to each other are one list to Markdown, also with a blank line between them. When Quote takes
  the quote away from one of them, the later items get new numbers, and a second press quotes both lists. The
  same goes for two lists quoted in one press, and for a list quoted together with only the start of a quote that has
  another list further down, since the quote stays whole.
- In a numbered list nested by only two spaces, Markdown reads the third level as words of the item above. Heading on
  such a line makes the next one code.
- When Code block takes the fences away, the words can join a paragraph right above or below, as in `Zed` right above
  the first fence, since the lines of one paragraph look the same when the press before put the fences there.
- When Inline code takes the backticks away, Markdown reads the words again: `` `*now*` `` becomes italic, and
  `` `- a` `` at the start of a line becomes a list item. In ``# `*` a`` the asterisk then counts as a marker of the line,
  so a second press leaves it as text.
- Inline code can leave words out beside an asterisk or an underscore that is text, as in `2*3` or `_low_er`, since a
  backtick there can turn it into a mark. A second press can then add words instead of taking the backticks away.
- Inline code leaves the selected words of a line alone when they hold the last `[text][label]` link or picture that uses
  an address, as the line with that address would become text. It works on only the link's text, or the words beside it.
- Inline code leaves the words at an end of a bold or italic phrase alone when that end touches a letter, as with `bold`
  selected in `**bold**ly`: with a backtick beside them, the asterisks there would no longer be a mark.
- Beside asterisks that are text, as in `2*3` or `\*x\*`, a second press at a caret can pair an empty mark with one of
  them.
- Bold or Italic can do nothing when the selection starts or ends inside a word, or beside an emoji, and an asterisk that
  is text stands close by, as with only `edits*,` selected in `credits*,`.
- Bold or Italic on one of two styled words with nothing between them, as in `*Kira**Go*`, can do nothing.
- With only a caret in words that are both struck and bold or italic, a press can end only the inner style. In
  `**~~Zed~~**` Bold at a caret in `Zed` does nothing until Strikethrough has ended its phrase there.
- A single tilde inside struck words, as in `~~costs ~5 credits~~`, is text for the library, but GitHub and other
  renderers that take one tilde as a mark show all those tildes and strike nothing. Write it as `\~` there.
- `~~~~` alone on its line, as Strikethrough leaves it around a caret on an empty line, starts a code block to Markdown,
  which holds all the text below until something is typed between the tildes or they are taken away. The buttons read
  those tildes as words, so they work there and below, also in code that someone starts with four tildes and no
  language, and has no line of tildes at its end. In front of words, as in `~~~~Zed pays`, such tildes look like code in
  a language: at a caret between them all buttons but Bold and Italic work, and in the text below they do not. Bold and
  Italic do nothing at that caret, as Markdown reads no closing tildes between an asterisk and a letter. Strikethrough
  does nothing at a caret on an empty line, or right before a line's first word, when its tildes would pair with others
  further up or down, as above a code block between lines of `~~~~`.
- Words that start with `[ ] ` or `[x] ` become a task when Bulleted list or Numbered list puts a marker before them, and
  a second press on the first of those leaves `- ` and takes the box away.
- Task list on only the first item of a numbered list that starts right after another marker, as in `- 1. a`, then
  `  2. b`, makes `2. b` words of the task, since only the number 1 can start a list right below words.
- A tab right after a list marker hides that marker from the list buttons and Heading, though Markdown knows it. With a
  tab after the `-`, Bulleted list on `-  a` puts a second `- ` before it, and Task list puts a second box before the
  one of a task. A second press takes them away again.
- When the words of a task are an underlined heading, GitHub shows the box as text. The buttons still go after it there.
- A box without words, as in `- [ ]`, is a task for the library, but GitHub shows it as text until something is typed
  behind it. A box alone on the line below its list marker is text for the library, though GitHub shows a task.
- A style started right after a word, before the space, shows its asterisks until Bold or Italic is pressed again. The
  same can happen around a single emoji or symbol between two bold or italic words.
- With the caret right between styled words that touch each other, as in `***Vex****Vex*`, or right after a backslash, a
  second press does not always take the marks away.
- In a list nested with tabs that has blank lines, two presses of a list button bring the nested items back at the top
  level: the library counts a tab as one space when it keeps such an item from becoming code.
- In a list with blank lines and items nested by four spaces, two presses bring a nested item back with three spaces,
  and a third level comes back on the second.

## Develop

```sh
npm ci
npm run check     # format, lint, types, tests with the 80% coverage gate, bundle check, build and package check
npm run bundle    # rebuild bundle/markdown-actions.js after changing src
```

CI fails when the committed bundle does not match `src`. The bundle includes the parser packages, so a dependency update,
Dependabot's included, also needs `npm run bundle` and the rebuilt file committed with it.

`tests/generated.test.ts` presses Bold and Italic on thousands of generated texts and checks the same as the
`wellFormed` cases. The texts are the same in every run. `tests/generatedCode.test.ts` does the same for Inline code,
and `tests/generatedCodeBlock.test.ts` checks where Code block puts its fences. `tests/generatedTabs.test.ts` compares
each button on lines with a tab right after a quote marker with the same lines written with spaces.
`tests/longText.test.ts` presses many of the buttons on long texts, and checks how long that takes or how often the text
is read.

## Release

1. Put one label on the pull request: `release:patch`, `release:minor` or `release:major`. The Version label workflow
   commits the next version, counted from `main`, to the pull request's branch and runs the checks on that commit.
   If more than one is set, the largest wins. Removing the label puts `main`'s version back.
2. Merge the pull request. The Release workflow sees a version in `package.json` that has no tag yet, runs the checks
   and stages the version on npm with [trusted publishing](https://docs.npmjs.com/trusted-publishers): no token is
   stored. The package's settings on npm name the `LoZeno/markdown-toolbar-actions` repository and the `release.yml`
   workflow, and allow it only to stage. It then tags the merge commit `v<version>` and creates the
   [GitHub release](https://github.com/LoZeno/markdown-toolbar-actions/releases), with the package file attached and
   notes listing the merged pull requests.
3. A maintainer approves the staged version with two-factor authentication, which publishes it:
   `npm stage list markdown-toolbar-actions`, then `npm stage approve <stage-id>`.

## Licence

[MIT](LICENSE). The bundled file includes `@lezer/markdown`, `@lezer/common` and `@lezer/highlight`, all MIT, and ends
with their licences.
